// Nuvio DeskRemote — Arquivo de Fases Históricas Congeladas (Companion Desktop, Onboarding, Responsividade, Ícones, v0.5.4 e Auto-Update)
// ==================== NOVAS TELAS NUVIO DESKREMOTE (COMPANION WINDOWS, ONBOARDING, RESPONSIVIDADE & ÍCONES V2) ====================
function renderBrandIconSvg(variant = '1', size = 112, glyphOnly = false) {
  const uid = `${variant}_${size}_${glyphOnly ? 'g' : 'b'}_${Math.random().toString(36).slice(2, 6)}`;
  const isOpt2 = variant === '2' || variant === 'B';
  const isOpt3 = variant === '3' || variant === 'C';

  // Na Opção 2 deslocamos levemente o Play (-4px em X) para acomodar os 2 arcos de sinal remoto à direita com equilíbrio óptico perfeito
  const tx = isOpt2 ? -4 : 0;

  // Silhueta externa exata do Play arredondado fluido oficial do Nuvio (nuvio_app_icon.png)
  const outerPlayPath = 'M 19,24.5 C 19,13.2 31.2,6.2 41,11.9 L 86.5,38.2 C 96.3,43.9 96.3,64.1 86.5,70.2 L 41,96.1 C 31.2,101.8 19,94.8 19,83.5 Z';
  // Miolo interno escuro (#101522) no mesmo formato Play arredondado concêntrico com margem interna generosa
  const innerCorePath = 'M 32,34.5 C 32,27.8 39.2,23.6 45,27 L 71.5,42.3 C 77.3,45.7 77.3,62.3 71.5,65.7 L 45,81 C 39.2,84.4 32,80.2 32,73.5 Z';

  let innerSymbolHtml = '';
  let extraRightHtml = '';

  if (isOpt2) {
    // Opção 2: Nuvio Play + Ondas de Sinal Remoto (Arcos wireless à direita + botão tátil central contido no miolo escuro)
    innerSymbolHtml = `
      <!-- Anel tátil em Liquid Glass dentro do miolo escuro -->
      <circle cx="47.5" cy="54" r="10.2" fill="#171F32" stroke="url(#rim_${uid})" stroke-width="1.6"/>
      <!-- Triângulo Play luminoso no centro do botão tátil -->
      <path d="M 44.8,49.3 C 44.8,47.9 46.3,47.1 47.5,47.8 L 53.5,51.3 C 54.7,52 54.7,56 53.5,56.7 L 47.5,60.2 C 46.3,60.9 44.8,60.1 44.8,58.7 Z" fill="#FFFFFF"/>
    `;
    extraRightHtml = `
      <!-- Arcos de sinal de controle remoto emanando da ponta do Play Nuvio -->
      <path d="M 91.5,41.5 A 16,16 0 0,1 91.5,66.5" stroke="#22D3EE" stroke-width="3.2" stroke-linecap="round" fill="none"/>
      <path d="M 98,35.5 A 24,24 0 0,1 98,72.5" stroke="#A855F7" stroke-width="2.8" stroke-linecap="round" fill="none" opacity="0.92"/>
    `;
  } else if (isOpt3) {
    // Opção 3: Nuvio Play + Cursor/Controle Híbrido (Seta de cursor/controle aerodinâmica 100% contida no miolo escuro do Nuvio)
    innerSymbolHtml = `
      <!-- Halo sutil de foco tátil dentro do miolo escuro -->
      <circle cx="47" cy="54" r="10.5" fill="#151C2D" stroke="#38BDF8" stroke-opacity="0.32" stroke-width="1.1"/>
      <!-- Seta de Cursor / Controle Híbrido apontando no eixo do Play com margem escura ao redor -->
      <path d="M 41.5,44.8 L 59.5,52.8 C 60.8,53.4 60.8,55.2 59.4,55.7 L 51.2,58.6 L 53.8,64.1 C 54.2,65 53.7,66.1 52.7,66.5 L 50.6,67.3 C 49.6,67.7 48.5,67.2 48.1,66.3 L 45.5,60.8 L 40.6,64.4 C 39.5,65.2 38.1,64.3 38.3,63 L 40.1,46 C 40.3,44.8 40.6,44.3 41.5,44.8 Z" fill="#FFFFFF"/>
      <circle cx="42" cy="41.8" r="1.9" fill="#22D3EE"/>
    `;
  } else {
    // Opção 1 (Recomendada): Nuvio Play + Controle Direcional no Núcleo (4 setas direcionais D-Pad + Orbe OK 100% contidos no miolo escuro)
    innerSymbolHtml = `
      <!-- Disco tátil interno sutil -->
      <circle cx="47" cy="54" r="11.2" fill="#151C2E" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="1"/>
      <!-- 4 Setas Direcionais (Cima, Baixo, Esquerda, Direita) brancas 100% dentro do miolo escuro -->
      <path d="M 44,44.8 L 47,41.8 L 50,44.8" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <path d="M 44,63.2 L 47,66.2 L 50,63.2" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <path d="M 37.8,51 L 34.8,54 L 37.8,57" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <path d="M 56.2,51 L 59.2,54 L 56.2,57" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <!-- Botão Central OK Luminoso (Branco + núcleo Ciano Nuvio) -->
      <circle cx="47" cy="54" r="4.4" fill="#FFFFFF"/>
      <circle cx="47" cy="54" r="1.9" fill="#0EA5E9"/>
    `;
  }

  return `
    <svg width="${size}" height="${size}" viewBox="0 0 108 108" aria-label="Ícone Nuvio DeskRemote Opção ${variant}">
      <defs>
        <linearGradient id="stageBg_${uid}" x1="10" y1="8" x2="98" y2="100" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#111729"/>
          <stop offset="55%" stop-color="#0A0E1A"/>
          <stop offset="100%" stop-color="#05070D"/>
        </linearGradient>
        <!-- Gradiente Base do Play Oficial do Nuvio: Ciano -> Azul Royal -> Violeta/Magenta -->
        <linearGradient id="nuvioBase_${uid}" x1="18" y1="14" x2="92" y2="88" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#22D3EE"/>
          <stop offset="36%" stop-color="#2563EB"/>
          <stop offset="72%" stop-color="#7C3AED"/>
          <stop offset="100%" stop-color="#D946EF"/>
        </linearGradient>
        <!-- Onda Superior Ciano Luminoso -->
        <linearGradient id="waveCyan_${uid}" x1="18" y1="10" x2="86" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#38BDF8"/>
          <stop offset="55%" stop-color="#22D3EE"/>
          <stop offset="100%" stop-color="#06B6D4"/>
        </linearGradient>
        <!-- Onda Média Azul Royal / Cobalto -->
        <linearGradient id="waveBlue_${uid}" x1="18" y1="24" x2="74" y2="78" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#0284C7"/>
          <stop offset="50%" stop-color="#2563EB"/>
          <stop offset="100%" stop-color="#4F46E5"/>
        </linearGradient>
        <!-- Onda Inferior/Direita Violeta -> Magenta do Nuvio -->
        <linearGradient id="wavePurple_${uid}" x1="28" y1="96" x2="94" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#5B21B6"/>
          <stop offset="45%" stop-color="#9333EA"/>
          <stop offset="100%" stop-color="#E879F9"/>
        </linearGradient>
        <!-- Borda Especular Liquid Glass -->
        <linearGradient id="rim_${uid}" x1="18" y1="12" x2="92" y2="94" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.75"/>
          <stop offset="50%" stop-color="#38BDF8" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#F0ABFC" stop-opacity="0.65"/>
        </linearGradient>
        <clipPath id="playClip_${uid}">
          <path d="${outerPlayPath}"/>
        </clipPath>
      </defs>

      ${!glyphOnly ? `
        <rect x="4" y="4" width="100" height="100" rx="24" fill="url(#stageBg_${uid})"/>
      ` : ''}

      <g transform="translate(${tx}, 0)">
        <!-- Corpo Principal do Play Arredondado do Nuvio com Ondas Fluidas Internas -->
        <g clip-path="url(#playClip_${uid})">
          <path d="${outerPlayPath}" fill="url(#nuvioBase_${uid})"/>
          <!-- Camada Onda 1: Ciano Superior -->
          <path d="M 12,8 L 96,8 L 96,46 C 72,43 56,22 14,23 Z" fill="url(#waveCyan_${uid})"/>
          <!-- Camada Onda 2: Curva Azul Royal / Índigo -->
          <path d="M 14,22 C 52,23 66,46 64,76 L 14,98 Z" fill="url(#waveBlue_${uid})" opacity="0.92"/>
          <!-- Camada Onda 3: Curva Violeta / Magenta Inferior-Direita -->
          <path d="M 28,102 C 26,64 52,42 98,43 L 98,102 Z" fill="url(#wavePurple_${uid})" opacity="0.94"/>
          <!-- Sombra suave na borda esquerda inferior como no ícone original do Nuvio -->
          <path d="M 16,102 C 16,66 32,46 54,42 L 32,102 Z" fill="#1E1B4B" opacity="0.34"/>
        </g>

        <!-- Contorno Especular Fino Liquid Glass na Silhueta do Play -->
        <path d="${outerPlayPath}" fill="none" stroke="url(#rim_${uid})" stroke-width="1.5"/>

        <!-- Miolo Escuro (#101522) em Formato Play Concêntrico (Assinatura do Nuvio) -->
        <path d="${innerCorePath}" fill="#101522" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="1.1"/>

        <!-- Símbolo Interno de Controle Remoto (Opção 1, 2 ou 3) -->
        ${innerSymbolHtml}
      </g>

      ${extraRightHtml}
    </svg>
  `;
}

function renderDesktopCompanionWindow(mode = 'pairing') {
  const isRemoteTray = mode === 'remote-tray';
  const devices = [
    { name: 'Smartphone da Sala', meta: 'Conectado agora • Wi-Fi local (2 ms)', online: true },
    { name: 'Android do Quarto', meta: 'Último acesso: ontem às 22:15', online: false }
  ];
  const trayItems = [
    { label: 'Abrir Nuvio DeskRemote', tag: 'Janela nativa', icon: 'screen', active: true },
    { label: 'Parear celular / QR Code', tag: 'PIN 120s', icon: 'qr', active: false },
    { label: 'Reiniciar servidor', tag: '8787 / 47321', icon: 'restart', active: false },
    { label: 'Sair', tag: 'Encerrar', icon: 'close', active: false }
  ];

  return `
    <div class="device-frame desktop-window" id="device-frame-${isRemoteTray ? 'desktop-companion-tray' : 'desktop-companion'}">
      <div class="app-shell" style="padding:10px 14px 12px;gap:10px;">
        <!-- Barra Superior Flutuante da Janela Nativa (Tauri v2 / WebView2) em Liquid Glass REGULAR -->
        <div class="glass-regular elevated" style="height:52px;border-radius:15px;padding:0 6px 0 12px;display:flex;align-items:center;justify-content:space-between;flex-shrink:0;">
          <div style="display:flex;align-items:center;gap:10px;">
            <div style="width:32px;height:32px;border-radius:9px;overflow:hidden;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
              ${renderBrandIconSvg('A', 32)}
            </div>
            <div>
              <div style="display:flex;align-items:center;gap:7px;">
                <span style="font-size:13px;font-weight:700;color:var(--text-1);">Nuvio DeskRemote Companion</span>
                <span class="s-badge accent">Tauri v2 • WebView2</span>
              </div>
              <div style="font-size:10px;color:var(--text-2);margin-top:1px;">
                Janela nativa Windows (sem navegador) • Controle HTPC + Trackpad + Tela
              </div>
            </div>
          </div>

          <div style="display:flex;align-items:center;gap:4px;">
            <span class="s-badge" style="margin-right:4px;color:var(--status-on);border-color:rgba(52,211,153,0.35);">
              ● Servidor Ativo
            </span>
            <button class="action-btn-48" title="Alternar estado Pareamento / Bandeja" onclick="goScenario('${isRemoteTray ? 'desktop-companion' : 'desktop-companion-tray'}')">
              <span class="vis-pill compact content-cell" style="height:32px;padding:0 10px;">${isRemoteTray ? 'Ver Pareamento QR' : 'Ver Remoto & Bandeja'}</span>
            </button>
            <button class="action-btn-48" aria-label="Minimizar para a bandeja" title="Minimizar para a bandeja">
              <span class="vis-pill compact content-cell" style="width:34px;height:32px;padding:0;">${ico('minus', 14)}</span>
            </button>
            <button class="action-btn-48" aria-label="Fechar para a bandeja" title="Fechar para a bandeja">
              <span class="vis-pill compact content-cell" style="width:34px;height:32px;padding:0;">${ico('close', 14)}</span>
            </button>
          </div>
        </div>

        <!-- Corpo em 2 Colunas (Superfícies internas 100% opacas SEM vidro nos cards e listas) -->
        <div style="flex:1;min-height:0;display:grid;grid-template-columns:346px 1fr;gap:12px;">
          <!-- COLUNA ESQUERDA: Pareamento QR/PIN (ou Aviso 47321 + Menu da Bandeja) & Status -->
          <div style="display:flex;flex-direction:column;gap:10px;min-height:0;">
            ${!isRemoteTray ? `
              <!-- Foco Principal: Pareamento Intuitivo QR Code + PIN de 6 dígitos (120s) -->
              <section class="content-card" style="padding:12px;display:flex;flex-direction:column;gap:9px;">
                <div style="display:flex;align-items:center;justify-content:space-between;">
                  <span class="section-title" style="margin:0;">PAREAMENTO RÁPIDO (QR + PIN)</span>
                  <span class="s-badge accent">Expira em 01:48 (120s)</span>
                </div>

                <div style="display:flex;gap:12px;align-items:center;">
                  <div style="width:112px;height:112px;border-radius:14px;background:#ffffff;color:#090a0d;display:flex;align-items:center;justify-content:center;flex-shrink:0;border:1px solid var(--content-border);box-shadow:0 4px 12px rgba(0,0,0,0.2);">
                    ${ico('qr', 84)}
                  </div>
                  <div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:5px;">
                    <span style="font-size:9.5px;font-weight:700;letter-spacing:0.05em;color:var(--text-2);">PIN DE 6 DÍGITOS (LAN)</span>
                    <div class="content-cell" style="height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:21px;font-weight:800;letter-spacing:0.20em;color:var(--text-1);font-variant-numeric:tabular-nums;">
                      482 915
                    </div>
                    <div style="font-size:10px;color:var(--text-2);line-height:1.3;">
                      Exibido automaticamente sem celular conectado. Escaneie no app Android.
                    </div>
                  </div>
                </div>

                <div class="cw-progress-track" style="height:4px;border-radius:999px;">
                  <div class="cw-progress-fill" style="width:86%;background:var(--ctx-player);"></div>
                </div>

                <button class="action-btn-48" style="width:100%;">
                  <span class="vis-pill content-cell" style="height:36px;">${ico('refresh', 14)} Gerar novo código (120s)</span>
                </button>
              </section>

              <!-- Bloco de Status Claro: Companion (8787), Ponte Nuvio (47321) e IP Wi-Fi -->
              <section class="content-card" style="padding:11px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;flex:1;">
                <div style="display:flex;align-items:center;justify-content:space-between;">
                  <span class="section-title" style="margin:0;">STATUS DOS SERVIÇOS E REDE</span>
                  <span class="s-badge">LAN Wi-Fi</span>
                </div>

                <div class="content-cell" style="padding:7px 10px;border-radius:11px;display:flex;align-items:center;justify-content:space-between;">
                  <div style="display:flex;align-items:center;gap:7px;">
                    <span class="status-dot"></span>
                    <span style="font-size:11px;font-weight:700;color:var(--text-1);">Servidor Companion</span>
                  </div>
                  <span class="s-badge" style="color:var(--status-on);">Ativo • Porta 8787</span>
                </div>

                <div class="content-cell" style="padding:7px 10px;border-radius:11px;display:flex;align-items:center;justify-content:space-between;">
                  <div style="display:flex;align-items:center;gap:7px;">
                    <span class="status-dot"></span>
                    <span style="font-size:11px;font-weight:700;color:var(--text-1);">Ponte Nuvio HTPC</span>
                  </div>
                  <span class="s-badge" style="color:var(--status-on);">Sincronizada • Porta 47321</span>
                </div>

                <div class="content-cell" style="padding:7px 10px;border-radius:11px;display:flex;align-items:center;justify-content:space-between;">
                  <div style="display:flex;align-items:center;gap:7px;">
                    <span style="color:var(--ctx-player);display:flex;">${ico('radio', 14)}</span>
                    <span style="font-size:11px;font-weight:700;color:var(--text-1);">IP Wi-Fi: 192.168.0.50</span>
                  </div>
                  <span class="s-badge">Rede Local</span>
                </div>
              </section>
            ` : `
              <!-- Estado com Aviso Amigável da Ponte Nuvio (Porta 47321) -->
              <section class="content-card" style="padding:11px 12px;display:flex;flex-direction:column;gap:6px;">
                <div style="display:flex;align-items:center;justify-content:space-between;">
                  <span class="section-title" style="margin:0;">STATUS • AVISO AMIGÁVEL DA PONTE NUVIO</span>
                  <span class="s-badge" style="color:var(--status-warn);">Atenção 47321</span>
                </div>

                <div class="content-cell" style="padding:6px 10px;border-radius:10px;display:flex;align-items:center;justify-content:space-between;">
                  <div style="display:flex;align-items:center;gap:7px;">
                    <span class="status-dot"></span>
                    <span style="font-size:11px;font-weight:700;color:var(--text-1);">Companion (Porta 8787) • Wi-Fi 192.168.0.50</span>
                  </div>
                  <span class="s-badge" style="color:var(--status-on);">Online</span>
                </div>

                <div class="content-cell" style="padding:8px 10px;border-radius:11px;border-color:rgba(251,191,36,0.45);display:flex;flex-direction:column;gap:4px;">
                  <div style="display:flex;align-items:center;justify-content:space-between;">
                    <span style="font-size:11px;font-weight:700;color:var(--status-warn);">● Nuvio HTPC fechado ou sem vínculo (Porta 47321)</span>
                  </div>
                  <div style="font-size:10px;color:var(--text-2);line-height:1.3;">
                    Abra o Nuvio HTPC ou ative <b>Ajustes &gt; Controle pelo celular</b> para sincronizar o player.
                  </div>
                </div>
              </section>

              <!-- Menu de Contexto da Bandeja do Sistema (System Tray Context Menu em Liquid Glass REGULAR) -->
              <section class="content-card" style="padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;flex:1;">
                <div style="display:flex;align-items:center;justify-content:space-between;">
                  <span class="section-title" style="margin:0;">BANDEJA DO SISTEMA (TRAY MENU)</span>
                  <span class="s-badge accent">Liquid Glass</span>
                </div>

                <div class="glass-regular elevated" style="border-radius:14px;padding:6px;display:flex;flex-direction:column;gap:2px;">
                  ${trayItems.map(item => `
                    <button class="action-btn-48" style="width:100%;justify-content:space-between;padding:0 4px;" onclick="goScenario('desktop-companion')">
                      <span class="vis-pill ${item.active ? 'primary' : 'content-cell'}" style="width:100%;height:36px;justify-content:space-between;padding:0 10px;">
                        <span style="display:inline-flex;align-items:center;gap:7px;font-size:11px;font-weight:700;">${ico(item.icon, 14)} ${item.label}</span>
                        <span style="font-size:9.5px;opacity:0.8;">${item.tag}</span>
                      </span>
                    </button>
                  `).join('')}
                </div>
              </section>
            `}
          </div>

          <!-- COLUNA DIREITA: Dispositivos Pareados (Revogar 1 clique) & Controles do PC -->
          <div style="display:flex;flex-direction:column;gap:10px;min-height:0;">
            <!-- Lista Opaca de Dispositivos Pareados -->
            <section class="content-card" style="padding:11px 12px;display:flex;flex-direction:column;gap:6px;">
              <div style="display:flex;align-items:center;justify-content:space-between;">
                <span class="section-title" style="margin:0;">DISPOSITIVOS PAREADOS (LISTA OPACA)</span>
                <span class="s-badge">2 celulares</span>
              </div>

              ${devices.map(d => `
                <div class="content-cell" style="min-height:48px;padding:4px 6px 4px 10px;border-radius:12px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <div style="display:flex;align-items:center;gap:8px;min-width:0;">
                    <span class="status-dot" style="background:${d.online ? 'var(--status-on)' : 'var(--text-3)'};"></span>
                    <div style="min-width:0;">
                      <div style="font-size:11.5px;font-weight:700;color:var(--text-1);white-space:nowrap;">${d.name}</div>
                      <div style="font-size:10px;color:var(--text-2);white-space:nowrap;">${d.meta}</div>
                    </div>
                  </div>
                  <button class="action-btn-48" style="min-width:78px;" title="Revogar acesso deste celular">
                    <span class="vis-pill compact content-cell" style="height:32px;padding:0 10px;color:var(--status-err);">Revogar</span>
                  </button>
                </div>
              `).join('')}
            </section>

            <!-- Controles do PC: Caminho Nuvio.exe, Iniciar com Windows e Acesso Remoto (Desligado por padrão) -->
            <section class="content-card" style="padding:11px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;flex:1;">
              <div style="display:flex;align-items:center;justify-content:space-between;">
                <span class="section-title" style="margin:0;">CONTROLES DO COMPUTADOR</span>
                <span class="s-badge" style="color:var(--status-on);">Nuvio.exe autodetectado</span>
              </div>

              <!-- Seletor do caminho do Nuvio.exe -->
              <div style="display:flex;align-items:center;gap:6px;height:48px;">
                <div class="content-cell" style="flex:1;height:38px;border-radius:11px;padding:0 10px;display:flex;flex-direction:column;justify-content:center;min-width:0;">
                  <span style="font-size:9px;font-weight:700;color:var(--status-on);">CAMINHO DO NUVIO HTPC (AUTOMÁTICO)</span>
                  <span style="font-size:10px;font-weight:600;color:var(--text-1);white-space:nowrap;">%LOCALAPPDATA%\\Programs\\Nuvio\\Nuvio.exe</span>
                </div>
                <button class="action-btn-48" style="min-width:92px;">
                  <span class="vis-pill content-cell" style="height:38px;padding:0 10px;font-size:11px;">Procurar...</span>
                </button>
              </div>

              <!-- Toggle 1: Iniciar com o Windows -->
              <div class="content-cell toggle-row" style="min-height:48px;border-radius:12px;padding:0 10px;">
                <div>
                  <div style="font-size:11.5px;font-weight:700;color:var(--text-1);">Iniciar com o Windows</div>
                  <div style="font-size:9.8px;color:var(--text-2);">Executa silenciosamente na bandeja do sistema</div>
                </div>
                <div class="nuvio-switch on"><div class="nuvio-switch-knob"></div></div>
              </div>

              <!-- Toggle 2: Acesso Remoto (fora de casa) — DESLIGADO POR PADRÃO -->
              <div class="content-cell toggle-row" style="min-height:48px;border-radius:12px;padding:0 10px;" onclick="goScenario('${isRemoteTray ? 'desktop-companion' : 'desktop-companion-tray'}')">
                <div>
                  <div style="font-size:11.5px;font-weight:700;color:var(--text-1);">Acesso Remoto (fora de casa)</div>
                  <div style="font-size:9.8px;color:${isRemoteTray ? 'var(--status-on)' : 'var(--text-2)'};">
                    ${isRemoteTray ? 'Ligado • Túnel Cloudflare ativo (PIN continua LAN_ONLY)' : 'Desligado por padrão • Restrito à rede Wi-Fi local'}
                  </div>
                </div>
                <div class="nuvio-switch ${isRemoteTray ? 'on' : ''}"><div class="nuvio-switch-knob"></div></div>
              </div>

              <!-- Rodapé contextual: Resumo da Bandeja (quando OFF) ou URL Cloudflare + Aviso LAN_ONLY (quando ON) -->
              ${!isRemoteTray ? `
                <div class="content-cell" style="min-height:48px;padding:6px 10px;border-radius:11px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <div style="font-size:10px;color:var(--text-2);line-height:1.3;">
                    <b>Bandeja (Tray):</b> Abrir Nuvio DeskRemote • Parear celular / QR • Reiniciar • Sair
                  </div>
                  <span class="s-badge">LAN_ONLY</span>
                </div>
              ` : `
                <div class="content-cell" style="height:48px;padding:0 6px 0 10px;border-radius:11px;border-color:rgba(52,211,153,0.4);display:flex;align-items:center;justify-content:space-between;gap:6px;">
                  <div style="min-width:0;">
                    <div style="font-size:10.5px;font-weight:700;color:var(--text-1);white-space:nowrap;">https://desk-nuvio.trycloudflare.com</div>
                    <div style="font-size:9.2px;font-weight:600;color:var(--status-warn);white-space:nowrap;">Aviso: PIN e novo pareamento continuam LAN_ONLY</div>
                  </div>
                  <button class="action-btn-48" style="min-width:76px;">
                    <span class="vis-pill primary" style="height:32px;padding:0 10px;font-size:10.5px;">${ico('copy', 12)} Copiar</span>
                  </button>
                </div>
              `}
            </section>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderOnboardingBody() {
  return `
    <div class="tab-body morph-in" style="gap:8px;padding-bottom:6px;display:flex;flex-direction:column;justify-content:space-between;">
      <!-- Cabeçalho de boas-vindas (Sem IP fixo pré-configurado) -->
      <section class="content-card" style="padding:10px 12px;display:flex;flex-direction:column;gap:3px;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span class="section-title" style="margin:0;color:var(--ctx-player);">PRIMEIRO ACESSO • NUVIO DESKREMOTE</span>
          <span class="s-badge accent">Sem IP fixo</span>
        </div>
        <div style="font-size:13px;font-weight:700;color:var(--text-1);">Conecte ao seu Computador</div>
        <div style="font-size:10.5px;color:var(--text-2);line-height:1.32;">
          Controle o Nuvio HTPC, mouse/trackpad e tela do PC pela sua rede Wi-Fi local.
        </div>
      </section>

      <!-- 1. Descoberta Automática na Rede Wi-Fi (UDP) -->
      <section class="content-card" style="padding:10px 12px;display:flex;flex-direction:column;gap:6px;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span class="section-title" style="margin:0;">1. DESCOBERTA AUTOMÁTICA NO WI-FI (UDP)</span>
          <span class="s-badge" style="color:var(--status-on);">1 PC na rede</span>
        </div>

        <div class="content-cell" style="min-height:56px;padding:6px 6px 6px 10px;border-radius:14px;border-color:rgba(52,211,153,0.42);display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="display:flex;align-items:center;gap:9px;min-width:0;flex:1;">
            <div style="width:34px;height:34px;border-radius:10px;background:rgba(52,211,153,0.16);color:var(--status-on);display:flex;align-items:center;justify-content:center;flex-shrink:0;">
              ${ico('screen', 17)}
            </div>
            <div style="min-width:0;flex:1;">
              <div style="font-size:12px;font-weight:700;color:var(--text-1);white-space:nowrap;">DESKTOP-SALA</div>
              <div style="font-size:10px;font-weight:600;color:var(--status-on);white-space:nowrap;">192.168.0.50 • Pronto</div>
            </div>
          </div>
          <button class="action-btn-48" style="min-width:88px;" onclick="goScenario('remote-home')">
            <span class="vis-pill primary" style="height:36px;padding:0 11px;font-size:11px;">Conectar</span>
          </button>
        </div>

        <button class="action-btn-48" style="width:100%;">
          <span class="vis-pill content-cell" style="height:34px;font-size:10.5px;">${ico('refresh', 13)} Buscar computadores novamente no Wi-Fi</span>
        </button>
      </section>

      <!-- 2. Botão de Destaque: Escanear QR Code do PC -->
      <section class="content-card" style="padding:10px 12px;display:flex;flex-direction:column;gap:6px;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span class="section-title" style="margin:0;">2. PAREAMENTO INSTANTÂNEO POR CÂMERA</span>
          <span class="s-badge accent">Recomendado</span>
        </div>
        <div style="font-size:10.5px;color:var(--text-2);line-height:1.3;">
          Aponte a câmera para o QR Code exibido na janela do <b>Nuvio DeskRemote Companion</b> no PC:
        </div>
        <button class="action-btn-48" style="width:100%;" onclick="goScenario('ajustes-qr-tile')">
          <span class="vis-pill primary" style="height:40px;font-size:12px;font-weight:700;">${ico('qr', 16)} Escanear QR Code do PC</span>
        </button>
      </section>

      <!-- 3. Opção Discreta de Fallback: Digitar endereço IP manualmente -->
      <section class="content-card" style="padding:10px 12px;display:flex;flex-direction:column;gap:5px;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span class="section-title" style="margin:0;">3. DIGITAR ENDEREÇO IP MANUALMENTE</span>
          <span class="s-badge">Fallback</span>
        </div>

        <div style="display:flex;gap:6px;align-items:center;">
          <div class="structured-input-wrap" style="flex:1;">
            <div class="structured-input" style="height:36px;">
              <input type="text" value="" placeholder="Ex.: 192.168.0.50 (Porta 8787)" aria-label="Digitar endereço IP manualmente" readonly />
            </div>
          </div>
          <button class="action-btn-48" style="min-width:82px;" onclick="goScenario('ajustes')">
            <span class="vis-pill content-cell" style="height:36px;padding:0 10px;font-size:10.5px;">Usar IP</span>
          </button>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
          <button class="action-btn-48" onclick="goScenario('ajustes')">
            <span class="vis-pill content-cell" style="height:34px;font-size:10.5px;">${ico('keyboard', 13)} Código PIN</span>
          </button>
          <button class="action-btn-48" onclick="goScenario('ajustes')">
            <span class="vis-pill content-cell" style="height:34px;font-size:10.5px;">${ico('bolt', 13)} Acordar PC</span>
          </button>
        </div>
      </section>
    </div>
  `;
}

function renderResponsivoBody() {
  return `
    <div class="tab-body morph-in" style="gap:7px;padding-bottom:6px;display:flex;flex-direction:column;justify-content:space-between;">
      <!-- 1. RemoteScreen.kt: Escala computeCockpitMetrics(maxWidth, maxHeight) em 320 dp -->
      <section class="content-card" style="padding:9px 10px;display:flex;flex-direction:column;gap:5px;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span class="section-title" style="margin:0;">1. REMOTESCREEN • ESCALA 320 DP (MAXWIDTH + MAXHEIGHT)</span>
          <span class="s-badge accent">Alvos ≥ 48dp</span>
        </div>
        <div style="font-size:10px;color:var(--text-2);line-height:1.28;">
          <b>CompactNarrow (&lt;345dp):</b> Rockers 48×144dp, D-Pad 156dp (OK 48dp) e Satélites 36dp em hitbox 48dp sem espremer:
        </div>

        <!-- Simulação fiel da largura útil de uma tela estreita de 320dp (300px internos) -->
        <div style="width:304px;margin:0 auto;padding:4px 6px;border-radius:16px;border:1px dashed var(--content-border);display:flex;align-items:center;justify-content:space-between;">
          <!-- Coluna Esquerda (48dp) -->
          <div style="display:flex;flex-direction:column;align-items:center;gap:4px;">
            <button class="glass-circle" aria-label="Voltar 320dp"><span class="glass-circle-vis glass-regular" style="width:36px;height:36px;">${ico('back', 17)}</span></button>
            <div class="glass-rocker glass-regular" style="width:48px;height:144px;">
              <button class="rocker-zone glass-btn" style="width:48px;height:48px;" aria-label="Volume mais 320dp">${ico('plus', 17)}</button>
              <div class="rocker-sep"></div>
              <button class="rocker-mid-btn glass-btn" style="width:48px;height:48px;" aria-label="Mudo 320dp"><span class="rocker-mid-pill" style="width:30px;height:30px;">${ico('mute', 14)}</span></button>
              <div class="rocker-sep"></div>
              <button class="rocker-zone glass-btn" style="width:48px;height:48px;" aria-label="Volume menos 320dp">${ico('minus', 17)}</button>
            </div>
            <button class="glass-circle" aria-label="Detalhes 320dp"><span class="glass-circle-vis glass-regular" style="width:36px;height:36px;">${ico('info', 17)}</span></button>
          </div>

          <!-- D-Pad Escalonado 156x156dp (5 alvos 48x48dp sem interseção) -->
          <div class="glass-dpad glass-regular elevated" style="width:156px;height:156px;position:relative;">
            <button class="dpad-arrow" style="top:2px;left:54px;width:48px;height:48px;" aria-label="Cima 320dp">${ico('chevUp', 19)}</button>
            <button class="dpad-arrow" style="bottom:2px;left:54px;width:48px;height:48px;" aria-label="Baixo 320dp">${ico('chevDown', 19)}</button>
            <button class="dpad-arrow" style="left:2px;top:54px;width:48px;height:48px;" aria-label="Esquerda 320dp">${ico('chevLeft', 19)}</button>
            <button class="dpad-arrow" style="right:2px;top:54px;width:48px;height:48px;" aria-label="Direita 320dp">${ico('chevRight', 19)}</button>
            <button class="glass-dpad-ok glass-btn" style="position:absolute;left:54px;top:54px;width:48px;height:48px;font-size:12.5px;">OK</button>
          </div>

          <!-- Coluna Direita (48dp) -->
          <div style="display:flex;flex-direction:column;align-items:center;gap:4px;">
            <button class="glass-circle" aria-label="Início 320dp"><span class="glass-circle-vis glass-regular" style="width:36px;height:36px;">${ico('home', 17)}</span></button>
            <div class="glass-rocker glass-regular" style="width:48px;height:144px;">
              <button class="rocker-zone glass-btn" style="width:48px;height:48px;" aria-label="Canal mais 320dp">${ico('chevUp', 18)}</button>
              <div class="rocker-sep"></div>
              <button class="rocker-mid-btn glass-btn" style="width:48px;height:48px;" aria-label="Canais 320dp"><span style="font-size:10px;font-weight:700;color:var(--text-2);">CH</span></button>
              <div class="rocker-sep"></div>
              <button class="rocker-zone glass-btn" style="width:48px;height:48px;" aria-label="Canal menos 320dp">${ico('chevDown', 18)}</button>
            </div>
            <button class="glass-circle" aria-label="Tela cheia 320dp"><span class="glass-circle-vis glass-regular" style="width:36px;height:36px;">${ico('fullscreen', 17)}</span></button>
          </div>
        </div>
      </section>

      <!-- 2. TrackpadScreen.kt: 4 Chips de Ação Rápida Responsivos (Sem Truncar) -->
      <section class="content-card" style="padding:9px 10px;display:flex;flex-direction:column;gap:6px;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span class="section-title" style="margin:0;">2. TRACKPADSCREEN • 4 CHIPS SEM TRUNCAMENTO</span>
          <span class="s-badge">Zero "..."</span>
        </div>

        <div style="font-size:9.8px;font-weight:700;color:var(--text-2);">
          A. Tela Estreita (328–359 dp): 4 colunas com rótulos curtos canônicos (11sp)
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;">
          <button class="pc-chip-hit"><span class="pc-chip-vis content-cell" style="height:40px;font-size:10.5px;">${ico('keyboard', 13)}<span>Teclado</span></span></button>
          <button class="pc-chip-hit"><span class="pc-chip-vis content-cell" style="height:40px;font-size:10.5px;">${ico('drag', 13)}<span>Arrastar</span></span></button>
          <button class="pc-chip-hit"><span class="pc-chip-vis content-cell" style="height:40px;font-size:10.5px;">${ico('mute', 13)}<span>Mudo</span></span></button>
          <button class="pc-chip-hit"><span class="pc-chip-vis content-cell" style="height:40px;font-size:10.5px;">${ico('monitorOff', 13)}<span>Tela Off</span></span></button>
        </div>

        <div style="font-size:9.8px;font-weight:700;color:var(--text-2);margin-top:2px;">
          B. Fonte Grande (fontScale ≥ 1.25x) ou &lt; 328 dp: quebra limpa em grade 2×2
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;">
          <button class="action-btn-48"><span class="vis-pill content-cell" style="width:100%;height:38px;font-size:12px;">${ico('keyboard', 14)} Teclado</span></button>
          <button class="action-btn-48"><span class="vis-pill content-cell" style="width:100%;height:38px;font-size:12px;">${ico('drag', 14)} Arrastar</span></button>
          <button class="action-btn-48"><span class="vis-pill content-cell" style="width:100%;height:38px;font-size:12px;">${ico('mute', 14)} Mudo PC</span></button>
          <button class="action-btn-48"><span class="vis-pill content-cell" style="width:100%;height:38px;font-size:12px;">${ico('monitorOff', 14)} Apagar tela</span></button>
        </div>
      </section>
    </div>
  `;
}

function renderIconesWindow() {
  const proposals = [
    {
      id: '1',
      badge: 'OPÇÃO 1 • RECOMENDADA',
      title: 'Nuvio Play + Controle Direcional',
      desc: 'Mantém 100% o Play arredondado fluido oficial do Nuvio (ondas ciano -> azul -> violeta) e substitui o miolo escuro por 4 setas direcionais (D-Pad) + ponto OK.',
      diff: 'Reconhecimento imediato da marca Nuvio com leitura clara de Controle Remoto.'
    },
    {
      id: '2',
      badge: 'OPÇÃO 2 • SINAL REMOTO',
      title: 'Nuvio Play + Ondas de Sinal Remoto',
      desc: 'O Play fluido oficial do Nuvio com botão tátil concêntrico no núcleo escuro e 2 arcos luminosos de transmissão/sinal remoto na ponta direita.',
      diff: 'Minimalista e dinâmico, com visual de app companion oficial do Nuvio.'
    },
    {
      id: '3',
      badge: 'OPÇÃO 3 • CURSOR HÍBRIDO',
      title: 'Nuvio Play + Cursor/Controle Híbrido',
      desc: 'O Play fluido do Nuvio cujo símbolo branco central no miolo escuro se transforma em uma seta aerodinâmica de cursor/controle.',
      diff: 'Une a identidade do Nuvio ao controle de HTPC + PC em uma peça única sem poluição.'
    }
  ];

  return `
    <div class="device-frame desktop-window" id="device-frame-icones">
      <div class="app-shell" style="padding:10px 14px 12px;gap:10px;">
        <!-- Topo Liquid Glass da Prancha de Ícones V2 -->
        <div class="glass-regular elevated" style="height:52px;border-radius:15px;padding:0 12px;display:flex;align-items:center;justify-content:space-between;flex-shrink:0;">
          <div>
            <div style="display:flex;align-items:center;gap:8px;">
              <span style="font-size:13px;font-weight:700;color:var(--text-1);">Nuvio DeskRemote — 3 Opções de Ícone Alinhadas à Marca Nuvio</span>
              <span class="s-badge accent">Play Fluido Nuvio</span>
            </div>
            <div style="font-size:10px;color:var(--text-2);margin-top:1px;">
              Silhueta e ondas originais do Nuvio (ciano → azul → violeta/magenta) adaptadas para Controle Remoto
            </div>
          </div>
          <span class="s-badge" style="color:var(--status-on);">Glifo • Squircle • Círculo • Tray 16px</span>
        </div>

        <!-- 3 Colunas Comparativas (Opções 1, 2 e 3) -->
        <div style="flex:1;min-height:0;display:grid;grid-template-columns:repeat(3,1fr);gap:11px;">
          ${proposals.map((p, idx) => `
            <section class="content-card" style="padding:11px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">
              <div style="display:flex;flex-direction:column;gap:2px;">
                <div style="display:flex;align-items:center;justify-content:space-between;">
                  <span class="s-badge ${idx === 0 ? 'accent' : ''}">${p.badge}</span>
                  <span style="font-size:9.5px;font-weight:700;color:var(--text-3);">Nuvio DNA</span>
                </div>
                <div style="font-size:12px;font-weight:700;color:var(--text-1);margin-top:2px;">${p.title}</div>
              </div>

              <!-- Preview Principal: Glifo Puro (estilo nuvio_app_icon.png) + Squircle Android/Windows + Círculo -->
              <div class="content-cell" style="padding:10px 8px;border-radius:16px;display:flex;align-items:center;justify-content:space-around;gap:6px;">
                <!-- Glifo Puro Recortado em Destaque Grande -->
                <div style="filter:drop-shadow(0 8px 16px rgba(0,0,0,0.48));display:flex;flex-direction:column;align-items:center;gap:3px;">
                  ${renderBrandIconSvg(p.id, 104, true)}
                  <span style="font-size:8.5px;font-weight:700;color:var(--text-3);">Glifo Nuvio</span>
                </div>

                <!-- Coluna de Aplicações: Squircle Android, Círculo Launcher e Bandeja Windows -->
                <div style="display:flex;flex-direction:column;align-items:center;gap:6px;">
                  <!-- Android Adaptive Squircle -->
                  <div style="display:flex;align-items:center;gap:6px;">
                    <div style="width:46px;height:46px;border-radius:11px;overflow:hidden;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 10px rgba(0,0,0,0.35);" title="Android Squircle">
                      ${renderBrandIconSvg(p.id, 46, false)}
                    </div>
                    <!-- Android Circular Mask -->
                    <div style="width:44px;height:44px;border-radius:50%;overflow:hidden;border:1px solid var(--content-border);display:flex;align-items:center;justify-content:center;background:#090d18;" title="Android Round Icon">
                      ${renderBrandIconSvg(p.id, 38, true)}
                    </div>
                  </div>
                  <span style="font-size:8.5px;font-weight:700;color:var(--text-3);">Squircle &amp; Círculo</span>
                </div>
              </div>

              <div style="font-size:10px;color:var(--text-2);line-height:1.33;">
                ${p.desc}
              </div>

              <div class="content-cell" style="padding:6px 8px;border-radius:10px;font-size:9.5px;color:var(--text-1);line-height:1.26;">
                <b style="color:var(--ctx-player);">Por que funciona:</b> ${p.diff}
              </div>

              <!-- Simulação na Barra de Tarefas / Bandeja do Windows 11 (16px) -->
              <div class="content-cell" style="height:34px;padding:0 9px;border-radius:9px;background:#080b12;color:#f5f5f7;display:flex;align-items:center;justify-content:space-between;font-size:9.5px;">
                <span style="display:inline-flex;align-items:center;gap:6px;font-weight:600;">
                  ${renderBrandIconSvg(p.id, 18, true)}
                  <span>Bandeja Win11 (16px)</span>
                </span>
                <span style="color:#34d399;font-weight:700;">● Ativo 21:42</span>
              </div>

              <button class="action-btn-48" style="width:100%;" onclick="goScenario('desktop-companion')">
                <span class="vis-pill ${idx === 0 ? 'primary' : 'content-cell'}" style="height:36px;font-size:11px;">
                  ${idx === 0 ? 'Opção 1 (Recomendada)' : `Escolher Opção ${p.id}`}
                </span>
              </button>
            </section>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

function renderV054PowerAndShortcuts() {
  const powerActions = [
    { id: 'lock', title: 'Bloquear / Lock', sub: 'Win+L • Imediato (1 toque)', tag: '1 toque', icon: 'focus', armed: false, danger: false },
    { id: 'sleep', title: 'Suspender / Sleep', sub: 'Exige 2º toque p/ confirmar', tag: '2º toque', icon: 'moon', armed: false, danger: false },
    { id: 'restart', title: 'Reiniciar / Restart', sub: 'Ação destrutiva • 2º toque', tag: '2º toque', icon: 'restart', armed: false, danger: true },
    { id: 'shutdown', title: 'Desligar / Shut down', sub: 'Selecionado • Confirme abaixo', tag: 'Confirmar?', icon: 'powerDisplay', armed: true, danger: true }
  ];

  return `
    <div class="tab-body morph-in" style="padding:0 12px 6px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">
      <!-- FASE 1A: Folha Flutuante "Energia do PC" (GlassVariant.REGULAR + Células Opacas ContentCellSurface) -->
      <section class="glass-regular elevated" role="dialog" aria-label="Energia do PC" style="border-radius:22px;padding:10px 11px;display:flex;flex-direction:column;gap:5px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;height:48px;">
          <div style="min-width:0;">
            <div style="font-size:9px;font-weight:800;letter-spacing:0.05em;color:var(--ctx-player);">FASE 1A • MODO PC (TRACKPAD &amp; MAIS PC)</div>
            <div style="font-size:12.5px;font-weight:800;color:var(--text-1);white-space:nowrap;">Energia do PC • PC Power</div>
            <div style="font-size:9.5px;color:var(--text-2);white-space:nowrap;">Ações destrutivas exigem 2º toque de confirmação</div>
          </div>
          <button class="float-close-btn" aria-label="Fechar Energia do PC" onclick="goScenario('trackpad')">
            <span class="float-close-vis content-cell">${ico('close', 14)}</span>
          </button>
        </div>

        <!-- Grade 2x2 de Células 100% Opacas (ContentCellSurface — ZERO vidro aninhado) -->
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;">
          ${powerActions.map(a => `
            <button class="content-cell" style="min-height:50px;padding:5px 8px;border-radius:13px;text-align:left;display:flex;flex-direction:column;justify-content:center;gap:2px;cursor:pointer;font-family:var(--font-ui);${a.armed ? 'border:1.5px solid var(--status-err);' : ''}">
              <div style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:4px;">
                <span style="font-size:10.5px;font-weight:700;color:${a.armed ? 'var(--status-err)' : 'var(--text-1)'};display:inline-flex;align-items:center;gap:4px;white-space:nowrap;">
                  ${ico(a.icon, 13)} ${a.title.split(' / ')[0]}
                </span>
                <span class="s-badge" style="font-size:8.5px;padding:1px 5px;${a.armed ? 'color:var(--status-err);border-color:rgba(248,113,113,0.45);' : ''}">${a.tag}</span>
              </div>
              <div style="font-size:9px;color:var(--text-2);white-space:nowrap;">${a.sub}</div>
            </button>
          `).join('')}
        </div>

        <!-- Passo de Confirmação Obrigatória para Ação Destrutiva Armada (Desligar PC) -->
        <div class="content-card" style="padding:5px 8px;border-radius:13px;border-color:rgba(248,113,113,0.42);display:flex;flex-direction:column;gap:3px;">
          <div style="display:flex;align-items:center;justify-content:space-between;font-size:9.5px;">
            <span style="font-weight:700;color:var(--status-err);">Confirmar desligamento do Windows?</span>
            <span style="color:var(--text-3);font-weight:600;">EN: Confirm Shut down?</span>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1.25fr;gap:6px;height:48px;align-items:center;">
            <button class="action-btn-48" onclick="goScenario('trackpad')">
              <span class="vis-pill content-cell" style="width:100%;height:34px;font-size:10.5px;font-weight:700;">Cancelar / Cancel</span>
            </button>
            <button class="action-btn-48" onclick="goScenario('trackpad')">
              <span class="vis-pill" style="width:100%;height:34px;font-size:10.5px;font-weight:700;background:rgba(248,113,113,0.18);border:1.5px solid var(--status-err);color:var(--status-err);">Desligar agora (2º toque)</span>
            </button>
          </div>
        </div>
      </section>

      <!-- FASE 1B: RemoteTextInputBar com Chip "Menos ▴ / Mais ▾" e 2 Sub-linhas de Atalhos (>= 48dp em 360dp) -->
      <section class="glass-regular elevated" aria-label="Teclado Remoto com Atalhos Expandidos" style="border-radius:20px;padding:6px;display:flex;flex-direction:column;gap:2px;">
        <div style="display:flex;align-items:center;justify-content:space-between;padding:0 4px 2px;">
          <span style="font-size:8.8px;font-weight:800;letter-spacing:0.05em;color:var(--ctx-player);">FASE 1B • REMOTETEXTINPUTBAR (CHIP MAIS ▾ EXPANDIDO • ≥ 48DP)</span>
          <span style="font-size:8.8px;font-weight:700;color:var(--status-on);">Zero truncamento em 360dp</span>
        </div>

        <!-- Linha 1: 6 teclas padrão (>= 48x48px) -->
        <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:4px;height:48px;align-items:center;">
          ${['ESC', 'TAB', 'ALT+TAB', 'WIN', 'CTRL+C', 'CTRL+V'].map(k => `
            <button class="action-btn-48"><span class="vis-pill content-cell" style="height:32px;border-radius:10px;padding:0 2px;font-size:9.8px;font-weight:700;">${k}</span></button>
          `).join('')}
        </div>

        <!-- Linha 2: 5 teclas + Chip "Menos ▴" (Mais ▾) ativo (>= 48x48px) -->
        <div style="display:grid;grid-template-columns:repeat(6,1fr);gap:4px;height:48px;align-items:center;">
          ${['Del', '▲', '▼', 'Espaço', 'Enter'].map(k => `
            <button class="action-btn-48"><span class="vis-pill content-cell" style="height:32px;border-radius:10px;padding:0 2px;font-size:9.8px;font-weight:700;">${k}</span></button>
          `).join('')}
          <button class="action-btn-48" aria-label="Recolher mais atalhos">
            <span class="vis-pill primary" style="height:32px;border-radius:10px;padding:0 2px;font-size:9.8px;font-weight:700;">Menos ▴</span>
          </button>
        </div>

        <!-- Sub-linha 3A Expandida: 4 atalhos do servidor (Win+D, Win+Tab, Ctrl+Z, Ctrl+W) -->
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;height:48px;align-items:center;">
          ${['Win+D', 'Win+Tab', 'Ctrl+Z', 'Ctrl+W'].map(k => `
            <button class="action-btn-48"><span class="vis-pill content-cell" style="height:32px;border-radius:10px;padding:0 4px;font-size:10px;font-weight:700;border-color:rgba(196,181,253,0.35);">${k}</span></button>
          `).join('')}
        </div>

        <!-- Sub-linha 3B Expandida: 3 atalhos do servidor (F5, Ctrl+Shift+Esc sem truncar, Alt+F4) -->
        <div style="display:grid;grid-template-columns:0.85fr 1.45fr 0.90fr;gap:4px;height:48px;align-items:center;">
          <button class="action-btn-48"><span class="vis-pill content-cell" style="height:32px;border-radius:10px;padding:0 4px;font-size:10px;font-weight:700;border-color:rgba(196,181,253,0.35);">F5</span></button>
          <button class="action-btn-48"><span class="vis-pill content-cell" style="height:32px;border-radius:10px;padding:0 4px;font-size:10px;font-weight:700;border-color:rgba(196,181,253,0.35);">Ctrl+Shift+Esc</span></button>
          <button class="action-btn-48"><span class="vis-pill content-cell" style="height:32px;border-radius:10px;padding:0 4px;font-size:10px;font-weight:700;color:var(--status-err);border-color:rgba(248,113,113,0.38);">Alt+F4</span></button>
        </div>

        <!-- Linha de Input de Texto em Tempo Real -->
        <div style="display:flex;align-items:center;gap:4px;height:48px;">
          <div class="structured-input-wrap" style="flex:1;">
            <div class="structured-input" style="height:38px;border-radius:12px;padding:0 10px;">
              <input type="text" value="" placeholder="Digitar no PC…" aria-label="Digitar no PC em tempo real" readonly />
            </div>
          </div>
          <button class="action-btn-48" aria-label="Backspace no PC"><span class="vis-pill content-cell" style="width:38px;height:38px;border-radius:12px;padding:0;">${ico('backspace', 16)}</span></button>
          <button class="action-btn-48" aria-label="Enviar Enter"><span class="vis-pill primary" style="width:38px;height:38px;border-radius:12px;padding:0;">${ico('chevRight', 16)}</span></button>
          <button class="action-btn-48" aria-label="Fechar teclado" onclick="goScenario('trackpad')"><span class="vis-pill content-cell" style="width:38px;height:38px;border-radius:12px;padding:0;">${ico('close', 16)}</span></button>
        </div>
      </section>
    </div>
  `;
}

function renderV054CanhotoAndTheme() {
  const isLight = state.theme === 'light';
  return `
    <div class="tab-body morph-in" style="padding:0 12px 6px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">
      <!-- FASE 1C (PARTE 1): Trackpad com Modo Canhoto (Trilha ROLAR 48dp à Esquerda) + Chip Energia -->
      <div style="display:flex;flex-direction:column;gap:6px;flex:1;min-height:0;">
        <div class="pc-actions-strip">
          <button class="pc-chip-hit" onclick="goScenario('v054-power-shortcuts')">
            <span class="pc-chip-vis content-cell">${ico('keyboard', 14)}<span>Teclado</span></span>
          </button>
          <button class="pc-chip-hit">
            <span class="pc-chip-vis content-cell">${ico('drag', 14)}<span>Arrastar</span></span>
          </button>
          <button class="pc-chip-hit">
            <span class="pc-chip-vis content-cell">${ico('mute', 14)}<span>Mudo PC</span></span>
          </button>
          <button class="pc-chip-hit" onclick="goScenario('v054-power-shortcuts')">
            <span class="pc-chip-vis content-cell" style="border-color:rgba(196,181,253,0.38);">${ico('powerDisplay', 14)}<span>Energia</span></span>
          </button>
        </div>

        <!-- Linha Invertida (Modo Canhoto): Trilha de Rolagem 48dp à ESQUERDA + Área Tátil à DIREITA -->
        <div class="trackpad-row" style="flex:1;min-height:0;">
          <div class="scroll-rail" aria-label="Trilha de rolagem à esquerda (Modo Canhoto)" style="border-color:var(--ctx-player);">
            ${ico('chevUp', 16)}
            <div style="display:flex;flex-direction:column;align-items:center;gap:2px;">
              <span class="s-badge accent" style="font-size:8px;padding:1px 4px;">ESQ</span>
              <span style="font-size:9px;font-weight:700;letter-spacing:0.06em;">ROLAR</span>
            </div>
            ${ico('chevDown', 16)}
          </div>

          <div class="trackpad-pad">
            <span class="s-badge accent" style="font-size:9px;">Modo Canhoto Ativo • Trilha à Esquerda</span>
            <div style="font-size:12px;font-weight:700;color:var(--text-1);margin-top:2px;">Área tátil do PC</div>
            <div style="font-size:10px;color:var(--text-3);line-height:1.38;">
              Rolagem de 1 dedo ao alcance do polegar esquerdo<br>
              1 toque: esquerdo • 2 dedos: direito/rolar
            </div>
          </div>
        </div>

        <div class="clicks-3-row">
          <button class="action-btn-48"><span class="vis-pill content-cell" style="height:36px;">Esquerdo</span></button>
          <button class="action-btn-48"><span class="vis-pill content-cell" style="height:36px;">Meio</span></button>
          <button class="action-btn-48"><span class="vis-pill content-cell" style="height:36px;">Direito</span></button>
        </div>

        <!-- Toggle Modo Canhoto integrado ao card do Trackpad (>= 48dp) -->
        <div class="content-card" style="padding:4px 10px;border-radius:16px;display:flex;align-items:center;justify-content:space-between;min-height:48px;">
          <div style="min-width:0;">
            <div style="font-size:11px;font-weight:700;color:var(--text-1);">Modo Canhoto (trilha à esquerda)</div>
            <div style="font-size:9.5px;color:var(--text-2);">EN: Left-handed scroll rail • Cursor 1,8x</div>
          </div>
          <button class="action-btn-48" aria-label="Alternar Modo Canhoto" onclick="goScenario('trackpad')" style="padding:0 4px;">
            <div class="nuvio-switch on">
              <div class="nuvio-switch-knob"></div>
            </div>
          </button>
        </div>
      </div>

      <!-- FASE 1C (PARTE 2): Seletor de Tema (Sistema | Escuro | Claro) em Ajustes > Interação e Tela -->
      <section class="content-card" style="padding:8px 11px;border-radius:18px;display:flex;flex-direction:column;gap:4px;flex-shrink:0;">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span class="section-title" style="margin:0;">FASE 1C • AJUSTES &gt; TEMA DO APLICATIVO (APPTHEMEMODE)</span>
          <span class="s-badge accent">WCAG AA</span>
        </div>
        <div style="font-size:9.8px;color:var(--text-2);">
          Aparência / Theme: escolha entre seguir o Android ou fixar Sala Escura / Fundo Claro:
        </div>
        <div class="profile-seg-4" style="grid-template-columns:repeat(3,minmax(0,1fr));height:48px;">
          <div class="profile-seg-bg"></div>
          <button class="profile-pill-btn" onclick="setTheme('dark')">
            <span class="profile-pill-vis">Sistema / System</span>
          </button>
          <button class="profile-pill-btn ${!isLight ? 'active' : ''}" onclick="setTheme('dark')">
            <span class="profile-pill-vis">Escuro / Dark</span>
          </button>
          <button class="profile-pill-btn ${isLight ? 'active' : ''}" onclick="setTheme('light')">
            <span class="profile-pill-vis">Claro / Light</span>
          </button>
        </div>
      </section>
    </div>
  `;
}

function renderV054RemoteSwipePad() {
  return `
    <div class="tab-body morph-in">
      <div class="remote-layout">
        <div class="cockpit-wrap">
          <!-- Topo do Cockpit: Satélite Voltar + Alternador Discreto [ D-Pad | Gestos ] + Satélite Início -->
          <div class="sat-row" style="align-items:center;">
            <button class="glass-circle" aria-label="Voltar"><span class="glass-circle-vis glass-regular">${ico('back', 19)}</span></button>

            <div role="tablist" aria-label="Modo de navegação do controle" style="position:relative;width:156px;height:48px;display:grid;grid-template-columns:1fr 1fr;align-items:center;">
              <div class="glass-regular" style="position:absolute;left:0;right:0;top:7px;bottom:7px;border-radius:999px;pointer-events:none;"></div>
              <button class="action-btn-48" role="tab" aria-selected="false" onclick="goScenario('remote-home')" style="position:relative;z-index:2;">
                <span style="height:28px;width:100%;margin:0 3px;border-radius:999px;display:flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:700;color:var(--text-2);">D-Pad</span>
              </button>
              <button class="action-btn-48" role="tab" aria-selected="true" style="position:relative;z-index:2;">
                <span style="height:28px;width:100%;margin:0 3px;border-radius:999px;background-color:var(--pill-active-bg-color);background-image:var(--pill-active-bg);border:1px solid var(--pill-active-border);box-shadow:var(--pill-active-inset);color:var(--pill-active-fg);display:flex;align-items:center;justify-content:center;font-size:10.5px;font-weight:700;">Gestos</span>
              </button>
            </div>

            <button class="glass-circle" aria-label="Início"><span class="glass-circle-vis glass-regular">${ico('home', 19)}</span></button>
          </div>

          <!-- Meio do Cockpit: Rocker VOL intacto + PrecisionSwipePad Gestual + Rocker CH intacto -->
          <div class="cockpit-mid">
            <div class="glass-rocker glass-regular">
              <button class="rocker-zone glass-btn" aria-label="Aumentar volume">${ico('plus', 19)}</button>
              <div class="rocker-sep"></div>
              <button class="rocker-mid-btn glass-btn" aria-label="Mudo"><span class="rocker-mid-pill">${ico('mute', 16)}</span></button>
              <div class="rocker-sep"></div>
              <button class="rocker-zone glass-btn" aria-label="Diminuir volume">${ico('minus', 19)}</button>
            </div>

            <!-- Superfície Tátil Gestual (PrecisionSwipePad — GlassVariant.REGULAR elevated) -->
            <button class="glass-regular elevated" aria-label="Superfície de toque gestual do Nuvio: deslizar para setas, toque para OK, segurar para Voltar" style="width:184px;height:184px;border-radius:46px;position:relative;display:flex;align-items:center;justify-content:center;cursor:pointer;font-family:var(--font-ui);padding:0;background-image:radial-gradient(var(--trackpad-dots) 1.25px, transparent 1.25px), var(--glass-reg-bg-elevated);background-size:16px 16px, 100% 100%;">
              <!-- Indicadores direcionais sutis nas 4 bordas (pointer-events:none) -->
              <span aria-hidden="true" style="position:absolute;top:8px;left:50%;transform:translateX(-50%);color:var(--text-2);opacity:0.65;pointer-events:none;">${ico('chevUp', 18)}</span>
              <span aria-hidden="true" style="position:absolute;bottom:8px;left:50%;transform:translateX(-50%);color:var(--text-2);opacity:0.65;pointer-events:none;">${ico('chevDown', 18)}</span>
              <span aria-hidden="true" style="position:absolute;left:8px;top:50%;transform:translateY(-50%);color:var(--text-2);opacity:0.65;pointer-events:none;">${ico('chevLeft', 18)}</span>
              <span aria-hidden="true" style="position:absolute;right:8px;top:50%;transform:translateY(-50%);color:var(--text-2);opacity:0.65;pointer-events:none;">${ico('chevRight', 18)}</span>

              <!-- Núcleo central informativo do Swipe Pad (sem círculo ou moldura interna) -->
              <span style="width:124px;height:124px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:6px;text-align:center;pointer-events:none;">
                <span style="color:var(--ctx-player);display:flex;">${ico('touch', 20)}</span>
                <span style="font-size:10.5px;font-weight:800;letter-spacing:0.04em;color:var(--text-1);">SWIPE PAD</span>
                <span style="font-size:9px;font-weight:600;color:var(--text-2);line-height:1.28;">
                  Deslizar: Setas<br>
                  1 Toque: <b>OK</b><br>
                  Segurar: <b>Voltar</b>
                </span>
              </span>
            </button>

            <div class="glass-rocker glass-regular">
              <button class="rocker-zone glass-btn" aria-label="Canal acima">${ico('chevUp', 20)}</button>
              <div class="rocker-sep"></div>
              <span class="rocker-label">CH</span>
              <div class="rocker-sep"></div>
              <button class="rocker-zone glass-btn" aria-label="Canal abaixo">${ico('chevDown', 20)}</button>
            </div>
          </div>

          <!-- Satélites Inferiores Intactos -->
          <div class="sat-row">
            <button class="glass-circle" aria-label="Detalhes"><span class="glass-circle-vis glass-regular">${ico('info', 19)}</span></button>
            <button class="glass-circle" aria-label="Tela cheia"><span class="glass-circle-vis glass-regular">${ico('fullscreen', 19)}</span></button>
          </div>
        </div>

        ${renderDynamicDock('remote-home')}
      </div>
    </div>
  `;
}

function renderV054AppsMiniPlayer() {
  const filters = ['Todos', 'Filmes', 'Séries', 'TV', 'Não assistidos'];
  const posters = [
    { title: 'Severance', sub: 'Série · 2 temp.', badge: 'S01 ✓', cls: '', series: true },
    { title: 'Duna: Parte 2', sub: 'Filme · 4K DV', badge: '✓ Visto', cls: 'p2', series: false }
  ];

  return `
    <div class="tab-body morph-in" style="padding:0 12px 4px;display:flex;flex-direction:column;justify-content:space-between;gap:5px;">
      <!-- Conteúdo Superior da Aba Apps (Assistir) com Cards 100% Opacos -->
      <div style="display:flex;flex-direction:column;gap:5px;flex:1;min-height:0;">
        <div style="display:flex;gap:5px;align-items:center;height:48px;flex-shrink:0;">
          <div class="structured-input-wrap" style="flex:1;">
            <div class="structured-input" style="height:36px;">
              <input type="text" value="" placeholder="Buscar biblioteca e addons…" aria-label="Buscar na biblioteca e addons" readonly />
            </div>
          </div>
          <button class="action-btn-48" aria-label="Busca por voz"><span class="vis-pill content-cell" style="height:36px;width:48px;padding:0;">${ico('mic', 15)}</span></button>
          <button class="action-btn-48" aria-label="Atualizar biblioteca"><span class="vis-pill content-cell" style="height:36px;width:48px;padding:0;">${ico('refresh', 15)}</span></button>
        </div>

        <div class="apps-filter-5">
          ${filters.map((f, i) => `
            <button class="sheet-filter-hit ${i === 0 ? 'active' : ''}">
              <span class="sheet-filter-vis content-cell" style="height:28px;padding:0 4px;font-size:9.5px;">${f}</span>
            </button>
          `).join('')}
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span class="section-title" style="margin:0;">CONTINUAR ASSISTINDO</span>
          <span style="font-size:9.5px;color:var(--text-3);font-weight:600;">Toque retoma na TV</span>
        </div>
        <div class="cw-grid-2">
          <button class="cw-card-btn content-card" style="min-height:94px;padding:5px;" onclick="goScenario('remote-player')">
            <div class="cw-thumb" style="height:50px;">
              ${ico('playPause', 17)}
              <div class="cw-progress-track"><div class="cw-progress-fill" style="width:36%;"></div></div>
            </div>
            <div style="font-size:11px;font-weight:700;color:var(--text-1);white-space:nowrap;">Andor (Tocando)</div>
            <div style="font-size:9.5px;color:var(--text-2);white-space:nowrap;">S01 E03 · 18:42 / 52:10</div>
          </button>
          <button class="cw-card-btn content-card" style="min-height:94px;padding:5px;" onclick="goScenario('remote-player')">
            <div class="cw-thumb alt" style="height:50px;">
              ${ico('playPause', 17)}
              <div class="cw-progress-track"><div class="cw-progress-fill" style="width:82%;"></div></div>
            </div>
            <div style="font-size:11px;font-weight:700;color:var(--text-1);white-space:nowrap;">O Urso</div>
            <div style="font-size:9.5px;color:var(--text-2);white-space:nowrap;">S03 E02 · 11m restantes</div>
          </button>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span class="section-title" style="margin:0;">SUA BIBLIOTECA</span>
          <span class="s-badge">24 títulos</span>
        </div>
        <div class="lib-grid-2">
          ${posters.map(p => `
            <div class="lib-poster-card content-card" style="padding:5px;gap:3px;">
              <div class="lib-poster-art ${p.cls}" style="height:56px;">
                ${ico(p.series ? 'tv' : 'library', 18)}
                <span class="lib-badge-corner">${p.badge}</span>
              </div>
              <div class="lib-card-foot">
                <button class="lib-main-hit" onclick="goScenario('remote-player')">
                  <span style="font-size:10.5px;font-weight:700;color:var(--text-1);white-space:nowrap;">${p.title}</span>
                  <span style="font-size:9px;color:var(--text-2);white-space:nowrap;">${p.sub}</span>
                </button>
                <button class="lib-more-hit" aria-label="Menu de ações de ${p.title}">
                  <span class="lib-more-vis">${ico('more', 13)}</span>
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- FASE 2B: Mini-Player Persistente 100% Opaco (ContentCardSurface — ZERO vidro) acima do dock -->
      <section class="content-card" aria-label="Mini-Player Persistente Opaco" style="border-radius:18px;padding:4px 6px 6px 9px;border:1.5px solid var(--ctx-player);display:flex;flex-direction:column;gap:3px;flex-shrink:0;box-shadow:0 8px 20px rgba(0,0,0,0.34);">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;min-height:48px;">
          <button onclick="goScenario('remote-player')" style="flex:1;min-width:0;min-height:48px;border:none;background:transparent;padding:0;display:flex;align-items:center;gap:8px;text-align:left;cursor:pointer;font-family:var(--font-ui);">
            <div class="np-poster" style="width:36px;height:36px;border-radius:9px;flex-shrink:0;">
              ${ico('library', 15)}
            </div>
            <div style="min-width:0;flex:1;display:flex;flex-direction:column;gap:1px;">
              <span style="font-size:8.5px;font-weight:800;letter-spacing:0.03em;color:var(--ctx-player);white-space:nowrap;">● TOCANDO • 100% OPACO</span>
              <span style="font-size:11.2px;font-weight:800;color:var(--text-1);white-space:nowrap;">Andor · S01 E03</span>
              <span style="font-size:9.5px;color:var(--text-2);white-space:nowrap;">18:42 / 52:10 • Abrir Player ›</span>
            </div>
          </button>

          <div style="display:flex;align-items:center;gap:2px;flex-shrink:0;">
            <button class="action-btn-48" aria-label="Pausar ou reproduzir" onclick="goScenario('remote-player')">
              <span class="vis-pill primary" style="width:36px;height:36px;border-radius:11px;padding:0;">${ico('playPause', 15)}</span>
            </button>
            <button class="action-btn-48" aria-label="Abrir Remote Player" onclick="goScenario('remote-player')">
              <span class="vis-pill content-cell" style="width:34px;height:34px;border-radius:10px;padding:0;">${ico('chevRight', 15)}</span>
            </button>
          </div>
        </div>

        <!-- Barra de progresso fina de 3dp na base do Mini-Player Opaco -->
        <div style="height:3.5px;border-radius:999px;background:var(--content-cell);overflow:hidden;">
          <div style="width:36%;height:100%;border-radius:999px;background:var(--ctx-player);"></div>
        </div>
      </section>
    </div>
  `;
}

function renderV054AndroidWidgets() {
  return `
    <div class="tab-body morph-in" style="padding:0 12px 6px;display:flex;flex-direction:column;justify-content:space-between;gap:7px;">
      <!-- Cabeçalho explicativo da especificação dos Widgets da Home Screen Android -->
      <div class="content-cell" style="padding:6px 10px;border-radius:13px;display:flex;align-items:center;justify-content:space-between;gap:6px;">
        <div>
          <div style="font-size:9px;font-weight:800;letter-spacing:0.05em;color:var(--ctx-player);">FASE 2C • WIDGETS DA TELA INICIAL DO ANDROID</div>
          <div style="font-size:10.5px;font-weight:700;color:var(--text-1);">Superfícies opacas Nuvio • Alvos ≥ 48dp • Zero Material 3</div>
        </div>
        <span class="s-badge accent">4×1 &amp; 4×2</span>
      </div>

      <!-- WIDGET 1: 4x1 — Estado Offline (Wake-on-LAN em 1 toque) -->
      <section class="content-card" aria-label="Widget 4x1 Estado Offline com Wake-on-LAN" style="padding:8px 10px;border-radius:22px;border-color:rgba(251,191,36,0.42);display:flex;flex-direction:column;gap:4px;">
        <div style="display:flex;align-items:center;justify-content:space-between;font-size:9px;font-weight:700;color:var(--text-2);">
          <span>1. WIDGET 4×1 • ESTADO OFFLINE (WAKE-ON-LAN)</span>
          <span style="color:var(--status-warn);">● PC Desligado / Suspenso</span>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:48px;">
          <button onclick="goScenario('ajustes')" style="flex:1;min-width:0;min-height:48px;border:none;background:transparent;padding:0;display:flex;align-items:center;gap:8px;text-align:left;cursor:pointer;font-family:var(--font-ui);">
            <div style="width:34px;height:34px;border-radius:10px;overflow:hidden;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
              ${renderBrandIconSvg('1', 34, false)}
            </div>
            <div style="min-width:0;">
              <div style="font-size:11.5px;font-weight:800;color:var(--text-1);white-space:nowrap;">PC Sala</div>
              <div style="font-size:9.8px;font-weight:700;color:var(--status-warn);white-space:nowrap;">Offline • Toque p/ abrir</div>
            </div>
          </button>

          <button class="action-btn-48" style="min-width:136px;" onclick="goScenario('remote-home')">
            <span class="vis-pill primary" style="width:100%;height:38px;border-radius:13px;padding:0 10px;font-size:10.8px;font-weight:700;">
              ${ico('bolt', 13)} Acordar PC (WoL)
            </span>
          </button>
        </div>
      </section>

      <!-- WIDGET 2: 4x1 — Estado Online Compacto (Status + Play/Pause, Vol -, Vol +, Mudo) -->
      <section class="content-card" aria-label="Widget 4x1 Estado Online Compacto" style="padding:8px 10px;border-radius:22px;display:flex;flex-direction:column;gap:4px;">
        <div style="display:flex;align-items:center;justify-content:space-between;font-size:9px;font-weight:700;color:var(--text-2);">
          <span>2. WIDGET 4×1 • ESTADO ONLINE (CONTROLE RÁPIDO)</span>
          <span style="color:var(--status-on);">● Conectado • 2 ms</span>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;min-height:48px;">
          <button onclick="goScenario('remote-home')" style="flex:1;min-width:48px;min-height:48px;border:none;background:transparent;padding:0;display:flex;align-items:center;gap:7px;text-align:left;cursor:pointer;font-family:var(--font-ui);">
            <div style="width:30px;height:30px;border-radius:9px;overflow:hidden;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
              ${renderBrandIconSvg('1', 30, false)}
            </div>
            <div style="min-width:0;">
              <div style="font-size:11px;font-weight:800;color:var(--text-1);white-space:nowrap;">PC Sala</div>
              <div style="font-size:9.5px;font-weight:700;color:var(--status-on);white-space:nowrap;">● Online</div>
            </div>
          </button>

          <div style="display:flex;align-items:center;gap:2px;flex-shrink:0;">
            <button class="action-btn-48" aria-label="Play ou Pause"><span class="vis-pill primary" style="width:36px;height:36px;border-radius:11px;padding:0;">${ico('playPause', 15)}</span></button>
            <button class="action-btn-48" aria-label="Diminuir volume"><span class="vis-pill content-cell" style="width:36px;height:36px;border-radius:11px;padding:0;">${ico('minus', 15)}</span></button>
            <button class="action-btn-48" aria-label="Aumentar volume"><span class="vis-pill content-cell" style="width:36px;height:36px;border-radius:11px;padding:0;">${ico('plus', 15)}</span></button>
            <button class="action-btn-48" aria-label="Silenciar"><span class="vis-pill content-cell" style="width:36px;height:36px;border-radius:11px;padding:0;">${ico('mute', 15)}</span></button>
          </div>
        </div>
      </section>

      <!-- WIDGET 3: 4x2 — Estado Online Expandido (Now Playing + Progresso + 5 Controles >= 48dp) -->
      <section class="content-card" aria-label="Widget 4x2 Expandido com Now Playing" style="padding:9px 10px;border-radius:24px;display:flex;flex-direction:column;gap:6px;">
        <div style="display:flex;align-items:center;justify-content:space-between;font-size:9px;font-weight:700;color:var(--text-2);">
          <span>3. WIDGET 4×2 • EXPANDIDO (NOW PLAYING + TRANSPORTE)</span>
          <span style="color:var(--ctx-player);">Nuvio HTPC Ativo</span>
        </div>

        <!-- Faixa 1 do Widget 4x2: Now Playing clicável (>= 48dp) -->
        <button class="content-cell" onclick="goScenario('remote-player')" style="width:100%;min-height:54px;padding:6px 9px;border-radius:14px;text-align:left;display:flex;flex-direction:column;justify-content:center;gap:5px;cursor:pointer;font-family:var(--font-ui);">
          <div style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;">
              <div class="np-poster" style="width:32px;height:32px;border-radius:8px;flex-shrink:0;">
                ${ico('library', 14)}
              </div>
              <div style="min-width:0;">
                <div style="font-size:11px;font-weight:800;color:var(--text-1);white-space:nowrap;">Andor · S01 E03 · Acerto de Contas</div>
                <div style="font-size:9.5px;color:var(--text-2);white-space:nowrap;">PC Sala • 18:42 / 52:10 • Termina às 22:34</div>
              </div>
            </div>
            <span class="s-badge accent" style="flex-shrink:0;">4K DV</span>
          </div>
          <div style="width:100%;height:3px;border-radius:999px;background:var(--content-card);overflow:hidden;">
            <div style="width:36%;height:100%;border-radius:999px;background:var(--ctx-player);"></div>
          </div>
        </button>

        <!-- Faixa 2 do Widget 4x2: 5 Botões Táticos (>= 48x48dp) -->
        <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:4px;height:48px;align-items:center;">
          <button class="action-btn-48" aria-label="Volume menos"><span class="vis-pill content-cell" style="height:36px;border-radius:12px;padding:0 4px;font-size:10px;font-weight:700;">Vol −</span></button>
          <button class="action-btn-48" aria-label="Mudo"><span class="vis-pill content-cell" style="height:36px;border-radius:12px;padding:0 4px;font-size:10px;font-weight:700;">Mudo</span></button>
          <button class="action-btn-48" aria-label="Play / Pause"><span class="vis-pill primary" style="height:36px;border-radius:12px;padding:0 4px;font-size:10px;font-weight:700;">${ico('playPause', 14)} Play</span></button>
          <button class="action-btn-48" aria-label="Volume mais"><span class="vis-pill content-cell" style="height:36px;border-radius:12px;padding:0 4px;font-size:10px;font-weight:700;">Vol +</span></button>
          <button class="action-btn-48" aria-label="Abrir Nuvio DeskRemote" onclick="goScenario('remote-home')"><span class="vis-pill content-cell" style="height:36px;border-radius:12px;padding:0 4px;font-size:10px;font-weight:700;">Abrir</span></button>
        </div>
      </section>
    </div>
  `;
}

function renderUpdateAndroidAvailable() {
  const notes = [
    { pt: 'Atualização automática integrada via GitHub Releases', en: 'Built-in auto-update via GitHub Releases' },
    { pt: 'Pareamento rápido por QR Code + PIN de 120s na LAN', en: 'Quick LAN pairing via QR Code + 120s PIN' },
    { pt: 'Cockpit e Trackpad responsivos para telas de 320–360dp', en: 'Responsive Cockpit & Trackpad for 320–360dp screens' }
  ];

  return `
    <div class="tab-body morph-in" style="position:relative;padding:0 12px 6px;display:flex;flex-direction:column;justify-content:center;">
      <!-- Fundo visual inerte do Cockpit + Scrim Translúcido (sem botões de fundo para evitar colisão de foco) -->
      <div aria-hidden="true" style="position:absolute;inset:0 12px 6px;border-radius:24px;overflow:hidden;pointer-events:none;display:flex;flex-direction:column;justify-content:space-between;padding:12px;opacity:0.32;filter:blur(2px);">
        <div style="display:flex;justify-content:space-between;padding:0 8px;">
          <div style="width:38px;height:38px;border-radius:50%;background:var(--content-cell);border:1px solid var(--content-border);"></div>
          <div style="width:38px;height:38px;border-radius:50%;background:var(--content-cell);border:1px solid var(--content-border);"></div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;padding:0 4px;">
          <div style="width:48px;height:148px;border-radius:24px;background:var(--content-cell);border:1px solid var(--content-border);"></div>
          <div style="width:164px;height:164px;border-radius:50%;background:var(--content-cell);border:1px solid var(--content-border);"></div>
          <div style="width:48px;height:148px;border-radius:24px;background:var(--content-cell);border:1px solid var(--content-border);"></div>
        </div>
        <div style="height:108px;border-radius:20px;background:var(--content-card);border:1px solid var(--content-border);"></div>
      </div>

      <!-- Scrim Translúcido sobre o palco -->
      <div aria-hidden="true" style="position:absolute;inset:0 6px 2px;border-radius:26px;background:rgba(5,7,12,0.46);pointer-events:none;"></div>

      <!-- Popup Modal Flutuante Central em Liquid Glass REGULAR (elevated) -->
      <section class="glass-regular elevated" role="dialog" aria-label="Atualização disponível" style="position:relative;z-index:5;border-radius:24px;padding:15px 14px;display:flex;flex-direction:column;gap:10px;">
        <!-- Cabeçalho: Ícone Nuvio + Kicker + Badge de Versão -->
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="display:flex;align-items:center;gap:9px;min-width:0;">
            <div style="width:36px;height:36px;border-radius:10px;overflow:hidden;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
              ${renderBrandIconSvg('1', 36, false)}
            </div>
            <div style="min-width:0;">
              <div style="font-size:9.5px;font-weight:700;letter-spacing:0.05em;color:var(--ctx-player);">GITHUB RELEASE • AUTO-UPDATE</div>
              <div style="font-size:14px;font-weight:800;color:var(--text-1);white-space:nowrap;">Atualização disponível</div>
            </div>
          </div>
          <span class="s-badge accent" style="font-size:10.5px;padding:4px 9px;font-variant-numeric:tabular-nums;">v0.4.3 → v0.5.0</span>
        </div>

        <!-- Subtítulo Bilíngue (PT-BR + EN padrão) + Metadados do APK -->
        <div style="display:flex;flex-direction:column;gap:4px;">
          <div style="font-size:11px;color:var(--text-2);line-height:1.34;">
            Uma nova versão oficial do <b>Nuvio DeskRemote</b> está pronta para baixar e instalar.
          </div>
          <div class="content-cell" style="padding:5px 9px;border-radius:10px;display:flex;align-items:center;justify-content:space-between;font-size:9.8px;">
            <span style="color:var(--text-2);font-weight:600;">EN: <b>Update available</b> • Official release</span>
            <span style="color:var(--status-on);font-weight:700;">APK • 14,2 MB</span>
          </div>
        </div>

        <!-- Bloco Interno 100% Opaco de Novidades (ZERO vidro dentro de vidro) -->
        <div class="content-card" style="padding:10px 11px;border-radius:15px;display:flex;flex-direction:column;gap:6px;">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span class="section-title" style="margin:0;">NOVIDADES • WHAT'S NEW IN v0.5.0</span>
            <span class="s-badge">Offrain-code</span>
          </div>

          <div style="display:flex;flex-direction:column;gap:5px;">
            ${notes.map(n => `
              <div class="content-cell" style="padding:6px 9px;border-radius:10px;display:flex;flex-direction:column;gap:1px;">
                <span style="font-size:10.8px;font-weight:700;color:var(--text-1);">• ${n.pt}</span>
                <span style="font-size:9.6px;color:var(--text-3);">EN: ${n.en}</span>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Nota de segurança e preservação de pareamento -->
        <div style="font-size:9.8px;color:var(--text-2);text-align:center;">
          Seus computadores pareados e ajustes locais são mantidos automaticamente.
        </div>

        <!-- Botões de Ação com Hitbox >= 48x48dp: Mais tarde / Later & Atualizar agora / Update now -->
        <div style="display:grid;grid-template-columns:1fr 1.25fr;gap:8px;height:48px;align-items:center;">
          <button class="action-btn-48" onclick="goScenario('remote-home')">
            <span class="vis-pill content-cell" style="width:100%;height:40px;font-size:11.5px;font-weight:700;">Mais tarde / Later</span>
          </button>
          <button class="action-btn-48" onclick="goScenario('update-android-states')">
            <span class="vis-pill primary" style="width:100%;height:40px;font-size:11.5px;font-weight:700;">${ico('bolt', 14)} Atualizar agora</span>
          </button>
        </div>
      </section>
    </div>
  `;
}

function renderUpdateAndroidStates() {
  return `
    <div class="tab-body morph-in" style="padding:0 12px 6px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;">
      <!-- ESTADO 2: Progresso do Download do APK + Pronto para Instalar -->
      <section class="glass-regular elevated" role="dialog" aria-label="Baixando atualização" style="border-radius:22px;padding:12px 13px;display:flex;flex-direction:column;gap:7px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div style="display:flex;align-items:center;gap:8px;">
            <div style="width:30px;height:30px;border-radius:9px;overflow:hidden;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
              ${renderBrandIconSvg('1', 30, false)}
            </div>
            <div>
              <div style="font-size:9px;font-weight:700;letter-spacing:0.05em;color:var(--ctx-player);">ESTADO 2 • PROGRESSO DO DOWNLOAD</div>
              <div style="font-size:12.5px;font-weight:800;color:var(--text-1);">Baixando atualização… / Downloading…</div>
            </div>
          </div>
          <span class="s-badge accent" style="font-variant-numeric:tabular-nums;">v0.5.0</span>
        </div>

        <!-- Card Opaco de Progresso Linear (68% • 9,6 / 14,2 MB) -->
        <div class="content-card" style="padding:9px 11px;border-radius:14px;display:flex;flex-direction:column;gap:6px;">
          <div style="display:flex;align-items:center;justify-content:space-between;font-size:10.8px;">
            <span style="font-weight:700;color:var(--text-1);">nuvio-deskremote-v0.5.0.apk</span>
            <span style="font-weight:800;color:var(--ctx-player);font-variant-numeric:tabular-nums;">68% • 9,6 / 14,2 MB</span>
          </div>
          <div style="height:6px;border-radius:999px;background:var(--content-cell);overflow:hidden;">
            <div style="width:68%;height:100%;border-radius:999px;background:linear-gradient(90deg,#22d3ee,#818cf8);"></div>
          </div>
          <div class="content-cell" style="padding:5px 8px;border-radius:9px;display:flex;align-items:center;justify-content:space-between;font-size:9.8px;">
            <span style="color:var(--status-on);font-weight:700;">● 100%: Pronto para instalar / Ready to install</span>
            <span style="color:var(--text-3);font-weight:600;">FileProvider APK</span>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1.25fr;gap:8px;height:48px;align-items:center;">
          <button class="action-btn-48" onclick="goScenario('update-android')">
            <span class="vis-pill content-cell" style="width:100%;height:38px;font-size:11px;">Cancelar / Cancel</span>
          </button>
          <button class="action-btn-48" onclick="goScenario('remote-home')">
            <span class="vis-pill primary" style="width:100%;height:38px;font-size:11px;">${ico('check', 14)} Instalar / Install</span>
          </button>
        </div>
      </section>

      <!-- ESTADO 3: Erro de Download / Conexão com Tentar Novamente e Fechar -->
      <section class="glass-regular elevated" role="dialog" aria-label="Erro ao baixar atualização" style="border-radius:22px;padding:12px 13px;display:flex;flex-direction:column;gap:7px;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <div>
            <div style="font-size:9px;font-weight:700;letter-spacing:0.05em;color:var(--status-err);">ESTADO 3 • FALHA DE REDE / ERROR STATE</div>
            <div style="font-size:12.5px;font-weight:800;color:var(--text-1);">Falha ao baixar / Download failed</div>
          </div>
          <span class="s-badge" style="color:var(--status-err);border-color:rgba(248,113,113,0.4);">Erro • Retry</span>
        </div>

        <!-- Card Opaco de Erro -->
        <div class="content-card" style="padding:9px 11px;border-radius:14px;border-color:rgba(248,113,113,0.38);display:flex;flex-direction:column;gap:4px;">
          <div style="font-size:10.5px;font-weight:700;color:var(--status-err);">
            Não foi possível concluir o download do pacote no GitHub Releases.
          </div>
          <div style="font-size:9.8px;color:var(--text-2);line-height:1.3;">
            EN: Could not download the release package. Check your Wi-Fi connection or free storage and try again.
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1.25fr;gap:8px;height:48px;align-items:center;">
          <button class="action-btn-48" onclick="goScenario('remote-home')">
            <span class="vis-pill content-cell" style="width:100%;height:38px;font-size:11px;">Fechar / Close</span>
          </button>
          <button class="action-btn-48" onclick="goScenario('update-android')">
            <span class="vis-pill primary" style="width:100%;height:38px;font-size:11px;">${ico('refresh', 14)} Tentar novamente</span>
          </button>
        </div>
      </section>
    </div>
  `;
}

function renderUpdateDesktopWindow() {
  const desktopNotes = [
    { en: 'Auto-update modal connected to Offrain-code/nuvio-deskremote', pt: 'Popup de atualização automática via GitHub Releases' },
    { en: 'Silent/assisted Windows .exe installer with auto-restart', pt: 'Instalador .exe do Windows com reinício automático' },
    { en: 'Preserves paired phones, LAN PIN policy and Nuvio.exe path', pt: 'Mantém celulares pareados, política LAN_ONLY e Nuvio.exe' }
  ];

  return `
    <div class="device-frame desktop-window" id="device-frame-update-desktop">
      <div class="app-shell" style="padding:10px 14px 12px;gap:10px;position:relative;">
        <!-- Barra Superior Flutuante do Desktop Companion (desktop/ui/styles.css) -->
        <div class="glass-regular elevated" style="height:52px;border-radius:15px;padding:0 10px 0 12px;display:flex;align-items:center;justify-content:space-between;flex-shrink:0;">
          <div style="display:flex;align-items:center;gap:10px;">
            <div style="width:32px;height:32px;border-radius:9px;overflow:hidden;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
              ${renderBrandIconSvg('1', 32, false)}
            </div>
            <div>
              <div style="display:flex;align-items:center;gap:7px;">
                <span style="font-size:13px;font-weight:700;color:var(--text-1);">Nuvio DeskRemote Companion</span>
                <span class="s-badge accent">Auto-Update Modal • EN / PT-BR</span>
              </div>
              <div style="font-size:10px;color:var(--text-2);margin-top:1px;">
                GitHub Releases (Offrain-code/nuvio-deskremote) • Liquid Glass sobre scrim translúcido
              </div>
            </div>
          </div>

          <div style="display:flex;align-items:center;gap:6px;">
            <span class="s-badge" style="color:var(--status-on);">● v0.4.3 → v0.5.0</span>
            <button class="action-btn-48" onclick="goScenario('desktop-companion')">
              <span class="vis-pill compact content-cell" style="height:32px;padding:0 10px;">Voltar ao Companion</span>
            </button>
          </div>
        </div>

        <!-- Palco do Desktop Companion com os 2 Estados do Modal Liquid Glass Lado a Lado -->
        <div style="flex:1;min-height:0;display:grid;grid-template-columns:1fr 1fr;gap:12px;position:relative;">
          <!-- COLUNA ESQUERDA: Popup Principal Desktop (Update available / Atualização disponível) -->
          <section class="glass-regular elevated" role="dialog" aria-label="Desktop Update Available" style="border-radius:20px;padding:14px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <div style="display:flex;align-items:center;gap:9px;">
                <div style="width:36px;height:36px;border-radius:10px;overflow:hidden;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                  ${renderBrandIconSvg('1', 36, false)}
                </div>
                <div>
                  <div style="font-size:9.5px;font-weight:700;letter-spacing:0.05em;color:var(--ctx-player);">ESTADO 1 • POPUP DE NOVA VERSÃO</div>
                  <div style="font-size:13.5px;font-weight:800;color:var(--text-1);">Update available • Atualização</div>
                </div>
              </div>
              <span class="s-badge accent" style="font-variant-numeric:tabular-nums;">v0.4.3 → v0.5.0</span>
            </div>

            <div style="font-size:10.5px;color:var(--text-2);line-height:1.34;">
              <b>EN:</b> A new official Windows Companion release is ready to install.<br>
              <b>PT-BR:</b> Uma nova versão oficial do Companion para Windows está disponível.
            </div>

            <!-- Caixa Opaca de Release Notes (var(--card-bg) / var(--cell-bg) — ZERO vidro aninhado) -->
            <div class="content-card" style="padding:10px 11px;border-radius:14px;display:flex;flex-direction:column;gap:6px;flex:1;justify-content:space-between;">
              <div style="display:flex;align-items:center;justify-content:space-between;">
                <span class="section-title" style="margin:0;">WHAT'S NEW • NOVIDADES (v0.5.0)</span>
                <span class="s-badge" style="color:var(--status-on);">Windows .exe • 18,4 MB</span>
              </div>

              ${desktopNotes.map(item => `
                <div class="content-cell" style="padding:6px 9px;border-radius:10px;display:flex;flex-direction:column;gap:1px;">
                  <span style="font-size:10.5px;font-weight:700;color:var(--text-1);">• ${item.en}</span>
                  <span style="font-size:9.5px;color:var(--text-2);">PT: ${item.pt}</span>
                </div>
              `).join('')}
            </div>

            <!-- Botões do Popup Desktop (>= 48px) -->
            <div style="display:grid;grid-template-columns:1fr 1.25fr;gap:8px;height:48px;align-items:center;">
              <button class="action-btn-48" onclick="goScenario('desktop-companion')">
                <span class="vis-pill content-cell" style="width:100%;height:38px;font-size:11px;font-weight:700;">Later / Mais tarde</span>
              </button>
              <button class="action-btn-48">
                <span class="vis-pill primary" style="width:100%;height:38px;font-size:11px;font-weight:700;">${ico('bolt', 14)} Update now / Atualizar</span>
              </button>
            </div>
          </section>

          <!-- COLUNA DIREITA: Estado 2 (Baixando Instalador .exe) & Estado 3 (Erro com Retry) no Desktop -->
          <div style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
            <!-- Estado 2 Desktop: Baixando Instalador .exe -->
            <section class="glass-regular elevated" role="dialog" aria-label="Downloading Windows Installer" style="border-radius:20px;padding:13px 14px;display:flex;flex-direction:column;gap:7px;flex:1;justify-content:space-between;">
              <div style="display:flex;align-items:center;justify-content:space-between;">
                <div>
                  <div style="font-size:9.5px;font-weight:700;letter-spacing:0.05em;color:var(--ctx-player);">ESTADO 2 • DOWNLOAD DO INSTALADOR (.EXE)</div>
                  <div style="font-size:12.5px;font-weight:800;color:var(--text-1);">Downloading update… • Baixando…</div>
                </div>
                <span class="s-badge accent" style="font-variant-numeric:tabular-nums;">74% • 13,6 / 18,4 MB</span>
              </div>

              <div class="content-card" style="padding:9px 11px;border-radius:13px;display:flex;flex-direction:column;gap:6px;">
                <div style="display:flex;align-items:center;justify-content:space-between;font-size:10.5px;">
                  <span style="font-weight:700;color:var(--text-1);">Nuvio-DeskRemote-Setup-0.5.0.exe</span>
                  <span style="font-weight:700;color:var(--status-on);">SHA-256 OK</span>
                </div>
                <div style="height:6px;border-radius:999px;background:var(--content-cell);overflow:hidden;">
                  <div style="width:74%;height:100%;border-radius:999px;background:linear-gradient(90deg,#22d3ee,#818cf8);"></div>
                </div>
                <div style="font-size:9.8px;color:var(--text-2);line-height:1.3;">
                  <b>Ready to install:</b> O Companion executará o instalador e reiniciará automaticamente.
                </div>
              </div>

              <div style="display:grid;grid-template-columns:1fr 1.25fr;gap:8px;height:48px;align-items:center;">
                <button class="action-btn-48">
                  <span class="vis-pill content-cell" style="width:100%;height:36px;font-size:11px;">Cancel / Cancelar</span>
                </button>
                <button class="action-btn-48">
                  <span class="vis-pill primary" style="width:100%;height:36px;font-size:11px;">${ico('restart', 13)} Install &amp; Restart</span>
                </button>
              </div>
            </section>

            <!-- Estado 3 Desktop: Falha no Download com Retry / Close -->
            <section class="glass-regular elevated" role="dialog" aria-label="Desktop Update Error" style="border-radius:20px;padding:12px 14px;display:flex;flex-direction:column;gap:6px;">
              <div style="display:flex;align-items:center;justify-content:space-between;">
                <div>
                  <div style="font-size:9.5px;font-weight:700;letter-spacing:0.05em;color:var(--status-err);">ESTADO 3 • ERRO DE ATUALIZAÇÃO</div>
                  <div style="font-size:12px;font-weight:800;color:var(--text-1);">Update download failed • Falha ao baixar</div>
                </div>
                <span class="s-badge" style="color:var(--status-err);border-color:rgba(248,113,113,0.4);">GitHub API</span>
              </div>

              <div class="content-card" style="padding:7px 10px;border-radius:12px;border-color:rgba(248,113,113,0.38);font-size:9.8px;color:var(--text-2);line-height:1.3;">
                Could not reach GitHub Releases (<b style="color:var(--text-1);">Offrain-code/nuvio-deskremote</b>). Check internet connection and retry.
              </div>

              <div style="display:grid;grid-template-columns:1fr 1.25fr;gap:8px;height:48px;align-items:center;">
                <button class="action-btn-48">
                  <span class="vis-pill content-cell" style="width:100%;height:36px;font-size:11px;">Close / Fechar</span>
                </button>
                <button class="action-btn-48">
                  <span class="vis-pill primary" style="width:100%;height:36px;font-size:11px;">${ico('refresh', 13)} Retry / Tentar novamente</span>
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  `;
}
