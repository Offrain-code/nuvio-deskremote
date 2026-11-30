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

function requestHttp(port, reqPath, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: reqPath, method, timeout: 6000 }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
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

    const activeState = JSON.parse((await requestHttp(boundPort, '/api/v1/cast/tv-state')).body);
    assert.equal(activeState.active, true);
    assert.equal(activeState.hlsReady, true);
    assert.ok(activeState.hlsUrl && activeState.hlsUrl.endsWith('/index.m3u8'));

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
