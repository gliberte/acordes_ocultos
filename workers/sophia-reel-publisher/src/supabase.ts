import type { CatalogStory, Env, PersistenceSupabaseStatus } from './types.ts';

export type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

/**
 * Best-effort secondary sync to Supabase `published_news`.
 * Rules:
 * - Only runs if SUPABASE_URL and SUPABASE_SECRET_KEY are configured as Worker secrets.
 * - Matches ONLY if there is an exact unique row (never updates multiple/ambiguous rows).
 * - Preserves the entire existing `production_plan` object, updating only Spanish Reel fields.
 */
export async function syncReelToSupabase(
  env: Env,
  story: CatalogStory,
  instagramUrl: string,
  publishedAtIso: string,
  fetcher: FetchLike = fetch
): Promise<PersistenceSupabaseStatus> {
  const supabaseUrl = (env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const supabaseKey = (env.SUPABASE_SECRET_KEY || '').trim();
  const table = (env.SUPABASE_PUBLICATIONS_TABLE || 'published_news').trim();

  if (!supabaseUrl || !supabaseKey) {
    return {
      attempted: false,
      synced: false,
      status: 'skipped_not_configured',
      detail: 'Supabase no está configurado en los secretos del Worker.'
    };
  }

  const headers: Record<string, string> = {
    apikey: supabaseKey,
    authorization: `Bearer ${supabaseKey}`,
    'content-type': 'application/json'
  };

  try {
    const title = (story.title || '').trim();
    if (!title) {
      return {
        attempted: false,
        synced: false,
        status: 'skipped_no_title',
        detail: 'La ficha no tiene título para buscar coincidencia exacta en Supabase.'
      };
    }

    const queryUrl = `${supabaseUrl}/rest/v1/${encodeURIComponent(table)}?select=id,title,production_plan&title=eq.${encodeURIComponent(title)}`;
    const lookupRes = await fetcher(queryUrl, { method: 'GET', headers });

    if (!lookupRes.ok) {
      return {
        attempted: true,
        synced: false,
        status: 'lookup_failed',
        http_status: lookupRes.status,
        detail: `Supabase devolvió HTTP ${lookupRes.status} al consultar ${table}.`
      };
    }

    const rows = (await lookupRes.json()) as Array<{
      id: string;
      title?: string;
      production_plan?: Record<string, unknown> | null;
    }>;

    if (!Array.isArray(rows) || rows.length === 0) {
      return {
        attempted: true,
        synced: false,
        status: 'skipped_no_exact_match',
        http_status: lookupRes.status,
        detail: 'No se encontró ninguna fila exacta en published_news para esta crónica.'
      };
    }

    if (rows.length > 1) {
      return {
        attempted: true,
        synced: false,
        status: 'skipped_ambiguous_match',
        http_status: lookupRes.status,
        detail: `Se encontraron ${rows.length} filas con el mismo título en published_news; se omitió la escritura para evitar ambigüedad.`
      };
    }

    const row = rows[0];
    const existingPlan =
      row.production_plan && typeof row.production_plan === 'object' && !Array.isArray(row.production_plan)
        ? row.production_plan
        : {};

    const nextPlan: Record<string, unknown> = {
      ...existingPlan,
      instagram_reel_url: instagramUrl,
      instagram_url: instagramUrl,
      ig_published_at: publishedAtIso,
      is_hidden: false,
      hidden: false
    };

    const patchUrl = `${supabaseUrl}/rest/v1/${encodeURIComponent(table)}?id=eq.${encodeURIComponent(row.id)}`;
    const patchRes = await fetcher(patchUrl, {
      method: 'PATCH',
      headers: {
        ...headers,
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({ production_plan: nextPlan })
    });

    if (!patchRes.ok) {
      return {
        attempted: true,
        synced: false,
        status: 'patch_failed',
        http_status: patchRes.status,
        matched_row_id: row.id,
        detail: `Supabase devolvió HTTP ${patchRes.status} al actualizar la fila ${row.id}.`
      };
    }

    return {
      attempted: true,
      synced: true,
      status: 'synced',
      http_status: patchRes.status,
      matched_row_id: row.id
    };
  } catch (err) {
    return {
      attempted: true,
      synced: false,
      status: 'network_error',
      detail: err instanceof Error ? err.message : 'Error desconocido sincronizando Supabase.'
    };
  }
}
