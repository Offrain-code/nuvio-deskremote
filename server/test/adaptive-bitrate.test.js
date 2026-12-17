const test = require('node:test');
const assert = require('node:assert/strict');

const { AdaptiveBitrateController } = require('../dist/screen/adaptiveBitrate');
const { DEFAULT_ICE_SERVERS, formatNodeDataChannelIceUrls, resolveIceServers } = require('../dist/config');
const { profileBitrateKbps } = require('../dist/screen/screenServer');

test('AdaptiveBitrateController steps down on congestion and enforces cooldown', () => {
  const abr = new AdaptiveBitrateController(1800, 1800);
  assert.equal(abr.currentBitrateKbps, 1800);

  // Moderate packet loss drops 1 step (1800 -> 1100)
  const firstDrop = abr.evaluate({ lossPct: 5.2, rttMs: 120, jitterMs: 15 }, 10_000);
  assert.equal(firstDrop, 1100);

  // Within 6s cooldown, further congestion does not churn the encoder
  const blockedDrop = abr.evaluate({ lossPct: 8.0, rttMs: 400, jitterMs: 70 }, 13_000);
  assert.equal(blockedDrop, null);

  // After 6s cooldown, drops to floor (1100 -> 600)
  const secondDrop = abr.evaluate({ lossPct: 6.0, rttMs: 350, jitterMs: 20 }, 16_500);
  assert.equal(secondDrop, 600);
});

test('AdaptiveBitrateController drops 2 steps on severe loss/RTT and recovers only after 3 clean samples + cooldown', () => {
  const abr = new AdaptiveBitrateController(2600, 2600);
  assert.equal(abr.currentBitrateKbps, 2600);

  // Severe RTT spike drops 2 steps (2600 -> 1100)
  const severeDrop = abr.evaluate({ lossPct: 1.0, rttMs: 700, jitterMs: 20 }, 10_000);
  assert.equal(severeDrop, 1100);

  // 2 clean samples are not enough
  assert.equal(abr.evaluate({ lossPct: 0.2, rttMs: 90, jitterMs: 10 }, 12_000), null);
  assert.equal(abr.evaluate({ lossPct: 0.1, rttMs: 85, jitterMs: 8 }, 14_000), null);

  // 3rd clean sample inside 12s step-up cooldown still waits
  assert.equal(abr.evaluate({ lossPct: 0.0, rttMs: 80, jitterMs: 8 }, 20_000), null);

  // Once 12s cooldown elapsed with clean streak >= 3, steps up 1 level (1100 -> 1800)
  assert.equal(abr.evaluate({ lossPct: 0.0, rttMs: 80, jitterMs: 8 }, 22_500), 1800);
});

test('resolveIceServers and formatNodeDataChannelIceUrls combine STUN defaults with env TURN', () => {
  const prevUrls = process.env.NUVIO_TURN_URLS;
  const prevUser = process.env.NUVIO_TURN_USERNAME;
  const prevCred = process.env.NUVIO_TURN_CREDENTIAL;
  try {
    process.env.NUVIO_TURN_URLS = 'turn:turn.example.com:3478?transport=udp, turns:turn.example.com:5349';
    process.env.NUVIO_TURN_USERNAME = 'user1';
    process.env.NUVIO_TURN_CREDENTIAL = 'pass@1';

    const cfg = { screen: { iceServers: DEFAULT_ICE_SERVERS } };
    const resolved = resolveIceServers(cfg);
    assert.equal(resolved.length, 2);

    const formatted = formatNodeDataChannelIceUrls(resolved);
    assert.ok(formatted.includes('stun:stun.cloudflare.com:3478'));
    assert.ok(formatted.includes('turn:user1:pass%401@turn.example.com:3478?transport=udp'));
    assert.ok(formatted.includes('turns:user1:pass%401@turn.example.com:5349'));
    assert.equal(profileBitrateKbps('720p30', true), 1800);
    assert.equal(profileBitrateKbps('720p30', false), 2500);
  } finally {
    if (prevUrls === undefined) delete process.env.NUVIO_TURN_URLS; else process.env.NUVIO_TURN_URLS = prevUrls;
    if (prevUser === undefined) delete process.env.NUVIO_TURN_USERNAME; else process.env.NUVIO_TURN_USERNAME = prevUser;
    if (prevCred === undefined) delete process.env.NUVIO_TURN_CREDENTIAL; else process.env.NUVIO_TURN_CREDENTIAL = prevCred;
  }
});

test('WebRtcScreenSession negotiates Opus audio track when offer includes m=audio and enableAudio=true', async () => {
  const { WebRtcScreenSession } = require('../dist/screen/webrtc');
  const offerSdp = [
    'v=0',
    'o=- 12345 2 IN IP4 127.0.0.1',
    's=-',
    't=0 0',
    'a=group:BUNDLE 0 1',
    'm=video 9 UDP/TLS/RTP/SAVPF 102',
    'c=IN IP4 0.0.0.0',
    'a=mid:0',
    'a=recvonly',
    'a=ice-ufrag:abcd',
    'a=ice-pwd:abcdefghijklmnopqrstuvwx',
    'a=fingerprint:sha-256 00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF',
    'a=setup:actpass',
    'a=rtpmap:102 H264/90000',
    'a=fmtp:102 level-asymmetry-allowed=1;packetization-mode=1;profile-level-id=42e01f',
    'm=audio 9 UDP/TLS/RTP/SAVPF 111',
    'c=IN IP4 0.0.0.0',
    'a=mid:1',
    'a=recvonly',
    'a=ice-ufrag:abcd',
    'a=ice-pwd:abcdefghijklmnopqrstuvwx',
    'a=fingerprint:sha-256 00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF',
    'a=setup:actpass',
    'a=rtpmap:111 opus/48000/2',
    '',
  ].join('\r\n');

  const session = await WebRtcScreenSession.create('test-opus-negotiation', {
    offerSdp,
    fps: 30,
    width: 1280,
    height: 720,
    portRangeBegin: 60000,
    portRangeEnd: 60100,
    enableAudio: true,
    isTunnel: false,
  });
  try {
    assert.equal(session.hasAudioTrack(), true);
    assert.match(session.answer.sdp, /m=audio\b/);
    assert.match(session.answer.sdp, /a=rtpmap:111 opus\/48000\/2/i);
  } finally {
    session.close();
  }
});

test('OpusAudioTranscoder encodes 24kHz stereo PCM into Opus packets', async () => {
  const { OpusAudioTranscoder } = require('../dist/screen/opusTranscoder');
  const packets = [];
  const transcoder = new OpusAudioTranscoder((pkt) => {
    packets.push(pkt);
  }, 80);

  assert.equal(transcoder.start(), true);
  try {
    // Write 400ms of silent 24kHz stereo s16le PCM (20 chunks * 1920 bytes)
    const silenceChunk = Buffer.alloc(1920);
    for (let i = 0; i < 20; i += 1) {
      transcoder.writePcm(silenceChunk);
    }
    const deadline = Date.now() + 3000;
    while (packets.length < 3 && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 50));
    }
    assert.ok(packets.length >= 3, `expected >= 3 Opus packets, got ${packets.length}`);
    assert.ok(packets[0].length > 0 && packets[0].length < 400);
  } finally {
    transcoder.stop();
  }
});

test('resolveIceServersAsync fetches Cloudflare TURN credentials, caches them, and falls back on error', async () => {
  const { resolveIceServersAsync, clearCloudflareTurnCacheForTest, DEFAULT_ICE_SERVERS } = require('../dist/config');
  clearCloudflareTurnCacheForTest();

  let calls = 0;
  const mockFetchOk = async (url, init) => {
    calls += 1;
    assert.match(String(url), /\/v1\/turn\/keys\/test-key-id\/credentials\/generate-ice-servers$/);
    assert.equal(init.headers.Authorization, 'Bearer test-token');
    return {
      ok: true,
      status: 201,
      json: async () => ({
        iceServers: [
          { urls: ['stun:stun.cloudflare.com:3478'] },
          {
            urls: ['turn:turn.cloudflare.com:3478?transport=udp', 'turns:turn.cloudflare.com:5349?transport=tcp'],
            username: 'cf-user',
            credential: 'cf-pass',
          },
        ],
      }),
    };
  };

  const cfg = {
    screen: {
      iceServers: DEFAULT_ICE_SERVERS,
      cloudflareTurnKeyId: 'test-key-id',
      cloudflareTurnApiToken: 'test-token',
    },
  };

  const first = await resolveIceServersAsync(cfg, mockFetchOk);
  const second = await resolveIceServersAsync(cfg, mockFetchOk);
  assert.equal(calls, 1, 'second call should use cached credentials');
  assert.equal(first.length, 2);
  assert.equal(second[1].username, 'cf-user');

  // Fallback on HTTP error when cache is empty
  clearCloudflareTurnCacheForTest();
  const mockFetchFail = async () => ({ ok: false, status: 500, json: async () => ({}) });
  const fallback = await resolveIceServersAsync(cfg, mockFetchFail);
  assert.deepEqual(fallback, DEFAULT_ICE_SERVERS);
  clearCloudflareTurnCacheForTest();
});

test('loadConfig strips UTF-8 BOM from config.json', () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const { loadConfig } = require('../dist/config');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nuvio-bom-'));
  try {
    fs.writeFileSync(path.join(tmpDir, 'config.json'), '\uFEFF{"port":9999}', 'utf8');
    const cfg = loadConfig(tmpDir);
    assert.equal(cfg.port, 9999);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
