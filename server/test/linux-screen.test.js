const test = require('node:test');
const assert = require('node:assert/strict');

const { parseXrandrMonitors } = require('../dist/screen/capture');
const { buildLinuxX11GrabInputArgs } = require('../dist/screen/encoder');

test('parseXrandrMonitors parses primary, secondary, and virtual All monitor', () => {
  const sample = [
    'Screen 0: minimum 8 x 8, current 3840 x 1080, maximum 32767 x 32767',
    'HDMI-1 connected 1920x1080+1920+0 (normal left inverted right x axis y axis) 1600mm x 900mm',
    'DP-1 connected primary 1920x1080+0+0 (normal left inverted right x axis y axis) 527mm x 296mm',
    'DP-2 disconnected (normal left inverted right x axis y axis)',
  ].join('\n');

  const monitors = parseXrandrMonitors(sample);
  assert.equal(monitors.length, 3);
  assert.equal(monitors[0].primary, true);
  assert.equal(monitors[0].index, 1);
  assert.equal(monitors[0].x, 0);
  assert.equal(monitors[0].width, 1920);

  assert.equal(monitors[1].primary, false);
  assert.equal(monitors[1].index, 2);
  assert.equal(monitors[1].x, 1920);
  assert.match(monitors[1].label, /TV/);

  assert.equal(monitors[2].index, 0);
  assert.equal(monitors[2].width, 3840);
  assert.equal(monitors[2].height, 1080);
});

test('parseXrandrMonitors falls back to 1920x1080 primary when xrandr output is empty', () => {
  const monitors = parseXrandrMonitors('');
  assert.equal(monitors.length, 1);
  assert.equal(monitors[0].primary, true);
  assert.equal(monitors[0].width, 1920);
  assert.equal(monitors[0].height, 1080);
});

test('buildLinuxX11GrabInputArgs builds x11grab input with display offset and even scale', () => {
  const spec = buildLinuxX11GrabInputArgs(
    { width: 1920, height: 1080, fps: 60, scaleTo: { width: 1281, height: 721 }, srcX: 1920, srcY: 0 },
    'yuv420p',
    ':1',
  );
  assert.equal(spec.directCapture, true);
  assert.equal(spec.label, 'linux-x11grab(:1+1920,0)');
  assert.ok(spec.args.includes('x11grab'));
  assert.ok(spec.args.includes(':1+1920,0'));
  assert.ok(spec.args.includes('scale=1280:720:flags=fast_bilinear,format=yuv420p'));
});
