import type { Env } from './types.ts';

const MIN_TOKEN_LENGTH = 32;

async function sha256Bytes(text: string): Promise<Uint8Array> {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return new Uint8Array(digest);
}

export async function constantTimeEquals(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([sha256Bytes(a), sha256Bytes(b)]);
  if (hashA.length !== hashB.length) return false;
  let diff = 0;
  for (let i = 0; i < hashA.length; i++) {
    diff |= hashA[i] ^ hashB[i];
  }
  return diff === 0;
}

export function extractBearerOrApiKey(request: Request): string | null {
  // Never accept tokens in URL query parameters (prevents accidental logging/leakage)
  const authHeader = request.headers.get('authorization') || '';
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    return token || null;
  }
  const apiKeyHeader = (request.headers.get('x-api-key') || '').trim();
  if (apiKeyHeader) return apiKeyHeader;
  return null;
}

export interface AuthCheckResult {
  ok: boolean;
  status: number;
  error_code?: string;
  message?: string;
}

export async function verifySophiaAuth(request: Request, env: Env): Promise<AuthCheckResult> {
  const expected = (env.SOPHIA_API_TOKEN || '').trim();
  if (expected.length < MIN_TOKEN_LENGTH) {
    return {
      ok: false,
      status: 503,
      error_code: 'AUTH_NOT_CONFIGURED',
      message: 'El token de servicio dedicado no está configurado en el servidor.'
    };
  }

  const url = new URL(request.url);
  if (url.searchParams.has('token') || url.searchParams.has('api_key') || url.searchParams.has('key')) {
    return {
      ok: false,
      status: 400,
      error_code: 'TOKEN_IN_URL_FORBIDDEN',
      message: 'Las credenciales deben enviarse solo por cabecera Authorization: Bearer o X-API-Key, nunca en la URL.'
    };
  }

  const supplied = extractBearerOrApiKey(request);
  if (!supplied || supplied.length > 512) {
    return {
      ok: false,
      status: 401,
      error_code: 'UNAUTHORIZED',
      message: 'Credenciales ausentes o inválidas.'
    };
  }

  const valid = await constantTimeEquals(supplied, expected);
  if (!valid) {
    return {
      ok: false,
      status: 401,
      error_code: 'UNAUTHORIZED',
      message: 'Credenciales ausentes o inválidas.'
    };
  }

  return { ok: true, status: 200 };
}
