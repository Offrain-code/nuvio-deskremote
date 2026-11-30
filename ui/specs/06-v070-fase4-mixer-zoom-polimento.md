# Nuvio DeskRemote — Seção 5.15: Fase 4 (v0.7.0) — Mixer de Áudio Windows, Pausa/Sleep Fade-Out, Zoom Cursor e Polimento 60fps

> [← Índice Principal (DESIGN-SPEC.md)](../DESIGN-SPEC.md) · [← Anterior: 5.14 Fase 3 Ecossistema (v0.6.0)](05-v060-fase3-ecossistema.md) · [Próximo: 5.16 TV Cast na Aba Tela →](08-tv-cast-aba-tela.md) · [Catálogo Completo de Mockups PNG →](07-catalogo-mockups-entregaveis.md)

---

### 5.15 Fase 4 (`v0.7.0`) — Mixer de Áudio do Windows, Pausa em Ligação + Sleep Timer Fade-Out, Zoom Seguindo o Cursor e Polimento Liquid Glass 60fps

Esta seção especifica os 4 blocos visuais e de interação da **Fase 4 (`v0.7.0`)** do Nuvio DeskRemote, mantendo separação estrita entre **Modo Nuvio** (`Remote`, `Apps`) e **Modo PC** (`Trackpad`, `Tela`), zero Material 3 (`md.sys`), vidro restrito à camada funcional flutuante e superfícies internas 100% opacas (`ContentCardSurface` / `ContentCellSurface`).

---

#### 5.15.1 Fase 4A — Mixer de Áudio do Windows + Troca de Saída (`PcAudioMixerSheet` — Modo PC Exclusivo)

- **Escopo Estrito (Modo PC Exclusivo):**
  - Acessível **exclusivamente no Modo PC**:
    1. **Aba `Trackpad` (`TrackpadScreen.kt`):** botão/chip **`Mixer`** (`defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)`, cápsula visual `38–44.dp` em `ContentCellSurface`) na barra de ações rápidas do PC ou no cabeçalho do Trackpad.
    2. **Aba `Tela` (`ScreenSharePortrait.kt` / `ScreenShareScreen.kt`):** botão **`Mixer PC` / `Audio Mixer`** (`minWidth = 48.dp, minHeight = 48.dp`) no card `PortraitStatusControlCard` em modo retrato e item **`Mixer`** (`>= 48.dp × 48.dp`) na grade do menu flutuante `Mais PC` em modo paisagem/tela cheia.
  - **Proibido** exibir gatilhos ou atalhos do Mixer do Windows nas abas `Remote` e `Apps` (Modo Nuvio).
- **Folha Flutuante `Mixer de Áudio` (`PcAudioMixerSheet` — `GlassVariant.REGULAR` + Conteúdo Interno 100% Opaco):**
  - **Scrim de Fundo:** `rgba(5, 7, 11, 0.56)` no escuro / `rgba(15, 23, 42, 0.40)` no claro.
  - **Container Externo (`PcAudioMixerModalGlass`):** única camada com **`GlassVariant.REGULAR` (`elevated = true`)**, `RoundedCornerShape(24.dp)`, `padding = 8.dp 12.dp 12.dp`.
  - **Alça Superior de Arraste (*Drag Handle* `36.dp × 4.dp`):**
    - Centralizada no topo da folha (`width = 36.dp, height = 4.dp`, `CircleShape`, cor `glassBorder` / `textMuted.copy(alpha = 0.48f)`), indicando fechamento por arraste vertical `1:1` (*swipe-to-dismiss*).
  - **Cabeçalho (`height = 48.dp`):**
    - Kicker: `MODO PC • ÁUDIO DO WINDOWS (WASAPI MIXER)`.
    - Título: **`Mixer de Áudio • Audio Mixer`** (`13.5.sp` ExtraBold, `TextPrimary`).
    - Botão `Fechar` à direita (`48.dp × 48.dp`, cápsula visual circular `34.dp` em `ContentCellSurface`).
  - **1. Seletor de Saída de Áudio do PC (`ContentCardSurface` 100% Opaco — Zero Vidro):**
    - Card opaco (`#13161E` no escuro / `#FFFFFF` no claro, `RoundedCornerShape(16.dp)`, `padding = 8.dp 10.dp`, `border = 1.dp ContentBorder`) com título `SAÍDA DE ÁUDIO • OUTPUT DEVICE` e badge **`● Ativo`** (`statusOnline`).
    - Grade horizontal de `3` chips opacos (`height = 48.dp`, `spacedBy(5.dp)`), cada um com **hitbox `>= 48.dp × 48.dp`** (cápsula visual interna de `34.dp`, `RoundedCornerShape(11.dp)`):
      - **`TV HDMI` (`● Ativo`):** borda `1.5.dp statusOnline` (`#34D399` escuro / `#047857` claro) ou fundo `pillActiveBgTop -> pillActiveBgBottom` (`pillActiveFg`).
      - **`Fone BT` (`Headphones`):** superfície opaca `ContentCellSurface`, texto `TextPrimary`.
      - **`Caixas PC` (`Speakers`):** superfície opaca `ContentCellSurface`, texto `TextPrimary`.
  - **2. Lista de Aplicativos com Volume e Mudo Individual (`ContentCellSurface` 100% Opaco — Zero Vidro):**
    - Lista vertical de sessões de áudio ativas no Windows (`Nuvio HTPC`, `Google Chrome`, `Discord`, `Spotify`), onde cada linha é uma célula **100% opaca `ContentCellSurface`** (`#191D28` escuro / `#F3F6FB` claro, `RoundedCornerShape(14.dp)`, `padding = 4.dp 8.dp`, `minHeight = 52.dp`):

| Elemento da Linha do App | Geometria e Hitbox (`>= 48.dp`) | Tokens Visuais e Estados (Escuro / Claro) |
| :--- | :--- | :--- |
| **Botão de Mudo Individual (`AppMuteButton`)** | `width = 48.dp, height = 48.dp` (cápsula visual `34.dp × 34.dp`, `RoundedCornerShape(10.dp)`) | • **Ativo (Com som):** fundo `ContentCardSurface`, ícone `volumeOn` (`15.dp`, `TextPrimary`).<br>• **Silenciado (`Muted`):** fundo `statusWarning.copy(alpha = 0.16f)`, borda `1.dp statusWarning`, ícone `mute` em `statusWarning` (`#FBBF24` escuro / `#B45309` claro). |
| **Cabeçalho do App + Porcentagem** | Linha superior dentro da coluna `weight(1f)` | • Nome do processo (`Nuvio HTPC`, `Google Chrome`, `Discord`, `Spotify`) em `10.8.sp` Bold `TextPrimary`.<br>• Valor tabular (`100%`, `78%`, `45%`, `Mudo • 0%`) em `10.sp` ExtraBold (`ctxPlayer` ou `statusWarning` quando mudo). |
| **Slider Suave + Ajuste Fino (`AppVolumeSlider`)** | Área de toque `height = 48.dp` (ou botões `−` / `+` de `48.dp × 48.dp` + trilha linear opaca de `6.dp`) | • Trilha de fundo: `ContentCardSurface` (`RoundedCornerShape(999.dp)`).<br>• Preenchimento: `ctxPlayer` (`#C4B5FD` escuro / `#6D28D9` claro) ou `statusOnline`.<br>• *Thumb* circular opaco: `14.dp` em `TextPrimary` com borda `2.dp ContentCardSurface`. |

---

#### 5.15.2 Fase 4B — Pausa Automática em Ligação + Sleep Timer com Fade-Out (Modo Nuvio & `Ajustes`)

1. **Card em `Ajustes` (`SettingsScreen.kt` — 100% Opaco `ContentCardSurface`):**
   - Dentro do card opaco de preferências (ou card dedicado **`CHAMADAS E AUTOMAÇÃO DO PLAYER`**):
     - **Linha 1 — Toggle Principal (`minHeight = 48.dp`, `ContentCellSurface`, `RoundedCornerShape(14.dp)`):**
       - Título: **`Pausar Nuvio em chamadas telefônicas`** (`EN: Pause Nuvio on incoming/active phone calls`).
       - Estado inicial: **desligado por padrão (`false`)**.
       - Controle à direita: `NuvioGlassSwitch` dentro de alvo de toque `>= 48.dp × 48.dp`.
     - **Nota Explicativa de Permissão sob Demanda (`ContentCellSurface`, `padding = 6.dp 10.dp`):**
       - Texto claro e sem jargão: **`Desligado por padrão. A permissão de estado de chamada só é solicitada se você ativar esta opção.`** (`EN: Off by default. Phone state permission is only requested when enabled.`).
     - **Linha 2 — Sub-opção Condicional (`minHeight = 48.dp`, `ContentCellSurface`):**
       - Título: **`Retomar ao encerrar chamada`** (`EN: Resume playback when call ends`).
       - Subtítulo: **`Retoma automaticamente apenas se o Nuvio foi pausado pela ligação`**.
2. **Folha `Velocidade & Timer` do Player (`PlayerSheets.kt` — `GlassVariant.REGULAR` + Células Opacas):**
   - Container externo em `GlassVariant.REGULAR` (`elevated = true`) com **alça de arraste superior (`36.dp × 4.dp`)**.
   - Na seção **`TIMER PARA DORMIR (SLEEP TIMER)`**:
     - Grade de opções com hitboxes `>= 48.dp × 48.dp`: **`15m`**, **`30m`**, **`45m`**, **`60m`** e **`Fim do episódio / End of episode`**.
     - **Novo Toggle Compacto 100% Opaco de Fade-Out (`ContentCellSurface`, `minHeight = 48.dp`, `RoundedCornerShape(13.dp)`, `paddingHorizontal = 10.dp`):**
       - Título: **`Reduzir volume gradualmente (60s)`** (`EN: Fade out volume over final 60s`).
       - Subtítulo: **`Suaviza o áudio do Nuvio no último minuto antes de pausar`**.
       - Controle à direita: `NuvioGlassSwitch` (`>= 48.dp × 48.dp`, ativo).

---

#### 5.15.3 Fase 4C — Zoom com Seguimento do Ponteiro no Screen Share (Modo PC — Aba `Tela`)

- **Condição de Exibição:** visível exclusivamente na aba **`Tela`** (Modo PC — retrato e tela cheia paisagem) quando `zoom > 1.01f` (ex.: `1.8x`).
- **Camada Liquid Glass sobre Vídeo (`GlassVariant.CLEAR` com Scrim `+35%` em Fundo Claro):**
  - No canto superior esquerdo do `VideoStreamViewport` (`Alignment.TopStart`, `padding(top = 6.dp, start = 8.dp)`), o antigo `ZoomResetPill` isolado evolui para um `Row` compacto (`horizontalArrangement = Arrangement.spacedBy(6.dp)`) com **2 pílulas `GlassVariant.CLEAR`** (`isBackdropLight = isBackdropLight`, `captureStageBackdrop = false`, `resting = false`):
    1. **Pílula `1.8x • Resetar` (`ZoomResetPill`):**
       - Hitbox externo `defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)`.
       - Cápsula visual `height = 32.dp`, `CircleShape`, `paddingHorizontal = 11.dp`, texto **`1.8x • Resetar`** (`EN: 1.8x • Reset`) em `clearOverlayText` (`#FFFFFF`) com `ClearContentShadow` (**contraste `>= 5.6:1` WCAG AA** sobre tela clara ou escura).
    2. **Pílula Toggle `Seguir cursor` (`ZoomFollowCursorPill`):**
       - Hitbox externo `defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)`.
       - Cápsula visual `height = 32.dp`, `CircleShape`, `paddingHorizontal = 11.dp`, ícone de mira/cursor (`focus`, `14.dp`) + texto **`Seguir cursor`** (`EN: Follow cursor`) + LED/badge **`● ON`** (`statusOnline` `#34D399`).
       - **Estado Padrão:** **ativado automaticamente (`true`)** ao entrar em `zoom > 1.01f`. Quando ativo, recebe borda especular destacada (`rgba(52, 211, 153, 0.65)`); um toque alterna entre `Seguir cursor: ON` (câmera acompanha o ponteiro automaticamente) e `Seguir cursor: OFF` (pan 100% manual).

---

#### 5.15.4 Fase 4D — Polimento Liquid Glass 60fps (Folhas Arrastáveis `1:1`, Pílula Superior e `Swipe Pad`)

1. **Alça Superior Padronizada (*Drag Handle* `36.dp × 4.dp`) nas Folhas `GlassVariant.REGULAR`:**
   - Todas as folhas flutuantes modais possuem no topo um indicador em pílula `width = 36.dp, height = 4.dp`, `CircleShape`, cor `rgba(255, 255, 255, 0.34)` no Tema Escuro e `rgba(15, 23, 42, 0.24)` no Tema Claro.
   - O gesto de arraste vertical acompanha o dedo `1:1` via `graphicsLayer { translationY = offsetPx }` a `60fps` na GPU (sem relayout por frame).
2. **Estados da Pílula Superior de Conexão (`NuvioGlassTopBar`):**
   - **`Buscando` (`Searching`):** LED âmbar `statusWarning` + rótulo `Buscando PC…` (`Searching…`).
   - **`Conectando` (`Connecting`):** LED âmbar `statusWarning` + rótulo `Conectando • PC Sala…`.
   - **`Conectado` (`Connected`):** LED verde `statusOnline` + rótulo **`PC Sala • 2 ms ▾`**.
   - Transição entre estados usa `scale 0.98 -> 1.0` + `fade` (`280ms`, `spring`), desativada automaticamente quando `LocalReducedMotion.current == true`.
3. **Feedback Visual do `PrecisionSwipePad` (Ponto Especular seguindo o Vetor do Polegar):**
   - Quando o usuário desliza o polegar sobre o `PrecisionSwipePad`, um **halo especular sutil** (`32.dp` de diâmetro, gradiente radial translúcido) acompanha a ponta do dedo ao longo do vetor `(dx, dy)` e ilumina o chevron da direção reconhecida (`↑`, `↓`, `←`, `→`).
   - **Com Redução de Movimento Ativa (`LocalReducedMotion.current == true`):** o ponto especular móvel fica estático no centro com anel de confirmação discreto e destaque direto no chevron cardinal acionado.

