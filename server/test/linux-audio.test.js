const test = require('node:test');
const assert = require('node:assert/strict');

const { AudioLoopbackStreamer } = require('../dist/screen/audioLoopback');
const {
  isValidLinuxSinkName,
  parsePactlSinksJson,
  parsePactlSinkInputsJson,
} = require('../dist/audio/linuxAudioMixer');

test('AudioLoopbackStreamer.buildLinuxLoopbackSpawnSpec prefers parec and falls back to ffmpeg pulse', () => {
  const parecSpec = AudioLoopbackStreamer.buildLinuxLoopbackSpawnSpec((bin) => bin === 'parec' || bin === 'ffmpeg');
  assert.equal(parecSpec.cmd, 'parec');
  assert.ok(parecSpec.args.includes('--rate=24000'));
  assert.ok(parecSpec.args.includes('--device=@DEFAULT_MONITOR@'));

  const ffmpegSpec = AudioLoopbackStreamer.buildLinuxLoopbackSpawnSpec((bin) => bin === 'ffmpeg');
  assert.equal(ffmpegSpec.cmd, 'ffmpeg');
  assert.ok(ffmpegSpec.args.includes('pulse'));
  assert.ok(ffmpegSpec.args.includes('default.monitor'));

  const noneSpec = AudioLoopbackStreamer.buildLinuxLoopbackSpawnSpec(() => false);
  assert.equal(noneSpec, null);
});

test('parsePactlSinksJson parses sinks and marks default output', () => {
  const json = JSON.stringify([
    { name: 'alsa_output.pci-0000_00_1f.3.analog-stereo', description: 'Built-in Audio' },
    { name: 'alsa_output.hdmi-stereo', description: 'HDMI / TV' },
  ]);
  const outputs = parsePactlSinksJson(json, 'alsa_output.hdmi-stereo');
  assert.equal(outputs.length, 2);
  assert.equal(outputs[0].isDefault, false);
  assert.equal(outputs[1].name, 'HDMI / TV');
  assert.equal(outputs[1].isDefault, true);
});

test('parsePactlSinkInputsJson parses per-app volume, mute, and PID', () => {
  const json = JSON.stringify([
    {
      index: 42,
      mute: false,
      volume: { 'front-left': { value_percent: '65%' } },
      properties: { 'application.process.id': '1234', 'application.name': 'Firefox' },
    },
  ]);
  const sessions = parsePactlSinkInputsJson(json);
  assert.equal(sessions.length, 1);
  assert.equal(sessions[0].sinkInputIndex, 42);
  assert.equal(sessions[0].pid, 1234);
  assert.equal(sessions[0].name, 'Firefox');
  assert.equal(sessions[0].volume, 65);
  assert.equal(sessions[0].muted, false);
});

test('isValidLinuxSinkName accepts safe PulseAudio/PipeWire sink names and rejects shell metacharacters', () => {
  assert.equal(isValidLinuxSinkName('alsa_output.pci-0000_00_1f.3.analog-stereo'), true);
  assert.equal(isValidLinuxSinkName('bluez_output.AA:BB:CC.a2dp-sink'), true);
  assert.equal(isValidLinuxSinkName('sink; rm -rf /'), false);
  assert.equal(isValidLinuxSinkName(''), false);
});
