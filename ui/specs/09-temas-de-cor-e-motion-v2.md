# Nuvio DeskRemote — Seção 5.17: Sistema de Temas de Cor Orgânicos & Coreografia de Motion 2.0 (60–120fps)

> [← Índice Principal (DESIGN-SPEC.md)](../DESIGN-SPEC.md) · [← Anterior: 5.16 TV Cast na Aba Tela](08-tv-cast-aba-tela.md) · [Catálogo Completo de Mockups PNG →](07-catalogo-mockups-entregaveis.md)

---

### 5.17 Sistema de Temas de Cor (`AppColorTheme`) e Coreografia `NuvioMotion 2.0`

Esta seção especifica a evolução visual do **Nuvio DeskRemote** no Android em duas frentes complementares:
1. **Curadoria de 6 Temas de Cor Orgânicos (`AppColorTheme`)** inspirados nas rampas luminosas de `@heyyashd` ([`ui/references/yash-palettes-grid.jpg`](../references/yash-palettes-grid.jpg)), operando como eixo independente do modo de luz (`Sistema | Escuro | Claro`);
2. **Coreografia Física de Movimento (`NuvioMotion 2.0` a 60–120fps)** separando springs **Espaciais** vs. **Efeitos**, acoplamento direto ao toque no D-Pad/Rockers, morphing conectado (`SharedTransitionLayout`) e deriva sutil do palco (`Silk Ambient Drift`).

---

#### 5.17.1 Princípio Óptico Inegociável: Palco Cromático Vivo × Vidro 100% Neutro

Para preservar a autenticidade do **Liquid Glass** (`AGENTS.md` & Seção 2.3):

1. **O vidro nunca recebe cor própria opaca ou tingida:** os tokens `glassRegularTop`, `glassRegularBottom`, `glassRegularElevatedTop`, `glassRegularElevatedBottom`, `glassRim`, `glassBorder` e `glassSpecularTop/Mid` permanecem **neutros acromáticos translúcidos** em todos os 6 temas.
2. **A cor nasce no `NuvioAmbientBackdropStage` e refrata através da lente:**
   - Cada `AppColorTheme` define a tríade de fundo (`canvasGradientTop`, `canvasBackground`, `canvasGradientBottom` — graus `850–950` no Escuro e `50–100` no Claro) e as **3 sedas radiais luminosas** (`ambientGlowPrimary`, `ambientGlowSecondary`, `ambientGlowTertiary` — extraídas dos graus `300–600` da paleta).
   - Quando o `Modifier.nuvioGlass(...)` captura o `NuvioGlassBackdrop` com `blur(18–24.dp)` + `saturate(1.45f)` + refração periférica AGSL (`LIQUID_LENS_AGSL`), o D-Pad, os rockers, a `NuvioGlassTopBar` e o `NuvioGlassDock` **puxam naturalmente a luz cromática que está atrás**.
3. **Superfícies internas continuam 100% opacas (`Zero Vidro` em listas/cards):**
   - `contentCardSurface` e `contentCellSurface` recebem apenas uma micro-temperatura harmônica (`2%–4%` da matiz base), garantindo **contraste WCAG AAA (`>= 11.5:1`) para `textPrimary` e WCAG AA (`>= 4.6:1`) para `textMuted` e todos os acentos contextuais** nos 12 esquemas (`6 temas × Escuro/Claro`).

---

#### 5.17.2 Curadoria dos 6 Temas (`AppColorTheme`) e Tabelas Exatas de Tokens

Persistência em `AppPrefs.kt`:
- Manter `appThemeMode: String` (`"system"` | `"dark"` | `"light"`);
- Adicionar `appColorTheme: String` (`K_COLOR_THEME = "app_color_theme"`, padrão `"obsidian"`), mapeado pelo enum `AppColorTheme(val wire: String)`:
  1. **`OBSIDIAN` (`"obsidian"` — Padrão):** *Obsidiana / Obsidian* — grafite neutro de sala de cinema com véu índigo-violeta-ciano discreto.
  2. **`ULTRAVIOLET` (`"ultraviolet"` — Ref. `05/10 Ultraviolet`):** *Ultravioleta / Ultraviolet* — violeta elétrico profundo (`#8333EA`), ametista (`#A78BFA`) e safira (`#5364EF`).
  3. **`SEA_GLASS` (`"sea_glass"` — Ref. `08/10 Sea Glass`):** *Verde Mar / Sea Glass* — menta mineral (`#C6F7D7`), água-marinha (`#58B9C4`) e petróleo suave (`#2D5463`).
  4. **`GLACIER_SKY` (`"glacier_sky"` — Ref. `07/10 Glacier Sky`):** *Céu Glacial / Glacier Sky* — azul celeste cristalino (`#5EC6FF`), gelo (`#8FE3FF`) e cobalto (`#527BEF`).
  5. **`PEACH_SUNSET` (`"peach_sunset"` — Ref. `03/10 Peach Sunset`):** *Pôr do Sol / Peach Sunset* — coral pêssego acolhedor (`#FF9F7A`), rosa poente (`#F4588D`) e brasa suave (`#F789AD`).
  6. **`CHAMPAGNE_HAZE` (`"champagne_haze"` — Ref. `10/10 Champagne Haze`):** *Champagne / Champagne Haze* — marfim perolado (`#F8E9D4`), malva névoa (`#B5A4D8`) e ônix quente (`#524B6B`).

##### A. Tokens em Modo Escuro (`isDark = true`)

| Tema (`AppColorTheme`) | `canvasGradientTop` / `canvasBackground` / `canvasGradientBottom` | `ambientGlowPrimary` / `Secondary` / `Tertiary` (ARGB) | `contentCardSurface` / `contentCellSurface` / `contentCellPressed` | `textPrimary` / `textSecondary` / `textMuted` | `ctxNav` / `ctxPlayer` / `ctxSearch` | Orbe da Amostra (`swatchOrbStart -> End`) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`OBSIDIAN`** *(Padrão)* | `#10131A` / `#090A0D` / `#060709` | `0x385C80C6` / `0x288B5CF6` / `0x2438BDF8` | `#13161E` / `#191D28` / `#212736` | `#F5F5F7` / `#B4B8C2` / `#8B92A0` | `#F5F5F7` / `#C4B5FD` / `#FCD34D` | `#334155 -> #6366F1` |
| **`ULTRAVIOLET`** | `#130F24` / `#0A0814` / `#06050C` | `0x428333EA` / `0x34A78BFA` / `0x2E5364EF` | `#141222` / `#1B182D` / `#25213D` | `#F6F4FF` / `#BDB8D6` / `#948EB2` | `#EDE9FE` / `#C4B5FD` / `#FCD34D` | `#A78BFA -> #5364EF` |
| **`SEA_GLASS`** | `#0C1A1D` / `#071012` / `#04090B` | `0x3E58B9C4` / `0x3087CDD5` / `0x286EC2CC` | `#10191C` / `#162226` / `#1E2E33` | `#F1FAF8` / `#B0C6C4` / `#869F9D` | `#CCFBF1` / `#67E8F9` / `#FDE047` | `#C6F7D7 -> #58B9C4` |
| **`GLACIER_SKY`** | `#0C1524` / `#070C14` / `#04070D` | `0x3E5EC6FF` / `0x32527BEF` / `0x288FE3FF` | `#101722` / `#16202E` / `#1F2C3F` | `#F2F8FF` / `#B2C3D8` / `#899BB2` | `#E0F2FE` / `#7DD3FC` / `#FCD34D` | `#8FE3FF -> #527BEF` |
| **`PEACH_SUNSET`** | `#1B0E13` / `#11080B` / `#090406` | `0x3EFF9F7A` / `0x32F4588D` / `0x28F789AD` | `#1C1317` / `#25191E` / `#322229` | `#FFF5F3` / `#D4B6BE` / `#AA8B94` | `#FFE4E6` / `#FDA4AF` / `#FDBA74` | `#FF9F7A -> #F4588D` |
| **`CHAMPAGNE_HAZE`** | `#17141C` / `#0E0C11` / `#08070A` | `0x38F8E9D4` / `0x32B5A4D8` / `0x26C6B0E3` | `#18161C` / `#211E27` / `#2C2834` | `#FAF7F2` / `#C8C0CE` / `#9E95A6` | `#F8E9D4` / `#D8B4FE` / `#FCD34D` | `#F8E9D4 -> #B5A4D8` |

##### B. Tokens em Modo Claro (`isDark = false`)

| Tema (`AppColorTheme`) | `canvasGradientTop` / `canvasBackground` / `canvasGradientBottom` | `ambientGlowPrimary` / `Secondary` / `Tertiary` (ARGB) | `contentCardSurface` / `contentCellSurface` / `contentCellPressed` | `textPrimary` / `textSecondary` / `textMuted` | `ctxNav` / `ctxPlayer` / `ctxSearch` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`OBSIDIAN`** *(Padrão)* | `#F7F9FC` / `#EEF2F7` / `#DFE7F2` | `0x386366F1` / `0x380EA5E9` / `0x24EC4899` | `#FFFFFF` / `#F3F6FB` / `#E8EEF7` | `#0D1117` / `#334155` / `#475569` | `#0F172A` / `#6D28D9` / `#B45309` |
| **`ULTRAVIOLET`** | `#F8F5FF` / `#EFEAFD` / `#E2DCFA` | `0x3E8333EA` / `0x34A78BFA` / `0x2C5364EF` | `#FFFFFF` / `#F4F1FD` / `#E9E3FA` | `#120E24` / `#3B3358` / `#534A73` | `#281E5D` / `#6D28D9` / `#92400E` |
| **`SEA_GLASS`** | `#F4FCF8` / `#E9F6F3` / `#D8ECEE` | `0x4287CDD5` / `0x3658B9C4` / `0x30A3D8DF` | `#FFFFFF` / `#EFF8F6` / `#E2F1EE` | `#0B191B` / `#2B4649` / `#436063` | `#134E4A` / `#0E7490` / `#92400E` |
| **`GLACIER_SKY`** | `#F2FAFF` / `#E7F3FC` / `#D8E5F8` | `0x405EC6FF` / `0x34527BEF` / `0x2CA0B5F6` | `#FFFFFF` / `#EFF6FC` / `#E2EEF9` | `#0B1524` / `#2C425C` / `#455C78` | `#1E3A8A` / `#0369A1` / `#B45309` |
| **`PEACH_SUNSET`** | `#FFF8F5` / `#FDEEE9` / `#FADCE6` | `0x42FF9F7A` / `0x34F789AD` / `0x28F4588D` | `#FFFFFF` / `#FDF2F0` / `#F9E5E2` | `#220E14` / `#57323D` / `#6E4652` | `#881337` / `#BE185D` / `#9A3412` |
| **`CHAMPAGNE_HAZE`** | `#FDFAF6` / `#F6F2F4` / `#EAE4F2` | `0x4AF8E9D4` / `0x3AB5A4D8` / `0x2EC6B0E3` | `#FFFFFF` / `#F7F4FA` / `#EDE8F3` | `#1A1621` / `#463E52` / `#5C536B` | `#3B3054` / `#6B21A8` / `#92400E` |

##### C. Tokens Semânticos Compartilhados + Migração dos 9 `Color(0x...)` Fora de `ui/theme/`

- **Tokens de vidro neutro (idênticos em todos os 6 temas):**
  - Escuro: `glassRegularTop = 0x8F2C303C`, `glassRegularBottom = 0x9E14171E`, `glassRegularElevatedTop = 0xA8383D4C`, `glassRegularElevatedBottom = 0xB8181C25`, `glassFallbackTop = 0xEB1F232D`, `glassFallbackBottom = 0xF013161D`, `glassBorder = 0x33FFFFFF`, `glassRim = 0x57FFFFFF`.
  - Claro: `glassRegularTop = 0xADFFFFFF`, `glassRegularBottom = 0x94F1F5FA`, `glassRegularElevatedTop = 0xC7FFFFFF`, `glassRegularElevatedBottom = 0xADF4F7FC`, `glassFallbackTop = 0xEDFFFFFF`, `glassFallbackBottom = 0xF2F2F6FB`, `glassBorder = 0x240F172A`, `glassRim = 0xF2FFFFFF`.
- **Tokens de status unificados (WCAG AA `>= 5.0:1` em claro e escuro):**
  - `statusOnline`: `#34D399` (escuro) / **`#047857`** (claro — atualizar de `#059669` em `LightNuvioColors`);
  - `statusWarning`: `#FBBF24` (escuro) / `#B45309` (claro);
  - `statusError`: `#F87171` (escuro) / `#DC2626` (claro);
  - **Novos tokens em `NuvioColorScheme` para zerar os 9 `Color(0x...)` restantes fora de `ui/theme/`:**
    1. `statusErrorOnCell`: `#F87171` (escuro) / `#B91C1C` (claro) → substitui `Color(0xFFB91C1C)` em `TvCastSheet.kt` (2×) e `ScreenSharePortrait.kt` (1×);
    2. `modalScrim`: `0x9405070B` (escuro) / `0x6B0F172A` (claro) → substitui `ScrimDark` / `ScrimLight` em `AutoUpdateDialog.kt` (2×);
    3. `clearPillDangerBg`: `0xCC991B1B` → substitui `Color(0xCC991B1B)` em `TvCastBanner.kt` (1×);
    4. `brandMarkCyan` / `brandMarkIndigo` / `brandMarkViolet` (`#22D3EE` / `#818CF8` / `#9333EA`) → centraliza os 3 tokens de emblema do `AutoUpdateDialog.kt` em `NuvioColors.kt`.

---

#### 5.17.3 Seletor de Temas de Cor em `Configurações` (`SettingsScreen.kt`)

Na tela `Configurações` (`SettingsScreen.kt`), evoluir a seção de aparência para um card 100% opaco **`APARÊNCIA E TEMA DE COR`** (`EN: APPEARANCE & COLOR THEME`, `ContentCardSurface`, `RoundedCornerShape(22.dp)`, `padding = 14.dp`, zero vidro no card):

1. **Bloco 1 — Modo de Luz (`AppThemeMode`):**
   - Rótulo: `Modo de luz:` (`EN: Appearance mode:`) + badge à direita indicando o modo ativo.
   - Controle: seletor concêntrico `height = 48.dp` (`ContentCellSurface`, trilha `38.dp`) com **pílula deslizante elástica `LiquidSlidingWhitePillLayer`** entre **`[ Sistema | Escuro | Claro ]`** (`EN: [ System | Dark | Light ]`), cada opção com hitbox `>= 48.dp × 48.dp`.
2. **Bloco 2 — Paleta de Cor (`AppColorTheme` — Grade `2 × 3` `ThemePaletteSwatchGrid`):**
   - Cabeçalho da subseção: `Tema de cor (atmosfera Liquid Glass):` (`EN: Color theme (Liquid Glass atmosphere):`) + indicador do tema atual.
   - **Grade `2 colunas × 3 linhas`** (`horizontalArrangement = Arrangement.spacedBy(8.dp)`, `verticalArrangement = Arrangement.spacedBy(8.dp)`), onde cada item é um `ThemePaletteSwatchCard` **100% opaco**:
     - **Geometria e Hitbox:** `Modifier.weight(1f).defaultMinSize(minWidth = 48.dp, minHeight = 56.dp)`, `RoundedCornerShape(14.dp)`, fundo `ContentCellSurface`, `padding(horizontal = 10.dp, vertical = 8.dp)`.
     - **Estado Selecionado vs. Inativo:**
       - **Selecionado:** borda `1.5.dp` em `scheme.ctxPlayer` (ou `scheme.textPrimary` em `Obsidian`), ponto indicador `●` (ou check) à direita e peso `FontWeight.Bold`.
       - **Inativo:** borda `1.dp scheme.contentBorder`, peso `FontWeight.Medium`.
     - **Orbe Cromático Orgânico (`26.dp × 26.dp`, `CircleShape`):** preenchido com `Brush.linearGradient(listOf(swatchOrbStart, swatchOrbEnd))` + anel interno translúcido de `1.dp` (`Color.White.copy(alpha = 0.38f)`), permitindo identificar instantaneamente a dupla de cores de cada paleta mesmo antes de tocar.
     - **Rótulos Bilíngues Enxutos (zero truncamento em `320–360.dp`):**
       - `Obsidiana` / `Obsidian` *(Padrão / Default)*
       - `Ultravioleta` / `Ultraviolet`
       - `Verde Mar` / `Sea Glass`
       - `Céu Glacial` / `Glacier Sky`
       - `Pôr do Sol` / `Peach Sunset`
       - `Champagne` / `Champagne`
   - **Resposta Imediata:** tocar em qualquer amostra dispara `Haptics.tab(context)`, salva `appPrefs.appColorTheme` e interpola toda a árvore via `animateNuvioColorSchemeAsState` (`themeCrossfade` ~`360ms`), refratando imediatamente o novo palco sob a `NuvioGlassTopBar` e o `NuvioGlassDock` sem recriar a `Activity`.

---

#### 5.17.4 Coreografia de Animações e Motion 2.0 (`NuvioMotion` — 60–120fps GPU-Only)

Todas as animações operam exclusivamente sobre `graphicsLayer` (`scaleX`, `scaleY`, `translationX`, `translationY`, `rotationX`, `rotationY`, `alpha`) ou uniformes/cores em `DrawScope`, sem jamais animar `Dp` de layout (`width`, `height`, `padding`). Quando `LocalReducedMotion.current == true` (`?rm=1`), **100% das molas espaciais viram `snap()` / `EnterTransition.None` e a deriva ambiente congela**.

| Token / Coreografia | Categoria Física | Parâmetros Exatos em Compose (`NuvioMotion`) | Superfícies onde Aplica e Efeito Percebido |
| :--- | :--- | :--- | :--- |
| **`spatialStandard`** | **Espacial** *(interrompível)* | `spring(dampingRatio = 0.82f, stiffness = 360f)` (~280–340ms) | Abertura/fechamento de folhas flutuantes (`Sheets` em `GlassVariant.REGULAR`), troca entre as 5 abas principais e geometria de `sharedBounds`. |
| **`spatialPress`** | **Espacial** *(resposta tátil)* | `spring(dampingRatio = 0.78f, stiffness = 520f)` (~160–210ms, zero quique excessivo) | Compressão imediata ao toque em satélites, `CenterOkButton` (`1.0f -> 0.93f`), chips e **micro-tilt 3D do D-Pad/Rockers** (substitui `damping = 0.65f`). |
| **`liquidLeadSpring` + `liquidTrailSpring`** | **Espacial Assimétrica** *(gota líquida)* | Lead: `spring(0.78f, 460f)` · Trail: `spring(0.84f, 280f)` + `squishY` `6%–8%` | Esticamento elástico orgânico da pílula ativa em `NuvioGlassDock`, `NuvioGlassTopBar` (`[ Navegar \| Player \| Teclado ]`, `[ Assistir \| Música \| Módulos ]`) e seletores de `Configurações` (`Idioma`, `Modo de luz`, `Qualidade`). |
| **`effectFast`** | **Efeito** *(sem overshoot)* | `spring(dampingRatio = 1.0f, stiffness = 500f)` | Opacidade de brilho especular ao pressionar, realce de borda ativa, fade de ícones (`LiquidAnimatedIcon`) e `pressed` overlay — nunca ultrapassa `[0f, 1f]`. |
| **`themeCrossfade`** | **Efeito Cromático** *(sem corte seco)* | `spring(dampingRatio = 1.0f, stiffness = 220f)` (~360ms interrompíveis) | `animateColorAsState` nos tokens de `NuvioColorScheme` ao alternar `AppColorTheme` ou `AppThemeMode`: o palco ambiente e os acentos fundem-se como luz contínua. |
| **Micro-Tilt 3D + Arco Especular no D-Pad** | **Acoplamento Direto GPU** | `graphicsLayer { rotationX = ±3.5f; rotationY = ±3.5f; scaleX = 0.988f; scaleY = 0.988f; cameraDistance = 14f * density }` | Em `PrecisionDPadRing` (`RemoteScreen.kt`): tocar `Up/Down/Left/Right` inclina fisicamente o disco de vidro na direção do polegar e acende um arco especular radial (`effectFast`, `alpha = 0.22f`) apenas na borda pressionada; nos rockers `VOL`/`CH`, aplica `rotationX = ±2.5f`. |
| **Morphing Conectado (`SharedTransitionLayout`)** | **Continuidade Espacial** | `sharedBounds(rememberSharedContentState("np-card"))` + `sharedElement("np-art")` com `spatialStandard` | **1.** Tocar em `AppsPersistentMiniPlayer` (`Apps`) faz o card opaco e a capa expandirem continuamente até `PlayerNowPlayingDock` (`Remote › Player`).<br>**2.** Pílulas de gatilho (`Legendas`, `Áudio`, `Fontes`, `Timer`, `Transmitir TV`, `PC Sala ▾`) expandem-se suavemente nas respectivas folhas `GlassVariant.REGULAR`. |
| **`Silk Ambient Drift`** | **Atmosfera Viva Controlada** | Deriva senoidal lenta (`18s` por ciclo, deslocamento `±6%` em `topGlow.center` / `bottomGlow.center`) | Faz a luz refratada sob o vidro respirar sutilmente em `Remote`, `Apps` e `Configurações`. **Pausado obrigatoriamente** em: `?rm=1` (`LocalReducedMotion`), `Modo Cinema OLED`, `ScreenShare` ativo (`Tela`) e segundo plano (`ON_PAUSE`). |

---

#### 5.17.5 Entregáveis Visuais Auditados (`ui/mockups/`)

- [`../mockups/mockup-themes-overview.png`](../mockups/mockup-themes-overview.png) — Painel comparativo principal em **Tema Escuro**: Seletor `2×3` de Temas em `Configurações`, `Remote` em **Ultraviolet Dark**, `Remote` em **Sea Glass Dark** e Prancha da Coreografia `NuvioMotion 2.0`.
- [`../mockups/mockup-themes-overview-light.png`](../mockups/mockup-themes-overview-light.png) — Painel comparativo em **Tema Claro**: Seletor de Temas em `Configurações` Claro, `Remote` em **Champagne Haze Light**, `Remote` em **Glacier Sky Light** e Coreografia `NuvioMotion 2.0`.
- [`../mockups/mockup-themes-settings-dark.png`](../mockups/mockup-themes-settings-dark.png) e [`../mockups/mockup-themes-settings-light.png`](../mockups/mockup-themes-settings-light.png) — Tela `Configurações` em Escuro e Claro com o card opaco **`APARÊNCIA E TEMA DE COR`** (`[ Sistema | Escuro | Claro ]` + grade `2×3` das 6 paletas orgânicas com transição `themeCrossfade`).
- [`../mockups/mockup-themes-remote-ultraviolet-dark.png`](../mockups/mockup-themes-remote-ultraviolet-dark.png) — Aba `Remote` (`Player`) em **Ultraviolet Dark**, demonstrando o vidro neutro refratando o palco `#8333EA / #A78BFA / #5364EF` e o acoplamento tátil no D-Pad.
- [`../mockups/mockup-themes-remote-seaglass-dark.png`](../mockups/mockup-themes-remote-seaglass-dark.png) — Aba `Remote` (`Navegar`) em **Sea Glass Dark**, demonstrando refração mineral menta/água-marinha `#58B9C4 / #C6F7D7`.
- [`../mockups/mockup-themes-remote-champagne-light.png`](../mockups/mockup-themes-remote-champagne-light.png) — Aba `Remote` (`Player`) em **Champagne Haze Light**, demonstrando vidro claro leitoso sobre marfim perolado/malva `#F8E9D4 / #B5A4D8` com contraste tipográfico AAA.
- [`../mockups/mockup-themes-motion-choreography.png`](../mockups/mockup-themes-motion-choreography.png) — Especificação visual dos 4 pilares de `NuvioMotion 2.0` (Springs Espaciais vs Efeito, Micro-Tilt 3D D-Pad, `SharedTransitionLayout` Mini-Player ↔ Player e `Silk Ambient Drift`).
