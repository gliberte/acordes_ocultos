# Acordes Ocultos — Sophia Reel Publisher (Cloudflare Worker + Remote MCP)

Servicio dedicado en **Cloudflare Workers** con acceso directo por *binding* al bucket R2 `nexo-gaming-news-videos` para que **Sophia** pueda localizar crónicas extendidas en español y vincular automáticamente los Reels publicados en `@acordesocultos72`, sin iniciar sesión en el panel administrativo, sin depender del Mac local y sin disparar despliegues de Vercel por cada Reel.

---

## 1. Arquitectura y garantías de seguridad

- **Cero consumo de Vercel / Cero despliegues por Reel:** El Worker lee y actualiza directamente `catalog/stories_catalog.json` y `acordes-ocultos/catalog/stories_catalog.json` mediante R2 binding.
- **Autenticación dedicada e independiente del panel:** Usa el secreto `SOPHIA_API_TOKEN` (mínimo 32 caracteres), verificado en tiempo constante (SHA-256). No modifica ni relaja `/api/set-reel.ts` ni la autenticación del panel administrativo.
- **Alcance mínimo:** Solo expone 2 operaciones (`buscar_cronica` y `vincular_reel`). Rechaza tokens en query string (`?token=...`), nunca comparte credenciales de R2/Supabase con Sophia y nunca devuelve el cuerpo oculto de las crónicas en `buscar_cronica`.
- **Concurrencia segura (ETag / `onlyIf`):** Siempre lee el catálogo vivo desde R2, aplica la escritura condicional con `onlyIf: { etagMatches }` y reintenta (releyendo y revalidando) ante modificaciones simultáneas. Nunca sobrescribe a ciegas.
- **Integridad de ambas copias R2:** Nunca declara `success: true` si falla la copia espejo (`acordes-ocultos/catalog/stories_catalog.json`).
- **Validación estricta e idempotencia:**
  - Valida formato de `reel_shortcode` (`^[A-Za-z0-9_-]{8,20}$`, sin URL) y `published_at` (ISO-8601).
  - Exige existencia y unicidad exacta de `story_id` y `slug` (404 si no existe, 409 si es ambiguo).
  - Impide vincular un shortcode ya usado por otra crónica (409) o sobrescribir un Reel distinto ya existente en la misma ficha (409).
  - Si el mismo `reel_shortcode` ya está vinculado y visible en la misma crónica, responde `200` idempotente sin reescribir R2 ni Supabase.
  - Nunca crea fichas nuevas, nunca borra enlaces y nunca modifica campos de la versión inglesa (`*En`), textos, imágenes ni métricas.
- **Sincronización secundaria con Supabase:** Actualiza `published_news.production_plan` únicamente si existe una fila exacta única, preservando el objeto `production_plan` completo e informando errores parciales sin bloquear R2.
- **Verificación pública consciente de caché:** Comprueba `https://www.acordesocultos.com/historias/<slug>` e informa del TTL de caché en memoria de la web (`30s`).

---

## 2. Endpoints expuestos

Base URL tras desplegar:
`https://acordes-ocultos-sophia-publisher.<tu-subdominio>.workers.dev`

| Método | Ruta | Autenticación | Propósito |
| --- | --- | --- | --- |
| `GET` | `/health` | Pública (sin secretos) | Comprobación de salud del servicio |
| `POST` | `/mcp` | `Authorization: Bearer <TOKEN>` o `X-API-Key` | Servidor MCP remoto (JSON-RPC 2.0) |
| `POST` | `/api/buscar-cronica` | `Authorization: Bearer <TOKEN>` o `X-API-Key` | API HTTPS equivalente a `buscar_cronica` |
| `POST` | `/api/vincular-reel` | `Authorization: Bearer <TOKEN>` o `X-API-Key` | API HTTPS equivalente a `vincular_reel` |

---

## 3. Definición de herramientas (MCP y HTTPS)

### `buscar_cronica(artista, cancion)`
- **Entrada:** `{ "artista": "string", "cancion": "string" }`
- **Salida:** Lista de hasta 10 candidatas ordenadas por relevancia con **solo metadatos seguros**: `story_id`, `slug`, `article_slug`, `title`, `artist`, `song_title`, `category`, `is_hidden`, `is_public`, `instagram_url`, `reel_shortcode`, `ig_published_at`, `public_url`, `match_score`, `match_reason`.

### `vincular_reel(story_id, reel_shortcode, published_at)`
- **Entrada:**
  - `story_id` (string exacto devuelto por `buscar_cronica`)
  - `reel_shortcode` (string de 8–20 caracteres, ej. `Dhh1CiziCCd`, sin URL)
  - `published_at` (fecha ISO-8601 real de publicación en Instagram, ej. `2026-12-30T13:07:26Z`)
- **Salida:** `success`, `idempotent`, `story_id`, `slug`, `shortcode`, `instagram_url`, `published_at`, `public_url`, estado de `r2` (`primary_saved`, `mirror_saved`, `etag`, `retries`), estado de `supabase` (`attempted`, `synced`, `status`) y `public_verification` (`http_status`, `reel_visible`, `cache_ttl_seconds`, `note`).

---

## 4. Despliegue en Cloudflare Workers

Ejecutar desde `workers/sophia-reel-publisher/`:

```bash
cd workers/sophia-reel-publisher
npm install

# 1. Iniciar sesión en Cloudflare (una sola vez)
npx wrangler login

# 2. Generar un token dedicado de alta entropía en tu terminal (NO pegarlo en chats ni Git)
#    Guárdalo temporalmente en tu gestor de contraseñas para pegarlo en el formulario seguro de Composio
openssl rand -hex 32

# 3. Cargar el token como secreto en Cloudflare Worker
npx wrangler secret put SOPHIA_API_TOKEN

# 4. (Opcional) Cargar credenciales de Supabase para sincronización secundaria
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_SECRET_KEY

# 5. Desplegar el Worker
npm run deploy
```

> **Rotación / Revocación instantánea:** Para revocar el acceso de Sophia en cualquier momento, ejecuta `npx wrangler secret put SOPHIA_API_TOKEN` con un valor nuevo (o `npx wrangler secret delete SOPHIA_API_TOKEN`).

---

## 5. Conexión de Sophia vía Composio Custom MCP

Composio soporta **Custom Toolkits / Custom MCP Servers** sobre HTTPS con autenticación `API_KEY` + cabecera `Authorization: Bearer {{generic_api_key}}` desde el plan **Hobby (\$0/mes)** (100.000 llamadas/mes incluidas; cada ejecución de herramienta cuenta como 1 llamada).

- **Nombre sugerido del toolkit:** `Acordes Ocultos Sophia Publisher`
- **Slug esperado:** `acordes_ocultos_sophia_publisher` (o el prefijo `CUSTOM_...` que asigne Composio)
- **Endpoint HTTPS MCP:** `https://acordes-ocultos-sophia-publisher.<tu-subdominio>.workers.dev/mcp`
- **Esquema de autenticación:** `API_KEY` con cabecera:
  - `Authorization: Bearer {{generic_api_key}}`

### Procedimiento de conexión mediante formulario seguro
1. Abre el mismo proyecto/cuenta de **Composio** donde Sophia ya tiene conectada la cuenta de Instagram `@acordesocultos72`.
2. Crea un **Custom Toolkit / Custom MCP** apuntando al endpoint HTTPS `/mcp` del Worker con `auth_schemes`:
   ```json
   [
     {
       "mode": "API_KEY",
       "headers": {
         "Authorization": "Bearer {{generic_api_key}}"
       }
     }
   ]
   ```
3. Inicia la conexión de cuenta desde el **formulario seguro de Composio** (Connected Account / Auth Link) y pega allí el valor de `SOPHIA_API_TOKEN` (nunca en la URL ni en el prompt de Sophia).
4. Asigna el Custom Toolkit al perfil de Sophia junto con su herramienta de Instagram.

### Alternativa compatible sin costo adicional (si prefieres REST directo)
Si el entorno de Sophia utiliza herramientas HTTP personalizadas en lugar de Custom MCP, configura dos acciones HTTPS `POST` con cabecera `Authorization: Bearer <SECRET_EN_BOVEDA>` apuntando a:
- `POST https://acordes-ocultos-sophia-publisher.<tu-subdominio>.workers.dev/api/buscar-cronica`
- `POST https://acordes-ocultos-sophia-publisher.<tu-subdominio>.workers.dev/api/vincular-reel`

---

## 6. Protocolo operativo para Sophia

1. Cuando detecte un nuevo Reel publicado en `@acordesocultos72`, extraer: `artista`, `cancion`, `reel_shortcode` y `published_at` (ISO-8601).
2. Llamar a `buscar_cronica(artista, cancion)`.
3. Verificar que existe **una única candidata inequívoca**. Si hay 0 candidatas o varias ambiguas, **detenerse y notificar al usuario** sin intentar vincular.
4. Si la candidata ya tiene el mismo `reel_shortcode` y `is_public: true`, dar por confirmada la publicación sin cambios.
5. Si no tiene Reel asignado, llamar a `vincular_reel(story_id, reel_shortcode, published_at)`.
6. Reportar éxito total solo si `success === true`, `r2.primary_saved === true` y `r2.mirror_saved === true`. Si `public_verification.reel_visible === false` por el TTL de caché de 30s, esperar 35 segundos y volver a comprobar la URL pública.

---

## 7. Pruebas locales

```bash
cd workers/sophia-reel-publisher
npm run typecheck
npm test
```
