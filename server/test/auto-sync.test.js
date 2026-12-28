'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const WebSocket = require('ws');

const { TokenStore } = require('../dist/auth.js');
const {
  AutoSyncManager,
  decryptAutoSyncPayload,
  encryptAutoSyncPayload,
  generateAutoSyncCredentials,
} = require('../dist/autoSync.js');
const { loadConfig, saveUserConfig } = require('../dist/config.js');
const { ScreenStateMachine } = require('../dist/state.js');
const { CompanionServer } = require('../dist/wsServer.js');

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

function createFakeKv() {
  const store = new Map();
  const optionsByKey = new Map();
  return {
    store,
    optionsByKey,
    async get(key) {
      return store.has(key) ? store.get(key) : null;
    },
    async put(key, value, opts) {
      store.set(key, value);
      optionsByKey.set(key, opts);
    },
    async delete(key) {
      store.delete(key);
      optionsByKey.delete(key);
    },
  };
}

test('AES-256-GCM Auto-Sync encryption roundtrip with exact AAD and tamper rejection', () => {
  const { syncId, syncKey } = generateAutoSyncCredentials();
  assert.match(syncId, /^[a-f0-9]{32}$/);
  assert.equal(syncKey.length, 44);
  assert.equal(Buffer.from(syncKey, 'base64').length, 32);

  const plain = {
    v: 1,
    tunnelUrl: 'https://demo-tunnel.trycloudflare.com',
    serverId: 'srv-1234',
    updatedAt: 1700000000000,
  };
  const env = encryptAutoSyncPayload(plain, syncId, syncKey);
  assert.equal(env.v, 1);
  assert.equal(Buffer.from(env.iv, 'base64').length, 12);
  assert.equal(env.updatedAt, plain.updatedAt);

  const decrypted = decryptAutoSyncPayload(env, syncId, syncKey);
  assert.deepEqual(decrypted, plain);

  // Wrong syncId (AAD mismatch) must throw
  assert.throws(() => decryptAutoSyncPayload(env, '0'.repeat(32), syncKey));

  // Wrong key must throw
  const other = generateAutoSyncCredentials();
  assert.throws(() => decryptAutoSyncPayload(env, syncId, other.syncKey));
});

test('Cloudflare Worker handles health, PUT, GET, DELETE, auth 401, TTL, and payload bounds', async () => {
  const workerPath = path.resolve(__dirname, '..', '..', 'worker', 'src', 'index.js');
  const mod = await import(pathToFileURL(workerPath).href);
  const worker = mod.default;
  const kv = createFakeKv();
  const secret = 'worker-write-secret-test';
  const env = { NUVIO_SYNC_KV: kv, SYNC_WRITE_SECRET: secret };
  const syncId = 'a'.repeat(32);
  const base = 'https://nuvio-sync.example.workers.dev';

  // health
  const healthRes = await worker.fetch(new Request(`${base}/health`, { method: 'GET' }), env);
  assert.equal(healthRes.status, 200);
  assert.deepEqual(await healthRes.json(), {
    ok: true,
    service: 'nuvio-deskremote-autosync',
    v: 1,
  });

  // invalid syncId
  const badIdRes = await worker.fetch(new Request(`${base}/v1/sync/not-hex`, { method: 'GET' }), env);
  assert.equal(badIdRes.status, 400);

  // PUT without secret -> 401
  const payload = { v: 1, iv: 'AAAAAAAAAAAAAAAA', ciphertext: 'BBBBBBBBBBBBBBBBBBBBBBBB', updatedAt: 1700000000000 };
  const unauthPut = await worker.fetch(
    new Request(`${base}/v1/sync/${syncId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
    env,
  );
  assert.equal(unauthPut.status, 401);

  // PUT > 4096 bytes -> 413
  const hugePut = await worker.fetch(
    new Request(`${base}/v1/sync/${syncId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` },
      body: JSON.stringify({ ...payload, pad: 'x'.repeat(5000) }),
    }),
    env,
  );
  assert.equal(hugePut.status, 413);

  // PUT valid -> 200 + TTL 604800
  const okPut = await worker.fetch(
    new Request(`${base}/v1/sync/${syncId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` },
      body: JSON.stringify(payload),
    }),
    env,
  );
  assert.equal(okPut.status, 200);
  assert.deepEqual(await okPut.json(), { ok: true, updatedAt: payload.updatedAt });
  assert.deepEqual(kv.optionsByKey.get(`sync:${syncId}`), { expirationTtl: 604800 });

  // GET returns stored blob with Cache-Control: no-store
  const okGet = await worker.fetch(new Request(`${base}/v1/sync/${syncId}`, { method: 'GET' }), env);
  assert.equal(okGet.status, 200);
  assert.equal(okGet.headers.get('Cache-Control'), 'no-store');
  assert.deepEqual(await okGet.json(), payload);

  // DELETE without secret -> 401
  const unauthDel = await worker.fetch(new Request(`${base}/v1/sync/${syncId}`, { method: 'DELETE' }), env);
  assert.equal(unauthDel.status, 401);

  // DELETE with secret -> 200 and GET -> 404
  const okDel = await worker.fetch(
    new Request(`${base}/v1/sync/${syncId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${secret}` },
    }),
    env,
  );
  assert.equal(okDel.status, 200);
  assert.deepEqual(await okDel.json(), { ok: true });

  const missingGet = await worker.fetch(new Request(`${base}/v1/sync/${syncId}`, { method: 'GET' }), env);
  assert.equal(missingGet.status, 404);
});

test('AutoSyncManager publishes encrypted envelope, deduplicates URL, handles 401/offline, and deletes remote', async () => {
  const { syncId, syncKey } = generateAutoSyncCredentials();
  const calls = [];
  let mode = 'ok';
  const manager = new AutoSyncManager(
    {
      enabled: true,
      workerUrl: 'https://nuvio-sync.example.workers.dev',
      writeSecret: 'secret-123',
      syncId,
      syncKey,
    },
    {
      now: () => 1700000123000,
      fetchImpl: async (url, init) => {
        calls.push({ url, method: init.method, headers: init.headers, body: init.body });
        if (mode === '401') return new Response('{}', { status: 401 });
        if (mode === '500') return new Response('{}', { status: 500 });
        if (mode === 'offline') throw new Error('ECONNRESET');
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      },
    },
  );

  // Must NOT start as 'synced' before an actual publish completes
  assert.notEqual(manager.getSnapshot().status, 'synced');
  assert.equal(manager.getSnapshot().status, 'disabled');
  assert.equal(manager.getSnapshot().enabled, true);

  // Publish succeeds
  const r1 = await manager.publish('https://demo-a.trycloudflare.com', 'srv-abc');
  assert.equal(r1.ok, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, 'PUT');
  assert.equal(calls[0].url, `https://nuvio-sync.example.workers.dev/v1/sync/${syncId}`);
  assert.equal(calls[0].headers.Authorization, 'Bearer secret-123');
  const envelope = JSON.parse(calls[0].body);
  const plain = decryptAutoSyncPayload(envelope, syncId, syncKey);
  assert.equal(plain.tunnelUrl, 'https://demo-a.trycloudflare.com');
  assert.equal(plain.serverId, 'srv-abc');

  // Deduplicates identical URL
  const rDup = await manager.publish('https://demo-a.trycloudflare.com', 'srv-abc');
  assert.equal(rDup.ok, true);
  assert.equal(rDup.skipped, true);
  assert.equal(calls.length, 1);

  // 401 -> unauthorized
  mode = '401';
  const r401 = await manager.publish('https://demo-b.trycloudflare.com', 'srv-abc');
  assert.equal(r401.ok, false);
  assert.equal(r401.error, 'unauthorized');
  assert.equal(manager.getSnapshot().status, 'error');

  // 500 -> http_error
  mode = '500';
  const r500 = await manager.publish('https://demo-c.trycloudflare.com', 'srv-abc');
  assert.equal(r500.ok, false);
  assert.equal(r500.error, 'http_error');

  // offline -> network_error
  mode = 'offline';
  const rOff = await manager.publish('https://demo-d.trycloudflare.com', 'srv-abc');
  assert.equal(rOff.ok, false);
  assert.equal(rOff.error, 'network_error');

  // clearRemote sends DELETE
  mode = 'ok';
  const deleted = await manager.clearRemote();
  assert.equal(deleted, true);
  assert.equal(calls[calls.length - 1].method, 'DELETE');
});

test('config loads NUVIO_AUTOSYNC_* overrides and preserves/clears writeSecret safely', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nuvio-autosync-cfg-'));
  const prevXdg = process.env.XDG_CONFIG_HOME;
  const prevAppData = process.env.APPDATA;
  const prevUrl = process.env.NUVIO_AUTOSYNC_URL;
  const prevSec = process.env.NUVIO_AUTOSYNC_SECRET;
  process.env.XDG_CONFIG_HOME = tmpDir;
  process.env.APPDATA = tmpDir;

  try {
    saveUserConfig({
      autoSync: {
        enabled: true,
        workerUrl: 'https://nuvio-sync.example.workers.dev/',
        writeSecret: 'saved-secret',
        syncId: 'b'.repeat(32),
        syncKey: Buffer.alloc(32, 7).toString('base64'),
      },
    });
    const c1 = loadConfig(tmpDir);
    assert.equal(c1.autoSync.enabled, true);
    assert.equal(c1.autoSync.workerUrl, 'https://nuvio-sync.example.workers.dev');
    assert.equal(c1.autoSync.writeSecret, 'saved-secret');

    // Omitting writeSecret keeps saved value
    saveUserConfig({ autoSync: { workerUrl: 'https://second-sync.example.workers.dev' } });
    const c2 = loadConfig(tmpDir);
    assert.equal(c2.autoSync.workerUrl, 'https://second-sync.example.workers.dev');
    assert.equal(c2.autoSync.writeSecret, 'saved-secret');

    // Empty string clears writeSecret
    saveUserConfig({ autoSync: { writeSecret: '' } });
    const c3 = loadConfig(tmpDir);
    assert.equal(c3.autoSync.writeSecret, null);

    // Env overrides
    process.env.NUVIO_AUTOSYNC_URL = 'https://env-sync.example.workers.dev';
    process.env.NUVIO_AUTOSYNC_SECRET = 'env-secret';
    const c4 = loadConfig(tmpDir);
    assert.equal(c4.autoSync.enabled, true);
    assert.equal(c4.autoSync.workerUrl, 'https://env-sync.example.workers.dev');
    assert.equal(c4.autoSync.writeSecret, 'env-secret');
  } finally {
    if (prevXdg === undefined) delete process.env.XDG_CONFIG_HOME; else process.env.XDG_CONFIG_HOME = prevXdg;
    if (prevAppData === undefined) delete process.env.APPDATA; else process.env.APPDATA = prevAppData;
    if (prevUrl === undefined) delete process.env.NUVIO_AUTOSYNC_URL; else process.env.NUVIO_AUTOSYNC_URL = prevUrl;
    if (prevSec === undefined) delete process.env.NUVIO_AUTOSYNC_SECRET; else process.env.NUVIO_AUTOSYNC_SECRET = prevSec;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('CompanionServer sanitizes Auto-Sync secrets in HTTP and sends key only in authenticated WS welcome', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nuvio-autosync-srv-'));
  const prevXdg = process.env.XDG_CONFIG_HOME;
  const prevAppData = process.env.APPDATA;
  process.env.XDG_CONFIG_HOME = tmpDir;
  process.env.APPDATA = tmpDir;

  const port = 20287 + Math.floor(Math.random() * 400);
  const ipcToken = 'local_ipc_autosync_test_123456';
  const writeSecret = 'super_secret_worker_write_token';
  const fetchCalls = [];
  const tokenStore = new TokenStore(tmpDir);
  const deviceToken = tokenStore.createDeviceToken('dev-1', 'Test Phone', '127.0.0.1');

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
      tunnel: { enabled: false, mode: 'quick', hostname: null, token: null },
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
    localIpcToken: ipcToken,
    autoSyncFetch: async (url, init) => {
      fetchCalls.push({ url, method: init.method });
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    },
  });

  srv.start();
  await wait(120);

  try {
    // 1. Rejects non-https / local Worker URL
    const bad = await httpJson(
      port,
      'POST',
      '/api/v1/local/config',
      { Host: `127.0.0.1:${port}`, 'X-Nuvio-Local-Token': ipcToken, 'Content-Type': 'application/json' },
      JSON.stringify({ auto_sync_worker_url: 'http://192.168.1.5' }),
    );
    assert.equal(bad.status, 400);
    assert.equal(bad.json.error, 'INVALID_AUTOSYNC_URL');

    // 2. Sync endpoint is loopback+IPC restricted
    const unauthSync = await httpJson(port, 'POST', '/api/v1/auto-sync/sync', { Host: `127.0.0.1:${port}` }, '{}');
    assert.equal(unauthSync.status, 403);

    // 3. Save valid Auto-Sync config -> generates keys, never leaks writeSecret or syncKey in HTTP
    const saved = await httpJson(
      port,
      'POST',
      '/api/v1/local/config',
      { Host: `127.0.0.1:${port}`, 'X-Nuvio-Local-Token': ipcToken, 'Content-Type': 'application/json' },
      JSON.stringify({
        auto_sync_worker_url: 'https://nuvio-sync.example.workers.dev',
        auto_sync_write_secret: writeSecret,
      }),
    );
    assert.equal(saved.status, 200);
    assert.equal(saved.json.auto_sync_enabled, true);
    assert.equal(saved.json.auto_sync_worker_url, 'https://nuvio-sync.example.workers.dev');
    assert.equal(saved.json.auto_sync_has_secret, true);
    assert.equal(saved.text.includes(writeSecret), false);
    assert.equal(saved.text.includes('syncKey'), false);

    // 4. Authenticated WS welcome includes autoSync { enabled, endpoint, syncId, syncKey } without writeSecret
    const welcome = await new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}`);
      const timer = setTimeout(() => { ws.close(); reject(new Error('WS welcome timeout')); }, 3000);
      ws.on('open', () => {
        ws.send(JSON.stringify({ type: 'AUTH', device_id: 'dev-1', token: deviceToken }));
      });
      ws.on('message', (data) => {
        const msg = JSON.parse(data.toString('utf8'));
        if (msg.type === 'welcome') {
          clearTimeout(timer);
          ws.close();
          resolve(msg);
        }
      });
      ws.on('error', (err) => { clearTimeout(timer); reject(err); });
    });

    assert.equal(welcome.autoSync.enabled, true);
    assert.equal(welcome.autoSync.endpoint, 'https://nuvio-sync.example.workers.dev');
    assert.match(welcome.autoSync.syncId, /^[a-f0-9]{32}$/);
    assert.equal(Buffer.from(welcome.autoSync.syncKey, 'base64').length, 32);
    assert.equal('writeSecret' in welcome.autoSync, false);

    // 5. Clear Auto-Sync resets config and fires best-effort DELETE
    const cleared = await httpJson(
      port,
      'POST',
      '/api/v1/local/config',
      { Host: `127.0.0.1:${port}`, 'X-Nuvio-Local-Token': ipcToken, 'Content-Type': 'application/json' },
      JSON.stringify({ auto_sync_clear: true }),
    );
    assert.equal(cleared.status, 200);
    assert.equal(cleared.json.auto_sync_enabled, false);
    assert.equal(cleared.json.auto_sync_status, 'disabled');
    assert.equal(cleared.json.auto_sync_has_secret, false);
    await wait(50);
    assert.ok(fetchCalls.some((c) => c.method === 'DELETE'));
  } finally {
    srv.stop();
    if (prevXdg === undefined) delete process.env.XDG_CONFIG_HOME; else process.env.XDG_CONFIG_HOME = prevXdg;
    if (prevAppData === undefined) delete process.env.APPDATA; else process.env.APPDATA = prevAppData;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
