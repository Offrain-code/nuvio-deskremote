# 5.21 Liquid Glass v3.2 & Roadmap Rumos à v1.0.0 (`v0.17.0` → `v1.0.0`)

> [← Índice Principal (DESIGN-SPEC.md)](../DESIGN-SPEC.md) · [5.20 Live TV & Player sem Volume](12-apps-livetv-e-player-sem-volume.md) · [5.18 Liquid Glass v3 / v3.1](10-liquid-glass-v3-optica-e-interacao.md) · [5.17 Temas Orgânicos & Motion 2.0](09-temas-de-cor-e-motion-v2.md)

Esta especificação formaliza o sistema visual **Liquid Glass v3.2** e consolida as **9 pranchas do Dossiê Mestre** para o ciclo `v0.17.0` → `v1.0.0`, detalhando para implementação imediata a **Fase 1 (`v0.17.0`: Fundação v3.2, Nova Aba `Ajustes` em 3 Camadas, `Onboarding` Guiado em 2 Passos sem dock e `Desktop Companion` Tauri v2 em 2 Colunas)** e travando a arquitetura visual da **Fase 2 (`v0.18.0`: Screen Share Paisagem 6 botões + Popover `4×2` + Retrato limpo + Trackpad Tier Ouro)** e da **Fase 3 (`v0.19.0` / `v1.0.0`: Remote/Cinema OLED sem dock + Catálogo responsivo + `Curiosidades` Watch-along PT-BR)**.

---

## 5.21.1 Auditoria de Drift (`v0.16.3` / Pranchas 01–09 → Contrato `Liquid Glass v3.2`)

A tabela abaixo documenta os desvios identificados entre o código atual (`v0.16.3`) e artefatos ilustrativos das 9 pranchas de referência, estabelecendo a regra canônica obrigatória antes da codificação:

| Prancha / Origem | Drift Detectado (Código `v0.16.3` ou Ilustração) | Regra Canônica `Liquid Glass v3.2` (Obrigatória) |
| :--- | :--- | :--- |
| **Pranchas 01, 03 e 08** (CTAs e Pílulas Ativas) | Nas pranchas ilustrativas apareceram botões chapados em roxo (`#7C3AED`, ex.: `"Guia completo"`) ou azul sólido (`#2563EB`, ex.: `"Escanear QR do PC"`). | **Proibido CTA ou pílula chapada (roxo, azul ou branco sólido).** Todo CTA primário e item selecionado usa **película translúcida de baixa opacidade** (`~24% -> 15%` no Escuro; `~13% -> 8%` no Claro) + **borda especular `1.dp`** com brilho sutil do tema ativo (`Obsidian` permanece 100% neutro acromático) + texto `TextPrimary` (`#F5F5F7` escuro / `#0D1117` claro, contraste AAA `>= 8.5:1`). |
| **Código `v0.16.3`** (Raios de Borda Soltos) | Coexistência de `9.dp`, `11.dp`, `13.dp`, `14.dp`, `18.dp`, `20.dp`, `22.dp`, `24.dp` e `26.dp` espalhados entre `SettingsScreen.kt`, `OnboardingSection.kt` e `PlayerSheets.kt`. | **Escala bloqueada `NuvioRadius` de 6 níveis:** `xs = 8.dp`, `sm = 12.dp`, `md = 14.dp`, `lg = 18.dp`, `xl = 24.dp` e `pill = 999.dp` (`CircleShape`). Nenhum `RoundedCornerShape` fora desses 6 tokens deve entrar em telas novas ou reformadas. |
| **Código `v0.16.3`** (Timers e Latência) | `fontFeatureSettings = "tnum"` aplicado apenas em `PinCodeBoxes`, enquanto timers de vídeo (`36:07 / 2:46:00`), pílula de latência (`2 ms`) e countdown sofrem variação de largura a cada segundo. | **Token obrigatório `NuvioTypography.TabularMeta` (`tnum`):** aplicar numerais tabulares em todos os contadores de tempo, latência (`ms`), PIN de 6 dígitos, countdown (`120s`) e progresso (`%` / `MB`). |
| **Prancha 02** (`Remote` e `Cinema OLED`) | Na ilustração 02.1 faltaram satélites ao redor do D-pad; na 02.3 (`Modo Cinema OLED`) vazaram o dock inferior de 5 abas e um 2º slider abaixo do transporte. | **No `Remote`:** preservar satélites `Voltar`, `Início` e `Cinema` + seletor `[ D-Pad \| Gestos ]`. **No `Cinema OLED` (`#000000`):** **ocultar obrigatoriamente o `NuvioGlassDock` inferior** e exibir **apenas 1 barra fina de progresso** (zero 2º slider de volume/brilho). |
| **Prancha 03** (`Apps > Biblioteca`) | Grade de pôsteres ilustrada com 4 colunas em largura estreita de celular, comprimindo títulos. | **Grade responsiva por largura:** **3 colunas** em telas compactas (`maxWidth <= 390.dp`) e **4 colunas** somente em telas largas (`maxWidth >= 420.dp`). |
| **Prancha 04** (`Trackpad` — Modo PC) | A ilustração omitiu a linha rápida inferior do teclado/atalhos do PC abaixo dos cliques. | **Preservar acesso rápido ao `Teclado` do PC** na aba `Trackpad`, estruturando a barra de ações rápidas (`>= 48.dp`) para abrigar `Teclado` + atalhos **Tier Ouro** (`Saída de Áudio`, `Tela Win+P`, `Janelas`). |
| **Pranchas 05 + 07** (`Companion` e `Ajustes`) | A Prancha 05 omitiu o botão `Revogar` na lista de celulares do Companion; a Prancha 07 resumiu `Preferências` a 1 switch (`Pausar em chamadas`), omitindo Temas, Sub-abas Apps, Idioma, Qualidade e Updates. | **No Companion (`05`):** manter botão **`Revogar`** por dispositivo pareado + gaveta `Avançado` recolhida. **Em `Ajustes` (`07` + `05`):** unir as 3 camadas da `07` com os **4 grupos completos de preferências** da `05` na Camada 2, preservando **100% das configurações existentes**. |
| **Prancha 08** (`Onboarding` 2 Passos) | Botões azuis chapados `#2563EB`; na Prancha 05.1 o Onboarding aparecia dentro da aba `Ajustes` com dock inferior visível. | **Tela cheia dedicada sem `NuvioGlassDock` inferior** durante o primeiro acesso (`!isPaired && savedProfiles.isEmpty()`), 2 passos guiados (Passo 1 PC + Passo 2 Nuvio Player `Opcional` com `Fazer depois`) e CTAs translúcidos Liquid Glass v3.2. |
| **Prancha 09** (`Curiosidades` PT-BR) | Vazaram uma `TopAppBar` estilo Android (`← Nuvio DeskRemote`) e um ícone `Cast` no canto superior direito dentro do Modo Nuvio. | **Proibido `TopAppBar` `←` e ícone `Cast` no Modo Nuvio.** Manter `NuvioGlassTopBar` padrão (`[ Navegar \| Player \| Teclado ]`), mover `1x • Timer` para o header do card `Now Playing` e abrir `PlayerTriviaSheet` (`GlassVariant.REGULAR`) a partir do botão `Curiosidades` na base do Player ativo. |

---

## 5.21.2 Fundação Liquid Glass v3.2 (Tokens Bloqueados, Tipografia `tnum`, D-Pad Frosted & Swatches 3D)

### 1. Escala Bloqueada de Arredondamento (`NuvioRadius`)

Adicionar `object NuvioRadius` em `ui/theme/NuvioGlassTheme.kt` (e espelhar em `--radius-*` no Desktop Companion `desktop/ui/styles.css`):

| Token | Valor | Uso Canônico |
| :--- | :--- | :--- |
| `NuvioRadius.xs` | `8.dp` | Mini-badges (`AO VIVO`, `PT-BR`, `Opcional`, `LAN_ONLY`), tags de codec e indicadores compactos. |
| `NuvioRadius.sm` | `12.dp` | Botões secundários compactos, chips internos de ação (`Renomear`, `Remover`, `Revogar`), swatches 3D (`32×32.dp`) e pílula ativa interna de controles segmentados. |
| `NuvioRadius.md` | `14.dp` | Controles padrão, campos de entrada (`HostInputBox`, busca), células `ContentCellSurface` (`ToggleRow`), botões `SettingsButton` e tiles do popover `4×2`. |
| `NuvioRadius.lg` | `18.dp` | Cartões principais de conteúdo e seção (`ContentCardSurface` em `Ajustes`, `Onboarding`, `Apps` e `Companion`). |
| `NuvioRadius.xl` | `24.dp` | Folhas flutuantes (`Bottom Sheets` em `GlassVariant.REGULAR`), modais (`PairPinDialog`, `AutoUpdateDialog`), `DynamicContextDock` e barra paisagem de `Tela`. |
| `NuvioRadius.pill` | `999.dp` | `CircleShape` — `NuvioGlassTopBar`, `NuvioGlassDock`, D-Pad circular + botão central `OK`, pílulas de status/latência e chips horizontais de filtro/estágio. |

### 2. Hierarquia Tipográfica v3.2 & Numerais Tabulares (`NuvioTypography`)

- Manter família geométrica limpa (`FontFamily.SansSerif`), adicionando / consolidando os tokens de escala e o estilo tabular obrigatório:
  - `DisplayHero`: `28.sp` SemiBold, `lineHeight = 34.sp`, `letterSpacing = (-0.4).sp` (títulos principais do Onboarding 2 Passos e PIN de destaque no Companion `32px`).
  - `ScreenTitle`: `20.sp` SemiBold, `lineHeight = 25.sp`, `letterSpacing = (-0.25).sp` (cabeçalhos de folha flutuante e seções principais).
  - `CardTitle`: `15.sp` SemiBold, `lineHeight = 20.sp` (nome do PC em `MEU COMPUTADOR`, títulos de cards e `DisplayKey` `OK`).
  - `BodyRegular`: `13.sp` Normal/Medium, `lineHeight = 18.sp` (descrições limpas sem jargão e texto de curiosidades).
  - `TabularMeta`: `12.sp` Medium (`fontFeatureSettings = "tnum"`), `lineHeight = 16.sp` — **obrigatório** para `36:07 / 2:46:00`, `● Casa (Wi-Fi) • 2 ms`, `482 915`, `01:48` e `68% • 9,6 / 14,2 MB`.
  - `SectionMicroTitle`: `11.sp` SemiBold, `lineHeight = 14.sp`, `letterSpacing = 0.8.sp`, caixa alta (rótulos de seção `MEU COMPUTADOR`, `CONEXÕES`, `ELENCO EM CENA`).

### 3. Película Translúcida de CTA e Seleção (`ctaTranslucent*` — Zero Cor Chapada)

Em `NuvioColorScheme` (`NuvioColors.kt`), unificar a resposta visual de **botões primários (CTAs)** e **pílulas selecionadas**:

| Token | `Obsidian` (Neutro Padrão) | Temas Cromáticos (`Ultraviolet`, `Sea Glass`, `Glacier Sky`, `Peach Sunset`, `Champagne`) |
| :--- | :--- | :--- |
| **Escuro — `ctaBgTop -> ctaBgBottom`** | `rgba(255, 255, 255, 0.22)` -> `rgba(255, 255, 255, 0.13)` | Tint do `swatchOrbStart` a **`0.26f` -> `0.15f`** misturado sobre base translúcida escura (nunca opaco!) |
| **Escuro — `ctaBorder`** | `rgba(255, 255, 255, 0.32)` | `swatchOrbEnd.copy(alpha = 0.52f)` com brilho especular superior `rgba(255,255,255,0.34)` |
| **Escuro — `ctaFg`** | `#FFFFFF` (`>= 11.5:1`) | `#F8FAFC` / `#FFFFFF` (`>= 9.2:1` AAA garantido sobre card escuro `#13161E`) |
| **Claro — `ctaBgTop -> ctaBgBottom`** | `rgba(15, 23, 42, 0.12)` -> `rgba(15, 23, 42, 0.07)` | Tint do `swatchOrbStart` a **`0.15f` -> `0.08f`** sobre superfície clara (zero branco ou roxo chapado) |
| **Claro — `ctaBorder`** | `rgba(15, 23, 42, 0.22)` | `ctxPlayer.copy(alpha = 0.36f)` + bisel interno branco `rgba(255,255,255,0.78)` |
| **Claro — `ctaFg`** | `#0D1117` (`>= 10.4:1`) | `#0D1117` (`>= 8.8:1` AAA garantido) |

### 4. D-Pad Tema Claro Frosted & Swatches 3D (`ThemePaletteSwatchCard`)

1. **D-Pad Claro Frosted (`NuvioControls.kt` quando `!scheme.isDark`):**
   - Disco externo em `GlassVariant.REGULAR` fosco (`rgba(255, 255, 255, 0.74)` -> `rgba(241, 245, 250, 0.62)`, `blur = 22.dp`) com **sombra difusa de profundidade** (`elevation / dropShadow: 0 10.dp 24.dp rgba(15, 23, 42, 0.10)`), borda externa `1.dp rgba(15, 23, 42, 0.13)` e anel especular branco interno `1.dp rgba(255, 255, 255, 0.92)`.
   - Botão central **`OK`** com relevo tátil elevado (gradiente `rgba(255,255,255,0.92)` -> `rgba(236,241,248,0.82)`, sombra curta `0 3.dp 8.dp rgba(15,23,42,0.09)`) e setas direcionais/texto `OK` em `#0D1117` (contraste `>= 11.2:1`).
2. **Swatches 3D das 6 Paletas Orgânicas (`ThemePaletteSelector.kt`):**
   - Substituir o círculo plano de `26.dp` por uma **pastilha chanfrada 3D de `32.dp × 32.dp` (`RoundedCornerShape(NuvioRadius.sm)` = `12.dp`)**:
     - Preenchimento: `Brush.linearGradient(listOf(theme.swatchOrbStart, theme.swatchOrbEnd))`;
     - Brilho especular superior interno: `1.dp` `rgba(255, 255, 255, 0.55)` no topo/esquerda e sombra interna `rgba(0, 0, 0, 0.24)` na base;
     - Cartão externo permanece **100% opaco (`ContentCellSurface`, `NuvioRadius.md = 14.dp`, `minHeight = 58.dp`)**, exibindo indicador circular ativo (`12.dp`) e contorno `1.5.dp` quando selecionado.

---

## 5.21.3 Fase 1 (`v0.17.0`) — Nova Aba `Ajustes` em 3 Camadas (`SettingsScreen.kt`)

### 1. Arquitetura em 3 Camadas (Zero Perda de Funcionalidades + Zero Jargão na Vista Principal)

Toda a aba `Ajustes` opera sobre **cartões 100% opacos (`ContentCardSurface`, `NuvioRadius.lg = 18.dp`)** e células opacas (`ContentCellSurface`, `NuvioRadius.md = 14.dp`), mantendo Liquid Glass apenas na `NuvioGlassTopBar` (status de rede real + latência `tnum`), no `NuvioGlassDock` inferior e nos modais flutuantes (`PairPinDialog`, `RenamePcDialog`, `QrScannerDialog`).

```
┌──────────────────────────────────────────────────────────┐
│ [ ● Em casa (Wi-Fi) • 2 ms ]          (NuvioGlassTopBar) │
├──────────────────────────────────────────────────────────┤
│ CAMADA 1 — CONEXÃO UNIFICADA & SERVIÇOS (100% Opaco)     │
│  ┌─ MEU COMPUTADOR ────────────────────────────────────┐ │
│  │ PC da Sala               ● Conectado no Wi-Fi       │ │
│  │ 🔒 Celular autorizado                               │ │
│  │ [ ↻ Reconectar ]         [ ⏻ Acordar PC ]           │ │
│  │ [ + Trocar ou conectar outro PC (2 salvos) ]        │ │
│  └─────────────────────────────────────────────────────┘ │
│  ┌─ CONEXÕES ──────────────────────────────────────────┐ │
│  │ Nuvio Player (Pôster, legendas e controle) [Sincr.] │ │
│  │ Fora de casa 4G/5G (Troca automática)  [Automático] │ │
│  └─────────────────────────────────────────────────────┘ │
│                                                          │
│ CAMADA 2 — PREFERÊNCIAS DIÁRIAS (4 Grupos • 100% Opaco)  │
│  1. APARÊNCIA & CONTROLES                                │
│     • Luz: [ Sistema | Escuro | Claro ]                  │
│     • Tema de cor: Grade 2×3 com Swatches 3D (6 temas)   │
│     • Vibração tátil ao tocar               [ Switch ]   │
│     • Modo canhoto no Trackpad              [ Switch ]   │
│  2. CHAMADAS & TELA DE BLOQUEIO                          │
│     • Pausar Nuvio em chamadas telefônicas  [ Switch ]   │
│     • Retomar ao encerrar chamada (se ativo)[ Switch ]   │
│     • Pôster na tela de bloqueio (mídia)    [ Switch ]   │
│  3. SUB-ABAS DA ABA APPS                                 │
│     • Assistir / Música / YouTube / Live TV [ Switch ]   │
│     • Módulos                         (Sempre visível)   │
│  4. SISTEMA, IDIOMA & ATUALIZAÇÕES                       │
│     • Idioma: [ Sistema | English | Português ]          │
│     • Qualidade Tela: [ 720p•30 | 1080p•30 | 1080p•60 ]  │
│     • [ Verificar atualizações (v0.17.0) ]               │
│                                                          │
│ CAMADA 3 — GAVETA RECOLHIDA (expanded = false padrão)    │
│  ┌─ Conexão avançada                                 ▾ ┐ │
│  │ IP manual, link remoto, PIN, PCs salvos e desparear │ │
│  └─────────────────────────────────────────────────────┘ │
├──────────────────────────────────────────────────────────┤
│ [ Remote | Trackpad | Tela | Apps | ● Ajustes ]   (Dock) │
└──────────────────────────────────────────────────────────┘
```

### 2. Regras de Comportamento e Estados da Aba `Ajustes`

1. **Veracidade de Rede na Camada 1 (`MEU COMPUTADOR` + `NuvioGlassTopBar`):**
   - `isTunnelActive == false && connState is Connected`: exibe **`● Em casa (Wi-Fi) • 2 ms`** no topo e **`● Conectado no Wi-Fi de casa`** no cartão.
   - `isTunnelActive == true && connState is Connected`: exibe **`● Fora de casa (4G/5G) • 38 ms`** no topo e **`● Conectado fora de casa (4G/5G)`** no cartão (nunca repetir `"Wi-Fi de casa"` quando conectado por túnel).
   - Ao retornar ao Wi-Fi doméstico com o PC acessível na LAN, a conexão retorna automaticamente para LAN de baixa latência.
   - Nome do perfil principal usa sempre o **`hostname` real do Windows** (ex.: `PC da Sala` / `DESKTOP-SALA`), usando fallback `"Computador Windows"` se vazio — nunca o IP cru como título principal.
2. **Descoberta Automática na LAN sem Esmagar Texto (Fix do botão `"Usar"`):**
   - Quando `discovered != null` e o host descoberto difere do conectado, exibir faixa compacta `ContentCellSurface` com `Modifier.weight(1f)` na coluna `hostname + IP` (`192.0.2.10`) e botão **`Conectar` / `Usar`** com **largura intrínseca (`Modifier.wrapContentWidth()`, `minWidth = 76.dp`, nunca `fillMaxWidth()`)**.
3. **Linha `Nuvio Player` no Card `CONEXÕES`:**
   - **Estado `CONNECTED`:** badge verde `Sincronizado` (`statusOnline`; em Tema Claro sobre `ContentCellSurface` de paletas quentes como `Champagne Haze`, usar fundo `ContentCardSurface` `#FFFFFF` ou token `statusOnlineOnCell = #065F46` para contraste `>= 5.4:1` WCAG AA). Toque opcional na linha expande/abre opção rápida `Ressincronizar QR / Código`.
   - **Estado `DISCONNECTED / PAIRING_REQUIRED`:** badge âmbar `Vincular` (`statusWarning`) clicável (`>= 48.dp`) que abre o **Scanner Universal** (ou entrada de 6 dígitos da ponte `47321`).
4. **Camada 3 — Conteúdo Completo da Gaveta `Conexão avançada` (quando `advancedExpanded == true`):**
   - Transição suave via `AnimatedVisibility` (`morphEnter` / `morphExit`, instantânea em `?rm=1`).
   - **Bloco 1 — `Endereço local (Wi-Fi)`:** input opaco editável (`192.0.2.10`) com botão ícone `Copiar` (`48×48.dp`) e botão `Conectar IP` (`>= 48.dp`).
   - **Bloco 2 — `Acesso fora de casa (Túnel)`:** status detalhado do túnel + botões `Copiar link`, `Colar link` e `Conectar remoto` (`>= 48.dp`).
   - **Bloco 3 — `Pareamento manual (QR ou PIN)`:** botões `Escanear QR` (scanner universal) e `Digitar código PIN (6 dígitos)` (`PairPinDialog`), mais campo sob demanda para código de 6 dígitos da ponte Nuvio.
   - **Bloco 4 — `Computadores salvos` (`SavedPcsSettingsCard` integrado):** lista de perfis com `Conectar`, `Renomear` e `Remover` (confirmação obrigatória em 2º toque `Confirmar?`).
   - **Bloco 5 — Ação Destrutiva Segura:** botão `Remover pareamento deste celular` (`height = 42.dp` visual em hitbox `48.dp`, fundo `statusError.copy(alpha = 0.12f)`, borda `1.dp statusError.copy(alpha = 0.45f)`, texto `statusErrorOnCell`, confirmação em 2º toque `Toque novamente para remover`). Ao confirmar, limpa `KEY_TOKEN`, `KEY_SERVER_ID` e remove o perfil ativo de `KEY_PROFILES_JSON` (evitando PC fantasma e reabrindo o Onboarding 2 Passos se não restar outro PC salvo).

---

## 5.21.4 Fase 1 (`v0.17.0`) — Primeiro Acesso Guiado em 2 Passos (`OnboardingScreen`)

### 1. Regras Estruturais (Sem Dock Inferior + Scanner Único Inteligente + Deep Link `nuviodesk://pair`)

1. **Condição de Exibição e Ausência de Dock:**
   - Quando `!pairing.isPaired() && pairing.savedProfiles().isEmpty()`, `NuvioRemoteRoot` renderiza `GuidedOnboardingScreen` em **tela cheia dedicada**, **ocultando o `NuvioGlassDock` inferior** e a `NuvioGlassTopBar` de abas para eliminar qualquer distração ou navegação para abas desconectadas.
2. **Cabeçalho de Progresso (`Passo 1 de 2` → `Passo 2 de 2`):**
   - Duas cápsulas horizontais de progresso (`width = 36.dp`, `height = 5.dp`, `NuvioRadius.pill`) + rótulo `Passo 1 de 2` (`TabularMeta`) à esquerda; à direita, no Passo 1 seletor compacto de idioma `PT-BR | EN` (`>= 48.dp`), e no Passo 2 badge verde `✓ PC da Sala conectado`.
3. **Passo 1 — `Conecte ao seu computador` (Pareamento Windows Companion):**
   - **Título:** `Conecte ao seu computador` (`DisplayHero` `26–28.sp` SemiBold).
   - **Subtítulo:** `Abra o Nuvio DeskRemote no Windows conectado ao mesmo Wi-Fi.`
   - **Cartão de Descoberta Automática Wi-Fi (UDP / mDNS — 100% opaco `ContentCardSurface`):**
     - *PC Encontrado (`discovered != null`):* contorno `1.5.dp statusOnline.copy(alpha = 0.45f)`, ícone `DesktopWindows`, `PC da Sala` (hostname real), subtítulo verde `Encontrado no Wi-Fi • 192.0.2.10` e botão translúcido v3.2 **`Conectar`** (`>= 48.dp`).
     - *Buscando / Nenhum PC ainda:* ícone Wi-Fi, texto `Procurando computadores ligados no Wi-Fi…` e botão secundário `Buscar novamente` (`>= 48.dp`).
   - **Separador:** linha fina com rótulo central `ou use a câmera`.
   - **CTA Primário (`>= 52.dp`):** botão de largura total em **película translúcida Liquid Glass v3.2** (`ctaBgTop -> ctaBgBottom` + borda especular `1.dp`, **zero azul sólido**), ícone `QrCodeScanner` e rótulo **`Escanear QR do PC`**, acompanhado da legenda `Aponte a câmera para o QR exibido no DeskRemote do Windows`.
   - **Fallback Manual (`>= 48.dp`):** botão discreto `Conectar manualmente (IP ou código)` na base, abrindo sheet/bloco opaco com campo IP (`Ex.: 192.0.2.10`) + `Digitar código PIN (6 dígitos)`.
4. **Passo 2 — `Vincular Nuvio Player` (`Opcional` • Não-Bloqueante):**
   - Exibido imediatamente após o Passo 1 concluir o pareamento com o PC.
   - *Auto-skip inteligente:* se o Companion já reportar `bridgeStatus == CONNECTED` (vínculo local já ativo), exibir estado de sucesso imediato `✓ Nuvio Player sincronizado` e avançar direto (ou em 1 toque `Começar a usar`) para a aba `Remote`.
   - **Título:** `Vincular Nuvio Player` acompanhado do badge `Opcional` (`NuvioRadius.xs = 8.dp`).
   - **Subtítulo:** `Veja pôster, legendas, faixas de áudio e troque de episódio direto pelo celular.`
   - **Cartão Instrucional Opaco (`ContentCardSurface`):** ícone TV/Controle + texto em 2 linhas: `No Nuvio do PC, abra:` / **`Ajustes → Controle pelo celular`**.
   - **Ações na Base (empilhadas, `>= 48.dp` cada):**
     1. CTA translúcido v3.2 **`Escanear QR do Nuvio`** (abre o mesmo Scanner Universal; inclui link `Digitar código de 6 dígitos do Nuvio`).
     2. Botão secundário opaco **`Fazer depois`** (`ContentCellSurface`, `1.dp contentBorder`) — conclui o onboarding imediatamente e abre o app na aba `Remote` sem bloquear nenhum recurso do Modo PC ou atalhos de teclado.
5. **Scanner Universal & Deep Link Nativo (`nuviodesk://pair`):**
   - Um único `QrScannerDialog` (`GlassVariant.CLEAR` na moldura da câmera) aceita automaticamente: (a) URI `nuviodesk://pair?host=...&port=8787&pin=482915&name=...`, (b) JSON legado do Companion e (c) QR/PIN de 6 dígitos da ponte Nuvio HTPC — sem falhar caso o usuário escaneie um pelo outro.
   - Registrar `intent-filter` Android (`VIEW`, `BROWSABLE`, scheme `nuviodesk`, host `pair`) na `MainActivity` para permitir pareamento direto pela câmera nativa do sistema.

---

## 5.21.5 Fase 1 (`v0.17.0`) — Desktop Companion Tauri v2 em 2 Colunas + Gaveta `Avançado` (`desktop/ui/`)

### 1. Anatomia da Janela Nativa Compacta (`780 × 540px`, Zero Poluição Técnica)

1. **Header Flutuante Liquid Glass (`glass-header`, `border-radius: 18px`):**
   - **Esquerda:** ícone da marca `36×36px` + título **`Nuvio DeskRemote`** (`15px` Bold) e subtítulo `Tauri v2 • Companion Desktop`.
   - **Direita:** badges de saúde em tempo real **`● Servidor Ativo`** (`statusOnline`) e **`Ponte Nuvio OK`** (ou `Atenção: Nuvio fechado` em `statusWarning`), botão de versão **`v0.17.0`** (sincronizado dinamicamente com `package.json` / Tauri, nunca hardcoded `'0.15.0'`), seletor `EN | PT-BR` e controles de bandeja (`Minimizar p/ bandeja`).
2. **Corpo Principal em 2 Colunas Iguais/Balanceadas (`grid-template-columns: 1fr 1.08fr; gap: 14px` — 100% opaco):**
   - **Coluna Esquerda — Card `PAREAMENTO RÁPIDO (QR + PIN)` (`ContentCardSurface`, `18px` radius):**
     - Cabeçalho `PAREAMENTO RÁPIDO (QR + PIN)` + badge tabular `Expira em 01:48`.
     - Bloco horizontal com **QR Code (`124 × 124px`, fundo branco `#FFFFFF`, `12px` radius)** codificando a URI universal `nuviodesk://pair?...` ao lado do **PIN de 6 dígitos em destaque (`482 915`, `28px` ExtraBold `tabular-nums`)**, legenda `PIN de 6 dígitos (LAN) • Escaneie no app Android` e trilha fina de progresso `120s`.
     - Botão de largura total em **película translúcida Liquid Glass v3.2** **`Gerar novo código`** (`min-height: 42px`, zero roxo chapado).
   - **Coluna Direita — Card `DISPOSITIVOS & CONTROLES` (`ContentCardSurface`, `18px` radius):**
     - Seção **`DISPOSITIVOS PAREADOS`** com contador (`1 celular`) e lista de células opacas (`ContentCellSurface`, `14px` radius):
       - Nome do aparelho (`● Smartphone da Sala • Conectado`), sub-linha tabular (`Wi-Fi local (2 ms)`) e **botão obrigatório `Revogar`** (`min-height: 34px` dentro de zona clicável espaçada, `12px` radius) à direita de cada dispositivo pareado.
       - Estado vazio: `Nenhum celular pareado. Escaneie o QR Code ao lado para começar.`
     - Seção de switches rápidos (`ContentCellSurface`, switches com cápsula lente v3.2):
       1. **`Iniciar com o sistema`** (`Inicia minimizado na bandeja ao entrar`).
       2. **`Acesso Remoto (fora de casa)`** (desligado por padrão; quando ativado, expande célula copiável com URL Cloudflare + aviso `LAN_ONLY`).
3. **Rodapé — Gaveta Recolhida `Avançado` (`<details class="opaque-card advanced-drawer">`, fechada por padrão):**
   - Cabeçalho clicável `Avançado` (`IP local, portas 8787/47321, caminho do Nuvio HTPC e diagnóstico` + chevron `▾`).
   - Ao expandir, exibe em grade compacta opaca:
     - `Rede Local`: `IP Wi-Fi: 192.0.2.10` • `Companion: Porta 8787` • `Ponte Nuvio: Porta 47321` (+ botão `Abrir Nuvio` caso o HTPC não esteja rodando);
     - `Caminho do Nuvio HTPC`: `Detecção automática` + botão `Procurar…`;
     - `Manutenção`: botão `Reiniciar servidor` e botão `Verificar atualização`.

---

## 5.21.6 Especificação Consolidada das Fases 2 e 3 (`v0.18.0` → `v1.0.0`)

As regras abaixo já ficam travadas nesta especificação para guiar os mockups dedicados e a implementação incremental das Fases 2 e 3:

### 1. Fase 2 (`v0.18.0`) — Screen Share Paisagem 6 Botões + Popover `4×2`, Retrato Limpo & Trackpad Tier Ouro

1. **Aba `Tela` em Paisagem (`ScreenShareScreen.kt` + `ScreenShareToolbar.kt` — Prancha 06):**
   - **Remover `ScreenShareRadialDock.kt`** (elimina a colisão com a faixa de rolagem direita e animações mortas).
   - **Regra Óptica de Vídeo (`GlassVariant.CLEAR`):** todos os controles flutuantes sobre o stream usam `GlassVariant.CLEAR` (nunca desenham `underlayLayer` opaca por trás) com **`+35%` de scrim escuro** quando `isBackdropLight == true` e sombra de texto para leitura `>= 4.5:1` sobre janelas brancas do Windows.
   - **Barra Inferior Fixa Minimalista (`GlassVariant.CLEAR`, `NuvioRadius.xl = 24.dp`, auto-hide ao interagir, `>= 48.dp` por alvo):**
     - **6 controles sem duplicatas:**
       1. **`▾`** (recolhe a barra para pílula mínima discreta de 1 toque na base central);
       2. **`● 1080p • <Monitor Real>`** (usa o nome real vindo do servidor Windows, ex.: `1080p • LG TV` ou `1080p • Monitor 1`, com **`TabularMeta` `tnum`**; toque abre seletor rápido de monitor e qualidade);
       3. **`[ Toque | Cursor ]`** (`LiquidSegmentedControl` compacto com seleção translúcida v3.2 — zero branco/roxo chapado — alternando toque direto vs. cursor relativo `sendMouseMove`);
       4. **`Áudio`** (liga/desliga áudio do PC no celular, destacando com película translúcida `ctaBgTop/Bottom` + borda especular quando ativo);
       5. **`Teclado`** (abre teclado remoto do PC);
       6. **`Mais` (`•••`)** (abre/fecha o Popover `4×2` ancorado logo acima da barra).
   - **Popover Compacto `4 × 2` (`Mais` — `GlassVariant.CLEAR` elevado, `NuvioRadius.xl = 24.dp`, 8 ações sem repetir a barra inferior, tiles `NuvioRadius.md = 14.dp`, `>= 48.dp` por tile):**
     - **Linha 1:** `Clique Dir.` · `Arrastar` · `Colar` · `Copiar`
     - **Linha 2:** `Alt+Tab` · `F11` · `Silenciar PC` · `Cast TV`
     - **Estados de toggle nos tiles:** `Arrastar`, `Silenciar PC` e `Cast TV` exibem película translúcida ativa (`ctaBgTop/Bottom` + borda `ctaBorder`) quando ligados.
   - **Borda Direita 100% Livre + Topo Paisagem:**
     - Faixa de rolagem vertical dedicada na extremidade direita (`30.dp` visual dentro de zona `48.dp`, rótulo discreto `ROLAR`) **100% desobstruída** de ponta a ponta (zero botões sobrepostos na margem direita).
     - No topo: à esquerda, pílulas `GlassVariant.CLEAR` **`↺ 1.5x • Resetar`** (`TabularMeta` `tnum`) e **`Seguir cursor`** (visíveis somente quando `zoom > 1.01f`, com easing suave e compatíveis com scroll de 2 dedos); à direita (respeitando margem de segurança da faixa de rolagem), botão circular **`Sair da tela cheia`** (`36.dp` visual em hitbox `48.dp`).
2. **Aba `Tela` em Retrato (`ScreenSharePortrait.kt` — Prancha 04):**
   - **Camada 100% opaca** nos cards de conteúdo (vidro apenas na `NuvioGlassTopBar` com indicador de monitor ativo e no `NuvioGlassDock` inferior).
   - **Card Superior de Preview (`ContentCardSurface`, `NuvioRadius.lg = 18.dp`):** cabeçalho com nome real do monitor (`Desktop Windows • Monitor 1`) + badge opaco **`AO VIVO • 1080p 60fps`** (`TabularMeta` `tnum`, `NuvioRadius.xs = 8.dp`) + viewport `16:9` (`NuvioRadius.md = 14.dp`).
   - **`TvCastActiveBanner` (condicional):** preservado como card 100% opaco entre o preview e o card de ações quando `castState.status == running`.
   - **Card de 4 Ações Diretas (`ContentCardSurface`, `NuvioRadius.lg = 18.dp`, grade `2 × 2` de células opacas `NuvioRadius.md = 14.dp`, `>= 48.dp` cada):**
     1. **`Tela Cheia`** (CTA translúcido v3.2 — abre o modo Paisagem);
     2. **`Som no Celular`** (toggle de áudio do PC no celular);
     3. **`TV Cast`** (abre `TvCastSheetDialog`; mostra badge `TV Ativa` quando transmitindo);
     4. **`Mais`** (abre folha flutuante `GlassVariant.REGULAR`, `NuvioRadius.xl = 24.dp`, com **`Mixer de Áudio`**, **`Escuta Privada`** e **`Energia do PC`**).
3. **Aba `Trackpad` (`TrackpadScreen.kt` — Prancha 04 + Guardrail Tier Ouro):**
   - **Top Bar (`NuvioGlassTopBar`):** preserva status de rede `tnum` à esquerda e ações rápidas **`Alt+Tab`** e **`Cortina`** à direita (`>= 48.dp`, sem duplicar abaixo).
   - **Card `Velocidade do Cursor` (`ContentCardSurface`, `NuvioRadius.lg = 18.dp`, 100% opaco):** slider `NuvioGlassSlider` com lente 3D + valor `1.6x` (`TabularMeta` `tnum`) e presets rápidos (`1.0x`, `1.8x`, `2.5x`, `3.5x`).
   - **Área Tátil + Faixa `ROLAR` (`TrackpadSurface`, `NuvioRadius.lg = 18.dp`, 100% opaca):** superfície ampla com grade de pontos sutil e faixa vertical dedicada `ROLAR` (`48.dp`, posicionada à direita por padrão ou à esquerda no Modo Canhoto).
   - **Botões de Clique (`NuvioRadius.md = 14.dp`, `>= 48.dp`, 100% opacos):** linha simétrica `Clique Esquerdo` e `Clique Direito`.
   - **Barra Inferior de Atalhos Rápidos do PC — Tier Ouro (`ContentCardSurface`, `NuvioRadius.lg = 18.dp`, 4 botões `>= 48.dp` sem truncamento em `360.dp`):**
     1. **`Teclado`** (destaque translúcido v3.2 — abre teclado remoto do PC);
     2. **`Saída Áudio`** (alternância 1 toque HDMI / Headset, exibindo estado atual);
     3. **`Tela Win+P`** (alterna modo de projeção do Windows);
     4. **`Janelas`** (abre seletor/visão de janelas e apps do PC).
   - **Mockups Auditados da Fase 2 (`ui/mockups/`):**
     - `mockup-v32-screen-landscape-dark.png` / `mockup-v32-screen-landscape-light.png` (`800×360` @2x — barra 6 botões + Popover `4×2` + pílulas de zoom + faixa `ROLAR` livre);
     - `mockup-v32-screen-portrait-dark.png` / `mockup-v32-screen-portrait-light.png` (`360×800` @2x — preview `16:9` + `AO VIVO • 1080p 60fps` + 4 ações diretas);
     - `mockup-v32-trackpad-tierouro-dark.png` / `mockup-v32-trackpad-tierouro-light.png` (`360×800` @2x — `Alt+Tab`/`Cortina` no topo + `Velocidade do Cursor` + trackpad/scroll + cliques + barra Tier Ouro).

### 2. Fase 3 (`v0.19.0` → `v1.0.0`) — Remote/Cinema OLED, Catálogo Responsivo & `Curiosidades` (Watch-along PT-BR)

1. **Aba `Remote` & `Modo Cinema OLED` (`RemoteScreen.kt`, `CinemaDarkScreen.kt` — Prancha 02 + Guardrails):**
   - No `Remote`: manter satélites **`Voltar`**, **`Início`**, **`Cinema`** e toggle **`[ D-Pad | Gestos ]`**; D-Pad Frosted no Tema Claro.
   - No **`Modo Cinema OLED` (`#000000` absoluto, zero vidro, `NuvioGlassDock` oculto):**
     - **Ocultar `NuvioGlassDock` inferior** (tela 100% dedicada ao escuro da sala; nenhum reflexo ou camada translúcida);
     - **Topo mínimo (`>= 48.dp` por alvo):** à esquerda botão `Sair` (`RoundedCornerShape(NuvioRadius.pill)`, contorno `rgba(255,255,255,0.22)`); à direita chips `Legendas` e `Áudio` (abrem os respectivos sheets sobre fundo escuro mínimo ou acionam tecla `S`/`A` quando ponte offline);
     - **Linha discreta de mídia:** `Título • 36:07 / 2:46:00` com `TabularMeta` (`tnum`) centralizada logo abaixo do topo + `Termina às HH:mm` opcional em luminância reduzida;
     - **Pad gestual central pontilhado (`NuvioRadius.xl = 24.dp`, `Modifier.weight(1f)`):** matriz de pontos de baixíssima luminância (`rgba(255,255,255,0.08)`), toque simples = `Play/Pause`, arraste horizontal = `−10s / +10s`, arraste vertical = volume, segurar 1s = sair;
     - **Controles táteis diretos (`>= 48.dp`):** linha centralizada com `−10s`, `Play/Pause` (botão circular `64.dp`, contorno sutil `#FFFFFF` baixa luminância, sem brilho excessivo) e `+10s`;
     - **Base limpa (1 única barra fina de progresso):** barra de `3.dp` (`NuvioRadius.pill`) com tempo atual à esquerda e duração total à direita (`TabularMeta` `tnum`). **Proibido** adicionar 2º slider de volume/brilho ou exibir o dock inferior.
2. **Aba `Apps > Assistir` (`AppsWatchTab.kt` — Prancha 03 + Guardrail):**
   - **Grade `Biblioteca` responsiva (`BoxWithConstraints`):** **`3 colunas`** quando `maxWidth <= 390.dp` (padrão de celular `360–390.dp`) e **`4 colunas`** quando `maxWidth >= 420.dp` (celulares grandes/tablets), espaçamento horizontal `8.dp` e vertical `10.dp`;
   - **Cards 100% opacos (`ContentCardSurface`, `NuvioRadius.lg = 18.dp`, pôster `2:3` com `NuvioRadius.sm = 12.dp`):** zero vidro em listas/pôsteres; título em até 2 linhas (`KeyLabelCompact`) + ano/tipo (`KeyShortcutBadge`), com menu contextual via toque longo (ou botão `•••` discreto no canto do pôster sem comprimir o título em 3 colunas);
   - **`Continuar Assistindo` (100% opaco):** carrossel horizontal `16:9` (`NuvioRadius.lg = 18.dp`) com barra de progresso na base do thumbnail;
   - **`AppsPersistentMiniPlayer` (100% opaco):** barra compacta fixa acima do `NuvioGlassDock` com pôster `36×36.dp`, título + tempo restante (`TabularMeta`) e controles `Play/Pause` / `Abrir Player` (`>= 48.dp`).
3. **`Curiosidades` (`Watch-along PT-BR` no Player Ativo — `PlayerNowPlayingDock.kt` + `PlayerTriviaSheet.kt` — Prancha 09 + Guardrails):**
   - **Escopo estrito Modo Nuvio:** **proibido** adicionar `TopAppBar` `← Nuvio DeskRemote` ou botão `Cast` no topo. Permanece dentro da aba `Remote` (contexto `Player`) com `NuvioGlassTopBar` padrão (`[ Navegar | ● Player | Teclado ]`).
   - **Ponto de Entrada no `PlayerNowPlayingDock` expandido (somente para filmes/séries com metadados ativos):**
     - O chip **`1x • Timer`** (`>= 48.dp` de hitbox, visual `28.dp` pill com `TabularMeta`) sobe para o canto direito do cabeçalho do card `Now Playing`;
     - A linha inferior de 4 ações passa a exibir **`Legendas` · `Áudio` · `Fontes` · `Curiosidades`** (ícone sparkles `AutoAwesome`, pílula translúcida v3.2 com destaque suave quando aberta, `>= 48.dp`).
   - **Folha Flutuante `PlayerTriviaSheet` (`GlassVariant.REGULAR`, `NuvioRadius.xl = 24.dp`, alça `36×4.dp`):**
     - **Header:** micro-título `CURIOSIDADES`, badges `● Sem spoilers` (`statusOnlineOnCell` / `statusOnline`, `NuvioRadius.xs = 8.dp`) e `PT-BR` (idioma ativo), título do filme/episódio, contador `4 de 14 até agora • Wikipedia / Wikidata PT-BR` (`TabularMeta`) e botão `Fechar` (`48×48.dp`).
     - **Seção `ELENCO EM CENA` (100% opaca):** linha horizontal rolável de atores/personagens que já entraram em cena até o minuto atual (avatar circular `56.dp`, nome do personagem em `KeyLabelCompact` Bold e ator em `KeyShortcutBadge` `textSecondary`).
     - **Seção `ATÉ AGORA` (100% opaca):** lista vertical de cartões `ContentCellSurface` (`NuvioRadius.md = 14.dp`) em ordem cronológica reversa (`35:40`, `24:15`, `11:05`), cada um com tag semântica (`BASTIDORES`, `TRILHA SONORA`, `PRODUÇÃO` + timestamp `tnum`) e texto em português (via Wikidata/Wikipedia PT-BR ou tradução local ML Kit On-Device sem spoilers futuros).
     - **Estados Obrigatórios:** `Carregando curiosidades…`, `Populado até o minuto atual`, `Início do filme (nenhuma curiosidade liberada ainda para evitar spoilers)` e `Sem curiosidades disponíveis para este título`.
   - **Mockups Auditados da Fase 3 (`ui/mockups/`):**
     - `mockup-v32-cinema-oled.png` (`360×800` @2x — Modo Cinema OLED `#000000` absoluto, zero vidro, sem dock inferior, `Sair` + `Legendas`/`Áudio`, pad pontilhado, `-10s`/`Play-Pause`/`+10s`, 1 única barra de progresso);
     - `mockup-v32-apps-watch-dark.png` / `mockup-v32-apps-watch-light.png` (`360×800` @2x — `Apps > Assistir` com grade `Biblioteca` responsiva em 3 colunas opacas + `Continuar Assistindo` + `AppsPersistentMiniPlayer` opaco);
     - `mockup-v32-curiosidades-dark.png` / `mockup-v32-curiosidades-light.png` (`360×800` @2x — `Remote` contexto `Player` com `NuvioGlassTopBar` padrão + `1x • Timer` no header do `Now Playing` + `PlayerTriviaSheet` em `GlassVariant.REGULAR` com `● Sem spoilers`, `PT-BR`, `Elenco em cena` e `Até agora`).
