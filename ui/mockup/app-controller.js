// Nuvio DeskRemote — Controlador do Protótipo, Painel Geral (Overview) e Inicialização via Query String
function renderPhoneHtml(scen, opts = {}) {
  if (scen === 'v32-companion-2col') {
    return renderV32Companion2Col(opts);
  }
  if (scen === 'v32-onboarding-2steps') {
    return renderV32OnboardingPair(opts);
  }
  if (scen === 'v32-onboarding-step1') {
    return renderV32OnboardingDevice(1, opts.palette || state.palette);
  }
  if (scen === 'v32-onboarding-step2') {
    return renderV32OnboardingDevice(2, opts.palette || state.palette);
  }
  if (scen === 'v32-settings-3layers' || scen === 'v32-settings-advanced' || scen === 'v32-settings-themes') {
    const framePaletteAttr = opts.palette ? ` data-frame-palette="${opts.palette}"` : '';
    const v32Body = scen === 'v32-settings-advanced'
      ? renderV32SettingsAdvanced(opts)
      : scen === 'v32-settings-themes'
      ? renderV32SettingsThemes3D(opts)
      : renderV32Settings3Layers(opts);
    return `
      <div class="device-frame" id="device-frame-${scen}"${framePaletteAttr}>
        <div class="sys-bar">
          <span class="tnum">21:42</span>
          <div class="punch-hole"></div>
          <span class="tnum">Wi-Fi • 94%</span>
        </div>
        <div class="app-shell">
          ${renderV32TopStatusOnly(opts)}
          ${v32Body}
          ${renderBottomDock('ajustes')}
        </div>
      </div>
    `;
  }
  if (scen === 'update-desktop') {
    return renderUpdateDesktopWindow();
  }
  if (scen === 'desktop-companion') {
    return renderDesktopCompanionWindow('pairing');
  }
  if (scen === 'desktop-companion-tray') {
    return renderDesktopCompanionWindow('remote-tray');
  }
  if (scen === 'icones') {
    return renderIconesWindow();
  }
  if (scen === 'tela-paisagem') {
    return `
      <div class="device-frame landscape" id="device-frame-${scen}">
        ${renderTelaPaisagemFullscreen(opts)}
      </div>
    `;
  }

  if (scen === 'remote-cinema') {
    return `
      <div class="device-frame" id="device-frame-${scen}" style="background:#000000;">
        <div class="sys-bar" style="color:rgba(245,245,247,0.38);">
          <span>21:42</span>
          <div class="punch-hole"></div>
          <span>OLED • 94%</span>
        </div>
        ${renderCinemaOledScreen(opts)}
      </div>
    `;
  }

  const meta = SCENARIO_META[scen];
  const activeSheet = opts.playerSheet !== undefined ? opts.playerSheet : (meta.seg === 1 ? state.playerSheet : '');
  const framePaletteAttr = opts.palette ? ` data-frame-palette="${opts.palette}"` : '';
  const hudOpts = Object.assign({}, opts);
  if (scen === 'themes-remote' && opts.remoteMode === 'home') hudOpts.segIdx = 0;

  let innerBody = '';
  if (scen === 'glass-v3-apps-lens') {
    return `
      <div class="device-frame" id="device-frame-${scen}"${framePaletteAttr}>
        <div class="sys-bar">
          <span>21:42</span>
          <div class="punch-hole"></div>
          <span>Wi-Fi • 94%</span>
        </div>
        <div class="app-shell lg3-floating">
          ${renderTopHud(scen, hudOpts)}
          ${renderGlassV3AppsLens(opts)}
          ${renderLiquidDockV3(opts.lensPos !== undefined ? opts.lensPos : state.dockLensPos)}
        </div>
      </div>
    `;
  } else if (scen === 'apps-livetv') {
    innerBody = renderAppsLiveTv();
  } else if (scen === 'apps-livetv-empty') {
    innerBody = renderAppsLiveTvEmpty();
  } else if (scen === 'remote-player-no-vol') {
    innerBody = renderRemotePlayerNoVol();
  } else if (scen === 'apps-youtube') {
    innerBody = renderAppsYouTube(opts);
  } else if (scen === 'settings-apps-subtabs') {
    innerBody = renderSettingsAppsSubtabs(opts);
  } else if (scen === 'glass-v31-player-swipe') {
    innerBody = renderGlassV31PlayerSwipe(opts);
  } else if (scen === 'glass-v31-bounce-lens') {
    innerBody = renderGlassV31BounceLens(opts);
  } else if (scen === 'glass-v3-remote-press') {
    innerBody = renderGlassV3RemotePress(opts);
  } else if (scen === 'glass-v3-pc-blend') {
    innerBody = renderGlassV3PcBlend(opts);
  } else if (scen === 'glass-v3-anatomy-perf') {
    innerBody = renderGlassV3AnatomyPerf(opts);
  } else if (scen === 'themes-settings') {
    innerBody = renderThemesSettings(opts);
  } else if (scen === 'themes-remote') {
    innerBody = renderThemesRemoteShowcase(opts);
  } else if (scen === 'themes-motion-v2') {
    innerBody = renderThemesMotionV2(opts);
  } else if (scen === 'tv-cast-active') {
    innerBody = renderTvCastActive();
  } else if (scen === 'tv-cast-sheet') {
    innerBody = renderTvCastSheet();
  } else if (scen === 'tv-cast-states') {
    innerBody = renderTvCastStates();
  } else if (scen === 'v070-audio-mixer') {
    innerBody = renderV070AudioMixer();
  } else if (scen === 'v070-call-sleep') {
    innerBody = renderV070CallAndSleep();
  } else if (scen === 'v070-zoom-follow') {
    innerBody = renderV070ZoomAndPolish();
  } else if (scen === 'v060-private-listening') {
    innerBody = renderV060PrivateListening();
  } else if (scen === 'v060-share-pc') {
    innerBody = renderV060SharePc();
  } else if (scen === 'v060-multi-pc') {
    innerBody = renderV060MultiPc();
  } else if (scen === 'v054-power-shortcuts') {
    innerBody = renderV054PowerAndShortcuts();
  } else if (scen === 'v054-canhoto-tema') {
    innerBody = renderV054CanhotoAndTheme();
  } else if (scen === 'v054-swipe-pad') {
    innerBody = renderV054RemoteSwipePad();
  } else if (scen === 'v054-apps-miniplayer') {
    innerBody = renderV054AppsMiniPlayer();
  } else if (scen === 'v054-widgets') {
    innerBody = renderV054AndroidWidgets();
  } else if (scen === 'update-android') {
    innerBody = renderUpdateAndroidAvailable();
  } else if (scen === 'update-android-states') {
    innerBody = renderUpdateAndroidStates();
  } else if (scen === 'onboarding') {
    innerBody = renderOnboardingBody();
  } else if (scen === 'responsivo') {
    innerBody = renderResponsivoBody();
  } else if (meta.tab === 'remote') {
    if (activeSheet) {
      innerBody = `
        <div class="tab-body">
          ${renderPlayerFloatingSheet(activeSheet, scen, opts)}
        </div>
      `;
    } else {
      const useCompactCockpit = scen === 'remote-gaveta' || scen === 'remote-player' || scen === 'remote-player-musica';
      innerBody = `
        <div class="tab-body">
          <div class="remote-layout">
            ${renderRemoteCockpit(useCompactCockpit)}
            ${renderDynamicDock(scen)}
          </div>
        </div>
      `;
    }
  } else if (meta.tab === 'apps') {
    innerBody = renderAppsBody(opts);
  } else if (meta.tab === 'trackpad') {
    innerBody = renderTrackpadBody(opts);
  } else if (meta.tab === 'tela') {
    innerBody = renderTelaJanelaBody(opts);
  } else if (scen === 'ajustes-qr-tile') {
    innerBody = renderAjustesQrAndTileBody(opts);
  } else {
    innerBody = renderAjustesBody(opts);
  }

  return `
    <div class="device-frame" id="device-frame-${scen}"${framePaletteAttr}>
      <div class="sys-bar">
        <span>21:42</span>
        <div class="punch-hole"></div>
        <span>Wi-Fi • 94%</span>
      </div>
      <div class="app-shell">
        ${renderTopHud(scen, hudOpts)}
        ${innerBody}
        ${renderBottomDock(meta.tab)}
      </div>
    </div>
  `;
}

// ==================== PAINEL OVERVIEW (TEMAS & MOTION 2.0 + TV CAST + v0.7.0 + v0.6.0 + v0.5.4 + AUTO-UPDATE + DESKREMOTE) ====================
function renderOverviewHtml() {
  const isLight = state.theme === 'light';
  const ovPal = isLight ? 'champagne-haze' : 'ultraviolet';
  return `
    <section class="overview-section" id="overviewV32Phase1Section" style="width:1620px;max-width:none;margin:0 auto;padding:0 12px;">
      <div class="overview-section-head">
        <h2>Liquid Glass v3.2 — Fase 1 (v0.17.0): Nova Aba Ajustes em 3 Camadas, Onboarding 2 Passos &amp; Companion 2 Colunas</h2>
        <span>Tokens NuvioRadius (8/12/14/18/24/999dp) • Numerais tabulares (tnum) • CTAs translúcidos (~24%/~13%) • Swatches 3D • Zero perda de configurações</span>
      </div>
      <div class="overview-row" style="flex-wrap:nowrap;gap:18px;justify-content:center;">
        <div class="ov-item">
          <div class="ov-label">1. Ajustes (3 Camadas • Vista Limpa)</div>
          ${renderPhoneHtml('v32-settings-3layers', { palette: ovPal })}
        </div>
        <div class="ov-item">
          <div class="ov-label">2. Ajustes (Conexão Avançada Aberta)</div>
          ${renderPhoneHtml('v32-settings-advanced', { palette: ovPal })}
        </div>
        <div class="ov-item">
          <div class="ov-label">3. Onboarding (Passo 1 • Sem Dock)</div>
          ${renderPhoneHtml('v32-onboarding-step1', { palette: ovPal })}
        </div>
        <div class="ov-item">
          <div class="ov-label">4. Onboarding (Passo 2 • Opcional)</div>
          ${renderPhoneHtml('v32-onboarding-step2', { palette: ovPal })}
        </div>
      </div>
    </section>

    <section class="overview-section" id="overviewAppsYouTubeSection" style="width:820px;max-width:none;margin:0 auto;padding:0 10px;">
      <div class="overview-section-head">
        <h2>Sub-aba YouTube em Apps &amp; Seletor de Sub-abas em Ajustes</h2>
        <span>4 sub-abas em 360dp sem truncamento • Cards 16:9 100% opacos • Trava Módulos sempre visível</span>
      </div>
      <div class="overview-row" style="flex-wrap:nowrap;gap:24px;justify-content:center;">
        <div class="ov-item">
          <div class="ov-label">1. Aba Apps • Sub-aba YouTube</div>
          ${renderPhoneHtml('apps-youtube', { palette: isLight ? 'champagne-haze' : 'ultraviolet' })}
        </div>
        <div class="ov-item">
          <div class="ov-label">2. Aba Ajustes • Sub-abas da aba Apps</div>
          ${renderPhoneHtml('settings-apps-subtabs', { palette: isLight ? 'champagne-haze' : 'ultraviolet' })}
        </div>
      </div>
    </section>

    <section class="overview-section" id="overviewGlassV3Section" style="width:1580px;max-width:none;margin-left:calc(50% - 790px);padding:0 10px;">
      <div class="overview-section-head">
        <h2>Liquid Glass v3.1 — Blocos Limpos sem Círculo, Seleção Translúcida (~24%), Bounce Elástico (0.58) &amp; Lentes 3D</h2>
        <span>Zero círculo interno (Outline SDF real) • Zero branco chapado nas abas/opções • Cápsula lente 3D em Slider/Switch • Lupa LiquidDockLens c/ stretch</span>
      </div>
      <div class="overview-row" style="flex-wrap:nowrap;gap:18px;">
        <div class="ov-item">
          <div class="ov-label">1. Remote (Player + Swipe) • Sem Círculo, 24% Ativo &amp; Slider Lente</div>
          ${renderPhoneHtml('glass-v31-player-swipe', { palette: isLight ? 'champagne-haze' : 'ultraviolet' })}
        </div>
        <div class="ov-item">
          <div class="ov-label">2. Coreografia v3.1 • Bounce 0.58, Switch 3D &amp; Slider 3D</div>
          ${renderPhoneHtml('glass-v31-bounce-lens', { palette: isLight ? 'champagne-haze' : 'ultraviolet' })}
        </div>
        <div class="ov-item">
          <div class="ov-label">3. Modo Nuvio (Apps) • Refração de Pôsteres + Lupa LiquidDockLens</div>
          ${renderPhoneHtml('glass-v3-apps-lens', { palette: isLight ? 'glacier-sky' : 'obsidian', lensPos: 2.52 })}
        </div>
        <div class="ov-item">
          <div class="ov-label">4. Modo PC (Trackpad &amp; Tela) • Blend Translúcido &amp; CLEAR (+35%)</div>
          ${renderPhoneHtml('glass-v3-pc-blend', { palette: isLight ? 'sea-glass' : 'sea-glass' })}
        </div>
      </div>
    </section>

    <section class="overview-section" id="overviewThemesSection" style="width:1580px;max-width:none;margin-left:calc(50% - 790px);padding:0 10px;">
      <div class="overview-section-head">
        <h2>Temas de Cor Orgânicos (AppColorTheme) &amp; Coreografia NuvioMotion 2.0 (60–120fps)</h2>
        <span>Vidro 100% neutro (@heyyashd) • Seletor 2×3 em Ajustes • Springs Espaciais vs Efeito • Micro-Tilt &amp; SharedBounds</span>
      </div>
      <div class="overview-row" style="flex-wrap:nowrap;gap:18px;">
        <div class="ov-item">
          <div class="ov-label">1. Configurações • Seletor 2×3 (${isLight ? 'Champagne Light' : 'Ultraviolet Dark'})</div>
          ${renderPhoneHtml('themes-settings', { palette: isLight ? 'champagne-haze' : 'ultraviolet', theme: state.theme })}
        </div>
        <div class="ov-item">
          <div class="ov-label">2. Remote (Player) • ${isLight ? 'Champagne Haze Light' : 'Ultraviolet Dark'}</div>
          ${renderPhoneHtml('themes-remote', { palette: isLight ? 'champagne-haze' : 'ultraviolet', remoteMode: 'player' })}
        </div>
        <div class="ov-item">
          <div class="ov-label">3. Remote (Navegar) • ${isLight ? 'Glacier Sky Light' : 'Sea Glass Dark'}</div>
          ${renderPhoneHtml('themes-remote', { palette: isLight ? 'glacier-sky' : 'sea-glass', remoteMode: 'home' })}
        </div>
        <div class="ov-item">
          <div class="ov-label">4. Coreografia • NuvioMotion 2.0 (${isLight ? 'Peach Sunset Light' : 'Glacier Sky Dark'})</div>
          ${renderPhoneHtml('themes-motion-v2', { palette: isLight ? 'peach-sunset' : 'glacier-sky' })}
        </div>
      </div>
    </section>

    <section class="overview-section" id="overviewTvCastSection" style="width:1180px;max-width:none;margin-left:calc(50% - 590px);">
      <div class="overview-section-head">
        <h2>TV Cast na Aba Tela (Modo PC Exclusivo) — DLNA, Chromecast &amp; Navegador da TV (/tv)</h2>
        <span>Liquid Glass estrito (zero Material 3) • Folha REGULAR com alça 36×4dp • Banner e listas 100% opacos • Pílula CLEAR (+35% scrim) • Alvos ≥ 48dp</span>
      </div>
      <div class="overview-row" style="flex-wrap:nowrap;gap:18px;">
        <div class="ov-item">
          <div class="ov-label">1. Aba Tela • Botão Cast (Inativo/Ativo) &amp; Banner de Transmissão Ativa</div>
          ${renderPhoneHtml('tv-cast-active')}
        </div>
        <div class="ov-item">
          <div class="ov-label">2. Bottom Sheet • Seleção de TV (DLNA, Chromecast &amp; /tv Copiável)</div>
          ${renderPhoneHtml('tv-cast-sheet')}
        </div>
        <div class="ov-item">
          <div class="ov-label">3. Estados de Descoberta &amp; Resiliência • Buscando, Vazio (/tv) &amp; Erro</div>
          ${renderPhoneHtml('tv-cast-states')}
        </div>
      </div>
    </section>

    <section class="overview-section" id="overviewV070Section" style="width:1180px;max-width:none;margin-left:calc(50% - 590px);">
      <div class="overview-section-head">
        <h2>v0.7.0 Fase 4 — Mixer de Áudio do Windows &amp; Troca de Saída (Modo PC), Pausa em Ligação + Sleep Timer Fade-Out &amp; Zoom Seguindo o Cursor + Polimento 60fps</h2>
        <span>Liquid Glass estrito (zero Material 3) • Folhas REGULAR com alça 36×4dp • Listas, sliders e cards 100% opacos • Pílulas CLEAR com +35% scrim • Alvos ≥ 48dp</span>
      </div>
      <div class="overview-row" style="flex-wrap:nowrap;gap:18px;">
        <div class="ov-item">
          <div class="ov-label">F4A. Modo PC • Mixer de Áudio do Windows + Troca de Saída</div>
          ${renderPhoneHtml('v070-audio-mixer')}
        </div>
        <div class="ov-item">
          <div class="ov-label">F4B. Ajustes &amp; Player • Pausa em Ligação + Sleep Timer Fade-Out (60s)</div>
          ${renderPhoneHtml('v070-call-sleep')}
        </div>
        <div class="ov-item">
          <div class="ov-label">F4C+4D. Aba Tela • Zoom Seguir Cursor (CLEAR) &amp; Polimento 60fps</div>
          ${renderPhoneHtml('v070-zoom-follow')}
        </div>
      </div>
    </section>

    <section class="overview-section" id="overviewV060Section" style="width:1180px;max-width:none;margin-left:calc(50% - 590px);">
      <div class="overview-section-head">
        <h2>v0.6.0 Fase 3 — Diferenciais de Ecossistema: Escuta Privada (Modo PC), Share Sheet "Enviar para o PC" (LAN_ONLY ≤ 50 MB) &amp; Multi-PC (Perfis Pareados)</h2>
        <span>Liquid Glass estrito (zero Material 3) • Vidro só na camada flutuante • Listas, cards e previews 100% opacos • Alvos ≥ 48dp • WCAG AA Claro/Escuro</span>
      </div>
      <div class="overview-row" style="flex-wrap:nowrap;gap:18px;">
        <div class="ov-item">
          <div class="ov-label">F3A. Modo PC • Escuta Privada (Áudio sem Vídeo + Tela Apagada)</div>
          ${renderPhoneHtml('v060-private-listening')}
        </div>
        <div class="ov-item">
          <div class="ov-label">F3B. Modo PC • Share Sheet "Enviar para o PC" (URL, Texto &amp; Arquivo LAN_ONLY)</div>
          ${renderPhoneHtml('v060-share-pc')}
        </div>
        <div class="ov-item">
          <div class="ov-label">F3C. Sistema • Multi-PC (Folha "Computadores" 1 Toque &amp; Card em Ajustes)</div>
          ${renderPhoneHtml('v060-multi-pc')}
        </div>
      </div>
    </section>

    <section class="overview-section" id="overviewV054Section" style="width:1940px;max-width:none;margin-left:calc(50% - 970px);">
      <div class="overview-section-head">
        <h2>v0.5.4. Melhorias de UI/UX Pós-Pesquisa de Mercado — Fase 1 (Energia PC, Atalhos Mais ▾, Canhoto &amp; Tema) e Fase 2 (Swipe Pad, Mini-Player Opaco &amp; Widgets)</h2>
        <span>Liquid Glass estrito (zero Material 3) • Vidro só na camada flutuante • Mini-Player e células 100% opacos • Separação Modo Nuvio vs Modo PC • Alvos ≥ 48dp</span>
      </div>
      <div class="overview-row" style="flex-wrap:nowrap;gap:16px;">
        <div class="ov-item">
          <div class="ov-label">F1A+1B. Modo PC • Folha Energia do PC (2º Toque) &amp; Atalhos (Mais ▾)</div>
          ${renderPhoneHtml('v054-power-shortcuts')}
        </div>
        <div class="ov-item">
          <div class="ov-label">F1C. Modo PC &amp; Ajustes • Trackpad Canhoto (Esq.) &amp; Seletor de Tema</div>
          ${renderPhoneHtml('v054-canhoto-tema')}
        </div>
        <div class="ov-item">
          <div class="ov-label">F2A. Modo Nuvio • Remote [ D-Pad | Gestos ] (PrecisionSwipePad)</div>
          ${renderPhoneHtml('v054-swipe-pad')}
        </div>
        <div class="ov-item">
          <div class="ov-label">F2B. Modo Nuvio • Aba Apps com Mini-Player Persistente 100% Opaco</div>
          ${renderPhoneHtml('v054-apps-miniplayer')}
        </div>
        <div class="ov-item">
          <div class="ov-label">F2C. Android Home • Widgets 4×1 (Offline WoL / Online) e 4×2</div>
          ${renderPhoneHtml('v054-widgets')}
        </div>
      </div>
    </section>

    <section class="overview-section" id="overviewAutoUpdateSection">
      <div class="overview-section-head">
        <h2>000. Nuvio DeskRemote — Popup de Atualização Automática via GitHub Releases (Offrain-code/nuvio-deskremote)</h2>
        <span>Liquid Glass REGULAR sobre scrim • Notas internas 100% opacas • Bilíngue EN + PT-BR • Estados Disponível, Progresso e Erro • Alvos ≥ 48dp</span>
      </div>
      <div class="overview-row">
        <div class="ov-item">
          <div class="ov-label">000A. Android • Popup Atualização Disponível (v0.4.3 → v0.5.0)</div>
          ${renderPhoneHtml('update-android')}
        </div>
        <div class="ov-item">
          <div class="ov-label">000B. Android • Estados Progresso APK (68% / Pronto) &amp; Erro</div>
          ${renderPhoneHtml('update-android-states')}
        </div>
        <div class="ov-item">
          <div class="ov-label">000C. Windows Desktop Companion • Popup Modal Update &amp; Download .exe</div>
          ${renderPhoneHtml('update-desktop')}
        </div>
      </div>
    </section>

    <section class="overview-section" id="overviewDeskRemoteSection">
      <div class="overview-section-head">
        <h2>00. Nuvio DeskRemote — Companion Desktop Windows (Tauri v2), Onboarding Android, Responsividade (320dp/Fonte) &amp; Novo Ícone</h2>
        <span>Rebranding público • Zero dados pessoais/IPs fixos • Acesso Remoto desligado por padrão (PIN LAN_ONLY) • Alvos ≥ 48dp</span>
      </div>
      <div class="overview-row">
        <div class="ov-item">
          <div class="ov-label">00A. Companion Windows • Pareamento QR + PIN (120s) &amp; Padrão LAN</div>
          ${renderPhoneHtml('desktop-companion')}
        </div>
        <div class="ov-item">
          <div class="ov-label">00B. Companion Windows • Acesso Remoto Cloudflare (LAN_ONLY) &amp; Bandeja (Tray)</div>
          ${renderPhoneHtml('desktop-companion-tray')}
        </div>
      </div>
      <div class="overview-row" style="margin-top:16px;">
        <div class="ov-item">
          <div class="ov-label">00C. Identidade Visual • 3 Opções de Ícone Nuvio DeskRemote (Android + Windows)</div>
          ${renderPhoneHtml('icones')}
        </div>
        <div class="ov-item">
          <div class="ov-label">00D. Android • Primeiro Acesso (Onboarding)</div>
          ${renderPhoneHtml('onboarding')}
        </div>
        <div class="ov-item">
          <div class="ov-label">00E. Android • Responsividade 320dp &amp; Fonte Grande</div>
          ${renderPhoneHtml('responsivo')}
        </div>
      </div>
    </section>

    <section class="overview-section" id="overviewPhase3Section">
      <div class="overview-section-head">
        <h2>0. Fase 3 — Letras Sincronizadas (LYRICS), Espelho Live TV (LIVETV), Assistir Hoje (TONIGHT), QR Code &amp; Quick Settings Tile</h2>
        <span>Compatibilidade universal sem giroscópio • Vidro só na camada flutuante • Listas, letras e células 100% opacas • Alvos ≥ 48dp</span>
      </div>
      <div class="overview-row">
        <div class="ov-item">
          <div class="ov-label">0A. Folha • Letras Sincronizadas (LYRICS)</div>
          ${renderPhoneHtml('remote-player-musica', { playerSheet: 'lyrics' })}
        </div>
        <div class="ov-item">
          <div class="ov-label">0B. Folha • Espelho do Live TV (LIVETV)</div>
          ${renderPhoneHtml('remote-player', { playerSheet: 'livetv' })}
        </div>
        <div class="ov-item">
          <div class="ov-label">0C. Folha • O que assistir hoje (TONIGHT)</div>
          ${renderPhoneHtml('remote-player', { playerSheet: 'tonight' })}
        </div>
        <div class="ov-item">
          <div class="ov-label">0D. Pareamento QR (CLEAR) &amp; Quick Tile</div>
          ${renderPhoneHtml('ajustes-qr-tile')}
        </div>
      </div>
    </section>

    <section class="overview-section">
      <div class="overview-section-head">
        <h2>1. Fase 2 — Aba Apps Evoluída (Assistir, Busca, Temporadas/Episódios e Menu de Ações)</h2>
        <span>Switcher [Assistir | Música | Módulos] • Cards 16:9 e pôsteres 100% opacos • Vidro só nas folhas flutuantes</span>
      </div>
      <div class="overview-row">
        <div class="ov-item">
          <div class="ov-label">1A. Apps • Assistir (Continuar + Biblioteca)</div>
          ${renderPhoneHtml('apps', { appsSub: 'assistir', appsSheet: '', appsSearchActive: false })}
        </div>
        <div class="ov-item">
          <div class="ov-label">1B. Apps • Resultados de Busca</div>
          ${renderPhoneHtml('apps', { appsSub: 'assistir', appsSheet: '', appsSearchActive: true })}
        </div>
        <div class="ov-item">
          <div class="ov-label">1C. Folha • Temporadas e Episódios</div>
          ${renderPhoneHtml('apps', { appsSub: 'assistir', appsSheet: 'episodes', appsSearchActive: false })}
        </div>
        <div class="ov-item">
          <div class="ov-label">1D. Folha • Menu de Ações (Long-Press)</div>
          ${renderPhoneHtml('apps', { appsSub: 'assistir', appsSheet: 'actions', appsSearchActive: false })}
        </div>
      </div>
    </section>

    <section class="overview-section">
      <div class="overview-section-head">
        <h2>2. Fase 2 — Playlists &amp; Resumo IA, Sub-aba Música, Faixas do Álbum, Modo Cinema OLED e Wake-on-LAN</h2>
        <span>Zero Material 3 • Alvos ≥ 48dp • Modo Cinema #000000 OLED • Acordar PC em Ajustes</span>
      </div>
      <div class="overview-row">
        <div class="ov-item">
          <div class="ov-label">2A. Folha • Playlists &amp; Resumo com IA</div>
          ${renderPhoneHtml('apps', { appsSub: 'assistir', appsSheet: 'playlists-ia', appsSearchActive: false })}
        </div>
        <div class="ov-item">
          <div class="ov-label">2B. Apps • Música (Álbuns e Artistas)</div>
          ${renderPhoneHtml('apps', { appsSub: 'musica', appsSheet: '', appsSearchActive: false })}
        </div>
        <div class="ov-item">
          <div class="ov-label">2C. Folha • Faixas do Álbum</div>
          ${renderPhoneHtml('apps', { appsSub: 'musica', appsSheet: 'album-tracks', appsSearchActive: false })}
        </div>
        <div class="ov-item">
          <div class="ov-label">2D. Remote • Modo Cinema OLED (#000000)</div>
          ${renderPhoneHtml('remote-cinema')}
        </div>
      </div>
    </section>

    <section class="overview-section">
      <div class="overview-section-head">
        <h2>3. Fase 1 &amp; 2 — Player Vídeo/Música, Sub-aba Módulos e Ajustes com Acordar PC (Wake-on-LAN)</h2>
        <span>Separação estrita Modo Nuvio vs Modo PC • Ponte Direta Nuvio + Acordar PC</span>
      </div>
      <div class="overview-row">
        <div class="ov-item">
          <div class="ov-label">3A. Remote • Player (Vídeo + Botão Cinema)</div>
          ${renderPhoneHtml('remote-player', { playerSheet: '' })}
        </div>
        <div class="ov-item">
          <div class="ov-label">3B. Remote • Player (Música)</div>
          ${renderPhoneHtml('remote-player-musica', { playerSheet: '' })}
        </div>
        <div class="ov-item">
          <div class="ov-label">3C. Apps • Sub-aba Módulos Nuvio</div>
          ${renderPhoneHtml('apps', { appsSub: 'modulos', appsSheet: '', appsSearchActive: false })}
        </div>
        <div class="ov-item">
          <div class="ov-label">3D. Ajustes • Acordar PC (Offline / WoL)</div>
          ${renderPhoneHtml('ajustes', { pinModalOpen: false, nuvioBridgePaired: false, wolOffline: true })}
        </div>
      </div>
    </section>
  `;
}

function syncSegSliders() {
  document.querySelectorAll('.nuvio-seg-group').forEach(group => {
    const slider = group.querySelector('.seg-pill-slider');
    const active = group.querySelector('.nuvio-seg-btn.active');
    if (slider && active) {
      slider.style.width = `${active.offsetWidth}px`;
      slider.style.transform = `translateX(${active.offsetLeft - 2}px)`;
    }
  });
}

// ==================== CONTROLE DE INTERATIVIDADE E URL PARAMS ====================
function renderApp() {
  const single = document.getElementById('stageSingle');
  const overview = document.getElementById('stageOverview');

  document.querySelectorAll('[data-viewmode]').forEach(b => b.classList.toggle('active', b.dataset.viewmode === state.viewMode));
  document.querySelectorAll('[data-theme-btn]').forEach(b => b.classList.toggle('active', b.dataset.themeBtn === state.theme));
  document.querySelectorAll('[data-api-btn]').forEach(b => b.classList.toggle('active', b.dataset.apiBtn === state.api));
  document.querySelectorAll('[data-scen]').forEach(b => b.classList.toggle('active', b.dataset.scen === state.scenario));
  document.querySelectorAll('[data-telabg]').forEach(b => b.classList.toggle('active', b.dataset.telabg === state.telaBg));
  document.querySelectorAll('[data-psheet]').forEach(b => b.classList.toggle('active', b.dataset.psheet === state.playerSheet));

  const rmBtn = document.getElementById('btnReducedMotion');
  rmBtn.textContent = `Redução de movimento: ${state.reducedMotion ? 'Ativa' : 'Desligada'}`;
  rmBtn.classList.toggle('active', state.reducedMotion);

  document.documentElement.setAttribute('data-theme', state.theme);
  document.documentElement.setAttribute('data-palette', state.palette);
  document.documentElement.setAttribute('data-api', state.api);
  document.documentElement.setAttribute('data-tela-bg', state.telaBg);
  document.documentElement.classList.toggle('reduced-motion', state.reducedMotion);

  if (state.viewMode === 'overview') {
    single.classList.add('hidden');
    overview.classList.remove('hidden');
    document.getElementById('scenarioStrip').classList.add('hidden');
    overview.innerHTML = renderOverviewHtml();
    syncSegSliders();
    return;
  }

  overview.classList.add('hidden');
  single.classList.remove('hidden');
  document.getElementById('scenarioStrip').classList.remove('hidden');

  const meta = SCENARIO_META[state.scenario];
  document.getElementById('capTitle').textContent = meta.title;
  document.getElementById('capSub').textContent = meta.sub;

  const isPlayerScen = state.scenario === 'remote-player' || state.scenario === 'remote-player-musica';
  document.getElementById('playerTestBar').classList.toggle('hidden', !isPlayerScen);
  document.getElementById('appsTestBar').classList.toggle('hidden', state.scenario !== 'apps');

  const isTela = state.scenario === 'tela-janela' || state.scenario === 'tela-paisagem';
  document.getElementById('telaTestBar').classList.toggle('hidden', !isTela);
  document.getElementById('btnToggleFsCollapsed').classList.toggle('hidden', state.scenario !== 'tela-paisagem');
  document.getElementById('btnToggleMorePc').classList.toggle('hidden', state.scenario !== 'tela-paisagem');
  document.getElementById('btnToggleRadial').classList.toggle('hidden', state.scenario !== 'tela-paisagem');
  document.getElementById('btnToggleFsCollapsed').classList.toggle('active', state.fsCollapsed);
  document.getElementById('btnToggleMorePc').classList.toggle('active', state.morePcOpen);
  document.getElementById('btnToggleRadial').classList.toggle('active', state.radialOpen);

  document.getElementById('ajustesTestBar').classList.toggle('hidden', state.scenario !== 'ajustes');
  document.getElementById('btnTogglePinModal').classList.toggle('active', state.pinModalOpen);
  document.getElementById('btnToggleNuvioBridge').classList.toggle('active', state.nuvioBridgePaired);
  document.getElementById('btnToggleWolOffline').classList.toggle('active', state.wolOffline);

  const singleOpts = {};
  if (state.remoteModeOverride) singleOpts.remoteMode = state.remoteModeOverride;
  if (state.palette) singleOpts.palette = state.palette;
  document.getElementById('singlePhoneMount').innerHTML = renderPhoneHtml(state.scenario, singleOpts);
  syncSegSliders();
}

function setViewMode(mode) { state.viewMode = mode; renderApp(); }
function setTheme(t) { state.theme = t; renderApp(); }
function setPalette(p) { state.palette = p; renderApp(); }
function setApi(api) { state.api = api; renderApp(); }
function setTelaBackdrop(bg) { state.telaBg = bg; renderApp(); }
function toggleReducedMotion() { state.reducedMotion = !state.reducedMotion; renderApp(); }
function goScenario(s) { state.scenario = s; state.playerSheet = ''; state.appsSheet = ''; renderApp(); }
function switchNuvioSeg(idx) {
  state.playerSheet = '';
  state.scenario = idx === 1 ? 'remote-player' : idx === 2 ? 'remote-search' : 'remote-home';
  renderApp();
}
function setPlayerSheet(sh) { state.playerSheet = sh; renderApp(); }
function setStreamFilter(f) { state.streamFilter = f; renderApp(); }
function setAppsView(sub, sheet, searchOn) {
  state.scenario = 'apps';
  state.appsSub = sub;
  state.appsSheet = sheet || '';
  state.appsSearchActive = Boolean(searchOn);
  renderApp();
}
function setCinemaDim(d) { state.cinemaDim = d; renderApp(); }
function toggleWolOfflineState() { state.wolOffline = !state.wolOffline; renderApp(); }
function toggleNuvioBridgeState() { state.nuvioBridgePaired = !state.nuvioBridgePaired; renderApp(); }
function toggleFsCollapsed() { state.fsCollapsed = !state.fsCollapsed; if (state.fsCollapsed) state.morePcOpen = false; renderApp(); }
function toggleMorePcPopover() { state.morePcOpen = !state.morePcOpen; if (state.morePcOpen) { state.radialOpen = false; state.fsCollapsed = false; } renderApp(); }
function toggleRadialPreview() { state.radialOpen = !state.radialOpen; if (state.radialOpen) state.morePcOpen = false; renderApp(); }
function togglePinModal() { state.pinModalOpen = !state.pinModalOpen; renderApp(); }
function toggleHapticsSwitch() { state.hapticsOn = !state.hapticsOn; renderApp(); }
function toggleTrackpadKb() { state.trackpadKbOpen = !state.trackpadKbOpen; renderApp(); }
function toggleCurtainState() { state.curtainOn = !state.curtainOn; renderApp(); }
function setDefaultProfile(p) { state.defaultProfile = p; renderApp(); }
function setMonitor(m) { state.monitorIdx = m; renderApp(); }
function setDockLensPos(idx) { state.dockLensPos = Number(idx); renderApp(); }

// Permite capturar telas isoladas via query string (uso na geração dos PNGs oficiais)
(function initFromQuery() {
  const q = new URLSearchParams(window.location.search);
  if (q.get('mode') === 'overview') state.viewMode = 'overview';
  if (q.get('scen') && SCENARIO_META[q.get('scen')]) state.scenario = q.get('scen');
  if (q.get('theme') === 'light' || q.get('theme') === 'dark') state.theme = q.get('theme');
  if (q.get('palette')) state.palette = q.get('palette');
  if (q.get('lensPos') !== null) state.dockLensPos = Number(q.get('lensPos'));
  if (q.get('remoteMode')) state.remoteModeOverride = q.get('remoteMode');
  if (q.get('api')) state.api = q.get('api');
  if (q.get('telaBg') === 'light' || q.get('telaBg') === 'dark') state.telaBg = q.get('telaBg');
  if (q.get('sheet')) state.playerSheet = q.get('sheet');
  if (q.get('appsSub')) state.appsSub = q.get('appsSub');
  if (q.get('appsSheet')) state.appsSheet = q.get('appsSheet');
  if (q.get('appsSearch') === '1') state.appsSearchActive = true;
  if (q.get('cinemaDim')) state.cinemaDim = q.get('cinemaDim');
  if (q.get('wolOffline') === '1') state.wolOffline = true;
  if (q.get('bridge') === '1') state.nuvioBridgePaired = true;
  if (q.get('bridge') === '0') state.nuvioBridgePaired = false;
  if (q.get('fsCollapsed') === '1') state.fsCollapsed = true;
  if (q.get('morePc') === '1') state.morePcOpen = true;
  if (q.get('pinModal') === '1') state.pinModalOpen = true;
  if (q.get('radial') === '1') state.radialOpen = true;
  if (q.get('rm') === '1') state.reducedMotion = true;
  renderApp();
  if (q.get('chrome') === '0') {
    document.getElementById('studioBar').classList.add('hidden');
    document.getElementById('scenarioStrip').classList.add('hidden');
    document.querySelector('.stage-caption').classList.add('hidden');
    document.getElementById('playerTestBar').classList.add('hidden');
    document.getElementById('appsTestBar').classList.add('hidden');
    document.getElementById('telaTestBar').classList.add('hidden');
    document.getElementById('ajustesTestBar').classList.add('hidden');
    document.body.style.padding = '16px';
  }
})();
