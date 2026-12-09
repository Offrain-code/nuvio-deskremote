const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');

const {
  WindowsAudioMixerWorker,
  parseWindowsAudioMixerState,
} = require('../dist/audio/windowsAudioMixer');

function createFakeWorkerProcess(handler) {
  const proc = new EventEmitter();
  proc.stdin = new PassThrough();
  proc.stdout = new PassThrough();
  proc.stderr = new PassThrough();
  proc.exitCode = null;
  proc.killed = false;

  proc.kill = () => {
    if (proc.exitCode === null) {
      proc.killed = true;
      proc.exitCode = 0;
      proc.emit('exit', 0, 'SIGTERM');
    }
    return true;
  };

  let buf = '';
  proc.stdin.on('data', (chunk) => {
    buf += chunk.toString('utf8');
    let nl = buf.indexOf('\n');
    while (nl >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (line) {
        const req = JSON.parse(line);
        handler(req, proc);
      }
      nl = buf.indexOf('\n');
    }
  });

  setImmediate(() => {
    proc.stdout.write('__NUVIO_MIXER_READY__\n');
  });

  return proc;
}

test('WindowsAudioMixerWorker reuses a single persistent process across sequential and concurrent requests', async () => {
  let spawns = 0;
  const worker = new WindowsAudioMixerWorker({
    idleTimeoutMs: 5000,
    spawnWorker: () => {
      spawns += 1;
      return createFakeWorkerProcess((req, proc) => {
        const res = { id: req.id, ok: true, data: { op: req.op, pid: req.pid ?? null } };
        proc.stdout.write(`__NUVIO_MIXER_RES__${JSON.stringify(res)}\n`);
      });
    },
  });

  try {
    const [r1, r2, r3] = await Promise.all([
      worker.request({ op: 'getState' }),
      worker.request({ op: 'setAppVolume', pid: 4242, volume: 75, muteMode: -1 }),
      worker.request({ op: 'getState' }),
    ]);

    assert.equal(spawns, 1);
    assert.equal(r1.ok, true);
    assert.equal(r2.ok, true);
    assert.equal(r2.data.pid, 4242);
    assert.equal(r3.ok, true);
    assert.equal(worker.isRunning(), true);
  } finally {
    worker.dispose();
  }
});

test('WindowsAudioMixerWorker shuts down after idle timeout and respawns on demand', async () => {
  let spawns = 0;
  const worker = new WindowsAudioMixerWorker({
    idleTimeoutMs: 60,
    spawnWorker: () => {
      spawns += 1;
      return createFakeWorkerProcess((req, proc) => {
        proc.stdout.write(`__NUVIO_MIXER_RES__${JSON.stringify({ id: req.id, ok: true, data: spawns })}\n`);
      });
    },
  });

  try {
    const first = await worker.request({ op: 'getState' });
    assert.equal(first.data, 1);
    assert.equal(spawns, 1);

    await new Promise((r) => setTimeout(r, 120));
    assert.equal(worker.isRunning(), false);

    const second = await worker.request({ op: 'getState' });
    assert.equal(second.data, 2);
    assert.equal(spawns, 2);
  } finally {
    worker.dispose();
  }
});

test('WindowsAudioMixerWorker recovers cleanly when the underlying process crashes mid-request', async () => {
  let spawns = 0;
  const worker = new WindowsAudioMixerWorker({
    idleTimeoutMs: 5000,
    spawnWorker: () => {
      spawns += 1;
      const attempt = spawns;
      return createFakeWorkerProcess((req, proc) => {
        if (attempt === 1) {
          proc.exitCode = 1;
          proc.emit('exit', 1, null);
          return;
        }
        proc.stdout.write(`__NUVIO_MIXER_RES__${JSON.stringify({ id: req.id, ok: true, data: true })}\n`);
      });
    },
  });

  try {
    await assert.rejects(() => worker.request({ op: 'setAppVolume', pid: 100, volume: 50, muteMode: -1 }));
    const recovered = await worker.request({ op: 'setAppVolume', pid: 100, volume: 50, muteMode: -1 });
    assert.equal(recovered.ok, true);
    assert.equal(recovered.data, true);
    assert.equal(spawns, 2);
  } finally {
    worker.dispose();
  }
});

test('parseWindowsAudioMixerState handles single-item PowerShell JSON objects and clamps volume', () => {
  const parsed = parseWindowsAudioMixerState({
    outputs: { id: '{1}', name: 'TV HDMI', isDefault: true },
    sessions: { pid: 1234.9, name: 'Nuvio', volume: 145, muted: 0 },
  });

  assert.deepEqual(parsed.outputs, [{ id: '{1}', name: 'TV HDMI', isDefault: true }]);
  assert.deepEqual(parsed.sessions, [{ pid: 1234, name: 'Nuvio', volume: 100, muted: false }]);
});
