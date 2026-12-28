# Nuvio DeskRemote — Especificação Visual e Arquitetura UI/UX (Liquid Glass)

- **Projeto:** Nuvio DeskRemote (Aplicativo Android + Companion Desktop Windows tudo-em-1 para Nuvio HTPC + Controle de PC + Espelhamento de Tela)
- **Escopo da Especificação:** Sistema Visual Liquid Glass, Ponte Nativa `PhoneRemote` (Fases 1, 2 e 3), TV Cast na LAN (DLNA, Chromecast e Navegador `/tv` na aba `Tela`), Fluxo de Primeiro Acesso (`OnboardingScreen`), Responsividade Android Multitela (`RemoteScreen.kt` e `TrackpadScreen.kt`) e Janela Desktop Nativa Windows (`Nuvio DeskRemote Companion` em Tauri v2 / WebView2 + Bandeja do Sistema)
- **Alvo Técnico Android:** Kotlin + Jetpack Compose Foundation/UI + `NuvioGlassTheme` (**zero Material 3**, compatibilidade universal sem exigir giroscópio físico, alvos táteis `>= 48.dp` e layouts responsivos de `320.dp` a `480.dp+`)
- **Alvo Técnico Desktop Windows:** Janela Nativa Compacta (Tauri v2 / WebView2 + Menu de Contexto na Bandeja do Sistema, sem abrir abas de navegador)
- **Integração:** Nuvio HTPC v1.16.1 (Ponte nativa `PhoneRemote` porta `47321` + Servidor Companion porta `8787` WebSocket/WebRTC + Descoberta UDP na LAN + Wake-on-LAN + Pareamento por QR Code / PIN de 6 dígitos `LAN_ONLY` + Quick Settings Tile)

---

## 1. Diretriz Fundamental: Separação Estrita de Modos

O aplicativo possui **dois domínios funcionais independentes** e **uma aba de configuração do aplicativo**. É **proibido** misturar controles de um modo dentro do outro.

| Modo / Domínio | Abas | Escopo Exclusivo | Pílula Superior Direita |
| :--- | :--- | :--- | :--- |
| **Modo Nuvio** | `Remote`, `Apps` | Exclusivo do **Nuvio HTPC v1.17.0+**: D-pad, Rockers (`VOL` / `CH`), contexto `Navegar \| Player \| Teclado`, Modo Escuro de Cinema OLED (`#000000`), biblioteca `Assistir` (Continuar Assistindo, Sua Biblioteca, Busca na biblioteca/addons, Temporadas e Episódios, Menu de Ações, Playlists e Resumo com IA), biblioteca `Música` (Álbuns, Artistas e Faixas do Álbum), feed `YouTube` (`Início`, `Inscrições`, `Histórico` e busca `YT_SEARCH` com abertura em 1 toque na TV), sub-aba `Live TV` (`stages` como `Sports`/`Canais`, eventos/canais `AO VIVO` com progresso e botões de ação) e `Módulos` (`Início`, `Busca`, `Biblioteca`, `Descobrir`, `YouTube`, `Música`, `Live TV`, `Jogos`, `Agenda`, `Tela Cheia`). | Em **`Remote`**: chave segmentada deslizante **`[ Navegar \| Player \| Teclado ]`**. Em **`Apps`**: chave segmentada deslizante **`[ Assistir \| Música \| YouTube \| Live TV \| Módulos ]`** (scroll horizontal suave com 5 itens; sub-abas ocultáveis em `Ajustes`, mantendo `Módulos` sempre visível). |
| **Modo PC** | `Trackpad`, `Tela` | Exclusivo para controle do computador Windows: espelhamento de tela (`screenshare`), **TV Cast na LAN** (DLNA, Chromecast e Navegador da TV `/tv` na aba `Tela`), mouse/trackpad, rolagem, área de transferência (`Colar no PC` / `Copiar do PC`), `Alt+Tab`, `Cortina`, `Foco PC`, `Mudo PC`, `Apagar Tela`, teclado do PC, troca de monitor (`PC 1` / `TV 2`), qualidade, áudio, escuta privada, mixer e print. | **Oculta** a chave do Nuvio. Exibe contexto do PC: em `Trackpad`, ações rápidas de topo (`Alt+Tab`, `Cortina`, sem duplicar abaixo); em `Tela`, indicador de monitor ativo (`PC 1 \| TV 2`). |
| **Sistema do App** | `Ajustes` | Conexão com o computador, pareamento por código de 6 dígitos, acesso fora de casa, vibração tátil e qualidade padrão do espelhamento. | **Oculta** tanto os segmentos do Nuvio quanto os do PC; exibe apenas status da conexão à esquerda. |

### 1.1 Mudanças Obrigatórias de Escopo (Auditoria -> Redesign)

1. **Saem da aba `Remote` (`DynamicContextDock`):** `Foco PC`, `Mudo PC`, `Apagar` e o botão redundante `Ajustes` (já acessível na barra inferior fixa).
2. **Saem da aba `Apps`:** `Mudo Windows` e `Apagar Tela` (movidos para o **Modo PC**). Atalhos exclusivos da janela do aplicativo Nuvio (`Trazer Nuvio à Frente` e `Reiniciar Nuvio`) permanecem na sub-aba `Módulos` do **Modo Nuvio**.
3. **Sai da aba `Tela`:** `Play/Pause` (tecla `Space` de mídia Nuvio) removido da barra flutuante do Modo PC.
4. **Unificação de nome:** a aba 2 passa a chamar-se **`Trackpad`** em toda a especificação, código e barra inferior (removendo a divergência `Mouse` vs `Trackpad`).

---

## 2. Sistema Visual: Liquid Glass Real (`NuvioGlassTheme`)

### 2.1 Proibição Absoluta de Material 3

É **proibido** usar `androidx.compose.material3`, tokens `md.sys`, `MaterialTheme`, `Scaffold`, `Slider`, `Switch`, `Icon` ou `Text` do pacote `material3`.

| Uso Antigo (`material3`) | Substituição Obrigatória em `NuvioGlassTheme` |
| :--- | :--- |
| Dependência `androidx.compose.material3:material3` em `build.gradle.kts` | Remover completamente; usar `androidx.compose.foundation`, `androidx.compose.ui`, `androidx.compose.animation` e `material-icons-core/extended` apenas como vetores `ImageVector`. |
| `material3.Text` | `NuvioText` construído sobre `androidx.compose.foundation.text.BasicText` + `NuvioTypography`. |
| `material3.Icon` | `NuvioIcon` construído sobre `androidx.compose.foundation.Image` com `rememberVectorPainter(icon)` e `ColorFilter.tint(tint)`. |
| `material3.Slider` (`MouseScreen.kt`) | `NuvioGlassSlider`: controle customizado em `Canvas` + gesto horizontal, faixa de toque **`48.dp`**, zero Material 3. |
| `material3.Switch` (`SettingsScreen.kt`) | `NuvioGlassSwitch`: switch customizado (`52.dp × 32.dp` visual dentro de área de toque de `48.dp` na linha inteira), respeitando `LocalHapticsEnabled`. |
| `android:Theme.Material.NoActionBar` (`themes.xml`) | Tema base Android DayNight sem atributos M3: `values/themes.xml` (Claro: `windowBackground`, `statusBarColor` e `navigationBarColor` em `#EEF2F7` + `windowLightStatusBar = true`) e `values-night/themes.xml` (Escuro: `#090A0D` + `windowLightStatusBar = false`), eliminando o flash preto `#040609` ao abrir o app no Tema Claro. |

### 2.2 Regra de Camada: Onde Vai Vidro e Onde Nunca Vai Vidro

| Camada | Aplica Liquid Glass? | Elementos Permitidos / Proibidos |
| :--- | :--- | :--- |
| **Camada Funcional Flutuante** | **SIM** | Barra superior flutuante (`NuvioGlassTopBar` com chaves `[ Navegar \| Player \| Teclado ]` em `Remote` e `[ Assistir \| Música \| Módulos ]` em `Apps`), barra inferior de 5 abas (`NuvioGlassDock`), D-pad circular e botão `OK`, rockers de `Volume` e `Canal`, 4 botões satélites do `Remote`, folha inferior `DynamicContextDock`, folhas flutuantes secundárias do Player, do Modo Nuvio, de `Apps` e do Modo PC (`PlayerSubtitlesSheet`, `PlayerAudioSheet`, `PlayerSourcesSheet`, `PlayerMusicQueueSheet`, `PlayerSpeedTimerSheet`, `PlayerLyricsSheet`, `NuvioLiveTvSheet`, `NuvioTonightSheet`, `AppsEpisodesSheet`, `AppsActionMenuSheet`, `AppsAlbumTracksSheet`, `PcPowerSheet`, `PrivateListeningSheet`, `AudioMixerSheetDialog`, `TvCastSheetDialog` em `GlassVariant.REGULAR`), barra flutuante de teclado `RemoteTextInputBar`, controles flutuantes da aba `Tela` (incluindo pílula/indicador `Cast` em `GlassVariant.CLEAR`), moldura de leitura da câmera `QrScannerModal` (`GlassVariant.CLEAR` sobre o feed da câmera) e modais flutuantes (`PairPinDialog`). |
| **Camada de Conteúdo, Listas, Cards e Mídia** | **NUNCA** | **Proibido** aplicar vidro em: mini card *Now Playing*, palco e linhas roláveis de letras sincronizadas (`LYRICS`), lista de canais/programas e barras de progresso do espelho `LIVETV`, opções de perguntas e cards de recomendação 2:3 do seletor `TONIGHT`, carrossel `Continuar Assistindo` (cards 16:9 e miniaturas), grade `Sua Biblioteca` (pôsteres 2 colunas), resultados de busca, grades de `Álbuns` (capas quadradas) e `Artistas` (avatares circulares), células internas de episódios, ações de contexto, playlists, bloco de `Resumo com IA` e faixas de álbum dentro das folhas flutuantes, cards roláveis de `Módulos`, cards de seção e linhas/toggles/inputs da aba `Ajustes`, banner retrato de transmissão ativa `TvCastActiveBanner`, lista de TVs DLNA/Chromecast, chips de monitor/qualidade/áudio e bloco copiável `/tv` dentro do `TvCastSheetDialog`, blocos da Central de Controle do Android (`Quick Settings Tile`), área tátil e trilha de scroll do `Trackpad`, container do vídeo na aba `Tela` e tela preta OLED `#000000` do `Modo Cinema`. |

### 2.3 Anatomia Óptica do Vidro (`NuvioGlassTheme`)

Centralizar tokens, variantes, efeitos de GPU e fallbacks em um único arquivo `ui/theme/NuvioGlassTheme.kt`.

1. **Sem cor própria fixa:** remover o tint azul estático `#93C5FD` (`Color(0xFF93C5FD)`). A superfície de vidro **puxa a cor do que está atrás** através do backdrop capturado + blur + saturação.
2. **Camada 1 — Desfoque ao Vivo + Saturação:**
   - Captura da região de fundo por `NuvioGlassBackdrop` (`graphicsLayer` / `RenderNode` offscreen na área sob o componente) com **blur real** e aumento de saturação (`ColorMatrix.setSaturation`).
3. **Camada 2 — Distorção Leve nas Bordas (Lente):**
   - Em **API 33+**, aplicar `RuntimeShader` AGSL na faixa periférica (`10%–14%` próximos ao contorno da forma) simulando refração óptica sutil nas bordas.
4. **Camada 3 — Proteção de Legibilidade (`REGULAR` vs `CLEAR`):**
   - **Variante `GlassVariant.REGULAR` (Padrão):**
     - **Fundo escuro:** tint neutro translúcido (`rgba(22, 25, 34, 0.56)`), blur `22.dp`, `saturate(1.55f)`. Texto `#F5F5F7` (`>= 10:1` de contraste).
     - **Fundo claro:** tint claro translúcido (`rgba(248, 250, 252, 0.72)`), blur `22.dp`, `saturate(1.45f)`. Texto grafite `#0D1117` (`>= 8.5:1` de contraste).
   - **Variante `GlassVariant.CLEAR` (Exclusiva sobre foto ou vídeo rico — aba `Tela`):**
     - **Sobre cena escura:** tint translúcido sutil (`rgba(14, 17, 24, 0.34)`), blur `16.dp`, `saturate(1.60f)`, texto branco `#FFFFFF`.
     - **Sobre fundo/vídeo claro (`isBackdropLight == true`):** soma **camada obrigatória de escurecimento `+35%`** (`rgba(6, 8, 12, 0.35)` extra sobre o véu base, totalizando escudo escuro limpo sob os ícones/rótulos) para manter **contraste WCAG AA (`>= 4.5:1`)** inclusive sobre a barra de tarefas clara do Windows 11 ou janelas brancas abertas.
5. **Camada 4 — Brilho Especular Sutil + Borda Fina Translúcida:**
   - Borda fina de `1.dp` (`Outline` com gradiente diagonal: topo-esquerda luminoso `white 0.34` no escuro / `white 0.80` no claro -> centro translúcido `0.10` -> canto oposto `0.22`).
   - Reflexo especular interno sutil de `4%–10%` no topo da cápsula (sem brilho neon).

### 2.4 Tabela de Fallbacks por Versão de API Android

| Nível Android | Blur ao Vivo (`RenderEffect`) | Lente / Distorção (`RuntimeShader`) | Saturação (`ColorMatrix`) | Superfície e Contraste Garantidos |
| :--- | :--- | :--- | :--- | :--- |
| **API 33+ (Android 13+)** | **Ativo** (`22.dp` regular / `16.dp` clear) | **Ativo** (refração suave nas bordas via AGSL) | **Ativo** (`1.45f–1.60f`) | Vidro óptico completo + `+35%` de escurecimento em `clear` sobre fundo claro. |
| **API 31–32 (Android 12/12L)** | **Ativo** (`20.dp` regular / `16.dp` clear) | **Desativado** (`Build.VERSION.SDK_INT < 33`) | **Ativo** (`1.45f`) | Vidro com blur ao vivo, borda especular e scrim adaptativo `+35%` em `clear` sobre claro, sem shader de lente. |
| **API 26–30 (`API < 31`)** | **Desativado** (`Build.VERSION.SDK_INT < 31`) | **Desativado** | **N/A** (sem captura filtrada) | Superfície semitransparente estruturada legível (`REGULAR`: `0.88` alfa grafite escuro / `0.92` alfa claro; `CLEAR` ativo: `0.68` escuro / `0.78` fundo claro; `CLEAR` repouso: `0.46` escuro / `0.58` claro) + borda especular nítida de `1.dp`. |

> **Regra Crítica de Transparência sobre Vídeo (`GlassVariant.CLEAR` em `Tela`):** Overlays em `GlassVariant.CLEAR` posicionados acima do `VideoStreamViewport` (`SurfaceViewRenderer`) **NUNCA** podem desenhar a `underlayLayer` gravada pelo `NuvioAmbientBackdropStage` (que captura apenas o fundo estático opaco do app `#EEF2F7` / `#090A0D` atrás do player e transforma botões flutuantes em blocos cinza opacos). Overlays sobre vídeo devem compor apenas tint translúcido real de baixa opacidade sobre o próprio stream + borda especular + sombra sutil nos ícones/rótulos.

---

## 3. Paleta de Tokens Semânticos (Sem Cores Fixas no Vidro)

### 3.1 Superfícies de Fundo e Conteúdo (**Não-Vidro**)

| Token | Tema Escuro (Padrão) | Tema Claro | Uso |
| :--- | :--- | :--- | :--- |
| `CanvasBackground` | `#090A0D` -> `#050608` | `#EEF2F7` -> `#E2E8F0` | Fundo raiz da tela e trás das camadas flutuantes |
| `ContentCardSurface` | `#13161E` | `#FFFFFF` | Cards de `Apps`, cartões de seção de `Ajustes`, painel abaixo do vídeo em janela |
| `ContentCellSurface` | `#1A1E28` | `#F4F6FA` | Linhas `ToggleRow`, campos de input estruturados, células dentro da gaveta/dock |
| `ContentBorder` | `rgba(255, 255, 255, 0.10)` | `rgba(15, 23, 42, 0.10)` | Contorno estrutural `1.dp` de cards, campos e células sem vidro |
| `TrackpadSurface` | `#12151D` | `#F8FAFC` | Área tátil do `Trackpad` e trilha dedicada de rolagem |

### 3.2 Hierarquia Tipográfica e Status (Contraste AA/AAA Verificado)

| Token | Tema Escuro | Tema Claro | Contraste Mínimo |
| :--- | :--- | :--- | :--- |
| `TextPrimary` | `#F5F5F7` | `#0D1117` | `>= 10:1` (`AAA`) |
| `TextSecondary` | `#B4B8C2` | `#475569` | `>= 5.8:1` (`AA+`) |
| `TextMuted` | `#8B92A0` | `#526074` | `>= 4.6:1` (`AA` — corrigido em relação ao grafite escuro antigo) |
| `ClearOverlayText` | `#FFFFFF` | `#FFFFFF` (com scrim `+35%`) | `>= 5.5:1` sobre mídia clara ou escura |
| `StatusConnected` | `#34D399` | `#047857` | `>= 5.04:1` em `#F3F6FB` / `5.48:1` em `#FFFFFF` (`AA` — corrigido de `#059669` que tinha `3.47:1`) |
| `StatusWarning` | `#FBBF24` | `#B45309` | `>= 5.19:1` em `#EEF2F8` / `5.81:1` em `#FFFFFF` (`AA`) |
| `StatusError` | `#F87171` | `#DC2626` (`#B91C1C` sobre célula `#F3F6FB`) | `>= 4.83:1` em `#FFFFFF` / `6.16:1` com `#B91C1C` (`AA`) |
| `ContextNavAccent` | `#E5E7EB` (prata óptico) | `#0F172A` | Indicador discreto de modo `Navegar` |
| `ContextPlayerAccent` | `#C4B5FD` (lavanda suave) | `#6D28D9` | Indicador discreto de modo `Player` |
| `ContextSearchAccent` | `#FCD34D` (âmbar suave) | `#B45309` | Indicador discreto de modo `Teclado` |
| `PillActiveBgTop / Bottom` | `rgba(255, 255, 255, 0.16)` -> `0.10` *(baixa opacidade real, zero branco/cinza chapado)* | `rgba(15, 23, 42, 0.09)` -> `0.05` *(zero preto chapado)* | Pílula selecionada em abas do dock, chaves segmentadas, chips ativos e `Pausar` |
| `PillActiveBorder` | `rgba(255, 255, 255, 0.24)` | `rgba(15, 23, 42, 0.15)` | Contorno especular fino `1.dp` do separador ativo translúcido |
| `PillActiveFg` | `#FFFFFF` / `#F5F5F7` (`TextPrimary`) | `#0D1117` (`TextPrimary`) | Contraste `>= 10.2:1` (`AAA`) sobre o separador translúcido |
| `TvRed / Green / Yellow / Blue` | `#F87171` / `#4ADE80` / `#FACC15` / `#60A5FA` | `#DC2626` / `#16A34A` / `#CA8A04` / `#2563EB` | Pastilhas cromáticas TV (dentro da gaveta do `Remote`) |

### 3.3 Tipografia (`NuvioTypography`)

- **Família única geométrica limpa (`FontFamily.SansSerif`)**, sem misturar fontes monoespaçadas genéricas nos rótulos dos controles, + **escala bloqueada `NuvioRadius` v3.2 (`xs = 8.dp`, `sm = 12.dp`, `md = 14.dp`, `lg = 18.dp`, `xl = 24.dp`, `pill = 999.dp`)**.
- `DisplayHero`: `28.sp` SemiBold (títulos do Onboarding 2 Passos).
- `ScreenTitle`: `20.sp` SemiBold (cabeçalhos de sheets e seções principais).
- `DisplayKey` / `CardTitle`: `15.sp` SemiBold (`OK`, títulos de cartão e nome do PC).
- `KeyLabelPrimary`: `13.sp` Medium/SemiBold (ações primárias e títulos de linha).
- `KeyLabelCompact`: `12.sp` Medium (rótulos compactos de pílula e barra de mídia).
- `TabularMeta`: `12.sp` Medium com **`fontFeatureSettings = "tnum"`** obrigatório para timers (`36:07 / 2:46:00`), latência (`2 ms`), PIN de 6 dígitos (`482 915`), countdown (`01:48`) e progresso (`%` / `MB`).
- `SectionMicroTitle`: `11.sp` SemiBold, `letterSpacing = 0.04.em`, caixa alta (cabeçalhos de seção e cápsula de estado; substitui o nome legado `HudStatusMono`).
- `BottomNavLabel`: `11.sp` Medium/SemiBold (5 abas inferiores).

---

## 4. Movimento, Performance a 60fps e Acessibilidade

### 4.1 Regras Estritas de Movimento (`NuvioMotion`)

- **Morphing Único:** toda troca de aba (`NuvioRemoteRoot`), mudança de contexto do `DynamicContextDock`, expansão da gaveta, exibição da `RemoteTextInputBar`, strip de qualidade, popover `Mais PC` e modal `PairPinDialog` usa **exclusivamente `scale(0.98f -> 1f)` + `fade`**.
- **Duração:** **`250–400ms`** em todas as transições:
  - Entrada (`morphEnter`): `fadeIn(tween(300ms))` + `scaleIn(spring(dampingRatio = 0.85f, stiffness = 340f), initialScale = 0.98f)` (~300–360ms totais).
  - Saída (`morphExit`): `fadeOut(tween(260ms))` + `scaleOut(spring(dampingRatio = 0.88f, stiffness = 380f), targetScale = 0.98f)` (~260ms).
  - **Remover** `EXIT_DURATION_MS = 220`, `tween(180)`, `tween(240)`, `slideInHorizontally` e `scaleIn(0.88f)`.
- **Micro-interação de toque e pílula deslizante com Bounce (`NuvioMotion 2.1`):**
  - **Deslize de abas e seletores segmentados (`liquidSlideBounceSpring`):** `spring(dampingRatio = 0.58f, stiffness = 390f)` no pouso e `spring(dampingRatio = 0.72f, stiffness = 680f)` no acompanhamento viscoso do dedo (`DampedDockDragState` e `LiquidSegmentedControl`), combinados com `jellyStretch` (`scaleX` até `1.20f`, `scaleY = 1f / sqrt(scaleX)` com conservação de volume) e *rubber-band overscroll* (`±6.dp`) nas extremidades.
  - **Sliders e Switches com Lente Cristalina 3D (`NuvioGlassSlider` e `NuvioGlassSwitch`):** ao tocar/arrastar, o thumb infla com bounce (`dampingRatio = 0.58f, stiffness = 440f`) para uma cápsula de vidro transparente (`blur = 0.dp`, `IOR = 1.12f`) que refrata a trilha de progresso/cor abaixo dele, assentando suavemente na soltura.
  - **Somente GPU (60–120fps):** aplicar transformações exclusivamente sobre `graphicsLayer { scaleX; scaleY; alpha; translationX }`, mantendo `dampingRatio = 1.0f` para opacidade e cor (zero overshoot cromático).
- **Somente GPU (60fps):** **nunca** animar `width`, `height`, `padding` ou `Dp` por frame que provoque relayout; usar `graphicsLayer` para transformações e `opacity`.
- **Redução de Movimento Dinâmica (`LocalReducedMotion`):**
  - Registrar observador (`ContentObserver` em `Settings.Global.ANIMATOR_DURATION_SCALE` + atualização em `ON_RESUME`) para refletir mudanças do sistema em tempo real (sem congelar `remember(context)` no boot).
  - Quando ativa (`reducedMotion == true`): desativar qualquer `scale`, deslocamento espacial, halo pulsante e movimento deslizante (`snap()` / `EnterTransition.None togetherWith ExitTransition.None`).

### 4.2 Ergonomia, Separação Visual vs. Hitbox (`>= 48.dp`), Simetria e Acessibilidade

- **Visual enxuto com hitbox acessível (`48.dp × 48.dp`):** botões e pílulas não precisam parecer blocos pesados de `48–56.dp`. O componente visual fica elegante e compacto (**`28.dp–42.dp`** de altura visual ou **`34–42.dp`** nos círculos/chips), sempre centralizado dentro de uma zona de toque transparente de no mínimo **`48.dp × 48.dp`** (`defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)`) com separação estrita sem sobreposição entre vizinhos.
- **Alinhamento concêntrico e simetria geométrica:** pílulas internas respeitam folga uniforme em relação à cápsula externa (`top = bottom = right = 6.dp` no topo e dock); colunas pareadas (satélites + rockers no `Remote`; botões `Esquerdo` e `Direito` no `Trackpad`; `Sair` + `Orbe` na borda direita de `Tela`) compartilham o mesmo eixo e proporções equivalentes.
- **Semântica e contraste sem jargão:** cada controle expõe `Role` (`Tab`, `Button`, `Switch`), `stateDescription` clara (`Ativado`/`Desativado`, `Cortina ativa`, `Arrastar ativo`), `liveRegion` discreta em feedback de velocidade/status e rótulos enxutos que **nunca sofrem truncamento (`...`)** em larguras de `360.dp`. Overlays translúcidos sobre vídeo usam halo/sombra de texto para leitura instantânea.
- Todos os textos da interface seguem português natural e direto, **sem jargão técnico** (`WS 8787`, `Token`, `120HZ`, `UDP 8766`, `SECURITY §3`, `/api/v1/pair`).

---

## 5. Especificações Detalhadas por Superfície e Fase (`ui/specs/`)

As especificações completas por aba, superfície e fase evolutiva estão organizadas em módulos dedicados dentro de `ui/specs/` (100% do conteúdo técnico preservado, sem supressões):

| Módulo em `ui/specs/` | Seções | Escopo de Modo | Conteúdo Técnico Coberto |
| :--- | :--- | :--- | :--- |
| [specs/01-android-core-tabs.md](specs/01-android-core-tabs.md) | 5.1 – 5.6 | Modo Nuvio, Modo PC & Sistema | `NuvioGlassTopBar`, `NuvioGlassDock` e as 5 abas base: `Remote` (Cockpit, `DynamicContextDock`, folhas do Player, Modo Cinema OLED), `Trackpad`, `Tela` (Janela e Tela Cheia `CLEAR`), `Apps` (`Assistir \| Música \| Módulos`) e `Ajustes` (+ Quick Settings Tile). |
| [specs/02-onboarding-responsividade-desktop-icones.md](specs/02-onboarding-responsividade-desktop-icones.md) | 5.7 – 5.10 | Sistema, Android & Desktop Windows | `OnboardingScreen` Android sem IP fixo (UDP + QR), responsividade `320dp`/Fonte Grande (`computeCockpitMetrics` e `TrackpadQuickActions`), janela nativa Windows `Nuvio DeskRemote Companion` (Tauri v2 / WebView2 + Bandeja) e sistema de ícones. |
| [specs/03-auto-update-e-alinhamento-v053.md](specs/03-auto-update-e-alinhamento-v053.md) | 5.11 – 5.12 | Android & Desktop Windows | Popup modal bilíngue de atualização automática via GitHub Releases (`v0.5.0`) e alinhamento P2 (`v0.5.3`): hitboxes `>= 48.dp`, eliminação de sobreposição e tabela final de tokens WCAG AA (`>= 4.5:1`). |
| [specs/04-v054-fase1-e-fase2.md](specs/04-v054-fase1-e-fase2.md) | 5.13 | Modo PC, Modo Nuvio & Android Home | `v0.5.4` Fase 1 (`PcPowerSheet` com confirmação em 2º toque, expansão de atalhos `Mais ▾`, Modo Canhoto e Seletor de Tema) e Fase 2 (`PrecisionSwipePad`, `AppsPersistentMiniPlayer` 100% opaco e Widgets `4×1`/`4×2`). |
| [specs/05-v060-fase3-ecossistema.md](specs/05-v060-fase3-ecossistema.md) | 5.14 | Modo PC & Sistema | `v0.6.0` Fase 3 — Diferenciais de Ecossistema: Escuta Privada (`PrivateListeningSheet` + notificação `ForegroundService`), Share Sheet `"Enviar para o PC"` (`LAN_ONLY <= 50 MB`) e Multi-PC (`MultiPcSwitcherSheet` + perfis em `Ajustes`). |
| [specs/06-v070-fase4-mixer-zoom-polimento.md](specs/06-v070-fase4-mixer-zoom-polimento.md) | 5.15 | Modo PC, Modo Nuvio & Sistema | `v0.7.0` Fase 4: Mixer de Áudio do Windows + Troca de Saída (`PcAudioMixerSheet`), Pausa Automática em Ligação + Sleep Timer com Fade-Out (`60s`), Zoom com `Seguir cursor` na aba `Tela` e polimento Liquid Glass 60fps. |
| [specs/08-tv-cast-aba-tela.md](specs/08-tv-cast-aba-tela.md) | 5.16 | Modo PC Exclusivo (Aba `Tela`) | **TV Cast na LAN** (DLNA, Chromecast e Navegador da TV `/tv`): botão `Cast` (inativo/transmitindo) em retrato e barra `CLEAR` de tela cheia, `TvCastSheetDialog` (`REGULAR` + alça `36×4.dp`), `TvCastActiveBanner` opaco, estados buscando/vazio/erro e textos PT-BR/EN. |
| [specs/09-temas-de-cor-e-motion-v2.md](specs/09-temas-de-cor-e-motion-v2.md) | 5.17 | Sistema, Modo Nuvio & Modo PC | **Temas de Cor Orgânicos (`AppColorTheme`) & `NuvioMotion 2.0` (60–120fps):** 6 paletas Dark/Light (`Obsidian`, `Ultraviolet`, `Sea Glass`, `Glacier Sky`, `Peach Sunset`, `Champagne Haze`) no palco ambiente com vidro 100% neutro, seletor `2×3` em `Configurações` e coreografia física (Springs Espaciais vs Efeito, Micro-Tilt 3D D-Pad, `SharedTransitionLayout` e `Silk Ambient Drift`). |
| [specs/10-liquid-glass-v3-optica-e-interacao.md](specs/10-liquid-glass-v3-optica-e-interacao.md) | 5.18 – 5.18.9 | Sistema, Modo Nuvio & Modo PC | **Liquid Glass v3.1 (Correção do Círculo em Blocos, Seleção Translúcida `24%`, Física Bounce & Lentes 3D):** extração exata de `uCornerRadius` do `Outline` (eliminando círculos internos em `DynamicContextDock` e `PrecisionSwipePad`), fim do branco sólido em abas/opções (`pillActiveBg` translúcido `24%` Escuro / `13%` Claro), bounce elástico (`damping 0.58f`) nos deslizes do dock e seletores, e cápsula lente 3D em `NuvioGlassSlider` e `NuvioGlassSwitch`. |
| [specs/11-apps-youtube-e-subabas.md](specs/11-apps-youtube-e-subabas.md) | 5.19 | Modo Nuvio & Sistema | **Sub-aba `YouTube` em `Apps` + Ocultar Sub-abas em `Ajustes`:** busca `YT_SEARCH`, chips `Início \| Inscrições \| Histórico`, cards `16:9` 100% opacos com duração e `watchedPercent`, 6 estados obrigatórios e card `SUB-ABAS DA ABA APPS` em `Ajustes`. |
| [specs/12-apps-livetv-e-player-sem-volume.md](specs/12-apps-livetv-e-player-sem-volume.md) | 5.2 & 5.20 | Modo Nuvio & Sistema | **Remoção de `PlayerVolumeRow` no Player expandido + Sub-aba `Live TV` em `Apps`:** `PlayerNowPlayingDock` expandido sem barra de volume redundante; 5ª sub-aba `Live TV` (`NuvioLiveTvScreen` 100% opaca com `stages`, cards `AO VIVO` + progresso, botões de ação e 4 estados), scroll horizontal para 5 sub-abas em `360.dp` e toggle `Live TV` em `Ajustes`. |
| [specs/13-liquid-glass-v32-roadmap-v1.md](specs/13-liquid-glass-v32-roadmap-v1.md) | 5.21 | Sistema, Modo Nuvio, Modo PC & Desktop | **Liquid Glass v3.2 & Roadmap v1.0.0 (`v0.17.0` → `v1.0.0`):** tokens bloqueados `NuvioRadius` (`8/12/14/18/24/999.dp`), `TabularMeta` (`tnum`), CTAs translúcidos (`~24%`/`~13%`, zero roxo/azul chapado), D-Pad Claro Frosted e Swatches 3D; **Fase 1 (`v0.17.0`)**: `Ajustes` em 3 camadas (100% das configs preservadas + `Conexão avançada` recolhida), `Onboarding` 2 passos sem dock + scanner universal `nuviodesk://pair` e `Desktop Companion` 2 colunas (`Revogar` + gaveta `Avançado`); **Fase 2 (`v0.18.0`)**: `Tela` Paisagem 6 botões + Popover `4×2` + scroll livre e `Trackpad` Tier Ouro; **Fase 3 (`v1.0.0`)**: `Cinema OLED` sem dock/2º slider, `Biblioteca` 3/4 col. e `Curiosidades` Watch-along PT-BR sem spoilers. |

### 5.16 TV Cast na Aba `Tela` — Anatomia, Estados, Banner Ativo e Tokens (Resumo Direto)

> Especificação detalhada, mapeamento por arquivo Compose (`ScreenShareScreen.kt`, `ScreenSharePortrait.kt`, `ScreenShareToolbar.kt`, `TvCastSheet.kt`), contrato WebSocket (`cast_discover`, `cast_devices`, `cast_start`, `cast_stop`, `cast_status`) e tabela completa de tradução PT-BR/EN em **[specs/08-tv-cast-aba-tela.md](specs/08-tv-cast-aba-tela.md)**.

1. **Escopo Estrito (Modo PC — Aba `Tela`):**
   - Pertence exclusivamente à aba **`Tela` (Modo PC)**; proibido expor botões, banners ou atalhos de TV Cast no Modo Nuvio (`Remote`/`Apps`) ou em `Trackpad`.
2. **Ponto de Entrada — Botão `Cast` (`>= 48.dp × 48.dp`):**
   - **Retrato (`PortraitStatusControlCard` — 100% opaco `ContentCellSurface`):** posicionado ao lado de `Abrir Tela Cheia`. Estados: **inativo (`idle`)** com ícone `Icons.Rounded.Cast` e rótulo `Transmitir TV` / `TV Cast`; **iniciando (`starting`)** com borda `1.5.dp StatusWarning` e `Conectando TV…` / `Starting Cast…`; **transmitindo (`running`)** com borda `1.5.dp StatusConnected` (`#34D399` escuro / `#047857` claro), ponto verde, ícone `Icons.Rounded.CastConnected` e rótulo `TV Ativa` / `Casting`; **erro (`error`)** com borda `StatusError` e `Erro no Cast` / `Cast Error`.
   - **Tela Cheia / Paisagem (`FullscreenBottomToolBar` — `GlassVariant.CLEAR` com `+35%` scrim sobre fundo claro):** pílula `Cast` (`idle`, `32.dp` visual em hitbox `48.dp`) e `● TV Ativa` / `Casting` (`running`, `selected = true`), além de tile `TV Cast` na grade `Mais PC`.
3. **Bottom Sheet `Transmitir para TV` (`TvCastSheetDialog` — `GlassVariant.REGULAR`, `elevated = true`, `RoundedCornerShape(24.dp)`):**
   - Alça superior `36.dp × 4.dp` (*swipe-to-dismiss* `1:1` na GPU), cabeçalho `MODO PC • TRANSMITIR TELA NA REDE LOCAL` / `Transmitir para TV` com botões `Atualizar` (`cast_discover`) e `Fechar` (`48.dp × 48.dp`).
   - **Card Opaco de Opções (`ContentCardSurface`, zero vidro):** seletor de monitor (`Monitor PC 1 | Monitor TV 2` quando há múltiplos monitores, `>= 48.dp`), chips de qualidade reais (`720p • 30` padrão | `1080p • 30` | `1080p • 60`, `>= 48.dp`) e switch `Áudio do PC na TV` (`audioEnabled`, ligado por padrão, `>= 48.dp`).
   - **Lista 100% Opaca de Dispositivos (`ContentCellSurface`, zero vidro) e 4 Estados:**
     - **`Buscando` (`loading`):** aviso `Procurando TVs DLNA e Chromecast no Wi-Fi…` (estático em redução de movimento) mantendo o alvo `Navegador da TV (/tv)` já clicável;
     - **`Lista 1+ TVs`:** células opacas (`minHeight = 54.dp`) com nome, protocolo/IP (`DLNA` | `CAST`) e o alvo fixo **`Navegador da TV` (`protocol == "web"`)** exibindo a URL LAN copiável **`http://192.0.2.10:8787/tv`** + botões **`Copiar URL`** (`>= 48.dp`) e **`Iniciar /tv`** (`>= 48.dp`);
     - **`Vazio` (`empty`):** card opaco `Nenhuma TV DLNA ou Chromecast encontrada` + botão `Buscar novamente` (`>= 48.dp`), preservando o card `Navegador da TV (/tv)` sempre funcional;
     - **`Erro` (`status == "error"`):** card opaco com borda `1.5.dp StatusError`, título `Não foi possível transmitir para a TV`, `detail` legível do servidor e ações `Tentar novamente` + `Usar Navegador /tv` (`>= 48.dp`).
4. **Banner Compacto de Transmissão Ativa (`TvCastActiveBanner`):**
   - **Retrato (`ScreenSharePortrait.kt`):** card **100% opaco (`ContentCardSurface`)** entre o vídeo 16:9 e o card de status, com contorno semântico (`StatusConnected` / `StatusWarning` / `StatusError`), nome da TV + botão `Trocar TV` (`>= 48.dp`), faixa copiável `http://192.0.2.10:8787/tv` quando `protocol == "web"`, seletor direto de qualidade (`720p • 30 | 1080p • 30 | 1080p • 60`, `>= 48.dp`), toggle `Som TV: Ativo/Mudo` (`>= 48.dp`) e botão `Parar transmissão` (`#F87171` escuro / `#B91C1C` claro, contraste `>= 5.6:1`, `>= 48.dp`).
   - **Tela Cheia (`ScreenShareScreen.kt`):** pílula compacta no topo central em `GlassVariant.CLEAR` (`● TV Sala • 1080p • 30`) + botão `Parar` (`>= 48.dp`).

### 5.17 Sistema de Temas de Cor Orgânicos (`AppColorTheme`) & Coreografia `NuvioMotion 2.0` (Resumo Direto)

> Tabelas completas de tokens hexadecimais Dark/Light (12 esquemas `NuvioColorScheme`), migração dos 9 `Color(0x...)` restantes fora de `ui/theme/`, anatomia do seletor `2×3` em `SettingsScreen.kt` e tabela física de springs/morphing em **[specs/09-temas-de-cor-e-motion-v2.md](specs/09-temas-de-cor-e-motion-v2.md)**.

1. **Dois Eixos Independentes (`AppThemeMode` × `AppColorTheme`) + Vidro 100% Neutro:**
   - Mantém `AppThemeMode` (`Sistema | Escuro | Claro`) e adiciona `AppColorTheme` (`app_color_theme` em `AppPrefs.kt`) com **6 paletas curadas** a partir de `ui/references/yash-palettes-grid.jpg`:
     1. **`OBSIDIAN` (Padrão):** grafite neutro de cinema (`#090A0D` dark / `#EEF2F7` light);
     2. **`ULTRAVIOLET`:** violeta profundo, ametista e safira (`#0A0814` dark / `#EFEAFD` light; glows `#8333EA`, `#A78BFA`, `#5364EF`);
     3. **`SEA_GLASS`:** menta mineral e água-marinha (`#071012` dark / `#E9F6F3` light; glows `#58B9C4`, `#87CDD5`, `#6EC2CC`);
     4. **`GLACIER_SKY`:** azul ártico e cobalto (`#070C14` dark / `#E7F3FC` light; glows `#5EC6FF`, `#527BEF`, `#8FE3FF`);
     5. **`PEACH_SUNSET`:** coral pêssego e rosa poente (`#11080B` dark / `#FDEEE9` light; glows `#FF9F7A`, `#F4588D`, `#F789AD`);
     6. **`CHAMPAGNE_HAZE`:** marfim perolado e malva acetinado (`#0E0C11` dark / `#F6F2F4` light; glows `#F8E9D4`, `#B5A4D8`, `#C6B0E3`).
   - **Regra óptica:** `glassRegular*`, `glassRim` e `glassSpecular*` permanecem **100% neutros acromáticos**; o vidro puxa a cor refratando o `NuvioAmbientBackdropStage` (`blur` + `saturate` + lente AGSL). Cards e células continuam **100% opacos** com contraste WCAG AAA (`>= 11.5:1` em `textPrimary`) e AA (`>= 4.6:1` em `textMuted` e acentos).
2. **Seletor em `Configurações` (`SettingsScreen.kt`):**
   - Card opaco **`APARÊNCIA E TEMA DE COR`** com seletor deslizante elástico `[ Sistema | Escuro | Claro ]` (`48.dp`) + **grade `2 × 3` de cartões opacos `ThemePaletteSwatchCard`** (`minHeight = 56.dp`, hitbox `>= 48.dp × 48.dp`), cada um com orbe orgânico diagonal `26.dp` (`swatchOrbStart -> swatchOrbEnd`), rótulo bilíngue sem truncamento e transição ao vivo via `themeCrossfade` (`~360ms`) + `Haptics.tab`.
3. **Coreografia `NuvioMotion 2.0` (60–120fps GPU-Only, `0` Relayout, Desativada em `?rm=1`):**
   - **Springs Espaciais (interrompíveis):** `spatialStandard = spring(0.82f, 360f)` (sheets, abas, `sharedBounds`), `spatialPress = spring(0.78f, 520f)` (toque imediato sem quique excessivo) e `liquidLead/TrailSpring` (`0.78f/460f` + `0.84f/280f`, *stretch & squish* na pílula do dock/topo).
   - **Springs de Efeito (sem overshoot, `damping = 1.0f`):** `effectFast = spring(1.0f, 500f)` (opacidade/brilho especular) e `themeCrossfade = spring(1.0f, 220f)` (`animateColorAsState` ao trocar tema).
   - **Micro-Tilt 3D no D-Pad & Rockers:** `graphicsLayer { rotationX/Y = ±3.5°; scale = 0.988f; cameraDistance = 14f * density }` + arco especular direcional na borda pressionada (`OK` comprime concêntrico a `0.93f`).
   - **Morphing `SharedTransitionLayout` & `Silk Ambient Drift`:** continuidade espacial `AppsPersistentMiniPlayer` ↔ `PlayerNowPlayingDock` e pílulas ↔ `Sheets`; deriva orgânica lenta (`18s`, `±6%`) dos glows no palco, **pausada obrigatoriamente** em `?rm=1`, `Modo Cinema OLED`, `ScreenShare` ativo e segundo plano.

### 5.18 Liquid Glass v3 — Captura Real de Página, Motor Óptico AGSL, Lupa `LiquidDockLens` & Fusão Tátil (Resumo Direto)

> Especificação óptica completa, parâmetros AGSL (`SOURCE_SINGLE_ONE` e `SOURCE_BLEND_GROUP`), estados da lupa interativa do dock, física `NuvioGlassPress` (`+14..17.dp`, `volumeScale`, `FingerGlow`, `TouchRimGlint`), `NuvioGlassBlendGroup`, `BackdropTransitionFreeze` e mapeamento de arquivos em **[specs/10-liquid-glass-v3-optica-e-interacao.md](specs/10-liquid-glass-v3-optica-e-interacao.md)**.

1. **Captura Real da Árvore (`NuvioLivePageBackdrop` em `Box` Sobreposto — Zero Material 3):**
   - `NuvioRemoteRoot.kt` substitui a `Column` rígida por um `Box` onde `NuvioAmbientBackdropStage` + `NuvioRouteHost` são gravados ao vivo em `pageBackdrop` (`Shader.TileMode.MIRROR`), permitindo que pôsteres de `Apps`, capas de álbuns e cartões deslizem fisicamente por trás da `NuvioGlassTopBar` e do `NuvioGlassDock` (com `contentPadding` seguro nas extremidades). Em `Tela` (`SurfaceViewRenderer`), mantém a proibição de `pageBackdrop` sobre o vídeo WebRTC (`GlassVariant.CLEAR` com `+35%` scrim em cena clara).
2. **Motor Óptico AGSL 3D sem Círculo Interno (`uCornerRadius` Real do `Outline`) + Frost Duplo (`cloud` + `ghost`):**
   - Combina desfoque `cloud` + `ghost` (`0.30x` sigma) em `API 31+` com shader AGSL 3D em `API 33+`: extrai obrigatoriamente `cornerRadiusPx` do `Outline` real da superfície (`Outline.Rounded -> topLeftCornerRadius.x * resScale`, proibindo o fallback `min(w, h) * 0.5f` que gerava círculos inscritos dentro de blocos retangulares como `DynamicContextDock` e `PrecisionSwipePad`), restringe Fresnel/`rimMask` ao perímetro externo (`d in [-1.8px, 0px]`) e remove a moldura interna redundante do `PrecisionSwipePad`.
3. **Seleção Translúcida de Baixa Opacidade (`~24%`, Zero Branco Chapado) & Bounce Elástico nos Deslizes (`damping 0.58f`):**
   - Substitui o preenchimento branco sólido (`#FFFFFF`) em abas, chaves segmentadas (`[ Navegar | Player | Teclado ]`, `[ Assistir | Música | Módulos ]`, `[ D-Pad | Gestos ]`), chips ativos e `Pausar` por película translúcida de baixa opacidade (`24% -> 15%` branco no Escuro com texto `#F5F5F7`; `13% -> 8%` grafite no Claro com texto `#0D1117`, contraste AAA `>= 8.6:1`).
   - Tocar ou deslizar no `NuvioGlassDock` ou em qualquer `LiquidSegmentedControl` persegue o dedo com mola viscosa (`0.72f / 680f`), deforma com conservação de volume (`jellyStretch` + *overscroll* `±6.dp` nas bordas) e pousa com **bounce elástico visível (`dampingRatio = 0.58f, stiffness = 390f`)**.
   - `NuvioGlassSlider` (seek/volume) e `NuvioGlassSwitch` inflam no toque/arraste (`0.58f / 440f`) em uma **cápsula de lente cristalina 3D (`blur = 0.dp`, `IOR = 1.12f`)** que refrata a trilha de progresso/cor abaixo do dedo antes de assentar suavemente.
4. **Orçamento de GPU 60–120fps, Fallbacks (`API < 31 / 31–32 / 33+`) & `?rm=1`:**
   - `glassResolutionScale` (`0.40f` em botões, rampa até `0.32f` em folhas), `BackdropTransitionFreeze` (`330ms` em trocas de rota e `280ms` em scroll), `GlassShaderWarmUp`, desarme automático em `isLowRamDevice` e congelamento total de expansões/deformações quando `LocalReducedMotion == true` (`?rm=1`).

### 5.19 Sub-aba `YouTube` em `Apps` + Ocultar Sub-abas em `Ajustes` (Resumo Direto)

> Especificação completa de responsividade em `360.dp`, anatomia dos cards `16:9` 100% opacos, matriz dos 6 estados obrigatórios (`carregando`, `populado`, `busca`, `vazio`, `não logado / erro`, `timeout 8s`) e seletor de visibilidade em `Ajustes` em **[specs/11-apps-youtube-e-subabas.md](specs/11-apps-youtube-e-subabas.md)**.

1. **4ª Sub-aba `YouTube` em `Apps` (`AppsSubTabSegmentedControl`):**
   - O `LiquidSegmentedControl` superior passa a comportar **`[ Assistir | Música | YouTube | Módulos ]`** em `360.dp` sem truncar rótulos (`11.sp` com 4 itens, `12.sp` com 2–3 itens, hitbox `>= 48.dp`) e mantém o bounce elástico (`0.58f / 390f`) e seleção translúcida v3.1.
   - Conteúdo 100% opaco (zero vidro): campo de busca `YT_SEARCH`, chips `Início | Inscrições | Histórico` (`>= 48.dp`) e lista de cards `16:9` com thumbnail, badge de duração (`#0D1117` `88%`), barra `watchedPercent` (`3.dp`), título, canal/detalhes e abertura na TV em 1 toque.
2. **Ocultar Sub-abas em `Ajustes` (`SettingsScreen.kt`):**
   - Card opaco **`SUB-ABAS DA ABA APPS`** com switches `NuvioGlassSwitch` para `Assistir`, `Música`, `YouTube` e `Live TV`, mantendo **`Módulos`** sempre visível como trava de UX (`>= 1` sub-aba ativa).

### 5.20 Sub-aba `Live TV` em `Apps` & `PlayerNowPlayingDock` Expandido sem Volume (Resumo Direto)

> Especificação completa em **[specs/12-apps-livetv-e-player-sem-volume.md](specs/12-apps-livetv-e-player-sem-volume.md)**.

1. **§5.2 — `Remote > PlayerNowPlayingDock` expandido sem `PlayerVolumeRow`:**
   - Remove a barra de volume redundante abaixo de `PlayerTransportRow` no bloco `if (expanded)` (os rockers/botões de volume permanecem no topo do `Remote`), passando direto para `FilmBottomActionsRow` / `MusicBottomActionsRow`.
2. **`Apps > Live TV` (5ª Sub-aba + Barra Horizontal para 5 Itens em `360.dp`):**
   - Barra superior de `Apps` com 5 itens (`Assistir`, `Música`, `YouTube`, `Live TV`, `Módulos`) usa `horizontalScroll` suave dentro da cápsula Liquid Glass (`12.sp`, padding `12.dp`, hitbox `>= 48.dp`) para zero truncamento em `360.dp`.
   - Conteúdo 100% opaco (`NuvioLiveTvScreen`): chips horizontais de `stages` (`Sports`, `Canais`, `Favoritos`, `Guia`), cabeçalho `heading`/`sub`, cards opacos com `picture` opcional, badge `AO VIVO` (`#DC2626` / `#FFFFFF`), barra `progress` (`3.dp`) e linha de `buttons` (`accent`).
   - 4 estados reais: ativo/populado, fechado na TV (`liveTv == null` com CTA `Abrir Live TV na TV` enviando tecla `V`), estágio sem itens (`empty`) e bridge desconectado.

### 5.21 Liquid Glass v3.2 & Roadmap Rumos à v1.0.0 (`v0.17.0` → `v1.0.0`) (Resumo Direto)

> Auditoria completa de drift sobre as 9 pranchas, tokens `NuvioRadius`, `TabularMeta`, anatomia das 3 camadas de `Ajustes`, `Onboarding` 2 passos, `Desktop Companion` 2 colunas, `Screen Share` Paisagem 6 botões + Popover `4×2` e `Curiosidades` Watch-along PT-BR em **[specs/13-liquid-glass-v32-roadmap-v1.md](specs/13-liquid-glass-v32-roadmap-v1.md)**.

1. **Fundação Liquid Glass v3.2 (Tokens Bloqueados & Zero CTA Chapado):**
   - Escala bloqueada **`NuvioRadius` (`8 / 12 / 14 / 18 / 24 / 999.dp`)** e **`TabularMeta` (`tnum`)** em todos os timers, latência (`ms`), PIN e countdowns.
   - **Proibido botão roxo/azul/branco chapado:** CTAs primários e pílulas ativas usam película translúcida (`~24%` escuro / `~13%` claro) + borda especular `1.dp` com brilho sutil do tema (`Obsidian` neutro).
   - **D-Pad Claro Frosted** com sombra de profundidade e centro `OK` em relevo tátil + **Swatches 3D chanfrados (`32×32.dp`, `12.dp` radius)** nos 6 temas orgânicos.
2. **Fase 1 (`v0.17.0`) — `Ajustes` em 3 Camadas, `Onboarding` 2 Passos & `Companion` 2 Colunas:**
   - **Nova Aba `Ajustes` (100% opaca nos cards):** Camada 1 unifica `MEU COMPUTADOR` (hostname real, modo de rede real Wi-Fi vs. 4G/5G com retorno automático à LAN, `Reconectar`, `Acordar PC`, `+ Trocar/Conectar PC` e botão `Usar` sem `fillMaxWidth()`) + `CONEXÕES` (`Nuvio Player` e `Fora de casa 4G/5G`); Camada 2 preserva **100% das configurações** nos 4 grupos (`Aparência & 6 Temas` + Canhoto/Vibração, `Chamadas & Tela de Bloqueio`, `Sub-abas da aba Apps` e `Sistema, Idioma & Atualizações`); Camada 3 isola IP manual, link remoto, PIN, `Computadores salvos` e `Remover pareamento` (limpando perfis fantasmas) na gaveta recolhida **`Conexão avançada`**.
   - **Onboarding Guiado em 2 Passos (Sem Dock Inferior):** Passo 1 conecta ao Windows Companion (descoberta Wi-Fi 1 toque + CTA translúcido `Escanear QR do PC` com Scanner Universal + Deep Link `nuviodesk://pair`); Passo 2 (`Opcional`, com `Fazer depois`) vincula o `Nuvio Player`.
   - **Desktop Companion Tauri v2 (`780×540px`):** layout horizontal de 2 colunas (`PAREAMENTO RÁPIDO QR + PIN` à esquerda; `DISPOSITIVOS PAREADOS` mantendo **`Revogar`** por celular + `Iniciar com o sistema` e `Acesso Remoto` à direita) + gaveta **`Avançado`** recolhida no rodapé (`192.0.2.10`, portas `8787`/`47321`, caminho `Nuvio.exe`).
3. **Fase 2 (`v0.18.0`) & Fase 3 (`v0.19.0` → `v1.0.0`):**
   - **Fase 2 (`Tela` & `Trackpad`):** barra paisagem fixa `CLEAR` de 6 itens (`▾`, `1080p • Monitor real`, `[Toque|Cursor]`, `Áudio`, `Teclado`, `Mais`) + Popover `4×2` (`Clique Dir.`, `Arrastar`, `Colar`, `Copiar` / `Alt+Tab`, `F11`, `Silenciar PC`, `Cast TV`) + faixa de scroll direita 100% livre; retrato limpo com 4 ações; `Trackpad` mantendo `Teclado` rápido + slots **Tier Ouro** (`Saída de Áudio`, `Win+P`, `Janelas`).
   - **Fase 3 (`Remote`, `Apps` & `Curiosidades`):** `Remote` mantendo satélites `Voltar`/`Início`/`Cinema`; `Cinema OLED` (`#000000`) sem dock inferior e com apenas 1 barra de progresso; `Apps > Biblioteca` em 3 colunas (`<= 390.dp`) / 4 colunas (`>= 420.dp`); **`Curiosidades` (Watch-along PT-BR)** na base do Player ativo (`1x • Timer` no header do card, zero `TopAppBar ←` ou `Cast`), abrindo `PlayerTriviaSheet` (`● Sem spoilers`, `PT-BR`, `Elenco em cena` e `Até agora` cronológico).

### 5.22 Aba `Remote` v1.1.0 — Painel de Mídia Vivo (Living Media Companion) & Polimento Geral

Substitui o cockpit antigo de controle remoto (D-pad circular, rocker vertical de volume, rocker fixo de canais `CH`, `TvColorBar` e `Escape`) por um fluxo de **2 estados principais + 1 overlay**, preservando 100% Liquid Glass v3.2 (zero Material 3) e separação estrita Modo Nuvio vs. Modo PC:

1. **Estado 1 — Navegação (Abertura Padrão):**
   - **Barra superior minimalista:** status de conexão (`● Casa (Wi-Fi)`) à esquerda; botões circulares `Teclado` e `Tela Cheia` (`Icons.Rounded.Fullscreen`, hitbox `48×48dp`) à direita.
   - **Faixa horizontal de módulos Nuvio HTPC:** 8 pílulas (`Biblioteca`, `YouTube`, `Live TV`, `Buscar`, `Descobrir`, `Música`, `Jogos`, `Agenda`) com fade alfa de `24dp` na borda direita sinalizando rolagem horizontal; chips com aba correspondente no app (`Biblioteca`, `YouTube`, `Live TV`, `Música`) navegam direto para a respectiva sub-aba em `Apps`.
   - **Pad amplo Liquid Glass (`NuvioRadius.xl`):** ocupa o espaço central com **botão circular compacto único de troca (`Gestos ↔ Setas`, `36dp` visual / `48dp` hitbox)** no canto superior direito interno, mantendo a seta superior `^` centralizada sem colisão. Em `Gestos`: chevrons sutis nas bordas, deslize = setas, toque = `OK`, toque longo no centro = `Detalhes (I)` e legenda-dica ocultada após o primeiro gesto. Em `Setas`: morphing interno para cruz tátil minimalista (4 quadrantes direcionais com repetição ao segurar + botão circular `OK` `64–72dp` elevado no centro).
   - **Retorno 50/50:** pílulas `← Voltar` e `⌂ Início` (`Home` em EN; toque longo abre aba `Apps`).
   - **Rodapé contextual de 1 linha:** exibe Mini-Player (`capa + Título + ⏸ + ⌃`) quando há mídia minimizada, ou faixa **`CH − | Guia | CH +`** (`48dp`) quando em Live TV; oculto quando não há mídia ativa.
2. **Estado 2 — Now Playing Vivo (Reprodução Ativa):**
   - Sobe automaticamente ao iniciar nova reprodução; botão circular `⌄` no topo esquerdo ou gesto de deslizar para baixo minimiza para o Estado 1 (sem reabrir sozinho enquanto o mesmo título continuar tocando).
   - **Ambient Glow:** gradiente radial suave extraído da capa do pôster; no Tema Claro, restrito ao terço superior atrás da capa (`12–16%` de opacidade) com luminância da barra de progresso clampada (`L <= 0.42` no Claro, `L >= 0.58` no Escuro) garantindo contraste `>= 4.5:1`.
   - **Filmes e Séries:** pôster `2:3` (toque envia `I` / Detalhes), título + pílula `1x • Timer`, subtítulo + término estimado, scrubber sem caixa, transporte aberto (`Replay10` / `Play-Pause` circular elevado / `Forward10`, sem textos duplicados `-10s`/`+10s`), pílulas contextuais (`Cinema`, `Pular intro`, `Próx. ep.`) e barra inferior sem bordas (`Legendas`, `Áudio`, `Fontes`, `Curiosidades`). Sheets do player ocultam temporariamente o dock inferior e respeitam `navigationBarsPadding()`; `Fontes` abre apenas sob ação explícita do usuário.
   - **Curiosidades dinâmicas em mini-cards (`PlayerTriviaSheet.kt`):** textos longos são segmentados por frase em mini-cards escaneáveis, exibindo uma janela dinâmica de **no máximo 3 mini-cards ativos por vez** que se atualiza conforme o progresso da reprodução avança (badges `● Sem spoilers` e `PT-BR`/`EN` em linha dedicada abaixo do título).
   - **Modo Música (`isMusic == true`):** capa quadrada `1:1`, chip `Timer`, transporte `Anterior / Play-Pause / Próxima`, pílulas `Letra · Curtir · Cinema` e barra inferior de 4 ações (`Aleatório · Repetir · Rádio · Fila`).
   - **Modo Live TV:** substitui scrubber por badge `AO VIVO`, transporte por `CH − / Play-Pause / CH +` e pílula contextual por `Guia`.
3. **Overlay — Teclado e Busca por Voz:**
   - Sobe automaticamente em `SEARCH` ou por 1 toque no ícone de `Teclado` / chip `Buscar` (sem disparar `nav=search` ao abrir no Player).
   - Ancorado rente ao teclado via `android:windowSoftInputMode="adjustResize"` + `WindowInsets.ime.union(WindowInsets.navigationBars)` sobre scrim leve (`rgba(0,0,0,0.36)`), ocultando temporariamente o dock inferior (toque fora fecha o overlay).
   - Chips de buscas recentes + campo pill (`🔍 texto + ×`) + botão circular destacado de Microfone (Voz) + botão circular `→` de envio.
4. **Volume pelos botões físicos + HUD temporário arrastável com Mudo:**
   - Na aba `Remote`, os botões físicos `Vol+`/`Vol-` do Android acionam `bridge.setVolume(...)` (fallback para Windows somente se a ponte estiver desconectada) e exibem um **HUD flutuante Liquid Glass (`2,2s`)** abaixo da top bar com trilha horizontal tocável/arrastável (`0–100%`, `TabularMeta`) e botão `Mudo` (`48×48dp`).
5. **Polimento transversal (`Apps`, `Tela` e `Trackpad`):**
   - `Apps`: mini-card de reprodução ancorado logo acima do dock de abas (`+6dp`, sem padding duplicado de `navigationBars`).
   - `Tela`: botão `Tela Cheia` em estilo neutro em repouso (sem falso estado ativo), abrindo Tela Cheia direto em paisagem (`SENSOR_LANDSCAPE`) com botão dedicado de alternância **Vertical ↔ Paisagem** ao lado do botão `Sair` (restaurando a orientação ao sair).
   - `Trackpad`: barra lateral de rolagem sem o rótulo textual `ROLAR`/`SCROLL`.

### 5.23 Resiliência do Acesso Remoto / Túnel (v1.2.2 — Android + Desktop Companion)

Resolve a frustração fora de casa quando o túnel temporário cai ou muda de endereço após reiniciar o PC, mantendo a experiência padrão **1-clique** para o público geral e oferecendo **Endereço Fixo (Túnel Nomeado Cloudflare)** recolhido no drawer `Avançado` do Companion. Preserva 100% Liquid Glass v3.2 (zero Material 3; **zero vidro em inputs, cards e células**).

#### 5.23.1 Princípios de Hierarquia e Separação
1. **Público geral primeiro:** no card principal `DISPOSITIVOS & CONTROLES` do Desktop Companion, o toggle `Acesso Remoto (fora de casa)` mantém o Quick Tunnel em 1 clique sem jargão técnico. A configuração de Túnel Nomeado fica recolhida no drawer `Avançado`.
2. **Verdade do estado (nunca exibir `Ativo` com link morto):** introdução do estado explícito `reconnecting` no Companion e no Android (cor `statusWarning`), desabilitando `Copiar URL` enquanto reconecta.
3. **Recuperação sem atrito no Android:** o campo de colar/editar URL remota fica **sempre acessível** no bloco `ACESSO FORA DE CASA (TÚNEL)` (mesmo vazio, em `off`, `reconnecting` ou após falha), evitando que o usuário tente colar URL remota no campo de IP Wi-Fi.
4. **Superfícies 100% opacas:** todos os campos de texto, seletores segmentados, banners de aviso e cartões de conteúdo usam `contentCellSurface` / `--cell-bg` (100% opacos), nunca `Modifier.nuvioGlass` ou `backdrop-filter`.

#### 5.23.2 Matriz de Estados (Android + Desktop Companion)

| Estado lógico | Badge Android (`Fora de casa 4G/5G`) | Bloco Android (`ACESSO FORA DE CASA (TÚNEL)`) | Desktop Companion (`tunnelActiveBox`) | Cor semântica |
| :--- | :--- | :--- | :--- | :--- |
| `off` (sem URL) | `Desligado` / `Off` | `Aguardando endereço remoto do computador` + campo manual sempre visível | Oculto (`Desligado por padrão • Restrito ao Wi-Fi local`) | `textMuted` |
| `downloading` | `Iniciando` / `Starting` | `Baixando módulo de acesso remoto no PC…` | `Baixando cloudflared…` (`Copiar URL` desabilitado) | `statusWarning` |
| `starting` | `Iniciando` / `Starting` | `Iniciando túnel remoto no computador…` | `Gerando URL do túnel Cloudflare…` (`Copiar URL` desabilitado) | `statusWarning` |
| `reconnecting` *(novo)* | `Reconectando` / `Reconnecting` | `Reconectando túnel remoto…` + dica de aguardar ou colar novo link | Chip `Reconectando` + `Conexão perdida. Reconectando automaticamente…` + botão `Tentar agora` (sem `Copiar URL`) | `statusWarning` |
| `active` (conectado 4G/5G) | `Ativo` / `Active` | `Conectado fora de casa` + campo com URL + `Conectar remoto` / `Copiar link` | URL exibida + chip `Fixo` (se Named Tunnel) + `Copiar URL` ativo | `statusOnlineOnCell` |
| `active` (pronto no Wi-Fi) | `Automático` / `Automatic` | `Pronto para usar no 4G/5G` + campo com URL + `Conectar remoto` / `Copiar link` | URL exibida + `Copiar URL` ativo | `statusOnlineOnCell` |
| `failed` (falha Android) / `error` (PC) | `Erro` / `Error` | `Falha ao conectar fora de casa` + copy honesta avisando que o link temporário pode ter mudado + campo manual pronto para colar novo link | Mensagem de erro + botão `Tentar novamente` | `statusErrorOnCell` |

#### 5.23.3 Android — Bloco `ACESSO FORA DE CASA (TÚNEL)` (`SettingsScreen.kt`)
- **Indicador de status:** ponto `8dp` + `headline` (`KeyLabelCompact`, 1 linha) + `detail` (`KeyShortcutBadge`, máx. 3 linhas).
- **Campo de URL remota (sempre visível):**
  - Input 100% opaco (`contentCellSurface`, borda `1dp` `contentBorder` ou `statusErrorOnCell` em erro de validação, `NuvioRadius.md`, altura visual `44dp` dentro de container `minHeight = 48.dp`).
  - Botão ícone `Colar` (`Icons.Rounded.ContentPaste`, hitbox `48×48dp`, visual `40×40dp` em `contentCellSurface`) à direita do campo para colar da área de transferência em 1 toque.
  - **Validação inline (abaixo do campo, `statusErrorOnCell`):** rejeita URLs sem `https://`, espaços/host malformado ou IPs locais (`192.168.x.x`, `10.x.x.x`, `192.0.2.x`, `http://`), orientando explicitamente o usuário a usar o campo Wi-Fi para IPs locais.
- **Ações (`Row`, `8dp` de espaçamento, `minHeight = 48.dp`):**
  - **Botão primário (`highlighted = true`, `weight(1.35f)`):** `"Salvar e conectar"` / `"Save & connect"` quando o campo foi editado ou não há URL salva; `"Conectar remoto"` / `"Connect remote"` quando igual à URL salva (ou `"Conectando…"` / `"Connecting…"` durante tentativa).
  - **Botão secundário (`highlighted = false`, `weight(1f)`):** `"Copiar link"` / `"Copy link"` (feedback `"Copiado"` / `"Copied"` por 2s) quando há URL salva; `"Limpar"` / `"Clear"` quando não há URL salva e o campo tem texto.

#### 5.23.4 Desktop Companion — Resiliência, Lembrete de Autostart e Túnel Nomeado (`desktop/ui/`)
1. **Estado `reconnecting` no `tunnelActiveBox`:**
   - Borda warning (`rgba(251, 191, 36, 0.42)` no escuro / `rgba(180, 83, 9, 0.35)` no claro), chip `● Reconectando` (`chip-warn`), texto `"Conexão perdida. Reconectando automaticamente…"` e ação `Tentar agora` (`btn-translucent btn-sm`). Nunca exibe `Ativo` nem mantém `Copiar URL` habilitado enquanto reconecta.
2. **Lembrete discreto de autostart (`autostartReminder`):**
   - Visível somente quando `tunnel_enabled == true` **e** `autostart_enabled == false`.
   - Faixa opaca/composta discreta logo abaixo do `tunnelActiveBox` (sem modal, sem bloqueio) com texto explicativo curto e botão direto `"Ativar agora"` / `"Enable now"` que liga o autostart em 1 clique.
3. **Bloco `ENDEREÇO FIXO (TÚNEL NOMEADO)` dentro do drawer `Avançado`:**
   - Recolhido por padrão em `<details class="opaque-card advanced-drawer">`, ocupando uma célula dedicada 100% opaca (`opaque-cell`).
   - **Seletor segmentado (2 opções):** `Quick (1 clique)` vs `Endereço fixo`.
   - **Quando `Endereço fixo` selecionado:**
     - Campo **Hostname (URL fixa)** (`https://nuvio.exemplo.com`, 100% opaco, `font-family: monospace`).
     - Campo **Token do Túnel Cloudflare** (`type="password"` mascarado com botão `Mostrar`/`Ocultar` de visibilidade; nota de privacidade: armazenado localmente no PC e ocultado dos logs).
     - Ações: `Salvar endereço fixo` (`btn-translucent`) + `Limpar` (`btn-secondary` / `btn-danger` discreto).
     - Quando ativo, o `tunnelActiveBox` no card principal exibe um chip discreto `Fixo` (`chip-accent`) junto à URL fixa.

#### 5.23.5 Tabela de Copy Oficial (EN + PT-BR)

| Chave / Elemento | EN | PT-BR |
| :--- | :--- | :--- |
| Android badge `reconnecting` | `Reconnecting` | `Reconectando` |
| Android headline `reconnecting` | `Reconnecting remote tunnel…` | `Reconectando túnel remoto…` |
| Android detail `reconnecting` | `Your PC is restoring the remote address. Wait a few seconds or paste a new link below.` | `O computador está restabelecendo o endereço fora de casa. Aguarde alguns segundos ou cole um novo link abaixo.` |
| Android detail `failed` | `The PC's temporary link may have expired or changed after a restart. Open Companion on your PC and paste the new address below.` | `O link temporário do computador pode ter expirado ou mudado após reiniciar. Abra o Companion no PC e cole o novo endereço abaixo.` |
| Android URL placeholder | `https://example.trycloudflare.com or custom domain` | `https://exemplo.trycloudflare.com ou domínio fixo` |
| Android paste button a11y | `Paste remote URL` | `Colar endereço remoto` |
| Android primary CTA (edited/new) | `Save & connect` | `Salvar e conectar` |
| Android inline error (invalid) | `Invalid address. Use a valid https:// link (e.g. https://my-pc.example.com).` | `Endereço inválido. Use um link https:// válido (ex.: https://meu-pc.exemplo.com).` |
| Android inline error (local IP) | `Use a public https:// tunnel address. Local IPs belong in the Wi-Fi field above.` | `Use um endereço https:// público do túnel. IPs locais ficam no campo Wi-Fi acima.` |
| Companion subtitle `reconnecting` | `Reconnecting • Restoring Cloudflare tunnel…` | `Reconectando • Restabelecendo túnel Cloudflare…` |
| Companion box `reconnecting` | `Connection lost. Reconnecting automatically…` | `Conexão perdida. Reconectando automaticamente…` |
| Companion chip `reconnecting` | `Reconnecting` | `Reconectando` |
| Companion action `reconnecting` | `Retry now` | `Tentar agora` |
| Companion autostart tip (Windows) | `Tip: enable "Start with Windows" so remote access recovers automatically after a restart.` | `Dica: ative "Iniciar com o Windows" para o acesso remoto voltar automaticamente após reiniciar.` |
| Companion autostart tip (Linux/OS) | `Tip: enable "Start at login" so remote access recovers automatically after a restart.` | `Dica: ative "Iniciar com o sistema" para o acesso remoto voltar automaticamente após reiniciar.` |
| Companion autostart CTA | `Enable now` | `Ativar agora` |
| Companion Advanced heading | `FIXED ADDRESS (NAMED TUNNEL)` | `ENDEREÇO FIXO (TÚNEL NOMEADO)` |
| Companion mode toggle | `Quick (1-click)` / `Fixed address` | `Quick (1 clique)` / `Endereço fixo` |
| Companion fixed hostname label | `Fixed URL (Hostname)` | `Endereço fixo (Hostname)` |
| Companion fixed token label | `Cloudflare Tunnel Token` | `Token do Túnel Cloudflare` |
| Companion fixed actions | `Save fixed address` / `Clear` | `Salvar endereço fixo` / `Limpar` |
| Companion fixed chip (main card) | `Fixed` | `Fixo` |

#### 5.23.6 Mockups Auditados (`v1.2.2`)
- Android `ACESSO FORA DE CASA (TÚNEL)` — Falha + campo manual + erro inline:
  - [`mockups/mockup-v122-android-tunnel-dark.png`](mockups/mockup-v122-android-tunnel-dark.png)
  - [`mockups/mockup-v122-android-tunnel-light.png`](mockups/mockup-v122-android-tunnel-light.png)
- Desktop Companion — Estado `Reconectando` + lembrete de autostart + drawer `Avançado` expandido com Túnel Nomeado:
  - [`mockups/mockup-v122-companion-tunnel-dark.png`](mockups/mockup-v122-companion-tunnel-dark.png)
  - [`mockups/mockup-v122-companion-tunnel-light.png`](mockups/mockup-v122-companion-tunnel-light.png)

### 5.24 Auto-Sync E2E de Link do Quick Tunnel (v1.3.0 — Opcional via Cloudflare Worker)

Elimina a necessidade de colar manualmente a nova URL `*.trycloudflare.com` no celular quando o Quick Tunnel reinicia, permitindo que o usuário configure opcionalmente um endpoint próprio de **Cloudflare Worker** no Companion para publicar o link cifrado ponta a ponta (`AES-256-GCM`). O Android recebe a configuração automaticamente no payload `welcome` do PC (zero digitação de chaves no celular). Preserva 100% Liquid Glass v3.2 (zero Material 3; **zero vidro em inputs, cards, células e badges de conteúdo**).

#### 5.24.1 Princípios de Hierarquia e Opcionalidade
1. **Zero ruído quando desligado:** quando `URL do Worker` estiver vazia (padrão), o fluxo 1-clique do Quick Tunnel no card principal `DISPOSITIVOS & CONTROLES` permanece idêntico à v1.2.2, sem exibir o chip `Auto-Sync` nem banners extras.
2. **Provisionamento zero-toque no Android:** o celular nunca exibe formulário de Worker ou chave de criptografia; quando o PC provisiona o Auto-Sync via `welcome`, o bloco `ACESSO FORA DE CASA (TÚNEL)` exibe apenas o chip discreto `Auto-Sync ativo` e assume a recuperação automática em caso de falha do link salvo.
3. **Fallback manual preservado:** mesmo com Auto-Sync ativo, o campo manual de URL + `Colar` + `Salvar e conectar` continua acessível no Android para recuperação imediata se o Worker estiver indisponível.
4. **Superfícies 100% opacas:** campos mono (`URL do Worker`, `Segredo de escrita`), barras de progresso, chips de status e ações dentro de cards/drawers usam superfícies 100% opacas (`contentCellSurface` / `--cell-bg` / `--input-bg`).

#### 5.24.2 Desktop Companion — Drawer `Avançado` (`Quick (1 clique)`) + Card Principal (`desktop/ui/`)
1. **Card principal (`tunnelActiveBox`):**
   - Quando o Quick Tunnel está ativo e o Auto-Sync está salvo/sincronizado, exibe o chip discreto **`Auto-Sync`** (`chip-accent`) ao lado do chip `● Ativo`, acima da URL temporária e mantendo `Copiar URL` + nota `LAN_ONLY`.
   - Quando o Auto-Sync está desativado, o chip `Auto-Sync` não é renderizado.
2. **Drawer `Avançado` -> painel `TÚNEL REMOTO & AUTO-SYNC E2E` (modo `Quick (1 clique)` ativo):**
   - **Cabeçalho:** título `TÚNEL REMOTO & AUTO-SYNC E2E` + chip de status à direita (`Desativado` neutro, `Sincronizando…` warning, `● Sincronizado às HH:MM` online ou `Erro na sincronização` danger).
   - **Seletor segmentado (2 opções):** `Quick (1 clique)` (exibe o bloco opcional de Auto-Sync) vs. `Endereço fixo` (exibe os campos de Túnel Nomeado da §5.23.4).
   - **Campos 100% opacos (`font-family: monospace`):**
     - `URL do Worker` (`type="url"`, placeholder `https://nuvio-sync.exemplo.workers.dev`).
     - `Segredo de escrita (opcional)` (`type="password"`, write-only, com botão `Mostrar` / `Ocultar` e nota `"Armazenado localmente no PC; nunca exibido nos logs."`).
   - **Ações (em linha):** `Salvar` (`btn-translucent`), `Sincronizar agora` (`btn-secondary`) e `Limpar` (`btn-secondary`).
3. **Estados no Companion:**
   - **Desativado (padrão):** campos vazios, chip `Desativado` (`chip-neutral`), `Sincronizar agora` desabilitado, nenhum chip extra no card principal.
   - **Sincronizando:** chip `Sincronizando…` (`chip-warn`), ações de envio temporariamente desabilitadas até resposta do Worker.
   - **Salvo / Sincronizado:** chip `● Sincronizado às HH:MM` (`chip-online`, `tabular-nums`) no drawer + chip `Auto-Sync` (`chip-accent`) no `tunnelActiveBox` do card principal.
   - **Erro inline:** texto de erro em `statusDanger` logo abaixo dos campos, cobrindo URL inválida (`https://` obrigatório), segredo recusado (`HTTP 401`) ou falha de rede/sem internet, preservando os valores digitados e mantendo `Salvar` / `Sincronizar agora` acessíveis.

#### 5.24.3 Android — `Ajustes -> Conexão avançada -> ACESSO FORA DE CASA (TÚNEL)` (`RemoteAccessSection.kt`)
1. **Cabeçalho do bloco:** micro-título `ACESSO FORA DE CASA (TÚNEL)` à esquerda + chip discreto **`Auto-Sync ativo`** (`accent` sobre superfície opaca) à direita, exibido somente quando o perfil do PC recebeu credenciais de Auto-Sync no `welcome`.
2. **Estados do Auto-Sync no Android:**
   - **Provisionado (idle / conectado):** exibe apenas o chip `Auto-Sync ativo` junto ao estado normal do túnel (`Pronto para usar no 4G/5G` ou `Conectado fora de casa`).
   - **Buscando link novo (`fetching`):** disparado automaticamente quando o link salvo falha fora de casa. Badge em `CONEXÕES` muda para `Atualizando…` (`statusWarning`); o bloco exibe ícone de carregamento + headline `Buscando link novo…` (`statusWarning`), explicação curta e barra de progresso fina (`4dp`, estática quando `reducedMotion` ativo).
   - **Sucesso (`updated`):** exibe confirmação `Link atualizado automaticamente` (`statusOnlineOnCell`), atualiza o campo de URL com o novo link e reconecta automaticamente.
   - **Falha (`failed`):** exibe erro honesto em `statusErrorOnCell` (`Não foi possível buscar o novo link automaticamente`) e mantém o botão **`Buscar agora`** (`minHeight = 48.dp`, `highlighted = false`) ao lado de **`Salvar e conectar`** (`minHeight = 48.dp`, `highlighted = true`) e do campo manual + botão `Colar` (`48×48.dp`).

#### 5.24.4 Tabela de Copy Oficial (EN + PT-BR)

| Chave / Elemento | EN | PT-BR |
| :--- | :--- | :--- |
| Companion main card chip | `Auto-Sync` | `Auto-Sync` |
| Companion Advanced heading (Quick) | `REMOTE TUNNEL & E2E AUTO-SYNC` | `TÚNEL REMOTO & AUTO-SYNC E2E` |
| Companion helper copy | `Optional: publish the temporary link with end-to-end encryption (AES-256-GCM) to your Cloudflare Worker.` | `Opcional: publique o link temporário cifrado ponta a ponta (AES-256-GCM) no seu Cloudflare Worker.` |
| Companion status `off` | `Disabled` | `Desativado` |
| Companion status `syncing` | `Syncing…` | `Sincronizando…` |
| Companion status `synced` | `Synced at HH:MM` | `Sincronizado às HH:MM` |
| Companion status `error` | `Sync error` | `Erro na sincronização` |
| Companion Worker URL label | `Worker URL` | `URL do Worker` |
| Companion Worker URL placeholder | `https://nuvio-sync.example.workers.dev` | `https://nuvio-sync.exemplo.workers.dev` |
| Companion write secret label | `Write secret (optional)` | `Segredo de escrita (opcional)` |
| Companion write secret toggle | `Show` / `Hide` | `Mostrar` / `Ocultar` |
| Companion secret privacy note | `Stored locally on this PC; never shown in logs.` | `Armazenado localmente no PC; nunca exibido nos logs.` |
| Companion actions | `Save` / `Sync now` / `Clear` | `Salvar` / `Sincronizar agora` / `Limpar` |
| Companion error (invalid URL) | `Invalid Worker URL. Use a valid https:// address.` | `URL do Worker inválida. Use um endereço https:// válido.` |
| Companion error (401 secret) | `Write secret rejected (401). Check the secret configured in your Worker.` | `Segredo de escrita recusado (401). Confira o segredo configurado no Worker.` |
| Companion error (offline) | `Could not reach the Worker. Check your internet connection and try again.` | `Não foi possível acessar o Worker. Verifique sua conexão com a internet e tente novamente.` |
| Android chip (provisioned) | `Auto-Sync on` | `Auto-Sync ativo` |
| Android Connections badge `fetching` | `Updating…` | `Atualizando…` |
| Android headline `fetching` | `Fetching new link…` | `Buscando link novo…` |
| Android detail `fetching` | `The saved link did not respond. Automatically fetching the new encrypted address from your PC.` | `O link salvo não respondeu. Buscando automaticamente o novo endereço cifrado do computador.` |
| Android helper note | `Keys synced from PC. You can also paste a link manually above.` | `Chaves sincronizadas pelo PC. Você também pode colar um link manualmente acima.` |
| Android success feedback | `Link updated automatically` | `Link atualizado automaticamente` |
| Android error headline | `Could not fetch a new link automatically` | `Não foi possível buscar o novo link automaticamente` |
| Android secondary CTA | `Fetch now` | `Buscar agora` |

#### 5.24.5 Mockups Auditados (`v1.3.0`)
- Desktop Companion — Quick Tunnel ativo com chip `Auto-Sync` + drawer `Avançado` expandido (`Sincronizado às 14:32`):
  - [`mockups/mockup-v130-companion-autosync-dark.png`](mockups/mockup-v130-companion-autosync-dark.png)
  - [`mockups/mockup-v130-companion-autosync-light.png`](mockups/mockup-v130-companion-autosync-light.png)
- Android `ACESSO FORA DE CASA (TÚNEL)` — Chip `Auto-Sync ativo` + estado `Buscando link novo…` + `Buscar agora` ao lado da recuperação manual:
  - [`mockups/mockup-v130-android-autosync-dark.png`](mockups/mockup-v130-android-autosync-dark.png)
  - [`mockups/mockup-v130-android-autosync-light.png`](mockups/mockup-v130-android-autosync-light.png)

---

## 6. Matriz de Verificação Rápida para Implementação

| Critério | Meta Obrigatória | Como Validar no Código / Tela |
| :--- | :--- | :--- |
| **Material 3** | `0` imports `androidx.compose.material3.*` | Busca estática em `android/` e remoção da dependência no `build.gradle.kts`. |
| **Higienização & Rebranding** | Nome público **Nuvio DeskRemote**; zero IPs pessoais fixos (usar `192.0.2.x` na doc/mockups), nomes de usuários locais ou diretórios de perfil local | Busca estática no código, `DESIGN-SPEC.md` e mockups HTML/PNG. |
| **Separação de Modos** | Zero botões de PC/Cast em `Remote`/`Apps`; zero botão Nuvio em `Trackpad`/`Tela`; TV Cast exclusivo da aba `Tela` | Inspeção por tela (`RemoteScreen`, `DynamicContextDock`, `AppsScreen`, `TrackpadScreen`, `ScreenShareScreen`, `SettingsScreen`, `OnboardingScreen`). |
| **Tema Único & Fallbacks** | `NuvioGlassTheme` único cobrindo `REGULAR`, `CLEAR (+35% claro)` e `API < 31 / 31-32 / 33+` | Emulador/dispositivos API 29/30, API 31/32 e API 33+. |
| **Camada de Vidro** | Só na camada funcional flutuante (zero em listas/cards/trackpad/vídeo/banners retrato, tanto no Android quanto no Desktop Companion) | Revisão visual dos mocks e chamadas de `Modifier.nuvioGlass(...)`. |
| **Responsividade Android** | `computeCockpitMetrics(maxWidth, maxHeight)` sem espremer rockers/D-Pad em `320–360dp`; `TrackpadQuickActions` e `TvCastActiveBanner` sem truncar em `320–360dp` | Auditoria DOM Edge CDP + pré-visualização Compose em `320dp`, `360dp` e `fontScale = 1.3f`. |
| **Desktop Companion & Onboarding** | Janela Tauri v2 com QR + PIN (`120s`), status `8787`/`47321`/IP, lista `Revogar`, `Nuvio.exe`, Acesso Remoto desligado por padrão (`LAN_ONLY` no PIN) e Tray Menu; Onboarding Android sem IP fixo | Inspeção dos mockups `mockup-deskremote-*.png` e fluxo de primeiro acesso no Android. |

---

## 7. Estrutura Modular e Entregáveis desta Pasta (`ui/`)

1. **`DESIGN-SPEC.md` (este arquivo) + [`specs/`](specs/01-android-core-tabs.md):** índice enxuto com as regras permanentes (separação de modos, anatomia óptica e fallbacks Liquid Glass, tokens semânticos WCAG AA/AAA, movimento 60fps / a11y e matriz de verificação) + 9 módulos temáticos em `ui/specs/` (incluindo **[specs/08-tv-cast-aba-tela.md](specs/08-tv-cast-aba-tela.md)** e **[specs/09-temas-de-cor-e-motion-v2.md](specs/09-temas-de-cor-e-motion-v2.md)**).
2. **[mockup-interactive.html](mockup-interactive.html) + `mockup/` + `archive/`:** protótipo interativo em escala real (`360×800dp` retrato Android, `800×360dp` paisagem Android e `780×560px` Companion Windows) modularizado sem depender de servidor HTTP local:
   - `mockup/styles.css` — folha de estilos unificada (`NuvioGlassTheme`, variantes `REGULAR`/`CLEAR`, temas escuro/claro, fallbacks API 33+ / 31–32 / < 31 e redução de movimento `?rm=1`);
   - `mockup/icons-and-state.js` — biblioteca SVG inline (`ICONS`), estado reativo (`state`) e metadados de todos os cenários (`SCENARIO_META`);
   - `mockup/render-core-tabs.js` — renderizadores das 5 abas base (`Remote`, `Trackpad`, `Tela`, `Apps`, `Ajustes`), HUD superior, dock inferior e folhas do Player/Apps;
   - `mockup/render-active-phases.js` — renderizadores das entregas ativas em foco (**TV Cast na aba `Tela`**, `v0.7.0` Fase 4 e `v0.6.0` Fase 3);
   - `archive/mockup-legacy-phases.js` — renderizadores congelados de entregas anteriores (`v0.5.4`, Auto-Update `v0.5.0`, Companion Desktop, Onboarding, Responsividade e Ícones), mantidos carregados para preservar 100% dos cenários e do Painel Geral;
   - `mockup/app-controller.js` — roteador de cenários, Painel Geral (`overview`), handlers interativos e leitura de query strings (`?scen=...&theme=...&rm=1`).
   - *Nota técnica sobre `file://` no Microsoft Edge:* navegadores Chromium bloqueiam `<script type="module">` (ES Modules) e `fetch()` sob protocolo `file://` por política CORS (`Origin 'null'`). Por isso, a modularização utiliza `<link rel="stylesheet" href="...">` e `<script src="...">` clássicos sequenciais, funcionando nativamente via `file://` e no script `render-audit.mjs` sem servidor local.
3. **Capturas PNG Auditadas (`ui/mockups/`):** catálogo completo de todas as entregas (**TV Cast na aba `Tela`**, Fase 4 `v0.7.0`, Fase 3 `v0.6.0`, `v0.5.4`, Auto-Update e Companion/Onboarding) documentado com links diretos em **[specs/07-catalogo-mockups-entregaveis.md](specs/07-catalogo-mockups-entregaveis.md)**.

---

## 8. Decisões Consolidadas de Design e Arquitetura UI/UX

1. **Separação Visual (`28–44.dp`) vs. Hitbox Acessível (`>= 48.dp`):** redução visual de todos os botões do app mantendo hitbox transparente mínima de `48.dp × 48.dp` (via wrappers concêntricos sem blocos pesados).
2. **Trackpad sem duplicação, área ampliada e chips responsivos:** `Alt+Tab` e `Cortina` ficam apenas no topo; barra de 4 ações (`Teclado`, `Arrastar`, `Mudo PC`, `Apagar tela`) adapta-se automaticamente entre rótulos completos (`>= 360.dp`), rótulos curtos canônicos sem truncar (`328–359.dp`) e grade `2×2` horizontal (`< 328.dp` ou `fontScale >= 1.25f`).
3. **Tela Cheia em baixa opacidade real e simetria na coluna direita:** remover captura do fundo opaco do app (`underlayLayer`) acima do `VideoStreamViewport`, reduzir opacidade de repouso (`0.22f–0.44f`) e barra ativa (`0.34f–0.62f` com drop-shadow de contraste), encolher visuais (`Sair` `34.dp`, `Orbe` `36.dp` alinhados em `right = 10.dp`, `^ Barra` `28×86.dp`, barra ativa `40.dp` slim).
4. **Simetria e Responsividade Bidimensional do Cockpit `Remote`:** `computeCockpitMetrics(maxWidth, maxHeight)` escala rockers (`48–52.dp × 144–170.dp`), D-Pad (`144–186.dp`) e satélites (`36–42.dp` visuais em hitbox `48.dp`) garantindo folga mínima de `8.dp` entre componentes mesmo em telas de `320.dp`.
5. **Rebranding Público (`Nuvio DeskRemote`), Onboarding Limpo e Companion Desktop Nativo:** remoção de IPs fixos pessoais, introdução da tela de primeiro acesso com descoberta UDP + QR Code em destaque, e janela nativa Windows (Tauri v2 / WebView2) com pareamento QR/PIN de `120s`, acesso remoto desligado por padrão (`LAN_ONLY` para PIN) e menu de bandeja do sistema.
