import { buscarCronica, vincularReel } from './catalog.ts';
import type { FetchLike } from './supabase.ts';
import type { Env } from './types.ts';

export const MCP_PROTOCOL_VERSION = '2025-03-26';

export const MCP_TOOLS = [
  {
    name: 'buscar_cronica',
    description:
      'Busca crónicas existentes en el catálogo vivo de Acordes Ocultos (R2) por artista y canción. Devuelve únicamente metadatos seguros de candidatas (story_id, slug, estado de visibilidad y Reel actual), sin exponer el contenido oculto.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        artista: {
          type: 'string',
          description: 'Nombre del artista o banda (ej. "Mecano", "Néstor Zavarce").'
        },
        cancion: {
          type: 'string',
          description: 'Título de la canción (ej. "Un año más", "Faltan cinco pa\' las doce").'
        }
      },
      required: ['artista', 'cancion']
    }
  },
  {
    name: 'vincular_reel',
    description:
      'Vincula un Reel oficial en español de @acordesocultos72 a una crónica existente mediante su story_id exacto y la hace visible en la web. No crea fichas nuevas, no borra ni sobrescribe enlaces distintos y no modifica la versión en inglés.',
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        story_id: {
          type: 'string',
          description: 'ID exacto de la crónica devuelto por buscar_cronica.'
        },
        reel_shortcode: {
          type: 'string',
          description: 'Shortcode exacto del Reel de Instagram (8-20 caracteres, ej. "Dhh1CiziCCd").'
        },
        published_at: {
          type: 'string',
          description: 'Fecha/hora ISO-8601 real de publicación del Reel (ej. "2026-12-30T13:07:26Z").'
        }
      },
      required: ['story_id', 'reel_shortcode', 'published_at']
    }
  }
] as const;

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

function rpcResult(id: string | number | null | undefined, result: unknown) {
  return { jsonrpc: '2.0', id: id ?? null, result };
}

function rpcError(id: string | number | null | undefined, code: number, message: string, data?: unknown) {
  return {
    jsonrpc: '2.0',
    id: id ?? null,
    error: data !== undefined ? { code, message, data } : { code, message }
  };
}

export async function handleMcpRequest(
  payload: unknown,
  env: Env,
  fetcher: FetchLike = fetch
): Promise<{ status: number; body: unknown }> {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { status: 400, body: rpcError(null, -32600, 'Invalid JSON-RPC request object.') };
  }

  const req = payload as JsonRpcRequest;
  if (req.jsonrpc !== '2.0' || typeof req.method !== 'string') {
    return { status: 400, body: rpcError(req.id, -32600, 'Expected jsonrpc "2.0" and a string method.') };
  }

  switch (req.method) {
    case 'initialize':
      return {
        status: 200,
        body: rpcResult(req.id, {
          protocolVersion: MCP_PROTOCOL_VERSION,
          capabilities: {
            tools: { listChanged: false }
          },
          serverInfo: {
            name: 'acordes-ocultos-sophia-publisher',
            version: '1.0.0'
          }
        })
      };

    case 'notifications/initialized':
      return { status: 202, body: null };

    case 'ping':
      return { status: 200, body: rpcResult(req.id, {}) };

    case 'tools/list':
      return {
        status: 200,
        body: rpcResult(req.id, { tools: MCP_TOOLS })
      };

    case 'tools/call': {
      const params = req.params || {};
      const toolName = typeof params.name === 'string' ? params.name : '';
      const args = (params.arguments && typeof params.arguments === 'object' ? params.arguments : {}) as Record<
        string,
        unknown
      >;

      if (toolName === 'buscar_cronica') {
        const res = await buscarCronica(env, {
          artista: typeof args.artista === 'string' ? args.artista : '',
          cancion: typeof args.cancion === 'string' ? args.cancion : ''
        });
        return {
          status: 200,
          body: rpcResult(req.id, {
            isError: !res.success,
            content: [{ type: 'text', text: JSON.stringify(res) }],
            structuredContent: res
          })
        };
      }

      if (toolName === 'vincular_reel') {
        const res = await vincularReel(
          env,
          {
            story_id: typeof args.story_id === 'string' ? args.story_id : '',
            reel_shortcode: typeof args.reel_shortcode === 'string' ? args.reel_shortcode : '',
            published_at: typeof args.published_at === 'string' ? args.published_at : ''
          },
          fetcher
        );
        return {
          status: 200,
          body: rpcResult(req.id, {
            isError: !res.success,
            content: [{ type: 'text', text: JSON.stringify(res) }],
            structuredContent: res
          })
        };
      }

      return {
        status: 200,
        body: rpcError(req.id, -32602, `Herramienta desconocida: "${toolName}".`)
      };
    }

    default:
      return {
        status: 200,
        body: rpcError(req.id, -32601, `Método MCP no soportado: "${req.method}".`)
      };
  }
}
