import test from 'node:test';
import assert from 'node:assert/strict';
import { handleRequest } from '../src/index.ts';
import { mergeR2LiveStateIntoLocal } from '../../../scripts/update-catalog-story.mjs';

const TEST_TOKEN = 'sophia_test_token_0123456789abcdef0123456789abcdef';
const PRIMARY_KEY = 'catalog/stories_catalog.json';
const MIRROR_KEY = 'acordes-ocultos/catalog/stories_catalog.json';

class MockR2Bucket {
  constructor(initialCatalog, options = {}) {
    this.objects = new Map();
    this.versionCounter = 1;
    this.putCalls = [];
    this.getCalls = [];
    this.options = {
      failRead: false,
      failPrimaryWrite: false,
      failMirrorWrite: false,
      concurrentWritesBeforeSuccess: 0,
      concurrentMutation: null,
      ...options
    };
    if (initialCatalog !== null) {
      const raw = JSON.stringify(initialCatalog);
      this.objects.set(PRIMARY_KEY, { body: raw, etag: this.#nextEtag() });
      this.objects.set(MIRROR_KEY, { body: raw, etag: this.#nextEtag() });
    }
  }

  #nextEtag() {
    return `"etag-v${this.versionCounter++}"`;
  }

  async get(key) {
    this.getCalls.push(key);
    if (this.options.failRead) {
      throw new Error('Simulated R2 outage on get');
    }
    const entry = this.objects.get(key);
    if (!entry) return null;
    return {
      etag: entry.etag,
      async text() {
        return entry.body;
      }
    };
  }

  async put(key, value, opts = {}) {
    this.putCalls.push({ key, onlyIf: opts?.onlyIf || null });

    if (key === PRIMARY_KEY && this.options.failPrimaryWrite) {
      throw new Error('Simulated R2 failure on primary put');
    }
    if (key === MIRROR_KEY && this.options.failMirrorWrite) {
      throw new Error('Simulated R2 failure on mirror put');
    }

    // Simulate concurrent modification right before conditional put on primary
    if (key === PRIMARY_KEY && this.options.concurrentWritesBeforeSuccess > 0) {
      this.options.concurrentWritesBeforeSuccess--;
      const current = this.objects.get(PRIMARY_KEY);
      if (current && typeof this.options.concurrentMutation === 'function') {
        const parsed = JSON.parse(current.body);
        this.options.concurrentMutation(parsed);
        this.objects.set(PRIMARY_KEY, {
          body: JSON.stringify(parsed),
          etag: this.#nextEtag()
        });
      } else if (current) {
        this.objects.set(PRIMARY_KEY, {
          body: current.body,
          etag: this.#nextEtag()
        });
      }
    }

    if (opts?.onlyIf?.etagMatches) {
      const current = this.objects.get(key);
      if (!current || current.etag !== opts.onlyIf.etagMatches) {
        // R2 returns null when conditional precondition fails
        return null;
      }
    }

    const etag = this.#nextEtag();
    this.objects.set(key, { body: String(value), etag });
    return { etag };
  }

  readParsed(key) {
    const entry = this.objects.get(key);
    return entry ? JSON.parse(entry.body) : null;
  }
}

function makeBaseCatalog() {
  return [
    {
      id: 'story-hidden-01',
      slug: 'artista-uno-cancion-uno',
      articleSlug: 'artista-uno-cancion-uno',
      title: 'La historia oculta de Canción Uno',
      artist: 'Artista Uno',
      songTitle: 'Canción Uno',
      category: 'acordes-ocultos',
      isHidden: true,
      instagramUrl: null,
      igPublishedAt: null,
      publishedAt: '2026-12-20T10:00:00.000Z',
      isLatestReel: false,
      // English fields that MUST NEVER be touched
      isHiddenEn: false,
      instagramUrlEn: 'https://www.instagram.com/reel/EngReel12345/',
      igPublishedAtEn: '2026-12-21T12:00:00.000Z',
      titleEn: 'The Hidden Story of Song One',
      contentEn: 'Secret English full chronicle body',
      // Hidden Spanish editorial fields that MUST NOT leak in buscar_cronica
      content: 'CONTENIDO_OCULTO_SECRETO_ESPANOL_12345',
      articleMarkdown: 'MARKDOWN_OCULTO_SECRETO_67890',
      anecdote: 'ANECDOTA_INTERNA_SECRETA',
      views: 4200,
      likes: 350,
      coverUrl: '/covers/artista-uno-cancion-uno.webp'
    },
    {
      id: 'story-existing-02',
      slug: 'artista-dos-cancion-dos',
      articleSlug: 'artista-dos-cancion-dos',
      title: 'Canción Dos en la memoria',
      artist: 'Artista Dos',
      songTitle: 'Canción Dos',
      category: 'historia-en-los-acordes',
      isHidden: false,
      instagramUrl: 'https://www.instagram.com/reel/ExistReel002/',
      igPublishedAt: '2026-12-25T15:00:00.000Z',
      publishedAt: '2026-12-25T15:00:00.000Z',
      isLatestReel: true,
      content: 'Cuerpo de canción dos'
    }
  ];
}

function makeEnv(bucket, overrides = {}) {
  return {
    CATALOG_BUCKET: bucket,
    SOPHIA_API_TOKEN: TEST_TOKEN,
    PUBLIC_SITE_URL: 'https://www.acordesocultos.com',
    R2_PRIMARY_KEY: PRIMARY_KEY,
    R2_MIRROR_KEY: MIRROR_KEY,
    WEB_CACHE_TTL_SECONDS: '30',
    MAX_CONCURRENCY_RETRIES: '3',
    SUPABASE_URL: 'https://mock.supabase.local',
    SUPABASE_SECRET_KEY: 'super_secret_supabase_service_key_do_not_leak',
    ...overrides
  };
}

function makeMockFetcher({ supabaseRows = [], publicHtmlBySlug = {} } = {}) {
  const calls = [];
  const fetcher = async (url, init = {}) => {
    const urlStr = String(url);
    calls.push({ url: urlStr, method: init.method || 'GET', body: init.body || null });

    if (urlStr.startsWith('https://mock.supabase.local/rest/v1/published_news')) {
      if ((init.method || 'GET') === 'GET') {
        return new Response(JSON.stringify(supabaseRows), {
          status: 200,
          headers: { 'content-type': 'application/json' }
        });
      }
      if (init.method === 'PATCH') {
        return new Response(null, {
          status: 204
        });
      }
    }

    if (urlStr.startsWith('https://www.acordesocultos.com/historias/')) {
      const slug = urlStr.split('/historias/')[1];
      const html = publicHtmlBySlug[slug];
      if (html) {
        return new Response(html, { status: 200, headers: { 'content-type': 'text/html' } });
      }
      return new Response('<html>404</html>', { status: 404, headers: { 'content-type': 'text/html' } });
    }

    return new Response('Not found', { status: 404 });
  };
  return { fetcher, calls };
}

function authRequest(path, body, token = TEST_TOKEN) {
  const headers = { 'content-type': 'application/json' };
  if (token) headers.authorization = `Bearer ${token}`;
  return new Request(`https://worker.example${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body)
  });
}

test('1. Coincidencia exacta: busca, vincula, actualiza ambas copias R2, Supabase, isLatestReel y preserva inglés', async () => {
  const bucket = new MockR2Bucket(makeBaseCatalog());
  const env = makeEnv(bucket);
  const { fetcher, calls } = makeMockFetcher({
    supabaseRows: [
      {
        id: 901,
        title: 'La historia oculta de Canción Uno',
        production_plan: {
          slug: 'artista-uno-cancion-uno',
          artist: 'Artista Uno',
          custom_nested_data: { keepMe: true },
          hidden: true
        }
      }
    ],
    publicHtmlBySlug: {
      'artista-uno-cancion-uno': '<html><body><a href="https://www.instagram.com/reel/NewReelABC12/">Ver Reel</a></body></html>'
    }
  });

  // Search first
  const searchRes = await handleRequest(
    authRequest('/api/buscar-cronica', { artista: 'Artista Uno', cancion: 'Canción Uno' }),
    env,
    fetcher
  );
  assert.equal(searchRes.status, 200);
  const searchJson = await searchRes.json();
  assert.equal(searchJson.success, true);
  assert.equal(searchJson.candidates.length, 1);
  assert.equal(searchJson.candidates[0].story_id, 'story-hidden-01');
  assert.equal(searchJson.candidates[0].is_hidden, true);
  assert.equal(searchJson.candidates[0].is_public, false);

  // Verify zero leakage of hidden content or secrets
  const searchRaw = JSON.stringify(searchJson);
  assert.ok(!searchRaw.includes('CONTENIDO_OCULTO_SECRETO_ESPANOL_12345'));
  assert.ok(!searchRaw.includes('MARKDOWN_OCULTO_SECRETO_67890'));
  assert.ok(!searchRaw.includes('ANECDOTA_INTERNA_SECRETA'));
  assert.ok(!searchRaw.includes(TEST_TOKEN));
  assert.ok(!searchRaw.includes('super_secret_supabase_service_key_do_not_leak'));

  // Link Reel
  const linkRes = await handleRequest(
    authRequest('/api/vincular-reel', {
      story_id: 'story-hidden-01',
      reel_shortcode: 'NewReelABC12',
      published_at: '2026-12-30T14:00:00Z'
    }),
    env,
    fetcher
  );
  assert.equal(linkRes.status, 200);
  const linkJson = await linkRes.json();
  assert.equal(linkJson.success, true);
  assert.equal(linkJson.idempotent, false);
  assert.equal(linkJson.story_id, 'story-hidden-01');
  assert.equal(linkJson.slug, 'artista-uno-cancion-uno');
  assert.equal(linkJson.shortcode, 'NewReelABC12');
  assert.equal(linkJson.public_url, 'https://www.acordesocultos.com/historias/artista-uno-cancion-uno');
  assert.equal(linkJson.r2.primary_saved, true);
  assert.equal(linkJson.r2.mirror_saved, true);
  assert.equal(linkJson.supabase.synced, true);
  assert.equal(linkJson.public_verification.reel_visible, true);

  // Verify both R2 copies are identical and preserve English + editorial fields
  const primaryCatalog = bucket.readParsed(PRIMARY_KEY);
  const mirrorCatalog = bucket.readParsed(MIRROR_KEY);
  assert.deepEqual(primaryCatalog, mirrorCatalog);

  const updated = primaryCatalog.find(s => s.id === 'story-hidden-01');
  const other = primaryCatalog.find(s => s.id === 'story-existing-02');
  assert.equal(updated.instagramUrl, 'https://www.instagram.com/reel/NewReelABC12/');
  assert.equal(updated.igPublishedAt, '2026-12-30T14:00:00.000Z');
  assert.equal(updated.publishedAt, '2026-12-30T14:00:00.000Z');
  assert.equal(updated.isHidden, false);
  assert.equal(updated.isLatestReel, true);
  assert.equal(other.isLatestReel, false); // Updated by real date

  // English fields and metrics strictly preserved
  assert.equal(updated.instagramUrlEn, 'https://www.instagram.com/reel/EngReel12345/');
  assert.equal(updated.igPublishedAtEn, '2026-12-21T12:00:00.000Z');
  assert.equal(updated.isHiddenEn, false);
  assert.equal(updated.titleEn, 'The Hidden Story of Song One');
  assert.equal(updated.contentEn, 'Secret English full chronicle body');
  assert.equal(updated.views, 4200);
  assert.equal(updated.likes, 350);
  assert.equal(updated.content, 'CONTENIDO_OCULTO_SECRETO_ESPANOL_12345');

  // Supabase PATCH preserved full production_plan
  const patchCall = calls.find(c => c.method === 'PATCH');
  assert.ok(patchCall);
  const patchPayload = JSON.parse(patchCall.body);
  assert.equal(patchPayload.production_plan.custom_nested_data.keepMe, true);
  assert.equal(patchPayload.production_plan.instagram_reel_url, 'https://www.instagram.com/reel/NewReelABC12/');
  assert.equal(patchPayload.production_plan.hidden, false);
});

test('2. Crónica inexistente devuelve 404 y no escribe ni crea fichas nuevas', async () => {
  const bucket = new MockR2Bucket(makeBaseCatalog());
  const env = makeEnv(bucket);
  const { fetcher } = makeMockFetcher();

  const res = await handleRequest(
    authRequest('/api/vincular-reel', {
      story_id: 'no-existe-esta-ficha',
      reel_shortcode: 'NewReelABC12',
      published_at: '2026-12-30T14:00:00Z'
    }),
    env,
    fetcher
  );
  assert.equal(res.status, 404);
  const json = await res.json();
  assert.equal(json.success, false);
  assert.equal(json.error_code, 'STORY_NOT_FOUND');
  assert.equal(bucket.putCalls.length, 0);
});

test('3. Coincidencia duplicada (ID duplicado o slug duplicado) devuelve 409 sin escribir nada', async () => {
  const dupIdCatalog = makeBaseCatalog();
  dupIdCatalog.push({ ...dupIdCatalog[0] });
  const bucket1 = new MockR2Bucket(dupIdCatalog);
  const res1 = await handleRequest(
    authRequest('/api/vincular-reel', {
      story_id: 'story-hidden-01',
      reel_shortcode: 'NewReelABC12',
      published_at: '2026-12-30T14:00:00Z'
    }),
    makeEnv(bucket1)
  );
  assert.equal(res1.status, 409);
  assert.equal((await res1.json()).error_code, 'AMBIGUOUS_STORY_ID');
  assert.equal(bucket1.putCalls.length, 0);

  const dupSlugCatalog = makeBaseCatalog();
  dupSlugCatalog.push({ ...dupSlugCatalog[0], id: 'story-hidden-clone' });
  const bucket2 = new MockR2Bucket(dupSlugCatalog);
  const res2 = await handleRequest(
    authRequest('/api/vincular-reel', {
      story_id: 'story-hidden-01',
      reel_shortcode: 'NewReelABC12',
      published_at: '2026-12-30T14:00:00Z'
    }),
    makeEnv(bucket2)
  );
  assert.equal(res2.status, 409);
  assert.equal((await res2.json()).error_code, 'AMBIGUOUS_STORY_SLUG');
  assert.equal(bucket2.putCalls.length, 0);
});

test('4. Reel ya asociado: idempotente en misma ficha (sin reescribir) y 409 en ficha distinta', async () => {
  const bucket = new MockR2Bucket(makeBaseCatalog());
  const env = makeEnv(bucket);
  const { fetcher } = makeMockFetcher({
    publicHtmlBySlug: {
      'artista-dos-cancion-dos': '<html>https://www.instagram.com/reel/ExistReel002/</html>'
    }
  });

  // Same story + same shortcode -> idempotent 200, ZERO puts
  const idemRes = await handleRequest(
    authRequest('/api/vincular-reel', {
      story_id: 'story-existing-02',
      reel_shortcode: 'ExistReel002',
      published_at: '2026-12-25T15:00:00Z'
    }),
    env,
    fetcher
  );
  assert.equal(idemRes.status, 200);
  const idemJson = await idemRes.json();
  assert.equal(idemJson.success, true);
  assert.equal(idemJson.idempotent, true);
  assert.equal(bucket.putCalls.length, 0);

  // Different story + already linked shortcode -> 409 conflict, ZERO puts
  const conflictRes = await handleRequest(
    authRequest('/api/vincular-reel', {
      story_id: 'story-hidden-01',
      reel_shortcode: 'ExistReel002',
      published_at: '2026-12-30T14:00:00Z'
    }),
    env,
    fetcher
  );
  assert.equal(conflictRes.status, 409);
  assert.equal((await conflictRes.json()).error_code, 'REEL_ALREADY_LINKED_TO_OTHER_STORY');
  assert.equal(bucket.putCalls.length, 0);
});

test('5. Ficha con enlace distinto devuelve 409 y no sobrescribe', async () => {
  const bucket = new MockR2Bucket(makeBaseCatalog());
  const res = await handleRequest(
    authRequest('/api/vincular-reel', {
      story_id: 'story-existing-02',
      reel_shortcode: 'Different999',
      published_at: '2026-12-30T14:00:00Z'
    }),
    makeEnv(bucket)
  );
  assert.equal(res.status, 409);
  assert.equal((await res.json()).error_code, 'STORY_ALREADY_HAS_DIFFERENT_REEL');
  assert.equal(bucket.putCalls.length, 0);
});

test('6. Credenciales inválidas, token en URL y validación de esquema', async () => {
  const bucket = new MockR2Bucket(makeBaseCatalog());
  const env = makeEnv(bucket);

  // Health is public and leaks nothing
  const healthRes = await handleRequest(new Request('https://worker.example/health'), env);
  assert.equal(healthRes.status, 200);

  // Missing token
  const noAuth = await handleRequest(authRequest('/api/buscar-cronica', { artista: 'Mecano' }, ''), env);
  assert.equal(noAuth.status, 401);

  // Wrong token
  const badAuth = await handleRequest(
    authRequest('/api/buscar-cronica', { artista: 'Mecano' }, 'wrong_token_value_12345678901234567890'),
    env
  );
  assert.equal(badAuth.status, 401);

  // Token in query URL forbidden even with valid header
  const urlTokenReq = new Request(`https://worker.example/api/buscar-cronica?token=${TEST_TOKEN}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${TEST_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify({ artista: 'Mecano' })
  });
  const urlTokenRes = await handleRequest(urlTokenReq, env);
  assert.equal(urlTokenRes.status, 400);
  assert.equal((await urlTokenRes.json()).error_code, 'TOKEN_IN_URL_FORBIDDEN');

  // Invalid shortcode (full URL instead of shortcode)
  const badShortcode = await handleRequest(
    authRequest('/api/vincular-reel', {
      story_id: 'story-hidden-01',
      reel_shortcode: 'https://www.instagram.com/reel/NewReelABC12/',
      published_at: '2026-12-30T14:00:00Z'
    }),
    env
  );
  assert.equal(badShortcode.status, 400);
  assert.equal((await badShortcode.json()).error_code, 'INVALID_SHORTCODE');
});

test('7. Fallos de R2: lectura, escritura primaria y escritura espejo (nunca declara éxito parcial)', async () => {
  // Read failure
  const bucketReadFail = new MockR2Bucket(makeBaseCatalog(), { failRead: true });
  const resRead = await handleRequest(
    authRequest('/api/buscar-cronica', { artista: 'Artista Uno' }),
    makeEnv(bucketReadFail)
  );
  assert.equal(resRead.status, 503);
  assert.equal((await resRead.json()).error_code, 'R2_READ_FAILED');

  // Primary write failure
  const bucketPrimaryFail = new MockR2Bucket(makeBaseCatalog(), { failPrimaryWrite: true });
  const resPrim = await handleRequest(
    authRequest('/api/vincular-reel', {
      story_id: 'story-hidden-01',
      reel_shortcode: 'NewReelABC12',
      published_at: '2026-12-30T14:00:00Z'
    }),
    makeEnv(bucketPrimaryFail)
  );
  assert.equal(resPrim.status, 502);
  const primJson = await resPrim.json();
  assert.equal(primJson.success, false);
  assert.equal(primJson.error_code, 'R2_PRIMARY_WRITE_FAILED');

  // Mirror write failure -> MUST report success: false!
  const bucketMirrorFail = new MockR2Bucket(makeBaseCatalog(), { failMirrorWrite: true });
  const { fetcher } = makeMockFetcher();
  const resMirror = await handleRequest(
    authRequest('/api/vincular-reel', {
      story_id: 'story-hidden-01',
      reel_shortcode: 'NewReelABC12',
      published_at: '2026-12-30T14:00:00Z'
    }),
    makeEnv(bucketMirrorFail),
    fetcher
  );
  assert.equal(resMirror.status, 502);
  const mirrorJson = await resMirror.json();
  assert.equal(mirrorJson.success, false);
  assert.equal(mirrorJson.error_code, 'R2_MIRROR_WRITE_FAILED');
  assert.equal(mirrorJson.r2.primary_saved, true);
  assert.equal(mirrorJson.r2.mirror_saved, false);
});

test('8. Escritura simultánea (ETag/If-Match): relee, revalida y conserva cambios concurrentes; aborta si persiste', async () => {
  // 1 concurrent edit before success -> retries=1 and preserves the other writer's edit
  const bucketRetry = new MockR2Bucket(makeBaseCatalog(), {
    concurrentWritesBeforeSuccess: 1,
    concurrentMutation: catalog => {
      const other = catalog.find(s => s.id === 'story-existing-02');
      if (other) other.views = 99999;
    }
  });
  const { fetcher } = makeMockFetcher();
  const resRetry = await handleRequest(
    authRequest('/api/vincular-reel', {
      story_id: 'story-hidden-01',
      reel_shortcode: 'NewReelABC12',
      published_at: '2026-12-30T14:00:00Z'
    }),
    makeEnv(bucketRetry),
    fetcher
  );
  assert.equal(resRetry.status, 200);
  const retryJson = await resRetry.json();
  assert.equal(retryJson.success, true);
  assert.equal(retryJson.r2.retries, 1);
  const finalCatalog = bucketRetry.readParsed(PRIMARY_KEY);
  assert.equal(finalCatalog.find(s => s.id === 'story-existing-02').views, 99999);
  assert.equal(finalCatalog.find(s => s.id === 'story-hidden-01').isHidden, false);

  // Exhausted retries -> 409 CONCURRENT_MODIFICATION, never blind overwrite
  const bucketExhausted = new MockR2Bucket(makeBaseCatalog(), {
    concurrentWritesBeforeSuccess: 10
  });
  const resExhausted = await handleRequest(
    authRequest('/api/vincular-reel', {
      story_id: 'story-hidden-01',
      reel_shortcode: 'NewReelABC12',
      published_at: '2026-12-30T14:00:00Z'
    }),
    makeEnv(bucketExhausted),
    fetcher
  );
  assert.equal(resExhausted.status, 409);
  assert.equal((await resExhausted.json()).error_code, 'CONCURRENT_MODIFICATION');
});

test('9. Servidor MCP remoto (/mcp JSON-RPC 2.0): initialize, tools/list y tools/call', async () => {
  const bucket = new MockR2Bucket(makeBaseCatalog());
  const env = makeEnv(bucket);
  const { fetcher } = makeMockFetcher({
    publicHtmlBySlug: {
      'artista-uno-cancion-uno': '<html>https://www.instagram.com/reel/McpReel12345/</html>'
    }
  });

  const initRes = await handleRequest(
    authRequest('/mcp', { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
    env,
    fetcher
  );
  assert.equal(initRes.status, 200);
  const initJson = await initRes.json();
  assert.equal(initJson.result.serverInfo.name, 'acordes-ocultos-sophia-publisher');

  const listRes = await handleRequest(
    authRequest('/mcp', { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
    env,
    fetcher
  );
  const listJson = await listRes.json();
  assert.deepEqual(
    listJson.result.tools.map(t => t.name),
    ['buscar_cronica', 'vincular_reel']
  );

  const callRes = await handleRequest(
    authRequest('/mcp', {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: {
        name: 'vincular_reel',
        arguments: {
          story_id: 'story-hidden-01',
          reel_shortcode: 'McpReel12345',
          published_at: '2026-12-30T15:00:00Z'
        }
      }
    }),
    env,
    fetcher
  );
  assert.equal(callRes.status, 200);
  const callJson = await callRes.json();
  assert.equal(callJson.result.isError, false);
  assert.equal(callJson.result.structuredContent.success, true);
  assert.equal(callJson.result.structuredContent.shortcode, 'McpReel12345');
});

test('10. Sincronización posterior (update-catalog-story) conserva visibilidad y Reel vinculado por Sophia', async () => {
  const staleLocalCatalog = makeBaseCatalog();
  const bucket = new MockR2Bucket(makeBaseCatalog());
  const env = makeEnv(bucket);
  const { fetcher } = makeMockFetcher();

  const linkRes = await handleRequest(
    authRequest('/api/vincular-reel', {
      story_id: 'story-hidden-01',
      reel_shortcode: 'SyncSafe9999',
      published_at: '2026-12-30T16:00:00Z'
    }),
    env,
    fetcher
  );
  assert.equal(linkRes.status, 200);

  const r2AfterSophia = bucket.readParsed(PRIMARY_KEY);
  mergeR2LiveStateIntoLocal(staleLocalCatalog, r2AfterSophia);

  const mergedStory = staleLocalCatalog.find(s => s.id === 'story-hidden-01');
  assert.equal(mergedStory.instagramUrl, 'https://www.instagram.com/reel/SyncSafe9999/');
  assert.equal(mergedStory.isHidden, false);
  assert.equal(mergedStory.isLatestReel, true);
  assert.equal(mergedStory.igPublishedAt, '2026-12-30T16:00:00.000Z');
  assert.equal(mergedStory.publishedAt, '2026-12-30T16:00:00.000Z');
  assert.equal(mergedStory.instagramUrlEn, 'https://www.instagram.com/reel/EngReel12345/');
});
