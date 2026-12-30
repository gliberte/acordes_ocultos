import type {
  CandidateMetadata,
  CatalogStory,
  Env,
  LinkReelInput,
  LinkReelResult,
  PublicVerificationStatus,
  SearchChronicleInput
} from './types.ts';
import { syncReelToSupabase, type FetchLike } from './supabase.ts';

export const DEFAULT_PRIMARY_KEY = 'catalog/stories_catalog.json';
export const DEFAULT_MIRROR_KEY = 'acordes-ocultos/catalog/stories_catalog.json';
export const DEFAULT_PUBLIC_SITE_URL = 'https://www.acordesocultos.com';
export const DEFAULT_CACHE_TTL_SECONDS = 30;
export const SHORTCODE_REGEX = /^[A-Za-z0-9_-]{8,20}$/;

export function normalizeText(value: unknown): string {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractReelShortcode(url?: string | null): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  const match = trimmed.match(/instagram\.com\/(?:[^/]+\/)?(?:reel|reels|p)\/([A-Za-z0-9_-]{8,20})/i);
  return match ? match[1] : null;
}

export function buildCanonicalReelUrl(shortcode: string): string {
  return `https://www.instagram.com/reel/${shortcode}/`;
}

export function validateShortcode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!SHORTCODE_REGEX.test(trimmed)) return null;
  return trimmed;
}

export function validatePublishedAt(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Require ISO-8601 date or datetime format (YYYY-MM-DD...)
  if (!/^\d{4}-\d{2}-\d{2}(?:[T\s]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.test(trimmed)) {
    return null;
  }
  const ms = Date.parse(trimmed);
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toISOString();
}

function getSiteUrl(env: Env): string {
  return (env.PUBLIC_SITE_URL || DEFAULT_PUBLIC_SITE_URL).replace(/\/+$/, '');
}

function getPrimaryKey(env: Env): string {
  return env.R2_PRIMARY_KEY || DEFAULT_PRIMARY_KEY;
}

function getMirrorKey(env: Env): string {
  return env.R2_MIRROR_KEY || DEFAULT_MIRROR_KEY;
}

function getCacheTtlSeconds(env: Env): number {
  const parsed = Number(env.WEB_CACHE_TTL_SECONDS);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_CACHE_TTL_SECONDS;
}

function getMaxRetries(env: Env): number {
  const parsed = Number(env.MAX_CONCURRENCY_RETRIES);
  return Number.isFinite(parsed) && parsed >= 1 && parsed <= 5 ? Math.floor(parsed) : 3;
}

export function toCandidateMetadata(
  story: CatalogStory,
  siteUrl: string,
  matchScore: number,
  matchReason: string
): CandidateMetadata {
  const shortcode = extractReelShortcode(story.instagramUrl);
  const isHidden = Boolean(story.isHidden);
  const isPublic = !isHidden && Boolean(shortcode);
  return {
    story_id: String(story.id || ''),
    slug: String(story.slug || ''),
    article_slug: story.articleSlug ? String(story.articleSlug) : null,
    title: String(story.title || ''),
    artist: String(story.artist || ''),
    song_title: String(story.songTitle || story.song || ''),
    category: String(story.category || 'acordes-ocultos'),
    is_hidden: isHidden,
    is_public: isPublic,
    instagram_url: story.instagramUrl ? String(story.instagramUrl) : null,
    reel_shortcode: shortcode,
    ig_published_at: story.igPublishedAt ? String(story.igPublishedAt) : null,
    public_url: `${siteUrl}/historias/${story.slug}`,
    match_score: matchScore,
    match_reason: matchReason
  };
}

async function readLiveCatalogFromR2(
  env: Env
): Promise<{ catalog: CatalogStory[]; etag: string } | { error: string }> {
  const primaryKey = getPrimaryKey(env);
  try {
    const obj = await env.CATALOG_BUCKET.get(primaryKey);
    if (!obj) {
      return { error: `El objeto vivo ${primaryKey} no existe en R2.` };
    }
    const raw = await obj.text();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return { error: `El catálogo ${primaryKey} en R2 está vacío o corrupto.` };
    }
    return { catalog: parsed as CatalogStory[], etag: obj.etag };
  } catch (err) {
    return {
      error: `Error leyendo ${primaryKey} desde R2: ${err instanceof Error ? err.message : String(err)}`
    };
  }
}

export interface SearchChronicleResult {
  success: boolean;
  status_code: number;
  error_code?: string;
  message?: string;
  query: { artista: string; cancion: string };
  total_candidates: number;
  candidates: CandidateMetadata[];
}

/**
 * Tool 1: buscar_cronica(artista, cancion)
 * Returns ONLY safe metadata of matching candidate chronicles (never hidden body content or credentials).
 */
export async function buscarCronica(
  env: Env,
  input: Partial<SearchChronicleInput>
): Promise<SearchChronicleResult> {
  const artista = typeof input?.artista === 'string' ? input.artista.trim() : '';
  const cancion = typeof input?.cancion === 'string' ? input.cancion.trim() : '';

  if ((!artista && !cancion) || artista.length > 120 || cancion.length > 160) {
    return {
      success: false,
      status_code: 400,
      error_code: 'INVALID_QUERY',
      message: 'Debes proporcionar al menos artista o cancion (máx. 120/160 caracteres).',
      query: { artista, cancion },
      total_candidates: 0,
      candidates: []
    };
  }

  const loaded = await readLiveCatalogFromR2(env);
  if ('error' in loaded) {
    return {
      success: false,
      status_code: 503,
      error_code: 'R2_READ_FAILED',
      message: loaded.error,
      query: { artista, cancion },
      total_candidates: 0,
      candidates: []
    };
  }

  const qArtist = normalizeText(artista);
  const qSong = normalizeText(cancion);
  const qArtistTokens = qArtist.split(' ').filter(t => t.length >= 2);
  const qSongTokens = qSong.split(' ').filter(t => t.length >= 2);
  const siteUrl = getSiteUrl(env);

  const scored: CandidateMetadata[] = [];

  for (const story of loaded.catalog) {
    if (!story || !story.id || !story.slug) continue;

    const sArtist = normalizeText(story.artist);
    const sSong = normalizeText(story.songTitle || story.song);
    const sTitle = normalizeText(story.title);
    const sSlug = normalizeText(story.slug);
    const sArticleSlug = normalizeText(story.articleSlug);
    const combined = `${sArtist} ${sSong} ${sTitle} ${sSlug} ${sArticleSlug}`;

    let score = 0;
    const reasons: string[] = [];

    if (qArtist) {
      if (sArtist === qArtist) {
        score += 50;
        reasons.push('artista_exacto');
      } else if (sArtist.includes(qArtist) || qArtist.includes(sArtist) && sArtist.length >= 3) {
        score += 35;
        reasons.push('artista_parcial');
      } else if (qArtistTokens.length > 0 && qArtistTokens.every(tok => combined.includes(tok))) {
        score += 20;
        reasons.push('artista_en_texto');
      }
    }

    if (qSong) {
      if (sSong === qSong) {
        score += 60;
        reasons.push('cancion_exacta');
      } else if (sSong && (sSong.includes(qSong) || (qSong.includes(sSong) && sSong.length >= 4))) {
        score += 45;
        reasons.push('cancion_parcial');
      } else if (sTitle.includes(qSong) || sSlug.includes(qSong) || sArticleSlug.includes(qSong)) {
        score += 40;
        reasons.push('cancion_en_titulo_o_slug');
      } else if (qSongTokens.length > 0 && qSongTokens.every(tok => combined.includes(tok))) {
        score += 25;
        reasons.push('tokens_cancion');
      }
    }

    // If both artista and cancion were provided, require at least some relevance to the song or strong combined match
    const passes =
      (qArtist && qSong && score >= 45) ||
      (!qArtist && qSong && score >= 25) ||
      (qArtist && !qSong && score >= 20);

    if (passes) {
      scored.push(toCandidateMetadata(story, siteUrl, score, reasons.join('+')));
    }
  }

  scored.sort((a, b) => b.match_score - a.match_score || a.story_id.localeCompare(b.story_id));
  const topCandidates = scored.slice(0, 10);

  return {
    success: true,
    status_code: 200,
    query: { artista, cancion },
    total_candidates: topCandidates.length,
    candidates: topCandidates
  };
}

/**
 * Recalculates `isLatestReel` strictly by the newest real Spanish publication date
 * among visible stories with a valid Spanish Reel, without altering any other field.
 */
export function recalculateIsLatestReel(catalog: CatalogStory[]): void {
  let newestIdx = -1;
  let newestTime = -1;

  for (let i = 0; i < catalog.length; i++) {
    const item = catalog[i];
    const hasValidEsReel = Boolean(extractReelShortcode(item.instagramUrl));
    if (!hasValidEsReel || item.isHidden === true) continue;
    const rawDate = item.igPublishedAt || item.publishedAt;
    const time = rawDate ? Date.parse(String(rawDate)) : NaN;
    const effectiveTime = Number.isNaN(time) ? 0 : time;
    if (effectiveTime > newestTime) {
      newestTime = effectiveTime;
      newestIdx = i;
    }
  }

  for (let i = 0; i < catalog.length; i++) {
    const shouldBeLatest = i === newestIdx;
    if (catalog[i].isLatestReel !== shouldBeLatest) {
      catalog[i].isLatestReel = shouldBeLatest;
    }
  }
}

export async function verifyPublicChronicle(
  env: Env,
  slug: string,
  shortcode: string,
  fetcher: FetchLike = fetch
): Promise<PublicVerificationStatus> {
  const siteUrl = getSiteUrl(env);
  const publicUrl = `${siteUrl}/historias/${slug}`;
  const cacheTtlSeconds = getCacheTtlSeconds(env);

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetcher(publicUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'user-agent': 'AcordesOcultos-SophiaPublisher/1.0' }
    });
    clearTimeout(timer);

    const html = await res.text();
    const reelVisible = res.status === 200 && html.includes(shortcode);

    let note = 'Crónica pública verificada y mostrando el Reel asignado.';
    if (res.status !== 200) {
      note = `La URL devolvió HTTP ${res.status}. La caché en memoria de la web tiene un TTL de ${cacheTtlSeconds}s; reintenta la comprobación tras ese margen.`;
    } else if (!reelVisible) {
      note = `La URL respondió HTTP 200, pero el shortcode aún no aparece en el HTML (posible caché activa de ${cacheTtlSeconds}s).`;
    }

    return {
      checked: true,
      public_url: publicUrl,
      http_status: res.status,
      reel_visible: reelVisible,
      cache_ttl_seconds: cacheTtlSeconds,
      note
    };
  } catch (err) {
    return {
      checked: false,
      public_url: publicUrl,
      http_status: null,
      reel_visible: false,
      cache_ttl_seconds: cacheTtlSeconds,
      note: `No se pudo comprobar la URL pública: ${err instanceof Error ? err.message : String(err)}`
    };
  }
}

function emptyResult(
  env: Env,
  storyId: string,
  shortcode: string,
  statusCode: number,
  errorCode: string,
  message: string
): LinkReelResult {
  return {
    success: false,
    status_code: statusCode,
    error_code: errorCode,
    message,
    idempotent: false,
    story_id: storyId,
    slug: null,
    shortcode,
    instagram_url: null,
    published_at: null,
    public_url: null,
    r2: {
      primary_key: getPrimaryKey(env),
      mirror_key: getMirrorKey(env),
      primary_saved: false,
      mirror_saved: false,
      etag: null,
      retries: 0
    },
    supabase: {
      attempted: false,
      synced: false,
      status: 'not_attempted'
    },
    public_verification: null
  };
}

/**
 * Tool 2: vincular_reel(story_id, reel_shortcode, published_at)
 * Strictly validates input, reads live R2 catalog with optimistic concurrency (ETag / onlyIf),
 * refuses ambiguous/conflicting/destructive updates, syncs both R2 copies and Supabase,
 * and verifies public visibility.
 */
export async function vincularReel(
  env: Env,
  input: Partial<LinkReelInput>,
  fetcher: FetchLike = fetch
): Promise<LinkReelResult> {
  const storyId = typeof input?.story_id === 'string' ? input.story_id.trim() : '';
  const rawShortcode = typeof input?.reel_shortcode === 'string' ? input.reel_shortcode.trim() : '';
  const rawPublishedAt = typeof input?.published_at === 'string' ? input.published_at.trim() : '';

  if (!storyId || storyId.length > 180) {
    return emptyResult(env, storyId, rawShortcode, 400, 'INVALID_STORY_ID', 'story_id es obligatorio y debe ser una cadena válida.');
  }

  const shortcode = validateShortcode(rawShortcode);
  if (!shortcode) {
    return emptyResult(
      env,
      storyId,
      rawShortcode,
      400,
      'INVALID_SHORTCODE',
      'reel_shortcode debe ser un código corto válido de Instagram (8-20 caracteres alfanuméricos, "_" o "-"), sin URL completa.'
    );
  }

  const publishedAtIso = validatePublishedAt(rawPublishedAt);
  if (!publishedAtIso) {
    return emptyResult(
      env,
      storyId,
      shortcode,
      400,
      'INVALID_PUBLISHED_AT',
      'published_at debe ser una fecha ISO-8601 válida (ej. 2026-12-30T13:07:26Z).'
    );
  }

  const primaryKey = getPrimaryKey(env);
  const mirrorKey = getMirrorKey(env);
  const siteUrl = getSiteUrl(env);
  const maxRetries = getMaxRetries(env);
  const canonicalUrl = buildCanonicalReelUrl(shortcode);

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    const loaded = await readLiveCatalogFromR2(env);
    if ('error' in loaded) {
      const res = emptyResult(env, storyId, shortcode, 503, 'R2_READ_FAILED', loaded.error);
      res.r2.retries = attempt - 1;
      res.r2.error = loaded.error;
      return res;
    }

    const { catalog, etag: currentEtag } = loaded;

    // 1. Exact ID existence & uniqueness check
    const idMatches = catalog
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => item && item.id === storyId);

    if (idMatches.length === 0) {
      return emptyResult(
        env,
        storyId,
        shortcode,
        404,
        'STORY_NOT_FOUND',
        `No existe ninguna crónica en R2 con story_id exacto "${storyId}". No se crean fichas nuevas.`
      );
    }

    if (idMatches.length > 1) {
      return emptyResult(
        env,
        storyId,
        shortcode,
        409,
        'AMBIGUOUS_STORY_ID',
        `Existen ${idMatches.length} fichas duplicadas con story_id "${storyId}". Operación cancelada sin escribir.`
      );
    }

    const { item: target, index: targetIdx } = idMatches[0];

    // Check slug ambiguity across distinct story IDs
    const duplicateSlug = catalog.filter(s => s && s.slug && s.slug === target.slug && s.id !== target.id);
    if (duplicateSlug.length > 0) {
      return emptyResult(
        env,
        storyId,
        shortcode,
        409,
        'AMBIGUOUS_STORY_SLUG',
        `El slug "${target.slug}" está duplicado en otra ficha (${duplicateSlug[0].id}). Operación cancelada sin escribir.`
      );
    }

    // 2. Global Reel shortcode uniqueness check across OTHER stories
    const otherWithSameReel = catalog.find(
      s => s && s.id !== target.id && extractReelShortcode(s.instagramUrl) === shortcode
    );
    if (otherWithSameReel) {
      return emptyResult(
        env,
        storyId,
        shortcode,
        409,
        'REEL_ALREADY_LINKED_TO_OTHER_STORY',
        `El shortcode "${shortcode}" ya está vinculado a otra crónica (${otherWithSameReel.id}). Operación cancelada sin escribir.`
      );
    }

    // 3. Check current Reel on target story (idempotent vs conflict)
    const existingShortcode = extractReelShortcode(target.instagramUrl);
    if (existingShortcode && existingShortcode !== shortcode) {
      return emptyResult(
        env,
        storyId,
        shortcode,
        409,
        'STORY_ALREADY_HAS_DIFFERENT_REEL',
        `La crónica "${storyId}" ya tiene vinculado un Reel distinto (${existingShortcode}). No está permitido sobrescribir enlaces distintos.`
      );
    }

    const publicUrl = `${siteUrl}/historias/${target.slug}`;

    if (existingShortcode === shortcode && target.isHidden !== true) {
      const publicVerification = await verifyPublicChronicle(env, target.slug, shortcode, fetcher);
      return {
        success: true,
        status_code: 200,
        message: 'El Reel ya estaba vinculado y visible en esta crónica (operación idempotente, sin reescritura).',
        idempotent: true,
        story_id: target.id,
        slug: target.slug,
        shortcode,
        instagram_url: target.instagramUrl || canonicalUrl,
        published_at: target.igPublishedAt || target.publishedAt || publishedAtIso,
        public_url: publicUrl,
        r2: {
          primary_key: primaryKey,
          mirror_key: mirrorKey,
          primary_saved: true,
          mirror_saved: true,
          etag: currentEtag,
          retries: attempt - 1
        },
        supabase: {
          attempted: false,
          synced: false,
          status: 'skipped_idempotent'
        },
        public_verification: publicVerification
      };
    }

    // 4. Apply strictly scoped Spanish Reel update, preserving all other fields & all English fields
    catalog[targetIdx] = {
      ...target,
      instagramUrl: canonicalUrl,
      igPublishedAt: publishedAtIso,
      publishedAt: publishedAtIso,
      isHidden: false
    };

    recalculateIsLatestReel(catalog);

    const serialized = JSON.stringify(catalog, null, 2);

    // 5. Optimistic concurrency write to PRIMARY R2 object using ETag precondition
    let primaryPutResult: { etag: string } | null = null;
    try {
      primaryPutResult = await env.CATALOG_BUCKET.put(primaryKey, serialized, {
        httpMetadata: { contentType: 'application/json' },
        onlyIf: { etagMatches: currentEtag }
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isPreconditionError = /412|precondition|etag/i.test(msg);
      if (isPreconditionError && attempt < maxRetries) {
        continue;
      }
      const res = emptyResult(
        env,
        storyId,
        shortcode,
        isPreconditionError ? 409 : 502,
        isPreconditionError ? 'CONCURRENT_MODIFICATION' : 'R2_PRIMARY_WRITE_FAILED',
        isPreconditionError
          ? 'Conflicto de escritura simultánea en R2 tras reintentos. No se sobrescribió el catálogo.'
          : `Error escribiendo el catálogo primario en R2: ${msg}`
      );
      res.r2.retries = attempt - 1;
      res.r2.error = msg;
      return res;
    }

    if (!primaryPutResult) {
      // R2 returns null when `onlyIf.etagMatches` fails due to a concurrent modification
      if (attempt < maxRetries) {
        continue;
      }
      const res = emptyResult(
        env,
        storyId,
        shortcode,
        409,
        'CONCURRENT_MODIFICATION',
        'Conflicto de escritura simultánea en R2 (ETag modificado) tras reintentos. No se sobrescribió el catálogo.'
      );
      res.r2.retries = attempt - 1;
      res.r2.error = 'ETag mismatch on conditional put';
      return res;
    }

    // 6. Write MIRROR R2 object — NEVER declare full success if mirror write fails
    let mirrorSaved = false;
    let mirrorError: string | undefined;
    try {
      const mirrorRes = await env.CATALOG_BUCKET.put(mirrorKey, serialized, {
        httpMetadata: { contentType: 'application/json' }
      });
      mirrorSaved = Boolean(mirrorRes);
      if (!mirrorSaved) {
        mirrorError = 'La escritura en la copia espejo devolvió null.';
      }
    } catch (err) {
      mirrorError = err instanceof Error ? err.message : String(err);
    }

    // 7. Secondary sync to Supabase (non-blocking, reports partial status)
    const supabaseStatus = await syncReelToSupabase(env, catalog[targetIdx], canonicalUrl, publishedAtIso, fetcher);

    // 8. Verify public URL visibility (aware of 30s web cache TTL)
    const publicVerification = await verifyPublicChronicle(env, target.slug, shortcode, fetcher);

    if (!mirrorSaved) {
      return {
        success: false,
        status_code: 502,
        error_code: 'R2_MIRROR_WRITE_FAILED',
        message: 'Se actualizó el catálogo primario en R2, pero falló la copia espejo. No se declara éxito total.',
        idempotent: false,
        story_id: target.id,
        slug: target.slug,
        shortcode,
        instagram_url: canonicalUrl,
        published_at: publishedAtIso,
        public_url: publicUrl,
        r2: {
          primary_key: primaryKey,
          mirror_key: mirrorKey,
          primary_saved: true,
          mirror_saved: false,
          etag: primaryPutResult.etag,
          retries: attempt - 1,
          error: mirrorError
        },
        supabase: supabaseStatus,
        public_verification: publicVerification
      };
    }

    return {
      success: true,
      status_code: 200,
      message: 'Reel vinculado y publicado correctamente en ambas copias de R2.',
      idempotent: false,
      story_id: target.id,
      slug: target.slug,
      shortcode,
      instagram_url: canonicalUrl,
      published_at: publishedAtIso,
      public_url: publicUrl,
      r2: {
        primary_key: primaryKey,
        mirror_key: mirrorKey,
        primary_saved: true,
        mirror_saved: true,
        etag: primaryPutResult.etag,
        retries: attempt - 1
      },
      supabase: supabaseStatus,
      public_verification: publicVerification
    };
  }

  return emptyResult(
    env,
    storyId,
    shortcode,
    409,
    'CONCURRENT_MODIFICATION',
    'No se pudo completar la escritura por conflictos concurrentes repetidos.'
  );
}
