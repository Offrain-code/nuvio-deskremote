# Nuvio DeskRemote — Seção 5.16: TV Cast na Aba Tela (Modo PC Exclusivo — DLNA, Chromecast e Navegador da TV `/tv`)

> [← Índice Principal (DESIGN-SPEC.md)](../DESIGN-SPEC.md) · [← Anterior: 5.15 Fase 4 (v0.7.0)](06-v070-fase4-mixer-zoom-polimento.md) · [Próximo: 5.17 Temas de Cor & Motion 2.0 →](09-temas-de-cor-e-motion-v2.md) · [Catálogo Completo de Mockups PNG →](07-catalogo-mockups-entregaveis.md)

---

### 5.16 TV Cast na Aba `Tela` (Modo PC Exclusivo — Espelhamento LAN via DLNA, Chromecast e `/tv`)

Esta seção especifica os controles visuais de **TV Cast** (transmissão da tela e áudio do PC Windows para uma Smart TV, TV Box ou Chromecast na rede local Wi-Fi/LAN controlados pelo celular Android) estritamente dentro da aba **`Tela`** (**Modo PC**).

---

#### 5.16.1 Escopo Estrito, Arquivos Afetados e Contrato Real de Dados

1. **Separação Estrita de Modos:**
   - O TV Cast pertence **exclusivamente à aba `Tela` (Modo PC)**.
   - É **proibido** adicionar botões, banners ou atalhos de TV Cast nas abas `Remote` ou `Apps` (**Modo Nuvio**) ou na aba `Trackpad`.
2. **Arquivos Android Afetados (Referência para Implementação pós-aprovação):**
   - `android/app/src/main/java/com/nuvio/remote/ui/screens/ScreenShareScreen.kt` (coordenação do estado `castStatus`, `showCastSheet`, banner flutuante compacto em tela cheia e callbacks WebSocket).
   - `android/app/src/main/java/com/nuvio/remote/ui/screens/ScreenSharePortrait.kt` (botão Cast no `PortraitStatusControlCard` + `TvCastActiveBanner` opaco entre o preview 16:9 e o card de controles).
   - `android/app/src/main/java/com/nuvio/remote/ui/screens/ScreenShareToolbar.kt` (pílula `Cast` na cápsula `FullscreenBottomToolBar` em `GlassVariant.CLEAR` + atalho no `MorePcPopoverMenu`).
   - `android/app/src/main/java/com/nuvio/remote/ui/components/TvCastSheet.kt` (novo componente `TvCastSheetDialog` sobre `SwipeToDismissSheetContainer` em `GlassVariant.REGULAR`, zero Material 3).
3. **Contrato Real de Dados no Servidor (`server/src/cast/` + `server/src/protocol.ts`):**
   - **Descoberta:** cliente envia `{ type: "cast_discover" }` → servidor responde `{ type: "cast_devices", devices: CastDevice[], webReceiverUrl: "http://192.0.2.10:8787/tv" }`.
   - **Início / Atualização de Perfil ou Áudio:** `{ type: "cast_start", deviceId, profile: "720p30" | "1080p30" | "1080p60", monitor: 1 | 2, audio: boolean }`.
   - **Parada e Consulta:** `{ type: "cast_stop" }` e `{ type: "cast_status" }`.
   - **Evento de Estado (`cast_status`):**
     - `status`: `"idle"` | `"starting"` | `"running"` | `"error"`;
     - `device`: `CastDevice | null` (`id`, `name`, `protocol: "dlna" | "chromecast" | "web"`, `host`, `port`, `manufacturer?`, `model?`);
     - `profile`: `"720p30"` (padrão) | `"1080p30"` | `"1080p60"`;
     - `monitor`: `Int` (`1` = `PC 1`, `2` = `TV 2`, etc.);
     - `audioEnabled`: `Boolean` (padrão `true`);
     - `webReceiverUrl`: `String` (ex.: `"http://192.0.2.10:8787/tv"`);
     - `detail`: `String?` (mensagem legível de progresso ou falha).

---

#### 5.16.2 Ponto de Entrada — Botão `Cast` na Aba `Tela` (Retrato e Tela Cheia)

O botão `Cast` possui **hitbox mínima `48.dp × 48.dp`** em todas as superfícies e reflete em tempo real o `CastStreamStatus` (`idle`, `starting`, `running`, `error`). Ao ser tocado em qualquer estado, abre a folha `TvCastSheetDialog`.

| Superfície na Aba `Tela` | Variante / Camada | Estado Inativo (`idle`) | Estado Iniciando (`starting`) | Estado Transmitindo (`running`) | Estado de Erro (`error`) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Modo Retrato (`PortraitStatusControlCard` em `ScreenSharePortrait.kt`)** | **100% Opaco** (`ContentCellSurface` / `pillActiveBg`, zero vidro dentro do card) | Cápsula `38.dp` visual em hitbox `>= 48.dp`, ícone `Icons.Rounded.Cast` (`15.dp`, `TextPrimary`), rótulo **`Transmitir TV`** (`EN: TV Cast`). | Borda `1.5.dp StatusWarning`, ponto âmbar, ícone `Cast`, rótulo **`Conectando TV…`** (`EN: Starting Cast…`). | Destaque ativo: borda `1.5.dp StatusConnected` (`#34D399` escuro / `#047857` claro) + ponto verde + ícone `Icons.Rounded.CastConnected`, rótulo **`TV Ativa`** (`EN: Casting`). | Borda `1.5.dp StatusError`, ícone `Cast` em `StatusError` (`#F87171` escuro / `#B91C1C` claro sobre célula), rótulo **`Erro no Cast`** (`EN: Cast Error`). |
| **2. Barra Tela Cheia / Paisagem (`FullscreenBottomToolBar` em `ScreenShareToolbar.kt`)** | **`GlassVariant.CLEAR`** (`isBackdropLight` com `+35%` scrim em fundo claro, `captureStageBackdrop = false`) | Pílula `32.dp` visual dentro da cápsula `40.dp` (hitbox `>= 48.dp × 48.dp`), ícone `Cast` (`15.dp`), rótulo **`Cast`** (`clearOverlayText` + `ClearContentShadow`). | `leadingDotColor = StatusWarning` + ícone `Cast` + **`Cast…`**. | `selected = true` (`clearPillActiveBgTop -> Bottom`, `clearPillActiveFg`) ou `leadingDotColor = StatusConnected` + ícone `CastConnected` + **`TV Ativa`** (`EN: Casting`). | `leadingDotColor = StatusError` + ícone `Cast` + **`Cast !`**. |
| **3. Grade `Mais PC` (`MorePcPopoverMenu`)** | **`GlassVariant.CLEAR`** (célula interna sem vidro duplicado, `height = 48.dp`) | Tile `36.dp` visual em hitbox `48.dp`, ícone `Cast`, rótulo **`TV Cast`**. | `highlighted = false`, borda âmbar sutil, **`Iniciando…`**. | `highlighted = true`, ícone `CastConnected`, **`TV Ativa`**. | Borda `StatusError`, **`Erro Cast`**. |

> **Layout da Grade Principal no `PortraitStatusControlCard` (`ScreenSharePortrait.kt`):**
> - Linha 1 (cabeçalho): LED + `Ao vivo • Monitor PC 1 • Casa` + botão `Reconectar` (`>= 48.dp`).
> - Linha 2 (`2` colunas `weight(1f)`): **`Abrir Tela Cheia`** (primário) + **`Transmitir TV` / `TV Ativa`** (`>= 48.dp`).
> - Linha 3 (`3` colunas `weight(1f)` ou `2` linhas enxutas sem truncar em `360.dp`): **`Som PC`**, **`Escuta`** (`Escuta Privada`) e **`Mixer`** (`Mixer Áudio`), mantendo rótulos curtos canônicos sem reticências.

---

#### 5.16.3 Banner / Indicador Compacto de Transmissão Ativa (`TvCastActiveBanner`)

Exibido automaticamente na aba `Tela` quando `castState.status != "idle"` (`starting`, `running` ou `error`), permitindo controlar ou encerrar a transmissão **em 1 toque sem precisar abrir o modal**:

1. **Em Modo Retrato (`ScreenSharePortrait.kt` — Card 100% Opaco entre o Preview 16:9 e o Card de Status):**
   - **Superfície:** `ContentCardSurface` (`#13161E` escuro / `#FFFFFF` claro, **zero vidro**), `RoundedCornerShape(18.dp)`, `padding = 10.dp 12.dp`, contorno `1.5.dp`:
     - `running` → `StatusConnected` (`#34D399` escuro / `#047857` claro);
     - `starting` → `StatusWarning` (`#FBBF24` escuro / `#B45309` claro);
     - `error` → `StatusError` (`#F87171` escuro / `#DC2626` claro).
   - **Linha Superior (`minHeight = 48.dp`):**
     - Esquerda (`weight(1f)`): ponto LED semântico + ícone `CastConnected` (`16.dp`) + coluna de texto:
       - Título (`12.sp` Bold `TextPrimary`): **`Transmitindo • Panasonic DLNA`** (`EN: Casting • Panasonic DLNA`) — ou `Iniciando • Chromecast Sala…` em `starting`, ou `Falha na transmissão` em `error`.
       - Subtítulo (`10.5.sp` `TextSecondary`): **`Monitor PC 1 • 1080p • 30 • Com áudio`** (ou o texto `detail` quando em `starting`/`error`).
     - Direita: botão compacto **`Trocar TV`** (`EN: Change TV`, hitbox `>= 48.dp × 48.dp`, visual `32.dp` em `ContentCellSurface`, abre `TvCastSheetDialog`).
   - **Bloco Condicional `Navegador da TV` (`device.protocol == "web"`):**
     - Quando o alvo ativo é `web:lan`, exibe faixa opaca `ContentCellSurface` (`minHeight = 48.dp`, `RoundedCornerShape(12.dp)`) com a URL LAN **`http://192.0.2.10:8787/tv`** + botão **`Copiar URL`** (`EN: Copy URL`, hitbox `>= 48.dp × 48.dp`), facilitando colar/enviar ou ler o endereço para abrir na Smart TV.
   - **Linha de Seletor Rápido de Qualidade (`height = 48.dp`, visível em `running`):**
     - 3 chips opacos lado a lado (`weight(1f)` cada, hitbox `>= 48.dp × 48.dp`, cápsula visual `32.dp`, `RoundedCornerShape(10.dp)`):
       - **`720p • 30`** | **`1080p • 30`** | **`1080p • 60`**
       - O perfil ativo usa `pillActiveBgTop -> pillActiveBgBottom` (`pillActiveFg`); os demais usam `ContentCellSurface` (`TextPrimary`). Tocar troca o perfil imediatamente enviando `cast_start` com os mesmos `deviceId`, `monitor` e `audioEnabled`.
   - **Linha de Ações Diretas Áudio + Parar (`height = 48.dp`):**
     - Coluna 1 (`weight(1f)`): botão toggle **`Som TV: Ativo`** / **`Som TV: Mudo`** (`EN: TV Audio: On` / `TV Audio: Muted`, hitbox `>= 48.dp`, visual `36.dp` em `ContentCellSurface`, alterna `audioEnabled`).
     - Coluna 2 (`weight(1f)`): botão **`Parar transmissão`** (`EN: Stop casting`, hitbox `>= 48.dp`, visual `36.dp`, fundo `StatusError.copy(alpha = 0.12f)`, borda `1.5.dp StatusError`, texto/ícone `#F87171` no escuro / `#B91C1C` no claro com contraste `>= 5.6:1`, dispara `cast_stop`).

2. **Em Modo Tela Cheia / Paisagem (`ScreenShareScreen.kt` — Pílula Topo `GlassVariant.CLEAR`):**
   - Quando `castState.status == "running"` ou `"starting"` e a barra está visível (`isBarAwake`), exibe no topo central (`Alignment.TopCenter`, `padding(top = 8.dp)`) uma cápsula enxuta em **`GlassVariant.CLEAR`** (`isBackdropLight` com `+35%` scrim em fundo claro, `height = 48.dp` de toque / `34.dp` visual):
     - Esquerda (toque abre `TvCastSheetDialog`, `>= 48.dp`): `● Panasonic DLNA • 1080p • 30` (`clearOverlayText` + `ClearContentShadow`);
     - Direita (botão independente `>= 48.dp × 48.dp`): cápsula vermelha translúcida escura **`Parar`** (`EN: Stop`, dispara `cast_stop`).

---

#### 5.16.4 Bottom Sheet / Modal de Seleção de TV e Opções (`TvCastSheetDialog`)

Construído sobre `Dialog` + `SwipeToDismissSheetContainer` (`TvCastSheet.kt`), idêntico em ergonomia e arquitetura óptica ao `AudioMixerSheetDialog`:

1. **Container Flutuante (`GlassVariant.REGULAR`, `elevated = true`):**
   - Scrim externo: `rgba(5, 7, 11, 0.56)` (escuro) / `rgba(15, 23, 42, 0.40)` (claro).
   - Superfície externa: `RoundedCornerShape(24.dp)`, `padding = 10.dp 14.dp 14.dp`, **alça superior padronizada `36.dp × 4.dp`** (`CircleShape`, *swipe-to-dismiss* `1:1` via `graphicsLayer { translationY }` a `60fps`).
   - **Cabeçalho (`height = 48.dp`):**
     - Microtítulo (`SectionMicroTitle`, `StatusConnected` ou `ContextNavAccent`): `MODO PC • TRANSMITIR TELA NA REDE LOCAL` (`EN: PC MODE • CAST PC SCREEN ON WI-FI`).
     - Título (`DisplayKey` Bold `TextPrimary`): **`Transmitir para TV`** (`EN: Cast to TV`).
     - Botões circulares à direita (`48.dp × 48.dp` cada, visual `34.dp` opaco em `ContentCellSurface`):
       1. **`Atualizar`** (`Icons.Rounded.Refresh` — dispara `cast_discover`);
       2. **`Fechar`** (`Icons.Rounded.Close` — fecha a folha).

2. **Card Interno 100% Opaco de Configuração do Stream (`ContentCardSurface` — Zero Vidro):**
   - **Seletor de Monitor (exibido quando `monitors.size > 1`):**
     - Rótulo `MONITOR DO PC` (`EN: PC MONITOR`) + chips `height = 48.dp` (`[ Monitor PC 1 | Monitor TV 2 ]`, visual `32.dp`, `RoundedCornerShape(10.dp)`).
   - **Seletor de Qualidade (`CastProfile`):**
     - Rótulo `QUALIDADE DA TRANSMISSÃO` (`EN: STREAM QUALITY`) + 3 chips `height = 48.dp` (`weight(1f)` cada, visual `33.dp`):
       - **`720p • 30`** *(padrão)* | **`1080p • 30`** | **`1080p • 60`**.
   - **Toggle de Áudio do PC (`audioEnabled`, ligado por padrão):**
     - Linha opaca `ContentCellSurface` (`minHeight = 48.dp`, `RoundedCornerShape(12.dp)`, `paddingHorizontal = 10.dp`):
       - Texto: **`Áudio do PC na TV`** (`EN: Stream PC audio to TV`) + subtítulo `Envia o som do Windows junto com a imagem`;
       - Controle à direita: `NuvioGlassSwitch` (`>= 48.dp × 48.dp`, padrão `checked = true`).

3. **Lista 100% Opaca de Dispositivos e 4 Estados de Descoberta (`Zero Vidro nas Células`):**

| Estado do Sheet | Comportamento Visual (100% Opaco `ContentCardSurface` / `ContentCellSurface`) | Ações Disponíveis (`>= 48.dp × 48.dp`) |
| :--- | :--- | :--- |
| **A. Buscando (`loading`)** | Card opaco com ponto `StatusWarning` e texto **`Procurando TVs DLNA e Chromecast no Wi-Fi…`** (`EN: Searching Wi-Fi for DLNA & Chromecast TVs…`). Sem spinner giratório contínuo se `LocalReducedMotion == true` (usa badge estático `BUSCANDO`). Abaixo dele, o item **`Navegador da TV (/tv)`** já aparece pronto para uso imediato. | `Navegador da TV` (`Iniciar /tv` + `Copiar URL`) já clicável; botão `Fechar` (`48.dp`). |
| **B. Lista com 1+ TVs (`devices[]`)** | Lista rolável (`verticalScroll`, `spacedBy(6.dp)`) de células opacas `ContentCellSurface` (`minHeight = 54.dp`, `RoundedCornerShape(14.dp)`):<br>• **TV DLNA** (ex.: `Panasonic Viera 55"` • `Panasonic • DLNA • 192.0.2.24`, badge `DLNA`);<br>• **Chromecast** (ex.: `Chromecast Sala` • `Google • Chromecast • 192.0.2.31`, badge `CAST`);<br>• **TV Box DLNA** (ex.: `TV Box Quarto` • `MediaRenderer • DLNA • 192.0.2.42`, badge `DLNA`);<br>• **`Navegador da TV`** (`protocol == "web"`, sempre ao final da lista): quando selecionado ou ativo, exibe bloco opaco com **`http://192.0.2.10:8787/tv`** + instrução `Abra este endereço no navegador da TV`. | Toque na célula da TV inicia `cast_start` imediatamente (ou destaca `● Conectada` + botão `Parar` se já ativa). No item `Navegador da TV`: botão **`Copiar URL`** (`>= 48.dp`, copia para o clipboard do Android com feedback `Link copiado!`) + botão **`Transmitir /tv`** (`>= 48.dp`). |
| **C. Estado Vazio (Zero TVs DLNA/Chromecast)** | Quando `devices` contém apenas `web:lan` (nenhuma TV DLNA/Chromecast respondeu ao SSDP/mDNS): exibe card opaco informativo **`Nenhuma TV DLNA ou Chromecast encontrada no Wi-Fi`** (`EN: No DLNA or Chromecast TV found on Wi-Fi`) com dica curta (`Verifique se a TV está ligada na mesma rede`) **mantendo logo abaixo o card completo `Navegador da TV` (`http://192.0.2.10:8787/tv`) sempre funcional**. | Botão **`Buscar novamente`** (`>= 48.dp`) + card **`Navegador da TV`** com **`Copiar URL`** (`>= 48.dp`) e **`Iniciar /tv`** (`>= 48.dp`). |
| **D. Estado de Erro (`status == "error"`)** | Card opaco no topo da lista com contorno `1.5.dp StatusError` (`#F87171` escuro / `#DC2626` claro): título **`Não foi possível transmitir para a TV`** (`EN: Could not cast to TV`) + texto `detail` legível recebido do servidor (sem stack trace nem códigos crus) em `TextSecondary`. | Botão **`Tentar novamente`** (`>= 48.dp`) + botão **`Usar Navegador /tv`** (`>= 48.dp`, seleciona `web:lan` como alternativa universal). |

---

#### 5.16.5 Tokens Visuais, Contraste WCAG AA/AAA e Regras de Movimento

| Componente | Token / Superfície (Escuro) | Token / Superfície (Claro) | Contraste Mínimo Garantido |
| :--- | :--- | :--- | :--- |
| **Folha `TvCastSheetDialog`** | `GlassVariant.REGULAR` (`elevated = true`, blur `22.dp`, `saturate 1.55f`) | `GlassVariant.REGULAR` (`elevated = true`, blur `22.dp`, `saturate 1.45f`) | `>= 8.5:1` nos títulos do cabeçalho |
| **Pílula `Cast` em Tela Cheia** | `GlassVariant.CLEAR` (`rgba(14,17,24,0.34)`, texto `#FFFFFF` + `ClearContentShadow`) | `GlassVariant.CLEAR` com **scrim `+35%`** (`isBackdropLight == true`, texto `#FFFFFF`) | `>= 5.5:1` sobre desktop/vídeo claro |
| **Banner `TvCastActiveBanner` & Cards Internos** | `ContentCardSurface` (`#13161E`, **100% opaco**) | `ContentCardSurface` (`#FFFFFF`, **100% opaco**) | `>= 10:1` (`TextPrimary`), `>= 5.8:1` (`TextSecondary`) |
| **Células de TV, Chips e Box `/tv`** | `ContentCellSurface` (`#1A1E28`, **100% opaco**) | `ContentCellSurface` (`#F4F6FA`, **100% opaco**) | `>= 10:1` (`TextPrimary`) |
| **Estado `Transmitindo` (`running`)** | Borda/ponto/texto `#34D399` (`StatusConnected`) | Borda/ponto/texto `#047857` (`StatusConnected`) | `>= 5.04:1` sobre `#F4F6FA` / `>= 8.4:1` no escuro |
| **Estado `Buscando` / `Iniciando`** | Borda/ponto/texto `#FBBF24` (`StatusWarning`) | Borda/ponto/texto `#B45309` (`StatusWarning`) | `>= 5.19:1` sobre `#F4F6FA` / `>= 9.8:1` no escuro |
| **Botão `Parar` e Estado `Erro`** | Fundo `rgba(248,113,113,0.14)`, borda/texto `#F87171` | Fundo `rgba(185,28,28,0.09)`, borda `#DC2626`, texto **`#B91C1C`** | `>= 5.6:1` no claro e `>= 6.1:1` no escuro (`AA+`) |

- **Movimento e Performance (`60fps`):**
  - Abertura/fechamento do `TvCastSheetDialog` e do `TvCastActiveBanner` usam exclusivamente `NuvioMotion.morphEnter` / `morphExit` (`scale 0.98f -> 1f` + `fade`, `260–300ms`, `spring`), animando apenas `transform` e `opacity` na GPU.
  - Com **Redução de Movimento ativa (`LocalReducedMotion.current == true`)**: transições instantâneas (`EnterTransition.None`), zero pulsação nos estados `Buscando`/`Iniciando` e indicadores 100% estáticos.

---

#### 5.16.6 Tabela Bilíngue de Textos da Interface (`PT-BR` & `EN`)

| Chave / Contexto | Português (`PT-BR`) | Inglês (`EN` — Padrão `l10n(en, pt)`) |
| :--- | :--- | :--- |
| Botão de entrada (retrato, inativo) | `Transmitir TV` | `TV Cast` |
| Botão de entrada (retrato/barra, iniciando) | `Conectando TV…` | `Starting Cast…` |
| Botão de entrada (retrato/barra, transmitindo) | `TV Ativa` | `Casting` |
| Botão de entrada (erro) | `Erro no Cast` | `Cast Error` |
| Pílula na barra Tela Cheia (`idle`) | `Cast` | `Cast` |
| Kicker do Bottom Sheet | `MODO PC • TRANSMITIR TELA NA REDE LOCAL` | `PC MODE • CAST PC SCREEN ON WI-FI` |
| Título do Bottom Sheet | `Transmitir para TV` | `Cast to TV` |
| Seção Monitor (múltiplos monitores) | `MONITOR DO PC` | `PC MONITOR` |
| Seção Qualidade | `QUALIDADE DA TRANSMISSÃO` | `STREAM QUALITY` |
| Perfis de qualidade (`CastProfile`) | `720p • 30` (Padrão) / `1080p • 30` / `1080p • 60` | `720p • 30` (Default) / `1080p • 30` / `1080p • 60` |
| Toggle de áudio do PC | `Áudio do PC na TV` | `Stream PC audio to TV` |
| Subtítulo do toggle de áudio | `Envia o som do Windows junto com a imagem` | `Sends Windows audio along with the screen` |
| Cabeçalho da lista de TVs | `TVS DISPONÍVEIS NO WI-FI` | `AVAILABLE TVS ON WI-FI` |
| Estado buscando (`loading`) | `Procurando TVs DLNA e Chromecast no Wi-Fi…` | `Searching Wi-Fi for DLNA & Chromecast TVs…` |
| Estado vazio (título) | `Nenhuma TV DLNA ou Chromecast encontrada` | `No DLNA or Chromecast TV found` |
| Estado vazio (subtítulo) | `Verifique se a TV está na mesma rede Wi-Fi ou use o Navegador da TV abaixo.` | `Make sure your TV is on the same Wi-Fi network, or use TV Browser below.` |
| Alvo Web Receiver (`protocol == "web"`) | `Navegador da TV` | `TV Browser` |
| Instrução Web Receiver (`/tv`) | `Abra este endereço no navegador da Smart TV:` | `Open this address in your Smart TV browser:` |
| Botão copiar URL `/tv` / Feedback | `Copiar URL` / `URL copiada!` | `Copy URL` / `URL copied!` |
| Botão iniciar Web Receiver | `Iniciar /tv` | `Start /tv` |
| Banner ativo — título (`running`) | `Transmitindo • %s` | `Casting • %s` |
| Banner ativo — título (`starting`) | `Iniciando transmissão para %s…` | `Starting cast to %s…` |
| Banner ativo — botão trocar alvo | `Trocar TV` | `Change TV` |
| Banner ativo — toggle áudio | `Som TV: Ativo` / `Som TV: Mudo` | `TV Audio: On` / `TV Audio: Muted` |
| Banner / Sheet — botão parar | `Parar transmissão` (compacto: `Parar`) | `Stop casting` (compact: `Stop`) |
| Estado de erro — título | `Não foi possível transmitir para a TV` | `Could not cast to TV` |
| Estado de erro — ações | `Tentar novamente` / `Usar Navegador /tv` | `Try again` / `Use TV Browser /tv` |

---

#### 5.16.7 Entregáveis de Mockup Auditados (`ui/mockups/`)

- [`../mockups/mockup-tv-cast-overview.png`](../mockups/mockup-tv-cast-overview.png) e [`../mockups/mockup-tv-cast-overview-light.png`](../mockups/mockup-tv-cast-overview-light.png) — Painel geral comparativo dos 3 quadros de TV Cast na aba `Tela` em Tema Escuro e Tema Claro.
- [`../mockups/mockup-tv-cast-active.png`](../mockups/mockup-tv-cast-active.png) e [`../mockups/mockup-tv-cast-active-light.png`](../mockups/mockup-tv-cast-active-light.png) — Aba `Tela` (Modo PC) com botão `Cast` (inativo vs transmitindo), cápsula `GlassVariant.CLEAR` em Tela Cheia e `TvCastActiveBanner` opaco com troca de qualidade (`720p • 30` / `1080p • 30` / `1080p • 60`), áudio e botão `Parar transmissão`.
- [`../mockups/mockup-tv-cast-sheet.png`](../mockups/mockup-tv-cast-sheet.png) e [`../mockups/mockup-tv-cast-sheet-light.png`](../mockups/mockup-tv-cast-sheet-light.png) — Folha flutuante `TvCastSheetDialog` (`GlassVariant.REGULAR` + alça `36×4.dp`) com opções opacas (Monitor, Qualidade, Áudio), TVs DLNA/Chromecast e alvo `Navegador da TV` com URL copiável `http://192.0.2.10:8787/tv`.
- [`../mockups/mockup-tv-cast-states.png`](../mockups/mockup-tv-cast-states.png) e [`../mockups/mockup-tv-cast-states-light.png`](../mockups/mockup-tv-cast-states-light.png) — Estados de descoberta e resiliência do TV Cast: `Buscando` (`loading`), `Vazio` (sem DLNA/Chromecast mantendo `Navegador da TV /tv` disponível) e `Erro` com `detail` legível.
