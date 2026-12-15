import type { APIRoute } from 'astro';
import { adminConfig, PRIVATE_HEADERS, sameOrigin, SESSION_COOKIE, validSession } from '../../lib/admin-session';
import { clearStoriesCache } from '../../lib/stories';
import { getFromR2, getR2Client, saveToR2 } from '../../lib/r2';
import storiesCatalogFallback from '../../data/stories_catalog.json';
import fs from 'node:fs';
import path from 'node:path';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies }) => {
  if (!sameOrigin(request)) {
    return new Response(JSON.stringify({ success: false, error: 'Origen no autorizado' }), {
      status: 403,
      headers: { ...PRIVATE_HEADERS, 'Content-Type': 'application/json' }
    });
  }
  if (!validSession(cookies.get(SESSION_COOKIE)?.value, adminConfig())) {
    return new Response(JSON.stringify({ success: false, error: 'No autorizado' }), {
      status: 401,
      headers: { ...PRIVATE_HEADERS, 'Content-Type': 'application/json' }
    });
  }

  const SUPABASE_URL =
    import.meta.env.SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    'https://dsyxiowlipttwjuhoqio.supabase.co';

  const SUPABASE_KEY =
    import.meta.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    import.meta.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    '';

  try {
    const body = await request.json();
    const { storyId, slug, slugEn, articleSlug, isHidden, lang } = body || {};
    const isEn = lang === 'en';
    const nextHidden = Boolean(isHidden);

    // 1. Fetch and update R2 catalog — NEVER overwrite R2 with stale bundled fallback if R2 read fails
    const r2Enabled = Boolean(getR2Client());
    let catalog: any[] = [];
    try {
      const r2Data = await getFromR2<any[]>('catalog/stories_catalog.json');
      if (Array.isArray(r2Data) && r2Data.length > 0) {
        catalog = r2Data;
      }
    } catch (_) {}

    if (catalog.length === 0) {
      if (r2Enabled) {
        return new Response(
          JSON.stringify({
            success: false,
            error: 'No se pudo leer el catálogo vivo desde R2. Operación cancelada para proteger los enlaces de las demás crónicas; intenta de nuevo.'
          }),
          { status: 503, headers: { ...PRIVATE_HEADERS, 'Content-Type': 'application/json' } }
        );
      }
      if (Array.isArray(storiesCatalogFallback)) {
        catalog = JSON.parse(JSON.stringify(storiesCatalogFallback));
      }
    }

    const cleanSlug = (slug || storyId || '').toLowerCase().replace(/^historia-/, '').replace(/[^a-z0-9]/g, '');

    let catIdx = storyId ? catalog.findIndex((item: any) => item.id === storyId) : -1;
    if (catIdx < 0) {
      catIdx = catalog.findIndex((item: any) =>
        (slug && item.slug === slug) ||
        (articleSlug && item.articleSlug === articleSlug) ||
        (slugEn && item.slugEn === slugEn)
      );
    }
    if (catIdx < 0) {
      catIdx = catalog.findIndex((item: any) => {
        if (storyId && item.slug === storyId) return true;
        const iSlug = (item.slug || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        return Boolean(iSlug && cleanSlug && (iSlug === cleanSlug || iSlug.includes(cleanSlug)));
      });
    }

    if (catIdx >= 0) {
      if (isEn) {
        const targetArticleSlug = catalog[catIdx].articleSlug || articleSlug;
        catalog[catIdx].isHiddenEn = nextHidden;
        if (targetArticleSlug) {
          for (let i = 0; i < catalog.length; i++) {
            if (i !== catIdx && catalog[i].articleSlug === targetArticleSlug) {
              catalog[i].isHiddenEn = nextHidden;
            }
          }
        }
      } else {
        catalog[catIdx].isHidden = nextHidden;
        catalog[catIdx].status = nextHidden ? 'hidden' : 'published';
      }
    }

    let r2Saved = false;
    try {
      const ok1 = await saveToR2('catalog/stories_catalog.json', catalog);
      const ok2 = await saveToR2('acordes-ocultos/catalog/stories_catalog.json', catalog);
      r2Saved = ok1 || ok2;
    } catch (r2Err) {
      console.warn('[toggle-visibility] Error saving to R2:', r2Err);
    }

    // 2. Also update local file if present on disk
    try {
      const possiblePaths = [
        path.resolve(process.cwd(), 'src/data/stories_catalog.json'),
        path.resolve(process.cwd(), 'web/src/data/stories_catalog.json')
      ];
      for (const p of possiblePaths) {
        if (fs.existsSync(p)) {
          fs.writeFileSync(p, JSON.stringify(catalog, null, 2), 'utf8');
        }
      }
    } catch (_) {}

    // 3. Best-effort sync to Supabase (graceful fallback if egress quota is restricted)
    let targetRowId: string | null = null;
    if (SUPABASE_KEY && SUPABASE_URL) {
      try {
        const headers = {
          apikey: SUPABASE_KEY,
          authorization: `Bearer ${SUPABASE_KEY}`,
          'content-type': 'application/json'
        };

        const patchSupabaseRow = async (rowId: string, currentPlan: any) => {
          const patchPayload = isEn
            ? { production_plan: { ...currentPlan, is_hidden_en: nextHidden } }
            : {
                status: nextHidden ? 'hidden' : 'published',
                production_plan: { ...currentPlan, hidden: nextHidden, is_hidden: nextHidden }
              };
          await fetch(`${SUPABASE_URL}/rest/v1/published_news?id=eq.${rowId}`, {
            method: 'PATCH',
            headers: { ...headers, prefer: 'return=representation' },
            body: JSON.stringify(patchPayload)
          });
        };

        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(storyId || '');
        if (isUuid) {
          const getRes = await fetch(`${SUPABASE_URL}/rest/v1/published_news?id=eq.${storyId}&select=id,production_plan`, { headers });
          if (getRes.ok) {
            const rows = await getRes.json();
            if (Array.isArray(rows) && rows.length > 0) {
              targetRowId = rows[0].id;
              await patchSupabaseRow(targetRowId, rows[0].production_plan || {});
            }
          }
        }

        if (!targetRowId && cleanSlug) {
          const searchRes = await fetch(`${SUPABASE_URL}/rest/v1/published_news?select=id,title,production_plan&order=created_at.desc&limit=100`, { headers });
          if (searchRes.ok) {
            const rows = await searchRes.json();
            if (Array.isArray(rows)) {
              const match = rows.find((r: any) => {
                const rSlug = (r.production_plan?.slug || '').toLowerCase().replace(/[^a-z0-9]/g, '');
                return Boolean(rSlug && cleanSlug && rSlug === cleanSlug);
              });
              if (match) {
                targetRowId = match.id;
                await patchSupabaseRow(targetRowId, match.production_plan || {});
              }
            }
          }
        }
      } catch (sbErr: any) {
        console.warn('[toggle-visibility] Supabase sync skipped:', sbErr?.message);
      }
    }

    // 4. Invalidate in-memory cache
    clearStoriesCache();

    return new Response(
      JSON.stringify({
        success: true,
        lang: isEn ? 'en' : 'es',
        targetRowId: targetRowId || storyId,
        isHidden: nextHidden,
        r2Synced: r2Saved
      }),
      { status: 200, headers: { ...PRIVATE_HEADERS, 'Content-Type': 'application/json' } }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ success: false, error: err?.message || 'Error interno del servidor' }),
      { status: 500, headers: { ...PRIVATE_HEADERS, 'Content-Type': 'application/json' } }
    );
  }
};
