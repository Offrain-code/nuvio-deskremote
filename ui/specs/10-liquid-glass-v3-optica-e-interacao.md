# Nuvio DeskRemote — Seção 5.18: Liquid Glass v3 (Óptica Real AGSL, Lupa no Dock, Press Elástico & Orçamento 60–120fps)

> [← Índice Principal (DESIGN-SPEC.md)](../DESIGN-SPEC.md) · [← Anterior: 5.17 Temas de Cor & Motion 2.0](09-temas-de-cor-e-motion-v2.md) · [Catálogo Completo de Mockups PNG →](07-catalogo-mockups-entregaveis.md)

---

### 5.18 Liquid Glass v3 — Captura Real de Página, Motor Óptico AGSL iOS 27, Lupa Interativa e Fusão Tátil

Esta especificação evolui o `NuvioGlassTheme` (sem adicionar **nenhuma dependência Material 3**, mantendo `0` imports `androidx.compose.material3.*`) a partir do diagnóstico comparativo entre o pipeline atual de `NuvioGlassTheme.kt` e a arquitetura óptica de referência analisada em `Square`.

#### 5.18.1 Diagnóstico da Causa Raiz (Por que o Vidro v2 Parecia Estático)

1. **Captura restrita ao gradiente vazio:** em `NuvioGlassTheme.kt`, `NuvioAmbientBackdropStage` grava apenas `baseGradient + topGlow + bottomGlow` dentro de `backdropState.layer` e desenha `content()` **fora** da camada gravada. Além disso, `NuvioRemoteRoot.kt` empilha `NuvioTopChromeSection`, `Box(Modifier.weight(1f))` e `NuvioGlassDock` em uma `Column` rígida. Como resultado, pôsteres de `Apps`, capas de álbuns, cartões de `Ajustes` e *Now Playing* nunca passam por trás das barras de vidro nem são refratados.
2. **Shader periférico linear simplificado:** `LIQUID_LENS_AGSL` deslocava pixels radialmente do centro (`normalize(p) * 5px`) sem calcular normais 3D do bisel, índice de refração físico, dispersão cromática nas curvas, anel de Fresnel nem reflexo direcionado ao toque (`uTouchPosition`).
3. **Indicador de aba pintado sem lente:** `NuvioGlassDock` desenhava apenas um `RoundRect` opaco/gradiente (`pillActiveBgTop`), sem a cápsula de vidro/lupa interativa ao pressionar ou arrastar o dedo entre as 5 abas.
4. **Compressão uniforme em vez de inflação elástica:** `LiquidCircleButton` e `NuvioKey` apenas encolhiam (`0.92f–0.94f`) sem crescimento físico em `dp`, sem conservação de volume no arraste, sem brilho radial sob o dedo e sem fusão líquida (*smooth union*) entre pílulas vizinhas.

---

#### 5.18.2 Pilar 1 — `NuvioLivePageBackdrop` e Layout Flutuante em `Box` (`NuvioRemoteRoot.kt`)

1. **Estrutura Raiz em `Box` Sobreposto (Fim da `Column` que Cortava o Conteúdo):**
   - Em `NuvioRemoteRoot.kt` (quando `!isCinemaMode` e `!isScreenImmersive`), substituir a `Column` principal por um `Box(Modifier.fillMaxSize())`:
     - **Camada Base Gravada (`Modifier.recordNuvioBackdrop(pageBackdrop)`):** envolve o palco `NuvioAmbientBackdropStage` **junto com o `AnimatedContent` do `NuvioRouteHost`** (exceto overlays flutuantes superiores).
     - **Camada Flutuante Superior (`Alignment.TopCenter`):** `NuvioTopChromeSection` (`NuvioGlassTopBar` + banners eventuais) posicionada sobre o topo com `windowInsetsPadding(WindowInsets.statusBars)`.
     - **Camada Flutuante Inferior (`Alignment.BottomCenter`):** `NuvioGlassDock` posicionado sobre a base com `windowInsetsPadding(WindowInsets.navigationBars)`.
2. **Insets Seguros por Tipo de Aba (Refração Real sem Esconder Controles):**
   - **Abas Roláveis (`AppsScreen` — `Assistir`, `Música`, `Módulos` — e `SettingsScreen`):** listas `LazyColumn` / `LazyVerticalGrid` preenchem `fillMaxSize()` e recebem `contentPadding(top = TopChromeHeight + 8.dp, bottom = BottomDockHeight + MiniPlayerOffset + 12.dp)`. Assim, pôsteres, capas e cartões **deslizam fisicamente por trás da `NuvioGlassTopBar` e do `NuvioGlassDock`**, sendo desfocados, saturados e refratados ao vivo com `Shader.TileMode.MIRROR`.
   - **Abas de Cockpit Fixo (`RemoteScreen`, `TrackpadScreen`, `ScreenSharePortrait`):** aplicam `padding(top = TopChromeHeight, bottom = BottomDockHeight)` no container interno para nunca obstruir botões ou área tátil, enquanto folhas flutuantes (`DynamicContextDock`, `PlayerSheets`, `TvCastSheetDialog`, `MultiPcSheetDialog`, `AudioMixerSheetDialog`) capturam e refratam a tela real completa que está atrás delas (`overlayBackdrop`).
3. **Preservação da Regra Crítica no Modo PC (`Screen` / `SurfaceViewRenderer`):**
   - Controles em `GlassVariant.CLEAR` sobre vídeo WebRTC ao vivo (`FullscreenBottomToolBar`, `ScreenShareRadialDock`, pílulas de `Zoom` e `TV Cast`) **continuam proibidos de desenhar `pageBackdrop`** (pois `SurfaceView` renderiza em plano de hardware separado), aplicando película neutra translúcida + `+35%` scrim automático sobre vídeo claro (`isBackdropLight == true`) + borda Fresnel + reflexo direcional de toque (`TouchRimGlint`) + `FingerGlow`.

---

#### 5.18.3 Pilar 2 — Motor Óptico AGSL `NuvioLiquidShader` (API 33+) e Frost de Duas Camadas

Centralizado em `ui/theme/NuvioGlassTheme.kt` (e subarquivos internos de `ui/theme/`, **100% livre de Material 3**):

1. **Frost Duplo (`cloud` + `ghost` em API 31+):**
   - Para evitar que o vidro pareça ou uma névoa cinza morta (blur único pesado) ou confuso com letras legíveis atravessando a barra (blur fraco), o `RenderEffect` de superfícies `GlassVariant.REGULAR` combina:
     - **`cloud`:** `createBlurEffect(radius, radius, TileMode.MIRROR)` com saturação `1.50f` (`ColorMatrix`);
     - **`ghost`:** segunda passagem `0.30f * sigma` ponderada (`18%`) via `BlendMode.PLUS` em superfícies de barra/pílula (`sheet = false`). Em folhas modais grandes (`sheet = true`, como `PlayerSubtitlesSheet` ou `TvCastSheetDialog`), usa `frostOpacity = 1.0f` + película neutra mais densa (`0.68f` escuro / `0.78f` claro) para impedir leitura concorrente dos textos da página ao fundo.
2. **Geometria 3D, Refração, Dispersão Cromática e Fresnel no `NuvioLiquidShader` (API 33+):**
   - **SDF Contínuo (`sdfRoundedBox` / `ContinuousCapsule`):** calcula distância assinada exata para cápsulas (`r = min(w, h) * 0.5`) e retângulos arredondados (`r = cornerRadiusPx`), suportando até **`MAX_SHAPES = 4`** formas em união suave (`smin` polinomial) quando dentro de um `NuvioGlassBlendGroup` (e variante enxuta `SOURCE_SINGLE_ONE` de 1 forma para controles isolados, evitando estourar o limite de instruções AGSL do Android 14).
   - **Perfil de Bisel Curvo (`thickness` & Normais 3D):**
     - Espessura óptica do bisel: `18.dp` em barras/sheets, `14.dp` em botões/pílulas, `20.dp` na lupa do dock.
     - Normal 3D na faixa da borda: `normalZ = sqrt(1 - r_rim²)`, `normalXY = grad(sdf)` normalizado.
     - Deslocamento de refração (`refractiveIndex = 1.12f` padrão / `1.10f` lupa): dobra os raios proporcionalmente à curvatura da borda (`refractOffset`), puxando cores e formas das bordas externas para dentro do cristal.
   - **Dispersão Cromática Periférica (`uChromaticAberration = 0.35f`):**
     - Na banda curva do bisel (`edgeFactor > 0.01`), amostra o canal vermelho em `coord - refractOffset * (1 + disp)`, o verde em `coord - refractOffset` e o azul em `coord - refractOffset * (1 - disp)`. Gera o micro-prisma óptico cristalino apenas na curvatura extrema da lente, mantendo o centro 100% neutro.
   - **Iluminação Especular Anisotrópica + Fresnel + `Hairline` Adaptativa:**
     - Luz principal a `135°` (topo-esquerda) + contra-luz oposta (`0.80x`), anel de Fresnel fino (`1.dp`) e `hairline` interna que reduz sua sombra automaticamente quando a luminância refratada sob a borda é clara (`underLuma > 0.45`), eliminando o aspecto de "contorno sujo" no Tema Claro.
   - **Reflexo Especular Reativo ao Dedo (`uTouchPosition` + `uTouchIntensity`):**
     - Enquanto o usuário toca a superfície (`uTouchIntensity > 0`), o shader calcula `pow(max(0.0, dot(anisoN, touchDir)), 6.0) * distFactor` num raio de `72.dp` a partir do dedo e ilumina intensamente **apenas o segmento da borda de vidro mais próximo do toque**.

| Variante / Superfície | `blurSigma` (`REGULAR` / `Sheet`) | `refractiveIndex` | `thickness` | `chromaticAberration` | Película Neutra Escuro / Claro (Vidro 100% Acromático) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Barra / Dock (`REGULAR`)** | `14.dp` (`cloud` + `ghost`) | `1.12f` | `18.dp` | `0.32f` | `rgba(24, 27, 36, 0.52)` / `rgba(250, 252, 255, 0.66)` |
| **Botão / Satélite / Tecla (`REGULAR`)** | `10.dp` (`backdropScale = 0.40f`) | `1.14f` | `14.dp` | `0.28f` | `rgba(30, 34, 44, 0.50)` / `rgba(255, 255, 255, 0.64)` |
| **Folha Flutuante (`REGULAR` `sheet = true`)** | `24.dp` (`cloud` puro) | `1.10f` | `20.dp` | `0.20f` | `rgba(20, 23, 30, 0.72)` / `rgba(246, 249, 253, 0.80)` |
| **Lupa Ativa do Dock (`LiquidDockLens`)** | `8.dp -> 0.dp` *(cristalina no toque)* | `1.10f` | `20.dp` | `0.40f` | `rgba(255, 255, 255, 0.04)` *(lente transparente no toque)* |
| **Overlay Vídeo (`CLEAR` — Aba `Tela`)** | `N/A` sobre `SurfaceView` (`16.dp` fora) | `1.12f` | `14.dp` | `0.25f` | `rgba(14, 17, 24, 0.32)` (`+0.35` scrim preto em fundo claro) |

---

#### 5.18.4 Pilar 3 — Lupa Interativa `LiquidDockLens` (`NuvioGlassDock` & Seletores de Topo)

Evolução direta do `NuvioGlassDock` (mantendo as 5 abas estritas: `Remote`, `Trackpad`, `Tela`, `Apps`, `Ajustes` e hitboxes `>= 48.dp × 48.dp`):

1. **Estado em Repouso (`pressProgress = 0f`) — Separador Translúcido de Baixa Opacidade (Zero Branco Sólido):**
   - **Proibido branco chapado (`#FFFFFF` com texto preto) no Escuro ou preto chapado (`#181C24`) no Claro.** Seguindo a calibração óptica de referência (`Square` — `Separador ativo: 24%–26%`), a pílula selecionada em repouso (`44.dp` dentro do dock de `56.dp`, `30–32.dp` nos seletores segmentados) usa **película translúcida de baixa opacidade**:
     - **Tema Escuro:** `pillActiveBgTop = rgba(255, 255, 255, 0.16)` (`Color(0x29FFFFFF)`) -> `pillActiveBgBottom = rgba(255, 255, 255, 0.10)` (`Color(0x1AFFFFFF)`) + borda especular `1.dp` (`rgba(255, 255, 255, 0.24)`) + ícone/texto em `textPrimary` (`#FFFFFF` / `#F5F5F7`, contraste **`10.8:1` AAA**).
     - **Tema Claro:** `pillActiveBgTop = rgba(15, 23, 42, 0.09)` (`Color(0x170F172A)`) -> `pillActiveBgBottom = rgba(15, 23, 42, 0.05)` (`Color(0x0D0F172A)`) + borda `1.dp` (`rgba(15, 23, 42, 0.15)`) + brilho interno superior branco + ícone/texto em `textPrimary` (`#0D1117`, contraste **`13.4:1` AAA**).
   - Mesma regra aplica-se às chaves segmentadas (`[ Navegar | Player | Teclado ]`, `[ Assistir | Música | Módulos ]`, `[ D-Pad | Gestos ]`), seletores de `Ajustes`, pílulas ativas de topo (`Cortina`, `PC 1 / TV 2`, `TV Cast`) e ao botão `Play / Pausar` (`PlayerActionPill(primary = true)`, que recebe véu `24%` + nuance sutil `ctxPlayer` a `10%` de opacidade, sem fundo branco sólido).
2. **Estado Pressionado / Arrastado (`pressProgress -> 1f` via `DampedDockDragState` com Bounce Elástico):**
   - O usuário pode **tocar** em qualquer aba ou **deslizar o polegar horizontalmente** ao longo do `NuvioGlassDock`:
   - Nos primeiros `15%` do `pressProgress` (`indicatorRestingAlpha`), o separador translúcido de `24%` faz fade-out suave e dá lugar à **Lente Cristalina `LiquidDockLens`**:
     - **Seguimento Viscoso (Fim do `snapTo` rígido):** durante o arraste, `indexAnim` persegue o dedo com `liquidDragFollowSpring = spring(dampingRatio = 0.72f, stiffness = 680f)` (com *rubber-band overscroll* de `±0.10f` slot / `±6.dp` ao empurrar contra a 1ª ou 5ª aba).
     - **Expansão Física + `JellyStretch` com Conservação de Volume:** medida em `Modifier.layout` e posicionada em `Modifier.graphicsLayer`, a cápsula cresce em **`1.34x`** (`56.dp -> 75.dp`, `clip = false`) e anima `velocityStretch` com mola subamortecida (`dampingRatio = 0.54f, stiffness = 420f`), esticando `scaleX` até `1.22x` e comprimindo `scaleY = 1f / sqrt(scaleX)` durante o deslize e oscilando sutilmente ao frear.
     - **Desfoque -> Vidro Puro (`8.dp -> 0.dp`):** a névoa se dissipa conforme `pressProgress` chega a `1f`, revelando uma gota de vidro líquido transparente (`refractiveIndex = 1.10f`, `thickness = 20.dp`, dispersão cromática `0.40f` nas bordas curvas e anel especular Fresnel).
     - **Ampliação Óptica dos Ícones Sob a Lente:** `tabsReplicaBackdrop` é amostrada pela lente com escala `1.18x`, curvando e ampliando fisicamente os ícones e rótulos sob a bolha.
   - **Soltura com Bounce Visível (`liquidSlideBounceSpring`):** ao levantar o dedo (ou tocar diretamente em outra aba), o índice arredonda para a aba alvo (`0..4`), dispara `Haptics.tab(context)`, anima o deslize até o alvo com **`spring(dampingRatio = 0.58f, stiffness = 390f)`** (gerando o *overshoot* elástico característico de `~6–8%` e retorno macio visto no `Square`) e dissolve suavemente (`dampingRatio = 1.0f`) da lupa cristalina para a pílula translúcida de `24%`.
3. **Unificação dos Seletores Deslizantes (`LiquidSegmentedControl` com Arraste Contínuo + Bounce):**
   - `[ Navegar | Player | Teclado ]` (em `Remote`), `[ Assistir | Música | Módulos ]` (em `Apps`), `[ D-Pad | Gestos ]` (`RemotePadModeToggle`, que antes não animava) e os seletores segmentados de `Ajustes` compartilham o mesmo motor contínuo:
   - Pílula translúcida de `24%` (Escuro) / `13%` (Claro), acompanhamento contínuo em `px` durante o arraste horizontal, leve expansão `1.12x` + borda Fresnel sob o dedo e **pouso com bounce `spring(dampingRatio = 0.60f, stiffness = 410f)`** + `jellyStretch` horizontal (eliminando saltos secos `if (selected)`).

---

#### 5.18.5 Pilar 4 — Física Tátil `NuvioGlassPress` e Fusão Líquida `NuvioGlassBlendGroup`

1. **Substituição do Encolhimento Rígido pela Inflação Física em `dp` (`NuvioGlassPressState`):**
   - Capturado no stream bruto de ponteiro (`PointerEventPass.Initial`, `TouchSlop = 3.dp`), para que listas roláveis nunca cancelem o brilho tátil no meio do toque:
   - **Inflação Proporcional (`NativePressGrowth = +14.dp` em botões compactos / `+17.dp` em pílulas largas):** o fator de escala em `graphicsLayer` é `1f + growthPx / max(width, height)` — um satélite circular de `38.dp` expande organicamente para `~52.dp` sob o polegar (dentro da sua zona limpa, sem empurrar o layout vizinho!), animado com mola rápida na descida (`damping = 0.85f, stiffness = 620f`, `~220ms`) e leve rebote elástico na subida (`damping = 0.74f, stiffness = 460f`, `~260ms`).
   - **Exceção Ergonômica Deliberada (D-Pad e `OK`):** `PrecisionDPadRing` e rockers `VOL`/`CH` **mantêm o Micro-Tilt 3D (`±3.5°` / `±2.5°`) + compressão concêntrica `0.93f` no `OK`** (definidos na Seção 5.17.4), somando agora o **`TouchRimGlint`** e o **`FingerGlow`** aditivo sob o polegar!
2. **Inclinação com Conservação de Volume (`volumeScale`):**
   - Se o usuário arrasta o dedo sobre um botão pressionado, o controle inclina até `4.dp` na direção do arraste com resistência hiperbólica (`d / (1 + d * 0.015f)`) e ajusta `scaleX`/`scaleY` pela raiz da razão de volume (`sqrt(targetVolume / (baseX * baseY))`), dando sensação física de gota densa presa à tela.
3. **Tríade de Luz Sob o Dedo (Escuro e Claro):**
   - **`AmbientLift`:** véu uniforme branco `+12%` (`140ms` entrada linear, `60ms` saída) desenhado **abaixo** do ícone/texto para manter nitidez máxima do rótulo.
   - **`FingerGlow`:** gradiente radial aditivo (`BlendMode.Plus`, `GlowDark = 0x16FFFFFF`, `GlowLight = 0x1EFFFFFF`, `blurSigma = 16.dp`) centrado na coordenada local do dedo.
   - **`TouchRimGlint`:** brilho especular direcional no shader AGSL acendendo apenas a borda próxima ao dedo.
4. **Fusão Líquida entre Controles Adjacentes (`NuvioGlassBlendGroup` & `Modifier.gooey`):**
   - **`NuvioGlassBlendGroup` (API 33+):** agrupa de 2 a 4 botões de vidro vizinhos no mesmo shader SDF (`blendRadius = min(18.dp, restingGap)`). Em repouso, como `blendRadius <= restingGap`, os botões permanecem **100% separados e nítidos**. Quando um deles é pressionado e infla `+14..17.dp` atravessando o vão, as duas silhuetas fundem-se com um pescoço líquido contínuo e refratam como uma única gota!
     - **Locais aplicados (sem misturar modos):**
       - **Modo PC (`NuvioGlassTopBar` em `Trackpad`):** par `[ Alt+Tab ]` + `[ Cortina ]` (`gap = 6.dp`);
       - **Modo PC (`NuvioGlassTopBar` em `Tela`):** par `[ PC 1 ]` + `[ TV 2 ]`;
       - **Modo Nuvio (`RemoteScreen` satélites superiores e transporte em `PlayerNowPlayingDock`):** pares de pílulas flutuantes de transporte (`-5s`, `Play/Pause`, `+5s`).
   - **`Modifier.gooey` Offscreen (API 31+):** para transições de expansão/recolhimento de chips (`Mais ▾` em `RemoteTextInputBar` e abertura do `ScreenShareRadialDock`), aplica `CompositingStrategy.Offscreen` + `BlurEffect` quantizado em pixels inteiros (`key >= 1px`, evitando crash `nativePtr is null` em GPUs Mali) + `ColorMatrixColorFilter` de limiar alfa (`slope = 10f`, corte em `0.5`), desligando automaticamente (`CompositingStrategy.Auto`) em repouso (`0` custo parado).

---

#### 5.18.6 Pilar 5 — Orçamento de Performance 60–120fps, Fallbacks e Redução de Movimento

| Mecanismo | Regra Exata em `NuvioGlassTheme` | Ganho / Proteção Real |
| :--- | :--- | :--- |
| **`glassResolutionScale`** | `0.40f` para botões/satélites/chips; rampa `1.0f -> 0.32f` para barras e folhas conforme `blurRadiusDp` sobe até `10.dp`; `1.0f` apenas na `LiquidDockLens` enquanto pressionada (`blur -> 0`). | Corta até `84%` dos pixels processados no `RenderEffect` sem perda visual sob o blur. |
| **`BackdropTransitionFreeze`** | Janela de `330ms` (`System.nanoTime()`, lida em fase de `draw` sem `SnapshotState` para não causar loop infinito de invalidação) disparada a cada troca de `currentRoute` ou abertura de `Sheet`, mais *hold* de `280ms` durante scroll ativo em `Apps`/`Ajustes`. | Elimina re-captura de tela cheia durante os frames mais críticos da transição `morphEnter`/`morphExit`. |
| **`GlassShaderWarmUp`** | Pré-compila `NuvioLiquidShader` (`SOURCE_SINGLE_ONE` e `SOURCE_BLEND_GROUP`) em uma camada `1×1px` invisível no primeiro frame pós-composição da `MainActivity`. | Evita engasgo (jank de compilação JIT na GPU) no primeiro toque do usuário no dock ou botão. |
| **Guarda `isLowRamDevice` & GPU Safe-Catch** | Verifica `ActivityManager.isLowRamDevice` e envolve `RuntimeShader` / `createBlurEffect` em `runCatching` com desarme permanente por sessão se o driver rejeitar o shader. | Zero crashes em GPUs de entrada (Mali/PowerVR) e fluidez garantida em aparelhos básicos. |
| **Fallback `API 31–32`** | Mantém `NuvioLivePageBackdrop` + Frost (`cloud` + `saturate`) + `AmbientLift` + `FingerGlow` + `Modifier.gooey`, desativando `NuvioLiquidShader` AGSL (sem refração/dispersão/`BlendGroup`). | Vidro vivo real no Android 12/12L dentro das capacidades da API. |
| **Fallback `API < 31` (`26–30`)** | Desativa captura `RenderEffect` e shaders; renderiza película semitransparente estruturada de alto contraste + borda especular `1.dp` + `AmbientLift` simples. | Leitura WCAG AA/AAA (`>= 7:1`) e 60fps em aparelhos Android 8–11. |
| **Redução de Movimento (`?rm=1`)** | `LocalReducedMotion == true`: zera inflação `+14..17.dp`, `volumeScale`, deslocamento/expansão da `LiquidDockLens` (seleção imediata com pílula padrão), `gooey`, `BlendGroup` dinâmico e `Silk Ambient Drift`. Mantém `AmbientLift` estático e refração parada em API 33+. | Respeito total à acessibilidade vestibular sem perder a identidade óptica do vidro. |

---

#### 5.18.7 Mapeamento Direto de Arquivos para Implementação (Android — Após Aprovação)

1. **`android/app/src/main/java/com/nuvio/remote/ui/theme/NuvioGlassTheme.kt`** *(+ arquivos internos coesos em `ui/theme/`: `NuvioLiquidShader.kt`, `NuvioGlassInteraction.kt`, `NuvioGlassBlendGroup.kt`, `NuvioBackdropFreeze.kt`)*:
   - Evoluir `NuvioGlassBackdropState` para `NuvioLivePageBackdrop` (capturando palco + rota com `backdropScale` e `BackdropTransitionFreeze`), portar o shader AGSL 3D (`SOURCE_SINGLE_ONE` + `SOURCE_BLEND_GROUP` com refração, dispersão cromática, Fresnel e `TouchRimGlint`), `NuvioGlassPressState` (`+14..17.dp`, `volumeScale`, `AmbientLift`, `FingerGlow`) e `GlassShaderWarmUp`.
2. **`android/app/src/main/java/com/nuvio/remote/ui/NuvioRemoteRoot.kt`:**
   - Migrar a raiz de `Column` para `Box` flutuante sobre `NuvioLivePageBackdrop`, conectar `BackdropTransitionFreeze` em `currentRoute`, evoluir `NuvioGlassDock` com `LiquidDockLens` (`DampedDockDragState` + `tabsReplicaBackdrop`) e envolver os pares de botões de topo do Modo PC (`Alt+Tab` + `Cortina`; `PC 1` + `TV 2`) em `NuvioGlassBlendGroup`.
3. **`android/app/src/main/java/com/nuvio/remote/ui/screens/AppsScreen.kt`, `AppsWatchTab.kt`, `AppsMusicTab.kt` e `SettingsScreen.kt`:**
   - Ajustar `contentPadding` superior e inferior nas listas roláveis para que pôsteres, álbuns e cartões 100% opacos fluam por baixo da `NuvioGlassTopBar` e do `NuvioGlassDock` sem cortar o primeiro nem o último item (e posicionar `AppsPersistentMiniPlayer` opaco acima da área do dock).
4. **`android/app/src/main/java/com/nuvio/remote/ui/components/NuvioControls.kt` e `RemoteScreen.kt`:**
   - Conectar `NuvioGlassPressState` em `LiquidCircleButton`, `NuvioKey` e chips flutuantes; conectar `TouchRimGlint` + `FingerGlow` ao `PrecisionDPadRing` e rockers `VOL`/`CH`; aplicar `Modifier.gooey` na expansão de `RemoteTextInputBar` (`Mais ▾`) e `ScreenShareRadialDock`.

---

#### 5.18.9 Revisão Pós-Teste em Aparelho Real (v3.1) — Eliminação do Círculo nos Blocos, Seleção Translúcida `24%` & Lentes Bounce em Sliders/Switches

A partir da inspeção da build real em aparelho Android e da análise quadro a quadro dos 3 vídeos de referência (`Square` com `Separador ativo: 26%` + bounce no dock/player, `@TheAppleDesign` 3D Switch/Slider e `@chan_k` Liquid Glass morphing), ficam obrigatórias as 4 correções abaixo antes do próximo ciclo de código:

1. **Remoção Total do Círculo Interno nos Blocos (`NuvioGlassTheme.kt` + `NuvioLiquidShader.kt` + `PrecisionSwipePad.kt`):**
   - **Causa raiz identificada no código Android:** `Modifier.nuvioGlass` instanciava `LiquidOpticalSpec` sem preencher `cornerRadiusPx` (que permanecia `0f`). Em `NuvioLiquidShader.chainApi33SingleLens`, a expressão `if (spec.cornerRadiusPx > 0f) spec.cornerRadiusPx else min(w, h) * 0.5f` forçava `uCornerRadius = min(w, h) / 2` em **todos** os blocos retangulares arredondados! Como consequência:
     - No `DynamicContextDock` (`PLAYER NUVIO`, `RoundedCornerShape(24.dp)`), `sdfRoundedBox` recebia `r = width / 2 (~168.dp)`, desenhando um arco semicircular brilhante (`specTotal + fresnel + refractOffset`) cortando o cabeçalho `"PLAYER NUVIO"` e a linha inferior `"Legenda … Aspecto"`;
     - No `PrecisionSwipePad` (`SWIPE PAD`, quadrado `~176.dp` com `RoundedCornerShape(46.dp)`), `r = diameter / 2` desenhava um círculo perfeito inscrito dentro do squircle, somado ainda a uma segunda borda interna redundante (`border(1.dp, scheme.contentBorder, RoundedCornerShape(24.dp))`) em `PrecisionSwipePad.kt`.
   - **Correção exata obrigatória:**
     - Resolver o `Outline` a partir de `shape.createOutline(size, layoutDirection, density)` e extrair `exactCornerRadiusPx`:
       - `Outline.Rounded` -> `outline.roundRect.topLeftCornerRadius.x * resScale`
       - `Outline.Rectangle` -> `0f`
       - `Outline.Generic` -> `min(scaledSize.width, scaledSize.height) * 0.5f` apenas para formas circulares explícitas.
     - Passar `cornerRadiusPx = exactCornerRadiusPx` para `LiquidOpticalSpec`, mudando `chainApi33SingleLens` para `val corner = spec.cornerRadiusPx.coerceIn(0f, min(w, h) * 0.5f)` (nunca substituir `0f` por `min(w, h) * 0.5f`).
     - Em `SOURCE_SINGLE_ONE`, manter `rimMask = smoothstep(-1.8, 0.0, d)` colado ao contorno externo exato do `RoundedRect`, reduzindo `bevelThickness` em sheets/blocos grandes (`isSheet == true`) para `12.dp` com `specStrength` suave (`0.22` escuro / `0.28` claro), garantindo **zero anel ou círculo interno** no centro dos blocos.
     - Em `PrecisionSwipePad.kt`, remover o `.border(1.dp, scheme.contentBorder, RoundedCornerShape(24.dp))` do `Column` central, deixando o interior do bloco 100% limpo.

2. **Substituição Global do Branco Sólido por Película Translúcida de Baixa Opacidade (`~14–16%`):**
   - Atualizar `DarkNuvioColors`, `LightNuvioColors` e os 10 esquemas derivados em `AppColorTheme.kt`:
     - **Escuro:** `pillActiveBgTop = Color(0x29FFFFFF)` (`16%`), `pillActiveBgBottom = Color(0x1AFFFFFF)` (`10%`), `pillActiveBorder = Color(0x3DFFFFFF)` (`24%`), `pillActiveFg = Color(0xFFFFFFFF)` / `textPrimary`.
     - **Claro:** `pillActiveBgTop = Color(0x170F172A)` (`9%`), `pillActiveBgBottom = Color(0x0D0F172A)` (`5%`), `pillActiveBorder = Color(0x260F172A)` (`15%`), `pillActiveFg = textPrimary` (`#0D1117`).
   - Aplicar consistentemente em: `NuvioGlassDock` (repouso), `NuvioModeSegmentedControl` (`[ Navegar | Player | Teclado ]`), `AppsSubTabSegmentedControl` (`[ Assistir | Música | Módulos ]`), `RemotePadModeToggle` (`[ D-Pad | Gestos ]`), `TopActionPill` ativo (`Cortina`, `PC 1 / TV 2`), `PlayerActionPill(primary = true)` (`Pausar` — somando leve tint `ctxPlayer` `10%` e borda `1.dp` especular) e seletores de perfil/tema/idioma em `SettingsScreen.kt`.

3. **Cápsula Lente 3D + Bounce em `NuvioGlassSlider` (Seek & Volume) e `NuvioGlassSwitch` (`NuvioPrimitives.kt`):**
   - **`NuvioGlassSlider` (Seek `36:07 ━━●──` e Volume `94%`):**
     - **Repouso:** thumb em cápsula compacta (`22.dp × 14.dp`, preenchimento translúcido luminoso `rgba(255,255,255,0.82)` no escuro / `#0D1117` suave no claro, sem bola branca gigante de `20×20.dp`).
     - **Pressionado / Arrastando (`scrubbing`):** `pressProgress -> 1f` com `spring(dampingRatio = 0.58f, stiffness = 460f)` expande o thumb para uma **cápsula de lente cristalina `36.dp × 24.dp`** (`blur = 0.dp`, `IOR = 1.12f`, `chromaticAberration = 0.35f`, borda Fresnel `1.25.dp`) que flutua acima da trilha e **refrata ao vivo a barra de progresso preenchida vs. trilha restante sob o vidro**, com deformação elástica `velocityStretch` no arraste rápido e micro-bounce ao atingir `0%`/`100%` ou ao soltar.
   - **`NuvioGlassSwitch` (`52.dp × 30.dp`):**
     - **Ao tocar ou arrastar horizontalmente:** o thumb (`24.dp` em repouso) eleva-se e estica em uma **cápsula de vidro transparente `34.dp × 26.dp`** refratando a borda verde (`statusOnline`) do trilho por baixo, viajando até o outro lado com **`liquidSlideBounceSpring` (`dampingRatio = 0.58f, stiffness = 420f`)** e retornando suavemente ao thumb opaco de repouso ao finalizar o toque.

4. **Tabela Consolidada de Molas `NuvioMotion 2.1` (60–120fps GPU-Only):**

| Token em `NuvioMotion` | `dampingRatio` | `stiffness` | Onde atua (`graphicsLayer` apenas) | Comportamento visual |
| :--- | :--- | :--- | :--- | :--- |
| `liquidSlideBounceSpring` | **`0.58f`** | **`390f`** | Pouso do `NuvioGlassDock`, `LiquidSegmentedControl` (`Navegar/Player/Teclado`, `Assistir/Música/Módulos`, `D-Pad/Gestos`), `NuvioGlassSwitch` | Overshoot elástico suave (`~7%`) no deslize + retorno orgânico sem tremer. |
| `liquidDragFollowSpring` | **`0.72f`** | **`680f`** | Seguimento contínuo do dedo no dock, chaves segmentadas e slider | Acompanha o polegar sem latência seca (`snapTo`), dando massa líquida à gota. |
| `jellyStretchSpring` | **`0.54f`** | **`420f`** | `scaleX` / `scaleY` (`volumeScale`) da lupa/pílula durante deslize, frenagem e *overscroll* nas bordas (`±6.dp`) | Estica no movimento rápido e dá um leve rebote gelatinoso ao frear na aba alvo. |
| `lensThumbInflateSpring` | **`0.58f`** | **`460f`** | Expansão da cápsula de vidro 3D em `NuvioGlassSlider` e `NuvioGlassSwitch` | Salto tátil imediato ao encostar o dedo na barra de progresso ou switch. |
| `sheetMorphBounceSpring` | **`0.70f`** | **`380f`** | Expansão/recolhimento espacial do `DynamicContextDock` e abertura de `Sheets` | Abertura viva com micro-assentamento suave (opacidade permanece em `damping = 1.0f`). |
| `effectCriticalSpring` | **`1.00f`** | **`500f`** | `alpha`, `restingPillAlpha`, `TouchRimGlint` e `themeCrossfade` (`220f`) | Amortecimento crítico estrito: zero piscada ou extrapolação de cor/transparência. |

---

#### 5.18.10 Entregáveis Visuais Auditados (`ui/mockups/`)

- [`../mockups/mockup-glass-v31-overview.png`](../mockups/mockup-glass-v31-overview.png) e [`../mockups/mockup-glass-v31-overview-light.png`](../mockups/mockup-glass-v31-overview-light.png) — Painéis comparativos em **Tema Escuro** e **Tema Claro** do **Liquid Glass v3.1**: `Remote (Player + Swipe Pad)` sem círculo nos blocos + seleção translúcida `24%` + slider lente 3D, prancha de Coreografia Bounce (`0.58`) + Switch/Slider 3D, `Apps` com refração real + lupa `LiquidDockLens` e `Modo PC` com fusão translúcida.
- [`../mockups/mockup-glass-v31-player-swipe-dark.png`](../mockups/mockup-glass-v31-player-swipe-dark.png) e [`../mockups/mockup-glass-v31-player-swipe-light.png`](../mockups/mockup-glass-v31-player-swipe-light.png) — **Aba `Remote` (`Player` + `Gestos` / `Swipe Pad`)**: correção direta da captura real do aparelho — zero círculo interno em `SWIPE PAD` e `PLAYER NUVIO` (`uCornerRadius` extraído de `Outline.Rounded`), zero moldura central redundante, separador ativo translúcido (`24%` escuro / `13%` claro, sem branco chapado) em `Player`, `Gestos`, `Pausar` e `Remote`, e seek bar com cápsula de vidro 3D refratando o progresso.
- [`../mockups/mockup-glass-v31-bounce-lens-dark.png`](../mockups/mockup-glass-v31-bounce-lens-dark.png) e [`../mockups/mockup-glass-v31-bounce-lens-light.png`](../mockups/mockup-glass-v31-bounce-lens-light.png) — **Coreografia Bounce (`damping 0.58`) & Lentes 3D em `NuvioGlassSwitch` e `NuvioGlassSlider`**: demonstração das 4 mecânicas extraídas dos 3 vídeos de referência (`Square`, `@TheAppleDesign` e `@chan_k`).
- [`../mockups/mockup-glass-v3-overview.png`](../mockups/mockup-glass-v3-overview.png) e [`../mockups/mockup-glass-v3-overview-light.png`](../mockups/mockup-glass-v3-overview-light.png) — Painéis comparativos completos em **Tema Escuro** e **Tema Claro** com os 4 quadros do **Liquid Glass v3**: `Apps` com refração real de pôsteres + lupa `LiquidDockLens`, `Remote` com `NuvioGlassPress` (`+17dp` + `FingerGlow` + `TouchRimGlint` + fusão no transporte), `Modo PC` com `GlassBlendGroup` (`Alt+Tab` + `Cortina`) + `CLEAR (+35% scrim)` e Prancha de Anatomia Óptica AGSL & Performance 60–120fps.
- [`../mockups/mockup-glass-v3-apps-lens-dark.png`](../mockups/mockup-glass-v3-apps-lens-dark.png) e [`../mockups/mockup-glass-v3-apps-lens-light.png`](../mockups/mockup-glass-v3-apps-lens-light.png) — **Modo Nuvio • Aba `Apps` (`Assistir`)**: pôsteres coloridos e `AppsPersistentMiniPlayer` 100% opacos passando por trás do topo e do dock em vidro vivo + **Lupa `LiquidDockLens`** ativa entre `Tela` e `Apps` com refração cristalina, dispersão cromática R/G/B na borda curva e ampliação dos ícones.
- [`../mockups/mockup-glass-v3-remote-press-dark.png`](../mockups/mockup-glass-v3-remote-press-dark.png) e [`../mockups/mockup-glass-v3-remote-press-light.png`](../mockups/mockup-glass-v3-remote-press-light.png) — **Modo Nuvio • Aba `Remote` (`Player`)**: satélite e transporte com inflação física `+17dp`, conservação de volume, foco radial `FingerGlow`, `TouchRimGlint` acendendo o aro próximo ao polegar e fusão líquida entre `-5s` e `Play/Pause`.
- [`../mockups/mockup-glass-v3-pc-blend-dark.png`](../mockups/mockup-glass-v3-pc-blend-dark.png) e [`../mockups/mockup-glass-v3-pc-blend-light.png`](../mockups/mockup-glass-v3-pc-blend-light.png) — **Modo PC • `Trackpad` & `Tela`**: separação estrita de escopo com fusão líquida `NuvioGlassBlendGroup` entre `Alt+Tab` e `Cortina` no topo + demonstração da lente `GlassVariant.CLEAR` sobre Desktop Windows claro (`+35%` scrim + Fresnel + `TouchRimGlint`).
- [`../mockups/mockup-glass-v3-anatomy-perf.png`](../mockups/mockup-glass-v3-anatomy-perf.png) — **Anatomia Óptica AGSL & Orçamento 60–120fps**: camadas do shader iOS 27 adaptado, `backdropScale (0.4x)`, `BackdropTransitionFreeze (330ms)` e matriz de fallbacks `API 33+ / 31–32 / <31` + `?rm=1`.
