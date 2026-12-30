import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { handleRequest } from '../src/index.ts';

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
    const [key, ...rest] = trimmed.split('=');
    const val = rest.join('=').trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
}

const repoRoot = path.resolve(import.meta.dirname, '../../..');
loadEnvFile(path.join(repoRoot, '.env'));

const accountId = process.env.CLOUDFLARE_R2_ACCOUNT_ID;
const accessKeyId = process.env.CLOUDFLARE_R2_ACCESS_KEY_ID;
const secretAccessKey = process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY;
const bucketName = process.env.CLOUDFLARE_R2_BUCKET || 'nexo-gaming-news-videos';

if (!accountId || !accessKeyId || !secretAccessKey) {
  console.error('Missing R2 credentials in .env');
  process.exit(1);
}

const s3 = new S3Client({
  region: 'auto',
  endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId, secretAccessKey }
});

const res = await s3.send(new GetObjectCommand({ Bucket: bucketName, Key: 'catalog/stories_catalog.json' }));
const liveRaw = await res.Body.transformToString();
const liveEtag = res.ETag || '"live-readonly"';
const liveCatalog = JSON.parse(liveRaw);
console.log(`Loaded live R2 catalog (read-only): ${liveCatalog.length} stories, ETag=${liveEtag}`);

// Strictly read-only R2 bucket wrapper — any write attempt throws immediately
const readOnlyBucket = {
  async get(key) {
    if (key === 'catalog/stories_catalog.json') {
      return { etag: liveEtag, async text() { return liveRaw; } };
    }
    return null;
  },
  async put() {
    throw new Error('READ_ONLY_VIOLATION: No writes are allowed during read-only verification!');
  }
};

const EPHEMERAL_TOKEN = 'readonly_verify_ephemeral_token_0123456789abcdef';
const env = {
  CATALOG_BUCKET: readOnlyBucket,
  SOPHIA_API_TOKEN: EPHEMERAL_TOKEN,
  PUBLIC_SITE_URL: 'https://www.acordesocultos.com',
  R2_PRIMARY_KEY: 'catalog/stories_catalog.json',
  R2_MIRROR_KEY: 'acordes-ocultos/catalog/stories_catalog.json',
  WEB_CACHE_TTL_SECONDS: '30'
};

async function callMcp(name, args) {
  const req = new Request('https://worker.example/mcp', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${EPHEMERAL_TOKEN}`,
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: Date.now(),
      method: 'tools/call',
      params: { name, arguments: args }
    })
  });
  const response = await handleRequest(req, env, fetch);
  assert.equal(response.status, 200);
  const payload = await response.json();
  return payload.result.structuredContent;
}

const CASES = [
  { artista: 'Mecano', cancion: 'Un año más', expectedShortcode: 'Dhh1CiziCCd' },
  { artista: 'Néstor Zavarce', cancion: "Faltan cinco pa' las doce", expectedShortcode: 'DhkuHawRwQF' }
];

for (const c of CASES) {
  const search = await callMcp('buscar_cronica', { artista: c.artista, cancion: c.cancion });
  assert.equal(search.success, true);
  assert.ok(search.candidates.length >= 1, `Expected candidate for ${c.artista} - ${c.cancion}`);

  const top = search.candidates[0];
  assert.equal(top.reel_shortcode, c.expectedShortcode);
  assert.equal(top.is_public, true);
  assert.equal(top.is_hidden, false);
  // Ensure no hidden body keys exist on candidate metadata
  assert.equal('content' in top, false);
  assert.equal('articleMarkdown' in top, false);

  // Idempotent read-only verification via vincular_reel (must NOT call put())
  const idem = await callMcp('vincular_reel', {
    story_id: top.story_id,
    reel_shortcode: c.expectedShortcode,
    published_at: top.ig_published_at || '2026-12-30T00:00:00Z'
  });
  assert.equal(idem.success, true);
  assert.equal(idem.idempotent, true);
  assert.equal(idem.shortcode, c.expectedShortcode);
  assert.equal(idem.public_verification.http_status, 200);
  assert.equal(idem.public_verification.reel_visible, true);

  console.log(
    `✅ Verified read-only: ${c.artista} / ${c.cancion} -> story_id=${top.story_id}, shortcode=${c.expectedShortcode}, idempotent=true, public_http=${idem.public_verification.http_status}, reel_visible=${idem.public_verification.reel_visible}`
  );
}
