// Nuvio DeskRemote — Entregas em Foco (Live TV + Player sem Volume, YouTube em Apps + Sub-abas, Liquid Glass v3, Temas de Cor & Motion 2.0, TV Cast na Aba Tela, Fase 4 v0.7.0 & Fase 3 v0.6.0)

function renderAppsSubTabBar5(activeId) {
  const tabs = [
    { id: 'watch', label: 'Assistir' },
    { id: 'music', label: 'Música' },
    { id: 'youtube', label: 'YouTube' },
    { id: 'livetv', label: 'Live TV' },
    { id: 'modules', label: 'Módulos' }
  ];
  return `
    <div role="tablist" aria-label="Sub-abas de Apps" style="position:relative;width:100%;height:48px;display:flex;align-items:center;overflow-x:auto;scrollbar-width:none;flex-shrink:0;padding:0 3px;box-sizing:border-box;">
      <div class="lg3-glass-bar" style="position:absolute;left:0;right:0;top:4px;bottom:4px;border-radius:999px;pointer-events:none;"></div>
      <div style="position:relative;z-index:2;display:flex;align-items:center;gap:2px;min-width:max-content;width:100%;">
        ${tabs.map(t => {
          const active = t.id === activeId;
          return `
            <button class="action-btn-48" role="tab" aria-selected="${active}" style="flex:0 0 auto;min-width:64px;padding:0 2px;">
              <span style="height:32px;padding:0 10px;border-radius:999px;${active ? 'background-color:var(--pill-active-bg-color);background-image:var(--pill-active-bg);border:1px solid var(--pill-active-border);box-shadow:var(--pill-active-inset);color:var(--pill-active-fg);font-weight:700;' : 'color:var(--text-2);font-weight:600;'}display:flex;align-items:center;justify-content:center;font-size:11.5px;white-space:nowrap;">${t.label}</span>
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderAppsLiveTv() {
  const isLight = state.theme === 'light';
  const cardBg = isLight ? '#FFFFFF' : '#13161E';
  const cellBg = isLight ? '#F4F6FA' : '#1A1E28';
  const borderCol = isLight ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.10)';
  const stages = [
    { label: 'Sports', active: true },
    { label: 'Canais', active: false },
    { label: 'Favoritos', active: false },
    { label: 'Guia', active: false }
  ];
  const items = [
    {
      slot: 'ESPN',
      title: 'Flamengo × Palmeiras • 2º Tempo',
      sub: 'Brasileirão Série A • ESPN Brasil HD',
      live: true,
      progress: 72,
      grad: 'linear-gradient(135deg, #14532D 0%, #047857 55%, #0F172A 100%)'
    },
    {
      slot: 'NBA',
      title: 'Lakers × Celtics • Q3 06:42',
      sub: 'NBA Temporada Regular • Prime Sports',
      live: true,
      progress: 58,
      grad: 'linear-gradient(135deg, #312E81 0%, #6D28D9 55%, #1E1B4B 100%)'
    },
    {
      slot: 'F1',
      title: 'GP de Interlagos • Pré-corrida',
      sub: 'Fórmula 1 • BandSports 4K',
      live: false,
      progress: 24,
      grad: 'linear-gradient(135deg, #7F1D1D 0%, #B91C1C 55%, #18181B 100%)'
    }
  ];

  return `
    <div class="tab-body morph-in" style="padding:8px 12px 10px;display:flex;flex-direction:column;gap:9px;overflow:hidden;">
      ${renderAppsSubTabBar5('livetv')}

      <!-- Chips horizontais de stages (100% opacos, hitbox >= 48px) -->
      <div role="tablist" aria-label="Estágios do Live TV" style="display:flex;gap:6px;flex-shrink:0;overflow-x:auto;scrollbar-width:none;">
        ${stages.map(s => `
          <button class="action-btn-48" role="tab" aria-selected="${s.active}" style="flex:0 0 auto;">
            <span style="height:34px;padding:0 12px;border-radius:999px;${s.active ? 'background-color:var(--pill-active-bg-color);background-image:var(--pill-active-bg);border:1px solid var(--pill-active-border);color:var(--pill-active-fg);font-weight:700;' : `background:${cellBg};border:1px solid ${borderCol};color:var(--text-2);font-weight:600;`}font-size:12px;display:flex;align-items:center;justify-content:center;white-space:nowrap;">${s.label}</span>
          </button>
        `).join('')}
      </div>

      <!-- Cabeçalho heading / sub -->
      <div style="display:flex;flex-direction:column;gap:1px;padding:0 2px;flex-shrink:0;">
        <div style="font-size:14.5px;font-weight:700;color:var(--text-1);">Esportes ao vivo</div>
        <div style="font-size:11.5px;color:var(--text-2);">3 eventos disponíveis no Nuvio HTPC</div>
      </div>

      <!-- Lista vertical de items (100% opacos, zero vidro) -->
      <div style="display:flex;flex-direction:column;gap:8px;flex-shrink:0;">
        ${items.map(it => `
          <button aria-label="Abrir ${it.title}" style="text-align:left;padding:0;border-radius:16px;overflow:hidden;background:${cardBg};border:1px solid ${borderCol};cursor:pointer;font-family:var(--font-ui);width:100%;display:flex;flex-direction:column;">
            <div style="display:flex;align-items:center;gap:10px;padding:10px 10px 9px;">
              <div style="width:76px;height:46px;border-radius:10px;background:${it.grad};flex-shrink:0;display:flex;align-items:center;justify-content:center;color:#FFFFFF;font-size:11px;font-weight:700;letter-spacing:0.04em;">${it.slot}</div>
              <div style="display:flex;flex-direction:column;gap:3px;min-width:0;flex:1;">
                <div style="display:flex;align-items:center;gap:6px;">
                  ${it.live ? `<span style="padding:2px 6px;border-radius:6px;background:#DC2626;color:#FFFFFF;font-size:9.5px;font-weight:700;letter-spacing:0.04em;flex-shrink:0;">AO VIVO</span>` : ''}
                  <span style="font-size:12.5px;font-weight:600;color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${it.title}</span>
                </div>
                <span style="font-size:11px;color:var(--text-2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${it.sub}</span>
              </div>
            </div>
            <div style="width:100%;height:3px;background:${borderCol};">
              <div style="width:${it.progress}%;height:100%;background:#EF4444;"></div>
            </div>
          </button>
        `).join('')}
      </div>

      <!-- Linha de botões de ação (buttons, 100% opacos, hitbox >= 48px) -->
      <div style="display:flex;gap:8px;flex-shrink:0;">
        <button class="action-btn-48" style="flex:1;">
          <span style="height:38px;width:100%;border-radius:12px;background:${cellBg};border:1px solid ${borderCol};color:var(--text-1);font-size:12px;font-weight:600;display:flex;align-items:center;justify-content:center;">Atualizar</span>
        </button>
        <button class="action-btn-48" style="flex:1;">
          <span style="height:38px;width:100%;border-radius:12px;background-color:var(--pill-active-bg-color);background-image:var(--pill-active-bg);border:1px solid var(--pill-active-border);color:var(--pill-active-fg);font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;">Guia completo</span>
        </button>
      </div>
    </div>
  `;
}

function renderAppsLiveTvEmpty() {
  const isLight = state.theme === 'light';
  const cardBg = isLight ? '#FFFFFF' : '#13161E';
  const cellBg = isLight ? '#F4F6FA' : '#1A1E28';
  const borderCol = isLight ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.10)';

  return `
    <div class="tab-body morph-in" style="padding:8px 12px 10px;display:flex;flex-direction:column;gap:14px;overflow:hidden;">
      ${renderAppsSubTabBar5('livetv')}

      <div style="flex:1;display:flex;align-items:center;justify-content:center;padding:8px 4px 56px;">
        <div style="width:100%;background:${cardBg};border:1px solid ${borderCol};border-radius:20px;padding:24px 18px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:12px;">
          <div style="width:52px;height:52px;border-radius:16px;background:${cellBg};border:1px solid ${borderCol};display:flex;align-items:center;justify-content:center;color:var(--text-1);">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="15" rx="2" ry="2"/><polyline points="17 2 12 7 7 2"/></svg>
          </div>
          <div style="display:flex;flex-direction:column;gap:4px;">
            <div style="font-size:15px;font-weight:700;color:var(--text-1);">Live TV fechado na TV</div>
            <div style="font-size:12.5px;line-height:1.4;color:var(--text-2);">Abra o módulo Live TV no Nuvio HTPC para ver canais, esportes e programação ao vivo aqui.</div>
          </div>
          <button class="action-btn-48" style="width:100%;margin-top:4px;">
            <span style="height:42px;width:100%;border-radius:14px;background-color:var(--pill-active-bg-color);background-image:var(--pill-active-bg);border:1px solid var(--pill-active-border);color:var(--pill-active-fg);font-size:13px;font-weight:700;display:flex;align-items:center;justify-content:center;">Abrir Live TV na TV</span>
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderRemotePlayerNoVol() {
  const isLight = state.theme === 'light';
  const cellBg = isLight ? '#F4F6FA' : '#1A1E28';
  const borderCol = isLight ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.10)';

  return `
    <div class="tab-body morph-in" style="padding:4px 10px 6px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;overflow:hidden;">
      <!-- Cockpit superior com Rockers VOL/CH + D-Pad compacto (volume permanece no topo) -->
      <div class="cockpit-mid" style="padding:0 4px;flex-shrink:0;">
        <div class="glass-rocker lg3-glass-bar" style="width:50px;height:148px;">
          <button class="rocker-zone glass-btn" style="width:50px;height:48px;" aria-label="Aumentar volume">${ico('plus', 18)}</button>
          <div class="rocker-sep"></div>
          <button class="rocker-mid-btn glass-btn" style="width:50px;height:48px;" aria-label="Silenciar">${ico('mute', 15)}</button>
          <div class="rocker-sep"></div>
          <button class="rocker-zone glass-btn" style="width:50px;height:48px;" aria-label="Diminuir volume">${ico('minus', 18)}</button>
        </div>

        <div class="lg3-glass-bar" style="width:160px;height:160px;border-radius:999px;position:relative;display:flex;align-items:center;justify-content:center;">
          <button class="action-btn-48" style="position:absolute;top:4px;left:50%;transform:translateX(-50%);color:var(--text-2);" aria-label="Cima">${ico('chevUp', 18)}</button>
          <button class="action-btn-48" style="position:absolute;bottom:4px;left:50%;transform:translateX(-50%);color:var(--text-2);" aria-label="Baixo">${ico('chevDown', 18)}</button>
          <button class="action-btn-48" style="position:absolute;left:4px;top:50%;transform:translateY(-50%);color:var(--text-2);" aria-label="Esquerda">${ico('chevLeft', 18)}</button>
          <button class="action-btn-48" style="position:absolute;right:4px;top:50%;transform:translateY(-50%);color:var(--text-2);" aria-label="Direita">${ico('chevRight', 18)}</button>
          <button class="action-btn-48" aria-label="Confirmar OK" style="width:58px;height:58px;">
            <span style="width:54px;height:54px;border-radius:999px;background-color:var(--pill-active-bg-color);background-image:var(--pill-active-bg);border:1px solid var(--pill-active-border);color:var(--pill-active-fg);font-size:14px;font-weight:700;display:flex;align-items:center;justify-content:center;">OK</span>
          </button>
        </div>

        <div class="glass-rocker lg3-glass-bar" style="width:50px;height:148px;">
          <button class="rocker-zone glass-btn" style="width:50px;height:48px;" aria-label="Próximo canal">${ico('chevUp', 18)}</button>
          <div class="rocker-sep"></div>
          <div style="font-size:10px;font-weight:700;color:var(--text-3);height:48px;display:flex;align-items:center;justify-content:center;">CH</div>
          <div class="rocker-sep"></div>
          <button class="rocker-zone glass-btn" style="width:50px;height:48px;" aria-label="Canal anterior">${ico('chevDown', 18)}</button>
        </div>
      </div>

      <!-- PlayerNowPlayingDock EXPANDIDO sem PlayerVolumeRow (GlassVariant.REGULAR) -->
      <div class="lg3-glass-bar" style="border-radius:24px;padding:12px 12px 10px;display:flex;flex-direction:column;gap:10px;flex-shrink:0;">
        <!-- Cabeçalho Now Playing -->
        <div style="display:flex;align-items:center;gap:10px;">
          <div style="width:42px;height:42px;border-radius:10px;background:linear-gradient(135deg,#312E81,#9333EA);flex-shrink:0;"></div>
          <div style="display:flex;flex-direction:column;gap:2px;min-width:0;flex:1;">
            <div style="font-size:13px;font-weight:700;color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Duna: Parte Dois</div>
            <div style="font-size:11px;color:var(--text-2);">4K HDR • Dolby Atmos</div>
          </div>
          <button class="action-btn-48" aria-label="Recolher player" style="width:48px;height:48px;color:var(--text-2);">${ico('chevDown', 18)}</button>
        </div>

        <!-- Seek bar (NuvioGlassSlider com lente 3D) -->
        <div style="display:flex;flex-direction:column;gap:4px;">
          <div style="position:relative;height:14px;display:flex;align-items:center;">
            <div style="width:100%;height:5px;border-radius:999px;background:${borderCol};overflow:hidden;">
              <div style="width:38%;height:100%;background:var(--ctx-player);"></div>
            </div>
            <div style="position:absolute;left:38%;transform:translateX(-50%);width:22px;height:14px;border-radius:999px;background:#FFFFFF;border:1px solid rgba(15,23,42,0.18);box-shadow:0 2px 6px rgba(0,0,0,0.28);"></div>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:10.5px;color:var(--text-3);">
            <span>36:07</span>
            <span>2:46:00</span>
          </div>
        </div>

        <!-- Linha de Transporte (PlayerTransportRow) -->
        <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
          <button class="action-btn-48" aria-label="Voltar 10 segundos" style="flex:1;color:var(--text-1);font-size:11.5px;font-weight:600;">-10s</button>
          <button class="action-btn-48" aria-label="Pausar" style="flex:1.6;">
            <span style="height:38px;width:100%;border-radius:999px;background-color:var(--pill-active-bg-color);background-image:var(--pill-active-bg);border:1px solid var(--pill-active-border);color:var(--pill-active-fg);font-size:12.5px;font-weight:700;display:flex;align-items:center;justify-content:center;">Pausar</span>
          </button>
          <button class="action-btn-48" aria-label="Avançar 10 segundos" style="flex:1;color:var(--text-1);font-size:11.5px;font-weight:600;">+10s</button>
        </div>

        <!-- Direto para FilmBottomActionsRow (SEM PlayerVolumeRow) -->
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;">
          <button class="action-btn-48" aria-label="Legendas">
            <span style="height:34px;width:100%;border-radius:12px;background:${cellBg};border:1px solid ${borderCol};color:var(--text-1);font-size:11px;font-weight:600;display:flex;align-items:center;justify-content:center;">Legendas</span>
          </button>
          <button class="action-btn-48" aria-label="Áudio">
            <span style="height:34px;width:100%;border-radius:12px;background:${cellBg};border:1px solid ${borderCol};color:var(--text-1);font-size:11px;font-weight:600;display:flex;align-items:center;justify-content:center;">Áudio</span>
          </button>
          <button class="action-btn-48" aria-label="Fontes">
            <span style="height:34px;width:100%;border-radius:12px;background:${cellBg};border:1px solid ${borderCol};color:var(--text-1);font-size:11px;font-weight:600;display:flex;align-items:center;justify-content:center;">Fontes</span>
          </button>
          <button class="action-btn-48" aria-label="Timer">
            <span style="height:34px;width:100%;border-radius:12px;background:${cellBg};border:1px solid ${borderCol};color:var(--text-1);font-size:11px;font-weight:600;display:flex;align-items:center;justify-content:center;">Timer</span>
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderAppsYouTube(opts = {}) {
  const isLight = state.theme === 'light';
  const videos = [
    {
      title: 'Como calibrar HDR10+ e Dolby Vision na sua TV 4K para filmes',
      channel: 'Sala Cinema BR',
      details: '142 mil visualizações • há 2 dias',
      duration: '14:28',
      watched: 68,
      grad: 'linear-gradient(135deg, #1E1B4B 0%, #4C1D95 48%, #BE185D 100%)',
      tag: '4K HDR'
    },
    {
      title: 'Trilha Sonora Lo-Fi & Synthwave para Noite de Cinema',
      channel: 'AudioLab Studio',
      details: '89 mil visualizações • há 5 dias',
      duration: '42:10',
      watched: 0,
      grad: 'linear-gradient(135deg, #0F172A 0%, #0E7490 52%, #065F46 100%)',
      tag: 'ÁUDIO'
    },
    {
      title: 'Review Completo: Mini PC HTPC Silencioso para Sala de Estar',
      channel: 'Hardware Vivo',
      details: '54 mil visualizações • há 1 semana',
      duration: '08:45',
      watched: 100,
      grad: 'linear-gradient(135deg, #18181B 0%, #9A3412 55%, #C2410C 100%)',
      tag: 'HTPC'
    }
  ];

  const cardBg = isLight ? '#FFFFFF' : '#13161E';
  const cellBg = isLight ? '#F4F6FA' : '#1A1E28';
  const borderCol = isLight ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.10)';

  return `
    <div class="tab-body morph-in" style="padding:8px 12px 10px;display:flex;flex-direction:column;gap:10px;overflow:hidden;">
      <!-- Seletor superior 4 sub-abas em 360dp (Liquid Glass v3.1, zero truncamento) -->
      <div role="tablist" aria-label="Sub-abas de Apps" style="position:relative;width:100%;height:48px;display:grid;grid-template-columns:repeat(4,1fr);align-items:center;flex-shrink:0;">
        <div class="lg3-glass-bar" style="position:absolute;left:0;right:0;top:4px;bottom:4px;border-radius:999px;pointer-events:none;"></div>
        <button class="action-btn-48" role="tab" aria-selected="false" style="position:relative;z-index:2;min-width:0;padding:0 2px;">
          <span style="height:32px;width:100%;border-radius:999px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:600;color:var(--text-2);white-space:nowrap;">Assistir</span>
        </button>
        <button class="action-btn-48" role="tab" aria-selected="false" style="position:relative;z-index:2;min-width:0;padding:0 2px;">
          <span style="height:32px;width:100%;border-radius:999px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:600;color:var(--text-2);white-space:nowrap;">Música</span>
        </button>
        <button class="action-btn-48" role="tab" aria-selected="true" style="position:relative;z-index:2;min-width:0;padding:0 2px;">
          <span style="height:32px;width:100%;border-radius:999px;background-color:var(--pill-active-bg-color);background-image:var(--pill-active-bg);border:1px solid var(--pill-active-border);box-shadow:var(--pill-active-inset);color:var(--pill-active-fg);display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;white-space:nowrap;">YouTube</span>
        </button>
        <button class="action-btn-48" role="tab" aria-selected="false" style="position:relative;z-index:2;min-width:0;padding:0 2px;">
          <span style="height:32px;width:100%;border-radius:999px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:600;color:var(--text-2);white-space:nowrap;">Módulos</span>
        </button>
      </div>

      <!-- Barra de busca YT_SEARCH (100% opaca, zero vidro) -->
      <div style="display:flex;align-items:center;gap:8px;min-height:48px;padding:0 12px;border-radius:14px;background:${cellBg};border:1px solid ${borderCol};flex-shrink:0;">
        <span aria-hidden="true" style="color:var(--text-3);display:flex;">${ico('search', 18)}</span>
        <span style="font-size:13px;color:var(--text-3);flex:1;">Buscar no YouTube...</span>
      </div>

      <!-- Chips de feed (Início | Inscrições | Histórico) — hitbox >= 48px, zero branco chapado -->
      <div role="tablist" aria-label="Feeds do YouTube" style="display:flex;gap:8px;flex-shrink:0;">
        <button class="action-btn-48" role="tab" aria-selected="true" style="flex:1;min-width:0;">
          <span style="height:34px;width:100%;padding:0 10px;border-radius:999px;background-color:var(--pill-active-bg-color);background-image:var(--pill-active-bg);border:1px solid var(--pill-active-border);color:var(--pill-active-fg);font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;white-space:nowrap;">Início</span>
        </button>
        <button class="action-btn-48" role="tab" aria-selected="false" style="flex:1;min-width:0;">
          <span style="height:34px;width:100%;padding:0 10px;border-radius:999px;background:${cellBg};border:1px solid ${borderCol};color:var(--text-2);font-size:12px;font-weight:600;display:flex;align-items:center;justify-content:center;white-space:nowrap;">Inscrições</span>
        </button>
        <button class="action-btn-48" role="tab" aria-selected="false" style="flex:1;min-width:0;">
          <span style="height:34px;width:100%;padding:0 10px;border-radius:999px;background:${cellBg};border:1px solid ${borderCol};color:var(--text-2);font-size:12px;font-weight:600;display:flex;align-items:center;justify-content:center;white-space:nowrap;">Histórico</span>
        </button>
      </div>

      <!-- Lista vertical de cards 16:9 100% opacos -->
      <div style="display:flex;flex-direction:column;gap:10px;">
        ${videos.slice(0, 2).map(v => `
          <button aria-label="Abrir vídeo na TV: ${v.title}" style="text-align:left;padding:0;border-radius:16px;overflow:hidden;background:${cardBg};border:1px solid ${borderCol};cursor:pointer;font-family:var(--font-ui);width:100%;display:flex;flex-direction:column;">
            <div style="position:relative;width:100%;aspect-ratio:16/9;background:${v.grad};display:flex;align-items:center;justify-content:center;">
              <span style="position:absolute;top:8px;left:8px;padding:2px 7px;border-radius:6px;background:rgba(13,17,23,0.78);color:#FFFFFF;font-size:10px;font-weight:700;letter-spacing:0.04em;">${v.tag}</span>
              <span aria-hidden="true" style="width:40px;height:40px;border-radius:999px;background:rgba(13,17,23,0.68);color:#FFFFFF;display:flex;align-items:center;justify-content:center;"><svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="7,4 20,12 7,20"/></svg></span>
              <span style="position:absolute;right:8px;bottom:8px;padding:2px 6px;border-radius:6px;background:rgba(13,17,23,0.88);color:#FFFFFF;font-size:11px;font-weight:700;">${v.duration}</span>
              ${v.watched > 0 ? `
                <div style="position:absolute;left:0;right:0;bottom:0;height:3px;background:rgba(255,255,255,0.28);">
                  <div style="width:${v.watched}%;height:100%;background:#EF4444;"></div>
                </div>
              ` : ''}
            </div>
            <div style="padding:8px 12px 10px;display:flex;flex-direction:column;gap:3px;">
              <div style="font-size:13px;font-weight:600;line-height:1.25;color:var(--text-1);">${v.title}</div>
              <div style="font-size:11.5px;color:var(--text-2);">${v.channel} • ${v.details}</div>
            </div>
          </button>
        `).join('')}
      </div>
    </div>
  `;
}

function renderSettingsAppsSubtabs() {
  const isLight = state.theme === 'light';
  const cardBg = isLight ? '#FFFFFF' : '#13161E';
  const cellBg = isLight ? '#F4F6FA' : '#1A1E28';
  const borderCol = isLight ? 'rgba(15, 23, 42, 0.10)' : 'rgba(255, 255, 255, 0.10)';
  const switchOnTrack = isLight ? '#047857' : '#34D399';
  const switchOffTrack = isLight ? 'rgba(15, 23, 42, 0.18)' : 'rgba(255, 255, 255, 0.18)';

  const rows = [
    { name: 'Assistir', desc: 'Filmes, séries e sua biblioteca', on: true, locked: false },
    { name: 'Música', desc: 'Álbuns, artistas e faixas', on: true, locked: false },
    { name: 'YouTube', desc: 'Início, inscrições, histórico e busca', on: true, locked: false },
    { name: 'Módulos', desc: 'Atalhos rápidos do Nuvio HTPC', on: true, locked: true }
  ];

  return `
    <div class="tab-body morph-in" style="padding:10px 12px 12px;display:flex;flex-direction:column;gap:12px;overflow-y:auto;">
      <!-- Card compacto de Aparência (contexto real em Ajustes) -->
      <div style="background:${cardBg};border:1px solid ${borderCol};border-radius:18px;padding:12px;display:flex;flex-direction:column;gap:10px;">
        <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;color:var(--text-3);text-transform:uppercase;">Aparência</div>
        <div role="tablist" aria-label="Modo de tema" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
          <button class="action-btn-48" role="tab" aria-selected="false">
            <span style="height:34px;width:100%;border-radius:12px;background:${cellBg};border:1px solid ${borderCol};color:var(--text-2);font-size:12px;font-weight:600;display:flex;align-items:center;justify-content:center;">Sistema</span>
          </button>
          <button class="action-btn-48" role="tab" aria-selected="${!isLight}">
            <span style="height:34px;width:100%;border-radius:12px;${!isLight ? 'background-color:var(--pill-active-bg-color);background-image:var(--pill-active-bg);border:1px solid var(--pill-active-border);color:var(--pill-active-fg);font-weight:700;' : `background:${cellBg};border:1px solid ${borderCol};color:var(--text-2);font-weight:600;`}font-size:12px;display:flex;align-items:center;justify-content:center;">Escuro</span>
          </button>
          <button class="action-btn-48" role="tab" aria-selected="${isLight}">
            <span style="height:34px;width:100%;border-radius:12px;${isLight ? 'background-color:var(--pill-active-bg-color);background-image:var(--pill-active-bg);border:1px solid var(--pill-active-border);color:var(--pill-active-fg);font-weight:700;' : `background:${cellBg};border:1px solid ${borderCol};color:var(--text-2);font-weight:600;`}font-size:12px;display:flex;align-items:center;justify-content:center;">Claro</span>
          </button>
        </div>
      </div>

      <!-- Novo Card Opaco: SUB-ABAS DA ABA APPS -->
      <div style="background:${cardBg};border:1px solid ${borderCol};border-radius:18px;padding:12px;display:flex;flex-direction:column;gap:8px;">
        <div style="display:flex;flex-direction:column;gap:2px;margin-bottom:2px;">
          <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;color:var(--text-3);text-transform:uppercase;">Sub-abas da aba Apps</div>
          <div style="font-size:12px;color:var(--text-2);">Escolha quais sub-abas aparecem no topo da aba Apps.</div>
        </div>

        ${rows.map(r => `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:54px;padding:8px 12px;border-radius:14px;background:${cellBg};border:1px solid ${borderCol};">
            <div style="display:flex;flex-direction:column;gap:2px;min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:6px;">
                <span style="font-size:13px;font-weight:600;color:var(--text-1);">${r.name}</span>
                ${r.locked ? `<span style="font-size:10.5px;font-weight:600;color:var(--text-3);">Sempre visível</span>` : ''}
              </div>
              <span style="font-size:11.5px;color:var(--text-2);">${r.desc}</span>
            </div>
            <button role="switch" aria-checked="${r.on}" ${r.locked ? 'aria-disabled="true"' : ''} aria-label="${r.locked ? `${r.name}: sempre visível` : `Mostrar sub-aba ${r.name}`}" class="action-btn-48" style="width:52px;flex-shrink:0;opacity:${r.locked ? '0.55' : '1'};cursor:${r.locked ? 'default' : 'pointer'};">
              <span style="width:50px;height:28px;border-radius:999px;background:${r.on ? switchOnTrack : switchOffTrack};padding:2px;display:flex;align-items:center;justify-content:${r.on ? 'flex-end' : 'flex-start'};box-sizing:border-box;">
                <span style="width:24px;height:24px;border-radius:999px;background:#FFFFFF;box-shadow:0 1px 4px rgba(0,0,0,0.28);"></span>
              </span>
            </button>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function renderGlassV31PlayerSwipe() {
  const isLight = state.theme === 'light';
  const pauseTint = isLight ? 'rgba(109, 40, 217, 0.10)' : 'rgba(196, 181, 253, 0.12)';
  return `
    <div class="tab-body morph-in" style="padding:2px 8px 3px;display:flex;flex-direction:column;justify-content:space-between;gap:5px;">
      <!-- Linha 1: Voltar + [ D-Pad | Gestos ] (seleção translúcida 24% c/ bounce, sem branco sólido) + Início -->
      <div class="sat-row" style="align-items:center;padding:0 4px;flex-shrink:0;">
        <button class="glass-circle" aria-label="Voltar">
          <span class="glass-circle-vis lg3-glass-bar" style="width:38px;height:38px;">${ico('back', 18)}</span>
        </button>

        <div role="tablist" aria-label="Alternar D-Pad ou Gestos" style="position:relative;width:164px;height:48px;display:grid;grid-template-columns:1fr 1fr;align-items:center;">
          <div class="lg3-glass-bar" style="position:absolute;left:0;right:0;top:6px;bottom:6px;border-radius:999px;pointer-events:none;"></div>
          <button class="action-btn-48" role="tab" aria-selected="false" onclick="goScenario('remote-player')" style="position:relative;z-index:2;" aria-label="Modo D-Pad">
            <span style="height:28px;width:100%;margin:0 3px;border-radius:999px;display:flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:600;color:var(--text-2);">D-Pad</span>
          </button>
          <button class="action-btn-48" role="tab" aria-selected="true" style="position:relative;z-index:2;" aria-label="Modo Gestos ativo">
            <span style="height:28px;width:100%;margin:0 3px;border-radius:999px;background-color:var(--pill-active-bg-color);background-image:var(--pill-active-bg);border:1px solid var(--pill-active-border);box-shadow:var(--pill-active-inset);color:var(--pill-active-fg);display:flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:700;">Gestos</span>
          </button>
        </div>

        <button class="glass-circle" aria-label="Início">
          <span class="glass-circle-vis lg3-glass-bar" style="width:38px;height:38px;">${ico('home', 18)}</span>
        </button>
      </div>

      <!-- Linha 2: Rockers VOL/CH + PrecisionSwipePad LIMPO (Zero círculo interno AGSL, zero caixa interna) -->
      <div class="cockpit-mid" style="padding:0 4px;flex-shrink:0;">
        <div class="glass-rocker lg3-glass-bar" style="width:50px;height:148px;">
          <button class="rocker-zone glass-btn" style="width:50px;height:48px;" aria-label="Aumentar volume">${ico('plus', 18)}</button>
          <div class="rocker-sep"></div>
          <button class="rocker-mid-btn glass-btn" style="width:50px;height:48px;" aria-label="Silenciar">${ico('mute', 15)}</button>
          <div class="rocker-sep"></div>
          <button class="rocker-zone glass-btn" style="width:50px;height:48px;" aria-label="Diminuir volume">${ico('minus', 18)}</button>
        </div>

        <!-- PrecisionSwipePad: RoundedCornerShape(42dp) exato no Outline, sem círculo inscrito nem borda central -->
        <button class="lg3-glass-bar" aria-label="Swipe Pad limpo sem círculo interno: deslizar setas, toque OK" style="width:176px;height:148px;border-radius:40px;position:relative;display:flex;align-items:center;justify-content:center;cursor:pointer;font-family:var(--font-ui);padding:0;background-image:radial-gradient(var(--trackpad-dots) 1.15px, transparent 1.15px);background-size:16px 16px;">
          <span aria-hidden="true" style="position:absolute;top:7px;left:50%;transform:translateX(-50%);color:var(--text-3);opacity:0.75;">${ico('chevUp', 16)}</span>
          <span aria-hidden="true" style="position:absolute;bottom:7px;left:50%;transform:translateX(-50%);color:var(--text-3);opacity:0.75;">${ico('chevDown', 16)}</span>
          <span aria-hidden="true" style="position:absolute;left:8px;top:50%;transform:translateY(-50%);color:var(--text-3);opacity:0.75;">${ico('chevLeft', 16)}</span>
          <span aria-hidden="true" style="position:absolute;right:8px;top:50%;transform:translateY(-50%);color:var(--text-3);opacity:0.75;">${ico('chevRight', 16)}</span>

          <span style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:6px 10px;text-align:center;pointer-events:none;">
            <span style="color:var(--ctx-player);display:flex;">${ico('touch', 19)}</span>
            <span style="font-size:10px;font-weight:800;letter-spacing:0.05em;color:var(--text-1);">SWIPE PAD</span>
            <span style="font-size:9px;font-weight:600;color:var(--text-2);line-height:1.25;">
              Deslizar: Setas<br>Toque: OK • Segurar: Voltar
            </span>
          </span>
        </button>

        <div class="glass-rocker lg3-glass-bar" style="width:50px;height:148px;">
          <button class="rocker-zone glass-btn" style="width:50px;height:48px;" aria-label="Canal acima">${ico('chevUp', 18)}</button>
          <div class="rocker-sep"></div>
          <span class="rocker-label" style="height:32px;">CH</span>
          <div class="rocker-sep"></div>
          <button class="rocker-zone glass-btn" style="width:50px;height:48px;" aria-label="Canal abaixo">${ico('chevDown', 18)}</button>
        </div>
      </div>

      <!-- Linha 3: DynamicContextDock PLAYER NUVIO (24dp limpo • ZERO arco circular no fundo • Pausar translúcido • Slider Lente 3D) -->
      <section class="lg3-glass-bar" aria-label="Player Nuvio sem círculo interno" style="border-radius:24px;padding:6px 8px 8px;display:flex;flex-direction:column;gap:5px;position:relative;overflow:hidden;flex:1;justify-content:space-between;">
        <!-- Alça + Cabeçalho -->
        <div style="display:flex;flex-direction:column;gap:2px;">
          <div style="width:36px;height:4px;border-radius:999px;background:var(--glass-reg-border);align-self:center;"></div>
          <div style="height:48px;display:flex;align-items:center;justify-content:space-between;padding:0 4px;">
            <span style="font-size:10.5px;font-weight:800;letter-spacing:0.06em;color:var(--ctx-player);">PLAYER NUVIO</span>
            <button class="action-btn-48" onclick="goScenario('remote-cinema')" aria-label="Ativar Modo Cinema">
              <span class="content-cell" style="height:32px;padding:0 11px;border-radius:999px;display:inline-flex;align-items:center;gap:5px;font-size:10.5px;font-weight:700;color:var(--text-1);">${ico('moon', 13)} Cinema</span>
            </button>
          </div>
        </div>

        <!-- Card Now Playing 100% Opaco + NuvioGlassSlider com Cápsula Lente 3D Refrativa -->
        <div class="content-cell" style="border-radius:16px;padding:8px 10px 4px;display:flex;flex-direction:column;gap:2px;">
          <div style="display:flex;align-items:center;gap:9px;">
            <div style="width:34px;height:42px;border-radius:8px;background:linear-gradient(145deg,#06b6d4 0%,#6366f1 55%,#a855f7 100%);border:1px solid rgba(255,255,255,0.22);flex-shrink:0;"></div>
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                <span style="font-size:11.5px;font-weight:800;color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Duna: Parte 2 • Sala HTPC</span>
                <span style="font-size:9.2px;font-weight:700;color:var(--ctx-player);background:rgba(139,92,246,0.14);border:1px solid rgba(167,139,250,0.34);padding:2px 7px;border-radius:999px;white-space:nowrap;flex-shrink:0;">Termina às 04:17</span>
              </div>
              <div style="font-size:9.8px;font-weight:600;color:var(--text-2);white-space:nowrap;">4K Dolby Vision • Sem círculo no bloco</div>
            </div>
          </div>

          <!-- Seek Slider com Cápsula Lente 3D (inflada no toque refratando a barra de progresso) -->
          <div style="height:48px;display:flex;align-items:center;gap:8px;">
            <span style="font-size:9.8px;font-weight:700;color:var(--text-2);font-variant-numeric:tabular-nums;white-space:nowrap;">36:07</span>
            <button class="action-btn-48" style="flex:1;height:48px;position:relative;display:flex;align-items:center;" aria-label="Barra de progresso com cápsula de vidro 3D em 36 minutos">
              <span style="width:100%;height:5px;border-radius:999px;background:rgba(127,134,148,0.28);position:relative;overflow:hidden;">
                <span style="position:absolute;left:0;top:0;bottom:0;width:34%;border-radius:999px;background:linear-gradient(90deg,var(--ctx-player),var(--text-1));"></span>
              </span>
              <!-- Cápsula Lente 3D transparente mostrando a barra refratada lá dentro -->
              <span class="lg31-slider-lens" style="left:34%;" aria-hidden="true">
                <span style="position:absolute;left:0;right:52%;top:50%;height:7px;transform:translateY(-50%);background:var(--ctx-player);border-radius:0 99px 99px 0;opacity:0.95;"></span>
                <span style="position:absolute;left:48%;right:0;top:50%;height:5px;transform:translateY(-50%);background:rgba(148,163,184,0.42);"></span>
              </span>
            </button>
            <span style="font-size:9.8px;font-weight:600;color:var(--text-3);font-variant-numeric:tabular-nums;white-space:nowrap;">2:41:45</span>
          </div>
        </div>

        <!-- Transporte: -10s | Pausar (translúcido 24% + nuance suave, zero branco chapado) | +10s -->
        <div style="display:grid;grid-template-columns:1fr 1.42fr 1fr;gap:7px;height:48px;align-items:center;">
          <button class="action-btn-48" aria-label="Voltar 10 segundos">
            <span class="lg3-glass-bar" style="width:100%;height:38px;border-radius:14px;display:inline-flex;align-items:center;justify-content:center;gap:4px;font-size:11px;font-weight:700;color:var(--text-1);">${ico('replay5', 15)} −10s</span>
          </button>
          <button class="action-btn-48" aria-label="Pausar reprodução (seleção translúcida de baixa opacidade)">
            <span style="width:100%;height:38px;border-radius:14px;background-color:var(--pill-active-bg-color);background-image:linear-gradient(180deg, ${pauseTint}, transparent), var(--pill-active-bg);border:1px solid var(--pill-active-border);box-shadow:var(--pill-active-inset);display:inline-flex;align-items:center;justify-content:center;gap:6px;font-size:11.5px;font-weight:800;color:var(--pill-active-fg);">${ico('playPause', 15)} Pausar</span>
          </button>
          <button class="action-btn-48" aria-label="Avançar 10 segundos">
            <span class="lg3-glass-bar" style="width:100%;height:38px;border-radius:14px;display:inline-flex;align-items:center;justify-content:center;gap:4px;font-size:11px;font-weight:700;color:var(--text-1);">${ico('forward5', 15)} +10s</span>
          </button>
        </div>

        <!-- Volume fino com thumb cápsula compacta em repouso (sem bola branca gigante) -->
        <div style="height:48px;display:flex;align-items:center;gap:8px;">
          <button class="action-btn-48" style="width:48px;height:48px;flex-shrink:0;" aria-label="Silenciar áudio do Player">
            <span class="content-cell" style="width:34px;height:34px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;color:var(--text-1);">${ico('volumeOn', 15)}</span>
          </button>
          <button class="action-btn-48" style="flex:1;height:48px;position:relative;display:flex;align-items:center;" aria-label="Volume do Player em 94 por cento">
            <span style="width:100%;height:5px;border-radius:999px;background:rgba(127,134,148,0.28);position:relative;overflow:hidden;">
              <span style="position:absolute;left:0;top:0;bottom:0;width:82%;border-radius:999px;background:var(--text-1);opacity:0.85;"></span>
            </span>
            <span class="lg31-slider-thumb-rest" style="left:82%;" aria-hidden="true"></span>
          </button>
          <span style="width:30px;text-align:right;font-size:10px;font-weight:700;color:var(--text-2);font-variant-numeric:tabular-nums;">94%</span>
        </div>

        <!-- 5 Células Opacas Inferiores (>= 61x48px cada, zero sobreposição) -->
        <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:4px;height:48px;">
          <button class="action-btn-48" onclick="setPlayerSheet('subtitles');goScenario('remote-player')" aria-label="Legendas">
            <span class="content-cell" style="width:100%;height:48px;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;">
              <span style="color:var(--text-1);display:flex;">${ico('subtitles', 15)}</span>
              <span style="font-size:9px;font-weight:600;color:var(--text-2);white-space:nowrap;">Legenda</span>
            </span>
          </button>
          <button class="action-btn-48" onclick="setPlayerSheet('audio');goScenario('remote-player')" aria-label="Faixa de Áudio">
            <span class="content-cell" style="width:100%;height:48px;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;">
              <span style="color:var(--text-1);display:flex;">${ico('music', 15)}</span>
              <span style="font-size:9px;font-weight:600;color:var(--text-2);white-space:nowrap;">Áudio</span>
            </span>
          </button>
          <button class="action-btn-48" onclick="setPlayerSheet('sources');goScenario('remote-player')" aria-label="Fontes">
            <span class="content-cell" style="width:100%;height:48px;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;">
              <span style="color:var(--text-1);display:flex;">${ico('episodes', 15)}</span>
              <span style="font-size:9px;font-weight:600;color:var(--text-2);white-space:nowrap;">Fontes</span>
            </span>
          </button>
          <button class="action-btn-48" onclick="setPlayerSheet('speed-timer');goScenario('remote-player')" aria-label="Velocidade e Timer">
            <span class="content-cell" style="width:100%;height:48px;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;">
              <span style="color:var(--text-1);display:flex;">${ico('timer', 15)}</span>
              <span style="font-size:9px;font-weight:600;color:var(--text-2);white-space:nowrap;">1x • Timer</span>
            </span>
          </button>
          <button class="action-btn-48" aria-label="Proporção de tela">
            <span class="content-cell" style="width:100%;height:48px;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;">
              <span style="color:var(--text-1);display:flex;">${ico('aspect', 15)}</span>
              <span style="font-size:9px;font-weight:600;color:var(--text-2);white-space:nowrap;">Aspecto</span>
            </span>
          </button>
        </div>
      </section>
    </div>
  `;
}

function renderGlassV31BounceLens() {
  return `
    <div class="tab-body morph-in" style="padding:2px 10px 6px;display:flex;flex-direction:column;justify-content:space-between;gap:7px;">
      <!-- 1. DOCK & OPÇÕES: SEPARADOR TRANSLÚCIDO 24% + BOUNCE NOS DESLIZES -->
      <section class="content-card" aria-label="Separador Translúcido 24 por cento e Bounce nos Deslizes" style="padding:9px 10px;border-radius:18px;display:flex;flex-direction:column;gap:6px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;white-space:nowrap;">
          <span style="font-size:8.6px;font-weight:800;letter-spacing:0.04em;color:var(--ctx-player);">1. DESLIZE COM BOUNCE (0.58) &amp; OPACIDADE 24%</span>
          <span style="font-size:8.2px;font-weight:700;color:var(--status-on);">Square + iOS 27</span>
        </div>
        <div style="font-size:8.3px;color:var(--text-2);line-height:1.28;">
          Zero branco chapado: abas e chaves usam película <b style="color:var(--text-1);">24% translúcida</b>. Ao deslizar, a gota estica (<b style="color:var(--text-1);">scaleX 1.18</b>) e faz <b style="color:var(--text-1);">overshoot bounce (~7%)</b> ao pousar:
        </div>

        <!-- Demonstração visual da chave segmentada contínua em pleno bounce -->
        <div style="position:relative;height:48px;border-radius:999px;padding:0 4px;display:grid;grid-template-columns:repeat(3,1fr);align-items:center;" class="lg3-glass-bar">
          <!-- Bolha elástica em pouso com stretch + overshoot -->
          <div aria-hidden="true" class="lg3-chromatic-rim" style="position:absolute;left:33.5%;width:34%;top:4px;bottom:4px;border-radius:999px;transform:translateX(4px) scaleX(1.08) scaleY(0.94);background-color:var(--pill-active-bg-color);background-image:var(--pill-active-bg);border:1.2px solid rgba(255,255,255,0.52);box-shadow:0 6px 14px rgba(0,0,0,0.28), var(--pill-active-inset);"></div>
          <button class="action-btn-48" onclick="goScenario('remote-home')" style="position:relative;z-index:2;">
            <span style="font-size:9.8px;font-weight:600;color:var(--text-2);">Navegar</span>
          </button>
          <button class="action-btn-48" onclick="goScenario('glass-v31-player-swipe')" style="position:relative;z-index:2;">
            <span style="font-size:9.8px;font-weight:800;color:var(--pill-active-fg);">Player ↷</span>
          </button>
          <button class="action-btn-48" onclick="goScenario('remote-search')" style="position:relative;z-index:2;">
            <span style="font-size:9.8px;font-weight:600;color:var(--text-2);">Teclado</span>
          </button>
        </div>
      </section>

      <!-- 2. SWITCH COM CÁPSULA LENTE 3D REFRATIVA (VÍDEO @THEAPPLEDESIGN) -->
      <section class="content-card" aria-label="Switch Liquid Glass com Cápsula Lente 3D" style="padding:9px 10px;border-radius:18px;display:flex;flex-direction:column;gap:6px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;white-space:nowrap;">
          <span style="font-size:8.6px;font-weight:800;letter-spacing:0.04em;color:var(--ctx-player);">2. SWITCH 3D • LENTE CRISTALINA NO ARRASTE</span>
          <span style="font-size:8.1px;font-weight:700;color:var(--text-2);">damping 0.58 / 420</span>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;">
          <!-- Estado Repouso -->
          <button class="action-btn-48 content-cell" onclick="toggleHapticsSwitch()" style="height:50px;padding:0 9px;border-radius:13px;display:flex;align-items:center;justify-content:space-between;gap:6px;" aria-label="Switch em repouso">
            <span style="font-size:9px;font-weight:700;color:var(--text-2);white-space:nowrap;">Em repouso</span>
            <span class="nuvio-switch on" style="pointer-events:none;"><span class="nuvio-switch-knob"></span></span>
          </button>

          <!-- Estado Pressionado / Deslizando (Lente 3D refratando o verde) -->
          <button class="action-btn-48 content-cell" onclick="toggleHapticsSwitch()" style="height:50px;padding:0 9px;border-radius:13px;display:flex;align-items:center;justify-content:space-between;gap:6px;overflow:visible;" aria-label="Switch durante toque com lente de vidro 3D">
            <span style="font-size:9px;font-weight:800;color:var(--text-1);white-space:nowrap;">No deslize</span>
            <span style="position:relative;width:52px;height:28px;border-radius:999px;background:linear-gradient(90deg, var(--status-on) 0%, var(--status-on) 62%, rgba(127,134,148,0.34) 62%);border:1px solid var(--content-border);display:inline-block;overflow:visible;flex-shrink:0;">
              <span class="lg31-switch-lens" style="left:17px;">
                <span style="position:absolute;left:0;width:54%;top:4px;bottom:4px;background:var(--status-on);border-radius:999px 0 0 999px;opacity:0.88;"></span>
              </span>
            </span>
          </button>
        </div>
      </section>

      <!-- 3. SLIDER COM CÁPSULA LENTE 3D REFRATIVA + VELOCITY STRETCH -->
      <section class="content-card" aria-label="Slider Liquid Glass com Cápsula Lente 3D" style="padding:9px 10px;border-radius:18px;display:flex;flex-direction:column;gap:5px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;white-space:nowrap;">
          <span style="font-size:8.6px;font-weight:800;letter-spacing:0.04em;color:var(--ctx-player);">3. SLIDER 3D • CÁPSULA REFRATA O PROGRESSO</span>
          <span style="font-size:8.1px;font-weight:700;color:var(--text-2);">36×24dp • IOR 1.12</span>
        </div>

        <div class="content-cell" style="height:48px;padding:0 10px;border-radius:13px;display:flex;align-items:center;gap:9px;">
          <span style="font-size:9px;font-weight:700;color:var(--text-2);white-space:nowrap;">Arrastando</span>
          <button class="action-btn-48" style="flex:1;height:48px;position:relative;display:flex;align-items:center;" aria-label="Demonstração do slider com lente 3D">
            <span style="width:100%;height:6px;border-radius:999px;background:rgba(127,134,148,0.28);position:relative;overflow:hidden;">
              <span style="position:absolute;left:0;top:0;bottom:0;width:58%;border-radius:999px;background:linear-gradient(90deg,#38bdf8,var(--ctx-player));"></span>
            </span>
            <span class="lg31-slider-lens" style="left:58%;width:42px;height:26px;" aria-hidden="true">
              <span style="position:absolute;left:0;width:52%;top:50%;height:8px;transform:translateY(-50%);background:linear-gradient(90deg,#38bdf8,var(--ctx-player));border-radius:0 99px 99px 0;"></span>
              <span style="position:absolute;left:52%;right:0;top:50%;height:5px;transform:translateY(-50%);background:rgba(148,163,184,0.40);"></span>
            </span>
          </button>
          <span style="font-size:9px;font-weight:800;color:var(--ctx-player);white-space:nowrap;">Bounce</span>
        </div>
      </section>

      <!-- 4. DIAGNÓSTICO E REMOÇÃO DO CÍRCULO INTERNO NOS BLOCOS -->
      <section class="content-card" aria-label="Correção do Círculo Interno nos Blocos" style="padding:8px 10px;border-radius:18px;display:flex;flex-direction:column;gap:5px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;white-space:nowrap;">
          <span style="font-size:8.5px;font-weight:800;letter-spacing:0.04em;color:var(--text-1);">4. FIM DO CÍRCULO NOS BLOCOS (AGSL SDF)</span>
          <span style="font-size:8.1px;font-weight:700;color:var(--status-on);">Resolvido</span>
        </div>
        <div style="font-size:8.2px;color:var(--text-2);line-height:1.26;">
          <b style="color:var(--text-1);">Causa:</b> <code>cornerRadiusPx = 0f</code> caía em <code>min(w,h)*0.5f</code>, criando um círculo gigante dentro de <code>PLAYER NUVIO</code> e <code>SWIPE PAD</code>. <b style="color:var(--text-1);">Fix:</b> extrair o raio exato de <code>Outline.Rounded</code>.
        </div>
        <button class="action-btn-48" onclick="goScenario('glass-v31-player-swipe')" aria-label="Abrir tela Player e Swipe Pad corrigida">
          <span class="vis-pill primary" style="width:100%;height:34px;border-radius:11px;font-size:9.4px;">Ver Tela Player + Swipe Pad Corrigida →</span>
        </button>
      </section>
    </div>
  `;
}

function renderLiquidDockV3(lensPos = 2.52) {
  const tabs = [
    { id: 'remote', label: 'Remote', icon: 'remote' },
    { id: 'trackpad', label: 'Trackpad', icon: 'trackpad' },
    { id: 'tela', label: 'Tela', icon: 'screen' },
    { id: 'apps', label: 'Apps', icon: 'apps' },
    { id: 'ajustes', label: 'Ajustes', icon: 'settings' }
  ];
  const slotW = 64.4;
  const centerX = 5 + (lensPos + 0.5) * slotW;
  const lensW = 92;
  const lensH = 74;
  const lensLeft = Math.max(0, Math.min(332 - lensW, centerX - lensW / 2));
  const isLight = state.theme === 'light';
  const lensFg = isLight ? '#0b1120' : '#ffffff';
  const scale = 1.28;

  return `
    <div class="bottom-dock-wrap lg3-dock-wrap" style="overflow:visible;">
      <nav class="bottom-dock" aria-label="Navegação principal com Lupa Liquid Glass v3" style="overflow:visible;">
        <!-- Cápsula principal em vidro v3 refratando os pôsteres abaixo -->
        <div class="dock-glass-bg lg3-glass-bar lg3-chromatic-rim" style="overflow:hidden;"></div>

        <!-- 5 botões reais >= 48dp sem sobreposição -->
        ${tabs.map((t, idx) => {
          const underLens = Math.abs(idx - lensPos) < 0.72;
          return `
            <button class="dock-btn" onclick="setDockLensPos(${idx})" aria-label="Aba ${t.label} (mover lupa)">
              <span class="dock-btn-vis" style="${underLens ? 'opacity:0.16;' : ''}">
                ${ico(t.icon, 17)}
                <span>${t.label}</span>
              </span>
            </button>
          `;
        }).join('')}

        <!-- Bolha / Lupa Cristalina LiquidDockLens (1.28x, blur 0dp, dispersão R/G/B e réplica vetorial ampliada) -->
        <div class="lg3-dock-lens lg3-chromatic-rim" aria-hidden="true" style="left:${lensLeft.toFixed(1)}px;">
          <!-- Refração nítida das cores vivas dos pôsteres sob a lente cristalina -->
          <div style="position:absolute;inset:0;background:radial-gradient(circle at 26% 74%, rgba(236,72,153,0.52), transparent 60%), radial-gradient(circle at 78% 70%, rgba(16,185,129,0.48), transparent 62%), radial-gradient(circle at 54% 30%, rgba(56,189,248,0.36), transparent 66%);opacity:${isLight ? '0.62' : '0.88'};"></div>
          <svg class="lg3-lens-replica" width="${lensW}" height="${lensH}" viewBox="0 0 ${lensW} ${lensH}" style="position:absolute;inset:0;z-index:3;display:block;color:${lensFg};">
            <g transform="translate(${(lensW / 2).toFixed(1)}, ${(lensH / 2).toFixed(1)}) scale(${scale}) translate(${(-centerX).toFixed(1)}, -28)">
              ${tabs.map((t, idx) => {
                const tx = 5 + (idx + 0.5) * slotW;
                return `
                  <g transform="translate(${(tx - 9).toFixed(1)}, 10) scale(0.75)">
                    ${ICONS[t.icon] || ''}
                  </g>
                  <text x="${tx.toFixed(1)}" y="41" text-anchor="middle" fill="${lensFg}" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="10.2" font-weight="800">${t.label}</text>
                `;
              }).join('')}
            </g>
          </svg>
          <div class="lg3-finger-glow" style="left:24px;top:15px;"></div>
        </div>
      </nav>
    </div>
  `;
}

function renderGlassV3AppsLens(opts = {}) {
  const lensPos = opts.lensPos !== undefined ? opts.lensPos : state.dockLensPos;
  return `
    <!-- Camada Base Gravada (NuvioLivePageBackdrop) preenchendo de ponta a ponta sob TopBar e Dock -->
    <div class="lg3-live-page-canvas morph-in" style="position:absolute;inset:0;z-index:1;display:flex;flex-direction:column;justify-content:space-between;pointer-events:none;" aria-hidden="true">
      <!-- Pôsteres superiores passando fisicamente POR TRÁS da NuvioGlassTopBar -->
      <div style="height:86px;padding:4px 12px 0;display:grid;grid-template-columns:1fr 1fr;gap:8px;opacity:0.95;">
        <div style="border-radius:16px;background:linear-gradient(135deg,#f97316 0%,#dc2626 52%,#7c2d12 100%);position:relative;overflow:hidden;">
          <div style="position:absolute;right:-10px;top:-8px;width:68px;height:68px;border-radius:50%;background:rgba(253,224,71,0.55);"></div>
        </div>
        <div style="border-radius:16px;background:linear-gradient(135deg,#06b6d4 0%,#3b82f6 54%,#312e81 100%);position:relative;overflow:hidden;">
          <div style="position:absolute;left:12px;top:6px;width:74px;height:54px;border-radius:50%;background:rgba(167,139,250,0.58);"></div>
        </div>
      </div>

      <!-- Pôsteres inferiores passando fisicamente POR TRÁS do NuvioGlassDock e da Lupa -->
      <div style="height:98px;padding:0 12px 4px;display:grid;grid-template-columns:1fr 1fr;gap:8px;opacity:0.96;">
        <div style="border-radius:16px;background:linear-gradient(135deg,#ec4899 0%,#8b5cf6 54%,#3b0764 100%);position:relative;overflow:hidden;">
          <div style="position:absolute;right:8px;bottom:8px;width:82px;height:64px;border-radius:50%;background:rgba(244,114,182,0.65);"></div>
        </div>
        <div style="border-radius:16px;background:linear-gradient(135deg,#10b981 0%,#0284c7 55%,#0f172a 100%);position:relative;overflow:hidden;">
          <div style="position:absolute;left:8px;bottom:10px;width:78px;height:62px;border-radius:50%;background:rgba(56,189,248,0.65);"></div>
        </div>
      </div>
    </div>

    <!-- Conteúdo interativo visível (100% Opaco • Zero vidro em cards, pôsteres e Mini-Player) -->
    <div class="tab-body morph-in" style="position:relative;z-index:5;padding:60px 12px 74px;display:flex;flex-direction:column;justify-content:space-between;gap:7px;">
      <!-- Selo explicativo opaco -->
      <div class="content-card" style="padding:5px 10px;border-radius:999px;display:flex;align-items:center;justify-content:space-between;gap:6px;flex-shrink:0;white-space:nowrap;">
        <span style="font-size:8.7px;font-weight:800;color:var(--ctx-player);">NUVIO LIVE PAGE BACKDROP</span>
        <span style="font-size:8.4px;font-weight:700;color:var(--text-2);">Pôsteres refratados sob topo e dock</span>
      </div>

      <!-- Seção 1: Continuar Assistindo (100% Opaco ContentCardSurface) -->
      <section class="content-card" aria-label="Continuar Assistindo no Nuvio HTPC" style="padding:9px 10px;border-radius:18px;display:flex;flex-direction:column;gap:7px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;white-space:nowrap;">
          <span style="font-size:9px;font-weight:800;letter-spacing:0.04em;color:var(--text-1);">CONTINUAR ASSISTINDO • NUVIO HTPC</span>
          <span style="font-size:8.3px;font-weight:700;color:var(--status-on);">100% Opaco</span>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button class="action-btn-48" style="height:106px;padding:0;" onclick="goScenario('glass-v3-remote-press')" aria-label="Retomar Duna Parte 2 no Nuvio">
            <span style="width:100%;height:106px;border-radius:14px;background:linear-gradient(155deg,#ea580c 0%,#9a3412 52%,#1c1917 100%);border:1px solid rgba(255,255,255,0.18);padding:8px;display:flex;flex-direction:column;justify-content:space-between;align-items:flex-start;text-align:left;position:relative;overflow:hidden;">
              <span style="font-size:8px;font-weight:800;color:#ffffff;background-color:#090d16;padding:2px 6px;border-radius:999px;">4K HDR • 68%</span>
              <span style="width:100%;background-color:#090d16;padding:5px 7px;border-radius:9px;">
                <span style="display:block;font-size:10px;font-weight:800;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Duna: Parte 2</span>
                <span style="display:block;font-size:8.2px;color:#cbd5e1;white-space:nowrap;">Restam 46 min</span>
              </span>
            </span>
          </button>

          <button class="action-btn-48" style="height:106px;padding:0;" onclick="goScenario('glass-v3-remote-press')" aria-label="Retomar Ruptura T2E04 no Nuvio">
            <span style="width:100%;height:106px;border-radius:14px;background:linear-gradient(155deg,#0284c7 0%,#1d4ed8 52%,#0f172a 100%);border:1px solid rgba(255,255,255,0.18);padding:8px;display:flex;flex-direction:column;justify-content:space-between;align-items:flex-start;text-align:left;position:relative;overflow:hidden;">
              <span style="font-size:8px;font-weight:800;color:#ffffff;background-color:#090d16;padding:2px 6px;border-radius:999px;">T2 • EP 04</span>
              <span style="width:100%;background-color:#090d16;padding:5px 7px;border-radius:9px;">
                <span style="display:block;font-size:10px;font-weight:800;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Ruptura</span>
                <span style="display:block;font-size:8.2px;color:#cbd5e1;white-space:nowrap;">Restam 19 min</span>
              </span>
            </span>
          </button>
        </div>
      </section>

      <!-- Seção 2: Sua Biblioteca Nuvio (Pôsteres Opacos) -->
      <section class="content-card" aria-label="Sua Biblioteca Nuvio" style="padding:9px 10px;border-radius:18px;display:flex;flex-direction:column;gap:7px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;white-space:nowrap;">
          <span style="font-size:9px;font-weight:800;letter-spacing:0.04em;color:var(--text-1);">SUA BIBLIOTECA • FILMES &amp; SÉRIES</span>
          <span style="font-size:8.3px;font-weight:700;color:var(--text-2);">Toque nas abas p/ mover lupa</span>
        </div>

        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:7px;">
          <button class="action-btn-48" style="height:92px;padding:0;" aria-label="Abrir Blade Runner 2049">
            <span style="width:100%;height:92px;border-radius:12px;background:linear-gradient(160deg,#db2777 0%,#6d28d9 62%,#1e1b4b 100%);padding:6px;display:flex;flex-direction:column;justify-content:flex-end;align-items:stretch;">
              <span style="background-color:#090d16;padding:4px 5px;border-radius:7px;font-size:8.6px;font-weight:800;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Blade Runner</span>
            </span>
          </button>
          <button class="action-btn-48" style="height:92px;padding:0;" aria-label="Abrir Shogun">
            <span style="width:100%;height:92px;border-radius:12px;background:linear-gradient(160deg,#d97706 0%,#991b1b 62%,#1c1917 100%);padding:6px;display:flex;flex-direction:column;justify-content:flex-end;align-items:stretch;">
              <span style="background-color:#090d16;padding:4px 5px;border-radius:7px;font-size:8.6px;font-weight:800;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Shōgun</span>
            </span>
          </button>
          <button class="action-btn-48" style="height:92px;padding:0;" aria-label="Abrir Andor">
            <span style="width:100%;height:92px;border-radius:12px;background:linear-gradient(160deg,#059669 0%,#0369a1 62%,#0f172a 100%);padding:6px;display:flex;flex-direction:column;justify-content:flex-end;align-items:stretch;">
              <span style="background-color:#090d16;padding:4px 5px;border-radius:7px;font-size:8.6px;font-weight:800;color:#ffffff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Andor</span>
            </span>
          </button>
        </div>
      </section>

      <!-- Mini-Player Persistente 100% Opaco (Zero Vidro • Acima da Lupa do Dock) -->
      <div class="content-card" role="region" aria-label="Mini-Player Nuvio Opaco" style="padding:6px 8px 6px 10px;border-radius:18px;border:1.5px solid var(--ctx-player);display:flex;align-items:center;justify-content:space-between;gap:8px;box-shadow:0 10px 24px rgba(0,0,0,0.32);flex-shrink:0;">
        <div style="display:flex;align-items:center;gap:9px;min-width:0;flex:1;">
          <div style="width:38px;height:38px;border-radius:10px;background:linear-gradient(135deg,#7c3aed,#ec4899,#f59e0b);border:1px solid rgba(255,255,255,0.28);flex-shrink:0;"></div>
          <div style="min-width:0;flex:1;">
            <div style="font-size:10.2px;font-weight:800;color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Interestelar • Sala HTPC</div>
            <div style="font-size:8.5px;font-weight:600;color:var(--text-2);white-space:nowrap;">01:18:42 / 02:49:00 • Card 100% opaco</div>
            <div style="margin-top:3px;height:3px;border-radius:99px;background:var(--content-cell);overflow:hidden;">
              <div style="width:48%;height:100%;background:var(--ctx-player);"></div>
            </div>
          </div>
        </div>
        <button class="action-btn-48" style="width:48px;height:48px;flex-shrink:0;" onclick="goScenario('glass-v3-remote-press')" aria-label="Pausar ou reproduzir no Nuvio">
          <span class="vis-pill primary" style="width:36px;height:36px;border-radius:50%;padding:0;">${ico('playPause', 16)}</span>
        </button>
      </div>

      <!-- Legenda da Lupa LiquidDockLens logo abaixo -->
      <div class="content-card" style="padding:5px 10px;border-radius:12px;display:flex;align-items:center;justify-content:space-between;gap:6px;white-space:nowrap;flex-shrink:0;">
        <span style="font-size:8.6px;font-weight:800;color:var(--text-1);">▼ Lupa LiquidDockLens (1.28x • blur 0dp)</span>
        <span style="font-size:8.3px;font-weight:700;color:var(--ctx-player);">Dispersão R/G/B + Fresnel</span>
      </div>
    </div>
  `;
}

function renderGlassV3RemotePress() {
  return `
    <div class="tab-body morph-in" style="padding:2px 12px 4px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">
      <!-- Cabeçalho Opaco de Demonstração da Física NuvioGlassPress -->
      <div class="content-card" style="padding:5px 10px;border-radius:999px;display:flex;align-items:center;justify-content:space-between;gap:6px;white-space:nowrap;flex-shrink:0;">
        <span style="font-size:8.6px;font-weight:800;color:var(--ctx-player);">PRESS +17DP • VOLUME SCALE • RIM GLINT</span>
        <span style="font-size:8.3px;font-weight:700;color:var(--status-on);">Modo Nuvio</span>
      </div>

      <!-- Cockpit com Satélite "Início" Pressionado (+14dp + FingerGlow + TouchRimGlint) & D-Pad Micro-Tilt -->
      <div class="cockpit-wrap" style="gap:5px;flex:1;">
        <div class="sat-row" style="align-items:center;">
          <button class="glass-circle" aria-label="Voltar">
            <span class="glass-circle-vis lg3-glass-bar" style="width:38px;height:38px;">${ico('back', 18)}</span>
          </button>

          <span class="content-cell" style="padding:3px 8px;border-radius:999px;font-size:8.2px;font-weight:700;color:var(--text-2);white-space:nowrap;">Satélite segurado (+14dp + Glint) →</span>

          <!-- Satélite Direita em estado segurado (NuvioGlassPress) -->
          <button class="glass-circle" aria-label="Início (pressionado com NuvioGlassPress)">
            <span class="glass-circle-vis lg3-glass-bar lg3-chromatic-rim lg3-pressed-inflate" style="width:38px;height:38px;position:relative;overflow:hidden;">
              <span style="position:absolute;inset:0;background:rgba(255,255,255,0.14);pointer-events:none;"></span>
              <span class="lg3-finger-glow" style="right:-8px;bottom:-8px;"></span>
              ${ico('home', 18)}
            </span>
          </button>
        </div>

        <div class="cockpit-mid">
          <div class="glass-rocker lg3-glass-bar" style="width:50px;height:152px;">
            <button class="rocker-zone glass-btn" style="width:50px;height:48px;" aria-label="Aumentar volume">${ico('plus', 18)}</button>
            <div class="rocker-sep"></div>
            <button class="rocker-mid-btn glass-btn" style="width:50px;height:48px;" aria-label="Mudo"><span class="rocker-mid-pill" style="width:32px;height:32px;">${ico('mute', 15)}</span></button>
            <div class="rocker-sep"></div>
            <button class="rocker-zone glass-btn" style="width:50px;height:48px;" aria-label="Diminuir volume">${ico('minus', 18)}</button>
          </div>

          <!-- D-Pad com Micro-Tilt 3D + TouchRimGlint acendendo a borda direita pressionada -->
          <div class="glass-dpad lg3-glass-bar lg3-chromatic-rim" style="width:164px;height:164px;box-shadow:var(--glass-shadow), inset -3px 0 0 rgba(255,255,255,0.88), inset -16px 0 24px rgba(196,181,253,0.28);">
            <div class="dpad-inner-ring" style="width:152px;height:152px;position:relative;">
              <span class="lg3-finger-glow" style="right:2px;top:54px;" aria-hidden="true"></span>
              <button class="dpad-arrow up" aria-label="Cima">${ico('chevUp', 20)}</button>
              <button class="dpad-arrow down" aria-label="Baixo">${ico('chevDown', 20)}</button>
              <button class="dpad-arrow left" aria-label="Esquerda">${ico('chevLeft', 20)}</button>
              <button class="dpad-arrow right" aria-label="Direita (pressionada)">${ico('chevRight', 20)}</button>
              <button class="glass-dpad-ok glass-btn" style="width:54px;height:54px;font-size:13px;">OK</button>
            </div>
          </div>

          <div class="glass-rocker lg3-glass-bar" style="width:50px;height:152px;">
            <button class="rocker-zone glass-btn" style="width:50px;height:48px;" aria-label="Canal anterior">${ico('chevUp', 19)}</button>
            <div class="rocker-sep"></div>
            <span class="rocker-label">CH</span>
            <div class="rocker-sep"></div>
            <button class="rocker-zone glass-btn" style="width:50px;height:48px;" aria-label="Próximo canal">${ico('chevDown', 19)}</button>
          </div>
        </div>

        <div class="sat-row">
          <button class="glass-circle" aria-label="Detalhes"><span class="glass-circle-vis lg3-glass-bar" style="width:38px;height:38px;">${ico('info', 18)}</span></button>
          <button class="glass-circle" aria-label="Tela Cheia"><span class="glass-circle-vis lg3-glass-bar" style="width:38px;height:38px;">${ico('fullscreen', 18)}</span></button>
        </div>
      </div>

      <!-- DynamicContextDock Flutuante em Vidro v3 + Card Interno Opaco + Fusão GlassBlendGroup no Transporte -->
      <section class="lg3-glass-bar lg3-chromatic-rim" aria-label="Controles do Player Nuvio com Fusão Líquida" style="border-radius:24px;padding:10px 10px 8px;display:flex;flex-direction:column;gap:8px;position:relative;overflow:hidden;flex-shrink:0;">
        <!-- Glow cromático refratado da capa sob o dock -->
        <div aria-hidden="true" style="position:absolute;left:-20px;bottom:-24px;width:180px;height:110px;border-radius:50%;background:radial-gradient(circle,rgba(168,85,247,0.34) 0%,transparent 70%);pointer-events:none;"></div>

        <!-- Card Now Playing 100% Opaco (Zero vidro em card de mídia) -->
        <div class="content-card" style="position:relative;z-index:2;padding:7px 9px;border-radius:15px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;">
            <div style="width:34px;height:34px;border-radius:9px;background:linear-gradient(135deg,#ea580c,#7c3aed);flex-shrink:0;"></div>
            <div style="min-width:0;">
              <div style="font-size:10px;font-weight:800;color:var(--text-1);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Duna: Parte 2 • 4K HDR</div>
              <div style="font-size:8.4px;color:var(--text-2);white-space:nowrap;">Termina às 22:34 • Card mídia opaco</div>
            </div>
          </div>
          <span style="font-size:8.2px;font-weight:800;color:var(--ctx-player);white-space:nowrap;">Blend SDF ▼</span>
        </div>

        <!-- Grupo de Fusão Líquida (NuvioGlassBlendGroup: -5s + Play/Pause derretendo ao inflar +17dp) -->
        <div style="position:relative;height:52px;display:grid;grid-template-columns:1fr 1.25fr 1fr 1fr;gap:6px;align-items:center;z-index:2;">
          <!-- Silhueta metaball gooey unindo -5s (col 1) e Play/Pause inflado (col 2) em vidro translúcido 24% -->
          <div class="lg3-gooey-layer" aria-hidden="true" style="position:absolute;inset:0;z-index:1;">
            <div style="position:absolute;left:2px;top:6px;width:68px;height:40px;border-radius:999px;background-color:var(--pill-active-bg-color);background-image:var(--pill-active-bg);border:1px solid var(--pill-active-border);"></div>
            <div style="position:absolute;left:64px;top:2px;width:96px;height:48px;border-radius:999px;background-color:var(--pill-active-bg-color);background-image:var(--pill-active-bg);border:1px solid var(--pill-active-border);"></div>
          </div>

          <button class="action-btn-48" style="position:relative;z-index:3;" aria-label="Voltar 5 segundos">
            <span style="font-size:10px;font-weight:800;color:var(--pill-active-fg);display:inline-flex;align-items:center;gap:3px;">${ico('replay5', 15)} -5s</span>
          </button>
          <button class="action-btn-48" style="position:relative;z-index:3;" aria-label="Reproduzir ou Pausar (inflado +17dp fundindo com vizinho)">
            <span style="font-size:10.5px;font-weight:800;color:var(--pill-active-fg);display:inline-flex;align-items:center;gap:4px;">${ico('playPause', 16)} Pausar</span>
          </button>
          <button class="action-btn-48" style="position:relative;z-index:3;" aria-label="Avançar 5 segundos (separado em repouso)">
            <span class="content-cell" style="width:100%;height:38px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;gap:3px;font-size:9.8px;font-weight:700;color:var(--text-1);">${ico('forward5', 15)} +5s</span>
          </button>
          <button class="action-btn-48" style="position:relative;z-index:3;" onclick="setPlayerSheet('subtitles');goScenario('remote-player')" aria-label="Legendas">
            <span class="content-cell" style="width:100%;height:38px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;gap:3px;font-size:9.5px;font-weight:700;color:var(--text-1);">${ico('subtitles', 14)} Leg.</span>
          </button>
        </div>
      </section>
    </div>
  `;
}

function renderGlassV3PcBlend() {
  return `
    <div class="tab-body morph-in" style="padding:2px 12px 6px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;">
      <!-- 1. DEMONSTRAÇÃO EM ESCALA AMPLIADA DO GLASSBLENDGROUP NO MODO PC (Alt+Tab + Cortina) -->
      <section class="content-card" aria-label="Fusão Líquida no Modo PC" style="padding:9px 10px;border-radius:18px;display:flex;flex-direction:column;gap:6px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;white-space:nowrap;">
          <span style="font-size:8.6px;font-weight:800;letter-spacing:0.03em;color:var(--ctx-player);">MODO PC • GLASS BLEND GROUP</span>
          <span style="font-size:8.3px;font-weight:700;color:var(--status-on);">Zero botão Nuvio</span>
        </div>
        <div style="font-size:8.5px;color:var(--text-2);line-height:1.28;">
          Em repouso, <b style="color:var(--text-1);">Alt+Tab</b> e <b style="color:var(--text-1);">Cortina</b> ficam separados; ao segurar <b style="color:var(--text-1);">Cortina (+17dp)</b>, o vão fecha e as duas gotas fundem o contorno:
        </div>

        <div style="position:relative;height:52px;border-radius:16px;background-color:#0f172a;background-image:linear-gradient(135deg,#1e1b4b 0%,#0f172a 55%,#042f2e 100%);padding:0 10px;display:grid;grid-template-columns:1fr 1.15fr;gap:8px;align-items:center;overflow:hidden;">
          <div class="lg3-gooey-layer" aria-hidden="true" style="position:absolute;inset:0;z-index:1;">
            <div style="position:absolute;left:12px;top:8px;width:136px;height:36px;border-radius:999px;background-color:rgba(255,255,255,0.20);border:1px solid rgba(255,255,255,0.34);"></div>
            <div style="position:absolute;left:140px;top:4px;width:162px;height:44px;border-radius:999px;background-color:rgba(255,255,255,0.26);border:1px solid rgba(255,255,255,0.44);"></div>
          </div>
          <button class="action-btn-48" style="position:relative;z-index:3;" aria-label="Alternar janela Alt+Tab no PC">
            <span style="font-size:10px;font-weight:800;color:#ffffff;display:inline-flex;align-items:center;gap:5px;">${ico('altTab', 14)} Alt+Tab</span>
          </button>
          <button class="action-btn-48" style="position:relative;z-index:3;" onclick="toggleCurtainState()" aria-label="Cortina ativa fundida ao toque">
            <span style="font-size:10.2px;font-weight:800;color:#ffffff;display:inline-flex;align-items:center;gap:5px;">${ico('curtain', 14)} Cortina • ON</span>
          </button>
        </div>
      </section>

      <!-- 2. SUPERFÍCIE DO TRACKPAD 100% OPACA (Zero Vidro em Área Tátil) -->
      <section class="content-card" aria-label="Superfície Opaca do Trackpad PC" style="padding:9px 10px;border-radius:18px;display:flex;flex-direction:column;gap:7px;flex:1;min-height:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;white-space:nowrap;">
          <span style="font-size:8.8px;font-weight:800;color:var(--text-1);">TRACKPAD WINDOWS • SUPERFÍCIE 100% OPACA</span>
          <span style="font-size:8.2px;font-weight:700;color:var(--text-2);">192.0.2.10 • 2 ms</span>
        </div>

        <div style="flex:1;min-height:118px;display:grid;grid-template-columns:1fr 48px;gap:7px;">
          <div style="border-radius:14px;background:var(--trackpad-bg);border:1px solid var(--content-border);background-image:radial-gradient(var(--trackpad-dots) 1px, transparent 1px);background-size:14px 14px;display:flex;align-items:flex-end;justify-content:space-between;padding:8px 10px;">
            <span style="font-size:8.5px;font-weight:700;color:var(--text-2);">Toque = Clique • 2 dedos = Direito</span>
            <span style="font-size:8.2px;font-weight:700;color:var(--status-on);">Zero vidro aqui</span>
          </div>
          <button class="action-btn-48" style="height:100%;border-radius:14px;background:var(--content-cell);border:1px solid var(--content-border);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;" aria-label="Trilha dedicada de rolagem vertical">
            ${ico('chevUp', 14)}
            <span style="font-size:8px;font-weight:800;color:var(--text-2);writing-mode:vertical-rl;">ROLAR</span>
            ${ico('chevDown', 14)}
          </button>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;height:48px;">
          <button class="action-btn-48" aria-label="Botão Esquerdo do Mouse">
            <span class="content-cell" style="width:100%;height:40px;border-radius:12px;display:inline-flex;align-items:center;justify-content:center;font-size:10px;font-weight:800;color:var(--text-1);">Clique Esquerdo</span>
          </button>
          <button class="action-btn-48" aria-label="Botão Direito do Mouse">
            <span class="content-cell" style="width:100%;height:40px;border-radius:12px;display:inline-flex;align-items:center;justify-content:center;font-size:10px;font-weight:800;color:var(--text-1);">Clique Direito</span>
          </button>
        </div>
      </section>

      <!-- 3. ABA TELA: GLASSVARIANT.CLEAR V3 SOBRE FUNDO CLARO (+35% SCRIM + DISPERSÃO, SEM PAGEBACKDROP OPACO) -->
      <section aria-label="Aba Tela GlassVariant.CLEAR sobre Janela Clara do Windows" style="border-radius:18px;padding:8px 9px;background:linear-gradient(135deg,#f8fafc 0%,#dbeafe 52%,#e0e7ff 100%);border:1px solid rgba(15,23,42,0.18);display:flex;flex-direction:column;gap:6px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;white-space:nowrap;">
          <span style="font-size:8.4px;font-weight:800;color:#ffffff;background-color:#0f172a;padding:3px 8px;border-radius:999px;">ABA TELA • CLEAR + SCRIM 35%</span>
          <span style="font-size:8.3px;font-weight:800;color:#0f172a;">Sem underlay opaco • Contraste AA</span>
        </div>

        <div class="lg3-chromatic-rim" style="position:relative;height:48px;border-radius:999px;background-color:rgba(10,14,22,0.72);border:1px solid rgba(255,255,255,0.42);padding:0 5px;display:grid;grid-template-columns:1fr 1.05fr 1fr;gap:4px;align-items:center;box-shadow:0 8px 20px rgba(15,23,42,0.28);">
          <button class="action-btn-48" aria-label="Monitor ativo PC 1 1080p">
            <span style="font-size:9px;font-weight:700;color:#ffffff;white-space:nowrap;"><b style="color:#34d399;">●</b> PC 1 • 60fps</span>
          </button>
          <button class="action-btn-48" onclick="goScenario('tv-cast-sheet')" aria-label="Transmitir para TV">
            <span style="height:32px;padding:0 9px;border-radius:999px;background-color:rgba(255,255,255,0.24);border:1px solid rgba(255,255,255,0.48);color:#ffffff;display:inline-flex;align-items:center;gap:4px;font-size:9px;font-weight:800;white-space:nowrap;">${ico('castConnected', 13)} TV Cast</span>
          </button>
          <button class="action-btn-48" onclick="goScenario('v070-audio-mixer')" aria-label="Abrir Mixer do Windows">
            <span style="font-size:9px;font-weight:700;color:#ffffff;display:inline-flex;align-items:center;gap:4px;white-space:nowrap;">${ico('sliders', 13)} Mixer</span>
          </button>
        </div>
      </section>
    </div>
  `;
}

function renderGlassV3AnatomyPerf() {
  return `
    <div class="tab-body morph-in" style="padding:2px 12px 6px;display:flex;flex-direction:column;justify-content:space-between;gap:7px;">
      <!-- 1. PIPELINE ÓPTICO DE 4 CAMADAS (AGSL iOS 27 ADAPTADO, ZERO MATERIAL 3) -->
      <section class="content-card" aria-label="Pipeline Óptico AGSL de 4 Camadas" style="padding:9px 10px;border-radius:18px;display:flex;flex-direction:column;gap:6px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;white-space:nowrap;">
          <span style="font-size:8.6px;font-weight:800;letter-spacing:0.04em;color:var(--ctx-player);">1. PIPELINE AGSL 3D (ZERO MATERIAL 3)</span>
          <span style="font-size:8.2px;font-weight:700;color:var(--status-on);">NuvioGlassTheme</span>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
          <div class="content-cell" style="padding:6px 8px;border-radius:12px;">
            <div style="font-size:9.3px;font-weight:800;color:var(--text-1);white-space:nowrap;">A. LivePageBackdrop</div>
            <div style="font-size:8.1px;color:var(--text-2);line-height:1.26;">Captura palco + rota em Box flutuante (TileMode.MIRROR).</div>
          </div>
          <div class="content-cell" style="padding:6px 8px;border-radius:12px;">
            <div style="font-size:9.3px;font-weight:800;color:var(--text-1);white-space:nowrap;">B. Frost cloud + ghost</div>
            <div style="font-size:8.1px;color:var(--text-2);line-height:1.26;">Blur 14dp + ghost 0.3x (PLUS) + saturate 1.50x sem vazar texto.</div>
          </div>
          <div class="content-cell" style="padding:6px 8px;border-radius:12px;">
            <div style="font-size:9.3px;font-weight:800;color:var(--text-1);white-space:nowrap;">C. Bisel 3D + Dispersão</div>
            <div style="font-size:8.1px;color:var(--text-2);line-height:1.26;">Normais SDF, refração 1.12 e prisma R/G/B só na curvatura.</div>
          </div>
          <div class="content-cell" style="padding:6px 8px;border-radius:12px;">
            <div style="font-size:9.3px;font-weight:800;color:var(--text-1);white-space:nowrap;">D. Fresnel + Rim Glint</div>
            <div style="font-size:8.1px;color:var(--text-2);line-height:1.26;">uTouchPosition acende o arco mais próximo do polegar.</div>
          </div>
        </div>
      </section>

      <!-- 2. ORÇAMENTO DE GPU 60-120FPS (SCALING + FREEZE + WARM-UP) -->
      <section class="content-card" aria-label="Orçamento de GPU 60 a 120fps" style="padding:9px 10px;border-radius:18px;display:flex;flex-direction:column;gap:5px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;white-space:nowrap;">
          <span style="font-size:8.6px;font-weight:800;letter-spacing:0.04em;color:var(--ctx-player);">2. TRAVAS DE PERFORMANCE (60–120FPS REAIS)</span>
          <span style="font-size:8.2px;font-weight:700;color:var(--text-2);">0 Relayout</span>
        </div>

        <div class="content-cell" style="padding:6px 9px;border-radius:11px;display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <span style="font-size:9px;font-weight:800;color:var(--text-1);white-space:nowrap;">backdropScale dinâmico</span>
          <span style="font-size:8.3px;font-weight:700;color:var(--status-on);white-space:nowrap;">0.40x botões • 0.32x sheets (−84% px)</span>
        </div>
        <div class="content-cell" style="padding:6px 9px;border-radius:11px;display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <span style="font-size:9px;font-weight:800;color:var(--text-1);white-space:nowrap;">BackdropTransitionFreeze</span>
          <span style="font-size:8.3px;font-weight:700;color:var(--ctx-player);white-space:nowrap;">330ms rotas • 280ms scroll</span>
        </div>
        <div class="content-cell" style="padding:6px 9px;border-radius:11px;display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <span style="font-size:9px;font-weight:800;color:var(--text-1);white-space:nowrap;">GlassShaderWarmUp + Low-RAM</span>
          <span style="font-size:8.3px;font-weight:700;color:var(--text-2);white-space:nowrap;">Pré-compila 1×1px no boot</span>
        </div>
      </section>

      <!-- 3. SIMULADOR INTERATIVO DE TIER DE API ANDROID E ?RM=1 (ALVOS >= 48DP) -->
      <section class="content-card" aria-label="Matriz de Fallbacks de API Android" style="padding:9px 10px;border-radius:18px;display:flex;flex-direction:column;gap:6px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;white-space:nowrap;">
          <span style="font-size:8.6px;font-weight:800;letter-spacing:0.04em;color:var(--text-1);">3. FALLBACKS SEGUROS DE API &amp; ?RM=1</span>
          <span style="font-size:8.2px;font-weight:700;color:var(--ctx-player);">Ativo: API ${state.api}${state.reducedMotion ? ' • RM' : ''}</span>
        </div>

        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;height:48px;align-items:center;padding:0 3px;border-radius:13px;background:var(--content-cell);border:1px solid var(--content-border);" role="group" aria-label="Testar nível de API Android">
          <button class="action-btn-48" onclick="setApi('33')" aria-label="Simular API 33 ou superior">
            <span class="vis-pill ${state.api === '33' ? 'primary' : ''}" style="width:100%;height:32px;border-radius:9px;font-size:9px;font-weight:800;${state.api === '33' ? '' : 'color:var(--text-2);'}">API 33+ AGSL</span>
          </button>
          <button class="action-btn-48" onclick="setApi('31')" aria-label="Simular API 31 a 32">
            <span class="vis-pill ${state.api === '31' ? 'primary' : ''}" style="width:100%;height:32px;border-radius:9px;font-size:9px;font-weight:800;${state.api === '31' ? '' : 'color:var(--text-2);'}">API 31 Blur</span>
          </button>
          <button class="action-btn-48" onclick="setApi('29')" aria-label="Simular API menor que 31">
            <span class="vis-pill ${state.api === '29' ? 'primary' : ''}" style="width:100%;height:32px;border-radius:9px;font-size:9px;font-weight:800;${state.api === '29' ? '' : 'color:var(--text-2);'}">API &lt;31 Sólido</span>
          </button>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;height:48px;align-items:center;">
          <button class="action-btn-48" onclick="toggleReducedMotion()" aria-label="Alternar redução de movimento">
            <span class="content-cell" style="width:100%;height:36px;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;font-size:9px;font-weight:800;color:var(--text-1);">?rm=1: ${state.reducedMotion ? 'Ligado' : 'Desligado'}</span>
          </button>
          <button class="action-btn-48" onclick="goScenario('glass-v3-apps-lens')" aria-label="Ver Lupa LiquidDockLens na aba Apps">
            <span class="vis-pill primary" style="width:100%;height:36px;border-radius:10px;font-size:9px;font-weight:800;">Ver Lupa no Dock →</span>
          </button>
        </div>
      </section>
    </div>
  `;
}

function renderThemesSettings(opts = {}) {
  const activePal = opts.palette || state.palette || 'ultraviolet';
  const isLight = (opts.theme || state.theme) === 'light';
  const activeMode = isLight ? 'light' : 'dark';
  const palObj = PALETTE_THEMES.find(p => p.id === activePal) || PALETTE_THEMES[0];

  return `
    <div class="tab-body morph-in" style="padding:2px 12px 6px;display:flex;flex-direction:column;justify-content:flex-start;gap:9px;">
      <!-- CARD 1: APARÊNCIA E TEMA DE COR (100% Opaco ContentCardSurface • Zero Vidro no Card) -->
      <section class="content-card" aria-label="Aparência e Tema de Cor" style="padding:10px 11px;border-radius:20px;display:flex;flex-direction:column;gap:7px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;white-space:nowrap;">
          <span style="font-size:9px;font-weight:800;letter-spacing:0.05em;color:var(--ctx-player);">APARÊNCIA E TEMA DE COR</span>
          <span style="font-size:8.6px;font-weight:700;color:var(--text-2);">Ativo: ${palObj.pt}</span>
        </div>

        <!-- Eixo 1: Modo de Luz (AppThemeMode: Sistema | Escuro | Claro) -->
        <div style="display:flex;flex-direction:column;gap:2px;">
          <span style="font-size:9.3px;font-weight:700;color:var(--text-2);">Modo de luz • Appearance mode:</span>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px;height:48px;align-items:center;padding:0 3px;border-radius:14px;background:var(--content-cell);border:1px solid var(--content-border);" role="group" aria-label="Modo de luz">
            <button class="action-btn-48" onclick="setTheme('dark')">
              <span class="vis-pill" style="width:100%;height:32px;border-radius:10px;font-size:9.6px;font-weight:700;color:var(--text-2);">Sistema</span>
            </button>
            <button class="action-btn-48" onclick="setTheme('dark')">
              <span class="vis-pill ${activeMode === 'dark' ? 'primary' : ''}" style="width:100%;height:32px;border-radius:10px;font-size:9.6px;font-weight:${activeMode === 'dark' ? '800' : '700'};${activeMode === 'dark' ? '' : 'color:var(--text-2);'}">Escuro</span>
            </button>
            <button class="action-btn-48" onclick="setTheme('light')">
              <span class="vis-pill ${activeMode === 'light' ? 'primary' : ''}" style="width:100%;height:32px;border-radius:10px;font-size:9.6px;font-weight:${activeMode === 'light' ? '800' : '700'};${activeMode === 'light' ? '' : 'color:var(--text-2);'}">Claro</span>
            </button>
          </div>
        </div>

        <!-- Eixo 2: Grade 2x3 de Paletas Orgânicas (AppColorTheme • @heyyashd) -->
        <div style="display:flex;align-items:center;justify-content:space-between;white-space:nowrap;">
          <span style="font-size:9.3px;font-weight:700;color:var(--text-2);">Paleta do palco • Color theme:</span>
          <span style="font-size:8.3px;font-weight:700;color:var(--text-3);">Vidro 100% neutro</span>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;" role="group" aria-label="Selecionar paleta de cor">
          ${PALETTE_THEMES.map(p => {
            const sel = p.id === activePal;
            return `
              <button class="action-btn-48" style="height:56px;" onclick="setPalette('${p.id}')" aria-label="Tema ${p.pt} (${p.en})">
                <span class="content-cell" style="width:100%;height:54px;border-radius:14px;padding:0 9px;display:flex;align-items:center;justify-content:space-between;gap:7px;border:${sel ? '1.5px solid var(--ctx-player)' : '1px solid var(--content-border)'};">
                  <span style="display:flex;align-items:center;gap:8px;min-width:0;">
                    <span aria-hidden="true" style="width:24px;height:24px;border-radius:50%;background:linear-gradient(135deg,${p.orbA} 0%,${p.orbB} 100%);border:1.5px solid rgba(255,255,255,0.48);box-shadow:0 2px 6px rgba(0,0,0,0.22);flex-shrink:0;"></span>
                    <span style="display:flex;flex-direction:column;align-items:flex-start;min-width:0;">
                      <span style="font-size:10px;font-weight:${sel ? '800' : '700'};color:var(--text-1);white-space:nowrap;">${p.pt}</span>
                      <span style="font-size:8.2px;font-weight:600;color:var(--text-2);white-space:nowrap;">${p.sub}</span>
                    </span>
                  </span>
                  <span style="font-size:10px;font-weight:800;color:${sel ? 'var(--ctx-player)' : 'var(--text-3)'};flex-shrink:0;">${sel ? '●' : '○'}</span>
                </span>
              </button>
            `;
          }).join('')}
        </div>

        <div class="content-cell" style="padding:6px 9px;border-radius:11px;display:flex;align-items:center;justify-content:space-between;gap:6px;white-space:nowrap;">
          <span style="font-size:8.7px;font-weight:700;color:var(--text-1);">Transição suave themeCrossfade (~360ms)</span>
          <span style="font-size:8.3px;font-weight:700;color:var(--ctx-player);">damping 1.0</span>
        </div>
      </section>

      <!-- CARD 2: INTERAÇÃO, IDIOMA E FEEDBACK TÁTIL (100% Opaco) -->
      <section class="content-card" aria-label="Idioma e Feedback Tátil" style="padding:9px 11px;border-radius:20px;display:flex;flex-direction:column;gap:6px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;white-space:nowrap;">
          <span style="font-size:8.8px;font-weight:800;letter-spacing:0.05em;color:var(--text-2);">IDIOMA, HÁPTICA &amp; TELA</span>
          <span style="font-size:8.3px;font-weight:700;color:var(--status-on);">60–120fps GPU</span>
        </div>

        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px;height:48px;align-items:center;padding:0 3px;border-radius:13px;background:var(--content-cell);border:1px solid var(--content-border);" role="group" aria-label="Idioma do aplicativo">
          <button class="action-btn-48"><span class="vis-pill" style="width:100%;height:31px;border-radius:9px;font-size:9.3px;font-weight:700;color:var(--text-2);">Auto</span></button>
          <button class="action-btn-48"><span class="vis-pill" style="width:100%;height:31px;border-radius:9px;font-size:9.3px;font-weight:700;color:var(--text-2);">English</span></button>
          <button class="action-btn-48"><span class="vis-pill primary" style="width:100%;height:31px;border-radius:9px;font-size:9.3px;font-weight:800;">Português</span></button>
        </div>

        <div class="content-cell" style="min-height:48px;padding:2px 4px 2px 10px;border-radius:12px;display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <div style="min-width:0;flex:1;">
            <div style="font-size:9.9px;font-weight:800;color:var(--text-1);white-space:nowrap;">Vibração tátil sincronizada com springs</div>
            <div style="font-size:8.4px;color:var(--text-2);white-space:nowrap;">Tique preciso em D-Pad, trocas de aba e paletas</div>
          </div>
          <button class="action-btn-48" aria-label="Alternar vibração tátil" style="padding:0 4px;" onclick="toggleHapticsSwitch()">
            <div class="nuvio-switch ${state.hapticsOn ? 'on' : ''}"><div class="nuvio-switch-knob"></div></div>
          </button>
        </div>
      </section>
    </div>
  `;
}

function renderThemesRemoteShowcase(opts = {}) {
  const activePal = opts.palette || state.palette || 'ultraviolet';
  const mode = opts.remoteMode || 'player';
  const palObj = PALETTE_THEMES.find(p => p.id === activePal) || PALETTE_THEMES[0];
  const isCompact = mode === 'player';

  return `
    <div class="tab-body morph-in" style="padding:0 12px 4px;display:flex;flex-direction:column;justify-content:space-between;gap:4px;">
      <!-- Pílula informativa discreta mostrando a refração óptica sem tingir o vidro -->
      <div class="content-card" style="padding:4px 9px;border-radius:999px;display:flex;align-items:center;justify-content:space-between;gap:6px;flex-shrink:0;white-space:nowrap;">
        <span style="display:inline-flex;align-items:center;gap:6px;font-size:8.7px;font-weight:800;color:var(--text-1);">
          <span aria-hidden="true" style="width:10px;height:10px;border-radius:50%;background:linear-gradient(135deg,${palObj.orbA},${palObj.orbB});display:inline-block;"></span>
          Tema ${palObj.pt} (${palObj.en})
        </span>
        <span style="font-size:8.3px;font-weight:700;color:var(--ctx-player);">Vidro neutro • Refração real</span>
      </div>

      <div class="remote-layout" style="flex:1;min-height:0;display:flex;flex-direction:column;justify-content:space-between;">
        ${renderRemoteCockpit(isCompact)}
        ${renderDynamicDock(mode === 'home' ? 'remote-home' : 'remote-player')}
      </div>
    </div>
  `;
}

function renderThemesMotionV2() {
  return `
    <div class="tab-body morph-in" style="padding:2px 12px 6px;display:flex;flex-direction:column;justify-content:flex-start;gap:7px;">
      <!-- 1. SPRINGS ESPACIAIS VS. EFEITOS (60-120FPS GPU) -->
      <section class="content-card" aria-label="Springs Espaciais vs Efeitos" style="padding:8px 10px;border-radius:18px;display:flex;flex-direction:column;gap:5px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;white-space:nowrap;">
          <span style="font-size:8.5px;font-weight:800;letter-spacing:0.04em;color:var(--ctx-player);">1. FÍSICA SEPARADA • ESPACIAL VS. EFEITO</span>
          <span style="font-size:8.2px;font-weight:700;color:var(--status-on);">60–120fps GPU</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
          <div class="content-cell" style="padding:6px 8px;border-radius:12px;display:flex;flex-direction:column;gap:2px;">
            <span style="font-size:9.5px;font-weight:800;color:var(--text-1);white-space:nowrap;">Espaciais (0.78–0.85)</span>
            <span style="font-size:8.3px;color:var(--text-2);line-height:1.28;">Posição, scale, tilt e stretch líquido da pílula do dock.</span>
          </div>
          <div class="content-cell" style="padding:6px 8px;border-radius:12px;display:flex;flex-direction:column;gap:2px;">
            <span style="font-size:9.5px;font-weight:800;color:var(--text-1);white-space:nowrap;">Efeitos (damping 1.0)</span>
            <span style="font-size:8.3px;color:var(--text-2);line-height:1.28;">Opacidade, brilho e themeCrossfade (360ms, zero overshoot).</span>
          </div>
        </div>
      </section>

      <!-- 2. MICRO-TILT 3D + ARCO ESPECULAR NO D-PAD -->
      <section class="content-card" aria-label="Micro-Tilt 3D no D-Pad" style="padding:8px 10px;border-radius:18px;display:flex;flex-direction:column;gap:5px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;white-space:nowrap;">
          <span style="font-size:8.3px;font-weight:800;letter-spacing:0.04em;color:var(--ctx-player);">2. D-PAD &amp; ROCKERS • MICRO-TILT AO TOQUE</span>
          <span style="font-size:8.1px;font-weight:700;color:var(--text-2);">graphicsLayer</span>
        </div>
        <div class="content-cell" style="padding:7px 9px;border-radius:13px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="width:46px;height:46px;border-radius:50%;background:var(--content-card);border:1.5px solid var(--ctx-player);box-shadow:inset 6px 0 10px rgba(167,139,250,0.28);display:flex;align-items:center;justify-content:center;font-size:9.2px;font-weight:800;color:var(--text-1);flex-shrink:0;">
            OK
          </div>
          <div style="min-width:0;flex:1;">
            <div style="font-size:9.6px;font-weight:800;color:var(--text-1);white-space:nowrap;">Inclinação ±3.5° + Arco Especular</div>
            <div style="font-size:8.4px;color:var(--text-2);line-height:1.28;">Anel inclina na direção do polegar (spatialPress 0.78/520); OK comprime a 0.93x sem relayout.</div>
          </div>
        </div>
      </section>

      <!-- 3. SHAREDTRANSITIONLAYOUT (MINI-PLAYER <-> PLAYER & SHEETS) -->
      <section class="content-card" aria-label="Morphing SharedTransitionLayout" style="padding:8px 10px;border-radius:18px;display:flex;flex-direction:column;gap:5px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;white-space:nowrap;">
          <span style="font-size:8.3px;font-weight:800;letter-spacing:0.04em;color:var(--ctx-player);">3. MORPHING CONECTADO (SHARED BOUNDS)</span>
          <span style="font-size:8.1px;font-weight:700;color:var(--text-2);">spatialStandard</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr auto 1fr;gap:5px;align-items:center;">
          <button class="action-btn-48" onclick="goScenario('v054-apps-miniplayer')">
            <span class="vis-pill content-cell" style="width:100%;height:36px;border-radius:11px;font-size:9px;font-weight:700;">Mini-Player (Apps)</span>
          </button>
          <span style="font-size:10px;font-weight:800;color:var(--ctx-player);">⇄</span>
          <button class="action-btn-48" onclick="goScenario('themes-remote')">
            <span class="vis-pill primary" style="width:100%;height:36px;border-radius:11px;font-size:9px;font-weight:800;">Dock Player</span>
          </button>
        </div>
        <div style="font-size:8.3px;color:var(--text-2);line-height:1.28;">Capa, título e card opaco expandem juntos; pílulas se expandem em Sheets.</div>
      </section>

      <!-- 4. SILK AMBIENT DRIFT & REGRAS DE PAUSA TÉRMICA / ACESSIBILIDADE -->
      <section class="content-card" aria-label="Silk Ambient Drift e Pausas" style="padding:8px 10px;border-radius:18px;display:flex;flex-direction:column;gap:5px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;white-space:nowrap;">
          <span style="font-size:8.5px;font-weight:800;letter-spacing:0.04em;color:var(--status-on);">4. SILK AMBIENT DRIFT (18S • ±6%) &amp; PAUSAS</span>
          <span style="font-size:8.2px;font-weight:700;color:var(--text-2);">Zero gasto extra</span>
        </div>
        <div style="font-size:8.5px;color:var(--text-2);line-height:1.3;">
          Deriva lenta dos glows sob o vidro; <b style="color:var(--text-1);">pausa automática</b> em <b style="color:var(--text-1);">?rm=1</b>, <b style="color:var(--text-1);">Cinema OLED</b>, <b style="color:var(--text-1);">ScreenShare ao vivo</b> e background.
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;height:48px;align-items:center;">
          <button class="action-btn-48" onclick="goScenario('themes-settings')">
            <span class="vis-pill content-cell" style="width:100%;height:34px;border-radius:10px;font-size:9.2px;font-weight:700;">Abrir Seletor 2×3</span>
          </button>
          <button class="action-btn-48" onclick="toggleReducedMotion()">
            <span class="vis-pill content-cell" style="width:100%;height:34px;border-radius:10px;font-size:9.2px;font-weight:700;">Testar ?rm=1</span>
          </button>
        </div>
      </section>
    </div>
  `;
}

function renderTvCastActive() {
  return `
    <div class="tab-body morph-in" style="padding:2px 12px 6px;display:flex;flex-direction:column;justify-content:flex-start;gap:9px;">
      <!-- 1. PREVIEW 16:9 DA ABA TELA + CÁPSULA TELA CHEIA (GlassVariant.CLEAR com +35% scrim) -->
      <section aria-label="Viewport da Aba Tela e Pílula Cast em Tela Cheia" style="background-color:#0f172a;background-image:linear-gradient(145deg,#0f172a 0%,#1e293b 54%,#334155 100%);border:1px solid var(--content-border);border-radius:18px;padding:3px 6px 5px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;flex-shrink:0;" class="tela-backdrop-light">
        <!-- Cantos retrato (Tela Cheia / Paisagem) -->
        <div style="display:flex;align-items:center;justify-content:space-between;height:48px;">
          <button class="action-btn-48" style="min-width:96px;" onclick="goScenario('tela-paisagem')" aria-label="Abrir Tela Cheia">
            <span class="glass-clear tela-clear-adaptive" style="height:30px;border-radius:999px;padding:0 9px;display:inline-flex;align-items:center;gap:4px;font-size:9.3px;font-weight:700;background-color:rgba(10,14,22,0.72);color:#ffffff;">
              ${ico('fullscreen', 12)} Tela Cheia
            </span>
          </button>
          <span style="font-size:8.5px;font-weight:800;letter-spacing:0.04em;color:#e2e8f0;background-color:rgba(9,11,18,0.75);padding:3px 8px;border-radius:999px;white-space:nowrap;">MODO PC • ABA TELA</span>
          <button class="action-btn-48" style="min-width:92px;" onclick="goScenario('tela-paisagem')" aria-label="Alternar para Paisagem">
            <span class="glass-clear tela-clear-adaptive" style="height:30px;border-radius:999px;padding:0 9px;display:inline-flex;align-items:center;gap:4px;font-size:9.3px;font-weight:700;background-color:rgba(10,14,22,0.72);color:#ffffff;">
              ${ico('rotate', 12)} Paisagem
            </span>
          </button>
        </div>

        <!-- Palco central do Desktop / Nuvio sendo espelhado -->
        <div style="margin:0 4px;padding:8px 11px;border-radius:12px;background-color:rgba(9,12,20,0.72);border:1px solid rgba(255,255,255,0.14);display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;">
            <span style="width:28px;height:28px;border-radius:8px;background-color:rgba(52,211,153,0.2);border:1px solid #34d399;display:inline-flex;align-items:center;justify-content:center;color:#34d399;flex-shrink:0;">
              ${ico('tv', 15)}
            </span>
            <div style="min-width:0;">
              <div style="font-size:10px;font-weight:800;color:#ffffff;white-space:nowrap;">Desktop Windows • Monitor PC 1</div>
              <div style="font-size:8.6px;color:#cbd5e1;white-space:nowrap;">Espelhando na TV via LAN • 1080p • 30 fps</div>
            </div>
          </div>
          <span style="font-size:8.4px;font-weight:800;color:#34d399;background-color:rgba(6,78,59,0.55);border:1px solid rgba(52,211,153,0.45);padding:2px 7px;border-radius:999px;white-space:nowrap;">AO VIVO</span>
        </div>

        <!-- Referência da Barra Flutuante em Tela Cheia (ScreenShareToolbar.kt • GlassVariant.CLEAR) -->
        <div style="display:grid;grid-template-columns:1.05fr 1.15fr 0.9fr 0.9fr;gap:4px;height:48px;align-items:center;padding:0 2px;border-radius:999px;background-color:rgba(8,11,18,0.68);border:1px solid rgba(255,255,255,0.26);">
          <button class="action-btn-48" aria-label="Qualidade e monitor 1080p PC 1">
            <span style="height:30px;border-radius:999px;padding:0 6px;display:inline-flex;align-items:center;gap:4px;font-size:8.8px;font-weight:700;color:#ffffff;background-color:rgba(15,23,42,0.78);border:1px solid rgba(255,255,255,0.2);">
              <b style="color:#34d399;">●</b> 1080p • PC 1
            </span>
          </button>
          <button class="action-btn-48" onclick="goScenario('tv-cast-sheet')" aria-label="TV Cast transmitindo, abrir opções">
            <span style="height:30px;border-radius:999px;padding:0 7px;display:inline-flex;align-items:center;gap:4px;font-size:8.9px;font-weight:800;color:#090a0d;background-color:#ffffff;">
              ${ico('castConnected', 13)} TV Ativa
            </span>
          </button>
          <button class="action-btn-48" aria-label="Modo Toque">
            <span style="height:30px;border-radius:999px;padding:0 6px;display:inline-flex;align-items:center;gap:3px;font-size:8.8px;font-weight:700;color:#ffffff;background-color:rgba(15,23,42,0.78);border:1px solid rgba(255,255,255,0.2);">
              ${ico('touch', 12)} Toque
            </span>
          </button>
          <button class="action-btn-48" aria-label="Mais ações do PC">
            <span style="height:30px;border-radius:999px;padding:0 6px;display:inline-flex;align-items:center;gap:3px;font-size:8.8px;font-weight:700;color:#ffffff;background-color:rgba(15,23,42,0.78);border:1px solid rgba(255,255,255,0.2);">
              ${ico('more', 12)} Mais
            </span>
          </button>
        </div>
      </section>

      <!-- 2. BANNER COMPACTO DE TRANSMISSÃO ATIVA (TvCastActiveBanner • 100% Opaco ContentCardSurface) -->
      <section class="content-card" aria-label="Banner de Transmissão Ativa na TV" style="padding:8px 10px;border-radius:18px;border:1.5px solid var(--status-on);display:flex;flex-direction:column;gap:5px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;height:48px;">
          <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
            <div class="content-cell" style="width:34px;height:34px;border-radius:10px;display:flex;align-items:center;justify-content:center;color:var(--status-on);flex-shrink:0;border:1px solid var(--status-on);">
              ${ico('castConnected', 16)}
            </div>
            <div style="min-width:0;">
              <div style="font-size:10.8px;font-weight:800;color:var(--text-1);white-space:nowrap;">Transmitindo • Panasonic DLNA</div>
              <div style="font-size:8.8px;color:var(--text-2);white-space:nowrap;">EN: Casting • Monitor PC 1 • 1080p30 • Som ON</div>
            </div>
          </div>
          <button class="action-btn-48" style="min-width:76px;" onclick="goScenario('tv-cast-sheet')" aria-label="Trocar TV conectada">
            <span class="vis-pill content-cell" style="height:33px;border-radius:10px;padding:0 8px;font-size:9.3px;font-weight:700;">Trocar TV</span>
          </button>
        </div>

        <!-- Troca Rápida de Qualidade (720p30 / 1080p30 / 1080p60 • >= 48dp cada) -->
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;height:48px;align-items:center;" role="group" aria-label="Qualidade da transmissão na TV">
          <button class="action-btn-48">
            <span class="vis-pill content-cell" style="width:100%;height:33px;border-radius:10px;font-size:9.4px;font-weight:700;">720p • 30</span>
          </button>
          <button class="action-btn-48">
            <span class="vis-pill primary" style="width:100%;height:33px;border-radius:10px;font-size:9.4px;font-weight:800;">1080p • 30 ●</span>
          </button>
          <button class="action-btn-48">
            <span class="vis-pill content-cell" style="width:100%;height:33px;border-radius:10px;font-size:9.4px;font-weight:700;">1080p • 60</span>
          </button>
        </div>

        <!-- Alternar Áudio do PC + Botão Parar Transmissão (>= 48dp cada) -->
        <div style="display:grid;grid-template-columns:1fr 1.08fr;gap:6px;height:48px;align-items:center;">
          <button class="action-btn-48">
            <span class="vis-pill content-cell" style="width:100%;height:35px;border-radius:11px;font-size:9.6px;font-weight:700;">
              ${ico('volumeOn', 14)} Som TV: Ativo
            </span>
          </button>
          <button class="action-btn-48" onclick="goScenario('tela-janela')">
            <span class="vis-pill" style="width:100%;height:35px;border-radius:11px;font-size:9.6px;font-weight:800;background:var(--cast-err-bg);border:1.5px solid var(--cast-err-border);color:var(--cast-err-fg);">
              ${ico('close', 13)} Parar transmissão
            </span>
          </button>
        </div>
      </section>

      <!-- 3. PONTO DE ENTRADA RETRATO (PortraitStatusControlCard • Inativo vs Transmitindo • 100% Opaco) -->
      <section class="content-card" aria-label="Ponto de Entrada Botão Cast no Modo Retrato" style="padding:8px 10px;border-radius:18px;display:flex;flex-direction:column;gap:5px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;font-size:8.5px;font-weight:800;letter-spacing:0.04em;color:var(--text-2);white-space:nowrap;">
          <span>BOTÃO CAST NO RETRATO (IDLE VS. ATIVO)</span>
          <span style="color:var(--status-on);">● ≥ 48dp</span>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;height:48px;align-items:center;">
          <button class="action-btn-48" onclick="goScenario('tv-cast-sheet')">
            <span class="vis-pill content-cell" style="width:100%;height:36px;border-radius:12px;font-size:9.6px;font-weight:700;">
              ${ico('cast', 14)} Transmitir TV
            </span>
          </button>
          <button class="action-btn-48" onclick="goScenario('tv-cast-sheet')">
            <span class="vis-pill content-cell" style="width:100%;height:36px;border-radius:12px;font-size:9.6px;font-weight:800;color:var(--status-on);border:1.5px solid var(--status-on);">
              ${ico('castConnected', 14)} ● TV Ativa
            </span>
          </button>
        </div>

        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;height:48px;align-items:center;">
          <button class="action-btn-48" onclick="goScenario('tela-paisagem')">
            <span class="vis-pill primary" style="width:100%;height:34px;border-radius:11px;font-size:9.3px;font-weight:700;">
              ${ico('fullscreen', 13)} Cheia
            </span>
          </button>
          <button class="action-btn-48" onclick="goScenario('v060-private-listening')">
            <span class="vis-pill content-cell" style="width:100%;height:34px;border-radius:11px;font-size:9.3px;font-weight:700;">
              ${ico('headphones', 13)} Escuta
            </span>
          </button>
          <button class="action-btn-48" onclick="goScenario('v070-audio-mixer')">
            <span class="vis-pill content-cell" style="width:100%;height:34px;border-radius:11px;font-size:9.3px;font-weight:700;">
              ${ico('sliders', 13)} Mixer
            </span>
          </button>
        </div>
      </section>
    </div>
  `;
}

function renderTvCastSheet() {
  return `
    <div class="tab-body morph-in" style="padding:2px 12px 6px;display:flex;flex-direction:column;justify-content:flex-end;gap:8px;">
      <!-- Fundo esmaecido da Aba Tela sob o Bottom Sheet -->
      <div class="content-card" aria-hidden="true" style="padding:9px 11px;border-radius:16px;opacity:0.78;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-shrink:0;">
        <div style="display:flex;align-items:center;gap:7px;">
          <span class="status-dot"></span>
          <span style="font-size:10.3px;font-weight:700;color:var(--text-1);">Aba Tela • Monitor PC 1 • Ao vivo</span>
        </div>
        <span style="font-size:8.6px;font-weight:700;color:var(--text-2);">Modo PC</span>
      </div>

      <!-- FOLHA FLUTUANTE "TRANSMITIR PARA TV" (TvCastSheetDialog • GlassVariant.REGULAR + Alça 36x4dp + Interno 100% Opaco) -->
      <section class="glass-regular elevated" role="dialog" aria-label="Transmitir tela do PC para TV" style="border-radius:24px;padding:7px 10px 10px;display:flex;flex-direction:column;justify-content:flex-start;gap:6px;flex-shrink:0;">
        <!-- Alça Superior de Arraste Padronizada (36dp x 4dp • Swipe-to-dismiss 1:1) -->
        <div aria-hidden="true" style="width:36px;height:4px;border-radius:999px;background:var(--text-3);opacity:0.68;margin:1px auto 0;flex-shrink:0;"></div>

        <!-- Cabeçalho da Folha (Atualizar + Fechar >= 48dp) -->
        <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;height:48px;">
          <div style="min-width:0;flex:1;">
            <div style="font-size:8.4px;font-weight:800;letter-spacing:0.04em;color:var(--status-on);white-space:nowrap;">MODO PC • TRANSMITIR TELA NA REDE LOCAL</div>
            <div style="font-size:12.4px;font-weight:800;color:var(--text-1);white-space:nowrap;">Transmitir para TV • Cast to TV</div>
          </div>
          <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
            <button class="float-close-btn" aria-label="Atualizar lista de TVs" onclick="goScenario('tv-cast-states')">
              <span class="float-close-vis content-cell">${ico('refresh', 14)}</span>
            </button>
            <button class="float-close-btn" aria-label="Fechar Transmitir para TV" onclick="goScenario('tv-cast-active')">
              <span class="float-close-vis content-cell">${ico('close', 14)}</span>
            </button>
          </div>
        </div>

        <!-- 1. CARD OPACO DE OPÇÕES DE CAST (Monitor + Qualidade + Áudio do PC • Zero Vidro) -->
        <div class="content-card" style="padding:7px 8px;border-radius:15px;display:flex;flex-direction:column;gap:3px;">
          <div style="display:flex;align-items:center;justify-content:space-between;font-size:8.3px;font-weight:800;letter-spacing:0.04em;color:var(--text-2);white-space:nowrap;">
            <span>OPÇÕES DO STREAM (100% OPACO)</span>
            <span>Padrão: 720p30 • Som ON</span>
          </div>

          <!-- Monitor (quando múltiplos monitores) -->
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;height:48px;align-items:center;" role="group" aria-label="Selecionar monitor do PC">
            <button class="action-btn-48">
              <span class="vis-pill primary" style="width:100%;height:32px;border-radius:10px;font-size:9.3px;font-weight:800;">Monitor PC 1 ●</span>
            </button>
            <button class="action-btn-48">
              <span class="vis-pill content-cell" style="width:100%;height:32px;border-radius:10px;font-size:9.3px;font-weight:700;">Monitor TV 2</span>
            </button>
          </div>

          <!-- Perfis de Qualidade Reais (720p30 padrão | 1080p30 | 1080p60) -->
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px;height:48px;align-items:center;" role="group" aria-label="Qualidade do stream Cast">
            <button class="action-btn-48">
              <span class="vis-pill primary" style="width:100%;height:32px;border-radius:10px;font-size:9.2px;font-weight:800;">720p • 30 ●</span>
            </button>
            <button class="action-btn-48">
              <span class="vis-pill content-cell" style="width:100%;height:32px;border-radius:10px;font-size:9.2px;font-weight:700;">1080p • 30</span>
            </button>
            <button class="action-btn-48">
              <span class="vis-pill content-cell" style="width:100%;height:32px;border-radius:10px;font-size:9.2px;font-weight:700;">1080p • 60</span>
            </button>
          </div>

          <!-- Toggle Áudio do PC (audioEnabled, padrão ligado) -->
          <div class="content-cell" style="min-height:48px;padding:1px 4px 1px 9px;border-radius:11px;display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <div style="min-width:0;flex:1;">
              <div style="font-size:9.8px;font-weight:800;color:var(--text-1);white-space:nowrap;">Áudio do PC na TV • Stream PC audio</div>
              <div style="font-size:8.4px;color:var(--text-2);white-space:nowrap;">Envia o som do Windows junto com a tela</div>
            </div>
            <button class="action-btn-48" aria-label="Alternar Áudio do PC na TV" style="padding:0 4px;">
              <div class="nuvio-switch on"><div class="nuvio-switch-knob"></div></div>
            </button>
          </div>
        </div>

        <!-- 2. LISTA 100% OPACA DE TVS DESCOBERTAS + NAVEGADOR DA TV (/tv) -->
        <div style="display:flex;flex-direction:column;gap:5px;">
          <div style="display:flex;align-items:center;justify-content:space-between;padding:0 2px;white-space:nowrap;">
            <span style="font-size:8.4px;font-weight:800;letter-spacing:0.04em;color:var(--text-2);">TVS DISPONÍVEIS NO WI-FI • AVAILABLE TVS</span>
            <span style="font-size:8.4px;font-weight:700;color:var(--status-on);">3 encontradas</span>
          </div>

          <!-- Alvo 1: Panasonic DLNA -->
          <button class="track-item-btn content-cell" style="min-height:48px;padding:5px 9px;border-radius:12px;" onclick="goScenario('tv-cast-active')">
            <div style="display:flex;align-items:center;justify-content:space-between;width:100%;gap:6px;">
              <span style="display:inline-flex;align-items:center;gap:6px;font-size:10.3px;font-weight:800;color:var(--text-1);white-space:nowrap;">
                ${ico('tv', 14)} Panasonic Viera 55"
              </span>
              <span class="s-badge" style="font-size:8.3px;">DLNA • 192.0.2.24</span>
            </div>
          </button>

          <!-- Alvo 2: Chromecast -->
          <button class="track-item-btn content-cell" style="min-height:48px;padding:5px 9px;border-radius:12px;" onclick="goScenario('tv-cast-active')">
            <div style="display:flex;align-items:center;justify-content:space-between;width:100%;gap:6px;">
              <span style="display:inline-flex;align-items:center;gap:6px;font-size:10.3px;font-weight:800;color:var(--text-1);white-space:nowrap;">
                ${ico('cast', 14)} Chromecast Sala
              </span>
              <span class="s-badge" style="font-size:8.3px;">CAST • 192.0.2.31</span>
            </div>
          </button>

          <!-- Alvo 3 (Sempre Disponível): Navegador da TV (protocol == "web") com URL LAN copiável -->
          <div class="content-card" style="padding:7px 8px;border-radius:13px;border:1.5px solid var(--status-on);display:flex;flex-direction:column;gap:4px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <div style="min-width:0;">
                <div style="font-size:10.2px;font-weight:800;color:var(--text-1);white-space:nowrap;">Navegador da TV • TV Browser (/tv)</div>
                <div style="font-size:8.4px;color:var(--text-2);white-space:nowrap;">Abra este endereço no browser da Smart TV:</div>
              </div>
              <span style="font-size:8.2px;font-weight:800;color:var(--status-on);white-space:nowrap;">● Web LAN</span>
            </div>

            <div style="display:grid;grid-template-columns:1.3fr 0.85fr 0.85fr;gap:4px;height:48px;align-items:center;">
              <div class="content-cell" style="height:34px;border-radius:9px;padding:0 7px;display:flex;align-items:center;font-size:9px;font-weight:800;color:var(--text-1);white-space:nowrap;">
                http://192.0.2.10:8787/tv
              </div>
              <button class="action-btn-48" aria-label="Copiar URL http://192.0.2.10:8787/tv">
                <span class="vis-pill content-cell" style="width:100%;height:34px;border-radius:9px;padding:0 5px;font-size:9px;font-weight:700;">
                  ${ico('copy', 12)} Copiar
                </span>
              </button>
              <button class="action-btn-48" onclick="goScenario('tv-cast-active')" aria-label="Iniciar transmissão no Navegador da TV">
                <span class="vis-pill primary" style="width:100%;height:34px;border-radius:9px;padding:0 5px;font-size:9px;font-weight:800;">
                  Iniciar /tv
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  `;
}

function renderTvCastStates() {
  return `
    <div class="tab-body morph-in" style="padding:2px 12px 6px;display:flex;flex-direction:column;justify-content:center;gap:10px;">
      <!-- 1. ESTADO BUSCANDO / INICIANDO (loading & starting • Estático em ?rm=1) -->
      <section class="glass-regular elevated" aria-label="Estado Buscando TVs no Wi-Fi" style="border-radius:20px;padding:8px 10px;display:flex;flex-direction:column;gap:5px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;font-size:8.4px;font-weight:800;letter-spacing:0.04em;color:var(--status-warn);white-space:nowrap;">
          <span>1. BUSCANDO NO WI-FI (LOADING / STARTING)</span>
          <span>Estático ?rm=1</span>
        </div>
        <div class="content-card" style="padding:6px 9px;border-radius:13px;display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:56px;">
          <div style="min-width:0;flex:1;">
            <div style="font-size:10px;font-weight:800;color:var(--text-1);white-space:nowrap;">● Procurando TVs DLNA e Chromecast…</div>
            <div style="font-size:8.5px;color:var(--text-2);white-space:nowrap;">EN: Searching Wi-Fi… (/tv já disponível abaixo)</div>
          </div>
          <button class="action-btn-48" style="min-width:74px;" onclick="goScenario('tv-cast-sheet')">
            <span class="vis-pill content-cell" style="height:33px;border-radius:9px;padding:0 8px;font-size:9px;font-weight:700;">Cancelar</span>
          </button>
        </div>
      </section>

      <!-- 2. ESTADO VAZIO (Zero DLNA/Chromecast • Mantém Navegador da TV /tv disponível) -->
      <section class="glass-regular elevated" aria-label="Estado Vazio mantendo Navegador da TV" style="border-radius:20px;padding:8px 10px;display:flex;flex-direction:column;gap:6px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;font-size:8.4px;font-weight:800;letter-spacing:0.04em;color:var(--text-2);white-space:nowrap;">
          <span>2. LISTA VAZIA (SEM DLNA / CHROMECAST)</span>
          <span style="color:var(--status-on);">Mantém /tv ativo</span>
        </div>

        <div class="content-card" style="padding:6px 9px;border-radius:13px;display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <div style="min-width:0;flex:1;">
            <div style="font-size:9.9px;font-weight:800;color:var(--text-1);white-space:nowrap;">Nenhuma TV DLNA ou Chromecast</div>
            <div style="font-size:8.4px;color:var(--text-2);white-space:nowrap;">EN: No DLNA/Chromecast found • Use /tv below</div>
          </div>
          <button class="action-btn-48" style="min-width:74px;">
            <span class="vis-pill content-cell" style="height:33px;border-radius:9px;padding:0 7px;font-size:9px;font-weight:700;">${ico('refresh', 12)} Buscar</span>
          </button>
        </div>

        <!-- Alvo Navegador da TV preservado mesmo quando lista automática vem vazia -->
        <div class="content-card" style="padding:7px 8px;border-radius:13px;border:1px solid var(--status-on);display:flex;flex-direction:column;gap:4px;">
          <div style="display:flex;align-items:center;justify-content:space-between;white-space:nowrap;">
            <span style="font-size:9.7px;font-weight:800;color:var(--text-1);">Navegador da TV • Sempre disponível</span>
            <span style="font-size:8.2px;font-weight:800;color:var(--status-on);">web:lan</span>
          </div>
          <div style="display:grid;grid-template-columns:1.3fr 0.85fr 0.85fr;gap:4px;height:48px;align-items:center;">
            <div class="content-cell" style="height:34px;border-radius:9px;padding:0 7px;display:flex;align-items:center;font-size:9px;font-weight:800;color:var(--text-1);white-space:nowrap;">
              http://192.0.2.10:8787/tv
            </div>
            <button class="action-btn-48" aria-label="Copiar URL da TV no estado vazio">
              <span class="vis-pill content-cell" style="width:100%;height:34px;border-radius:9px;padding:0 5px;font-size:9px;font-weight:700;">${ico('copy', 12)} Copiar</span>
            </button>
            <button class="action-btn-48" onclick="goScenario('tv-cast-active')">
              <span class="vis-pill primary" style="width:100%;height:34px;border-radius:9px;padding:0 5px;font-size:9px;font-weight:800;">Iniciar /tv</span>
            </button>
          </div>
        </div>
      </section>

      <!-- 3. ESTADO DE ERRO (cast_status == "error" com detail legível) -->
      <section class="glass-regular elevated" aria-label="Estado de Erro do TV Cast" style="border-radius:20px;padding:8px 10px 9px;display:flex;flex-direction:column;gap:6px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;font-size:8.4px;font-weight:800;letter-spacing:0.04em;color:var(--cast-err-fg);white-space:nowrap;">
          <span>3. ESTADO DE ERRO (CAST_STATUS == "ERROR")</span>
          <span>Detail legível</span>
        </div>

        <div class="content-card" style="padding:8px 9px;border-radius:14px;border:1.5px solid var(--cast-err-border);display:flex;flex-direction:column;gap:5px;">
          <div style="font-size:10.2px;font-weight:800;color:var(--cast-err-fg);white-space:nowrap;">Não foi possível transmitir para a TV</div>
          <div style="font-size:8.8px;color:var(--text-2);line-height:1.32;">
            A TV Panasonic Viera (192.0.2.24) recusou a conexão DLNA ou está em outra rede Wi-Fi.
          </div>
          <div style="display:grid;grid-template-columns:1fr 1.08fr;gap:6px;height:48px;align-items:center;">
            <button class="action-btn-48" onclick="goScenario('tv-cast-sheet')">
              <span class="vis-pill content-cell" style="width:100%;height:35px;border-radius:10px;font-size:9.3px;font-weight:700;">
                ${ico('refresh', 13)} Tentar de novo
              </span>
            </button>
            <button class="action-btn-48" onclick="goScenario('tv-cast-sheet')">
              <span class="vis-pill primary" style="width:100%;height:35px;border-radius:10px;font-size:9.3px;font-weight:800;">
                Usar Navegador /tv
              </span>
            </button>
          </div>
        </div>
      </section>
    </div>
  `;
}

function renderV070AudioMixer() {
  const apps = [
    { name: 'Nuvio HTPC', sub: 'Player Principal • 48 kHz', pct: 100, muted: false },
    { name: 'Google Chrome', sub: 'Abas do navegador (2)', pct: 78, muted: false },
    { name: 'Spotify', sub: 'Música em segundo plano', pct: 54, muted: false },
    { name: 'Discord', sub: 'Canal de voz • Silenciado', pct: 0, muted: true }
  ];

  return `
    <div class="tab-body morph-in" style="padding:0 12px 6px;display:flex;flex-direction:column;justify-content:space-between;gap:5px;">
      <!-- 1. GATILHO NO MODO PC (Trackpad / Tela / Mais PC) >= 48dp -->
      <section class="content-card" aria-label="Gatilho Mixer de Áudio no Modo PC" style="padding:5px 9px;border-radius:16px;display:flex;flex-direction:column;gap:2px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;font-size:8.6px;font-weight:800;letter-spacing:0.04em;color:var(--text-2);">
          <span>1. MODO PC (TRACKPAD / TELA / MAIS PC) • GATILHO MIXER</span>
          <span style="color:var(--status-on);">● Exclusivo Modo PC</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1.15fr;gap:5px;height:48px;align-items:center;">
          <button class="action-btn-48" onclick="goScenario('tela-janela')">
            <span class="vis-pill content-cell" style="width:100%;height:32px;border-radius:10px;font-size:9.6px;font-weight:700;">
              ${ico('volumeOn', 13)} Som PC
            </span>
          </button>
          <button class="action-btn-48" onclick="goScenario('v060-private-listening')">
            <span class="vis-pill content-cell" style="width:100%;height:32px;border-radius:10px;font-size:9.6px;font-weight:700;">
              ${ico('headphones', 13)} Escuta
            </span>
          </button>
          <button class="action-btn-48">
            <span class="vis-pill primary" style="width:100%;height:32px;border-radius:10px;font-size:9.8px;font-weight:800;">
              ${ico('sliders', 13)} Mixer: Ativo
            </span>
          </button>
        </div>
      </section>

      <!-- 2. FOLHA FLUTUANTE "MIXER DE ÁUDIO" (GlassVariant.REGULAR + Alça 36x4dp + Conteúdo 100% Opaco) -->
      <section class="glass-regular elevated" role="dialog" aria-label="Folha Flutuante Mixer de Áudio do Windows" style="border-radius:24px;padding:7px 10px 9px;display:flex;flex-direction:column;gap:5px;flex-shrink:0;">
        <!-- Alça Superior de Arraste Padronizada (36dp x 4dp • Swipe-to-dismiss 1:1) -->
        <div aria-hidden="true" style="width:36px;height:4px;border-radius:999px;background:var(--text-3);opacity:0.68;margin:2px auto 1px;flex-shrink:0;"></div>

        <!-- Cabeçalho da Folha -->
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;height:48px;">
          <div style="min-width:0;">
            <div style="font-size:8.6px;font-weight:800;letter-spacing:0.05em;color:var(--ctx-player);">MODO PC • ÁUDIO DO WINDOWS (ARRASTE 1:1)</div>
            <div style="font-size:12.5px;font-weight:800;color:var(--text-1);white-space:nowrap;">Mixer de Áudio • Audio Mixer</div>
            <div style="font-size:8.9px;color:var(--text-2);white-space:nowrap;">Troca de saída e volume por aplicativo (100% opaco)</div>
          </div>
          <button class="float-close-btn" aria-label="Fechar Mixer de Áudio" onclick="goScenario('tela-janela')">
            <span class="float-close-vis content-cell">${ico('close', 14)}</span>
          </button>
        </div>

        <!-- SELETOR DE SAÍDA DE ÁUDIO (Card Interno 100% Opaco ContentCardSurface) -->
        <div class="content-card" style="padding:6px 8px;border-radius:14px;display:flex;flex-direction:column;gap:3px;">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span style="font-size:8.5px;font-weight:800;letter-spacing:0.04em;color:var(--text-2);">SAÍDA DE ÁUDIO • OUTPUT DEVICE</span>
            <span class="s-badge" style="color:var(--status-on);border-color:rgba(52,211,153,0.4);font-size:8.3px;">● TV HDMI Ativo</span>
          </div>
          <div style="display:grid;grid-template-columns:1.18fr 1.12fr 1fr;gap:4px;height:48px;align-items:center;">
            <button class="action-btn-48">
              <span class="vis-pill content-cell" style="width:100%;height:33px;border-radius:10px;padding:0 5px;font-size:9.3px;font-weight:800;color:var(--status-on);border:1.5px solid var(--status-on);">
                ● TV HDMI (Ativo)
              </span>
            </button>
            <button class="action-btn-48">
              <span class="vis-pill content-cell" style="width:100%;height:33px;border-radius:10px;padding:0 5px;font-size:9.3px;font-weight:700;">
                Fone Bluetooth
              </span>
            </button>
            <button class="action-btn-48">
              <span class="vis-pill content-cell" style="width:100%;height:33px;border-radius:10px;padding:0 5px;font-size:9.3px;font-weight:700;">
                Alto-falantes
              </span>
            </button>
          </div>
        </div>

        <!-- LISTA DE APLICATIVOS TOCANDO SOM (100% Opaca ContentCellSurface • Zero Vidro) -->
        <div style="display:flex;flex-direction:column;gap:4px;">
          ${apps.map(app => `
            <div class="content-cell" style="min-height:50px;padding:1px 8px 1px 3px;border-radius:13px;display:flex;align-items:center;gap:6px;${app.muted ? 'border-color:rgba(251,191,36,0.38);' : ''}">
              <button class="action-btn-48" aria-label="${app.muted ? 'Ativar som de ' : 'Silenciar '}${app.name}">
                <span class="vis-pill content-card" style="width:34px;height:34px;border-radius:10px;padding:0;${app.muted ? 'color:var(--status-warn);border-color:rgba(251,191,36,0.45);' : 'color:var(--text-1);'}">
                  ${ico(app.muted ? 'mute' : 'volumeOn', 15)}
                </span>
              </button>
              <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;padding-right:2px;">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
                  <span style="font-size:10.3px;font-weight:800;color:var(--text-1);white-space:nowrap;">${app.name} <span style="font-weight:600;font-size:8.8px;color:var(--text-2);">• ${app.sub}</span></span>
                  <span style="font-size:9.5px;font-weight:800;font-variant-numeric:tabular-nums;color:${app.muted ? 'var(--status-warn)' : 'var(--ctx-player)'};white-space:nowrap;">
                    ${app.muted ? 'Mudo • 0%' : `${app.pct}%`}
                  </span>
                </div>
                <!-- Slider de Volume Opaco com Thumb Circular -->
                <div style="position:relative;height:6px;border-radius:999px;background:var(--content-card);display:flex;align-items:center;">
                  <div style="width:${app.pct}%;height:100%;border-radius:999px;background:${app.muted ? 'var(--status-warn)' : 'var(--ctx-player)'};"></div>
                  <span style="position:absolute;left:clamp(0px, calc(${app.pct}% - 6px), calc(100% - 12px));width:12px;height:12px;border-radius:50%;background:var(--text-1);border:2px solid var(--content-card);box-shadow:0 1px 3px rgba(0,0,0,0.4);"></span>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </section>
    </div>
  `;
}

function renderV070CallAndSleep() {
  return `
    <div class="tab-body morph-in" style="padding:0 12px 6px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">
      <!-- 1. EM AJUSTES (SettingsScreen.kt): Card 100% Opaco Pausa Automática em Chamadas Telefônicas -->
      <section class="content-card" aria-label="Pausa Automática em Ligação em Ajustes" style="padding:7px 9px;border-radius:19px;display:flex;flex-direction:column;gap:4px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span style="font-size:8.6px;font-weight:800;letter-spacing:0.04em;color:var(--text-2);">1. AJUSTES &gt; CHAMADAS TELEFÔNICAS (100% OPACO)</span>
          <span class="s-badge" style="font-size:8.3px;">Padrão: Desligado</span>
        </div>

        <!-- Toggle Principal: Pausar Nuvio em chamadas telefônicas (Desligado por padrão) -->
        <div class="content-cell" style="min-height:48px;padding:2px 4px 2px 9px;border-radius:12px;display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <div style="min-width:0;flex:1;">
            <div style="font-size:10.2px;font-weight:800;color:var(--text-1);white-space:nowrap;">Pausar Nuvio em chamadas telefônicas</div>
            <div style="font-size:8.7px;color:var(--text-2);white-space:nowrap;">Só pede permissão de chamada se ativado</div>
          </div>
          <button class="action-btn-48" aria-label="Ativar Pausar Nuvio em chamadas telefônicas" style="padding:0 4px;">
            <div class="nuvio-switch">
              <div class="nuvio-switch-knob"></div>
            </div>
          </button>
        </div>

        <!-- Sub-opção: Retomar ao encerrar chamada -->
        <div class="content-cell" style="min-height:48px;padding:2px 4px 2px 9px;border-radius:12px;display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <div style="min-width:0;flex:1;">
            <div style="font-size:10.2px;font-weight:800;color:var(--text-1);white-space:nowrap;">Retomar ao encerrar chamada</div>
            <div style="font-size:8.7px;color:var(--text-2);white-space:nowrap;">EN: Auto-resume playback when phone call ends</div>
          </div>
          <button class="action-btn-48" aria-label="Alternar Retomar ao encerrar chamada" style="padding:0 4px;">
            <div class="nuvio-switch on">
              <div class="nuvio-switch-knob"></div>
            </div>
          </button>
        </div>
      </section>

      <!-- 2. FOLHA "VELOCIDADE & TIMER" DO PLAYER (PlayerSheets.kt • GlassVariant.REGULAR + Fade-Out 60s) -->
      <section class="glass-regular elevated" role="dialog" aria-label="Folha Velocidade e Timer com Fade-Out" style="border-radius:24px;padding:7px 10px 9px;display:flex;flex-direction:column;gap:5px;flex-shrink:0;">
        <!-- Alça Superior de Arraste Padronizada (36dp x 4dp) -->
        <div aria-hidden="true" style="width:36px;height:4px;border-radius:999px;background:var(--text-3);opacity:0.68;margin:2px auto 1px;flex-shrink:0;"></div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;height:48px;">
          <div style="min-width:0;">
            <div style="font-size:8.6px;font-weight:800;letter-spacing:0.05em;color:var(--ctx-player);">2. MODO NUVIO (PLAYERSHEETS) • SLEEP TIMER + FADE-OUT</div>
            <div style="font-size:12.2px;font-weight:800;color:var(--text-1);white-space:nowrap;">Velocidade &amp; Timer • Speed &amp; Sleep</div>
            <div style="font-size:8.8px;color:var(--text-2);white-space:nowrap;">Alça 36×4dp arrastável • Controles internos 100% opacos</div>
          </div>
          <button class="float-close-btn" aria-label="Fechar Velocidade e Timer" onclick="goScenario('remote-player')">
            <span class="float-close-vis content-cell">${ico('close', 14)}</span>
          </button>
        </div>

        <!-- Opções de Sleep Timer: 15m, 30m, 45m, 60m + Fim do Episódio (>= 48dp cada) -->
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;height:48px;align-items:center;">
          ${['15m', '30m ●', '45m', '60m'].map((t, idx) => `
            <button class="action-btn-48">
              <span class="vis-pill ${idx === 1 ? 'primary' : 'content-cell'}" style="width:100%;height:33px;border-radius:10px;font-size:9.8px;font-weight:700;">${t}</span>
            </button>
          `).join('')}
        </div>

        <div style="display:grid;grid-template-columns:1.35fr 0.85fr;gap:5px;height:48px;align-items:center;">
          <button class="action-btn-48">
            <span class="vis-pill content-cell" style="width:100%;height:33px;border-radius:10px;padding:0 6px;font-size:9.5px;font-weight:700;border-color:rgba(196,181,253,0.38);">
              ${ico('timer', 13)} Fim do episódio (S01 E03)
            </span>
          </button>
          <button class="action-btn-48">
            <span class="vis-pill content-cell" style="width:100%;height:33px;border-radius:10px;padding:0 6px;font-size:9.5px;font-weight:700;">
              Desativar Timer
            </span>
          </button>
        </div>

        <!-- NOVO TOGGLE COMPACTO OPACO: Reduzir volume gradualmente (60s) (Fade-Out) -->
        <div class="content-card" style="min-height:50px;padding:2px 4px 2px 10px;border-radius:13px;border:1.5px solid var(--ctx-player);display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <div style="min-width:0;flex:1;">
            <div style="font-size:10px;font-weight:800;color:var(--text-1);white-space:nowrap;">Reduzir volume gradualmente (60s)</div>
            <div style="font-size:8.6px;color:var(--text-2);white-space:nowrap;">Fade-out suave do som no último minuto antes de pausar</div>
          </div>
          <button class="action-btn-48" aria-label="Alternar Reduzir volume gradualmente 60s" style="padding:0 4px;">
            <div class="nuvio-switch on">
              <div class="nuvio-switch-knob"></div>
            </div>
          </button>
        </div>

        <!-- Velocidade de Reprodução (5 botões >= 48dp) -->
        <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:4px;height:48px;align-items:center;">
          ${['0.75x', '1.0x ●', '1.25x', '1.5x', '2.0x'].map((sp, i) => `
            <button class="action-btn-48">
              <span class="vis-pill ${i === 1 ? 'primary' : 'content-cell'}" style="width:100%;height:32px;border-radius:10px;padding:0 2px;font-size:9.4px;font-weight:700;">${sp}</span>
            </button>
          `).join('')}
        </div>
      </section>
    </div>
  `;
}

function renderV070ZoomAndPolish() {
  return `
    <div class="tab-body morph-in" style="padding:0 12px 6px;display:flex;flex-direction:column;justify-content:space-between;gap:5px;">
      <!-- 1. ZOOM COM SEGUIMENTO DO PONTEIRO NA ABA TELA (GlassVariant.CLEAR: 1.8x • Resetar + Seguir cursor) -->
      <section class="content-card" aria-label="Zoom com Seguimento do Ponteiro no Screen Share" style="padding:6px 9px;border-radius:18px;display:flex;flex-direction:column;gap:4px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span style="font-size:8.6px;font-weight:800;letter-spacing:0.04em;color:var(--text-2);">1. ABA TELA (ZOOM &gt; 1.0X) • SEGUIMENTO DO CURSOR</span>
          <span class="s-badge accent" style="font-size:8.3px;">GlassVariant.CLEAR</span>
        </div>

        <!-- Viewport 16:9 Simulada com Zoom 1.8x e Pílulas CLEAR (+35% scrim adaptativo) -->
        <div class="tela-backdrop-light" style="position:relative;height:146px;border-radius:14px;overflow:hidden;border:1px solid var(--content-border);background:linear-gradient(145deg,#1e293b 0%,#334155 48%,#475569 100%);display:flex;flex-direction:column;justify-content:space-between;padding:2px 6px 8px;">
          <!-- Barra de Pílulas Superiores GlassVariant.CLEAR (>= 48dp cada) -->
          <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;height:48px;">
            <div style="display:flex;align-items:center;gap:4px;">
              <button class="action-btn-48" style="min-width:96px;" aria-label="Resetar zoom 1.8x">
                <span class="glass-clear tela-clear-adaptive" style="height:32px;border-radius:999px;padding:0 9px;display:inline-flex;align-items:center;justify-content:center;font-size:9.6px;font-weight:800;">
                  1.8x • Resetar
                </span>
              </button>
              <button class="action-btn-48" style="min-width:124px;" aria-label="Alternar Seguir cursor no zoom">
                <span class="glass-clear tela-clear-adaptive" style="height:32px;border-radius:999px;padding:0 9px;display:inline-flex;align-items:center;justify-content:center;gap:4px;font-size:9.6px;font-weight:800;border-color:rgba(52,211,153,0.75);">
                  ${ico('focus', 13)} Seguir cursor <b style="color:#34d399;">●</b>
                </span>
              </button>
            </div>
            <button class="action-btn-48" style="min-width:64px;" onclick="goScenario('tela-paisagem')" aria-label="Entrar em tela cheia">
              <span class="glass-clear tela-clear-adaptive" style="height:32px;border-radius:999px;padding:0 8px;display:inline-flex;align-items:center;justify-content:center;gap:3px;font-size:9.3px;font-weight:700;">
                ${ico('fullscreen', 12)} Cheia
              </span>
            </button>
          </div>

          <!-- Zona Central Segura (60% da Viewport) Acompanhando o Ponteiro do Mouse -->
          <div style="margin:0 auto;width:236px;height:54px;border-radius:11px;border:1.5px dashed rgba(52,211,153,0.72);background:rgba(9,11,18,0.62);display:flex;align-items:center;justify-content:space-between;padding:0 10px;color:#ffffff;">
            <div style="display:flex;align-items:center;gap:7px;">
              <span style="width:22px;height:22px;border-radius:50%;background:rgba(52,211,153,0.25);border:1.5px solid #34d399;display:flex;align-items:center;justify-content:center;color:#34d399;">
                ${ico('focus', 13)}
              </span>
              <div>
                <div style="font-size:9.6px;font-weight:800;">Ponteiro rastreado (Ativo por padrão)</div>
                <div style="font-size:8.4px;color:#cbd5e1;">Viewport acompanha o cursor suavemente a 60fps</div>
              </div>
            </div>
            <span class="s-badge" style="background:rgba(52,211,153,0.2);color:#34d399;border-color:rgba(52,211,153,0.45);font-size:8.2px;">1.8x</span>
          </div>
        </div>
      </section>

      <!-- 2. POLIMENTO LIQUID GLASS 60FPS: Estados Animados da Pílula Superior (Buscando / Conectando / Conectado) -->
      <section class="content-card" aria-label="Estados Animados da Pílula Superior" style="padding:6px 9px;border-radius:17px;display:flex;flex-direction:column;gap:3px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span style="font-size:8.6px;font-weight:800;letter-spacing:0.04em;color:var(--text-2);">2. PÍLULA SUPERIOR • 3 ESTADOS (BUSCANDO / CONECTANDO / OK)</span>
          <span class="s-badge" style="font-size:8.3px;">Spring 280ms</span>
        </div>
        <div style="display:grid;grid-template-columns:0.95fr 1fr 1.15fr;gap:4px;height:48px;align-items:center;">
          <button class="action-btn-48">
            <span class="vis-pill content-cell" style="width:100%;height:32px;border-radius:999px;padding:0 5px;font-size:8.9px;font-weight:700;color:var(--status-warn);">
              ● Buscando…
            </span>
          </button>
          <button class="action-btn-48">
            <span class="vis-pill content-cell" style="width:100%;height:32px;border-radius:999px;padding:0 5px;font-size:8.9px;font-weight:700;color:var(--status-warn);">
              ● Conectando…
            </span>
          </button>
          <button class="action-btn-48" onclick="goScenario('v060-multi-pc')">
            <span class="vis-pill content-cell" style="width:100%;height:32px;border-radius:999px;padding:0 6px;font-size:9px;font-weight:800;color:var(--status-on);border:1.5px solid var(--status-on);">
              ● PC Sala • 2 ms ▾
            </span>
          </button>
        </div>
      </section>

      <!-- 3. POLIMENTO 60FPS: Feedback Visual do Swipe Pad (Ponto Especular Vetorial vs. Redução de Movimento) -->
      <section class="content-card" aria-label="Feedback Visual do Swipe Pad e Alça de Arraste" style="padding:6px 9px;border-radius:18px;display:flex;flex-direction:column;gap:4px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span style="font-size:8.6px;font-weight:800;letter-spacing:0.04em;color:var(--text-2);">3. SWIPE PAD (PONTO ESPECULAR) &amp; FOLHAS ARRASTÁVEIS 1:1</span>
          <span class="s-badge accent" style="font-size:8.3px;">60fps / RM OK</span>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;align-items:center;">
          <!-- Estado Normal 60fps: Ponto Especular Seguindo o Vetor do Polegar -->
          <button class="glass-regular elevated" onclick="goScenario('v054-swipe-pad')" style="height:102px;border-radius:24px;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:6px;cursor:pointer;font-family:var(--font-ui);">
            <!-- Halo especular deslocado na direção do swipe (Direita) -->
            <span aria-hidden="true" style="position:absolute;right:14px;top:50%;transform:translateY(-50%);width:36px;height:36px;border-radius:50%;background:radial-gradient(circle,rgba(196,181,253,0.42) 0%,transparent 72%);pointer-events:none;"></span>
            <span style="font-size:9.3px;font-weight:800;color:var(--ctx-player);position:relative;z-index:2;">60fps • Vetor Polegar</span>
            <span style="font-size:8.5px;color:var(--text-1);font-weight:700;position:relative;z-index:2;">● ───► Chevron ›</span>
            <span style="font-size:8.2px;color:var(--text-2);position:relative;z-index:2;">Brilho especular segue o dedo</span>
          </button>

          <!-- Estado Redução de Movimento Ativa: Estático sem trilha animada -->
          <button class="glass-regular elevated" onclick="goScenario('v054-swipe-pad')" style="height:102px;border-radius:24px;position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:6px;cursor:pointer;font-family:var(--font-ui);">
            <span style="font-size:9.3px;font-weight:800;color:var(--status-on);position:relative;z-index:2;">Redução de Movimento</span>
            <span style="font-size:8.5px;color:var(--text-1);font-weight:700;position:relative;z-index:2;">[ Chevron › Estático ]</span>
            <span style="font-size:8.2px;color:var(--text-2);position:relative;z-index:2;">Zero animação • Háptica direta</span>
          </button>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;height:48px;align-items:center;">
          <button class="action-btn-48" onclick="goScenario('v070-audio-mixer')">
            <span class="vis-pill content-cell" style="width:100%;height:32px;border-radius:10px;font-size:9.4px;font-weight:700;">
              Ver Alça 36×4dp no Mixer
            </span>
          </button>
          <button class="action-btn-48" onclick="goScenario('v054-swipe-pad')">
            <span class="vis-pill primary" style="width:100%;height:32px;border-radius:10px;font-size:9.4px;font-weight:700;">
              Abrir Swipe Pad Completo
            </span>
          </button>
        </div>
      </section>
    </div>
  `;
}

function renderV060PrivateListening() {
  return `
    <div class="tab-body morph-in" style="padding:0 12px 6px;display:flex;flex-direction:column;justify-content:space-between;gap:5px;">
      <!-- 1. GATILHO NA ABA TELA (MODO PC): Card de Status Retrato com Botão "Escuta Privada" >= 48dp -->
      <section class="content-card" aria-label="Gatilho Escuta Privada na aba Tela" style="padding:6px 9px;border-radius:17px;display:flex;flex-direction:column;gap:3px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;font-size:8.8px;font-weight:800;letter-spacing:0.04em;color:var(--text-2);">
          <span>1. ABA TELA / MAIS PC • GATILHO ESCUTA PRIVADA (≥ 48DP)</span>
          <span style="color:var(--status-on);">● Modo PC Exclusivo</span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1.22fr;gap:6px;height:48px;align-items:center;">
          <button class="action-btn-48" onclick="goScenario('tela-paisagem')">
            <span class="vis-pill content-cell" style="width:100%;height:34px;border-radius:11px;font-size:10.2px;font-weight:700;">
              ${ico('fullscreen', 13)} Abrir Tela Cheia
            </span>
          </button>
          <button class="action-btn-48">
            <span class="vis-pill primary" style="width:100%;height:34px;border-radius:11px;font-size:10.2px;font-weight:700;">
              ${ico('headphones', 14)} Escuta Privada: Ativa
            </span>
          </button>
        </div>
      </section>

      <!-- 2. FOLHA FLUTUANTE "ESCUTA PRIVADA" (GlassVariant.REGULAR + Card Interno 100% Opaco) -->
      <section class="glass-regular elevated" role="dialog" aria-label="Folha Flutuante Escuta Privada" style="border-radius:22px;padding:9px 10px;display:flex;flex-direction:column;gap:5px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;height:48px;">
          <div style="min-width:0;">
            <div style="font-size:8.8px;font-weight:800;letter-spacing:0.05em;color:var(--ctx-player);">2. FOLHA ESCUTA PRIVADA (WASAPI LOOPBACK SEM VÍDEO)</div>
            <div style="font-size:12.5px;font-weight:800;color:var(--text-1);white-space:nowrap;">Escuta Privada • Private Listening</div>
            <div style="font-size:9.3px;color:var(--text-2);white-space:nowrap;">Áudio do PC no fone/celular • Vídeo desligado</div>
          </div>
          <button class="float-close-btn" aria-label="Fechar Escuta Privada" onclick="goScenario('tela-janela')">
            <span class="float-close-vis content-cell">${ico('close', 14)}</span>
          </button>
        </div>

        <!-- Faixa dos 3 Estados de Status (Conectando... / Ativa • PC Sala • 12 ms / Sem áudio) >= 48dp -->
        <div style="display:grid;grid-template-columns:0.88fr 1.42fr 0.85fr;gap:4px;height:48px;align-items:center;" role="group" aria-label="Estados de status da Escuta Privada">
          <button class="action-btn-48">
            <span class="vis-pill content-cell" style="width:100%;height:30px;border-radius:999px;padding:0 5px;font-size:9.2px;font-weight:700;color:var(--status-warn);">Conectando…</span>
          </button>
          <button class="action-btn-48">
            <span class="vis-pill content-cell" style="width:100%;height:30px;border-radius:999px;padding:0 6px;font-size:9.5px;font-weight:800;color:var(--status-on);border:1.5px solid var(--status-on);">● Ativa • PC Sala • 12 ms</span>
          </button>
          <button class="action-btn-48">
            <span class="vis-pill content-cell" style="width:100%;height:30px;border-radius:999px;padding:0 5px;font-size:9.2px;font-weight:700;color:var(--text-2);">Sem áudio</span>
          </button>
        </div>

        <!-- Card Interno 100% Opaco (ContentCardSurface — ZERO vidro dentro de vidro) -->
        <div class="content-card" style="padding:7px 9px;border-radius:15px;display:flex;flex-direction:column;gap:5px;">
          <!-- Indicador Visual Discreto de Áudio (Estático com redução de movimento ativa) -->
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div style="display:flex;align-items:center;gap:7px;min-width:0;">
              <div class="content-cell" style="width:32px;height:32px;border-radius:9px;display:flex;align-items:center;justify-content:center;color:var(--status-on);flex-shrink:0;">
                ${ico('headphones', 16)}
              </div>
              <div style="min-width:0;">
                <div style="font-size:10.5px;font-weight:800;color:var(--text-1);white-space:nowrap;">Fone / Alto-falante • Opus 48 kHz</div>
                <div style="font-size:8.8px;color:var(--text-2);white-space:nowrap;">Estático c/ Redução de Movimento</div>
              </div>
            </div>
            <!-- 5 Barras Estáticas + Badge Textual (Acessível sem depender de animação) -->
            <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;" aria-label="Nível de áudio ativo">
              <div style="display:flex;align-items:flex-end;gap:2.5px;height:20px;">
                <span style="width:3.5px;height:10px;border-radius:2px;background:var(--status-on);"></span>
                <span style="width:3.5px;height:18px;border-radius:2px;background:var(--status-on);"></span>
                <span style="width:3.5px;height:13px;border-radius:2px;background:var(--status-on);"></span>
                <span style="width:3.5px;height:20px;border-radius:2px;background:var(--status-on);"></span>
                <span style="width:3.5px;height:12px;border-radius:2px;background:var(--status-on);"></span>
              </div>
              <span class="s-badge" style="color:var(--status-on);font-size:8.5px;padding:1.5px 5px;">ATIVO</span>
            </div>
          </div>

          <!-- Aviso de Tela Apagada (ContentCellSurface 100% opaco) -->
          <div class="content-cell" style="padding:5px 8px;border-radius:10px;display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <span style="font-size:9.8px;font-weight:700;color:var(--text-1);display:inline-flex;align-items:center;gap:5px;white-space:nowrap;">
              ${ico('lock', 13)} Continua tocando com a tela apagada
            </span>
            <span style="font-size:8.8px;font-weight:600;color:var(--text-3);white-space:nowrap;">Screen-off OK</span>
          </div>

          <!-- Controles de Mudo PC, Vol - e Vol + (>= 48dp cada) + Indicador de Volume 78% -->
          <div style="display:grid;grid-template-columns:1.15fr 0.88fr 0.88fr 0.72fr;gap:4px;height:48px;align-items:center;">
            <button class="action-btn-48">
              <span class="vis-pill content-cell" style="width:100%;height:34px;border-radius:10px;padding:0 4px;font-size:9.8px;font-weight:700;">
                ${ico('mute', 13)} Mudo PC
              </span>
            </button>
            <button class="action-btn-48">
              <span class="vis-pill content-cell" style="width:100%;height:34px;border-radius:10px;padding:0 4px;font-size:10px;font-weight:700;">
                ${ico('minus', 13)} Vol −
              </span>
            </button>
            <button class="action-btn-48">
              <span class="vis-pill content-cell" style="width:100%;height:34px;border-radius:10px;padding:0 4px;font-size:10px;font-weight:700;">
                ${ico('plus', 13)} Vol +
              </span>
            </button>
            <div class="content-cell" style="height:34px;border-radius:10px;padding:0 6px;display:flex;flex-direction:column;justify-content:center;gap:3px;">
              <div style="display:flex;justify-content:space-between;font-size:8.5px;font-weight:800;color:var(--text-1);">
                <span>VOL</span><span>78%</span>
              </div>
              <div style="height:3.5px;border-radius:999px;background:var(--content-card);overflow:hidden;">
                <div style="width:78%;height:100%;background:var(--ctx-player);"></div>
              </div>
            </div>
          </div>
        </div>

        <!-- Botão Principal Encerrar Escuta Privada (>= 48dp) -->
        <button class="action-btn-48" style="width:100%;" onclick="goScenario('tela-janela')">
          <span class="vis-pill" style="width:100%;height:36px;border-radius:12px;font-size:10.8px;font-weight:800;background:rgba(248,113,113,0.16);border:1.5px solid var(--status-err);color:var(--status-err);">
            ${ico('close', 13)} Encerrar Escuta Privada / Stop Private Audio
          </span>
        </button>
      </section>

      <!-- 3. REFERÊNCIA VISUAL DA NOTIFICAÇÃO PERSISTENTE DO ANDROID (ForegroundService) -->
      <section class="content-card" aria-label="Notificação Persistente do Android para Escuta Privada" style="padding:6px 9px;border-radius:18px;border:1px solid var(--ctx-player);display:flex;flex-direction:column;gap:3px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;font-size:8.8px;font-weight:800;letter-spacing:0.04em;color:var(--ctx-player);">
          <span>3. NOTIFICAÇÃO PERSISTENTE ANDROID (FOREGROUND SERVICE)</span>
          <span style="color:var(--text-2);">Tela bloqueada</span>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:48px;">
          <div style="display:flex;align-items:center;gap:7px;min-width:0;flex:1;">
            <div style="width:28px;height:28px;border-radius:8px;overflow:hidden;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
              ${renderBrandIconSvg('1', 28, false)}
            </div>
            <div style="min-width:0;">
              <div style="font-size:10.5px;font-weight:800;color:var(--text-1);white-space:nowrap;">Escuta Privada • PC Sala</div>
              <div style="font-size:9px;color:var(--text-2);white-space:nowrap;">● 12 ms • Áudio ativo c/ tela apagada</div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:4px;flex-shrink:0;">
            <button class="action-btn-48" style="min-width:58px;">
              <span class="vis-pill content-cell" style="width:100%;height:32px;border-radius:10px;padding:0 8px;font-size:9.8px;font-weight:700;">Mudo</span>
            </button>
            <button class="action-btn-48" style="min-width:58px;" onclick="goScenario('tela-janela')">
              <span class="vis-pill" style="width:100%;height:32px;border-radius:10px;padding:0 8px;font-size:9.8px;font-weight:700;background:rgba(248,113,113,0.16);border:1px solid var(--status-err);color:var(--status-err);">Parar</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  `;
}

function renderV060SharePc() {
  return `
    <div class="tab-body morph-in" style="padding:0 12px 6px;display:flex;flex-direction:column;justify-content:space-between;gap:5px;">
      <!-- FOLHA FLUTUANTE "ENVIAR PARA O PC" (GlassVariant.REGULAR sobre app de origem) -->
      <section class="glass-regular elevated" role="dialog" aria-label="Folha Flutuante Enviar para o PC" style="border-radius:22px;padding:9px 10px;display:flex;flex-direction:column;gap:5px;flex-shrink:0;">
        <!-- Cabeçalho com Seletor/Badge do PC Alvo (PC Sala • Wi-Fi ▾) >= 48dp -->
        <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;height:48px;">
          <div style="display:flex;align-items:center;gap:7px;min-width:0;">
            <div style="width:30px;height:30px;border-radius:9px;overflow:hidden;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
              ${renderBrandIconSvg('1', 30, false)}
            </div>
            <div style="min-width:0;">
              <div style="font-size:8.5px;font-weight:800;letter-spacing:0.04em;color:var(--ctx-player);">ANDROID SHARE • MODO PC</div>
              <div style="font-size:12px;font-weight:800;color:var(--text-1);white-space:nowrap;">Enviar para o PC</div>
            </div>
          </div>

          <div style="display:flex;align-items:center;gap:3px;flex-shrink:0;">
            <button class="action-btn-48" style="min-width:110px;" onclick="goScenario('v060-multi-pc')" aria-label="Selecionar computador alvo">
              <span class="vis-pill content-cell" style="width:100%;height:32px;border-radius:999px;padding:0 8px;font-size:9.5px;font-weight:700;color:var(--status-on);border-color:rgba(52,211,153,0.38);">
                ● PC Sala • Wi-Fi ▾
              </span>
            </button>
            <button class="float-close-btn" aria-label="Fechar Enviar para o PC" onclick="goScenario('tela-janela')">
              <span class="float-close-vis content-cell">${ico('close', 14)}</span>
            </button>
          </div>
        </div>

        <!-- PAYLOADS 1 & 2: Card 100% Opaco para Link (URL) e Texto Simples -->
        <div class="content-card" style="padding:7px 9px;border-radius:14px;display:flex;flex-direction:column;gap:4px;">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span style="font-size:8.8px;font-weight:800;letter-spacing:0.04em;color:var(--text-2);">1. LINK (URL) &amp; 2. TEXTO SIMPLES (100% OPACO)</span>
            <span class="s-badge accent" style="font-size:8.5px;">LAN / Remoto</span>
          </div>
          <div class="content-cell" style="padding:4px 8px;border-radius:9px;display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <span style="font-size:9.6px;font-weight:700;color:var(--text-1);white-space:nowrap;">https://nuvio.app/releases/v0.6.0</span>
            <span style="font-size:8.8px;color:var(--text-3);font-weight:600;white-space:nowrap;">URL / Texto</span>
          </div>
          <!-- Ações de Link e Texto (>= 48dp cada) -->
          <div style="display:grid;grid-template-columns:1.28fr 0.96fr 0.96fr;gap:4px;height:48px;align-items:center;">
            <button class="action-btn-48">
              <span class="vis-pill primary" style="width:100%;height:34px;border-radius:10px;padding:0 4px;font-size:9.3px;font-weight:700;">Abrir no navegador</span>
            </button>
            <button class="action-btn-48">
              <span class="vis-pill content-cell" style="width:100%;height:34px;border-radius:10px;padding:0 4px;font-size:9.3px;font-weight:700;">Copiar link PC</span>
            </button>
            <button class="action-btn-48">
              <span class="vis-pill content-cell" style="width:100%;height:34px;border-radius:10px;padding:0 4px;font-size:9.3px;font-weight:700;">Texto → Área PC</span>
            </button>
          </div>
        </div>

        <!-- PAYLOAD 3: Card 100% Opaco para Foto / PDF / Arquivo (LAN_ONLY, limite 50 MB) com Progresso e Sucesso -->
        <div class="content-card" style="padding:7px 9px;border-radius:14px;display:flex;flex-direction:column;gap:4px;">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span style="font-size:8.8px;font-weight:800;letter-spacing:0.04em;color:var(--text-2);">3. FOTO / PDF / ARQUIVO (LAN_ONLY • MÁX 50 MB)</span>
            <span class="s-badge" style="color:var(--status-on);border-color:rgba(52,211,153,0.4);font-size:8.5px;">✓ Salvo em Downloads</span>
          </div>

          <div class="content-cell" style="padding:5px 8px;border-radius:10px;display:flex;flex-direction:column;gap:4px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <span style="font-size:10px;font-weight:800;color:var(--text-1);display:inline-flex;align-items:center;gap:5px;white-space:nowrap;">
                ${ico('fileDoc', 13)} relatorio-arquitetura-q4.pdf
              </span>
              <span style="font-size:9px;font-weight:700;color:var(--ctx-player);font-variant-numeric:tabular-nums;white-space:nowrap;">18,4 / 50 MB</span>
            </div>
            <div style="height:5px;border-radius:999px;background:var(--content-card);overflow:hidden;">
              <div style="width:72%;height:100%;border-radius:999px;background:linear-gradient(90deg,var(--status-on),var(--ctx-player));"></div>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;font-size:8.8px;color:var(--text-2);">
              <span>Enviando: <b>72% (13,2 MB)</b> • Wi-Fi Local</span>
              <span>Destino: <b>Downloads\\</b></span>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1.45fr 0.85fr;gap:6px;height:48px;align-items:center;">
            <button class="action-btn-48">
              <span class="vis-pill primary" style="width:100%;height:34px;border-radius:10px;padding:0 6px;font-size:9.8px;font-weight:700;">
                ${ico('share', 13)} Salvar em Downloads do PC
              </span>
            </button>
            <button class="action-btn-48">
              <span class="vis-pill content-cell" style="width:100%;height:34px;border-radius:10px;padding:0 6px;font-size:9.8px;font-weight:700;">
                Cancelar
              </span>
            </button>
          </div>
        </div>
      </section>

      <!-- ESTADO DE BLOQUEIO FORA DA LAN (LAN_ONLY Enforcement para Arquivos) -->
      <section class="content-card" aria-label="Estado de bloqueio fora da rede Wi-Fi local LAN_ONLY" style="padding:7px 9px;border-radius:18px;border:1.5px solid var(--status-warn);display:flex;flex-direction:column;gap:4px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span style="font-size:8.8px;font-weight:800;letter-spacing:0.04em;color:var(--status-warn);">BLOQUEIO FORA DO WI-FI LOCAL (4G/5G TUNNEL)</span>
          <span class="s-badge" style="color:var(--status-warn);border-color:rgba(251,191,36,0.42);font-size:8.5px;">LAN_ONLY • 50 MB</span>
        </div>
        <div class="content-cell" style="padding:5px 8px;border-radius:10px;display:flex;flex-direction:column;gap:1px;">
          <div style="font-size:9px;font-weight:800;color:var(--status-warn);white-space:nowrap;">
            Envio de arquivos só no Wi-Fi de casa (LAN_ONLY)
          </div>
          <div style="font-size:8.6px;color:var(--text-2);white-space:nowrap;">
            EN: File transfer is blocked outside home Wi-Fi (max 50 MB).
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1.35fr 0.90fr;gap:6px;height:48px;align-items:center;">
          <button class="action-btn-48">
            <span class="vis-pill content-cell" style="width:100%;height:32px;border-radius:10px;font-size:9.5px;font-weight:700;color:var(--text-3);">
              ${ico('lock', 12)} Arquivo bloqueado (4G/5G)
            </span>
          </button>
          <button class="action-btn-48" onclick="goScenario('tela-janela')">
            <span class="vis-pill content-cell" style="width:100%;height:32px;border-radius:10px;font-size:9.8px;font-weight:700;">
              Fechar / Close
            </span>
          </button>
        </div>
      </section>
    </div>
  `;
}

function renderV060MultiPc() {
  return `
    <div class="tab-body morph-in" style="padding:0 12px 6px;display:flex;flex-direction:column;justify-content:space-between;gap:5px;">
      <!-- 1. FOLHA FLUTUANTE "COMPUTADORES" (Aberta pela Pílula Superior NuvioGlassTopBar — GlassVariant.REGULAR) -->
      <section class="glass-regular elevated" role="dialog" aria-label="Folha Flutuante Meus Computadores" style="border-radius:22px;padding:8px 10px;display:flex;flex-direction:column;gap:4px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;height:48px;">
          <div style="min-width:0;">
            <div style="font-size:8.6px;font-weight:800;letter-spacing:0.05em;color:var(--ctx-player);">1. PÍLULA SUPERIOR → FOLHA "COMPUTADORES" (1 TOQUE)</div>
            <div style="font-size:12.2px;font-weight:800;color:var(--text-1);white-space:nowrap;">Meus Computadores • My Computers</div>
            <div style="font-size:9px;color:var(--text-2);white-space:nowrap;">Lista interna 100% opaca (zero vidro) • Troca imediata</div>
          </div>
          <button class="float-close-btn" aria-label="Fechar Meus Computadores" onclick="goScenario('ajustes')">
            <span class="float-close-vis content-cell">${ico('close', 14)}</span>
          </button>
        </div>

        <!-- Lista 100% Opaca de Perfis Pareados (ContentCardSurface / ContentCellSurface) -->
        <div style="display:flex;flex-direction:column;gap:4px;">
          <!-- PC 1: PC Sala • Ativo • 2 ms • Wi-Fi -->
          <div class="content-card" style="padding:2px 6px 2px 9px;border-radius:13px;border:1.5px solid var(--status-on);display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:48px;">
            <button style="flex:1;min-width:0;min-height:48px;border:none;background:transparent;padding:0;text-align:left;display:flex;flex-direction:column;justify-content:center;gap:1px;cursor:pointer;font-family:var(--font-ui);">
              <span style="font-size:10.5px;font-weight:800;color:var(--text-1);white-space:nowrap;">PC Sala • Ativo • 2 ms • Wi-Fi</span>
              <span style="font-size:8.8px;color:var(--text-2);white-space:nowrap;">192.0.2.10 • Ponte Nuvio 47321 Sincronizada</span>
            </button>
            <span class="s-badge" style="color:var(--status-on);border-color:rgba(52,211,153,0.4);flex-shrink:0;">● Conectado</span>
          </div>

          <!-- PC 2: PC Escritório • Disponível • Wi-Fi (Troca com 1 toque) -->
          <div class="content-cell" style="padding:2px 5px 2px 9px;border-radius:13px;display:flex;align-items:center;justify-content:space-between;gap:4px;min-height:48px;">
            <button style="flex:1;min-width:0;min-height:48px;border:none;background:transparent;padding:0;text-align:left;display:flex;flex-direction:column;justify-content:center;gap:1px;cursor:pointer;font-family:var(--font-ui);">
              <span style="font-size:10.5px;font-weight:800;color:var(--text-1);white-space:nowrap;">PC Escritório • Disponível • Wi-Fi</span>
              <span style="font-size:8.8px;color:var(--text-2);white-space:nowrap;">192.0.2.20 • Toque para alternar agora</span>
            </button>
            <button class="action-btn-48" style="min-width:74px;">
              <span class="vis-pill content-card" style="width:100%;height:32px;border-radius:10px;padding:0 8px;font-size:9.5px;font-weight:700;">Alternar</span>
            </button>
          </div>

          <!-- PC 3: HTPC Quarto • Offline (com botão Acordar WoL >= 48dp) -->
          <div class="content-cell" style="padding:2px 5px 2px 9px;border-radius:13px;border-color:rgba(251,191,36,0.38);display:flex;align-items:center;justify-content:space-between;gap:4px;min-height:48px;">
            <button style="flex:1;min-width:0;min-height:48px;border:none;background:transparent;padding:0;text-align:left;display:flex;flex-direction:column;justify-content:center;gap:1px;cursor:pointer;font-family:var(--font-ui);">
              <span style="font-size:10.5px;font-weight:800;color:var(--text-1);white-space:nowrap;">HTPC Quarto • Offline</span>
              <span style="font-size:8.8px;color:var(--status-warn);font-weight:600;white-space:nowrap;">● Em espera • MAC salvo p/ Wake-on-LAN</span>
            </button>
            <button class="action-btn-48" style="min-width:98px;">
              <span class="vis-pill primary" style="width:100%;height:32px;border-radius:10px;padding:0 7px;font-size:9.5px;font-weight:700;">
                ${ico('bolt', 12)} Acordar (WoL)
              </span>
            </button>
          </div>
        </div>

        <!-- Rodapé da Folha: + Adicionar PC (>= 48dp) & Gerenciar em Ajustes -->
        <div style="display:grid;grid-template-columns:1.25fr 1fr;gap:6px;height:48px;align-items:center;">
          <button class="action-btn-48" onclick="goScenario('ajustes')">
            <span class="vis-pill primary" style="width:100%;height:34px;border-radius:11px;font-size:10px;font-weight:800;">
              ${ico('plus', 13)} Adicionar PC / Add PC
            </span>
          </button>
          <button class="action-btn-48" onclick="goScenario('ajustes')">
            <span class="vis-pill content-cell" style="width:100%;height:34px;border-radius:11px;font-size:10px;font-weight:700;">
              Gerenciar Perfis
            </span>
          </button>
        </div>
      </section>

      <!-- 2. CARD "CONEXÃO COM O COMPUTADOR" EVOLUÍDO EM AJUSTES (100% Opaco ContentCardSurface) -->
      <section class="content-card" aria-label="Card Conexão com o Computador em Ajustes com Multi-PC" style="padding:7px 9px;border-radius:19px;display:flex;flex-direction:column;gap:4px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span style="font-size:8.8px;font-weight:800;letter-spacing:0.04em;color:var(--text-2);">2. AJUSTES &gt; CONEXÃO COM O COMPUTADOR (PERFIS SALVOS)</span>
          <span class="s-badge accent" style="font-size:8.5px;">Conectar • Renomear • Remover</span>
        </div>

        <!-- Linha de Gerenciamento 1: PC Sala (Ativo) com Renomear e Remover (>= 48dp) -->
        <div class="content-cell" style="padding:2px 4px 2px 8px;border-radius:12px;display:flex;align-items:center;justify-content:space-between;gap:4px;min-height:48px;">
          <div style="min-width:0;flex:1;">
            <div style="font-size:10px;font-weight:800;color:var(--text-1);white-space:nowrap;">PC Sala <span style="color:var(--status-on);">(● Ativo)</span></div>
            <div style="font-size:8.6px;color:var(--text-2);white-space:nowrap;">192.0.2.10:8787 • Token SHA-256</div>
          </div>
          <div style="display:flex;align-items:center;gap:3px;flex-shrink:0;">
            <button class="action-btn-48" style="min-width:66px;">
              <span class="vis-pill content-card" style="width:100%;height:30px;border-radius:9px;padding:0 6px;font-size:9.2px;font-weight:700;">Renomear</span>
            </button>
            <button class="action-btn-48" style="min-width:62px;">
              <span class="vis-pill content-card" style="width:100%;height:30px;border-radius:9px;padding:0 6px;font-size:9.2px;font-weight:700;">Remover</span>
            </button>
          </div>
        </div>

        <!-- Linha de Gerenciamento 2: PC Escritório com Conectar e Confirmação Segura para Remover (2º toque) -->
        <div class="content-cell" style="padding:2px 4px 2px 8px;border-radius:12px;border:1px solid rgba(248,113,113,0.42);display:flex;align-items:center;justify-content:space-between;gap:4px;min-height:48px;">
          <div style="min-width:0;flex:1;">
            <div style="font-size:10px;font-weight:800;color:var(--text-1);white-space:nowrap;">PC Escritório</div>
            <div style="font-size:8.6px;color:var(--status-err);font-weight:700;white-space:nowrap;">Confirmar remoção? (2º toque)</div>
          </div>
          <div style="display:flex;align-items:center;gap:3px;flex-shrink:0;">
            <button class="action-btn-48" style="min-width:62px;">
              <span class="vis-pill content-card" style="width:100%;height:30px;border-radius:9px;padding:0 6px;font-size:9.2px;font-weight:700;">Conectar</span>
            </button>
            <button class="action-btn-48" style="min-width:70px;">
              <span class="vis-pill" style="width:100%;height:30px;border-radius:9px;padding:0 6px;font-size:9.2px;font-weight:800;background:rgba(248,113,113,0.16);border:1px solid var(--status-err);color:var(--status-err);">Confirmar?</span>
            </button>
          </div>
        </div>

        <!-- Barra Inferior Canônica de Pareamento em Ajustes: Buscar Wi-Fi, Escanear QR e Parear PIN (>= 48dp) -->
        <div style="display:grid;grid-template-columns:1fr 1.1fr 0.95fr;gap:5px;height:48px;align-items:center;">
          <button class="action-btn-48">
            <span class="vis-pill content-cell" style="width:100%;height:32px;border-radius:10px;padding:0 4px;font-size:9.5px;font-weight:700;">Buscar Wi-Fi</span>
          </button>
          <button class="action-btn-48" onclick="goScenario('ajustes-qr-tile')">
            <span class="vis-pill primary" style="width:100%;height:32px;border-radius:10px;padding:0 4px;font-size:9.5px;font-weight:700;">${ico('qr', 12)} Escanear QR</span>
          </button>
          <button class="action-btn-48">
            <span class="vis-pill content-cell" style="width:100%;height:32px;border-radius:10px;padding:0 4px;font-size:9.5px;font-weight:700;">Parear PIN</span>
          </button>
        </div>
      </section>
    </div>
  `;
}
