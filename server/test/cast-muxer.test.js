const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const { CastStreamMuxer, handleCastStreamHttpRequest, resolveCastProfile, isValidCastProfile } = require('../dist/cast');

function requestHttp(port, reqPath, opts = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        path: reqPath,
        method: opts.method || 'GET',
        headers: opts.headers || {},
        timeout: 8000,
      },
      (res) => {
        if (opts.streamBytes) {
          let buf = Buffer.alloc(0);
          res.on('data', (chunk) => {
            buf = Buffer.concat([buf, chunk]);
            if (buf.length >= opts.streamBytes) {
              req.destroy();
              resolve({ status: res.statusCode, headers: res.headers, body: buf });
            }
          });
          res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: buf }));
          return;
        }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
      },
    );
    req.on('error', (err) => {
      if (opts.streamBytes && err.code === 'ECONNRESET') return;
      reject(err);
    });
    req.end();
  });
}

async function run() {
  // 1. Profile validation
  assert.equal(isValidCastProfile('720p30'), true);
  assert.equal(isValidCastProfile('1080p30'), true);
  assert.equal(isValidCastProfile('1080p60'), true);
  assert.equal(isValidCastProfile('4k60'), false);
  assert.equal(resolveCastProfile('720p30').width, 1280);
  assert.equal(resolveCastProfile('1080p60').fps, 60);

  // 2. Start ephemeral HTTP server wrapping handleCastStreamHttpRequest
  let boundPort = 0;
  const muxer = new CastStreamMuxer({
    bind: null,
    getBaseUrl: () => `http://127.0.0.1:${boundPort}`,
  });

  const server = http.createServer((req, res) => {
    if (handleCastStreamHttpRequest(req, res, muxer)) return;
    res.writeHead(404);
    res.end('not-handled');
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  boundPort = server.address().port;

  try {
    // 3. Invalid token must be rejected
    const badToken = 'a'.repeat(48);
    const badRes = await requestHttp(boundPort, `/api/v1/cast/hls/${badToken}/index.m3u8`);
    assert.equal(badRes.status, 403, 'invalid HLS token should return 403');

    const badTsRes = await requestHttp(boundPort, `/api/v1/cast/ts/${badToken}/stream.ts`);
    assert.equal(badTsRes.status, 403, 'invalid MPEG-TS token should return 403');

    // 4. Path traversal must be rejected
    const travRes = await requestHttp(boundPort, `/api/v1/cast/hls/${badToken}/..%2Fsecret.txt`);
    assert.equal(travRes.status, 404, 'path traversal should return 404');

    // 5. CORS preflight for Chromecast Default Media Receiver (Origin: https://www.gstatic.com)
    const optRes = await requestHttp(boundPort, `/api/v1/cast/hls/${badToken}/index.m3u8`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://www.gstatic.com' },
    });
    assert.equal(optRes.status, 204);
    assert.equal(optRes.headers['access-control-allow-origin'], 'https://www.gstatic.com');

    // 5b. Untrusted external origin must NOT receive Access-Control-Allow-Origin
    const evilOptRes = await requestHttp(boundPort, `/api/v1/cast/hls/${badToken}/index.m3u8`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.example' },
    });
    assert.equal(evilOptRes.status, 204);
    assert.equal(evilOptRes.headers['access-control-allow-origin'], undefined);

    // 6. Start real FFmpeg muxer in `both` mode (HLS + MPEG-TS from single H.264+AAC encode)
    const snap = await muxer.start({ profile: '720p30', format: 'both', audio: false, videoSource: 'synthetic' });
    assert.ok(snap.urls.hls, 'HLS URL must be present');
    assert.ok(snap.urls.mpegts, 'MPEG-TS URL must be present');
    const token = muxer.getToken();
    const hlsDir = muxer.getHlsDir();
    assert.ok(token && token.length === 48);
    assert.ok(hlsDir && fs.existsSync(hlsDir));

    // 7. DLNA HEAD check on MPEG-TS endpoint
    const headTs = await requestHttp(boundPort, `/api/v1/cast/ts/${token}/stream.ts`, { method: 'HEAD' });
    assert.equal(headTs.status, 200);
    assert.equal(headTs.headers['content-type'], 'video/mpeg');
    assert.equal(headTs.headers['transfermode.dlna.org'], 'Streaming');
    assert.ok(headTs.headers['contentfeatures.dlna.org']);

    // 8. Live MPEG-TS stream check (verify real 0x47 sync byte + >= 1880 bytes)
    const tsData = await requestHttp(boundPort, `/api/v1/cast/ts/${token}/stream.ts`, { streamBytes: 1880 });
    assert.equal(tsData.status, 200);
    assert.ok(tsData.body.length >= 1880, `expected >= 1880 TS bytes, got ${tsData.body.length}`);
    assert.equal(tsData.body[0], 0x47, 'MPEG-TS stream must start with 0x47 sync byte');
    assert.equal(tsData.body[188], 0x47, 'second TS packet must align at offset 188');

    // 9. Wait for HLS playlist + first .ts segment
    const ready = await muxer.waitForHlsReady(8000);
    assert.equal(ready, true, 'HLS playlist did not become ready within 8s');

    const m3u8Res = await requestHttp(boundPort, `/api/v1/cast/hls/${token}/index.m3u8`, {
      headers: { Origin: 'https://www.gstatic.com' },
    });
    assert.equal(m3u8Res.status, 200);
    assert.equal(m3u8Res.headers['access-control-allow-origin'], 'https://www.gstatic.com');
    const m3u8Text = m3u8Res.body.toString('utf8');
    assert.ok(m3u8Text.includes('#EXTM3U'), 'playlist must contain #EXTM3U');
    const segMatch = m3u8Text.match(/(seg_\d{5}\.ts)/);
    assert.ok(segMatch, `playlist must reference a segment, got:\n${m3u8Text}`);

    const segRes = await requestHttp(boundPort, `/api/v1/cast/hls/${token}/${segMatch[1]}`);
    assert.equal(segRes.status, 200);
    assert.equal(segRes.headers['content-type'], 'video/mp2t');
    assert.ok(segRes.body.length > 188, 'HLS segment must have valid payload');
    assert.equal(segRes.body[0], 0x47, 'HLS segment must start with 0x47 TS sync byte');

    // 10. Stop and verify cleanup
    muxer.stop('test complete');
    assert.equal(muxer.isRunning(), false);
    assert.equal(muxer.validateToken(token), false);

    await new Promise((r) => setTimeout(r, 500));
    assert.equal(fs.existsSync(hlsDir), false, 'temporary HLS directory should be cleaned up on stop');

    console.log('PASS: cast-muxer.test.js (HLS + MPEG-TS + DLNA headers + Chromecast CORS + cleanup)');
  } finally {
    muxer.stop('finally');
    server.close();
  }
}

run().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});
