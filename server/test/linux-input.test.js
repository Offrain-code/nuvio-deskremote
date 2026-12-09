const test = require('node:test');
const assert = require('node:assert/strict');

const { createStubWin32Bindings } = require('../dist/injection/win32');
const {
  LinuxInputInjector,
  detectLinuxSession,
  mapKeyToX11,
  mapKeyToEvdev,
  setLinuxClipboard,
  getLinuxClipboard,
} = require('../dist/injection/linuxInput');

function createMockRunner(availableBins, stdout = '') {
  const calls = [];
  return {
    calls,
    hasBinary(name) {
      return availableBins.includes(name);
    },
    async run(cmd, args, stdin) {
      calls.push({ cmd, args, stdin });
      return { ok: true, stdout, stderr: '' };
    },
  };
}

test('detectLinuxSession identifies wayland, x11, and unknown environments', () => {
  assert.equal(detectLinuxSession({ XDG_SESSION_TYPE: 'wayland' }), 'wayland');
  assert.equal(detectLinuxSession({ XDG_SESSION_TYPE: 'x11' }), 'x11');
  assert.equal(detectLinuxSession({ WAYLAND_DISPLAY: 'wayland-0' }), 'wayland');
  assert.equal(detectLinuxSession({ DISPLAY: ':0' }), 'x11');
  assert.equal(detectLinuxSession({}), 'unknown');
});

test('mapKeyToX11 and mapKeyToEvdev map navigation, combos, and media keys', () => {
  assert.equal(mapKeyToX11('Enter'), 'Return');
  assert.equal(mapKeyToX11('VolumeUp'), 'XF86AudioRaiseVolume');
  assert.equal(mapKeyToX11('AltTab'), 'alt+Tab');
  assert.deepEqual(mapKeyToEvdev('Enter'), [28]);
  assert.deepEqual(mapKeyToEvdev('Up'), [103]);
  assert.deepEqual(mapKeyToEvdev('CtrlC'), [29, 46]);
});

test('LinuxInputInjector executes xdotool commands on X11 and releases held mouse buttons', async () => {
  const runner = createMockRunner(['xdotool']);
  const injector = new LinuxInputInjector(createStubWin32Bindings(), 'Nuvio HTPC', null, {
    session: 'x11',
    runner,
  });

  assert.equal((await injector.mouseMove(12, -8)).ok, true);
  assert.deepEqual(runner.calls[0], { cmd: 'xdotool', args: ['mousemove_relative', '--', '12', '-8'], stdin: undefined });

  assert.equal((await injector.click('right', true)).ok, true);
  assert.deepEqual(runner.calls[1], { cmd: 'xdotool', args: ['click', '--repeat', '2', '--delay', '50', '3'], stdin: undefined });

  assert.equal((await injector.mouseHold('left', true)).ok, true);
  injector.releaseHeldMouseButtons();
  assert.deepEqual(runner.calls[3], { cmd: 'xdotool', args: ['mouseup', '1'], stdin: undefined });
});

test('LinuxInputInjector executes ydotool commands on Wayland and reports missing tool cleanly', async () => {
  const waylandRunner = createMockRunner(['ydotool']);
  const waylandInjector = new LinuxInputInjector(createStubWin32Bindings(), 'Nuvio HTPC', null, {
    session: 'wayland',
    runner: waylandRunner,
  });

  assert.equal((await waylandInjector.injectKey('Up', false, 2)).ok, true);
  assert.deepEqual(waylandRunner.calls[0], { cmd: 'ydotool', args: ['key', '103:1', '103:0', '103:1', '103:0'], stdin: undefined });

  const emptyInjector = new LinuxInputInjector(createStubWin32Bindings(), 'Nuvio HTPC', null, {
    session: 'wayland',
    runner: createMockRunner([]),
  });
  const outcome = await emptyInjector.mouseMove(5, 5);
  assert.equal(outcome.ok, false);
  assert.equal(outcome.code, 'LINUX_TOOL_MISSING');
});

test('Linux clipboard helpers select wl-clipboard on Wayland and xclip on X11', async () => {
  const wlRunner = createMockRunner(['wl-copy', 'wl-paste'], 'hello wayland');
  assert.equal(await setLinuxClipboard('abc', { session: 'wayland', runner: wlRunner }), true);
  assert.deepEqual(wlRunner.calls[0], { cmd: 'wl-copy', args: [], stdin: 'abc' });
  assert.equal(await getLinuxClipboard(1024, { session: 'wayland', runner: wlRunner }), 'hello wayland');

  const x11Runner = createMockRunner(['xclip'], 'hello x11');
  assert.equal(await setLinuxClipboard('xyz', { session: 'x11', runner: x11Runner }), true);
  assert.deepEqual(x11Runner.calls[0], { cmd: 'xclip', args: ['-selection', 'clipboard'], stdin: 'xyz' });
  assert.equal(await getLinuxClipboard(1024, { session: 'x11', runner: x11Runner }), 'hello x11');
});

test('selectNuvioPidsToTerminate targets only Nuvio HTPC and never Companion processes', () => {
  const { selectNuvioPidsToTerminate } = require('../dist/injection/linuxInput');
  const pgrepOut = [
    '1001 node /opt/nuvio-deskremote/server/dist/index.js',
    '1002 /usr/bin/nuvio-deskremote-companion',
    '2045 /opt/nuvio-htpc/nuvio --fullscreen',
    '2046 /opt/nuvio-htpc/nuvio --child',
  ].join('\n');
  const pids = selectNuvioPidsToTerminate(pgrepOut, '/opt/nuvio-htpc/nuvio', new Set([2046]));
  assert.deepEqual(pids, [2045]);
});

test('LinuxInputInjector.scroll uses direct notches for -10..10 deltas', async () => {
  const runner = createMockRunner(['xdotool']);
  const injector = new LinuxInputInjector(createStubWin32Bindings(), 'Nuvio HTPC', null, {
    session: 'x11',
    runner,
  });
  assert.equal((await injector.scroll(4)).ok, true);
  assert.deepEqual(runner.calls[0], { cmd: 'xdotool', args: ['click', '--repeat', '4', '4'], stdin: undefined });
  assert.equal((await injector.scroll(-3)).ok, true);
  assert.deepEqual(runner.calls[1], { cmd: 'xdotool', args: ['click', '--repeat', '3', '5'], stdin: undefined });
});

test('resolveCloudflaredDownloadSpec returns pinned Linux and Windows binaries', () => {
  const { resolveCloudflaredDownloadSpec, CLOUDFLARED_PINNED_VERSION } = require('../dist/tunnel');
  const linuxX64 = resolveCloudflaredDownloadSpec('linux', 'x64');
  assert.ok(linuxX64);
  assert.equal(linuxX64.binName, 'cloudflared');
  assert.equal(
    linuxX64.url,
    `https://github.com/cloudflare/cloudflared/releases/download/${CLOUDFLARED_PINNED_VERSION}/cloudflared-linux-amd64`,
  );

  const linuxArm = resolveCloudflaredDownloadSpec('linux', 'arm64');
  assert.ok(linuxArm);
  assert.equal(linuxArm.assetName, 'cloudflared-linux-arm64');

  const win = resolveCloudflaredDownloadSpec('win32', 'x64');
  assert.ok(win);
  assert.equal(win.binName, 'cloudflared.exe');
  assert.ok(!win.url.includes('/latest/'));
});
