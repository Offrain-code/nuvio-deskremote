// Nuvio DeskRemote — Liquid Glass v3.2 Fase 1 (v0.17.0):
// 1) Nova Aba Ajustes em 3 Camadas (Vista Limpa, Conexão Avançada Expandida e Aparência & Swatches 3D)
// 2) Primeiro Acesso Guiado em 2 Passos (Sem Dock Inferior, Scanner Universal + CTAs Translúcidos v3.2)
// 3) Desktop Companion Tauri v2 em 2 Colunas (QR + PIN Tabular, Dispositivos c/ Revogar e Gaveta Avançado Recolhida)

function renderV32TopStatusOnly(opts = {}) {
  const isRemote4g = Boolean(opts.remote4g);
  const netLabel = isRemote4g ? 'Fora de casa (4G/5G) • 38 ms' : 'Em casa (Wi-Fi) • 2 ms';
  return `
    <div class="top-hud-wrap">
      <div class="top-pill">
        <div class="top-pill-bg lg3-glass-bar"></div>
        <div class="hud-conn">
          <span class="status-dot" style="background:var(--status-on);"></span>
          <span class="hud-conn-text tnum">${netLabel}</span>
        </div>
        <div class="mode-top-actions">
          <span class="mode-badge-neutral">Ajustes</span>
        </div>
      </div>
    </div>
  `;
}

// 1A. AJUSTES EM 3 CAMADAS — VISTA PRINCIPAL LIMPA (100% das configs preservadas nos 4 grupos + Avançado recolhido)
function renderV32Settings3Layers() {
  const prefGroups = [
    {
      icon: 'sliders',
      title: 'Aparência & 6 Temas',
      sub: 'Escuro • Ultravioleta • Vibração e canhoto',
      scen: 'v32-settings-themes'
    },
    {
      icon: 'headphones',
      title: 'Chamadas & Tela de Bloqueio',
      sub: 'Pausar em chamadas • Pôster ativo',
      scen: 'v070-call-sleep'
    },
    {
      icon: 'apps',
      title: 'Sub-abas da aba Apps',
      sub: '5 visíveis • Módulos sempre ativo',
      scen: 'settings-apps-subtabs'
    },
    {
      icon: 'refresh',
      title: 'Sistema, Idioma & Atualizações',
      sub: 'Português • 1080p • v0.17.0 em dia',
      scen: 'update-android'
    }
  ];

  return `
    <div class="tab-body morph-in" style="padding:0 12px 6px;display:flex;flex-direction:column;justify-content:space-between;gap:7px;">
      <!-- CAMADA 1A: MEU COMPUTADOR (100% Opaco, NuvioRadius.lg = 18dp) -->
      <section class="content-card" aria-label="Meu computador conectado" style="padding:10px 12px 8px;border-radius:var(--nuvio-radius-lg);display:flex;flex-direction:column;gap:5px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <span class="section-title" style="margin:0;">MEU COMPUTADOR</span>
          <span class="s-badge tnum" style="color:var(--status-on);border-color:rgba(52,211,153,0.38);">● Conectado no Wi-Fi</span>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="min-width:0;">
            <div style="font-size:15px;font-weight:700;color:var(--text-1);line-height:1.2;">PC da Sala</div>
            <div style="font-size:11px;color:var(--text-2);display:flex;align-items:center;gap:5px;margin-top:2px;">
              ${ico('lock', 12)} <span>Celular autorizado • Retorno LAN automático</span>
            </div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;height:48px;align-items:center;">
          <button type="button" class="action-btn-48" aria-label="Reconectar ao computador">
            <span class="v32-cta-vis" style="width:100%;height:36px;font-size:11.5px;padding:0 8px;">
              ${ico('refresh', 13)} Reconectar
            </span>
          </button>
          <button type="button" class="action-btn-48" aria-label="Acordar computador via Wake-on-LAN">
            <span class="vis-pill content-cell" style="width:100%;height:36px;border-radius:var(--nuvio-radius-md);font-size:11.5px;font-weight:700;padding:0 8px;">
              ${ico('powerDisplay', 13)} Acordar PC
            </span>
          </button>
        </div>

        <button type="button" class="action-btn-48" style="width:100%;" onclick="goScenario('v32-settings-advanced')" aria-label="Trocar ou conectar outro computador">
          <span class="vis-pill content-cell" style="width:100%;height:35px;border-radius:var(--nuvio-radius-md);font-size:11.5px;font-weight:700;">
            ${ico('plus', 13)} Trocar ou conectar outro PC (2 salvos)
          </span>
        </button>
      </section>

      <!-- CAMADA 1B: CONEXÕES (Nuvio Player + Fora de casa 4G/5G) -->
      <section class="content-card" aria-label="Integrações e rede" style="padding:9px 12px;border-radius:var(--nuvio-radius-lg);display:flex;flex-direction:column;gap:6px;">
        <span class="section-title" style="margin:0;">CONEXÕES</span>

        <div class="content-cell" style="padding:6px 10px;border-radius:var(--nuvio-radius-md);display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="min-width:0;">
            <div style="font-size:12px;font-weight:700;color:var(--text-1);">Nuvio Player</div>
            <div style="font-size:10.5px;color:var(--text-2);white-space:nowrap;">Pôster, legendas e controle direto</div>
          </div>
          <span class="s-badge" style="background:var(--content-card);color:var(--status-on);border-color:rgba(52,211,153,0.42);border-radius:var(--nuvio-radius-xs);">Sincronizado</span>
        </div>

        <div class="content-cell" style="padding:6px 10px;border-radius:var(--nuvio-radius-md);display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="min-width:0;">
            <div style="font-size:12px;font-weight:700;color:var(--text-1);">Fora de casa (4G/5G)</div>
            <div style="font-size:10.5px;color:var(--text-2);white-space:nowrap;">Troca sozinho ao sair do Wi-Fi</div>
          </div>
          <span class="s-badge" style="background:var(--content-card);color:var(--status-on);border-color:rgba(52,211,153,0.42);border-radius:var(--nuvio-radius-xs);">Automático</span>
        </div>
      </section>

      <!-- CAMADA 2: PREFERÊNCIAS DIÁRIAS (4 Grupos da Prancha 05 — Zero perda de configurações) -->
      <section class="content-card" aria-label="Preferências do aplicativo" style="padding:9px 10px 7px;border-radius:var(--nuvio-radius-lg);display:flex;flex-direction:column;gap:3px;">
        <span class="section-title" style="margin:0 2px 2px;">PREFERÊNCIAS</span>
        ${prefGroups.map(g => `
          <button type="button" class="action-btn-48" style="width:100%;" onclick="goScenario('${g.scen}')" aria-label="${g.title}: ${g.sub}">
            <span class="content-cell" style="width:100%;height:42px;border-radius:var(--nuvio-radius-md);padding:0 10px;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;">
              <span style="display:flex;align-items:center;gap:8px;min-width:0;">
                <span style="color:var(--ctx-player);display:inline-flex;flex-shrink:0;">${ico(g.icon, 15)}</span>
                <span style="display:flex;flex-direction:column;min-width:0;">
                  <span style="font-size:11.8px;font-weight:700;color:var(--text-1);line-height:1.15;white-space:nowrap;">${g.title}</span>
                  <span style="font-size:10px;color:var(--text-2);line-height:1.15;white-space:nowrap;">${g.sub}</span>
                </span>
              </span>
              <span style="color:var(--text-3);display:inline-flex;flex-shrink:0;">${ico('chevRight', 14)}</span>
            </span>
          </button>
        `).join('')}
      </section>

      <!-- CAMADA 3: GAVETA RECOLHIDA "CONEXÃO AVANÇADA" -->
      <button type="button" class="action-btn-48" style="width:100%;" onclick="goScenario('v32-settings-advanced')" aria-expanded="false" aria-label="Expandir Conexão avançada">
        <span class="content-card" style="width:100%;height:48px;border-radius:var(--nuvio-radius-lg);padding:0 12px;display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;">
          <span style="display:flex;flex-direction:column;min-width:0;">
            <span style="font-size:12px;font-weight:700;color:var(--text-1);line-height:1.2;">Conexão avançada</span>
            <span style="font-size:10px;color:var(--text-2);line-height:1.2;white-space:nowrap;">IP manual, link remoto, PIN e desparear</span>
          </span>
          <span style="color:var(--text-2);display:inline-flex;flex-shrink:0;">${ico('chevDown', 15)}</span>
        </span>
      </button>
    </div>
  `;
}

// 1B. AJUSTES EM 3 CAMADAS — CAMADA 3 EXPANDIDA ("CONEXÃO AVANÇADA" ABERTA)
function renderV32SettingsAdvanced() {
  return `
    <div class="tab-body morph-in" style="padding:0 12px 6px;display:flex;flex-direction:column;justify-content:space-between;gap:7px;">
      <!-- Resumo compacto da Camada 1 no topo -->
      <section class="content-card" aria-label="Resumo do computador ativo" style="padding:9px 12px;border-radius:var(--nuvio-radius-lg);display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <div style="min-width:0;">
          <div style="font-size:10px;font-weight:700;letter-spacing:0.05em;color:var(--text-3);">MEU COMPUTADOR</div>
          <div style="font-size:13.5px;font-weight:700;color:var(--text-1);margin-top:1px;">PC da Sala</div>
          <div style="font-size:10.5px;color:var(--status-on);font-weight:600;">● Conectado no Wi-Fi de casa</div>
        </div>
        <span class="s-badge tnum" style="border-radius:var(--nuvio-radius-xs);">2 PCs salvos</span>
      </section>

      <!-- CAMADA 3 EXPANDIDA: CONEXÃO AVANÇADA -->
      <section class="content-card" aria-label="Painel Conexão avançada expandido" style="padding:9px 12px 10px;border-radius:var(--nuvio-radius-lg);display:flex;flex-direction:column;gap:7px;flex:1;justify-content:space-between;">
        <button type="button" class="action-btn-48" style="width:100%;" onclick="goScenario('v32-settings-3layers')" aria-expanded="true" aria-label="Recolher Conexão avançada">
          <span style="width:100%;height:38px;display:flex;align-items:center;justify-content:space-between;">
            <span style="font-size:13px;font-weight:700;color:var(--text-1);">Conexão avançada</span>
            <span style="color:var(--text-2);display:inline-flex;">${ico('chevUp', 15)}</span>
          </span>
        </button>

        <!-- Endereço IP Local (192.0.2.10 conforme regra de documentação) -->
        <div style="display:flex;flex-direction:column;gap:3px;">
          <span style="font-size:10.5px;font-weight:600;color:var(--text-2);">Endereço local (Wi-Fi)</span>
          <div style="display:grid;grid-template-columns:1fr 84px;gap:6px;height:48px;align-items:center;">
            <div class="content-cell tnum" style="height:38px;border-radius:var(--nuvio-radius-md);padding:0 11px;display:flex;align-items:center;justify-content:space-between;font-size:12px;font-weight:700;color:var(--text-1);">
              <span>192.0.2.10</span>
              <span style="font-size:10px;color:var(--text-3);font-weight:600;">:8787</span>
            </div>
            <button type="button" class="action-btn-48" aria-label="Copiar endereço IP local">
              <span class="vis-pill content-cell" style="width:100%;height:38px;border-radius:var(--nuvio-radius-md);font-size:11px;font-weight:700;">
                ${ico('copy', 13)} Copiar
              </span>
            </button>
          </div>
        </div>

        <!-- Acesso fora de casa + PIN manual -->
        <div style="display:flex;flex-direction:column;gap:3px;">
          <span style="font-size:10.5px;font-weight:600;color:var(--text-2);">Acesso fora de casa &amp; Pareamento manual</span>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;height:48px;align-items:center;">
            <button type="button" class="action-btn-48" aria-label="Copiar link de acesso fora de casa">
              <span class="vis-pill content-cell" style="width:100%;height:36px;border-radius:var(--nuvio-radius-md);font-size:11px;font-weight:700;">
                ${ico('copy', 13)} Copiar link
              </span>
            </button>
            <button type="button" class="action-btn-48" aria-label="Colar link de acesso fora de casa">
              <span class="vis-pill content-cell" style="width:100%;height:36px;border-radius:var(--nuvio-radius-md);font-size:11px;font-weight:700;">
                ${ico('paste', 13)} Colar link
              </span>
            </button>
          </div>
          <button type="button" class="action-btn-48" style="width:100%;" aria-label="Digitar código PIN de 6 dígitos">
            <span class="vis-pill content-cell" style="width:100%;height:36px;border-radius:var(--nuvio-radius-md);font-size:11.5px;font-weight:700;">
              Digitar código PIN (6 dígitos • Wi-Fi)
            </span>
          </button>
        </div>

        <!-- Computadores salvos (Multi-PC preservado) -->
        <div style="display:flex;flex-direction:column;gap:4px;">
          <span style="font-size:10.5px;font-weight:600;color:var(--text-2);">Computadores salvos</span>
          <div class="content-cell" style="padding:2px 6px 2px 10px;border-radius:var(--nuvio-radius-md);display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:48px;">
            <div style="min-width:0;">
              <div style="font-size:11.5px;font-weight:700;color:var(--text-1);white-space:nowrap;">PC Escritório</div>
              <div class="tnum" style="font-size:10px;color:var(--text-2);white-space:nowrap;">192.0.2.20 • Disponível</div>
            </div>
            <div style="display:flex;align-items:center;gap:4px;">
              <button type="button" class="action-btn-48" style="min-width:68px;" aria-label="Conectar ao PC Escritório">
                <span class="v32-cta-vis" style="width:100%;height:32px;border-radius:var(--nuvio-radius-sm);font-size:10.5px;padding:0 8px;">Conectar</span>
              </button>
              <button type="button" class="action-btn-48" style="min-width:66px;" aria-label="Renomear PC Escritório">
                <span class="vis-pill content-card" style="width:100%;height:32px;border-radius:var(--nuvio-radius-sm);font-size:10.5px;font-weight:700;padding:0 6px;">Renomear</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Ação destrutiva (limpa perfil fantasma e volta ao Onboarding se zero PCs) -->
        <button type="button" class="action-btn-48" style="width:100%;" aria-label="Remover pareamento deste celular">
          <span class="v32-danger-vis" style="width:100%;height:40px;font-size:11.5px;">
            ${ico('close', 13)} Remover pareamento deste celular
          </span>
        </button>
      </section>
    </div>
  `;
}

// 1C. AJUSTES CAMADA 2 — APARÊNCIA & 6 TEMAS COM SWATCHES 3D CHANFRADOS (NuvioRadius.sm = 12dp)
function renderV32SettingsThemes3D() {
  const activeId = state.palette || 'ultraviolet';
  return `
    <div class="tab-body morph-in" style="padding:0 12px 6px;display:flex;flex-direction:column;justify-content:space-between;gap:7px;">
      <section class="content-card" aria-label="Aparência e 6 temas orgânicos v3.2" style="padding:10px 12px;border-radius:var(--nuvio-radius-lg);display:flex;flex-direction:column;gap:8px;flex:1;justify-content:space-between;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <div>
            <span class="section-title" style="margin:0;">CAMADA 2 • APARÊNCIA &amp; 6 TEMAS</span>
            <div style="font-size:13px;font-weight:700;color:var(--text-1);margin-top:2px;">Modo de luz &amp; Atmosfera Liquid Glass</div>
          </div>
          <button type="button" class="action-btn-48" style="min-width:66px;" onclick="goScenario('v32-settings-3layers')" aria-label="Voltar para Ajustes">
            <span class="vis-pill content-cell" style="height:32px;padding:0 10px;border-radius:var(--nuvio-radius-sm);font-size:11px;font-weight:700;">Voltar</span>
          </button>
        </div>

        <!-- Seletor deslizante [ Sistema | Escuro | Claro ] >= 48dp -->
        <div class="content-cell" style="height:48px;border-radius:var(--nuvio-radius-md);padding:0 2px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:2px;align-items:center;">
          ${[
            { id: 'system', label: 'Sistema', active: false },
            { id: 'dark', label: 'Escuro', active: state.theme === 'dark' },
            { id: 'light', label: 'Claro', active: state.theme === 'light' }
          ].map(m => `
            <button type="button" class="action-btn-48" onclick="if('${m.id}'!=='system')setTheme('${m.id}')" style="width:100%;height:48px;">
              <span style="width:100%;height:38px;display:inline-flex;align-items:center;justify-content:center;border-radius:var(--nuvio-radius-sm);background:${m.active ? 'var(--pill-active-bg-color)' : 'transparent'};border:${m.active ? '1px solid var(--pill-active-border)' : '1px solid transparent'};color:${m.active ? 'var(--pill-active-fg)' : 'var(--text-2)'};font-family:var(--font-ui);font-size:11.5px;font-weight:${m.active ? '700' : '600'};">
                ${m.label}
              </span>
            </button>
          `).join('')}
        </div>

        <!-- Grade 2×3 de Swatches 3D chanfrados (32×32dp, 12dp radius) -->
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;">
          ${PALETTE_THEMES.map(p => {
            const sel = p.id === activeId;
            return `
              <button type="button" onclick="setPalette('${p.id}')" aria-pressed="${sel}" style="min-height:58px;border-radius:var(--nuvio-radius-md);background:var(--content-cell);border:${sel ? '1.5px solid var(--ctx-player)' : '1px solid var(--content-border)'};padding:7px 9px;display:flex;align-items:center;gap:8px;text-align:left;cursor:pointer;font-family:var(--font-ui);">
                <span class="v32-swatch-3d" style="background:linear-gradient(135deg, ${p.orbA} 0%, ${p.orbB} 100%);"></span>
                <span style="display:flex;flex-direction:column;min-width:0;flex:1;">
                  <span style="font-size:11.5px;font-weight:700;color:var(--text-1);white-space:nowrap;">${p.pt}</span>
                  <span style="font-size:9.8px;color:var(--text-2);white-space:nowrap;">${p.sub}</span>
                </span>
              </button>
            `;
          }).join('')}
        </div>

        <!-- Toggles rápidos preservados: Vibração tátil & Modo canhoto no Trackpad -->
        <div style="display:flex;flex-direction:column;gap:6px;">
          <button type="button" class="action-btn-48" style="width:100%;" aria-pressed="true" aria-label="Vibração tátil ao tocar: Ativado">
            <span class="content-cell" style="width:100%;height:48px;border-radius:var(--nuvio-radius-md);padding:0 11px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <span style="font-size:11.8px;font-weight:700;color:var(--text-1);">Vibração tátil ao tocar</span>
              <span class="v32-switch-track on" aria-hidden="true"><span class="v32-switch-thumb"></span></span>
            </span>
          </button>
          <button type="button" class="action-btn-48" style="width:100%;" aria-pressed="false" aria-label="Modo canhoto no Trackpad: Desativado">
            <span class="content-cell" style="width:100%;height:48px;border-radius:var(--nuvio-radius-md);padding:0 11px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <span style="font-size:11.8px;font-weight:700;color:var(--text-1);">Modo canhoto no Trackpad</span>
              <span class="v32-switch-track" aria-hidden="true"><span class="v32-switch-thumb"></span></span>
            </span>
          </button>
        </div>
      </section>
    </div>
  `;
}

// 2. PRIMEIRO ACESSO GUIADO EM 2 PASSOS (SEM DOCK INFERIOR, CTAs TRANSLÚCIDOS v3.2)
function renderV32OnboardingDevice(step = 1, palette = '') {
  const framePaletteAttr = palette ? ` data-frame-palette="${palette}"` : '';
  const isStep1 = step === 1;

  return `
    <div class="device-frame" id="device-frame-v32-onboarding-step${step}"${framePaletteAttr}>
      <div class="sys-bar">
        <span class="tnum">21:42</span>
        <div class="punch-hole"></div>
        <span class="tnum">Wi-Fi • 94%</span>
      </div>

      <div class="app-shell" style="padding:14px 18px 20px;display:flex;flex-direction:column;justify-content:space-between;">
        <!-- Topo: Indicador de Progresso 2 Passos + Idioma / Confirmação -->
        <div style="display:flex;flex-direction:column;gap:14px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:48px;">
            <div style="display:flex;flex-direction:column;gap:6px;">
              <div style="display:flex;align-items:center;gap:6px;">
                <span style="width:34px;height:5px;border-radius:999px;background:var(--ctx-player);"></span>
                <span style="width:34px;height:5px;border-radius:999px;background:${isStep1 ? 'var(--content-border)' : 'var(--ctx-player)'};"></span>
              </div>
              <span class="tnum" style="font-size:11.5px;font-weight:600;color:var(--text-2);">Passo ${step} de 2</span>
            </div>

            ${isStep1 ? `
              <button type="button" class="action-btn-48" style="min-width:68px;" aria-label="Idioma do aplicativo: Português">
                <span class="vis-pill content-cell" style="height:32px;padding:0 10px;border-radius:var(--nuvio-radius-pill);font-size:11px;font-weight:700;">PT-BR</span>
              </button>
            ` : `
              <span class="s-badge" style="height:30px;padding:0 11px;display:inline-flex;align-items:center;gap:5px;border-radius:var(--nuvio-radius-pill);color:var(--status-on);border-color:rgba(52,211,153,0.42);font-size:11px;font-weight:700;">
                ✓ PC da Sala conectado
              </span>
            `}
          </div>

          <!-- Título Hero e Subtítulo -->
          <div style="display:flex;flex-direction:column;gap:8px;margin-top:4px;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <h2 style="margin:0;font-size:24px;font-weight:700;letter-spacing:-0.02em;color:var(--text-1);line-height:1.2;">
                ${isStep1 ? 'Conecte ao seu computador' : 'Vincular Nuvio Player'}
              </h2>
              ${!isStep1 ? `<span class="s-badge" style="border-radius:var(--nuvio-radius-xs);font-size:10.5px;font-weight:700;">Opcional</span>` : ''}
            </div>
            <p style="margin:0;font-size:13px;color:var(--text-2);line-height:1.45;">
              ${isStep1
                ? 'Abra o Nuvio DeskRemote no Windows conectado ao mesmo Wi-Fi.'
                : 'Veja pôster, legendas, faixas de áudio e troque de episódio direto pelo celular.'}
            </p>
          </div>

          ${isStep1 ? `
            <!-- PASSO 1: Card Descoberta Automática Wi-Fi (100% Opaco) -->
            <section class="content-card" aria-label="Computador encontrado no Wi-Fi" style="margin-top:8px;padding:11px 11px;border-radius:var(--nuvio-radius-lg);border:1.5px solid rgba(52,211,153,0.44);display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <div style="display:flex;align-items:center;gap:9px;min-width:0;flex:1;">
                <span style="width:34px;height:34px;border-radius:var(--nuvio-radius-sm);background:var(--content-cell);border:1px solid var(--content-border);display:inline-flex;align-items:center;justify-content:center;color:var(--status-on);flex-shrink:0;">
                  ${ico('screen', 17)}
                </span>
                <div style="min-width:0;flex:1;">
                  <div style="font-size:13.5px;font-weight:700;color:var(--text-1);white-space:nowrap;">PC da Sala</div>
                  <div class="tnum" style="font-size:10.5px;font-weight:600;color:var(--status-on);white-space:nowrap;">No Wi-Fi • 192.0.2.10</div>
                </div>
              </div>
              <button type="button" class="action-btn-48" style="min-width:82px;flex-shrink:0;" onclick="goScenario('v32-onboarding-step2')" aria-label="Conectar ao PC da Sala">
                <span class="v32-cta-vis" style="width:100%;height:38px;border-radius:var(--nuvio-radius-sm);font-size:11.5px;padding:0 10px;">Conectar</span>
              </button>
            </section>

            <!-- Divisor limpo -->
            <div style="display:flex;align-items:center;gap:10px;margin:6px 0 2px;">
              <span style="flex:1;height:1px;background:var(--content-border);"></span>
              <span style="font-size:11px;font-weight:600;color:var(--text-3);">ou use a câmera</span>
              <span style="flex:1;height:1px;background:var(--content-border);"></span>
            </div>

            <!-- CTA Principal Translúcido Liquid Glass v3.2 (Zero azul chapado) -->
            <div style="display:flex;flex-direction:column;gap:8px;">
              <button type="button" class="action-btn-48" style="width:100%;min-height:52px;" onclick="goScenario('v32-onboarding-step2')" aria-label="Escanear QR do PC">
                <span class="v32-cta-vis" style="width:100%;height:48px;border-radius:var(--nuvio-radius-md);font-size:13.5px;">
                  ${ico('qr', 17)} Escanear QR do PC
                </span>
              </button>
              <p style="margin:0;font-size:11.5px;color:var(--text-2);text-align:center;line-height:1.4;">
                Aponte a câmera para o QR exibido no DeskRemote do Windows (scanner único universal).
              </p>
            </div>
          ` : `
            <!-- PASSO 2: Card Instrucional Opaco -->
            <section class="content-card" aria-label="Instrução para abrir controle no Nuvio" style="margin-top:8px;padding:14px;border-radius:var(--nuvio-radius-lg);display:flex;align-items:center;gap:12px;">
              <span style="width:40px;height:40px;border-radius:var(--nuvio-radius-sm);background:var(--content-cell);border:1px solid var(--content-border);display:inline-flex;align-items:center;justify-content:center;color:var(--ctx-player);flex-shrink:0;">
                ${ico('tv', 20)}
              </span>
              <div style="min-width:0;">
                <div style="font-size:12px;color:var(--text-2);">No Nuvio do PC, abra:</div>
                <div style="font-size:13.5px;font-weight:700;color:var(--text-1);margin-top:2px;">Ajustes → Controle pelo celular</div>
              </div>
            </section>

            <!-- Resumo limpo do que o vínculo habilita (100% Opaco) -->
            <section class="content-card" aria-label="Recursos habilitados pelo vínculo" style="padding:12px 14px;border-radius:var(--nuvio-radius-lg);display:flex;flex-direction:column;gap:8px;">
              <div style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text-1);">
                <span style="color:var(--status-on);display:inline-flex;">${ico('check', 15)}</span>
                <span>Pôster em tempo real, áudio, legendas e fontes</span>
              </div>
              <div style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text-1);">
                <span style="color:var(--status-on);display:inline-flex;">${ico('check', 15)}</span>
                <span>Catálogo Filmes, Música, YouTube e Live TV</span>
              </div>
              <div style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text-1);">
                <span style="color:var(--status-on);display:inline-flex;">${ico('check', 15)}</span>
                <span>Curiosidades em português livres de spoilers</span>
              </div>
            </section>
          `}
        </div>

        <!-- Rodapé sem Dock Inferior -->
        ${isStep1 ? `
          <button type="button" class="action-btn-48" style="width:100%;" aria-label="Conectar manualmente por endereço IP ou código PIN">
            <span class="vis-pill content-cell" style="width:100%;height:42px;border-radius:var(--nuvio-radius-md);font-size:12px;font-weight:700;">
              Conectar manualmente (IP ou código PIN)
            </span>
          </button>
        ` : `
          <div style="display:flex;flex-direction:column;gap:8px;">
            <button type="button" class="action-btn-48" style="width:100%;min-height:52px;" onclick="goScenario('remote-home')" aria-label="Escanear QR do Nuvio">
              <span class="v32-cta-vis" style="width:100%;height:48px;border-radius:var(--nuvio-radius-md);font-size:13.5px;">
                ${ico('qr', 17)} Escanear QR do Nuvio
              </span>
            </button>
            <button type="button" class="action-btn-48" style="width:100%;" onclick="goScenario('remote-home')" aria-label="Fazer depois e ir para o controle">
              <span class="vis-pill content-cell" style="width:100%;height:42px;border-radius:var(--nuvio-radius-md);font-size:12.5px;font-weight:700;">
                Fazer depois
              </span>
            </button>
          </div>
        `}
      </div>
    </div>
  `;
}

function renderV32OnboardingPair(opts = {}) {
  const pal = opts.palette || state.palette || 'ultraviolet';
  return `
    <div class="v32-onb-pair-stage" id="v32-onboarding-2steps-stage">
      ${renderV32OnboardingDevice(1, pal)}
      ${renderV32OnboardingDevice(2, pal)}
    </div>
  `;
}

// 3. DESKTOP COMPANION TAURI v2 EM 2 COLUNAS + REVOGAR + GAVETA AVANÇADO RECOLHIDA
function renderV32Companion2Col(opts = {}) {
  const framePaletteAttr = opts.palette ? ` data-frame-palette="${opts.palette}"` : '';
  const devices = [
    { name: 'Smartphone da Sala', meta: 'Conectado • Wi-Fi local (2 ms)', online: true },
    { name: 'Android do Quarto', meta: 'Último acesso: ontem às 22:15', online: false }
  ];

  return `
    <div class="device-frame desktop-window v32-companion-window" id="device-frame-v32-companion-2col"${framePaletteAttr}>
      <div class="app-shell" style="padding:12px 14px;display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
        <!-- HEADER FLUTUANTE LIQUID GLASS v3.2 -->
        <header class="lg3-glass-bar" style="height:58px;border-radius:var(--nuvio-radius-lg);padding:0 8px 0 12px;display:flex;align-items:center;justify-content:space-between;flex-shrink:0;">
          <div style="display:flex;align-items:center;gap:10px;">
            <div style="width:34px;height:34px;border-radius:10px;overflow:hidden;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
              ${renderBrandIconSvg('A', 34)}
            </div>
            <div>
              <div style="display:flex;align-items:center;gap:8px;">
                <span style="font-size:14px;font-weight:700;color:var(--text-1);">Nuvio DeskRemote</span>
                <span class="s-badge" style="border-radius:var(--nuvio-radius-xs);">Tauri v2 • Companion</span>
              </div>
              <div style="font-size:10.5px;color:var(--text-2);margin-top:1px;">
                Controle Nuvio HTPC + Trackpad + Espelhamento de Tela
              </div>
            </div>
          </div>

          <div style="display:flex;align-items:center;gap:4px;">
            <span class="s-badge" style="color:var(--status-on);border-color:rgba(52,211,153,0.38);border-radius:var(--nuvio-radius-pill);padding:4px 9px;">
              ● Servidor Ativo
            </span>
            <span class="s-badge" style="border-radius:var(--nuvio-radius-pill);padding:4px 9px;">
              Ponte Nuvio OK
            </span>
            <button type="button" class="action-btn-48" style="min-width:62px;" aria-label="Versão instalada v0.17.0 — Verificar atualização">
              <span class="vis-pill content-cell tnum" style="height:32px;padding:0 9px;border-radius:var(--nuvio-radius-sm);font-size:11px;font-weight:700;">v0.17.0</span>
            </button>
            <button type="button" class="action-btn-48" style="min-width:56px;" aria-label="Alternar idioma Português / Inglês">
              <span class="vis-pill content-cell" style="height:32px;padding:0 9px;border-radius:var(--nuvio-radius-sm);font-size:11px;font-weight:700;">PT-BR</span>
            </button>
            <button type="button" class="action-btn-48" style="min-width:48px;" aria-label="Minimizar para a bandeja do sistema">
              <span class="vis-pill content-cell" style="width:34px;height:32px;padding:0;border-radius:var(--nuvio-radius-sm);">${ico('minus', 14)}</span>
            </button>
          </div>
        </header>

        <!-- GRID PRINCIPAL EM 2 COLUNAS HORIZONTAIS (100% OPACO NOS CARDS) -->
        <div style="flex:1;min-height:0;display:grid;grid-template-columns:336px 1fr;gap:12px;">
          <!-- COLUNA ESQUERDA: PAREAMENTO RÁPIDO (QR + PIN TABULAR) -->
          <section class="content-card" aria-label="Pareamento rápido por QR Code e PIN" style="padding:14px;border-radius:var(--nuvio-radius-lg);display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
              <span class="section-title" style="margin:0;">PAREAMENTO RÁPIDO (QR + PIN)</span>
              <span class="s-badge tnum" style="border-radius:var(--nuvio-radius-xs);">Expira em 01:48</span>
            </div>

            <div style="display:flex;align-items:center;gap:14px;">
              <div style="width:124px;height:124px;border-radius:var(--nuvio-radius-sm);background:#ffffff;color:#090a0d;display:flex;align-items:center;justify-content:center;flex-shrink:0;border:1px solid var(--content-border);box-shadow:0 4px 12px rgba(0,0,0,0.18);">
                ${ico('qr', 92)}
              </div>
              <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:6px;">
                <span style="font-size:10px;font-weight:700;letter-spacing:0.05em;color:var(--text-2);">PIN DE 6 DÍGITOS (LAN)</span>
                <div class="content-cell tnum" style="height:48px;border-radius:var(--nuvio-radius-md);display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:800;letter-spacing:0.16em;color:var(--text-1);">
                  482 915
                </div>
                <span style="font-size:11px;color:var(--text-2);line-height:1.35;">
                  Escaneie no app ou câmera nativa do Android (<code style="font-size:10px;">nuviodesk://pair</code>).
                </span>
              </div>
            </div>

            <div style="display:flex;flex-direction:column;gap:8px;">
              <div class="cw-progress-track" style="height:4px;border-radius:999px;">
                <div class="cw-progress-fill" style="width:86%;background:var(--ctx-player);"></div>
              </div>
              <button type="button" class="action-btn-48" style="width:100%;" aria-label="Gerar novo código de pareamento de 120 segundos">
                <span class="v32-cta-vis tnum" style="width:100%;height:40px;font-size:12px;">
                  ${ico('refresh', 14)} Gerar novo código (120s)
                </span>
              </button>
            </div>
          </section>

          <!-- COLUNA DIREITA: DISPOSITIVOS PAREADOS (MANTENDO REVOGAR) + PREFERÊNCIAS RÁPIDAS -->
          <section class="content-card" aria-label="Dispositivos pareados e preferências do computador" style="padding:14px;border-radius:var(--nuvio-radius-lg);display:flex;flex-direction:column;justify-content:space-between;gap:8px;">
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <span class="section-title" style="margin:0;">DISPOSITIVOS PAREADOS</span>
              <span class="s-badge tnum" style="border-radius:var(--nuvio-radius-xs);">2 celulares</span>
            </div>

            <div style="display:flex;flex-direction:column;gap:6px;">
              ${devices.map(d => `
                <div class="content-cell" style="padding:4px 6px 4px 11px;border-radius:var(--nuvio-radius-md);display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:52px;">
                  <div style="min-width:0;">
                    <div style="font-size:12px;font-weight:700;color:var(--text-1);display:flex;align-items:center;gap:6px;white-space:nowrap;">
                      <span style="width:7px;height:7px;border-radius:999px;background:${d.online ? 'var(--status-on)' : 'var(--text-3)'};flex-shrink:0;"></span>
                      <span>${d.name}</span>
                    </div>
                    <div class="tnum" style="font-size:10.5px;color:${d.online ? 'var(--status-on)' : 'var(--text-2)'};margin-top:1px;white-space:nowrap;">${d.meta}</div>
                  </div>
                  <button type="button" class="action-btn-48" style="min-width:74px;" aria-label="Revogar acesso de ${d.name}">
                    <span class="vis-pill content-card" style="width:100%;height:32px;border-radius:var(--nuvio-radius-sm);font-size:11px;font-weight:700;padding:0 10px;">
                      Revogar
                    </span>
                  </button>
                </div>
              `).join('')}
            </div>

            <div style="display:flex;flex-direction:column;gap:6px;">
              <button type="button" class="action-btn-48" style="width:100%;" aria-pressed="true" aria-label="Iniciar com o sistema: Ativado">
                <span class="content-cell" style="width:100%;height:48px;border-radius:var(--nuvio-radius-md);padding:0 11px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <span style="text-align:left;">
                    <span style="display:block;font-size:12px;font-weight:700;color:var(--text-1);">Iniciar com o sistema</span>
                    <span style="display:block;font-size:10px;color:var(--text-2);">Inicia minimizado na bandeja ao entrar</span>
                  </span>
                  <span class="v32-switch-track on" aria-hidden="true"><span class="v32-switch-thumb"></span></span>
                </span>
              </button>

              <button type="button" class="action-btn-48" style="width:100%;" aria-pressed="false" aria-label="Acesso Remoto fora de casa: Desativado">
                <span class="content-cell" style="width:100%;height:48px;border-radius:var(--nuvio-radius-md);padding:0 11px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <span style="text-align:left;">
                    <span style="display:block;font-size:12px;font-weight:700;color:var(--text-1);">Acesso Remoto (fora de casa)</span>
                    <span style="display:block;font-size:10px;color:var(--text-2);">Desligado • Restrito à rede Wi-Fi local</span>
                  </span>
                  <span class="v32-switch-track" aria-hidden="true"><span class="v32-switch-thumb"></span></span>
                </span>
              </button>
            </div>
          </section>
        </div>

        <!-- RODAPÉ: GAVETA RECOLHIDA "AVANÇADO" (IP, Portas 8787/47321 e Caminho Nuvio.exe sob demanda) -->
        <button type="button" class="action-btn-48" style="width:100%;" aria-expanded="false" aria-label="Expandir configurações avançadas do Companion">
          <span class="content-card" style="width:100%;height:48px;border-radius:var(--nuvio-radius-lg);padding:0 14px;display:flex;align-items:center;justify-content:space-between;gap:12px;">
            <span style="display:flex;align-items:center;gap:10px;">
              <span style="font-size:12.5px;font-weight:700;color:var(--text-1);">Avançado</span>
              <span class="tnum" style="font-size:11px;color:var(--text-2);">IP Wi-Fi 192.0.2.10 • Portas 8787 / 47321 • Caminho do Nuvio HTPC</span>
            </span>
            <span style="color:var(--text-2);display:inline-flex;">${ico('chevDown', 15)}</span>
          </span>
        </button>
      </div>
    </div>
  `;
}
