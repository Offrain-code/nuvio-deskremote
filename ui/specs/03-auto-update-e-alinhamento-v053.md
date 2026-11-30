# Nuvio DeskRemote — Seções 5.11 e 5.12: Atualização Automática (GitHub Releases) e Alinhamento P2 (v0.5.3)

> [← Índice Principal (DESIGN-SPEC.md)](../DESIGN-SPEC.md) · [← Anterior: 5.7–5.10 Onboarding & Desktop](02-onboarding-responsividade-desktop-icones.md) · [Próximo: 5.13 Melhorias v0.5.4 (Fases 1 e 2) →](04-v054-fase1-e-fase2.md)

---

### 5.11 Popup de Atualização Automática via GitHub Releases (`Offrain-code/nuvio-deskremote`)

O aplicativo Android e o Windows Desktop Companion verificam periodicamente a última release pública em `https://api.github.com/repos/Offrain-code/nuvio-deskremote/releases/latest`. Quando `latestTag > currentVersion`, exibe-se o **Popup Modal de Atualização Automática (`AutoUpdateDialog` / `UpdateModal`)**.

#### 5.11.1 Arquitetura Visual e Regra de Camada Liquid Glass (Android & Desktop)

| Elemento | Superfície / Token (`Android` & `Desktop`) | Medidas e Regras de Camada |
| :--- | :--- | :--- |
| **Scrim de Fundo (`BackdropScrim`)** | Escuro: `rgba(5, 7, 11, 0.58)` (`Color(0x9405070B)`) · Claro: `rgba(15, 23, 42, 0.42)` (`Color(0x6B0F172A)`) | Ocupa `fillMaxSize()`, bloqueia cliques de fundo; toque no scrim no estado `AVAILABLE` equivale a `Mais tarde / Later` (bloqueado durante `DOWNLOADING`). |
| **Container Externo do Modal (`UpdateModalGlass`)** | **`GlassVariant.REGULAR` (`elevated = true`)** · Android: `Modifier.nuvioGlass(RoundedCornerShape(24.dp), GlassVariant.REGULAR, elevated = true)` · Desktop: `background: var(--glass-bg); backdrop-filter: blur(22px) saturate(160%); border: 1px solid var(--glass-border)` | **Única camada com vidro.** Android: `width = 328.dp` (`fillMaxWidth()` com `paddingHorizontal = 16.dp`), `padding = 16.dp`, `RoundedCornerShape(24.dp)`. Desktop: `width = 436px`, `padding = 18px`, `border-radius = 22px`. |
| **Pílula de Versão (`VersionDeltaBadge`)** | Superfície opaca `ContentCellSurface` (`#191D28` escuro / `#F3F6FB` claro) com borda `ctxPlayer` (`#C4B5FD` / `#6D28D9`) ou `.chip-accent` | Exibe **`v0.4.3 → v0.5.0`** (`11.sp` Bold, `tabular-nums`) + badge auxiliar de pacote (`14,2 MB • APK` no Android / `18,4 MB • .exe` no Windows). **Zero vidro aninhado.** |
| **Bloco de Novidades (`ReleaseNotesOpaqueBox`)** | Superfície 100% opaca `ContentCardSurface` / `ContentCellSurface` (`#13161E` / `#FFFFFF`, borda `ContentBorder` `1.dp`, `RoundedCornerShape(14.dp)`) | **Proibido aplicar vidro dentro do modal.** Altura máxima `144.dp` (com `verticalScroll` se a nota for extensa), `padding = 10.dp 12.dp`, texto `11.5.sp` (`TextSecondary` e destaques em `TextPrimary`, contraste `>= 7:1`). |
| **Bloco de Progresso (`UpdateProgressOpaqueBox`)** | Superfície 100% opaca `ContentCellSurface` (`RoundedCornerShape(14.dp)`, `padding = 10.dp 12.dp`) | Trilha da barra `6.dp` de altura em `ContentCardSurface`; preenchimento em gradiente Nuvio (`#22D3EE -> #818CF8`); contador tabular (`68% • 9,6 / 14,2 MB`). |
| **Botões de Ação (`UpdateNow` / `Later` / `Retry`)** | Primário: `pillActiveBgTop -> pillActiveBgBottom` com texto `pillActiveFg` · Secundário: `ContentCellSurface` opaca com borda `ContentBorder` e texto `TextPrimary` | **Hitbox obrigatório `>= 48.dp × 48.dp`** (altura visual da pílula `38.dp–40.dp` centralizada em wrapper `48.dp`), `gap = 8.dp`, `12.5.sp` SemiBold, zero truncamento. |

#### 5.11.2 Textos Bilíngues Padronizados (`EN` Padrão + `PT-BR` via `l10n`)

| Chave / Elemento | Inglês (`EN` — Padrão) | Português (`PT-BR`) |
| :--- | :--- | :--- |
| **Kicker de Origem** | `GITHUB RELEASE • AUTO-UPDATE` | `GITHUB RELEASE • ATUALIZAÇÃO` |
| **Título (`AVAILABLE`)** | `Update available` | `Atualização disponível` |
| **Subtítulo (`AVAILABLE`)** | `A new version of Nuvio DeskRemote is ready to install.` | `Uma nova versão do Nuvio DeskRemote está pronta para instalar.` |
| **Cabeçalho das Notas** | `WHAT'S NEW IN v0.5.0` | `NOVIDADES DA VERSÃO v0.5.0` |
| **Botão Primário (`AVAILABLE`)** | `Update now` | `Atualizar agora` |
| **Botão Secundário (`AVAILABLE`)** | `Later` | `Mais tarde` |
| **Status (`DOWNLOADING` Android)** | `Downloading APK update…` | `Baixando atualização do app…` |
| **Status (`DOWNLOADING` Desktop)** | `Downloading Windows installer (.exe)…` | `Baixando instalador do Windows (.exe)…` |
| **Status (`READY_TO_INSTALL`)** | `Ready to install • Tap below to confirm` | `Pronto para instalar • Toque abaixo para concluir` |
| **Botão (`READY_TO_INSTALL`)** | `Install update` | `Instalar agora` |
| **Título (`ERROR`)** | `Update download failed` | `Falha ao baixar atualização` |
| **Mensagem (`ERROR`)** | `Could not download the package from GitHub Releases. Check your connection and try again.` | `Não foi possível baixar o pacote do GitHub Releases. Verifique sua conexão e tente novamente.` |
| **Botões (`ERROR`)** | `Retry` (primário) / `Close` (secundário) | `Tentar novamente` (primário) / `Fechar` (secundário) |

#### 5.11.3 Fluxo dos 3 Estados e Movimento (`NuvioMotion`)
1. **Estado 1 — `Disponível` (`UpdateState.AVAILABLE`):**
   - Exibe cabeçalho com ícone do **Nuvio DeskRemote**, badge `v0.4.3 → v0.5.0`, título, subtítulo, caixa opaca de novidades da release e linha inferior com **`Mais tarde / Later`** (`weight(1f)`, `minHeight = 48.dp`) e **`Atualizar agora / Update now`** (`weight(1.25f)`, `minHeight = 48.dp`).
2. **Estado 2 — `Baixando / Pronto para Instalar` (`UpdateState.DOWNLOADING` / `READY_TO_INSTALL`):**
   - Ao tocar em `Atualizar agora / Update now`, o modal faz transição suave (`morphEnter`) na faixa inferior para o bloco opaco de progresso:
     - Exibe percentual e tamanho transferido (`68% • 9,6 / 14,2 MB` no Android; `74% • 13,6 / 18,4 MB` no Desktop), barra de progresso `6.dp` e botão **`Cancelar / Cancel`** (`>= 48.dp`).
     - Ao atingir `100%`, no Android exibe **`Pronto para instalar / Ready to install`** com botão primário **`Instalar agora / Install update`** (abre o instalador nativo via `FileProvider`); no Windows Desktop Companion inicia o instalador `.exe` silencioso/assistido e reinicia o Companion.
3. **Estado 3 — `Erro` (`UpdateState.ERROR`):**
   - Caso a rede caia ou o checksum/download falhe, exibe bloco opaco com borda `StatusError` (`#F87171` escuro / `#DC2626` claro), explicação curta e botões **`Fechar / Close`** e **`Tentar novamente / Retry`** (`>= 48.dp`).
4. **Movimento e Acessibilidade:**
   - Entrada e saída do popup usam exclusivamente `NuvioMotion.morphEnter(reducedMotion)` e `NuvioMotion.morphExit(reducedMotion)` (`scale 0.98f -> 1f` + `fade`, `300ms` entrada / `260ms` saída, física `spring`, somente GPU `transform`/`opacity` a `60fps`). Quando `LocalReducedMotion` (ou `prefers-reduced-motion: reduce` no Desktop) estiver ativo, a transição é instantânea (`snap`).

---

### 5.12 Especificação de Alinhamento P2 (v0.5.3): Hitboxes `>= 48.dp`, Geometria sem Sobreposição e Contraste WCAG AA (Android & Desktop)

Esta seção consolida as definições exatas de geometria, tokens e contraste para os 3 grupos de pendências visuais e de acessibilidade identificados na auditoria estática do P2:

#### 5.12.1 Grupo 1 — Android: Hitboxes `>= 48.dp` e Eliminação de Sobreposição de Alvos de Toque

1. **`NuvioRemoteRoot.kt` — `AppsSubTabSegmentedControl` (`[ Assistir | Música | Módulos ]`):**
   - **Problema anterior:** o `Row` externo aplicava `.height(36.dp).clip(CircleShape)`, cortando os filhos `defaultMinSize(48.dp, 48.dp)` para `36.dp` de altura real de toque.
   - **Geometria e Camada Especificadas (Padrão Concêntrico idêntico ao `ContextSegmentedControl`):**
     - **Container externo de toque (`Box` raiz):** `Modifier.height(48.dp).wrapContentWidth()`, **sem** clip de `36.dp`.
     - **Trilha visual interna de fundo:** `Box(Modifier.matchParentSize().padding(vertical = 6.dp).clip(CircleShape).background(scheme.contentCellSurface).border(1.dp, scheme.contentBorder, CircleShape))` -> altura visual exata de **`36.dp`** com `6.dp` de zona de toque transparente acima e abaixo. **Superfície opaca** (pois está dentro da `NuvioGlassTopBar` que já usa `GlassVariant.REGULAR`).
     - **Slots de clique das 3 sub-abas (`Row` sobreposto):** cada item é um `Box(Modifier.defaultMinSize(minWidth = 48.dp, minHeight = 48.dp).clip(CircleShape).clickable(...).padding(horizontal = 2.dp), contentAlignment = Alignment.Center)` garantindo **hitbox real `>= 48.dp × 48.dp`**.
     - **Pílula ativa visual interna:** `Box(Modifier.height(30.dp).clip(CircleShape).background(Brush.verticalGradient(listOf(scheme.pillActiveBgTop, scheme.pillActiveBgBottom))).padding(horizontal = 10.dp))` (`3.dp` de respiro concêntrico dentro da trilha de `36.dp`), texto `scheme.pillActiveFg` (ativo) / `scheme.textSecondary` (inativo).

2. **`RemoteTextInputBar.kt` — `SpecialKeyPill` e `SpecialKeysSection`:**
   - **Problema anterior:** `SpecialKeyPill` usava `.height(48.dp).widthIn(min = 42.dp)` e a Linha 1 com 6 teclas de pesos assimétricos (`0.86f..1.26f`) dentro de `padding(horizontal = 10.dp)` reduzia `ESC`, `TAB` e `WIN` para `~41.dp` de largura em telas de `360.dp`.
   - **Geometria Especificada (`>= 48.dp × 48.dp` em 100% das teclas especiais):**
     - **Em `SpecialKeyPill`:** substituir `.height(48.dp).widthIn(min = 42.dp)` por **`.defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)`**. Manter a pílula visual interna com `height = 32.dp`, `RoundedCornerShape(10.dp)` (`8.dp` de margem vertical de toque transparente acima e abaixo) e `padding(horizontal = 2.dp)`.
     - **Em `RemoteTextInputBar` / `SpecialKeysSection`:**
       - Reduzir o `padding` horizontal interno da barra `RemoteTextInputBar` de `10.dp` para **`6.dp`** (liberando `316.dp` úteis numa barra de `328.dp` em tela de `360.dp`).
       - Na **Linha 1** (`ESC`, `TAB`, `ALT+TAB`, `WIN`, `CTRL+C`, `CTRL+V`), usar `horizontalArrangement = Arrangement.spacedBy(4.dp)` (`5 × 4.dp = 20.dp`, restando `296.dp` para 6 teclas) e **pesos uniformes `Modifier.weight(1f)`** em todas as 6 teclas -> cada tecla recebe **`49.3.dp × 48.dp`** em telas de `360.dp` (`>= 48.dp` sem nenhuma tecla abaixo do limite!). Usar `fontSize = 10.sp` (`letterSpacing = -0.01.em`) para que `ALT+TAB`, `CTRL+C` e `CTRL+V` caibam em `49.3.dp` com zero truncamento.
       - Na **Linha 2** (`Del`, `▲`, `▼`, `Space/Espaço`, `Enter` — 5 teclas), com `spacedBy(4.dp)` e pesos `1f, 1f, 1f, 1.35f, 1.05f`, todas as 5 teclas têm largura **`>= 54.dp × 48.dp`**.
       - **Fallback para telas ultra-estreitas (`maxWidth < 352.dp`):** quando a largura interna da barra for `< 308.dp`, aplicar `Modifier.horizontalScroll(rememberScrollState())` nas linhas de `SpecialKeysSection`, impedindo que qualquer `SpecialKeyPill` seja comprimida abaixo de `48.dp × 48.dp`.

3. **`RemoteScreen.kt` — Eliminação da Sobreposição de `~6.dp` no `PrecisionDPadRing`:**
   - **Problema anterior:** `PrecisionDPadRing` aplicava `.padding(6.dp)` no container circular e usava `centerOkSize = 56.dp` tanto para `dpadDiameter = 166.dp` (`Navegar`) quanto para `dpadDiameter = 160.dp` (`Player`). Em `160.dp`, o espaço útil interno após `padding(6.dp)` era `160 - 12 = 148.dp`, enquanto a soma vertical dos hitboxes era `48.dp (Up) + 56.dp (OK) + 48.dp (Down) = 152.dp` (gerando `4.dp` a `8.dp` de sobreposição vertical/horizontal entre o botão `OK` e as 4 setas cardinais, além de proximidade excessiva nas diagonais com `majorSpan = 52.dp`).
   - **Geometria Matemática Limpa (Zero Sobreposição Interna ou Externa):**
     - **Padding interno do anel `PrecisionDPadRing`:** reduzir de `6.dp` para **`2.dp`** (deslocando os hitboxes de `48.dp` das 4 setas cardinais `4.dp` para fora, até `2.dp` da borda do anel). Para manter os ícones das setas (`28.dp`) exatamente na mesma posição óptica sobre a faixa do anel, adicionar `padding` interno de compensação de `4.dp` na direção da borda dentro de `DPadDirectionButton`.
     - **Invariante de Diâmetro vs. `OK` ($\text{dpadDiameter} - 4\text{dp} \ge 48\text{dp} + \text{centerOkSize} + 48\text{dp} + 8\text{dp}$):**
       - `CompactNarrow` (`dpadDiameter = 156.dp`, interno `152.dp`): `centerOkSize = 48.dp` -> `48 + 48 + 48 = 144.dp <= 152.dp` (**`4.dp` de folga livre** entre `OK` e cada seta).
       - `CompactStandard — Player` (`dpadDiameter = 160.dp`, interno `156.dp`): `centerOkSize = 48.dp` -> `48 + 48 + 48 = 144.dp <= 156.dp` (**`6.dp` de folga livre** entre `OK` e cada seta).
       - `CompactStandard — Navegar` (`dpadDiameter = 166.dp`, interno `162.dp`): `centerOkSize = 52.dp` -> `48 + 52 + 48 = 148.dp <= 162.dp` (**`7.dp` de folga livre** entre `OK` e cada seta).
       - `ExpandedComfort` (`dpadDiameter = 186.dp`, interno `182.dp`): `centerOkSize = 64.dp` -> `48 + 64 + 48 = 160.dp <= 182.dp` (**`11.dp` de folga livre** entre `OK` e cada seta).
     - **Separador diagonal entre setas vizinhas (`majorSpan` em `PrecisionDPadRing`):** definir `val majorSpan = if (diameter <= 166.dp) 48.dp else 54.dp`. Com `48.dp × 48.dp` em anéis `<= 166.dp` (`>= 152.dp` internos), `Up` (`x = 52..100.dp, y = 0..48.dp`) e `Left` (`x = 0..48.dp, y = 52..100.dp`) mantêm **`>= 4.dp` de separação física nos dois eixos**, eliminando 100% das interseções de hitboxes.

---

#### 5.12.2 Grupo 2 — Android: Contraste e Tema Claro (WCAG AA `>= 4.5:1`)

1. **`QrScannerDialog.kt` (Botões Primários sobre Câmera/Preto e Scrim `+35%` em `GlassVariant.CLEAR`):**
   - **Problema anterior:** no Tema Claro (`LightNuvioColors`), `scheme.pillActiveBgTop/Bottom` vale `#181C24 -> #0B0D12` (grafite escuro). Como o fundo do `QrScannerDialog` é sempre `Color.Black` (`#000000`) / feed de câmera, os botões `"Autorizar câmera"` (`CameraPermissionFallback`) e `"Cancelar"` (`QrBottomActionPill(primary = true)`) ficavam com superfície `#181C24` sobre `#000000` (contraste de superfície `1.18:1`). Além disso, as cápsulas `GlassVariant.CLEAR` não declaravam `isBackdropLight = true` nem `captureStageBackdrop = false`.
   - **Especificação Exata:**
     - **Pílulas Primárias sobre Câmera (`CameraPermissionFallback` e `QrBottomActionPill` quando `primary == true`):** usar **sempre** os tokens claros de overlay de mídia (`scheme.clearPillActiveBgTop` **`#FFFFFF`** -> `scheme.clearPillActiveBgBottom` **`#E4E4E7`** para o fundo, e `scheme.clearPillActiveFg` **`#090A0D`** para texto e ícone), em ambos os temas (Claro e Escuro).
       - *Contraste resultante:* superfície da pílula `#FFFFFF / #E4E4E7` contra fundo `#000000` = **`16.8:1` a `21.0:1` (`AAA`)**; texto `#090A0D` sobre a pílula = **`15.9:1` (`AAA`)**.
     - **Cápsulas Flutuantes `GlassVariant.CLEAR` (`QrScannerOverlayUi` — Cabeçalho, Pílula `"Detectado"` e Botão Secundário `"Digitar código"`):**
       - Passar **`isBackdropLight = true`** e **`captureStageBackdrop = false`** em todas as chamadas `.nuvioGlass(..., variant = GlassVariant.CLEAR, elevated = true, isBackdropLight = true, captureStageBackdrop = false)`.
       - Aplicar `color = scheme.clearOverlayText` (`#FFFFFF`) e **`shadow = ClearContentShadow`** em todos os `NuvioText` dessas cápsulas.
       - *Contraste resultante:* com o scrim adaptativo de `+35%` ativo sobre o véu `CLEAR` + `ClearContentShadow`, o texto branco `#FFFFFF` mantém **`>= 5.6:1` (`WCAG AA+`)** mesmo quando a câmera aponta para um monitor ou parede branca.

2. **`ScreenSharePortrait.kt` / `ScreenShareScreen.kt` — `ZoomResetPill` (`"1x"`) no Modo Retrato:**
   - **Problema anterior:** `PortraitScreenShareContent` (`ScreenSharePortrait.kt`, linha 100) chamava `VideoStreamViewport(...)` omitindo o parâmetro `isBackdropLight = isBackdropLight` (caindo no default `false`), deixando a `ZoomResetPill` sem o scrim de `+35%` ao dar zoom sobre tela clara do PC no modo retrato.
   - **Especificação Exata:**
     - Em `ScreenSharePortrait.kt` (linha 100), passar **`isBackdropLight = isBackdropLight`** para `VideoStreamViewport(...)`.
     - `ZoomResetPill` mantém `GlassVariant.CLEAR`, `isBackdropLight = isBackdropLight`, `captureStageBackdrop = false`, `resting = false`, `color = scheme.clearOverlayText` (`#FFFFFF`) e `shadow = ClearContentShadow` (**contraste `>= 5.5:1` WCAG AA** sobre vídeo claro ou escuro).

3. **`res/values/themes.xml` e `res/values-night/themes.xml` — Eliminação do Flash Preto no Tema Claro:**
   - **Problema anterior:** `values/themes.xml` fixava `#040609` para `windowBackground`, `statusBarColor` e `navigationBarColor`, gerando flash preto na abertura do app quando o Android estava em Tema Claro.
   - **Especificação Exata DayNight:**

| Arquivo de Recurso | Atributo XML | Valor Hex / Booleano | Justificativa Visual |
| :--- | :--- | :--- | :--- |
| **`res/values/themes.xml`** *(Tema Claro)* | `parent` | `android:Theme.DeviceDefault.Light.NoActionBar` *(ou `Theme.Material.Light.NoActionBar`)* | Base nativa clara sem Material 3 Compose. |
| **`res/values/themes.xml`** *(Tema Claro)* | `android:windowBackground` | **`#EEF2F7`** | Idêntico a `LightNuvioColors.canvasBackground`, zero flash na abertura. |
| **`res/values/themes.xml`** *(Tema Claro)* | `android:statusBarColor` / `android:navigationBarColor` | **`#EEF2F7`** | Transição contínua com o fundo raiz do Tema Claro. |
| **`res/values/themes.xml`** *(Tema Claro)* | `android:windowLightStatusBar` | **`true`** | Ícones escuros na barra de status do sistema sobre `#EEF2F7`. |
| **`res/values-night/themes.xml`** *(Tema Escuro)* | `parent` | `android:Theme.DeviceDefault.NoActionBar` *(ou `Theme.Material.NoActionBar`)* | Base nativa escura para sala de TV. |
| **`res/values-night/themes.xml`** *(Tema Escuro)* | `android:windowBackground` | **`#090A0D`** | Idêntico a `DarkNuvioColors.canvasBackground`. |
| **`res/values-night/themes.xml`** *(Tema Escuro)* | `android:statusBarColor` / `android:navigationBarColor` | **`#090A0D`** | Sem salto de tom entre splash nativa e Compose. |
| **`res/values-night/themes.xml`** *(Tema Escuro)* | `android:windowLightStatusBar` | **`false`** | Ícones claros na barra de status sobre `#090A0D`. |

---

#### 5.12.3 Grupo 3 — Desktop Companion: Tabela Final de Tokens CSS (`desktop/ui/styles.css`, WCAG AA `>= 4.5:1`)

Para garantir **contraste WCAG AA (`>= 4.5:1`)** em todas as superfícies opacas do Desktop Companion (`--bg-stage`, `--card-bg`, `--cell-bg` e interior dos chips `.chip-online` / `.chip-warn`) tanto no Tema Escuro quanto no Tema Claro:

| Variável CSS (`desktop/ui/styles.css`) | Tema Escuro (`:root`) | Contraste Escuro (`vs #13161E / #191D28`) | Tema Claro (`prefers-color-scheme: light`) | Contraste Claro (`vs #FFFFFF / #F3F6FB`) | Status / Mudança |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `--bg-stage` | `#090B12` | — | `#EEF2F8` | — | Mantido |
| `--card-bg` | `#13161E` | — | `#FFFFFF` | — | Mantido (100% opaco) |
| `--cell-bg` | `#191D28` | — | `#F3F6FB` | — | Mantido (100% opaco) |
| `--text-primary` | `#F8FAFC` | `16.4:1` / `14.6:1` (`AAA`) | `#0F172A` | `17.8:1` / `16.4:1` (`AAA`) | Mantido |
| `--text-secondary` | `#B4B8C2` *(ou `#94A3B8`)* | `8.54:1` / `7.60:1` (`AAA`) | `#475569` | `7.58:1` / `6.98:1` (`AAA`) | Alinhado ao spec |
| **`--text-muted`** | **`#8E95A5`** *(ou `#8B92A0`)* | **`5.22:1`** em `#13161E` · **`4.64:1`** em `#191D28` · **`6.28:1`** em `#090B12` (`AA`) | **`#526074`** | **`6.40:1`** em `#FFFFFF` · **`5.89:1`** em `#F3F6FB` (`AA`) | **Corrigido** (era `#64748B` com `3.81:1` no escuro e `4.41:1` em `--cell-bg` claro) |
| **`--status-online`** | **`#34D399`** | **`8.95:1`** em `#13161E` · **`7.96:1`** em `#191D28` (`AAA`) | **`#047857`** | **`5.48:1`** em `#FFFFFF` · **`5.04:1`** em `#F3F6FB` · **`4.86:1`** no `.chip-online` (`AA`) | **Corrigido no Claro** (era `#059669` com `3.50:1`) |
| **`--status-warn`** | **`#FBBF24`** | **`10.4:1`** em `#13161E` · **`9.25:1`** em `#191D28` (`AAA`) | **`#B45309`** | **`5.81:1`** em `#FFFFFF` · **`5.35:1`** em `#F3F6FB` · **`5.12:1`** no `.chip-warn` (`AA`) | **Corrigido no Claro** (era `#D97706` com `2.95:1`) |
| **`--status-danger`** | **`#F87171`** | **`6.38:1`** em `#13161E` · **`5.68:1`** em `#191D28` (`AA`) | **`#B91C1C`** *(ou `#DC2626`)* | **`6.60:1`** em `#FFFFFF` · **`6.16:1`** em `#F3F6FB` (`AA+`) | Reforçado no Claro para `>= 6.1:1` em `--cell-bg` |
| **`--accent`** | **`#A5B4FC`** *(ou `#818CF8`)* | **`8.42:1` / `5.56:1`** (`AA+`) | **`#4F46E5`** | **`6.29:1`** em `#FFFFFF` · **`5.79:1`** em `#F3F6FB` (`AA`) | Mantido (`>= 5.5:1`) |

- **Ajuste complementar das bordas/fundos de `.chip-online` e `.chip-warn` no Tema Claro (`@media (prefers-color-scheme: light)` em `desktop/ui/styles.css`):**
  - `.chip-online`: `background: rgba(4, 120, 87, 0.12); border-color: rgba(4, 120, 87, 0.32); color: var(--status-online);` (garante `4.86:1` dentro da própria pílula sobre fundo claro).
  - `.chip-warn`: `background: rgba(180, 83, 9, 0.12); border-color: rgba(180, 83, 9, 0.32); color: var(--status-warn);` (garante `5.12:1` dentro da própria pílula sobre fundo claro).

