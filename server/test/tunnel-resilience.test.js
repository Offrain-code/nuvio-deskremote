'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const { TokenStore } = require('../dist/auth.js');
const { normalizePublicTunnelHostname, saveUserConfig, loadConfig } = require('../dist/config.js');
const { isRequestFromTunnel } = require('../dist/serverUtils.js');
const { ScreenStateMachine } = require('../dist/state.js');
const { TunnelManager } = require('../dist/tunnel.js');
const { CompanionServer } = require('../dist/wsServer.js');

function createFakeChildProcess() {
  const proc = new EventEmitter();
  proc.stdout = new EventEmitter();
  proc.stderr = new EventEmitter();
  proc.killed = false;
  proc.kill = () => {
    proc.killed = true;
    return true;
  };
  return proc;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function httpJson(port, method, urlPath, headers = {}, body = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: '127.0.0.1', port, method, path: urlPath, headers },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try { json = JSON.parse(text); } catch { /* ignore */ }
          resolve({ status: res.statusCode, text, json });
        });
      },
    );
    req.on('error', reject);
    if (body !== null) req.write(body);
    req.end();
  });
}

test('normalizePublicTunnelHostname accepts valid public HTTPS hostnames and rejects LAN/IP/malformed', () => {
  assert.equal(normalizePublicTunnelHostname('nuvio.example.com'), 'https://nuvio.example.com');
  assert.equal(normalizePublicTunnelHostname('https://Remote.Example.COM/'), 'https://remote.example.com');
  assert.equal(normalizePublicTunnelHostname('sub.domain.example.co.uk'), 'https://sub.domain.example.co.uk');

  assert.equal(normalizePublicTunnelHostname(''), null);
  assert.equal(normalizePublicTunnelHostname(null), null);
  assert.equal(normalizePublicTunnelHostname('http://nuvio.example.com'), null);
  assert.equal(normalizePublicTunnelHostname('https://nuvio.example.com:8443'), null);
  assert.equal(normalizePublicTunnelHostname('https://nuvio.example.com/path'), null);
  assert.equal(normalizePublicTunnelHostname('https://nuvio.example.com?a=1'), null);
  assert.equal(normalizePublicTunnelHostname('https://user@nuvio.example.com'), null);
  assert.equal(normalizePublicTunnelHostname('https://bad host.example.com'), null);
  assert.equal(normalizePublicTunnelHostname('localhost'), null);
  assert.equal(normalizePublicTunnelHostname('pc.local'), null);
  assert.equal(normalizePublicTunnelHostname('192.168.1.25'), null);
  assert.equal(normalizePublicTunnelHostname('10.0.0.5'), null);
  assert.equal(normalizePublicTunnelHostname('127.0.0.1'), null);
  assert.equal(normalizePublicTunnelHostname('::1'), null);
  assert.equal(normalizePublicTunnelHostname('singlelabel'), null);
});

test('TunnelManager health check detects zombie tunnel after 3 failures, emits reconnecting, and restarts with backoff', async () => {
  const spawns = [];
  const snapshots = [];
  let probeCalls = 0;

  const tm = new TunnelManager(
    8787,
    (snap) => snapshots.push({ ...snap }),
    {
      mode: 'quick',
      expectedServerId: 'srv-test',
      resolveExeFn: () => 'fake-cloudflared',
      spawnFn: (exe, args, opts) => {
        const proc = createFakeChildProcess();
        spawns.push({ exe, args, opts, proc });
        return proc;
      },
      probeFn: async () => {
        probeCalls += 1;
        return { ok: false, serverId: null };
      },
      hasActiveTunnelClient: () => false,
      healthGraceMs: 20,
      healthIntervalMs: 25,
      healthMaxFailures: 3,
      backoffMs: [30, 60, 120],
    },
  );

  try {
    tm.start();
    await wait(15);
    assert.equal(spawns.length, 1);

    spawns[0].proc.stderr.emit('data', Buffer.from('https://demo-one.trycloudflare.com\n'));
    await wait(180);

    assert.ok(probeCalls >= 3, `expected >= 3 probe calls, got ${probeCalls}`);
    assert.equal(spawns[0].proc.killed, true, 'zombie cloudflared process should be killed');
    assert.ok(spawns.length >= 2, `expected respawn after health failure, got ${spawns.length}`);
    assert.ok(
      snapshots.some((s) => s.status === 'reconnecting'),
      `expected reconnecting snapshot, got ${JSON.stringify(snapshots)}`,
    );
  } finally {
    tm.stop();
  }
});

test('TunnelManager suppresses HTTP health probes and restart when active tunnel WS client exists', async () => {
  const spawns = [];
  const snapshots = [];
  let probeCalls = 0;

  const tm = new TunnelManager(
    8787,
    (snap) => snapshots.push({ ...snap }),
    {
      mode: 'quick',
      expectedServerId: 'srv-test',
      resolveExeFn: () => 'fake-cloudflared',
      spawnFn: () => {
        const proc = createFakeChildProcess();
        spawns.push(proc);
        return proc;
      },
      probeFn: async () => {
        probeCalls += 1;
        return { ok: false, serverId: null };
      },
      hasActiveTunnelClient: () => true,
      healthGraceMs: 15,
      healthIntervalMs: 20,
      healthMaxFailures: 3,
      backoffMs: [25, 50],
    },
  );

  try {
    tm.start();
    await wait(10);
    spawns[0].stderr.emit('data', Buffer.from('https://active-client.trycloudflare.com\n'));
    await wait(140);

    assert.equal(probeCalls, 0, 'probe should be skipped while active tunnel client exists');
    assert.equal(spawns.length, 1, 'should not restart healthy tunnel with active WS client');
    assert.equal(spawns[0].killed, false);
    assert.equal(tm.getStatus(), 'active');
  } finally {
    tm.stop();
  }
});

test('TunnelManager named mode passes TUNNEL_TOKEN via env (never argv), verifies server_id, and stops on invalid token', async () => {
  const secretToken = 'cf_secret_token_should_not_appear_in_args';
  const spawns = [];
  const snapshots = [];
  let returnWrongServerId = true;

  const tm = new TunnelManager(
    8787,
    (snap) => snapshots.push({ ...snap }),
    {
      mode: 'named',
      hostname: 'https://my-pc.example.com',
      token: secretToken,
      expectedServerId: 'srv-expected',
      resolveExeFn: () => 'fake-cloudflared',
      spawnFn: (exe, args, opts) => {
        const proc = createFakeChildProcess();
        spawns.push({ exe, args, opts, proc });
        return proc;
      },
      probeFn: async (url) => {
        assert.equal(url, 'https://my-pc.example.com');
        if (returnWrongServerId) return { ok: true, serverId: 'srv-other-pc' };
        return { ok: true, serverId: 'srv-expected' };
      },
      namedReadyFallbackMs: 500,
      healthGraceMs: 50,
      healthIntervalMs: 40,
      healthMaxFailures: 5,
    },
  );

  try {
    tm.start();
    await wait(15);
    assert.equal(spawns.length, 1);
    assert.deepEqual(spawns[0].args, ['tunnel', '--no-autoupdate', 'run']);
    assert.equal(spawns[0].args.join(' ').includes(secretToken), false);
    assert.equal(spawns[0].opts.env.TUNNEL_TOKEN, secretToken);

    spawns[0].proc.stderr.emit('data', Buffer.from('Registered tunnel connection connIndex=0\n'));
    await wait(25);
    assert.notEqual(tm.getStatus(), 'active', 'wrong server_id must not transition to active');

    returnWrongServerId = false;
    await wait(60);
    assert.equal(tm.getStatus(), 'active');
    assert.equal(tm.getUrl(), 'https://my-pc.example.com');

    // Invalid token must emit error=invalid_tunnel_token and not loop
    spawns[0].proc.stderr.emit('data', Buffer.from('ERR failed to parse token: invalid\n'));
    await wait(60);
    assert.equal(tm.getStatus(), 'error');
    assert.equal(tm.getError(), 'invalid_tunnel_token');
    assert.equal(spawns.length, 1, 'invalid token must not trigger restart loop');
  } finally {
    tm.stop();
  }
});

test('isRequestFromTunnel recognizes configured custom hostname for LAN_ONLY blocking', () => {
  const req = {
    headers: { host: 'my-pc.example.com' },
    socket: { remoteAddress: '127.0.0.1' },
  };
  assert.equal(isRequestFromTunnel(req, null), false);
  assert.equal(isRequestFromTunnel(req, 'https://my-pc.example.com'), true);
  assert.equal(isRequestFromTunnel(req, 'other.example.com'), false);
});

test('CompanionServer enforces LAN_ONLY on custom tunnel host and protects tunnel token as write-only', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nuvio-tunnel-srv-'));
  const prevXdg = process.env.XDG_CONFIG_HOME;
  const prevAppData = process.env.APPDATA;
  process.env.XDG_CONFIG_HOME = tmpDir;
  process.env.APPDATA = tmpDir;

  const port = 19787 + Math.floor(Math.random() * 500);
  const ipcToken = 'local_ipc_secret_tunnel_test_123456';
  const secretToken = 'super_secret_cf_tunnel_token_value';
  const state = new ScreenStateMachine();
  const fakeInjector = {
    resolveNuvioExePath: () => null,
    setNuvioExePath: () => undefined,
    getBind: () => ({ GetSystemMetrics: () => 1920 }),
    handleWindowAction: async () => ({ ok: false, code: 'NUVIO_NOT_FOUND', message: 'not found' }),
  };
  const fakeScreen = {
    setStatusCb: () => undefined,
    setFrameCb: () => undefined,
    setAudioCb: () => undefined,
    isRunning: () => false,
    stopIfOwner: () => false,
    stop: () => false,
    cursorNorm: () => ({ nx: 0.5, ny: 0.5, visible: false }),
    activeMonitor: () => 1,
  };
  const tokenStore = new TokenStore(tmpDir);
  const srv = new CompanionServer({
    cfg: {
      port,
      loopback: false,
      nuvioExePath: null,
      nuvioLogPath: null,
      apkPath: null,
      nuvioWindowTitle: 'Nuvio HTPC',
      playerEnterMarkers: [],
      playerExitMarkers: [],
      auth: { mode: 'open' },
      tunnel: {
        enabled: false,
        mode: 'quick',
        hostname: 'https://custom-host.example.com',
        token: null,
      },
      screen: { encoder: 'libx264', bitrateKbps: 2500, gopSeconds: 2, portRangeBegin: 60000, portRangeEnd: 60100 },
    },
    state,
    injector: fakeInjector,
    screen: fakeScreen,
    logtail: null,
    tokenStore,
    localIpcToken: ipcToken,
  });

  srv.start();
  await wait(120);

  try {
    // 1. Custom tunnel hostname must be blocked as LAN_ONLY on pairing endpoints
    const pairViaCustomHost = await httpJson(port, 'GET', '/api/v1/pair/status', {
      Host: 'custom-host.example.com',
    });
    assert.equal(pairViaCustomHost.status, 403);
    assert.equal(pairViaCustomHost.json.error, 'LAN_ONLY');

    // 2. Named mode without token must return 400 INVALID_NAMED_TUNNEL_CONFIG
    const badNamed = await httpJson(
      port,
      'POST',
      '/api/v1/local/config',
      { Host: `127.0.0.1:${port}`, 'X-Nuvio-Local-Token': ipcToken, 'Content-Type': 'application/json' },
      JSON.stringify({ tunnel_mode: 'named', tunnel_hostname: 'https://custom-host.example.com' }),
    );
    assert.equal(badNamed.status, 400);
    assert.equal(badNamed.json.error, 'INVALID_NAMED_TUNNEL_CONFIG');

    // 3. Invalid hostname must return 400 INVALID_NAMED_TUNNEL_CONFIG
    const badHost = await httpJson(
      port,
      'POST',
      '/api/v1/local/config',
      { Host: `127.0.0.1:${port}`, 'X-Nuvio-Local-Token': ipcToken, 'Content-Type': 'application/json' },
      JSON.stringify({ tunnel_mode: 'named', tunnel_hostname: 'http://192.168.1.5', tunnel_token: secretToken }),
    );
    assert.equal(badHost.status, 400);
    assert.equal(badHost.json.error, 'INVALID_NAMED_TUNNEL_CONFIG');

    // 4. Saving valid named config persists token without ever returning its value
    const saved = await httpJson(
      port,
      'POST',
      '/api/v1/local/config',
      { Host: `127.0.0.1:${port}`, 'X-Nuvio-Local-Token': ipcToken, 'Content-Type': 'application/json' },
      JSON.stringify({ tunnel_mode: 'named', tunnel_hostname: 'Custom-Host.Example.COM', tunnel_token: secretToken }),
    );
    assert.equal(saved.status, 200);
    assert.equal(saved.json.tunnel_mode, 'named');
    assert.equal(saved.json.tunnel_hostname, 'https://custom-host.example.com');
    assert.equal(saved.json.tunnel_has_token, true);
    assert.equal(saved.text.includes(secretToken), false);

    // 5. GET /api/v1/local/config must never leak token
    const getCfg = await httpJson(port, 'GET', '/api/v1/local/config', {
      Host: `127.0.0.1:${port}`,
      'X-Nuvio-Local-Token': ipcToken,
    });
    assert.equal(getCfg.status, 200);
    assert.equal(getCfg.json.tunnel_has_token, true);
    assert.equal(getCfg.text.includes(secretToken), false);

    // 6. Omitting token preserves saved token in config.json; empty string clears it
    saveUserConfig({ tunnel: { hostname: 'https://second.example.com' } });
    const reloadedPreserved = loadConfig(tmpDir);
    assert.equal(reloadedPreserved.tunnel.token, secretToken);
    assert.equal(reloadedPreserved.tunnel.hostname, 'https://second.example.com');

    saveUserConfig({ tunnel: { token: '' } });
    const reloadedCleared = loadConfig(tmpDir);
    assert.equal(reloadedCleared.tunnel.token, null);
  } finally {
    srv.stop();
    if (prevXdg === undefined) delete process.env.XDG_CONFIG_HOME; else process.env.XDG_CONFIG_HOME = prevXdg;
    if (prevAppData === undefined) delete process.env.APPDATA; else process.env.APPDATA = prevAppData;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('TunnelManager tolerates dns_not_found during quick tunnel warm-up, then enforces healthMaxFailures after confirmation', async () => {
  const spawns = [];
  let probeCalls = 0;

  const tm = new TunnelManager(
    8787,
    () => {},
    {
      mode: 'quick',
      expectedServerId: 'srv-test',
      resolveExeFn: () => 'fake-cloudflared',
      spawnFn: () => {
        const proc = createFakeChildProcess();
        spawns.push(proc);
        return proc;
      },
      probeFn: async () => {
        probeCalls += 1;
        // First 3 probes fail with dns_not_found (warm-up) -> must NOT kill
        if (probeCalls <= 3) return { ok: false, reason: 'dns_not_found' };
        // 4th probe succeeds -> confirms tunnel for this proc
        if (probeCalls === 4) return { ok: true, serverId: 'srv-test' };
        // Subsequent probes fail with dns_not_found -> now healthMaxFailures (3) applies
        return { ok: false, reason: 'dns_not_found' };
      },
      hasActiveTunnelClient: () => false,
      healthGraceMs: 15,
      healthIntervalMs: 20,
      healthMaxFailures: 3,
      dnsWarmupMaxFailures: 6,
      backoffMs: [30, 60, 120],
    },
  );

  try {
    tm.start();
    await wait(10);
    spawns[0].stderr.emit('data', Buffer.from('https://dns-warmup.trycloudflare.com\n'));

    // After 4 probes (~110ms), process must still be alive and active
    await wait(115);
    assert.ok(probeCalls >= 4, `expected >= 4 probes, got ${probeCalls}`);
    assert.equal(spawns[0].killed, false, 'process must survive 3 dns_not_found failures during warm-up');
    assert.equal(spawns.length, 1);
    assert.equal(tm.getStatus(), 'active');

    // Now 3 more consecutive failures after confirmation must kill and respawn
    await wait(140);
    assert.equal(spawns[0].killed, true, 'process must be killed after healthMaxFailures post-confirmation');
    assert.ok(spawns.length >= 2, `expected respawn after post-confirmation failures, got ${spawns.length}`);
  } finally {
    tm.stop();
  }
});

test('TunnelManager does not reset backoffIndex when quick tunnel URL banner appears before /health succeeds', async () => {
  const spawns = [];
  const spawnTimes = [];

  const tm = new TunnelManager(
    8787,
    () => {},
    {
      mode: 'quick',
      expectedServerId: 'srv-test',
      resolveExeFn: () => 'fake-cloudflared',
      spawnFn: () => {
        const proc = createFakeChildProcess();
        spawns.push(proc);
        spawnTimes.push(Date.now());
        // Emit banner immediately so old bug would reset backoffIndex back to 0 every spawn
        setImmediate(() => {
          proc.stderr.emit('data', Buffer.from(`https://loop-${spawns.length}.trycloudflare.com\n`));
        });
        return proc;
      },
      probeFn: async () => ({ ok: false, reason: 'http_502' }),
      hasActiveTunnelClient: () => false,
      healthGraceMs: 10,
      healthIntervalMs: 15,
      healthMaxFailures: 1,
      backoffMs: [35, 110, 220],
    },
  );

  try {
    tm.start();
    // Wait for 3 spawns: spawn0 -> (probe + 35ms) -> spawn1 -> (probe + 110ms) -> spawn2
    const deadline = Date.now() + 800;
    while (spawns.length < 3 && Date.now() < deadline) {
      await wait(10);
    }
    assert.ok(spawns.length >= 3, `expected at least 3 spawns, got ${spawns.length}`);
    const gap1 = spawnTimes[1] - spawnTimes[0];
    const gap2 = spawnTimes[2] - spawnTimes[1];
    assert.ok(
      gap2 >= gap1 + 40,
      `expected progressive backoff without reset on URL banner (gap1=${gap1}ms, gap2=${gap2}ms)`,
    );
  } finally {
    tm.stop();
  }
});

test('TunnelManager backs off with rateLimitBackoffMs and emits rate_limited error on HTTP 429', async () => {
  const spawns = [];
  const snapshots = [];

  const tm = new TunnelManager(
    8787,
    (snap) => snapshots.push({ ...snap }),
    {
      mode: 'quick',
      expectedServerId: 'srv-test',
      resolveExeFn: () => 'fake-cloudflared',
      spawnFn: () => {
        const proc = createFakeChildProcess();
        spawns.push(proc);
        return proc;
      },
      backoffMs: [20, 40],
      rateLimitBackoffMs: [180, 360],
    },
  );

  try {
    tm.start();
    await wait(10);
    assert.equal(spawns.length, 1);

    spawns[0].stderr.emit('data', Buffer.from('ERR quick tunnel provisioning failed with status 429\n'));
    spawns[0].emit('close', 1);

    await wait(60);
    assert.equal(spawns.length, 1, 'must not restart immediately after 429 rate limit');
    assert.equal(tm.getStatus(), 'reconnecting');
    assert.equal(tm.getError(), 'rate_limited');
    assert.ok(
      snapshots.some((s) => s.status === 'reconnecting' && s.error === 'rate_limited'),
      `expected reconnecting/rate_limited snapshot, got ${JSON.stringify(snapshots)}`,
    );

    // After rateLimitBackoffMs[0] (180ms), should attempt respawn
    await wait(170);
    assert.equal(spawns.length, 2, 'should respawn after rate limit backoff elapses');
  } finally {
    tm.stop();
  }
});

test('CompanionServer exposes minimal GET /health via tunnel only when enabled, keeping /apk and /api/v1/status LAN_ONLY', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nuvio-tunnel-health-'));
  const port = 20787 + Math.floor(Math.random() * 400);
  const tokenStore = new TokenStore(tmpDir);
  const srv = new CompanionServer({
    cfg: {
      port,
      loopback: false,
      nuvioExePath: null,
      nuvioLogPath: null,
      apkPath: null,
      nuvioWindowTitle: 'Nuvio HTPC',
      playerEnterMarkers: [],
      playerExitMarkers: [],
      auth: { mode: 'open' },
      tunnel: {
        enabled: false,
        mode: 'quick',
        hostname: null,
        token: null,
      },
      screen: { encoder: 'libx264', bitrateKbps: 2500, gopSeconds: 2, portRangeBegin: 60000, portRangeEnd: 60100 },
    },
    state: new ScreenStateMachine(),
    injector: {
      resolveNuvioExePath: () => null,
      setNuvioExePath: () => undefined,
      releaseHeldMouseButtons: () => undefined,
      getBind: () => ({ GetSystemMetrics: () => 1920 }),
      handleWindowAction: async () => ({ ok: false, code: 'NUVIO_NOT_FOUND', message: 'not found' }),
    },
    screen: {
      setStatusCb: () => undefined,
      setFrameCb: () => undefined,
      setAudioCb: () => undefined,
      isRunning: () => false,
      stopIfOwner: () => false,
      stop: () => false,
      cursorNorm: () => ({ nx: 0.5, ny: 0.5, visible: false }),
      activeMonitor: () => 1,
    },
    logtail: null,
    tokenStore,
    localIpcToken: 'ipc_health_test_token_123456',
  });

  srv.start();
  await wait(120);

  const tunnelHeaders = {
    Host: 'demo-health.trycloudflare.com',
    'cf-connecting-ip': '203.0.113.42',
    'cf-ray': 'abc123-GRU',
  };

  try {
    // 1. tunnelEnabled=false -> GET /health via tunnel MUST return 403 LAN_ONLY
    const healthDisabled = await httpJson(port, 'GET', '/health', tunnelHeaders);
    assert.equal(healthDisabled.status, 403);
    assert.equal(healthDisabled.json.error, 'LAN_ONLY');

    // 2. Enable tunnel flag directly (avoiding spawning real cloudflared)
    srv.tunnelEnabled = true;

    const healthEnabled = await httpJson(port, 'GET', '/health', tunnelHeaders);
    assert.equal(healthEnabled.status, 200);
    assert.equal(healthEnabled.json.status, 'ok');
    assert.equal(typeof healthEnabled.json.server_id, 'string');
    assert.deepEqual(Object.keys(healthEnabled.json).sort(), ['server_id', 'status']);
    assert.equal('ip' in healthEnabled.json, false);
    assert.equal('hostname' in healthEnabled.json, false);
    assert.equal('tunnel_url' in healthEnabled.json, false);

    // 3. /apk and /api/v1/status via tunnel MUST remain 403 LAN_ONLY even when tunnelEnabled=true
    const apkViaTunnel = await httpJson(port, 'GET', '/apk', tunnelHeaders);
    assert.equal(apkViaTunnel.status, 403);
    assert.equal(apkViaTunnel.json.error, 'LAN_ONLY');

    const statusViaTunnel = await httpJson(port, 'GET', '/api/v1/status', tunnelHeaders);
    assert.equal(statusViaTunnel.status, 403);
    assert.equal(statusViaTunnel.json.error, 'LAN_ONLY');
  } finally {
    srv.stop();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('TunnelManager invokes onHealthConfirmed once per confirmed spawn and never before /health passes', async () => {
  const spawns = [];
  const confirmed = [];
  let probeCalls = 0;

  const tm = new TunnelManager(
    8787,
    () => {},
    {
      mode: 'quick',
      expectedServerId: 'srv-test',
      resolveExeFn: () => 'fake-cloudflared',
      spawnFn: () => {
        const proc = createFakeChildProcess();
        spawns.push(proc);
        return proc;
      },
      onHealthConfirmed: (url) => confirmed.push(url),
      probeFn: async () => {
        probeCalls += 1;
        if (probeCalls === 1) return { ok: false, reason: 'dns_not_found' };
        return { ok: true, serverId: 'srv-test' };
      },
      hasActiveTunnelClient: () => false,
      healthGraceMs: 15,
      healthIntervalMs: 20,
      healthMaxFailures: 3,
      dnsWarmupMaxFailures: 6,
    },
  );

  try {
    tm.start();
    await wait(10);
    spawns[0].stderr.emit('data', Buffer.from('https://confirm-once.trycloudflare.com\n'));
    assert.equal(confirmed.length, 0, 'must not confirm on banner alone');
    assert.equal(tm.isHealthConfirmed(), false);

    await wait(110);
    assert.equal(tm.isHealthConfirmed(), true);
    assert.deepEqual(confirmed, ['https://confirm-once.trycloudflare.com']);
  } finally {
    tm.stop();
  }
});
