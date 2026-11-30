# Nuvio DeskRemote — Seções 5.7 a 5.10: Onboarding Android, Responsividade, Companion Windows (Tauri v2) e Ícones

> [← Índice Principal (DESIGN-SPEC.md)](../DESIGN-SPEC.md) · [← Anterior: 5.1–5.6 Abas Base](01-android-core-tabs.md) · [Próximo: 5.11–5.12 Auto-Update & Alinhamento v0.5.3 →](03-auto-update-e-alinhamento-v053.md)

---

### 5.7 Fluxo de Primeiro Acesso (`OnboardingScreen` — Android, Sem IP Fixo)

Quando o usuário abre o aplicativo Android pela primeira vez ou sem computador salvo/pareado (`savedHost.isBlank() && !pairing.isPaired()`), o app exibe o estado inicial de **Primeiro Acesso (`OnboardingScreen`)** voltado ao consumidor final, sem qualquer IP pessoal pré-configurado:

- **Regra de Camada Liquid Glass:** apenas a pílula superior `NuvioGlassTopBar` (status `"Primeiro acesso • Wi-Fi"` à esquerda e selo `"Nuvio DeskRemote"` à direita) e o dock inferior usam `GlassVariant.REGULAR`. Todos os cartões de descoberta, botões e campos de fallback usam superfícies 100% opacas (`ContentCardSurface` e `ContentCellSurface`, **zero vidro em cards**).
- **1. Descoberta Automática na Rede Wi-Fi (`UDP Discovery`):**
  - Cartão opaco estruturado (`ContentCardSurface`) com cabeçalho `"1. DESCOBERTA AUTOMÁTICA NO WI-FI"` e indicador de varredura local.
  - **Quando um computador é encontrado via broadcast UDP:** exibe célula opaca (`ContentCellSurface`, `minHeight = 56.dp`) com ícone de rede/PC, nome do computador (`"DESKTOP-SALA"`), endereço IP na rede local (`"192.0.2.10 • Companion pronto"` — valor de exemplo) e botão primário de 1 toque **`"Conectar e Parear"`** (`minWidth >= 48.dp, minHeight = 48.dp`, visual `38.dp`).
  - **Ação de atualização:** botão **`"Buscar computadores novamente no Wi-Fi"`** (`minHeight = 48.dp`, visual `34.dp` em `ContentCellSurface`).
- **2. Ação Principal em Destaque — `"Escanear QR Code do PC"`:**
  - Cartão opaco com instrução direta (`"Aponte a câmera para o QR Code exibido na janela do Nuvio DeskRemote Companion no Windows"`) e botão de destaque em largura total **`"Escanear QR Code do PC"`** (`minHeight = 48.dp`, visual `42.dp` com preenchimento primário de alto contraste), que abre o `QrScannerDialog` existente e pareia o Companion (`8787`) e a Ponte Nuvio (`47321`) em uma única leitura.
- **3. Opção Discreta de Fallback — `"Digitar endereço IP manualmente"`:**
  - Cartão opaco discreto na base (`ContentCardSurface`) sem qualquer IP fixo preenchido:
    - Campo estruturado `HostInputBox` (`value = ""`, `placeholder = "Digitar endereço IP (ex.: 192.0.2.10)"`, altura visual `38.dp` dentro de área tátil `48.dp`) + botão **`"Usar IP"`** (`minHeight = 48.dp`).
    - Linha auxiliar com botões **`"Digitar PIN (6 dígitos)"`** (abre `PairPinDialog`) e **`"Acordar PC (WoL)"`** (`minHeight = 48.dp`).

---

### 5.8 Especificação de Responsividade Android (Múltiplas Proporções e Acessibilidade)

Para garantir ergonomia, legibilidade sem truncamento (`...`) e alvos mínimos de toque (`>= 48.dp × 48.dp`) em telas estreitas (`320.dp–360.dp`), proporções alongadas (`18:9`, `20:9`, `21:9`), janelas divididas e fontes grandes de acessibilidade (`fontScale >= 1.15f`):

#### 5.8.1 `RemoteScreen.kt`: Escala Bidimensional do Cockpit (`computeCockpitMetrics`)
- **Diagnóstico:** a implementação anterior de `computeCockpitMetrics(maxHeight: Dp, isPlayer: Boolean)` avaliava apenas `maxHeight < 470.dp`, mantendo `rockerWidth = 50.dp`, `dpadDiameter = 186.dp` e `paddingHorizontal = 16.dp` mesmo em telas estreitas (`320.dp–359.dp`), o que comprimia a linha `[Rocker Volume] + [D-Pad] + [Rocker Canal]`.
- **Assinatura e Métricas Obrigatórias:**
  ```kotlin
  private data class RemoteCockpitMetrics(
      val horizontalPadding: Dp,
      val rockerWidth: Dp,
      val rockerHeight: Dp,
      val dpadDiameter: Dp,
      val centerOkSize: Dp,
      val satelliteSize: Dp,
      val sideGap: Dp,
  )
  ```
- **Tabela de Breakpoints (`maxWidth` + `maxHeight` + `fontScale`):**

| Classe Responsiva | Condição (`BoxWithConstraints` + `LocalDensity`) | `horizontalPadding` | `rockerWidth` | `rockerHeight` | `dpadDiameter` (com clamp horizontal) | `centerOkSize` | `satelliteSize` (visual / hitbox) | `sideGap` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`CompactNarrow`** | `maxWidth < 345.dp` **ou** `maxHeight < 430.dp` | `8.dp` | `48.dp` | `144.dp` (3 zonas `48×48.dp`) | `minOf(156.dp, maxWidth - 128.dp).coerceAtLeast(156.dp)` | `48.dp` | `36.dp` visual em `48×48.dp` | `4.dp` |
| **`CompactStandard`** | `maxWidth in 345.dp..375.dp` **ou** `maxHeight in 430.dp..490.dp` **ou** `isPlayer` **ou** `isSheetExpanded` **ou** `fontScale >= 1.20f` | `14.dp` | `48.dp` (`<360.dp`) / `50.dp` (`>=360.dp`) | `148.dp` (`Player`) / `156.dp` (`Navegar`) | `minOf(if (isPlayer) 160.dp else 166.dp, maxWidth - (horizontalPadding * 2) - (rockerWidth * 2) - 16.dp)` | `48.dp` (`Player`) / `52.dp` (`Navegar`) | `38.dp` visual em `48×48.dp` | `6.dp` (`Player`) / `8.dp` |
| **`ExpandedComfort`** | `maxWidth > 375.dp` **e** `maxHeight > 490.dp` **e** `!isPlayer` **e** `!isSheetExpanded` | `16.dp` | `52.dp` | `170.dp` | `186.dp` | `64.dp` | `42.dp` visual em `48×48.dp` | `12.dp` |

- **Invariantes de Acessibilidade no Cockpit:**
  1. **Folga horizontal mínima garantida:** `dpadDiameter` nunca ultrapassa `maxWidth - (horizontalPadding * 2) - (rockerWidth * 2) - 16.dp` (`>= 8.dp` de respiro entre cada Rocker e o anel do D-Pad).
  2. **Alvos táteis `>= 48.dp × 48.dp` sem sobreposição:** mesmo no menor breakpoint (`CompactNarrow`, `rockerHeight = 144.dp` e `dpadDiameter = 156.dp`), cada um dos 3 segmentos do Rocker (`+`, `Mudo/CH`, `−`), os 4 botões direcionais (`up`, `down`, `left`, `right`) e o botão central `OK` mantêm área de toque estrita de `48.dp × 48.dp` com separação física sem interseção de hitboxes.

#### 5.8.2 `TrackpadScreen.kt`: Comportamento Responsivo dos 4 Chips de Topo (`TrackpadQuickActions`)
- **Diagnóstico:** os 4 chips (`Teclado`, `Arrastar`, `Mudo PC`, `Apagar tela`) em uma única linha de 4 colunas truncam com reticências (`"Apagar t..."`) quando `maxWidth < 360.dp` ou quando o usuário ativa fonte grande no Android (`fontScale >= 1.15f`).
- **Regras Responsivas em 3 Níveis (`BoxWithConstraints` em `TrackpadQuickActions`):**

| Modo | Condição | Layout da Grade | Ícone + Tipografia | Rótulos Exibidos (Zero Truncamento) | Ajuste Automático de Altura Vertical |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. `Standard4Col`** | `maxWidth >= 360.dp` **e** `fontScale < 1.15f` | `1 linha × 4 colunas` (`gap = 6.dp`, visual `44.dp`, hitbox `48.dp`) | Ícone `16.dp` acima + `12.sp` (`KeyLabelCompact`) | `Teclado` · `Arrastar` (ou `Soltar`) · `Mudo PC` · `Apagar tela` | Padrão (`>= 52%` da tela para a superfície tátil). |
| **2. `Compact4Col`** | `maxWidth in 328.dp..359.dp` **e** `fontScale < 1.25f` | `1 linha × 4 colunas` (`gap = 4.dp`, visual `42.dp`, hitbox `48.dp`) | Ícone `15.dp` acima + `11.sp` (`letterSpacing = -0.01.em`) | `Teclado` · `Arrastar` (ou `Soltar`) · `Mudo` · `Tela Off` | Mantém 1 linha para preservar 100% da altura da área tátil sem cortar texto. |
| **3. `AccessibleGrid2x2`** | `maxWidth < 328.dp` **ou** `fontScale >= 1.25f` | **Quebra limpa em grade `2×2`** (`2 linhas × 2 colunas`, `gap = 6.dp`, visual `38.dp`, hitbox `48.dp`) | Ícone `16.dp` **ao lado** do texto (layout horizontal em `Row`) + `12.sp` SemiBold | `Teclado` · `Arrastar` (ou `Soltar`) · `Mudo PC` · `Apagar tela` | `TrackpadSensitivityCard` inicia recolhido (`sensitivityExpanded = false`) para garantir que `TrackpadTouchSurface` mantenha `>= 50%` da altura útil. |

---

### 5.9 Janela Desktop Nativa Windows (Tauri v2 / WebView2) — `Nuvio DeskRemote Companion` e Bandeja do Sistema

O servidor Windows deixa de abrir abas no navegador e passa a contar com uma **janela desktop nativa compacta (`Nuvio DeskRemote Companion`)** construída em **Tauri v2 / WebView2**, integrada à **Bandeja do Sistema (System Tray)**.

#### 5.9.1 Diretrizes Visuais e Estrutura da Janela (`780 × 560 px` / Compacta)
- **Liquid Glass Estrito no Desktop (`GlassVariant.REGULAR`):**
  - **Onde aplica vidro:** exclusivamente na barra superior flutuante da janela (`CompanionGlassHeader`) e no menu flutuante da bandeja do sistema (`TrayContextMenu`).
  - **Onde NUNCA aplica vidro:** cartões de pareamento QR/PIN, linhas de status das portas `8787`/`47321`, lista de dispositivos pareados, seletor de caminho do `Nuvio.exe`, switches e caixa de URL do túnel Cloudflare usam superfícies 100% opacas (`ContentCardSurface` `#13161E` no escuro / `#FFFFFF` no claro; `ContentCellSurface` `#191D28` / `#F3F6FB`), garantindo contraste WCAG AA/AAA em tema escuro e tema claro.
- **Cabeçalho Flutuante (`CompanionGlassHeader` — `GlassVariant.REGULAR`):**
  - À esquerda: ícone do app + título **`Nuvio DeskRemote Companion`** + badge `"Windows Nativo"` + LED `"Ativo na Rede Local"`.
  - À direita: controles de janela com área clicável `>= 48 × 48 px` (`Minimizar para a bandeja`, `Reiniciar servidor`, `Fechar para a bandeja`).

#### 5.9.2 Painel Principal: Pareamento Intuitivo (`QR Code + PIN de 6 dígitos`)
- Exibido automaticamente em destaque na coluna esquerda quando nenhum celular está conectado/detectado na sessão ativa (ou quando o usuário aciona `"Parear celular / QR Code"` na bandeja):
  - **QR Code de alta nitidez (`116 × 116 px` sobre base branca `#FFFFFF`)**: codifica o payload local (`nuvio://pair?host=<LAN_IP>&port=8787&pin=<PIN6>`) para pareamento instantâneo em 1 leitura pelo app Android.
  - **PIN de 6 dígitos em destaque (`482 915`)**: tipografia grande tabular (`20–24px Bold`, `letter-spacing: 0.18em`) dentro de célula opaca `ContentCellSurface`.
  - **Contador de validade de `120s`**: badge dinâmico (`"Expira em 01:48 (120s)"`) + barra de progresso regressiva de 120 segundos.
  - **Botão `"Gerar novo código (120s)"`**: hitbox `>= 48 px` (visual `36 px`), invalida o código anterior e gera novo par QR + PIN imediatamente.

#### 5.9.3 Bloco de Status Claro (Companion `8787`, Ponte Nuvio `47321` e IP Wi-Fi)
Cartão opaco (`ContentCardSurface`) com 3 linhas estruturadas (`ContentCellSurface`):
1. **Status do Companion:** LED verde + `"Servidor Companion"` + badge **`"Ativo • Porta 8787"`**.
2. **Status da Ponte Nativa com o Nuvio HTPC (`Porta 47321`):**
   - **Estado Conectado:** LED verde + `"Ponte Nuvio HTPC"` + badge **`"Conectada • Porta 47321"`**.
   - **Estado de Aviso Amigável (quando o Nuvio não está aberto ou precisa de vínculo):** LED âmbar + `"Ponte Nuvio HTPC (Porta 47321)"` + mensagem amigável **`"Nuvio HTPC não está aberto ou aguarda vínculo em Ajustes > Controle pelo celular"`** + botão de ação rápida **`"Abrir Nuvio"`** (`>= 48 px`).
3. **IP da Rede Wi-Fi Atual:** ícone Wi-Fi + **`"IP da rede Wi-Fi: 192.0.2.10"`** (exemplo genérico detectado da interface LAN) + badge `"Rede Local"`.

#### 5.9.4 Lista Opaca de Dispositivos Pareados
Cartão opaco (`ContentCardSurface`) listando os celulares autorizados:
- Cada item (`ContentCellSurface`, `minHeight = 48 px`, **zero vidro**) exibe:
  - Nome do celular (ex.: `"Smartphone Sala"`, `"Android Quarto"`).
  - Último acesso e status (ex.: `"Conectado agora • Wi-Fi local (2 ms)"`, `"Último acesso: ontem às 22:15"`).
  - Botão **`"Revogar"`** em 1 clique (`minWidth = 72 px, minHeight = 48 px`, visual `32 px`), que invalida o token do dispositivo imediatamente.

#### 5.9.5 Controles do Computador (`Nuvio.exe`, Inicialização e Acesso Remoto)
Cartão opaco (`ContentCardSurface`) na coluna direita com 3 controles principais:
1. **Seletor do Caminho do `Nuvio.exe`:**
   - Exibe status `"Detectado automaticamente"` e o caminho configurado (`"%LOCALAPPDATA%\\Programs\\Nuvio\\Nuvio.exe"`) em campo opaco + botão **`"Procurar..."`** (`minHeight = 48 px`, abre seletor nativo de arquivo `.exe` do Windows).
2. **Toggle `"Iniciar com o Windows"`:**
   - Linha interativa (`minHeight = 48 px`) com `NuvioGlassSwitch` (`"Abre silenciosamente na bandeja ao entrar no Windows"`).
3. **Toggle `"Acesso Remoto (fora de casa)"` — Desligado por Padrão:**
   - **Estado padrão (`Desligado / false`):** subtítulo `"Desligado por padrão • Conexão restrita à rede Wi-Fi local"`. Nenhum túnel externo é iniciado sem ação explícita do usuário.
   - **Estado ativo (`Ligado / true`):** inicia o túnel Cloudflare e exibe bloco opaco com:
     - **URL do túnel Cloudflare** (ex.: `https://desk-nuvio.trycloudflare.com`) + botão **`"Copiar URL"`** (`minHeight = 48 px`).
     - **Aviso obrigatório de segurança `LAN_ONLY`:** **`"Segurança: PIN de 6 dígitos e novo pareamento continuam restritos à rede local (LAN_ONLY). Apenas dispositivos já pareados no Wi-Fi podem conectar via túnel."`**

#### 5.9.6 Bandeja do Sistema (`System Tray Context Menu`)
Ao clicar no ícone do **Nuvio DeskRemote** na bandeja do Windows (ao lado do relógio), abre-se um menu de contexto compacto em `GlassVariant.REGULAR` com exatamente 4 ações principais (`minHeight = 48 px` em modo toque/acessibilidade):
1. **`Abrir Nuvio DeskRemote`** — restaura e traz a janela nativa do Companion para o primeiro plano.
2. **`Parear celular / QR Code`** — abre a janela focada diretamente no painel de QR Code + PIN de 6 dígitos (`120s`).
3. **`Reiniciar servidor`** — reinicia o servidor Companion (`8787`) e reconecta a ponte nativa do Nuvio (`47321`).
4. **`Sair`** — encerra o servidor Companion, fecha túneis ativos e remove o ícone da bandeja.

---

### 5.10 Identidade Visual e Opções de Ícone do `Nuvio DeskRemote` (Baseadas no Ícone Oficial do Nuvio)

Partindo diretamente da assinatura visual oficial do **Nuvio** — o **triângulo Play arredondado fluido com camadas/ondas internas em gradiente ciano vibrante (`#22D3EE`) -> azul royal (`#2563EB`) -> índigo (`#4F46E5`) -> violeta/magenta (`#9333EA` / `#D946EF`) e miolo interno escuro (`#101522`)** — foram desenhadas **3 propostas limpas e icônicas** que preservam a identidade imediata da marca Nuvio enquanto comunicam claramente a função de **controle remoto do Nuvio (`Nuvio DeskRemote`)**:

| Opção | Nome do Conceito | Composição Visual (`108×108dp` Android / `256×256px` Windows `.ico`) | Adaptação Bandeja Windows (`16×16` / `24×24px`) & Monocromático Android 13+ |
| :--- | :--- | :--- | :--- |
| **Opção 1 *(Recomendada)*** | **Nuvio Play + Controle Direcional no Núcleo (`D-Pad Core`)** | Mantém 100% a silhueta externa e as ondas fluidas originais do Play do Nuvio (`ciano -> azul -> violeta/magenta` com borda especular Liquid Glass), substituindo o triângulo branco simples dentro do miolo escuro (`#101522`) por um **núcleo de controle remoto**: **4 setas direcionais (chevrons cardinais) brancas nítidas + ponto central luminoso (`OK`)**. | Silhueta do Play fluido do Nuvio com a cruz de 4 pontos/setas e núcleo central em alto contraste + LED de status na bandeja do Windows 11. |
| **Opção 2** | **Nuvio Play + Ondas de Sinal Remoto (`Remote Signal & Tactile Core`)** | O Play arredondado fluido do Nuvio com seu miolo escuro (`#101522`) abrigando um **botão tátil concêntrico de controle (anel + núcleo Play branco)** e, emanando da ponta direita do Play, **2 arcos luminosos de transmissão/sinal remoto** em ciano Liquid Glass. | Play do Nuvio acompanhado do arco duplo de sinal remoto na ponta direita, leitura instantânea em `16px`. |
| **Opção 3** | **Nuvio Play + Cursor/Controle Híbrido (`HTPC + PC Cursor Core`)** | O Play arredondado fluido do Nuvio e seu miolo escuro (`#101522`), onde o elemento branco central assume a geometria de uma **seta de cursor/navegação aerodinâmica com arco tátil**, unindo a marca Nuvio ao controle remoto de HTPC e PC em uma única forma limpa, sem ícones extras ao redor. | Play do Nuvio com o recorte interno em formato de seta de cursor/navegação de alto contraste. |

#### Regras Técnicas de Exportação do Ícone Escolhido
1. **Android Adaptive Icon (`mipmap-anydpi-v26`):**
   - `ic_launcher_background.xml`: fundo escuro profundo (`#080B14 -> #0F172A`) com leve brilho atmosférico ciano/violeta (ou variante clara/transparente no `.ico` desktop).
   - `ic_launcher_foreground.xml`: o Play fluido do Nuvio com ondas em camadas (`clip-path` na silhueta arredondada) e miolo escuro `#101522` contido dentro da **Safe Zone central de `66×66dp`** (em viewport `108×108dp`), garantindo zero corte em máscaras circular, squircle ou gota.
   - `ic_launcher_monochrome.xml`: silhueta do Play do Nuvio com o miolo recortado e o símbolo interno de controle remoto em traço único (`#FFFFFF`) para *Themed Icons* do Android 13+.
2. **Windows Executável e Bandeja (`Tauri v2 icons/`):**
   - `icon.ico` multi-resolução (`256×256`, `128×128`, `64×64`, `48×48`, `32×32`, `16×16 px`) podendo usar o glifo Play recortado direto (como no `htpc_logo_glyph.png` / `nuvio_app_icon.png`) ou sobre base squircle escura.
   - `tray-icon.png` / `tray-icon.ico` (`16×16` e `24×24` @1x/@2x): glifo Nuvio Play de alto contraste com o núcleo de controle remoto simplificado para nitidez máxima na barra de tarefas do Windows 11.

