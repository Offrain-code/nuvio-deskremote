/**
 * Minimal LAN-only HTML5 Web Receiver page served at `GET /tv`.
 * Prefers ultra-low-latency WebRTC (H.264 + Opus over LAN UDP) on modern browsers
 * (Android TV Box Chrome/Firefox/Edge) and automatically falls back to HLS when needed.
 */
export function renderTvWebReceiverHtml(): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Nuvio DeskRemote — TV Receiver</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%; height: 100%; overflow: hidden;
      background: #07090d; color: #f3f6fb;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    #stage {
      position: relative; width: 100vw; height: 100vh;
      display: flex; align-items: center; justify-content: center;
    }
    video {
      width: 100%; height: 100%; object-fit: contain; background: #000;
      display: none;
    }
    #idle {
      text-align: center; padding: 32px; max-width: 560px;
      border: 1px solid rgba(255,255,255,0.12); border-radius: 20px;
      background: rgba(255,255,255,0.04);
    }
    #idle h1 { font-size: 26px; font-weight: 600; margin-bottom: 12px; }
    #idle p { font-size: 16px; color: rgba(243,246,251,0.72); line-height: 1.5; }
    #status { margin-top: 16px; font-size: 13px; color: #7dd3fc; }
    #badge {
      position: fixed; top: 18px; left: 20px; display: none;
      padding: 6px 12px; border-radius: 999px; font-size: 12px; font-weight: 600;
      background: rgba(15,23,42,0.75); border: 1px solid rgba(125,211,252,0.35); color: #bae6fd;
    }
    #overlay {
      position: fixed; bottom: 24px; right: 24px; display: none; gap: 10px;
    }
    button {
      padding: 12px 18px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.22);
      background: rgba(15,23,42,0.8); color: #fff; font-size: 15px; cursor: pointer;
    }
    button:focus { outline: 2px solid #38bdf8; }
  </style>
</head>
<body>
  <div id="stage">
    <video id="player" autoplay playsinline></video>
    <div id="badge"></div>
    <div id="idle">
      <h1>Nuvio DeskRemote TV</h1>
      <p id="idleHint">Aguardando transmissão da tela do PC na rede local. No app Android, abra a aba <b>Tela</b> e selecione <b>Navegador da TV</b>.</p>
      <div id="status">Conectado ao Companion LAN</div>
    </div>
    <div id="overlay">
      <button id="unmuteBtn" type="button">Ativar som</button>
      <button id="fsBtn" type="button">Tela cheia</button>
    </div>
  </div>
  <script>
    (function () {
      var I18N = {
        'pt-BR': {
          idleHintHtml: 'Aguardando transmissão da tela do PC na rede local. No app Android, abra a aba <b>Tela</b> e selecione <b>Navegador da TV</b>.',
          connected: 'Conectado ao Companion LAN',
          unmute: 'Ativar som',
          fullscreen: 'Tela cheia',
          stopped: 'Transmissão encerrada — aguardando nova sessão',
          hlsBadge: 'HLS (compatibilidade)',
          webrtcConnecting: 'Conectando WebRTC baixa latência...',
          webrtcBadge: 'WebRTC baixa latência',
          webrtcReconnecting: 'Reconectando WebRTC...',
          webrtcFallback: 'WebRTC indisponível — aguardando fallback HLS...',
          openFullUrl: 'Abra a URL completa com token (/tv?t=...) exibida no app Android.',
          preparingVideo: 'Preparando vídeo da tela do PC...',
          reconnectingCompanion: 'Reconectando ao Companion LAN...'
        },
        en: {
          idleHintHtml: 'Waiting for the PC screen stream on your local network. In the Android app, open the <b>Screen</b> tab and select <b>TV Browser</b>.',
          connected: 'Connected to LAN Companion',
          unmute: 'Unmute',
          fullscreen: 'Fullscreen',
          stopped: 'Stream ended — waiting for a new session',
          hlsBadge: 'HLS (compatibility)',
          webrtcConnecting: 'Connecting low-latency WebRTC...',
          webrtcBadge: 'Low-latency WebRTC',
          webrtcReconnecting: 'Reconnecting WebRTC...',
          webrtcFallback: 'WebRTC unavailable — waiting for HLS fallback...',
          openFullUrl: 'Open the full URL with token (/tv?t=...) shown in the Android app.',
          preparingVideo: 'Preparing PC screen video...',
          reconnectingCompanion: 'Reconnecting to LAN Companion...'
        }
      };

      function detectLang() {
        try {
          var q = (new URLSearchParams(window.location.search).get('lang') || '').trim().toLowerCase();
          if (q === 'en') return 'en';
          if (q === 'pt' || q === 'pt-br') return 'pt-BR';
        } catch (_) {}
        var nav = String(navigator.language || 'pt-BR').toLowerCase();
        return nav.indexOf('en') === 0 ? 'en' : 'pt-BR';
      }

      var lang = detectLang();
      var t = I18N[lang];
      document.documentElement.lang = lang;

      var video = document.getElementById('player');
      var idle = document.getElementById('idle');
      var idleHint = document.getElementById('idleHint');
      var statusEl = document.getElementById('status');
      var badgeEl = document.getElementById('badge');
      var overlay = document.getElementById('overlay');
      var unmuteBtn = document.getElementById('unmuteBtn');
      var fsBtn = document.getElementById('fsBtn');

      idleHint.innerHTML = t.idleHintHtml;
      statusEl.textContent = t.connected;
      unmuteBtn.textContent = t.unmute;
      fsBtn.textContent = t.fullscreen;

      var activeMode = null; // 'webrtc' | 'hls'
      var activeToken = null;
      var activeHlsUrl = null;
      var pc = null;
      var connectingWebRtc = false;
      var webrtcFailedToken = null;
      var badgeTimer = null;

      function showBadge(text) {
        badgeEl.textContent = text;
        badgeEl.style.display = 'block';
        if (badgeTimer) clearTimeout(badgeTimer);
        badgeTimer = setTimeout(function () { badgeEl.style.display = 'none'; }, 5000);
      }

      function tryPlayVideo() {
        video.muted = false;
        video.play().then(function () {
          unmuteBtn.style.display = 'none';
        }).catch(function () {
          video.muted = true;
          unmuteBtn.style.display = 'inline-block';
          video.play().catch(function () {});
        });
      }

      unmuteBtn.addEventListener('click', function () {
        video.muted = false;
        video.play().catch(function () {});
        unmuteBtn.style.display = 'none';
      });

      fsBtn.addEventListener('click', function () {
        var el = document.documentElement;
        if (el.requestFullscreen) el.requestFullscreen().catch(function () {});
      });

      function cleanupWebRtc() {
        connectingWebRtc = false;
        if (pc) {
          try { pc.close(); } catch (_) {}
          pc = null;
        }
        if (video.srcObject) {
          video.srcObject = null;
        }
      }

      function stopPlayback() {
        if (!activeMode && !connectingWebRtc) return;
        cleanupWebRtc();
        activeMode = null;
        activeToken = null;
        activeHlsUrl = null;
        video.pause();
        video.removeAttribute('src');
        video.load();
        video.style.display = 'none';
        overlay.style.display = 'none';
        badgeEl.style.display = 'none';
        idle.style.display = 'block';
        statusEl.textContent = t.stopped;
      }

      function startHlsPlayback(url) {
        if (activeMode === 'hls' && activeHlsUrl === url) return;
        cleanupWebRtc();
        activeMode = 'hls';
        activeHlsUrl = url;
        idle.style.display = 'none';
        video.style.display = 'block';
        overlay.style.display = 'flex';
        video.controls = true;
        video.src = url;
        showBadge(t.hlsBadge);
        tryPlayVideo();
      }

      function waitIceComplete(peer, timeoutMs) {
        return new Promise(function (resolve) {
          if (peer.iceGatheringState === 'complete') return resolve();
          var done = false;
          function finish() {
            if (done) return;
            done = true;
            clearTimeout(timer);
            resolve();
          }
          var timer = setTimeout(finish, timeoutMs);
          peer.addEventListener('icegatheringstatechange', function () {
            if (peer.iceGatheringState === 'complete') finish();
          });
          peer.addEventListener('icecandidate', function (ev) {
            if (!ev.candidate) finish();
          });
        });
      }

      function startWebRtcPlayback(token, fallbackHlsUrl) {
        if (connectingWebRtc || (activeMode === 'webrtc' && activeToken === token)) return;
        connectingWebRtc = true;
        activeToken = token;
        statusEl.textContent = t.webrtcConnecting;

        var peer = new RTCPeerConnection({ iceServers: [] });
        pc = peer;
        var remoteStream = new MediaStream();

        peer.addTransceiver('video', { direction: 'recvonly' });
        peer.addTransceiver('audio', { direction: 'recvonly' });

        peer.ontrack = function (ev) {
          if (pc !== peer) return;
          if (ev.streams && ev.streams[0]) {
            video.srcObject = ev.streams[0];
          } else {
            remoteStream.addTrack(ev.track);
            video.srcObject = remoteStream;
          }
          idle.style.display = 'none';
          video.style.display = 'block';
          overlay.style.display = 'flex';
          video.controls = false;
          showBadge(t.webrtcBadge);
          tryPlayVideo();
        };

        peer.onconnectionstatechange = function () {
          if (pc !== peer) return;
          if (peer.connectionState === 'failed' || peer.connectionState === 'disconnected' || peer.connectionState === 'closed') {
            if (activeMode === 'webrtc') {
              activeMode = null;
              cleanupWebRtc();
              statusEl.textContent = t.webrtcReconnecting;
            }
          }
        };

        peer.createOffer()
          .then(function (offer) { return peer.setLocalDescription(offer); })
          .then(function () { return waitIceComplete(peer, 600); })
          .then(function () {
            return fetch('/api/v1/cast/webrtc/offer', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ token: token, sdp: peer.localDescription.sdp })
            });
          })
          .then(function (resp) {
            if (!resp.ok) throw new Error('HTTP ' + resp.status);
            return resp.json();
          })
          .then(function (data) {
            if (pc !== peer) return;
            if (!data || !data.answerSdp) throw new Error('Empty answerSdp');
            return peer.setRemoteDescription({ type: 'answer', sdp: data.answerSdp });
          })
          .then(function () {
            if (pc !== peer) return;
            connectingWebRtc = false;
            activeMode = 'webrtc';
          })
          .catch(function () {
            if (pc === peer) cleanupWebRtc();
            webrtcFailedToken = token;
            if (fallbackHlsUrl) {
              startHlsPlayback(fallbackHlsUrl);
            } else {
              statusEl.textContent = t.webrtcFallback;
            }
          });
      }

      var pageToken = '';
      try {
        pageToken = (new URLSearchParams(window.location.search).get('t') || '').trim();
      } catch (_) {}

      function poll() {
        var stateUrl = pageToken
          ? '/api/v1/cast/tv-state?t=' + encodeURIComponent(pageToken)
          : '/api/v1/cast/tv-state';
        fetch(stateUrl, { cache: 'no-store' })
          .then(function (r) { return r.json(); })
          .then(function (data) {
            if (!data || !data.active) {
              webrtcFailedToken = null;
              stopPlayback();
              return;
            }
            if (data.authRequired || !pageToken) {
              stopPlayback();
              statusEl.textContent = t.openFullUrl;
              return;
            }
            var canWebRtc =
              typeof RTCPeerConnection !== 'undefined' &&
              data.webrtcAvailable &&
              webrtcFailedToken !== pageToken;

            if (canWebRtc) {
              startWebRtcPlayback(pageToken, data.hlsReady ? data.hlsUrl : null);
              return;
            }
            if (data.hlsUrl) {
              if (data.hlsReady) {
                startHlsPlayback(data.hlsUrl);
              } else {
                statusEl.textContent = t.preparingVideo;
              }
            }
          })
          .catch(function () {
            statusEl.textContent = t.reconnectingCompanion;
          });
      }

      setInterval(poll, 1800);
      poll();
    })();
  </script>
</body>
</html>`;
}
