// Nuvio DeskRemote — Abas Base (Remote, Trackpad, Tela, Apps, Ajustes), HUD e Folhas Flutuantes
// ==================== RENDERIZADORES DE CADA COMPONENTE ====================
function renderTopHud(scen, opts = {}) {
  const meta = SCENARIO_META[scen];
  const isOffline = opts.wolOffline ?? state.wolOffline;
  let rightHtml = '';

  if (scen === 'apps-youtube' || scen === 'apps-livetv' || scen === 'apps-livetv-empty') {
    rightHtml = `
      <div class="mode-top-actions">
        <span class="mode-badge-neutral">Modo Nuvio</span>
      </div>
    `;
  } else if (scen === 'v070-audio-mixer' || scen === 'v070-zoom-follow' || scen === 'v060-private-listening') {
    rightHtml = `
      <div class="mode-top-actions">
        <button class="top-mini-btn active" onclick="setMonitor(1)"><span class="top-mini-vis">PC 1</span></button>
        <button class="top-mini-btn" onclick="setMonitor(2)"><span class="top-mini-vis">TV 2</span></button>
      </div>
    `;
  } else if (scen === 'v060-share-pc') {
    rightHtml = `
      <div class="mode-top-actions">
        <span class="mode-badge-neutral">Share Sheet • Modo PC</span>
      </div>
    `;
  } else if (scen === 'v060-multi-pc') {
    rightHtml = `
      <div class="mode-top-actions">
        <span class="mode-badge-neutral" style="color:var(--ctx-player);border-color:rgba(196,181,253,0.38);">3 PCs Salvos</span>
      </div>
    `;
  } else if (scen === 'update-android' || scen === 'update-android-states') {
    rightHtml = `
      <div class="mode-top-actions">
        <span class="mode-badge-neutral">GitHub Release • v0.5.0</span>
      </div>
    `;
  } else if (scen === 'onboarding') {
    rightHtml = `
      <div class="mode-top-actions">
        <span class="mode-badge-neutral">Nuvio DeskRemote</span>
      </div>
    `;
  } else if (scen === 'responsivo') {
    rightHtml = `
      <div class="mode-top-actions">
        <span class="mode-badge-neutral">320dp &amp; Fonte ≥ 1.25x</span>
      </div>
    `;
  } else if (meta.tab === 'remote') {
    const segIdx = opts.segIdx !== undefined ? opts.segIdx : meta.seg;
    rightHtml = `
      <div class="nuvio-seg-group" role="group" aria-label="Contexto do Nuvio">
        <div class="nuvio-seg-track"></div>
        <div class="seg-pill-slider"></div>
        <button class="nuvio-seg-btn ${segIdx === 0 ? 'active' : ''}" onclick="switchNuvioSeg(0)">Navegar</button>
        <button class="nuvio-seg-btn ${segIdx === 1 ? 'active' : ''}" onclick="switchNuvioSeg(1)">Player</button>
        <button class="nuvio-seg-btn ${segIdx === 2 ? 'active' : ''}" onclick="switchNuvioSeg(2)">Teclado</button>
      </div>
    `;
  } else if (meta.tab === 'apps') {
    const sub = opts.appsSub || state.appsSub || 'assistir';
    rightHtml = `
      <div class="nuvio-seg-group" role="group" aria-label="Sub-abas de Apps do Nuvio">
        <div class="nuvio-seg-track"></div>
        <div class="seg-pill-slider"></div>
        <button class="nuvio-seg-btn ${sub === 'assistir' ? 'active' : ''}" onclick="setAppsView('assistir', '', false)">Assistir</button>
        <button class="nuvio-seg-btn ${sub === 'musica' ? 'active' : ''}" onclick="setAppsView('musica', '', false)">Música</button>
        <button class="nuvio-seg-btn ${sub === 'modulos' ? 'active' : ''}" onclick="setAppsView('modulos', '', false)">Módulos</button>
      </div>
    `;
  } else if (meta.tab === 'trackpad') {
    rightHtml = `
      <div class="mode-top-actions">
        <button class="top-mini-btn" title="Alternar janela no computador"><span class="top-mini-vis">${ico('altTab', 13)} Alt+Tab</span></button>
        <button class="top-mini-btn ${opts.curtain ? 'active' : ''}" onclick="toggleCurtainState()"><span class="top-mini-vis">${ico('curtain', 13)} Cortina</span></button>
      </div>
    `;
  } else if (meta.tab === 'tela') {
    const m = opts.monitor || state.monitorIdx;
    rightHtml = `
      <div class="mode-top-actions">
        <button class="top-mini-btn ${m === 1 ? 'active' : ''}" onclick="setMonitor(1)"><span class="top-mini-vis">PC 1</span></button>
        <button class="top-mini-btn ${m === 2 ? 'active' : ''}" onclick="setMonitor(2)"><span class="top-mini-vis">TV 2</span></button>
      </div>
    `;
  } else {
    rightHtml = `
      <div class="mode-top-actions">
        <span class="mode-badge-neutral">${isOffline ? 'PC em espera' : 'Pareamento ativo'}</span>
      </div>
    `;
  }

  const isLg3 = scen && (scen.startsWith('glass-v3-') || scen.startsWith('glass-v31-'));
  const isLg3Chromatic = scen && scen.startsWith('glass-v3-');
  return `
    <div class="top-hud-wrap">
      <div class="top-pill">
        <div class="top-pill-bg ${isLg3 ? 'lg3-glass-bar' + (isLg3Chromatic ? ' lg3-chromatic-rim' : '') : 'glass-regular elevated'}"></div>
        <div class="hud-conn" onclick="goScenario('${scen === 'v060-multi-pc' ? 'ajustes' : 'v060-multi-pc'}')">
          <span class="status-dot" style="background:${(isOffline && meta.tab === 'ajustes') || scen === 'onboarding' ? 'var(--status-warn)' : 'var(--status-on)'};"></span>
          <span class="hud-conn-text">${
            scen === 'onboarding'
              ? 'Primeiro acesso • Wi-Fi'
              : scen === 'v060-private-listening'
              ? 'PC Sala • Escuta 12 ms ▾'
              : scen === 'v070-audio-mixer' || scen === 'v070-zoom-follow' || scen === 'v070-call-sleep' || scen === 'v060-multi-pc'
              ? 'PC Sala • 2 ms ▾'
              : isOffline && meta.tab === 'ajustes'
              ? 'PC desligado • Acordar'
              : 'Casa (Wi-Fi) • 2 ms'
          }</span>
        </div>
        ${rightHtml}
      </div>
    </div>
  `;
}

function renderBottomDock(activeTab) {
  const tabs = [
    { id: 'remote', label: 'Remote', icon: 'remote', scen: 'remote-home' },
    { id: 'trackpad', label: 'Trackpad', icon: 'trackpad', scen: 'trackpad' },
    { id: 'tela', label: 'Tela', icon: 'screen', scen: 'tela-janela' },
    { id: 'apps', label: 'Apps', icon: 'apps', scen: 'apps' },
    { id: 'ajustes', label: 'Ajustes', icon: 'settings', scen: 'ajustes' }
  ];
  return `
    <div class="bottom-dock-wrap">
      <nav class="bottom-dock" aria-label="Navegação principal">
        <div class="dock-glass-bg glass-regular elevated"></div>
        ${tabs.map(t => `
          <button class="dock-btn ${activeTab === t.id ? 'active' : ''}" onclick="goScenario('${t.scen}')">
            <span class="dock-btn-vis">
              ${ico(t.icon, 17)}
              <span>${t.label}</span>
            </span>
          </button>
        `).join('')}
      </nav>
    </div>
  `;
}

function renderRemoteCockpit(compact = false) {
  if (compact) {
    return `
      <div class="cockpit-wrap" style="gap:4px;">
        <div class="sat-row">
          <button class="glass-circle" aria-label="Voltar"><span class="glass-circle-vis glass-regular" style="width:38px;height:38px;">${ico('back', 18)}</span></button>
          <button class="glass-circle" aria-label="Início"><span class="glass-circle-vis glass-regular" style="width:38px;height:38px;">${ico('home', 18)}</span></button>
        </div>
        <div class="cockpit-mid">
          <div class="glass-rocker glass-regular" style="width:50px;height:158px;">
            <button class="rocker-zone glass-btn" style="width:50px;height:48px;" aria-label="Aumentar volume">${ico('plus', 18)}</button>
            <div class="rocker-sep"></div>
            <button class="rocker-mid-btn glass-btn" style="width:50px;height:48px;" aria-label="Mudo"><span class="rocker-mid-pill" style="width:32px;height:32px;">${ico('mute', 15)}</span></button>
            <div class="rocker-sep"></div>
            <button class="rocker-zone glass-btn" style="width:50px;height:48px;" aria-label="Diminuir volume">${ico('minus', 18)}</button>
          </div>
          <div class="glass-dpad glass-regular elevated" style="width:168px;height:168px;">
            <div class="dpad-inner-ring" style="width:156px;height:156px;">
              <button class="dpad-arrow up" aria-label="Cima">${ico('chevUp', 20)}</button>
              <button class="dpad-arrow down" aria-label="Baixo">${ico('chevDown', 20)}</button>
              <button class="dpad-arrow left" aria-label="Esquerda">${ico('chevLeft', 20)}</button>
              <button class="dpad-arrow right" aria-label="Direita">${ico('chevRight', 20)}</button>
              <button class="glass-dpad-ok glass-btn" style="width:56px;height:56px;font-size:13px;">OK</button>
            </div>
          </div>
          <div class="glass-rocker glass-regular" style="width:50px;height:158px;">
            <button class="rocker-zone glass-btn" style="width:50px;height:48px;" aria-label="Canal anterior">${ico('chevUp', 19)}</button>
            <div class="rocker-sep"></div>
            <span class="rocker-label">CH</span>
            <div class="rocker-sep"></div>
            <button class="rocker-zone glass-btn" style="width:50px;height:48px;" aria-label="Próximo canal">${ico('chevDown', 19)}</button>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="cockpit-wrap">
      <div class="sat-row">
        <button class="glass-circle" aria-label="Voltar"><span class="glass-circle-vis glass-regular">${ico('back', 19)}</span></button>
        <button class="glass-circle" aria-label="Início"><span class="glass-circle-vis glass-regular">${ico('home', 19)}</span></button>
      </div>
      <div class="cockpit-mid">
        <div class="glass-rocker glass-regular">
          <button class="rocker-zone glass-btn" aria-label="Aumentar volume">${ico('plus', 19)}</button>
          <div class="rocker-sep"></div>
          <button class="rocker-mid-btn glass-btn" aria-label="Mudo"><span class="rocker-mid-pill">${ico('mute', 16)}</span></button>
          <div class="rocker-sep"></div>
          <button class="rocker-zone glass-btn" aria-label="Diminuir volume">${ico('minus', 19)}</button>
        </div>

        <div class="glass-dpad glass-regular elevated">
          <div class="dpad-inner-ring">
            <button class="dpad-arrow up" aria-label="Cima">${ico('chevUp', 22)}</button>
            <button class="dpad-arrow down" aria-label="Baixo">${ico('chevDown', 22)}</button>
            <button class="dpad-arrow left" aria-label="Esquerda">${ico('chevLeft', 22)}</button>
            <button class="dpad-arrow right" aria-label="Direita">${ico('chevRight', 22)}</button>
            <button class="glass-dpad-ok glass-btn">OK</button>
          </div>
        </div>

        <div class="glass-rocker glass-regular">
          <button class="rocker-zone glass-btn" aria-label="Canal acima">${ico('chevUp', 20)}</button>
          <div class="rocker-sep"></div>
          <span class="rocker-label">CH</span>
          <div class="rocker-sep"></div>
          <button class="rocker-zone glass-btn" aria-label="Canal abaixo">${ico('chevDown', 20)}</button>
        </div>
      </div>
      <div class="sat-row">
        <button class="glass-circle" aria-label="Detalhes"><span class="glass-circle-vis glass-regular">${ico('info', 19)}</span></button>
        <button class="glass-circle" aria-label="Tela cheia"><span class="glass-circle-vis glass-regular">${ico('fullscreen', 19)}</span></button>
      </div>
    </div>
  `;
}

function renderCinemaOledScreen(opts = {}) {
  const dim = opts.cinemaDim || state.cinemaDim || 'mid';
  return `
    <div class="cinema-oled-screen morph-in" data-dim="${dim}">
      <!-- Topo ultra-discreto: controle de brilho do texto (Baixo | Médio | Alto) + Sair -->
      <div style="display:flex;align-items:center;justify-content:space-between;height:48px;gap:4px;">
        <div style="display:flex;align-items:center;gap:2px;" role="group" aria-label="Brilho do texto OLED">
          <button class="cinema-dim-btn ${dim === 'low' ? 'active' : ''}" onclick="setCinemaDim('low')"><span class="cinema-dim-vis">Baixo</span></button>
          <button class="cinema-dim-btn ${dim === 'mid' ? 'active' : ''}" onclick="setCinemaDim('mid')"><span class="cinema-dim-vis">Médio</span></button>
          <button class="cinema-dim-btn ${dim === 'high' ? 'active' : ''}" onclick="setCinemaDim('high')"><span class="cinema-dim-vis">Alto</span></button>
        </div>
        <button class="cinema-dim-btn" style="min-width:74px;" onclick="goScenario('remote-player')">
          <span class="cinema-dim-vis">${ico('close', 13)}&nbsp;Sair (1s)</span>
        </button>
      </div>

      <!-- Título e progresso ultra-discretos em OLED #000000 -->
      <div style="padding:4px 4px 0;display:flex;flex-direction:column;gap:5px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <span style="font-size:13px;font-weight:700;letter-spacing:-0.01em;">Andor · S01 E03 · Acerto de Contas</span>
          <span style="font-size:10.5px;font-weight:600;opacity:0.85;">Termina às 22:34</span>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;font-size:10.5px;font-variant-numeric:tabular-nums;opacity:0.80;">
          <span>MODO CINEMA OLED • 18:42</span>
          <span>52:10 • Vol 78%</span>
        </div>
        <div style="width:100%;height:2px;background:rgba(255,255,255,0.12);border-radius:999px;overflow:hidden;">
          <div style="width:36%;height:100%;background:currentColor;"></div>
        </div>
      </div>

      <!-- Superfície tátil central de gestos cegos -->
      <div class="cinema-touch-pad">
        <div style="width:48px;height:48px;border-radius:50%;border:1px solid rgba(255,255,255,0.18);display:flex;align-items:center;justify-content:center;">
          ${ico('moon', 20)}
        </div>
        <div style="font-size:12.5px;font-weight:700;">Controle por Gestos no Escuro</div>
        <div style="display:flex;flex-direction:column;gap:7px;font-size:11px;line-height:1.4;opacity:0.9;">
          <div><b>Toque simples:</b> Play / Pause</div>
          <div><b>Arrastar horizontal (← / →):</b> −10s / +10s ou faixa</div>
          <div><b>Arrastar vertical (↑ / ↓):</b> Volume do player</div>
          <div><b>Segurar por 1 segundo:</b> Sair do Modo Cinema</div>
        </div>
      </div>

      <!-- Rodapé discreto -->
      <div style="text-align:center;font-size:10px;opacity:0.65;">
        Tela OLED #000000 • Zero emissão de fundo para sala escura
      </div>
    </div>
  `;
}

function renderPlayerFloatingSheet(sheetType, scen, opts = {}) {
  const isMusic = scen === 'remote-player-musica' || sheetType === 'queue' || sheetType === 'lyrics';
  const contextBar = `
    <div class="player-float-context content-card">
      <div style="display:flex;align-items:center;gap:8px;min-width:0;">
        <div class="np-poster ${isMusic ? 'music' : ''}" style="width:28px;height:28px;border-radius:7px;">
          ${ico(sheetType === 'livetv' ? 'tv' : sheetType === 'tonight' ? 'sparkle' : isMusic ? 'music' : 'library', 14)}
        </div>
        <div style="min-width:0;">
          <div style="font-size:11.5px;font-weight:700;color:var(--text-1);white-space:nowrap;">${
            sheetType === 'livetv'
              ? 'ESPN HD • Champions League'
              : sheetType === 'tonight'
              ? 'Nuvio Tonight • Curadoria'
              : isMusic
              ? 'Instant Crush · Daft Punk'
              : 'Andor · S01 E03'
          }</div>
          <div style="font-size:10px;color:var(--text-2);white-space:nowrap;">${
            sheetType === 'livetv'
              ? 'Espelho do Live TV • Sincronizado'
              : sheetType === 'tonight'
              ? 'Seletor interativo na TV • Ao vivo'
              : isMusic
              ? '02:14 / 05:37 • YouTube Music'
              : 'Termina às 22:34 • 18:42 / 52:10'
          }</div>
        </div>
      </div>
      <span class="np-ends-badge">${
        sheetType === 'livetv'
          ? 'AO VIVO'
          : sheetType === 'tonight'
          ? 'Tonight'
          : sheetType === 'lyrics'
          ? 'Letra'
          : isMusic
          ? 'Música'
          : '4K • DV'
      }</span>
    </div>
  `;

  if (sheetType === 'lyrics') {
    const lines = [
      { t: '01:50', text: 'And we will never be alone again', state: 'past' },
      { t: '01:58', text: "I didn't want to be the one to forget", state: 'past' },
      { t: '02:06', text: "I thought of everything I'd never regret", state: 'near' },
      { t: '02:14', text: '♪ A little time with you is all that I get', state: 'active' },
      { t: '02:22', text: "That's all we need because it's all we can take", state: 'near' },
      { t: '02:30', text: "One thing I never see the same when you're 'round", state: 'future' }
    ];
    return `
      <div class="player-float-wrap morph-in">
        ${contextBar}
        <div class="player-float-sheet glass-regular elevated">
          <div class="float-sheet-head">
            <div>
              <div class="sheet-kicker" style="color:var(--ctx-player);">LETRAS DA MÚSICA (LYRICS)</div>
              <div style="font-size:10.5px;color:var(--text-2);margin-top:1px;">Palco interno opaco • Rolagem automática</div>
            </div>
            <button class="float-close-btn" aria-label="Fechar letras" onclick="setPlayerSheet('')">
              <span class="float-close-vis content-cell">${ico('close', 15)}</span>
            </button>
          </div>

          <div style="display:grid;grid-template-columns:1.1fr 0.9fr;gap:6px;height:48px;align-items:center;flex-shrink:0;">
            <button class="sheet-filter-hit active">
              <span class="sheet-filter-vis content-cell">Sincronizada • Tempo real</span>
            </button>
            <button class="sheet-filter-hit">
              <span class="sheet-filter-vis content-cell">Texto simples</span>
            </button>
          </div>

          <!-- Área interna 100% opaca escura/limpa (ZERO vidro nas letras roláveis) -->
          <div class="content-card" style="padding:8px;display:flex;flex-direction:column;gap:5px;flex:1;min-height:0;justify-content:flex-start;">
            <div style="display:flex;align-items:center;justify-content:space-between;padding:0 4px 4px;border-bottom:1px solid var(--content-border);">
              <span style="font-size:10.5px;font-weight:700;color:var(--text-1);">Instant Crush · Daft Punk</span>
              <span class="s-badge accent">Sincronizada</span>
            </div>

            <div style="display:flex;flex-direction:column;gap:4px;flex:1;justify-content:space-between;">
              ${lines.map(l => {
                const isAct = l.state === 'active';
                const opacity = isAct ? '1' : l.state === 'near' ? '0.80' : '0.54';
                return `
                  <button class="content-cell" style="width:100%;min-height:48px;padding:5px 10px;text-align:left;display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;font-family:var(--font-ui);opacity:${opacity};${isAct ? 'border-color:var(--ctx-player);border-left:3px solid var(--ctx-player);background:var(--content-cell-hover);' : ''}">
                    <span style="font-size:${isAct ? '12px' : '11px'};font-weight:${isAct ? '700' : '600'};color:${isAct ? 'var(--text-1)' : 'var(--text-2)'};line-height:1.22;">${l.text}</span>
                    <span style="font-size:9.5px;font-weight:700;color:${isAct ? 'var(--ctx-player)' : 'var(--text-3)'};font-variant-numeric:tabular-nums;flex-shrink:0;">${l.t}</span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1.35fr 1fr;gap:6px;height:48px;align-items:center;flex-shrink:0;">
            <button class="action-btn-48"><span class="vis-pill content-cell" style="height:36px;">${ico('prevTrack', 13)} Anterior</span></button>
            <button class="action-btn-48"><span class="vis-pill primary" style="height:36px;">${ico('playPause', 14)} Play / Pause</span></button>
            <button class="action-btn-48"><span class="vis-pill content-cell" style="height:36px;">Próxima ${ico('nextTrack', 13)}</span></button>
          </div>
        </div>
      </div>
    `;
  }

  if (sheetType === 'livetv') {
    const cats = ['Todos', 'Esportes', 'Notícias', 'Filmes'];
    const channels = [
      { ch: 'ESPN HD', prog: 'Champions League • Quartas', meta: '20:00–22:00 • Restam 38m', pct: 68, active: true },
      { ch: 'GloboNews', prog: 'Jornal das Dez • Edição Noite', meta: '22:00–23:30 • Restam 58m', pct: 35, active: false },
      { ch: 'HBO HD', prog: 'Duna: Parte Dois (4K Dolby)', meta: '21:15–00:00 • Restam 92m', pct: 46, active: false },
      { ch: 'SporTV', prog: 'Troca de Passes • Ao Vivo', meta: '21:30–22:45 • Restam 34m', pct: 54, active: false },
      { ch: 'TNT HD', prog: 'NBA Ao Vivo • Playoffs Oeste', meta: '22:30–01:00 • Restam 108m', pct: 28, active: false }
    ];
    return `
      <div class="player-float-wrap morph-in">
        ${contextBar}
        <div class="player-float-sheet glass-regular elevated">
          <div class="float-sheet-head">
            <div>
              <div class="sheet-kicker" style="color:var(--ctx-player);">ESPELHO DO LIVE TV (LIVETV)</div>
              <div style="font-size:10.5px;color:var(--text-2);margin-top:1px;">Estágio: Canais ao Vivo • Lista 100% opaca</div>
            </div>
            <button class="float-close-btn" aria-label="Fechar Live TV" onclick="setPlayerSheet('')">
              <span class="float-close-vis content-cell">${ico('close', 15)}</span>
            </button>
          </div>

          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:5px;height:48px;align-items:center;flex-shrink:0;" role="tablist" aria-label="Categorias do Live TV">
            ${cats.map(c => `
              <button class="sheet-filter-hit ${c === 'Esportes' ? 'active' : ''}">
                <span class="sheet-filter-vis content-cell">${c}</span>
              </button>
            `).join('')}
          </div>

          <div class="sheet-list-col" style="gap:5px;">
            ${channels.map(item => `
              <button class="track-item-btn content-cell ${item.active ? 'selected' : ''}" style="min-height:56px;padding:6px 10px;position:relative;overflow:hidden;" onclick="setPlayerSheet('')">
                <div class="stream-top-line">
                  <span class="stream-name">${item.ch} · ${item.prog}</span>
                  <span class="s-badge" style="background:rgba(248,113,113,0.16);color:var(--status-err);border-color:rgba(248,113,113,0.38);">● AO VIVO</span>
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;font-size:10px;color:var(--text-2);">
                  <span>${item.meta}</span>
                  <span style="font-weight:700;color:${item.active ? 'var(--ctx-player)' : 'var(--text-3)'};">${item.pct}%</span>
                </div>
                <div class="cw-progress-track" style="height:3px;">
                  <div class="cw-progress-fill" style="width:${item.pct}%;background:${item.active ? 'var(--ctx-player)' : 'var(--status-on)'};"></div>
                </div>
              </button>
            `).join('')}
          </div>

          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;height:48px;align-items:center;flex-shrink:0;">
            <button class="action-btn-48"><span class="vis-pill content-cell" style="height:36px;">${ico('chevDown', 13)} Canal −</span></button>
            <button class="action-btn-48"><span class="vis-pill primary" style="height:36px;">${ico('tv', 13)} Guia / EPG</span></button>
            <button class="action-btn-48"><span class="vis-pill content-cell" style="height:36px;">Canal + ${ico('chevUp', 13)}</span></button>
          </div>
        </div>
      </div>
    `;
  }

  if (sheetType === 'tonight') {
    const options = [
      { label: 'Suspense & Sci-Fi', active: true },
      { label: 'Ação Rápida (< 2h)', active: false },
      { label: 'Comédia Leve', active: false },
      { label: 'Surpreenda-me', active: false }
    ];
    return `
      <div class="player-float-wrap morph-in">
        ${contextBar}
        <div class="player-float-sheet glass-regular elevated">
          <div class="float-sheet-head">
            <div>
              <div class="sheet-kicker" style="color:var(--ctx-player);">O QUE ASSISTIR HOJE (TONIGHT)</div>
              <div style="font-size:10.5px;color:var(--text-2);margin-top:1px;">Pergunta 2 de 5 • Clima e ritmo da sessão</div>
            </div>
            <button class="float-close-btn" aria-label="Fechar Tonight" onclick="setPlayerSheet('')">
              <span class="float-close-vis content-cell">${ico('close', 15)}</span>
            </button>
          </div>

          <!-- Barra segmentada de progresso da rodada (2 de 5) -->
          <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:4px;height:5px;flex-shrink:0;">
            <div style="background:var(--ctx-player);border-radius:999px;"></div>
            <div style="background:var(--ctx-player);border-radius:999px;"></div>
            <div style="background:var(--content-border);border-radius:999px;"></div>
            <div style="background:var(--content-border);border-radius:999px;"></div>
            <div style="background:var(--content-border);border-radius:999px;"></div>
          </div>

          <!-- Enunciado da pergunta + 4 opções clicáveis opacas (>= 48dp) -->
          <div style="font-size:11.5px;font-weight:700;color:var(--text-1);margin-top:1px;">
            Qual é o clima para assistir agora na sala?
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;flex-shrink:0;">
            ${options.map(o => `
              <button class="track-item-btn content-cell ${o.active ? 'selected' : ''}" style="min-height:48px;padding:6px 9px;align-items:center;justify-content:center;text-align:center;">
                <span style="font-size:11px;font-weight:700;color:${o.active ? 'var(--ctx-player)' : 'var(--text-1)'};white-space:nowrap;">${o.label}</span>
              </button>
            `).join('')}
          </div>

          <!-- Cards de Sugestão com Pôster 2:3 Opaco + Motivo (why) + Meta -->
          <div class="section-title" style="margin-top:1px;">SUGESTÕES PARA HOJE (PÔSTER 2:3 OPACO)</div>
          <div class="content-card" style="padding:8px 10px;display:flex;gap:10px;align-items:center;">
            <div style="width:46px;height:66px;border-radius:9px;background:linear-gradient(155deg,#1e1b4b 0%,#4338ca 52%,#090d16 100%);border:1px solid var(--content-border);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#e0e7ff;flex-shrink:0;gap:2px;">
              ${ico('tv', 16)}
              <span style="font-size:8.5px;font-weight:700;">2:3</span>
            </div>
            <div style="min-width:0;flex:1;display:flex;flex-direction:column;gap:3px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
                <span style="font-size:12px;font-weight:700;color:var(--text-1);white-space:nowrap;">Severance · 1ª Temp.</span>
                <span class="s-badge accent">97% match</span>
              </div>
              <div style="font-size:10px;color:var(--text-2);white-space:nowrap;">Série • Sci-Fi / Suspense • 4K Dolby Vision</div>
              <div class="content-cell" style="padding:4px 7px;border-radius:8px;font-size:9.8px;line-height:1.28;color:var(--text-1);">
                <b style="color:var(--ctx-player);">Por quê:</b> combina com Andor e seu hábito noturno de episódios de 50m.
              </div>
            </div>
          </div>

          <div class="content-card" style="padding:7px 10px;display:flex;gap:10px;align-items:center;">
            <div style="width:42px;height:58px;border-radius:8px;background:linear-gradient(155deg,#78350f 0%,#b45309 52%,#1c1917 100%);border:1px solid var(--content-border);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fef3c7;flex-shrink:0;gap:2px;">
              ${ico('library', 15)}
              <span style="font-size:8px;font-weight:700;">2:3</span>
            </div>
            <div style="min-width:0;flex:1;display:flex;flex-direction:column;gap:2px;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
                <span style="font-size:11.5px;font-weight:700;color:var(--text-1);white-space:nowrap;">Silo · 2ª Temporada</span>
                <span class="s-badge">94% match</span>
              </div>
              <div style="font-size:9.8px;color:var(--text-2);white-space:nowrap;">Série • Mistério Distópico • 4K HDR10+</div>
              <div style="font-size:9.5px;color:var(--text-3);white-space:nowrap;">
                <b style="color:var(--text-2);">Por quê:</b> novo episódio disponível na sua biblioteca.
              </div>
            </div>
          </div>

          <!-- Rodapé: Embaralhar e Escolher -->
          <div style="display:grid;grid-template-columns:0.95fr 1.35fr;gap:6px;height:48px;align-items:center;flex-shrink:0;margin-top:auto;">
            <button class="action-btn-48"><span class="vis-pill content-cell" style="height:38px;">${ico('shuffle', 14)} Embaralhar</span></button>
            <button class="action-btn-48" onclick="setPlayerSheet('')"><span class="vis-pill primary" style="height:38px;">${ico('playPause', 14)} Escolher na TV</span></button>
          </div>
        </div>
      </div>
    `;
  }

  if (sheetType === 'sources') {
    const activeFilter = opts.streamFilter || state.streamFilter || 'Todos';
    const filters = ['Todos', '4K', 'HDR', 'Dolby Vision'];
    const streams = [
      {
        name: 'Torrentio · BluRay Remux',
        status: 'Em uso',
        active: true,
        badges: [['4K', true], ['DV', true], ['HDR10+', true], ['HEVC', false], ['Atmos', false], ['Remux', false], ['Cache • 18,4 GB', false]]
      },
      {
        name: 'Comet · WEB-DL Atmos',
        status: 'Instantâneo',
        active: false,
        badges: [['4K', true], ['HDR', true], ['HEVC', false], ['Atmos', false], ['Cache • 9,2 GB', false]]
      },
      {
        name: 'MediaFusion · Full HD Leve',
        status: 'Estável',
        active: false,
        badges: [['1080p', false], ['AV1', false], ['5.1', false], ['Cache • 2,1 GB', false]]
      }
    ];
    return `
      <div class="player-float-wrap morph-in">
        ${contextBar}
        <div class="player-float-sheet glass-regular elevated">
          <div class="float-sheet-head">
            <div>
              <div class="sheet-kicker" style="color:var(--ctx-player);">FONTES E STREAMS</div>
              <div style="font-size:10.5px;color:var(--text-2);margin-top:1px;">Ordem original do Nuvio • Células opacas</div>
            </div>
            <button class="float-close-btn" aria-label="Fechar fontes" onclick="setPlayerSheet('')">
              <span class="float-close-vis content-cell">${ico('close', 15)}</span>
            </button>
          </div>

          <div class="sheet-filter-row" role="tablist" aria-label="Filtrar fontes">
            ${filters.map(f => `
              <button class="sheet-filter-hit ${activeFilter === f ? 'active' : ''}" onclick="setStreamFilter('${f}')">
                <span class="sheet-filter-vis content-cell">${f}</span>
              </button>
            `).join('')}
          </div>

          <div class="sheet-list-col">
            ${streams.map(s => `
              <button class="stream-item-btn content-cell ${s.active ? 'selected' : ''}" onclick="setPlayerSheet('')">
                <div class="stream-top-line">
                  <span class="stream-name">${s.name}</span>
                  <span class="stream-state-pill ${s.active ? 'active' : ''}">${s.status}</span>
                </div>
                <div class="stream-badge-row">
                  ${s.badges.map(([b, acc]) => `<span class="s-badge ${acc ? 'accent' : ''}">${b}</span>`).join('')}
                </div>
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  if (sheetType === 'subtitles') {
    const subs = [
      { name: 'Desativada', sub: 'Ocultar legendas no player', tag: 'Off', active: false },
      { name: 'Português (Brasil) · Embutida', sub: 'ASS • Completa com formatação', tag: 'Ativa', active: true },
      { name: 'Português (Brasil) · OpenSubtitles', sub: 'Addon externo • Sincronizada', tag: 'Addon', active: false },
      { name: 'Inglês · Embutida (SDH)', sub: 'SRT • Original + Descrição sonora', tag: 'SDH', active: false }
    ];
    return `
      <div class="player-float-wrap morph-in">
        ${contextBar}
        <div class="player-float-sheet glass-regular elevated">
          <div class="float-sheet-head">
            <div>
              <div class="sheet-kicker" style="color:var(--ctx-player);">LEGENDAS DO PLAYER</div>
              <div style="font-size:10.5px;color:var(--text-2);margin-top:1px;">Toque rápido no botão Legenda alterna</div>
            </div>
            <button class="float-close-btn" aria-label="Fechar legendas" onclick="setPlayerSheet('')">
              <span class="float-close-vis content-cell">${ico('close', 15)}</span>
            </button>
          </div>

          <div class="content-cell" style="padding:7px 10px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div style="display:flex;align-items:center;gap:7px;">
              <span class="status-dot"></span>
              <span style="font-size:10.5px;font-weight:600;color:var(--text-1);">Addons sincronizados • OpenSubtitles v3</span>
            </div>
            <span class="s-badge">4 opções</span>
          </div>

          <div class="sheet-list-col">
            ${subs.map(item => `
              <button class="track-item-btn content-cell ${item.active ? 'selected' : ''}" onclick="setPlayerSheet('')">
                <div class="stream-top-line">
                  <span class="stream-name">${item.name}</span>
                  <span class="stream-state-pill ${item.active ? 'active' : ''}">${item.tag}</span>
                </div>
                <div style="font-size:10px;color:var(--text-2);">${item.sub}</div>
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  if (sheetType === 'audio') {
    const tracks = [
      { name: 'Inglês · Dolby Atmos 7.1', tag: 'Ativa', active: true, badges: ['Atmos', 'E-AC3 7.1', 'Áudio original'] },
      { name: 'Português (Brasil) · Dolby 5.1', tag: '5.1', active: false, badges: ['AC3 5.1', 'Dublado PT-BR'] },
      { name: 'Inglês · Estéreo 2.0', tag: '2.0', active: false, badges: ['AAC 2.0', 'Mixagem noturna'] }
    ];
    return `
      <div class="player-float-wrap morph-in">
        ${contextBar}
        <div class="player-float-sheet glass-regular elevated">
          <div class="float-sheet-head">
            <div>
              <div class="sheet-kicker" style="color:var(--ctx-player);">FAIXAS DE ÁUDIO</div>
              <div style="font-size:10.5px;color:var(--text-2);margin-top:1px;">Faixas reais do arquivo no Nuvio</div>
            </div>
            <button class="float-close-btn" aria-label="Fechar áudio" onclick="setPlayerSheet('')">
              <span class="float-close-vis content-cell">${ico('close', 15)}</span>
            </button>
          </div>

          <div class="sheet-list-col">
            ${tracks.map(t => `
              <button class="track-item-btn content-cell ${t.active ? 'selected' : ''}" onclick="setPlayerSheet('')">
                <div class="stream-top-line">
                  <span class="stream-name">${t.name}</span>
                  <span class="stream-state-pill ${t.active ? 'active' : ''}">${t.tag}</span>
                </div>
                <div class="stream-badge-row">
                  ${t.badges.map(b => `<span class="s-badge">${b}</span>`).join('')}
                </div>
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  if (sheetType === 'queue') {
    const queueItems = [
      { title: '1. Instant Crush', artist: 'Daft Punk • 05:37', playing: true },
      { title: '2. Starboy', artist: 'The Weeknd • 03:50', playing: false },
      { title: '3. Midnight City', artist: 'M83 • 04:03', playing: false },
      { title: '4. Nightcall', artist: 'Kavinsky • 04:18', playing: false }
    ];
    return `
      <div class="player-float-wrap morph-in">
        ${contextBar}
        <div class="player-float-sheet glass-regular elevated">
          <div class="float-sheet-head">
            <div>
              <div class="sheet-kicker" style="color:var(--ctx-player);">FILA DE REPRODUÇÃO</div>
              <div style="font-size:10.5px;color:var(--text-2);margin-top:1px;">Toque para tocar • Ações para próximas faixas</div>
            </div>
            <button class="float-close-btn" aria-label="Fechar fila" onclick="setPlayerSheet('')">
              <span class="float-close-vis content-cell">${ico('close', 15)}</span>
            </button>
          </div>

          <div class="sheet-list-col">
            ${queueItems.map(q => `
              <div class="queue-row content-cell ${q.playing ? 'playing' : ''}">
                <button class="queue-main-btn" onclick="setPlayerSheet('')">
                  <span style="font-size:11.5px;font-weight:700;color:var(--text-1);white-space:nowrap;">${q.title}</span>
                  <span style="font-size:10px;color:var(--text-2);white-space:nowrap;">${q.artist}</span>
                </button>
                ${q.playing ? `
                  <span class="stream-state-pill active" style="margin-right:6px;">Tocando</span>
                ` : `
                  <div style="display:flex;align-items:center;gap:2px;flex-shrink:0;">
                    <button class="queue-act-btn" title="Tocar a seguir" aria-label="Tocar a seguir">
                      <span class="queue-act-vis">${ico('playNext', 15)}</span>
                    </button>
                    <button class="queue-act-btn" title="Remover da fila" aria-label="Remover da fila">
                      <span class="queue-act-vis">${ico('close', 14)}</span>
                    </button>
                  </div>
                `}
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  const speeds = ['0,75x', '1,0x', '1,25x', '1,5x', '2,0x'];
  const timers = ['Desligado', '15 min', '30 min', '60 min'];
  return `
    <div class="player-float-wrap morph-in">
      ${contextBar}
      <div class="player-float-sheet glass-regular elevated">
        <div class="float-sheet-head">
          <div>
            <div class="sheet-kicker" style="color:var(--ctx-player);">VELOCIDADE E SLEEP TIMER</div>
            <div style="font-size:10.5px;color:var(--text-2);margin-top:1px;">Controles de sessão do player Nuvio</div>
          </div>
          <button class="float-close-btn" aria-label="Fechar opções" onclick="setPlayerSheet('')">
            <span class="float-close-vis content-cell">${ico('close', 15)}</span>
          </button>
        </div>

        <div class="section-title">VELOCIDADE DE REPRODUÇÃO</div>
        <div class="speed-grid-5">
          ${speeds.map(sp => `
            <button class="sheet-filter-hit ${sp === '1,0x' ? 'active' : ''}">
              <span class="sheet-filter-vis content-cell" style="height:36px;border-radius:12px;">${sp}</span>
            </button>
          `).join('')}
        </div>

        <div class="section-title" style="margin-top:4px;">SLEEP TIMER (PAUSA AUTOMÁTICA)</div>
        <div class="timer-grid-4">
          ${timers.map(tm => `
            <button class="sheet-filter-hit ${tm === '30 min' ? 'active' : ''}">
              <span class="sheet-filter-vis content-cell" style="height:36px;border-radius:12px;">${tm}</span>
            </button>
          `).join('')}
        </div>

        <div class="content-cell" style="padding:8px 10px;display:flex;align-items:center;justify-content:space-between;margin-top:2px;">
          <span style="font-size:10.5px;color:var(--text-2);">Pausa automática programada</span>
          <span style="font-size:10.5px;font-weight:700;color:var(--ctx-player);">Restam 28 min</span>
        </div>

        <div class="section-title" style="margin-top:4px;">ATALHOS DE TELA E SÉRIE</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
          <button class="action-btn-48" onclick="setPlayerSheet('')"><span class="vis-pill content-cell">${ico('episodes', 14)} Episódios</span></button>
          <button class="action-btn-48" onclick="setPlayerSheet('')"><span class="vis-pill content-cell">${ico('aspect', 14)} Proporção</span></button>
        </div>
      </div>
    </div>
  `;
}

function renderDynamicDock(scen) {
  if (scen === 'remote-player') {
    return `
      <div class="dock-sheet glass-regular elevated morph-in" style="padding:5px 10px 7px;gap:3px;">
        <div class="player-top-row">
          <span class="sheet-kicker" style="color:var(--ctx-player);">PLAYER</span>
          <div class="player-top-actions">
            <button class="skip-intro-btn" title="Modo Escuro de Cinema" onclick="goScenario('remote-cinema')"><span class="skip-intro-vis content-cell">${ico('moon', 12)} Cinema</span></button>
            <button class="skip-intro-btn" title="Pular abertura"><span class="skip-intro-vis accent content-cell">${ico('skip', 12)} Pular intro</span></button>
            <button class="skip-intro-btn" title="Próximo episódio"><span class="skip-intro-vis content-cell">Próx. ep. ${ico('chevRight', 12)}</span></button>
          </div>
        </div>

        <!-- Mini Card Now Playing (Superfície opaca estruturada SEM vidro aninhado) -->
        <div class="now-playing-card content-cell">
          <div class="np-meta-row">
            <div class="np-poster" aria-hidden="true">${ico('library', 15)}</div>
            <div class="np-text-col">
              <div class="np-title-row">
                <span class="np-title">Andor</span>
                <span class="np-ends-badge">Termina às 22:34</span>
              </div>
              <div class="np-sub">S01 E03 · Acerto de Contas</div>
            </div>
          </div>
          <div class="np-seek-row">
            <span class="np-time">18:42</span>
            <div class="nuvio-slider-wrap" style="flex:1;" role="slider" aria-label="Progresso da reprodução" aria-valuenow="36">
              <div class="nuvio-slider-track"><div class="nuvio-slider-fill" style="width:36%;background:var(--ctx-player);"></div></div>
              <div class="nuvio-slider-thumb" style="left:calc(36% - 10px);"></div>
            </div>
            <span class="np-time">52:10</span>
          </div>
        </div>

        <div class="player-transport">
          <button class="player-btn"><span class="player-btn-vis content-cell">${ico('replay5', 14)} −10s</span></button>
          <button class="player-btn hero"><span class="player-btn-vis">${ico('playPause', 15)} Play / Pause</span></button>
          <button class="player-btn"><span class="player-btn-vis content-cell">+10s ${ico('forward5', 14)}</span></button>
        </div>

        <div class="player-vol-row">
          <button class="player-mute-hit" aria-label="Silenciar player">
            <span class="player-mute-vis content-cell">${ico('volumeOn', 15)}</span>
          </button>
          <div class="nuvio-slider-wrap" style="flex:1;" role="slider" aria-label="Volume do player" aria-valuenow="78">
            <div class="nuvio-slider-track"><div class="nuvio-slider-fill" style="width:78%;"></div></div>
            <div class="nuvio-slider-thumb" style="left:calc(78% - 10px);"></div>
          </div>
          <span class="player-vol-val">78%</span>
        </div>

        <div class="player-5-row">
          <button class="mpv-chip-btn content-cell" onclick="setPlayerSheet('subtitles')">${ico('subtitles', 14)}<span>Legenda</span></button>
          <button class="mpv-chip-btn content-cell" onclick="setPlayerSheet('audio')">${ico('audioTrack', 14)}<span>Áudio</span></button>
          <button class="mpv-chip-btn content-cell" onclick="setPlayerSheet('sources')">${ico('sources', 14)}<span>Fontes</span></button>
          <button class="mpv-chip-btn content-cell" onclick="setPlayerSheet('speed-timer')">${ico('timer', 14)}<span>1x • Timer</span></button>
          <button class="mpv-chip-btn content-cell">${ico('aspect', 14)}<span>Aspecto</span></button>
        </div>
      </div>
    `;
  }

  if (scen === 'remote-player-musica') {
    return `
      <div class="dock-sheet glass-regular elevated morph-in" style="padding:5px 10px 7px;gap:3px;">
        <div class="player-top-row">
          <span class="sheet-kicker" style="color:var(--ctx-player);">MÚSICA</span>
          <div class="player-top-actions">
            <button class="skip-intro-btn" title="Letras sincronizadas" onclick="setPlayerSheet('lyrics')"><span class="skip-intro-vis accent content-cell">${ico('lyrics', 12)} Letra</span></button>
            <button class="skip-intro-btn" title="Modo Escuro de Cinema" onclick="goScenario('remote-cinema')"><span class="skip-intro-vis content-cell">${ico('moon', 12)} Cinema</span></button>
            <button class="skip-intro-btn" onclick="setPlayerSheet('speed-timer')"><span class="skip-intro-vis content-cell">${ico('timer', 13)} 1x • Timer</span></button>
          </div>
        </div>

        <div class="now-playing-card content-cell">
          <div class="np-meta-row">
            <div class="np-poster music" aria-hidden="true">${ico('music', 16)}</div>
            <div class="np-text-col">
              <div class="np-title-row">
                <span class="np-title">Instant Crush</span>
                <span class="np-ends-badge">YT Music</span>
              </div>
              <div class="np-sub">Daft Punk · Random Access</div>
            </div>
          </div>
          <div class="np-seek-row">
            <span class="np-time">02:14</span>
            <div class="nuvio-slider-wrap" style="flex:1;" role="slider" aria-label="Progresso da música" aria-valuenow="40">
              <div class="nuvio-slider-track"><div class="nuvio-slider-fill" style="width:40%;background:var(--ctx-player);"></div></div>
              <div class="nuvio-slider-thumb" style="left:calc(40% - 10px);"></div>
            </div>
            <span class="np-time">05:37</span>
          </div>
        </div>

        <div class="player-transport">
          <button class="player-btn"><span class="player-btn-vis content-cell">${ico('prevTrack', 14)} Anterior</span></button>
          <button class="player-btn hero"><span class="player-btn-vis">${ico('playPause', 15)} Play / Pause</span></button>
          <button class="player-btn"><span class="player-btn-vis content-cell">Próxima ${ico('nextTrack', 14)}</span></button>
        </div>

        <div class="player-vol-row">
          <button class="player-mute-hit" aria-label="Silenciar música">
            <span class="player-mute-vis content-cell">${ico('volumeOn', 15)}</span>
          </button>
          <div class="nuvio-slider-wrap" style="flex:1;" role="slider" aria-label="Volume da música" aria-valuenow="65">
            <div class="nuvio-slider-track"><div class="nuvio-slider-fill" style="width:65%;"></div></div>
            <div class="nuvio-slider-thumb" style="left:calc(65% - 10px);"></div>
          </div>
          <span class="player-vol-val">65%</span>
        </div>

        <div class="player-5-row">
          <button class="mpv-chip-btn content-cell active">${ico('shuffle', 14)}<span>Aleatório</span></button>
          <button class="mpv-chip-btn content-cell">${ico('repeat', 14)}<span>Repetir</span></button>
          <button class="mpv-chip-btn content-cell active">${ico('heart', 14)}<span>Curtir</span></button>
          <button class="mpv-chip-btn content-cell">${ico('radio', 14)}<span>Rádio</span></button>
          <button class="mpv-chip-btn content-cell" onclick="setPlayerSheet('queue')">${ico('queue', 14)}<span>Fila</span></button>
        </div>
      </div>
    `;
  }

  if (scen === 'remote-search') {
    return `
      <div class="dock-sheet glass-regular elevated morph-in">
        <div style="min-height:22px;display:flex;align-items:center;justify-content:space-between;">
          <span class="sheet-kicker" style="color:var(--ctx-search);">DIGITAÇÃO E VOZ NA BUSCA DO NUVIO</span>
        </div>
        <div class="search-input-row">
          <div class="structured-input-wrap">
            <div class="structured-input">
              <input type="text" value="Andor" aria-label="Buscar no Nuvio" readonly />
            </div>
          </div>
          <button class="action-btn-48" aria-label="Busca por voz no Nuvio" title="Busca por voz">
            <span class="vis-pill content-cell" style="height:40px;padding:0 10px;">${ico('mic', 15)} Voz</span>
          </button>
          <button class="action-btn-48">
            <span class="vis-pill primary" style="height:40px;padding:0 11px;">${ico('keyboard', 15)} Teclado</span>
          </button>
        </div>
        <div class="search-3-row">
          <button class="action-btn-48"><span class="vis-pill content-cell">${ico('backspace', 15)} Limpar</span></button>
          <button class="action-btn-48"><span class="vis-pill content-cell">${ico('search', 15)} Buscar</span></button>
          <button class="action-btn-48"><span class="vis-pill content-cell">${ico('close', 15)} Fechar</span></button>
        </div>
      </div>
    `;
  }

  if (scen === 'remote-gaveta') {
    const mods = [
      { l: 'Busca', i: 'search' },
      { l: 'Biblioteca', i: 'library' },
      { l: 'Descobrir', i: 'compass' },
      { l: 'YouTube', i: 'youtube' },
      { l: 'Música', i: 'music' },
      { l: 'Live TV', i: 'tv' },
      { l: 'Jogos', i: 'game' },
      { l: 'Agenda', i: 'calendar' }
    ];
    return `
      <div class="dock-sheet glass-regular elevated morph-in">
        <div class="dock-sheet-header" onclick="goScenario('remote-home')">
          <span class="sheet-kicker">CENTRAL DO NUVIO</span>
          <div class="sheet-grabber"></div>
          <span class="sheet-toggle-label">Recolher ${ico('chevDown', 15)}</span>
        </div>
        <div class="modules-grid-4">
          ${mods.map(m => `
            <button class="sheet-tile content-cell">${ico(m.i, 17)}<span>${m.l}</span></button>
          `).join('')}
        </div>
        <div class="drawer-bottom-row">
          <button class="escape-full-pill"><span class="escape-full-vis content-cell">${ico('close', 15)} Sair da tela atual</span></button>
          <div class="tv-colors-row">
            <button class="tv-pill"><span class="tv-pill-vis content-cell"><span class="tv-dot" style="background:var(--tv-red)"></span>Verm.</span></button>
            <button class="tv-pill"><span class="tv-pill-vis content-cell"><span class="tv-dot" style="background:var(--tv-green)"></span>Verde</span></button>
            <button class="tv-pill"><span class="tv-pill-vis content-cell"><span class="tv-dot" style="background:var(--tv-yellow)"></span>Amar.</span></button>
            <button class="tv-pill"><span class="tv-pill-vis content-cell"><span class="tv-dot" style="background:var(--tv-blue)"></span>Azul</span></button>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="dock-sheet glass-regular morph-in">
      <div class="dock-sheet-header" onclick="goScenario('remote-gaveta')">
        <span class="sheet-kicker">ACESSO RÁPIDO</span>
        <div class="sheet-grabber"></div>
        <span class="sheet-toggle-label">Todos ${ico('chevUp', 15)}</span>
      </div>
      <div class="quick-circles">
        <button class="quick-circle-item" onclick="goScenario('remote-search')">
          <span class="quick-circle-cap">${ico('search', 18)}</span>
          <span>Busca</span>
        </button>
        <button class="quick-circle-item">
          <span class="quick-circle-cap">${ico('library', 18)}</span>
          <span>Biblioteca</span>
        </button>
        <button class="quick-circle-item">
          <span class="quick-circle-cap">${ico('youtube', 18)}</span>
          <span>YouTube</span>
        </button>
        <button class="quick-circle-item">
          <span class="quick-circle-cap">${ico('tv', 18)}</span>
          <span>Live TV</span>
        </button>
      </div>
    </div>
  `;
}

// ==================== ABA APPS EVOLUÍDA (FASE 2: ASSISTIR / MÚSICA / MÓDULOS + FOLHAS LIQUID GLASS) ====================
function renderAppsFloatingSheet(sheetType) {
  if (sheetType === 'episodes') {
    const eps = [
      { num: 'E01 · Bom Dia, Inferno', meta: '56m • Assistido 100%', pct: 100, badge: 'Visto' },
      { num: 'E02 · Meio Período', meta: '49m • 22m restantes', pct: 55, badge: 'Continuar' },
      { num: 'E03 · Na Perpetuidade', meta: '52m • Não assistido', pct: 0, badge: '52m' },
      { num: 'E04 · O Você que Você É', meta: '47m • Não assistido', pct: 0, badge: '47m' }
    ];
    return `
      <div class="player-float-wrap morph-in">
        <div class="player-float-context content-card">
          <div style="display:flex;align-items:center;gap:8px;">
            <div class="np-poster" style="width:28px;height:36px;border-radius:6px;">${ico('tv', 14)}</div>
            <div>
              <div style="font-size:12px;font-weight:700;color:var(--text-1);">Severance</div>
              <div style="font-size:10px;color:var(--text-2);">Série • 2 temporadas • 4K HDR</div>
            </div>
          </div>
          <span class="s-badge accent">Na Biblioteca</span>
        </div>

        <div class="player-float-sheet glass-regular elevated">
          <div class="float-sheet-head">
            <div>
              <div class="sheet-kicker" style="color:var(--ctx-player);">TEMPORADAS E EPISÓDIOS</div>
              <div style="font-size:10.5px;color:var(--text-2);margin-top:1px;">Toque reproduz na TV • Segurar abre ações</div>
            </div>
            <button class="float-close-btn" aria-label="Fechar episódios" onclick="setAppsView('assistir', '', false)">
              <span class="float-close-vis content-cell">${ico('close', 15)}</span>
            </button>
          </div>

          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:5px;height:48px;align-items:center;flex-shrink:0;">
            <button class="sheet-filter-hit active"><span class="sheet-filter-vis content-cell">T1 (9)</span></button>
            <button class="sheet-filter-hit"><span class="sheet-filter-vis content-cell">T2 (10)</span></button>
            <button class="sheet-filter-hit"><span class="sheet-filter-vis content-cell">Extras</span></button>
            <button class="sheet-filter-hit" onclick="setAppsView('assistir', 'actions', false)"><span class="sheet-filter-vis content-cell">Ações •••</span></button>
          </div>

          <div class="sheet-list-col">
            ${eps.map(e => `
              <div class="queue-row content-cell ${e.pct === 55 ? 'playing' : ''}" style="min-height:58px;padding:3px 4px 3px 8px;">
                <button class="queue-main-btn" style="flex-direction:row;align-items:center;gap:8px;" onclick="goScenario('remote-player')">
                  <div style="width:48px;height:34px;border-radius:7px;background:linear-gradient(135deg,#1e293b,#0f172a);border:1px solid var(--content-border);position:relative;overflow:hidden;flex-shrink:0;display:flex;align-items:center;justify-content:center;color:#e2e8f0;">
                    ${ico('playPause', 12)}
                    <div class="cw-progress-track"><div class="cw-progress-fill" style="width:${e.pct}%;"></div></div>
                  </div>
                  <div style="min-width:0;display:flex;flex-direction:column;gap:2px;">
                    <span style="font-size:11px;font-weight:700;color:var(--text-1);white-space:nowrap;">${e.num}</span>
                    <span style="font-size:10px;color:var(--text-2);white-space:nowrap;">${e.meta}</span>
                  </div>
                </button>
                <button class="queue-act-btn" title="Menu de ações" aria-label="Menu de ações" onclick="setAppsView('assistir', 'actions', false)">
                  <span class="queue-act-vis">${ico('more', 14)}</span>
                </button>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  if (sheetType === 'actions') {
    const actions = [
      { title: 'Marcar como assistido', sub: 'Sincroniza progresso no Nuvio e Trakt', icon: 'check', tag: 'Visto' },
      { title: 'Remover da biblioteca', sub: 'Título salvo em Sua Biblioteca', icon: 'library', tag: 'Salvo' },
      { title: 'Playlists', sub: 'Adicionar ou organizar em listas personalizadas', icon: 'playlist', tag: '2 listas', next: 'playlists-ia' },
      { title: 'Resumo com IA', sub: 'Síntese rápida do contexto sem spoilers', icon: 'sparkle', tag: 'IA Nuvio', next: 'playlists-ia' },
      { title: 'Escolher fonte', sub: 'Abrir seletor de streams 4K / Dolby Vision', icon: 'sources', tag: 'Streams' }
    ];
    return `
      <div class="player-float-wrap morph-in">
        <div class="player-float-context content-card">
          <div style="display:flex;align-items:center;gap:8px;">
            <div class="np-poster" style="width:28px;height:36px;border-radius:6px;">${ico('library', 14)}</div>
            <div>
              <div style="font-size:12px;font-weight:700;color:var(--text-1);">Andor · S01 E03</div>
              <div style="font-size:10px;color:var(--text-2);">Acerto de Contas • 19m restantes</div>
            </div>
          </div>
          <span class="s-badge accent">Long-press</span>
        </div>

        <div class="player-float-sheet glass-regular elevated">
          <div class="float-sheet-head">
            <div>
              <div class="sheet-kicker" style="color:var(--ctx-player);">MENU DE AÇÕES DO TÍTULO</div>
              <div style="font-size:10.5px;color:var(--text-2);margin-top:1px;">Ações nativas do Nuvio • Células opacas</div>
            </div>
            <button class="float-close-btn" aria-label="Fechar ações" onclick="setAppsView('assistir', '', false)">
              <span class="float-close-vis content-cell">${ico('close', 15)}</span>
            </button>
          </div>

          <div class="sheet-list-col" style="gap:5px;">
            ${actions.map(a => `
              <button class="track-item-btn content-cell" style="min-height:52px;padding:6px 10px;" onclick="${a.next ? `setAppsView('assistir', '${a.next}', false)` : `setAppsView('assistir', '', false)`}">
                <div class="stream-top-line">
                  <span class="stream-name" style="display:inline-flex;align-items:center;gap:6px;">${ico(a.icon, 14)} ${a.title}</span>
                  <span class="stream-state-pill">${a.tag}</span>
                </div>
                <div style="font-size:10px;color:var(--text-2);">${a.sub}</div>
              </button>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  if (sheetType === 'playlists-ia') {
    const pls = [
      { name: 'Favoritos Sci-Fi & Thriller', count: '14 títulos', checked: true },
      { name: 'Assistir no Fim de Semana', count: '8 títulos', checked: true },
      { name: 'Referência 4K Dolby Vision', count: '19 títulos', checked: false }
    ];
    return `
      <div class="player-float-wrap morph-in">
        <div class="player-float-context content-card">
          <div style="display:flex;align-items:center;gap:8px;">
            <div class="np-poster" style="width:28px;height:36px;border-radius:6px;">${ico('sparkle', 14)}</div>
            <div>
              <div style="font-size:12px;font-weight:700;color:var(--text-1);">Andor · S01 E03</div>
              <div style="font-size:10px;color:var(--text-2);">Playlists &amp; Resumo com IA do Nuvio</div>
            </div>
          </div>
          <span class="s-badge accent">Sub-estados</span>
        </div>

        <div class="player-float-sheet glass-regular elevated">
          <div class="float-sheet-head">
            <div>
              <div class="sheet-kicker" style="color:var(--ctx-player);">PLAYLISTS E RESUMO COM IA</div>
              <div style="font-size:10.5px;color:var(--text-2);margin-top:1px;">Sub-estados do Menu de Ações</div>
            </div>
            <button class="float-close-btn" aria-label="Voltar às ações" onclick="setAppsView('assistir', 'actions', false)">
              <span class="float-close-vis content-cell">${ico('close', 15)}</span>
            </button>
          </div>

          <div class="section-title">SELECIONAR PLAYLISTS</div>
          <div style="display:flex;flex-direction:column;gap:5px;">
            ${pls.map(p => `
              <button class="track-item-btn content-cell ${p.checked ? 'selected' : ''}" style="min-height:48px;padding:6px 10px;">
                <div class="stream-top-line">
                  <span class="stream-name">${p.name}</span>
                  <span class="stream-state-pill ${p.checked ? 'active' : ''}">${p.checked ? 'Incluído' : p.count}</span>
                </div>
              </button>
            `).join('')}
          </div>

          <div class="section-title" style="margin-top:2px;">RESUMO COM IA (SEM SPOILERS)</div>
          <div class="content-cell" style="padding:8px 10px;display:flex;flex-direction:column;gap:4px;">
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <span style="font-size:10.5px;font-weight:700;color:var(--ctx-player);">Síntese Contextual • S01 E03</span>
              <span class="s-badge">Sem spoilers</span>
            </div>
            <p style="font-size:10.5px;line-height:1.38;color:var(--text-2);">
              Enquanto a segurança corporativa fecha o cerco em Ferrix, Cassian encontra Luthen Rael em uma fábrica abandonada e precisa decidir entre fugir ou entrar na rebelião.
            </p>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1.15fr;gap:6px;">
            <button class="action-btn-48" onclick="setAppsView('assistir', 'actions', false)"><span class="vis-pill content-cell">Voltar às ações</span></button>
            <button class="action-btn-48" onclick="goScenario('remote-player')"><span class="vis-pill primary">Reproduzir na TV</span></button>
          </div>
        </div>
      </div>
    `;
  }

  // 'album-tracks': Folha Flutuante Faixas do Álbum
  const tracks = [
    { num: '01. Give Life Back to Music', artist: 'Daft Punk', dur: '04:35', active: false },
    { num: '02. The Game of Love', artist: 'Daft Punk', dur: '05:22', active: false },
    { num: '03. Giorgio by Moroder', artist: 'Daft Punk', dur: '09:04', active: false },
    { num: '04. Instant Crush', artist: 'Daft Punk · Julian Casablancas', dur: '05:37', active: true }
  ];
  return `
    <div class="player-float-wrap morph-in">
      <div class="player-float-context content-card">
        <div style="display:flex;align-items:center;gap:8px;">
          <div class="np-poster music" style="width:32px;height:32px;border-radius:8px;">${ico('music', 15)}</div>
          <div>
            <div style="font-size:11.5px;font-weight:700;color:var(--text-1);">Random Access Memories</div>
            <div style="font-size:10px;color:var(--text-2);">Daft Punk • 2013 • 13 faixas</div>
          </div>
        </div>
        <span class="s-badge accent">♥ Salvo</span>
      </div>

      <div class="player-float-sheet glass-regular elevated">
        <div class="float-sheet-head">
          <div>
            <div class="sheet-kicker" style="color:var(--ctx-player);">FAIXAS DO ÁLBUM</div>
            <div style="font-size:10.5px;color:var(--text-2);margin-top:1px;">Toque para reproduzir no Nuvio</div>
          </div>
          <button class="float-close-btn" aria-label="Fechar álbum" onclick="setAppsView('musica', '', false)">
            <span class="float-close-vis content-cell">${ico('close', 15)}</span>
          </button>
        </div>

        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;height:48px;align-items:center;flex-shrink:0;">
          <button class="action-btn-48" onclick="goScenario('remote-player-musica')"><span class="vis-pill primary" style="height:36px;">${ico('playPause', 13)} Tocar</span></button>
          <button class="action-btn-48" onclick="goScenario('remote-player-musica')"><span class="vis-pill content-cell" style="height:36px;">${ico('shuffle', 13)} Aleatório</span></button>
          <button class="action-btn-48"><span class="vis-pill content-cell" style="height:36px;">${ico('queue', 13)} Na fila</span></button>
        </div>

        <div class="sheet-list-col">
          ${tracks.map(t => `
            <button class="track-item-btn content-cell ${t.active ? 'selected' : ''}" style="min-height:52px;" onclick="goScenario('remote-player-musica')">
              <div class="stream-top-line">
                <span class="stream-name">${t.num}</span>
                <span class="stream-state-pill ${t.active ? 'active' : ''}">${t.dur}</span>
              </div>
              <div style="font-size:10px;color:var(--text-2);">${t.artist}</div>
            </button>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

function renderAppsBody(opts = {}) {
  const sub = opts.appsSub || state.appsSub || 'assistir';
  const activeSheet = opts.appsSheet !== undefined ? opts.appsSheet : state.appsSheet;
  const searchOn = opts.appsSearchActive !== undefined ? opts.appsSearchActive : state.appsSearchActive;

  if (activeSheet) {
    return `
      <div class="tab-body">
        ${renderAppsFloatingSheet(activeSheet)}
      </div>
    `;
  }

  if (sub === 'assistir') {
    const filters = ['Todos', 'Filmes', 'Séries', 'TV', 'Não assistidos'];
    const activeFilter = opts.appsFilter || state.appsFilter || 'Todos';

    if (searchOn) {
      const results = [
        { title: 'Duna: Parte Dois', sub: 'Filme • 2024 • 4K Dolby Vision', badge: 'Na Biblioteca', series: false },
        { title: 'Duna: A Profecia', sub: 'Série • 2024 • 1 temporada (6 ep.)', badge: 'Cinemeta', series: true },
        { title: 'Duna (Parte Um)', sub: 'Filme • 2021 • 4K HDR10+ Atmos', badge: 'Addon TMDB', series: false }
      ];
      return `
        <div class="tab-body scrollable morph-in" style="gap:6px;padding-bottom:6px;">
          <div style="display:flex;gap:5px;align-items:center;height:48px;flex-shrink:0;">
            <div class="structured-input-wrap" style="flex:1;">
              <div class="structured-input" style="height:38px;">
                <input type="text" value="Duna" aria-label="Buscar na biblioteca e addons" readonly />
              </div>
            </div>
            <button class="action-btn-48" aria-label="Busca por voz"><span class="vis-pill content-cell" style="height:38px;width:48px;padding:0;">${ico('mic', 15)}</span></button>
            <button class="action-btn-48" aria-label="Limpar busca" onclick="setAppsView('assistir', '', false)"><span class="vis-pill content-cell" style="height:38px;padding:0 10px;">Limpar</span></button>
          </div>

          <div class="apps-filter-5">
            ${filters.map(f => `
              <button class="sheet-filter-hit ${activeFilter === f ? 'active' : ''}">
                <span class="sheet-filter-vis content-cell" style="height:30px;padding:0 4px;font-size:9.5px;">${f}</span>
              </button>
            `).join('')}
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span class="section-title" style="margin:0;">RESULTADOS NA BIBLIOTECA E ADDONS</span>
            <span class="s-badge accent">3 encontrados</span>
          </div>

          <div style="display:flex;flex-direction:column;gap:6px;">
            ${results.map(r => `
              <div class="queue-row content-card" style="min-height:62px;padding:4px 4px 4px 10px;">
                <button class="queue-main-btn" style="flex-direction:row;align-items:center;gap:9px;" onclick="${r.series ? `setAppsView('assistir', 'episodes', false)` : `goScenario('remote-player')`}">
                  <div class="np-poster" style="width:32px;height:44px;border-radius:7px;">${ico(r.series ? 'tv' : 'library', 15)}</div>
                  <div style="min-width:0;display:flex;flex-direction:column;gap:2px;">
                    <span style="font-size:11.5px;font-weight:700;color:var(--text-1);white-space:nowrap;">${r.title}</span>
                    <span style="font-size:10px;color:var(--text-2);white-space:nowrap;">${r.sub}</span>
                    <span class="s-badge" style="align-self:flex-start;">${r.badge}</span>
                  </div>
                </button>
                <button class="queue-act-btn" title="Menu de ações" aria-label="Menu de ações" onclick="setAppsView('assistir', 'actions', false)">
                  <span class="queue-act-vis">${ico('more', 14)}</span>
                </button>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    const posters = [
      { title: 'Severance', sub: 'Série · 2 temp.', badge: 'S01 ✓', cls: '', series: true },
      { title: 'Duna: Parte 2', sub: 'Filme · 4K DV', badge: '✓ Visto', cls: 'p2', series: false },
      { title: 'Silo', sub: 'Série · 2 temp.', badge: 'Novo ep.', cls: 'p3', series: true },
      { title: 'Oppenheimer', sub: 'Filme · 4K HDR', badge: '✓ Visto', cls: 'p4', series: false }
    ];

    return `
      <div class="tab-body scrollable morph-in" style="gap:5px;padding-bottom:6px;">
        <!-- Busca na biblioteca e addons + Voz + Atualizar -->
        <div style="display:flex;gap:5px;align-items:center;height:48px;flex-shrink:0;">
          <div class="structured-input-wrap" style="flex:1;" onclick="setAppsView('assistir', '', true)">
            <div class="structured-input" style="height:38px;cursor:pointer;">
              <input type="text" value="" placeholder="Buscar biblioteca e addons…" aria-label="Buscar na biblioteca e addons" readonly />
            </div>
          </div>
          <button class="action-btn-48" aria-label="Busca por voz" title="Busca por voz">
            <span class="vis-pill content-cell" style="height:38px;width:48px;padding:0;">${ico('mic', 15)}</span>
          </button>
          <button class="action-btn-48" aria-label="Atualizar biblioteca" title="Atualizar">
            <span class="vis-pill content-cell" style="height:38px;width:48px;padding:0;">${ico('refresh', 15)}</span>
          </button>
        </div>

        <!-- 5 Chips de Filtro (Todos, Filmes, Séries, TV, Não assistidos) -->
        <div class="apps-filter-5">
          ${filters.map(f => `
            <button class="sheet-filter-hit ${activeFilter === f ? 'active' : ''}">
              <span class="sheet-filter-vis content-cell" style="height:30px;padding:0 4px;font-size:9.5px;">${f}</span>
            </button>
          `).join('')}
        </div>

        <!-- Seção Continuar Assistindo (Cards 16:9 Opacos SEM vidro) -->
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span class="section-title" style="margin:0;">CONTINUAR ASSISTINDO</span>
          <span style="font-size:9.5px;color:var(--text-3);font-weight:600;">Toque retoma na TV</span>
        </div>
        <div class="cw-grid-2">
          <button class="cw-card-btn content-card" onclick="goScenario('remote-player')">
            <div class="cw-thumb">
              ${ico('playPause', 18)}
              <div class="cw-progress-track"><div class="cw-progress-fill" style="width:64%;"></div></div>
            </div>
            <div style="font-size:11.5px;font-weight:700;color:var(--text-1);white-space:nowrap;">Andor</div>
            <div style="font-size:9.5px;color:var(--text-2);white-space:nowrap;">S01 E03 · 19m restantes</div>
          </button>
          <button class="cw-card-btn content-card" onclick="goScenario('remote-player')">
            <div class="cw-thumb alt">
              ${ico('playPause', 18)}
              <div class="cw-progress-track"><div class="cw-progress-fill" style="width:82%;"></div></div>
            </div>
            <div style="font-size:11.5px;font-weight:700;color:var(--text-1);white-space:nowrap;">O Urso</div>
            <div style="font-size:9.5px;color:var(--text-2);white-space:nowrap;">S03 E02 · 11m restantes</div>
          </button>
        </div>

        <!-- Seção Sua Biblioteca (Grade 2 Colunas Opaca SEM vidro) -->
        <div style="display:flex;align-items:center;justify-content:space-between;margin-top:1px;">
          <span class="section-title" style="margin:0;">SUA BIBLIOTECA</span>
          <span class="s-badge">24 títulos</span>
        </div>
        <div class="lib-grid-2">
          ${posters.map(p => `
            <div class="lib-poster-card content-card">
              <div class="lib-poster-art ${p.cls}">
                ${ico(p.series ? 'tv' : 'library', 20)}
                <span class="lib-badge-corner">${p.badge}</span>
              </div>
              <div class="lib-card-foot">
                <button class="lib-main-hit" onclick="${p.series ? `setAppsView('assistir', 'episodes', false)` : `goScenario('remote-player')`}">
                  <span style="font-size:11px;font-weight:700;color:var(--text-1);white-space:nowrap;">${p.title}</span>
                  <span style="font-size:9.5px;color:var(--text-2);white-space:nowrap;">${p.sub}</span>
                </button>
                <button class="lib-more-hit" title="Menu de ações" aria-label="Menu de ações de ${p.title}" onclick="setAppsView('assistir', 'actions', false)">
                  <span class="lib-more-vis">${ico('more', 13)}</span>
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  if (sub === 'musica') {
    const albums = [
      { title: 'Random Access', artist: 'Daft Punk · 13 faixas', cls: '', fav: true },
      { title: 'After Hours', artist: 'The Weeknd · 14 faixas', cls: 'a2', fav: true },
      { title: 'Discovery', artist: 'Daft Punk · 14 faixas', cls: 'a3', fav: true },
      { title: 'Starboy', artist: 'The Weeknd · 18 faixas', cls: 'a4', fav: false }
    ];
    const artists = [
      { name: 'Daft Punk', sub: 'Eletrônica • 4 álbuns salvos', init: 'DP' },
      { name: 'The Weeknd', sub: 'Synthwave / R&B • 5 álbuns', init: 'TW' }
    ];
    return `
      <div class="tab-body scrollable morph-in" style="gap:6px;padding-bottom:6px;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span class="section-title" style="margin:0;">ÁLBUNS SALVOS (CAPAS OPACAS)</span>
          <span class="s-badge accent">YT Music</span>
        </div>
        <div class="lib-grid-2">
          ${albums.map(a => `
            <button class="album-card-btn content-card" onclick="setAppsView('musica', 'album-tracks', false)">
              <div class="album-art-sq ${a.cls}">
                ${ico('music', 20)}
                ${a.fav ? `<span class="lib-badge-corner" style="color:#f43f5e;border-color:rgba(244,63,94,0.35);">♥ Favorito</span>` : ''}
              </div>
              <div style="font-size:11.5px;font-weight:700;color:var(--text-1);white-space:nowrap;">${a.title}</div>
              <div style="font-size:9.5px;color:var(--text-2);white-space:nowrap;">${a.artist}</div>
            </button>
          `).join('')}
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;margin-top:2px;">
          <span class="section-title" style="margin:0;">ARTISTAS • MIX E RÁDIO</span>
          <span style="font-size:9.5px;color:var(--text-3);font-weight:600;">Ações rápidas</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          ${artists.map(ar => `
            <div class="artist-row-card content-card">
              <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
                <div class="artist-avatar">${ar.init}</div>
                <div style="min-width:0;">
                  <div style="font-size:11.5px;font-weight:700;color:var(--text-1);white-space:nowrap;">${ar.name}</div>
                  <div style="font-size:9.5px;color:var(--text-2);white-space:nowrap;">${ar.sub}</div>
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
                <button class="action-btn-48" onclick="goScenario('remote-player-musica')" title="Mix do artista">
                  <span class="vis-pill content-cell" style="height:34px;padding:0 9px;font-size:10px;">${ico('shuffle', 12)} Mix</span>
                </button>
                <button class="action-btn-48" onclick="goScenario('remote-player-musica')" title="Rádio do artista">
                  <span class="vis-pill content-cell" style="height:34px;padding:0 9px;font-size:10px;">${ico('radio', 12)} Rádio</span>
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // Sub-aba 'modulos' (Preserva os módulos do Nuvio v1.16.1 + Janela do Nuvio no PC)
  const modules = [
    ['Início', 'home'], ['Busca', 'search'],
    ['Biblioteca', 'library'], ['Descobrir', 'compass'],
    ['YouTube', 'youtube'], ['Música', 'music'],
    ['Live TV', 'tv'], ['Modo Jogo', 'game'],
    ['Calendário', 'calendar'], ['Tela Cheia', 'fullscreen']
  ];
  return `
    <div class="tab-body scrollable morph-in" style="gap:6px;padding-bottom:8px;">
      <div class="section-title">REPRODUÇÃO NO NUVIO</div>
      <div class="apps-grid">
        <button class="app-card" onclick="goScenario('remote-player')">
          <span class="app-card-vis content-cell">
            <span class="app-card-left">
              <span class="app-icon-badge">${ico('playPause', 14)}</span>
              <span class="app-card-label">Painel Player</span>
            </span>
            ${ico('chevRight', 14)}
          </span>
        </button>
        <button class="app-card">
          <span class="app-card-vis content-cell">
            <span class="app-card-left">
              <span class="app-icon-badge">${ico('playPause', 14)}</span>
              <span class="app-card-label">Play / Pause</span>
            </span>
            ${ico('chevRight', 14)}
          </span>
        </button>
      </div>

      <div class="section-title">MÓDULOS DO NUVIO</div>
      <div class="apps-grid">
        ${modules.map(([l, i]) => `
          <button class="app-card">
            <span class="app-card-vis content-cell">
              <span class="app-card-left">
                <span class="app-icon-badge">${ico(i, 14)}</span>
                <span class="app-card-label">${l}</span>
              </span>
              ${ico('chevRight', 14)}
            </span>
          </button>
        `).join('')}
      </div>

      <div class="section-title">JANELA DO NUVIO NO COMPUTADOR</div>
      <div class="apps-grid">
        <button class="app-card">
          <span class="app-card-vis content-cell">
            <span class="app-card-left">
              <span class="app-icon-badge">${ico('focus', 14)}</span>
              <span class="app-card-label">Trazer à Frente</span>
            </span>
            ${ico('chevRight', 14)}
          </span>
        </button>
        <button class="app-card">
          <span class="app-card-vis content-cell">
            <span class="app-card-left">
              <span class="app-icon-badge">${ico('restart', 14)}</span>
              <span class="app-card-label">Reiniciar Nuvio</span>
            </span>
            ${ico('chevRight', 14)}
          </span>
        </button>
      </div>
      <p class="helper-note">Traz a janela do Nuvio para o primeiro plano no computador ou reinicia o aplicativo. Ações gerais do PC ficam em Trackpad e Tela.</p>
    </div>
  `;
}

function renderTrackpadBody(opts = {}) {
  const kbOpen = opts.kbOpen ?? state.trackpadKbOpen;
  return `
    <div class="tab-body morph-in" style="position:relative;">
      <div class="trackpad-col">
        <div class="pc-actions-strip">
          <button class="pc-chip-hit ${kbOpen ? 'primary' : ''}" onclick="toggleTrackpadKb()">
            <span class="pc-chip-vis content-cell">${ico('keyboard', 14)}<span>Teclado</span></span>
          </button>
          <button class="pc-chip-hit">
            <span class="pc-chip-vis content-cell">${ico('drag', 14)}<span>Arrastar</span></span>
          </button>
          <button class="pc-chip-hit">
            <span class="pc-chip-vis content-cell">${ico('mute', 14)}<span>Mudo PC</span></span>
          </button>
          <button class="pc-chip-hit">
            <span class="pc-chip-vis content-cell">${ico('monitorOff', 14)}<span>Apagar tela</span></span>
          </button>
        </div>

        <div class="trackpad-row">
          <div class="trackpad-pad">
            <div class="trackpad-ring-hint">${ico('touch', 22)}</div>
            <div style="font-size:12px;font-weight:700;color:var(--text-1);">Área tátil do PC</div>
            <div style="font-size:10.5px;color:var(--text-3);line-height:1.45;">
              1 toque: clique esquerdo • 2 dedos: rolar<br>
              2 toques + segurar: arrastar • toque 2 dedos: direito
            </div>
          </div>

          <div class="scroll-rail" aria-label="Trilha de rolagem">
            ${ico('chevUp', 16)}
            <span style="font-size:9px;font-weight:700;letter-spacing:0.06em;">ROLAR</span>
            ${ico('chevDown', 16)}
          </div>
        </div>

        <div class="clicks-3-row">
          <button class="action-btn-48"><span class="vis-pill content-cell">Esquerdo</span></button>
          <button class="action-btn-48"><span class="vis-pill content-cell">Meio</span></button>
          <button class="action-btn-48"><span class="vis-pill content-cell">Direito</span></button>
        </div>

        <div class="content-card sens-card">
          <div style="display:flex;align-items:center;justify-content:space-between;height:18px;">
            <span class="section-title" style="margin:0;">VELOCIDADE DO CURSOR</span>
            <span style="font-size:11px;font-weight:700;color:var(--text-1);font-variant-numeric:tabular-nums;">1,8x</span>
          </div>
          <div class="nuvio-slider-wrap" role="slider" aria-label="Velocidade do cursor" aria-valuenow="1.8">
            <div class="nuvio-slider-track"><div class="nuvio-slider-fill"></div></div>
            <div class="nuvio-slider-thumb"></div>
          </div>
          <div class="sens-presets">
            <div class="sens-seg-track"></div>
            <button class="sens-seg-hit"><span class="sens-seg-vis">1,0x</span></button>
            <button class="sens-seg-hit primary"><span class="sens-seg-vis">1,8x</span></button>
            <button class="sens-seg-hit"><span class="sens-seg-vis">2,5x</span></button>
            <button class="sens-seg-hit"><span class="sens-seg-vis">3,5x</span></button>
          </div>
        </div>
      </div>

      ${kbOpen ? `
        <div style="position:absolute;left:12px;right:12px;bottom:8px;z-index:20;display:flex;flex-direction:column;gap:6px;" class="morph-in">
          <div class="glass-regular elevated" style="border-radius:999px;padding:0 8px;display:flex;gap:6px;overflow-x:auto;">
            ${['ESC', 'TAB', 'ALT+TAB', 'WIN', 'CTRL+C', 'CTRL+V'].map(k => `
              <button class="action-btn-48"><span class="vis-pill compact content-cell">${k}</span></button>
            `).join('')}
          </div>
          <div class="glass-regular elevated" style="border-radius:999px;padding:0 8px;display:flex;align-items:center;gap:8px;">
            <span style="padding-left:6px;display:flex;color:var(--text-1);">${ico('keyboard', 17)}</span>
            <span style="flex:1;font-size:12px;color:var(--text-3);">Digitar no computador…</span>
            <button class="action-btn-48" onclick="toggleTrackpadKb()"><span class="vis-pill compact content-cell" style="width:36px;padding:0;">${ico('close', 15)}</span></button>
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

function renderWinDesktopScene(bgTone) {
  const cls = bgTone === 'light' ? 'bg-light' : 'bg-dark';
  const isDark = bgTone !== 'light';
  const tileBg = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.06)';
  return `
    <div class="win-desktop-mock ${cls}">
      <div class="win-desktop-stage" style="display:flex;flex:1;min-height:0;align-items:flex-start;padding:10px 14px 0;gap:14px;position:relative;">
        <div class="win-desktop-icons" style="display:flex;flex-direction:column;gap:8px;padding-top:4px;opacity:0.78;">
          <div style="width:26px;height:26px;border-radius:7px;background:${tileBg};"></div>
          <div style="width:26px;height:26px;border-radius:7px;background:${tileBg};"></div>
          <div style="width:26px;height:26px;border-radius:7px;background:${tileBg};"></div>
        </div>
        <div class="win-window-demo">
          <div style="display:flex;align-items:center;justify-content:space-between;font-size:11px;font-weight:700;">
            <span>Área de Trabalho do Computador</span>
            <span style="opacity:0.65;">1080p • 60 fps</span>
          </div>
          <div style="display:grid;grid-template-columns:1.2fr 1fr;gap:8px;margin:4px 0;">
            <div class="win-demo-cards" style="height:44px;border-radius:8px;background:${tileBg};padding:6px 8px;font-size:9.5px;opacity:0.85;">
              Player &amp; Navegador ativos no monitor ${state.monitorIdx === 1 ? 'PC 1' : 'TV 2'}
            </div>
            <div class="win-demo-cards" style="height:44px;border-radius:8px;background:rgba(59,130,246,0.16);padding:6px 8px;font-size:9.5px;opacity:0.9;">
              Streaming em baixa latência
            </div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;justify-content:space-between;">
            <div style="display:flex;gap:6px;">
              <span style="padding:3px 9px;border-radius:7px;background:rgba(59,130,246,0.18);font-size:9.5px;font-weight:600;">Janela ativa</span>
              <span style="padding:3px 9px;border-radius:7px;background:rgba(127,134,148,0.18);font-size:9.5px;font-weight:600;">Monitor ${state.monitorIdx === 1 ? 'PC 1' : 'TV 2'}</span>
            </div>
            <span style="font-size:9.5px;opacity:0.68;">Fundo transparente atrás das barras</span>
          </div>
        </div>
      </div>
      <div class="win-taskbar">
        <div class="win-taskbar-icons">
          <div class="win-tb-sq" style="opacity:0.55;"></div>
          <span>Iniciar</span>
          <div class="win-tb-sq"></div>
          <div class="win-tb-sq"></div>
          <div class="win-tb-sq"></div>
          <div class="win-tb-sq"></div>
        </div>
        <span>14:35 • 15/11</span>
      </div>
    </div>
  `;
}

function renderTelaJanelaBody(opts = {}) {
  const bg = opts.telaBg || state.telaBg;
  return `
    <div class="tab-body scrollable morph-in" style="gap:10px;padding-bottom:10px;">
      <div class="stream-preview-card ${bg === 'light' ? 'tela-backdrop-light' : ''}">
        ${renderWinDesktopScene(bg)}
        <button class="tela-corner-btn" style="top:4px;left:6px;" onclick="goScenario('tela-paisagem')">
          <span class="tela-corner-vis glass-clear fs-resting tela-clear-adaptive">${ico('fullscreen', 14)} Tela Cheia</span>
        </button>
        <button class="tela-corner-btn" style="top:4px;right:6px;" onclick="goScenario('tela-paisagem')">
          <span class="tela-corner-vis glass-clear fs-resting tela-clear-adaptive">${ico('rotate', 14)} Paisagem</span>
        </button>
      </div>

      <div class="content-card" style="padding:12px;display:flex;flex-direction:column;gap:8px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="display:flex;align-items:center;gap:7px;">
            <span class="status-dot"></span>
            <span style="font-size:11.5px;font-weight:600;color:var(--text-1);">Ao vivo • Monitor PC 1 • Casa</span>
          </div>
          <button class="action-btn-48"><span class="vis-pill compact content-cell">${ico('refresh', 14)} Reconectar</span></button>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button class="action-btn-48" onclick="goScenario('tela-paisagem')"><span class="vis-pill primary">${ico('fullscreen', 15)} Abrir Tela Cheia</span></button>
          <button class="action-btn-48" onclick="goScenario('tv-cast-sheet')"><span class="vis-pill content-cell">${ico('cast', 15)} Transmitir TV</span></button>
        </div>

        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
          <button class="action-btn-48"><span class="vis-pill content-cell">${ico('volumeOn', 14)} Som PC</span></button>
          <button class="action-btn-48" onclick="goScenario('v060-private-listening')"><span class="vis-pill content-cell">${ico('headphones', 14)} Escuta</span></button>
          <button class="action-btn-48" onclick="goScenario('v070-audio-mixer')"><span class="vis-pill content-cell">${ico('sliders', 14)} Mixer</span></button>
        </div>

        <div class="section-title" style="margin-top:2px;">ATALHOS DO COMPUTADOR</div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
          <button class="action-btn-48"><span class="vis-pill content-cell">${ico('paste', 14)} Colar</span></button>
          <button class="action-btn-48"><span class="vis-pill content-cell">${ico('copy', 14)} Copiar</span></button>
          <button class="action-btn-48"><span class="vis-pill content-cell">${ico('altTab', 14)} Alt+Tab</span></button>
          <button class="action-btn-48"><span class="vis-pill content-cell">${ico('focus', 14)} Foco PC</span></button>
          <button class="action-btn-48"><span class="vis-pill content-cell">${ico('curtain', 14)} Cortina</span></button>
          <button class="action-btn-48"><span class="vis-pill content-cell">${ico('mute', 14)} Mudo PC</span></button>
        </div>
      </div>
    </div>
  `;
}

function renderTelaPaisagemFullscreen(opts = {}) {
  const bg = opts.telaBg ?? (opts.isOverview ? state.telaBg : 'dark');
  const isCollapsed = opts.fsCollapsed ?? state.fsCollapsed;
  const showMore = !isCollapsed && (opts.morePcOpen ?? state.morePcOpen);
  const showRadial = opts.radialOpen ?? state.radialOpen;

  return `
    <div class="fs-container ${bg === 'light' ? 'tela-backdrop-light' : ''} morph-in">
      ${renderWinDesktopScene(bg)}

      <button class="fs-exit-btn" title="Sair da tela cheia" onclick="goScenario('tela-janela')">
        <span class="fs-circle-vis glass-clear fs-resting tela-clear-adaptive">${ico('fullscreenExit', 15)}</span>
      </button>

      <button class="fs-radial-orb" title="Menu rápido radial" onclick="toggleRadialPreview()">
        <span class="fs-orb-vis glass-clear fs-resting tela-clear-adaptive">${ico('radialMenu', 16)}</span>
      </button>

      ${showRadial ? `
        <div class="radial-ring-overlay" onclick="toggleRadialPreview()">
          <div class="radial-wheel morph-in" onclick="event.stopPropagation()">
            <div style="position:absolute;inset:22px;border-radius:50%;border:1px solid rgba(255,255,255,0.20);pointer-events:none;"></div>
            ${[
              ['PC 1', 'tv', -90], ['Toque', 'touch', -45], ['Teclado', 'keyboard', 0], ['Dir.', 'trackpad', 45],
              ['Qualid.', 'sliders', 90], ['Abas', 'fullscreenExit', 135], ['Som', 'volumeOn', 180], ['Girar', 'rotate', -135]
            ].map(([lbl, ic, deg]) => {
              const rad = deg * Math.PI / 180;
              const r = 92;
              const x = Math.cos(rad) * r;
              const y = Math.sin(rad) * r;
              return `
                <button class="radial-slice-btn"
                        style="transform:translate(${x.toFixed(1)}px, ${y.toFixed(1)}px);"
                        title="${lbl}">
                  <span class="radial-slice-vis glass-clear tela-clear-adaptive">${ico(ic, 16)}</span>
                </button>
              `;
            }).join('')}
            <button class="fs-radial-orb active"
                    style="position:static;transform:none;"
                    onclick="toggleRadialPreview()">
              <span class="fs-orb-vis glass-clear tela-clear-adaptive" style="border-color:rgba(255,255,255,0.75);">${ico('close', 16)}</span>
            </button>
          </div>
        </div>
      ` : ''}

      ${isCollapsed ? `
        <button class="fs-restore-btn" title="Mostrar barra" onclick="toggleFsCollapsed()">
          <span class="fs-restore-vis glass-clear fs-resting tela-clear-adaptive">${ico('chevUp', 13)} Barra</span>
        </button>
      ` : `
        <div class="fs-bottom-dock-holder">
          ${showMore ? `
            <div class="fs-popover-panel glass-clear tela-clear-adaptive morph-in">
              <div style="display:flex;align-items:center;justify-content:space-between;padding:0 4px;">
                <span style="font-size:10px;font-weight:700;letter-spacing:0.05em;color:#ffffff;">AÇÕES DO COMPUTADOR</span>
                <span style="font-size:10px;color:rgba(255,255,255,0.80);">Modo PC • 1080p • 60 fps</span>
              </div>
              <div class="fs-popover-grid">
                <button class="fs-pill"><span class="fs-pill-vis">${ico('paste', 13)} Colar no PC</span></button>
                <button class="fs-pill"><span class="fs-pill-vis">${ico('copy', 13)} Copiar do PC</span></button>
                <button class="fs-pill"><span class="fs-pill-vis">${ico('camera', 13)} Print</span></button>
                <button class="fs-pill"><span class="fs-pill-vis">${ico('curtain', 13)} Cortina</span></button>
                <button class="fs-pill"><span class="fs-pill-vis">${ico('drag', 13)} Arrastar</span></button>
                <button class="fs-pill"><span class="fs-pill-vis">${ico('volumeOn', 13)} Som PC</span></button>
                <button class="fs-pill"><span class="fs-pill-vis">${ico('altTab', 13)} Alt+Tab</span></button>
                <button class="fs-pill"><span class="fs-pill-vis">${ico('focus', 13)} Foco PC</span></button>
                <button class="fs-pill"><span class="fs-pill-vis">${ico('mute', 13)} Mudo PC</span></button>
                <button class="fs-pill"><span class="fs-pill-vis">${ico('fullscreen', 13)} Tela (F11)</span></button>
                <button class="fs-pill"><span class="fs-pill-vis">${ico('close', 13)} ESC</span></button>
                <button class="fs-pill"><span class="fs-pill-vis">${ico('powerDisplay', 13)} Apagar tela</span></button>
              </div>
            </div>
          ` : ''}

          <div class="fs-compact-bar">
            <div class="fs-bar-glass-bg glass-clear tela-clear-adaptive"></div>
            <button class="fs-pill" title="Recolher barra" onclick="toggleFsCollapsed()"><span class="fs-pill-vis" style="padding:0;width:36px;min-width:36px;">${ico('chevDown', 15)}</span></button>
            <button class="fs-pill"><span class="fs-pill-vis"><span class="status-dot"></span> 1080p • PC 1</span></button>
            <button class="fs-pill" title="Transmitir para TV" onclick="goScenario('tv-cast-sheet')"><span class="fs-pill-vis">${ico('cast', 14)} Cast</span></button>
            <button class="fs-pill"><span class="fs-pill-vis">${ico('touch', 14)} Toque</span></button>
            <button class="fs-pill"><span class="fs-pill-vis">${ico('keyboard', 14)} Teclado</span></button>
            <button class="fs-pill" onclick="goScenario('tela-janela')"><span class="fs-pill-vis">${ico('rotate', 14)} Retrato</span></button>
            <button class="fs-pill ${showMore ? 'active' : ''}" onclick="toggleMorePcPopover()"><span class="fs-pill-vis">${ico('more', 14)} Mais PC</span></button>
          </div>
        </div>
      `}
    </div>
  `;
}

function renderAjustesBody(opts = {}) {
  const showModal = opts.pinModalOpen ?? state.pinModalOpen;
  const bridgePaired = opts.nuvioBridgePaired ?? state.nuvioBridgePaired;
  const isOffline = opts.wolOffline ?? state.wolOffline;
  return `
    <div class="tab-body scrollable morph-in" style="gap:6px;padding-bottom:6px;position:relative;">
      <!-- Card 1: Conexão com o computador + Wake-on-LAN (Acordar PC) — Sem vidro -->
      <section class="content-card settings-card" style="padding:10px 12px;gap:5px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div>
            <div class="section-title" style="margin:0;">CONEXÃO COM O COMPUTADOR</div>
            <div style="font-size:11.5px;font-weight:700;color:${isOffline ? 'var(--status-warn)' : 'var(--text-1)'};margin-top:2px;">
              ${isOffline ? 'Computador desligado ou em suspensão' : 'Computador Principal • Wi-Fi de casa'}
            </div>
          </div>
          <span class="status-dot" style="width:9px;height:9px;background:${isOffline ? 'var(--status-warn)' : 'var(--status-on)'};"></span>
        </div>

        <div style="display:flex;gap:6px;align-items:center;">
          <div class="structured-input-wrap" style="flex:1;">
            <div class="structured-input" style="height:36px;">
              <input type="text" value="192.0.2.10" aria-label="Endereço do computador" readonly />
            </div>
          </div>
          <button class="action-btn-48" onclick="toggleWolOfflineState()">
            <span class="vis-pill ${isOffline ? 'content-cell' : 'primary'}" style="height:36px;padding:0 11px;">${isOffline ? 'Reconectar' : 'Conectar'}</span>
          </button>
        </div>

        <div style="display:grid;grid-template-columns:0.95fr 1fr 1.05fr;gap:5px;">
          <button class="action-btn-48"><span class="vis-pill content-cell" style="height:36px;padding:0 6px;font-size:10.5px;">Buscar Wi-Fi</span></button>
          <button class="action-btn-48" onclick="goScenario('ajustes-qr-tile')"><span class="vis-pill content-cell" style="height:36px;padding:0 6px;font-size:10.5px;">${ico('qr', 12)} Escanear QR</span></button>
          <button class="action-btn-48" onclick="toggleWolOfflineState()" title="Ligar computador pela rede (Wake-on-LAN)">
            <span class="vis-pill ${isOffline ? 'primary' : 'content-cell'}" style="height:36px;padding:0 6px;font-size:10.5px;">${ico('bolt', 13)} Acordar PC</span>
          </button>
        </div>
      </section>

      <!-- Card 2: Pareamento da Ponte Nuvio (Sem vidro, sem jargão técnico) -->
      <section class="content-card settings-card" style="padding:10px 12px;gap:5px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <span class="section-title" style="margin:0;">CONTROLE DIRETO DO NUVIO</span>
          <span class="s-badge ${bridgePaired ? '' : 'accent'}" style="font-size:9.5px;">
            ${bridgePaired ? 'Sincronizado' : 'Código / QR'}
          </span>
        </div>
        ${bridgePaired ? `
          <div style="font-size:11px;color:var(--status-on);font-weight:600;">Ponte nativa com o Nuvio ativa neste computador</div>
          <div style="font-size:10.5px;color:var(--text-3);line-height:1.35;">
            Recebe pôster, progresso, legendas, áudio, fontes e fila de música em tempo real.
          </div>
          <button class="action-btn-48" style="width:100%;" onclick="toggleNuvioBridgeState()">
            <span class="vis-pill content-cell" style="height:36px;">Vincular novo código do Nuvio</span>
          </button>
        ` : `
          <div style="font-size:10.5px;color:var(--text-2);line-height:1.35;">
            Abra <b>Ajustes &gt; Controle pelo celular</b> no Nuvio e escaneie o QR ou digite o código:
          </div>
          <div style="display:flex;gap:5px;align-items:center;">
            <div class="structured-input-wrap" style="flex:1;">
              <div class="structured-input" style="height:36px;justify-content:center;padding:0 6px;">
                <input type="text" value="319 804" aria-label="Código de 6 dígitos do Nuvio" style="text-align:center;font-weight:700;letter-spacing:0.12em;" readonly />
              </div>
            </div>
            <button class="action-btn-48" onclick="goScenario('ajustes-qr-tile')" title="Parear Nuvio por QR Code">
              <span class="vis-pill content-cell" style="height:36px;padding:0 9px;font-size:10.5px;">${ico('qr', 12)} QR</span>
            </button>
            <button class="action-btn-48" onclick="toggleNuvioBridgeState()">
              <span class="vis-pill primary" style="height:36px;padding:0 10px;font-size:10.5px;">Vincular</span>
            </button>
          </div>
        `}
      </section>

      <!-- Card 3: Acesso fora de casa (Sem vidro) -->
      <section class="content-card settings-card" style="padding:10px 12px;gap:5px;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span class="section-title" style="margin:0;">ACESSO FORA DE CASA</span>
          <span style="font-size:10.5px;color:var(--status-on);font-weight:600;">Pronto no 4G/5G</span>
        </div>
        <div style="display:grid;grid-template-columns:1.2fr 0.8fr;gap:6px;">
          <button class="action-btn-48"><span class="vis-pill primary" style="height:36px;">Conectar remoto</span></button>
          <button class="action-btn-48"><span class="vis-pill content-cell" style="height:36px;">Copiar link</span></button>
        </div>
      </section>

      <!-- Card 4: Switch Customizado SEM Material 3 e SEM Vidro -->
      <section class="content-card settings-card" style="padding:10px 12px;gap:5px;">
        <div class="section-title" style="margin:0;">INTERAÇÃO E TELA</div>
        <div class="content-cell toggle-row" style="min-height:48px;" onclick="toggleHapticsSwitch()">
          <span style="font-size:12px;font-weight:600;color:var(--text-1);">Vibração tátil ao tocar</span>
          <div class="nuvio-switch ${state.hapticsOn ? 'on' : ''}">
            <div class="nuvio-switch-knob"></div>
          </div>
        </div>

        <div class="profile-seg-4">
          <div class="profile-seg-bg"></div>
          ${['720p • 30', '720p • 60', '1080p • 30', '1080p • 60'].map(p => `
            <button class="profile-pill-btn ${state.defaultProfile === p ? 'active' : ''}" onclick="setDefaultProfile('${p}')"><span class="profile-pill-vis">${p}</span></button>
          `).join('')}
        </div>
      </section>

      ${showModal ? `
        <div class="modal-backdrop" onclick="togglePinModal()">
          <div class="modal-glass-sheet glass-regular elevated morph-in" onclick="event.stopPropagation()">
            <div style="font-size:13px;font-weight:700;color:var(--text-1);">PAREAMENTO POR CÓDIGO</div>
            <div style="font-size:11.5px;color:var(--text-2);line-height:1.45;">
              1. Toque em solicitar para exibir o código de 6 dígitos na tela do computador.<br>
              2. Digite os números abaixo para autorizar este celular.
            </div>
            <button class="action-btn-48" style="width:100%;"><span class="vis-pill content-cell">Solicitar código no computador</span></button>
            <div class="pin-box">482 915</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <button class="action-btn-48" onclick="togglePinModal()"><span class="vis-pill content-cell">Cancelar</span></button>
              <button class="action-btn-48" onclick="togglePinModal()"><span class="vis-pill primary">Confirmar</span></button>
            </div>
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

function renderAjustesQrAndTileBody() {
  return `
    <div class="tab-body morph-in" style="gap:7px;padding-bottom:6px;display:flex;flex-direction:column;justify-content:space-between;">
      <!-- 1. Referência do Quick Settings Tile na Central de Controle do Android (Superfície opaca do sistema) -->
      <section class="content-card" style="padding:9px 11px;display:flex;flex-direction:column;gap:6px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span class="section-title" style="margin:0;">ATALHO RÁPIDO ANDROID (QUICK SETTINGS TILE)</span>
          <span class="s-badge">2 estados</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
          <!-- Estado 1: Conectado / Ativo -->
          <button class="content-cell" style="min-height:54px;padding:7px 9px;border-radius:16px;border-color:var(--status-on);display:flex;align-items:center;gap:8px;text-align:left;cursor:pointer;font-family:var(--font-ui);" onclick="goScenario('remote-home')">
            <div style="width:30px;height:30px;border-radius:50%;background:rgba(52,211,153,0.18);color:var(--status-on);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
              ${ico('remote', 15)}
            </div>
            <div style="min-width:0;">
              <div style="font-size:10.5px;font-weight:700;color:var(--text-1);white-space:nowrap;">Nuvio DeskRemote</div>
              <div style="font-size:9.5px;font-weight:600;color:var(--status-on);white-space:nowrap;">Casa • 2 ms (Ativo)</div>
            </div>
          </button>
          <!-- Estado 2: PC Desligado -> Acordar PC (WoL) -->
          <button class="content-cell" style="min-height:54px;padding:7px 9px;border-radius:16px;border-color:var(--status-warn);display:flex;align-items:center;gap:8px;text-align:left;cursor:pointer;font-family:var(--font-ui);" onclick="goScenario('ajustes')">
            <div style="width:30px;height:30px;border-radius:50%;background:rgba(251,191,36,0.18);color:var(--status-warn);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
              ${ico('bolt', 15)}
            </div>
            <div style="min-width:0;">
              <div style="font-size:10.5px;font-weight:700;color:var(--text-1);white-space:nowrap;">Nuvio DeskRemote</div>
              <div style="font-size:9.5px;font-weight:600;color:var(--status-warn);white-space:nowrap;">Acordar PC (WoL)</div>
            </div>
          </button>
        </div>
      </section>

      <!-- 2. Visor de Câmera para Pareamento por QR Code (Moldura Liquid Glass CLEAR sobre vídeo da câmera) -->
      <section class="content-card" style="flex:1;min-height:0;padding:10px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;position:relative;overflow:hidden;background:radial-gradient(circle at 50% 42%, #1e293b 0%, #0f172a 55%, #070a10 100%);">
        <!-- Cápsula superior flutuante em GlassVariant.CLEAR sobre o feed da câmera -->
        <div class="glass-clear" style="border-radius:16px;padding:8px 11px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div>
            <div style="font-size:10px;font-weight:700;letter-spacing:0.05em;color:#ffffff;">ESCANEAR QR CODE DO PC</div>
            <div style="font-size:10px;color:rgba(255,255,255,0.82);margin-top:1px;">Aponte para o QR exibido no Nuvio DeskRemote Companion</div>
          </div>
          <span class="s-badge" style="background:rgba(52,211,153,0.22);color:#6ee7b7;border-color:rgba(52,211,153,0.45);">Câmera HD</span>
        </div>

        <!-- Moldura central de leitura QR com cantoneiras Liquid Glass CLEAR -->
        <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;margin:auto 0;">
          <div class="glass-clear" style="width:176px;height:176px;border-radius:26px;padding:16px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;border:1.5px solid rgba(255,255,255,0.42);box-shadow:0 12px 32px rgba(0,0,0,0.45);">
            <div style="width:108px;height:108px;border-radius:14px;background:#ffffff;color:#090a0d;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(0,0,0,0.3);">
              ${ico('qr', 78)}
            </div>
            <div style="width:86%;height:2px;background:linear-gradient(90deg,transparent,#34d399,transparent);"></div>
          </div>
          <div class="glass-clear" style="border-radius:999px;padding:5px 12px;font-size:10px;font-weight:600;color:#ffffff;">
            Detectado: 192.0.2.10 • Código 482 915
          </div>
        </div>

        <!-- Rodapé de ações do scanner (>= 48dp) -->
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;height:48px;align-items:center;flex-shrink:0;">
          <button class="action-btn-48" onclick="goScenario('ajustes')">
            <span class="vis-pill glass-clear" style="height:38px;border-radius:14px;">${ico('keyboard', 14)} Digitar código</span>
          </button>
          <button class="action-btn-48" onclick="goScenario('ajustes')">
            <span class="vis-pill primary" style="height:38px;border-radius:14px;">${ico('close', 14)} Cancelar</span>
          </button>
        </div>
      </section>
    </div>
  `;
}
