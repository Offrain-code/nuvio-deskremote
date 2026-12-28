/**
 * Nuvio DeskRemote v1.3.0 — Self-hosted Auto-Sync E2E Worker (Cloudflare Workers + KV)
 *
 * Stores only end-to-end encrypted AES-256-GCM blobs under `sync:<syncId>` with a 7-day TTL.
 * Zero external dependencies. Deploy your own instance with `wrangler deploy`.
 */

const SYNC_ID_RE = /^[a-f0-9]{32,64}$/;
const MAX_BODY_BYTES = 4096;
const TTL_SECONDS = 604800; // 7 days

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: JSON_HEADERS,
  });
}

/**
 * Constant-time string comparison using UTF-8 byte lengths.
 * Avoids early return on character mismatch to prevent timing side channels.
 */
function timingSafeEqualString(a, b) {
  const enc = new TextEncoder();
  const ab = enc.encode(String(a));
  const bb = enc.encode(String(b));
  const maxLen = Math.max(ab.length, bb.length);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < maxLen; i += 1) {
    diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  }
  return diff === 0;
}

function isAuthorizedWrite(request, env) {
  const secret = typeof env.SYNC_WRITE_SECRET === 'string' ? env.SYNC_WRITE_SECRET.trim() : '';
  if (!secret) return true;
  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return false;
  return timingSafeEqualString(token, secret);
}

function isValidPayload(parsed) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return false;
  if (parsed.v !== 1) return false;
  if (typeof parsed.iv !== 'string' || parsed.iv.length < 12 || parsed.iv.length > 64) return false;
  if (typeof parsed.ciphertext !== 'string' || parsed.ciphertext.length < 16 || parsed.ciphertext.length > 3500) {
    return false;
  }
  if (typeof parsed.updatedAt !== 'number' || !Number.isFinite(parsed.updatedAt) || parsed.updatedAt <= 0) {
    return false;
  }
  return true;
}

async function readBoundedText(request, maxBytes) {
  const contentLength = request.headers.get('Content-Length');
  if (contentLength !== null) {
    const parsedLen = Number(contentLength);
    if (Number.isFinite(parsedLen) && parsedLen > maxBytes) {
      return { ok: false, error: 'payload_too_large' };
    }
  }
  if (!request.body) {
    const text = await request.text();
    const bytes = new TextEncoder().encode(text).byteLength;
    if (bytes > maxBytes) return { ok: false, error: 'payload_too_large' };
    return { ok: true, text };
  }
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      try {
        await reader.cancel();
      } catch {
        // ignore cancel errors
      }
      return { ok: false, error: 'payload_too_large' };
    }
    chunks.push(value);
  }
  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, text: new TextDecoder('utf-8', { fatal: false }).decode(combined) };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method.toUpperCase();

    if (method === 'GET' && pathname === '/health') {
      return jsonResponse({ ok: true, service: 'nuvio-deskremote-autosync', v: 1 }, 200);
    }

    const match = pathname.match(/^\/v1\/sync\/([^/]+)$/);
    if (!match) {
      return jsonResponse({ ok: false, error: 'not_found' }, 404);
    }

    const syncId = match[1];
    if (!SYNC_ID_RE.test(syncId)) {
      return jsonResponse({ ok: false, error: 'invalid_sync_id' }, 400);
    }

    if (!env.NUVIO_SYNC_KV) {
      return jsonResponse({ ok: false, error: 'kv_not_configured' }, 500);
    }

    const kvKey = `sync:${syncId}`;

    if (method === 'GET') {
      const stored = await env.NUVIO_SYNC_KV.get(kvKey);
      if (stored === null) {
        return jsonResponse({ ok: false, error: 'not_found' }, 404);
      }
      return new Response(stored, {
        status: 200,
        headers: JSON_HEADERS,
      });
    }

    if (method === 'PUT') {
      if (!isAuthorizedWrite(request, env)) {
        return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
      }
      const raw = await readBoundedText(request, MAX_BODY_BYTES);
      if (!raw.ok) {
        return jsonResponse({ ok: false, error: raw.error }, 413);
      }
      let parsed;
      try {
        parsed = JSON.parse(raw.text);
      } catch {
        return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
      }
      if (!isValidPayload(parsed)) {
        return jsonResponse({ ok: false, error: 'invalid_payload' }, 400);
      }
      const record = JSON.stringify({
        v: 1,
        iv: parsed.iv,
        ciphertext: parsed.ciphertext,
        updatedAt: parsed.updatedAt,
      });
      await env.NUVIO_SYNC_KV.put(kvKey, record, { expirationTtl: TTL_SECONDS });
      return jsonResponse({ ok: true, updatedAt: parsed.updatedAt }, 200);
    }

    if (method === 'DELETE') {
      if (!isAuthorizedWrite(request, env)) {
        return jsonResponse({ ok: false, error: 'unauthorized' }, 401);
      }
      await env.NUVIO_SYNC_KV.delete(kvKey);
      return jsonResponse({ ok: true }, 200);
    }

    return jsonResponse({ ok: false, error: 'method_not_allowed' }, 405);
  },
};
