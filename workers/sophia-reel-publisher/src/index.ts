import { verifySophiaAuth } from './auth.ts';
import { buscarCronica, vincularReel } from './catalog.ts';
import { handleMcpRequest } from './mcp.ts';
import type { FetchLike } from './supabase.ts';
import type { Env } from './types.ts';

const SECURITY_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Referrer-Policy': 'no-referrer'
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: SECURITY_HEADERS
  });
}

export async function handleRequest(
  request: Request,
  env: Env,
  fetcher: FetchLike = fetch
): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';

  // Unauthenticated lightweight health probe (reveals zero secrets or catalog data)
  if (path === '/health' && request.method === 'GET') {
    return jsonResponse({
      ok: true,
      service: 'acordes-ocultos-sophia-publisher',
      version: '1.0.0'
    });
  }

  // All API and MCP routes strictly require dedicated service token authentication
  const auth = await verifySophiaAuth(request, env);
  if (!auth.ok) {
    return jsonResponse(
      {
        success: false,
        error_code: auth.error_code,
        message: auth.message
      },
      auth.status
    );
  }

  if (request.method !== 'POST') {
    return jsonResponse(
      {
        success: false,
        error_code: 'METHOD_NOT_ALLOWED',
        message: 'Solo se permiten peticiones POST en este endpoint.'
      },
      405
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse(
      {
        success: false,
        error_code: 'INVALID_JSON',
        message: 'El cuerpo de la petición debe ser JSON válido.'
      },
      400
    );
  }

  if (path === '/mcp') {
    const mcpRes = await handleMcpRequest(body, env, fetcher);
    if (mcpRes.status === 202 && mcpRes.body === null) {
      return new Response(null, { status: 202, headers: SECURITY_HEADERS });
    }
    return jsonResponse(mcpRes.body, mcpRes.status);
  }

  if (path === '/api/buscar-cronica') {
    const input = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
    const result = await buscarCronica(env, {
      artista: typeof input.artista === 'string' ? input.artista : '',
      cancion: typeof input.cancion === 'string' ? input.cancion : ''
    });
    return jsonResponse(result, result.status_code);
  }

  if (path === '/api/vincular-reel') {
    const input = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
    const result = await vincularReel(
      env,
      {
        story_id: typeof input.story_id === 'string' ? input.story_id : '',
        reel_shortcode: typeof input.reel_shortcode === 'string' ? input.reel_shortcode : '',
        published_at: typeof input.published_at === 'string' ? input.published_at : ''
      },
      fetcher
    );
    return jsonResponse(result, result.status_code);
  }

  return jsonResponse(
    {
      success: false,
      error_code: 'NOT_FOUND',
      message: 'Ruta no encontrada.'
    },
    404
  );
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return handleRequest(request, env);
  }
};
