import * as fs from 'node:fs';
import * as http from 'node:http';
import * as path from 'node:path';
import type { CastStreamMuxer } from './castMuxer';
import type { CastManager } from './castManager';
import { renderTvWebReceiverHtml } from './tvWebReceiver';

const HLS_ROUTE_RE = /^\/api\/v1\/cast\/hls\/([a-f0-9]{48})\/(index\.m3u8|seg_\d{5}\.ts)$/;
const MPEGTS_ROUTE_RE = /^\/api\/v1\/cast\/ts\/([a-f0-9]{48})\/stream\.ts$/;

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Range, Content-Type, Accept',
};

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
    const state = manager
      ? manager.getWebReceiverState()
      : { active: false, hlsReady: false, hlsUrl: null, profile: '720p30' };
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    });
    res.end(JSON.stringify(state));
    return true;
  }

  if (!rawUrl.startsWith('/api/v1/cast/hls/') && !rawUrl.startsWith('/api/v1/cast/ts/')) {
    return false;
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      ...CORS_HEADERS,
      'Access-Control-Max-Age': '600',
    });
    res.end();
    return true;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'METHOD_NOT_ALLOWED' }));
    return true;
  }

  const hlsMatch = HLS_ROUTE_RE.exec(rawUrl);
  if (hlsMatch) {
    const [, token, filename] = hlsMatch;
    if (!muxer.validateToken(token)) {
      res.writeHead(403, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'INVALID_CAST_TOKEN' }));
      return true;
    }

    const hlsDir = muxer.getHlsDir();
    if (!hlsDir) {
      res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'HLS_NOT_ACTIVE' }));
      return true;
    }

    const filePath = path.join(hlsDir, filename);
    const resolved = path.resolve(filePath);
    if (!resolved.startsWith(path.resolve(hlsDir) + path.sep)) {
      res.writeHead(403, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'FORBIDDEN_PATH' }));
      return true;
    }

    try {
      const stat = fs.statSync(resolved);
      if (!stat.isFile()) {
        res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'NOT_FOUND' }));
        return true;
      }

      const isPlaylist = filename.endsWith('.m3u8');
      res.writeHead(200, {
        ...CORS_HEADERS,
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
          res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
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
      res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'NOT_FOUND' }));
      return true;
    }
  }

  const tsMatch = MPEGTS_ROUTE_RE.exec(rawUrl);
  if (tsMatch) {
    const [, token] = tsMatch;
    if (!muxer.validateToken(token)) {
      res.writeHead(403, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'INVALID_CAST_TOKEN' }));
      return true;
    }

    if (!muxer.isRunning()) {
      res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'CAST_NOT_ACTIVE' }));
      return true;
    }

    const dlnaHeaders: Record<string, string> = {
      ...CORS_HEADERS,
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

  res.writeHead(404, { ...CORS_HEADERS, 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'NOT_FOUND' }));
  return true;
}
