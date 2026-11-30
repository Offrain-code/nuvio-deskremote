/**
 * Minimal LAN-only HTML5 Web Receiver page served at `GET /tv`.
 * Allows any Smart TV or Android TV Box browser to play the active HLS stream fullscreen
 * with zero external dependencies or cloud accounts.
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
    <video id="player" autoplay playsinline controls></video>
    <div id="idle">
      <h1>Nuvio DeskRemote TV</h1>
      <p>Aguardando transmissao da tela do PC na rede local. No app Android, abra a aba <b>Tela</b> e selecione <b>Navegador da TV</b>.</p>
      <div id="status">Conectado ao Companion LAN</div>
    </div>
    <div id="overlay">
      <button id="unmuteBtn" type="button">Ativar som</button>
      <button id="fsBtn" type="button">Tela cheia</button>
    </div>
  </div>
  <script>
    (function () {
      var video = document.getElementById('player');
      var idle = document.getElementById('idle');
      var statusEl = document.getElementById('status');
      var overlay = document.getElementById('overlay');
      var unmuteBtn = document.getElementById('unmuteBtn');
      var fsBtn = document.getElementById('fsBtn');
      var activeUrl = null;

      unmuteBtn.addEventListener('click', function () {
        video.muted = false;
        video.play().catch(function () {});
        unmuteBtn.style.display = 'none';
      });
      fsBtn.addEventListener('click', function () {
        var el = document.documentElement;
        if (el.requestFullscreen) el.requestFullscreen().catch(function () {});
      });

      function startPlayback(url) {
        if (activeUrl === url) return;
        activeUrl = url;
        idle.style.display = 'none';
        video.style.display = 'block';
        overlay.style.display = 'flex';
        video.src = url;
        video.muted = false;
        video.play().catch(function () {
          video.muted = true;
          unmuteBtn.style.display = 'inline-block';
          video.play().catch(function () {});
        });
      }

      function stopPlayback() {
        if (!activeUrl) return;
        activeUrl = null;
        video.pause();
        video.removeAttribute('src');
        video.load();
        video.style.display = 'none';
        overlay.style.display = 'none';
        idle.style.display = 'block';
        statusEl.textContent = 'Transmissao encerrada — aguardando nova sessao';
      }

      function poll() {
        fetch('/api/v1/cast/tv-state', { cache: 'no-store' })
          .then(function (r) { return r.json(); })
          .then(function (data) {
            if (data && data.active && data.hlsUrl) {
              if (data.hlsReady) {
                startPlayback(data.hlsUrl);
              } else {
                statusEl.textContent = 'Preparando video da tela do PC...';
              }
            } else {
              stopPlayback();
            }
          })
          .catch(function () {
            statusEl.textContent = 'Reconectando ao Companion LAN...';
          });
      }

      setInterval(poll, 1800);
      poll();
    })();
  </script>
</body>
</html>`;
}
