import * as fs from 'node:fs';
import * as http from 'node:http';
import * as path from 'node:path';
import type { CastStreamMuxer } from './castMuxer';
import type { CastManager } from './castManager';
import { isPrivateLanIpv4 } from './castDiscovery';
import { renderTvWebReceiverHtml } from './tvWebReceiver';

const HLS_ROUTE_RE = /^\/api\/v1\/cast\/hls\/([a-f0-9]{48})\/(index\.m3u8|seg_\d{5}\.ts)$/;
const MPEGTS_ROUTE_RE = /^\/api\/v1\/cast\/ts\/([a-f0-9]{48})\/stream\.ts$/;

const ALLOWED_CAST_ORIGIN_HOSTS = new Set(['www.gstatic.com', 'localhost', '127.0.0.1']);

export function isAllowedCastCorsOrigin(origin: string | undefined): boolean {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (ALLOWED_CAST_ORIGIN_HOSTS.has(host)) return true;
    return parsed.protocol === 'http:' && isPrivateLanIpv4(host);
  } catch {
    return false;
  }
}

export function isAllowedTvReceiverOrigin(req: http.IncomingMessage): boolean {
  const rawOrigin = Array.isArray(req.headers.origin) ? req.headers.origin[0] : req.headers.origin;
  if (!rawOrigin || !rawOrigin.trim()) return true;
  try {
    const parsed = new URL(rawOrigin.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const reqHost = (req.headers.host ?? '').trim().toLowerCase();
    if (reqHost && parsed.host.toLowerCase() === reqHost) return true;
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1') return true;
    return parsed.protocol === 'http:' && isPrivateLanIpv4(host);
  } catch {
    return false;
  }
}

function buildCastCorsHeaders(req: http.IncomingMessage): Record<string, string> {
  const rawOrigin = Array.isArray(req.headers.origin) ? req.headers.origin[0] : req.headers.origin;
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Range, Content-Type, Accept',
    Vary: 'Origin',
  };
  if (rawOrigin && isAllowedCastCorsOrigin(rawOrigin)) {
    headers['Access-Control-Allow-Origin'] = rawOrigin;
  }
  return headers;
}

/**
 * Handles LAN-only TV cast stream HTTP routes:
 * - `GET|HEAD|OPTIONS /api/v1/cast/hls/<token>/index.m3u8`
 * - `GET|HEAD|OPTIONS /api/v1/cast/hls/<token>/seg_00001.ts`
 * - `GET|HEAD|OPTIONS /api/v1/cast/ts/<token>/stream.ts`
 *
 * Caller MUST already enforce `LAN_ONLY` and `Host` header validation before invoking this handler.
 * Returns `true` if the request was handled (including 403/404 for `/api/v1/cast/(hls|ts)/...`).
 */
export function handleCastStreamHttpRequest(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  muxer: CastStreamMuxer,
  manager?: CastManager | null,
): boolean {
  const rawUrl = (req.url ?? '').split('?')[0];

  // Built-in LAN Web Receiver page (`GET /tv`) and its polling state (`GET /api/v1/cast/tv-state`)
  if (req.method === 'GET' && (rawUrl === '/tv' || rawUrl === '/tv/')) {
    const html = renderTvWebReceiverHtml();
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Length': String(Buffer.byteLength(html, 'utf8')),
    });
    res.end(html);
    return true;
  }

  if (req.method === 'GET' && rawUrl === '/api/v1/cast/tv-state') {
    if (!isAllowedTvReceiverOrigin(req)) {
      res.writeHead(403, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ error: 'FORBIDDEN_ORIGIN', message: 'Cross-origin browser requests are not allowed.' }));
      return true;
    }
    const parsedUrl = new URL(req.url ?? rawUrl, 'http://127.0.0.1');
    const queryToken = parsedUrl.searchParams.get('t')?.trim() ?? '';
    const headerToken = (Array.isArray(req.headers['x-cast-token']) ? req.headers['x-cast-token'][0] : req.headers['x-cast-token'])?.trim() ?? '';
    const token = queryToken || headerToken || null;
    const state = manager
      ? manager.getWebReceiverState(token)
      : { active: false, hlsReady: false, hlsUrl: null, profile: '720p30', webrtcAvailable: false, authRequired: false };
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    });
    res.end(JSON.stringify(state));
    return true;
  }

  // LAN-only WebRTC offer/answer signaling for the built-in `/tv` Web Receiver
  if (req.method === 'POST' && rawUrl === '/api/v1/cast/webrtc/offer') {
    if (!isAllowedTvReceiverOrigin(req)) {
      res.writeHead(403, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ error: 'FORBIDDEN_ORIGIN', message: 'Cross-origin browser requests are not allowed.' }));
      return true;
    }
    if (!manager) {
      res.writeHead(503, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ error: 'CAST_UNAVAILABLE' }));
      return true;
    }
    let body = '';
    let aborted = false;
    req.on('data', (chunk: Buffer) => {
      if (aborted) return;
      body += chunk.toString('utf8');
      if (body.length > 65536) {
        aborted = true;
        if (!res.headersSent) {
          res.writeHead(413, {
            'Content-Type': 'application/json',
            'Cache-Control': 'no-store',
            Connection: 'close',
          });
          res.end(JSON.stringify({ error: 'PAYLOAD_TOO_LARGE' }));
        }
        req.destroy();
      }
    });
    req.on('end', () => {
      if (aborted || res.writableEnded || res.destroyed) return;
      let parsed: { token?: unknown; sdp?: unknown } | null = null;
      try {
        parsed = JSON.parse(body) as { token?: unknown; sdp?: unknown };
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ error: 'INVALID_JSON' }));
        return;
      }
      const token = typeof parsed?.token === 'string' ? parsed.token.trim() : '';
      const sdp = typeof parsed?.sdp === 'string' ? parsed.sdp : '';
      if (!token || !sdp) {
        res.writeHead(400, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ error: 'MISSING_TOKEN_OR_SDP' }));
        return;
      }
      void manager.acceptWebRtcOffer(token, sdp).then((result) => {
        if (res.writableEnded || res.destroyed) return;
        if (!result.ok || !result.answerSdp) {
          const code = result.error?.includes('token') ? 403 : 400;
          res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
          res.end(JSON.stringify({ error: result.error ?? 'WEBRTC_FAILED' }));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ answerSdp: result.answerSdp, hasAudio: Boolean(result.hasAudio) }));
      });
    });
    return true;
  }

  if (!rawUrl.startsWith('/api/v1/cast/hls/') && !rawUrl.startsWith('/api/v1/cast/ts/')) {
    return false;
  }

  const corsHeaders = buildCastCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      ...corsHeaders,
      'Access-Control-Max-Age': '600',
    });
    res.end();
    return true;
  }

  const rawOrigin = Array.isArray(req.headers.origin) ? req.headers.origin[0] : req.headers.origin;
  if (rawOrigin && rawOrigin.trim() && !isAllowedCastCorsOrigin(rawOrigin.trim())) {
    res.writeHead(403, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ error: 'FORBIDDEN_ORIGIN', message: 'Cross-origin browser requests are not allowed.' }));
    return true;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { ...corsHeaders, 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'METHOD_NOT_ALLOWED' }));
    return true;
  }

  const hlsMatch = HLS_ROUTE_RE.exec(rawUrl);
  if (hlsMatch) {
    const [, token, filename] = hlsMatch;
    if (!muxer.validateToken(token)) {
      res.writeHead(403, { ...corsHeaders, 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'INVALID_CAST_TOKEN' }));
      return true;
    }

    const hlsDir = muxer.getHlsDir();
    if (!hlsDir) {
      res.writeHead(404, { ...corsHeaders, 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'HLS_NOT_ACTIVE' }));
      return true;
    }

    const filePath = path.join(hlsDir, filename);
    const resolved = path.resolve(filePath);
    if (!resolved.startsWith(path.resolve(hlsDir) + path.sep)) {
      res.writeHead(403, { ...corsHeaders, 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'FORBIDDEN_PATH' }));
      return true;
    }

    try {
      const stat = fs.statSync(resolved);
      if (!stat.isFile()) {
        res.writeHead(404, { ...corsHeaders, 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'NOT_FOUND' }));
        return true;
      }

      const isPlaylist = filename.endsWith('.m3u8');
      res.writeHead(200, {
        ...corsHeaders,
        'Content-Type': isPlaylist ? 'application/vnd.apple.mpegurl' : 'video/mp2t',
        'Content-Length': String(stat.size),
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      });
      if (req.method === 'HEAD') {
        res.end();
        return true;
      }
      const stream = fs.createReadStream(resolved);
      stream.on('error', () => {
        if (!res.headersSent) {
          res.writeHead(404, { ...corsHeaders, 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'SEGMENT_EXPIRED' }));
        } else {
          res.destroy();
        }
      });
      res.on('close', () => {
        if (!stream.destroyed) stream.destroy();
      });
      stream.pipe(res);
      return true;
    } catch {
      res.writeHead(404, { ...corsHeaders, 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'NOT_FOUND' }));
      return true;
    }
  }

  const tsMatch = MPEGTS_ROUTE_RE.exec(rawUrl);
  if (tsMatch) {
    const [, token] = tsMatch;
    if (!muxer.validateToken(token)) {
      res.writeHead(403, { ...corsHeaders, 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'INVALID_CAST_TOKEN' }));
      return true;
    }

    if (!muxer.isRunning()) {
      res.writeHead(404, { ...corsHeaders, 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'CAST_NOT_ACTIVE' }));
      return true;
    }

    const dlnaHeaders: Record<string, string> = {
      ...corsHeaders,
      'Content-Type': 'video/mpeg',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'Connection': 'keep-alive',
      'transferMode.dlna.org': 'Streaming',
      'contentFeatures.dlna.org': 'DLNA.ORG_OP=00;DLNA.ORG_CI=1;DLNA.ORG_FLAGS=01700000000000000000000000000000',
    };

    if (req.method === 'HEAD') {
      res.writeHead(200, dlnaHeaders);
      res.end();
      return true;
    }

    res.socket?.setNoDelay(true);
    res.writeHead(200, dlnaHeaders);
    const attached = muxer.attachMpegTsClient(res);
    if (!attached) {
      res.end();
    }
    return true;
  }

  res.writeHead(404, { ...corsHeaders, 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'NOT_FOUND' }));
  return true;
}
