const assert = require('node:assert/strict');
const http = require('node:http');
const {
  CastManager,
  handleCastStreamHttpRequest,
  discoverAllCastDevices,
  isPrivateLanIpv4,
  startDlnaCast,
  stopDlnaCast,
  encodeCastMessage,
  decodeCastMessage,
  ChromecastSession,
} = require('../dist/cast');

function requestHttp(port, reqPath, method = 'GET', bodyStr = null, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const headers = {
      ...(bodyStr ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(bodyStr) } : {}),
      ...extraHeaders,
    };
    const req = http.request({ host: '127.0.0.1', port, path: reqPath, method, headers, timeout: 6000 }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

async function run() {
  // 1. LAN IPv4 validation
  assert.equal(isPrivateLanIpv4('192.168.1.6'), true);
  assert.equal(isPrivateLanIpv4('10.0.0.12'), true);
  assert.equal(isPrivateLanIpv4('172.16.0.5'), true);
  assert.equal(isPrivateLanIpv4('127.0.0.1'), true);
  assert.equal(isPrivateLanIpv4('8.8.8.8'), false);
  assert.equal(isPrivateLanIpv4('1.1.1.1'), false);

  // 2. CastV2 protobuf wire encode/decode roundtrip
  const payloadJson = JSON.stringify({ type: 'LAUNCH', appId: 'CC1AD845', requestId: 42 });
  const encoded = encodeCastMessage({
    protocolVersion: 0,
    sourceId: 'sender-0',
    destinationId: 'receiver-0',
    namespace: 'urn:x-cast:com.google.cast.receiver',
    payloadType: 0,
    payloadUtf8: payloadJson,
  });
  const decoded = decodeCastMessage(encoded);
  assert.equal(decoded.protocolVersion, 0);
  assert.equal(decoded.sourceId, 'sender-0');
  assert.equal(decoded.destinationId, 'receiver-0');
  assert.equal(decoded.namespace, 'urn:x-cast:com.google.cast.receiver');
  assert.equal(decoded.payloadType, 0);
  assert.equal(decoded.payloadUtf8, payloadJson);

  // 3. Chromecast LAN_ONLY guard blocks public hosts
  const ccSession = new ChromecastSession();
  const ccBlocked = await ccSession.start(
    { id: 'cc:ext', name: 'Ext', protocol: 'chromecast', host: '8.8.8.8', port: 8009 },
    'http://127.0.0.1:8787/api/v1/cast/hls/abc/index.m3u8',
  );
  assert.equal(ccBlocked.ok, false);
  assert.ok(ccBlocked.detail.includes('LAN_ONLY'));

  // 4. DLNA SOAP mock test (Stop -> SetAVTransportURI -> Play -> Stop) + LAN_ONLY guard
  const soapActions = [];
  const dlnaMock = http.createServer((req, res) => {
    const action = String(req.headers['soapaction'] || '');
    soapActions.push(action);
    let body = '';
    req.on('data', (c) => (body += c.toString('utf8')));
    req.on('end', () => {
      if (action.includes('SetAVTransportURI')) {
        assert.ok(body.includes('stream.ts'), 'SetAVTransportURI must include stream URL');
        assert.ok(body.includes('DIDL-Lite'), 'SetAVTransportURI must include DIDL-Lite metadata');
      }
      res.writeHead(200, { 'Content-Type': 'text/xml; charset="utf-8"' });
      res.end('<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/"><s:Body/></s:Envelope>');
    });
  });
  await new Promise((r) => dlnaMock.listen(0, '127.0.0.1', r));
  const dlnaPort = dlnaMock.address().port;

  try {
    const mockDevice = {
      id: `dlna:127.0.0.1:${dlnaPort}`,
      name: 'Mock Panasonic',
      protocol: 'dlna',
      host: '127.0.0.1',
      port: dlnaPort,
      avTransportUrl: '/dmr/control_2',
    };
    const dlnaStart = await startDlnaCast(mockDevice, 'http://127.0.0.1:8787/api/v1/cast/ts/abc/stream.ts');
    assert.equal(dlnaStart.ok, true);
    await stopDlnaCast(mockDevice);
    assert.ok(soapActions.some((a) => a.includes('#SetAVTransportURI')));
    assert.ok(soapActions.some((a) => a.includes('#Play')));
    assert.ok(soapActions.some((a) => a.includes('#Stop')));

    const dlnaBlocked = await startDlnaCast(
      { ...mockDevice, host: '8.8.8.8' },
      'http://127.0.0.1:8787/api/v1/cast/ts/abc/stream.ts',
    );
    assert.equal(dlnaBlocked.ok, false);
    assert.ok(dlnaBlocked.detail.includes('LAN_ONLY'));
  } finally {
    dlnaMock.close();
  }

  // 5. CastManager + Web Receiver (`/tv` + `/api/v1/cast/tv-state`) end-to-end
  let boundPort = 0;
  const manager = new CastManager({
    bind: null,
    getLanIp: () => '127.0.0.1',
    getPort: () => boundPort,
  });
  const srv = http.createServer((req, res) => {
    if (handleCastStreamHttpRequest(req, res, manager.muxer, manager)) return;
    res.writeHead(404);
    res.end('not-found');
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  boundPort = srv.address().port;

  try {
    const tvHtml = await requestHttp(boundPort, '/tv');
    assert.equal(tvHtml.status, 200);
    assert.ok(tvHtml.headers['content-type'].includes('text/html'));
    assert.ok(tvHtml.body.includes('Nuvio DeskRemote TV'));
    assert.ok(tvHtml.body.includes('Transmissão encerrada — aguardando nova sessão'));
    assert.ok(tvHtml.body.includes('Preparando vídeo da tela do PC...'));
    assert.ok(tvHtml.body.includes('document.documentElement.lang = lang'));
    assert.ok(tvHtml.body.includes('Stream ended — waiting for a new session'));

    // Oversized WebRTC offer must return 413 and destroy the request stream promptly
    const hugeOffer = await requestHttp(
      boundPort,
      '/api/v1/cast/webrtc/offer',
      'POST',
      JSON.stringify({ token: '0'.repeat(48), sdp: 'x'.repeat(70000) }),
    ).catch((err) => ({ status: 0, error: err.message }));
    if (hugeOffer.status !== 0) {
      assert.equal(hugeOffer.status, 413, 'Oversized WebRTC offer must return 413');
    }

    const idleState = JSON.parse((await requestHttp(boundPort, '/api/v1/cast/tv-state')).body);
    assert.equal(idleState.active, false);

    const startRes = await manager.start({
      deviceId: 'web:lan',
      profile: '720p30',
      audio: false,
      videoSource: 'synthetic',
    });
    assert.equal(startRes.ok, true);
    assert.equal(startRes.state.status, 'running');

    const ready = await manager.muxer.waitForHlsReady(8000);
    assert.equal(ready, true, 'Web Receiver HLS should become ready');

    // Cross-origin requests to /api/v1/cast/tv-state must be blocked
    const evilOriginState = await requestHttp(boundPort, '/api/v1/cast/tv-state', 'GET', null, {
      Origin: 'https://evil.example',
    });
    assert.equal(evilOriginState.status, 403, 'External Origin must be blocked on tv-state');

    // Unauthenticated tv-state must NOT expose sessionToken or hlsUrl
    const unauthState = JSON.parse((await requestHttp(boundPort, '/api/v1/cast/tv-state')).body);
    assert.equal(unauthState.active, true);
    assert.equal(unauthState.authRequired, true);
    assert.equal(unauthState.hlsUrl, null);
    assert.equal(unauthState.sessionToken, undefined);

    // Ephemeral token is embedded in webReceiverUrl (/tv?t=<48-hex>)
    const webUrl = new URL(startRes.state.webReceiverUrl);
    const sessionToken = webUrl.searchParams.get('t');
    assert.ok(sessionToken && /^[a-f0-9]{48}$/.test(sessionToken), 'webReceiverUrl must embed 48-hex token');

    const activeState = JSON.parse((await requestHttp(boundPort, `/api/v1/cast/tv-state?t=${sessionToken}`)).body);
    assert.equal(activeState.active, true);
    assert.equal(activeState.authRequired, false);
    assert.equal(activeState.hlsReady, true);
    assert.ok(activeState.hlsUrl && activeState.hlsUrl.endsWith('/index.m3u8'));
    assert.equal(activeState.webrtcAvailable, true);
    assert.equal(activeState.sessionToken, undefined);

    // 5b. WebRTC /tv offer/answer signaling (invalid token -> 403; broken SDP restores HLS; valid offer -> 200 answerSdp)
    const ndc = require('node-datachannel');
    const badOffer = await requestHttp(
      boundPort,
      '/api/v1/cast/webrtc/offer',
      'POST',
      JSON.stringify({ token: '0'.repeat(48), sdp: 'v=0\r\nm=video 9 UDP/TLS/RTP/SAVPF 96\r\n' }),
    );
    assert.equal(badOffer.status, 403, 'Invalid WebRTC cast token must return 403');

    const brokenSdpOffer = await requestHttp(
      boundPort,
      '/api/v1/cast/webrtc/offer',
      'POST',
      JSON.stringify({ token: sessionToken, sdp: 'not-a-valid-sdp' }),
    );
    assert.equal(brokenSdpOffer.status, 400, 'Broken SDP must fail with 400');
    assert.equal(manager.muxer.isRunning(), true, 'Failed WebRTC offer must restore HLS fallback muxer');

    const clientPc = new ndc.PeerConnection('test-tv-browser', { iceServers: [] });
    const vMedia = new ndc.Video('0', 'RecvOnly');
    vMedia.addH264Codec(96, 'level-asymmetry-allowed=1;packetization-mode=1;profile-level-id=42e01f');
    clientPc.addTrack(vMedia);
    const aMedia = new ndc.Audio('1', 'RecvOnly');
    aMedia.addOpusCodec(111);
    clientPc.addTrack(aMedia);
    clientPc.setLocalDescription('offer');
    await new Promise((r) => setTimeout(r, 200));
    const offerSdp = clientPc.localDescription().sdp;

    const okOffer = await requestHttp(
      boundPort,
      '/api/v1/cast/webrtc/offer',
      'POST',
      JSON.stringify({ token: sessionToken, sdp: offerSdp }),
    );
    assert.equal(okOffer.status, 200, `Valid WebRTC offer should return 200, got ${okOffer.status}: ${okOffer.body}`);
    const offerJson = JSON.parse(okOffer.body);
    assert.ok(offerJson.answerSdp && offerJson.answerSdp.includes('H264/90000'), 'answerSdp must negotiate H264');
    clientPc.close();

    await manager.stop('test done');
    const afterStop = JSON.parse((await requestHttp(boundPort, '/api/v1/cast/tv-state')).body);
    assert.equal(afterStop.active, false);
  } finally {
    await manager.stop('finally');
    srv.close();
  }

  // 6. Live LAN discovery check (informational + ensures web:lan is always returned)
  const discovered = await discoverAllCastDevices({ lanIp: '127.0.0.1', port: 8787, timeoutMs: 2200 });
  assert.ok(discovered.some((d) => d.id === 'web:lan'), 'web:lan target must always be present');
  console.log('DISCOVERED_ON_LAN:', JSON.stringify(discovered.map((d) => ({ id: d.id, name: d.name, protocol: d.protocol }))));
  console.log('PASS: cast-phase2.test.js (DLNA SOAP + CastV2 protobuf + LAN_ONLY + Web Receiver /tv + Discovery)');
}

run().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});
