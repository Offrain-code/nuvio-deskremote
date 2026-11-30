# Nuvio DeskRemote — Seções 5.1 a 5.6: Navegação Global e 5 Abas Base (Modo Nuvio, Modo PC e Ajustes)

> [← Índice Principal (DESIGN-SPEC.md)](../DESIGN-SPEC.md) · [Próximo: 5.7–5.10 Onboarding, Responsividade, Desktop & Ícones →](02-onboarding-responsividade-desktop-icones.md)

---

## 5. Especificação Detalhada das 5 Abas (Modo Nuvio & Modo PC)

### 5.1 Navegação Global e Topo Flutuante

- **Pílula Superior (`NuvioGlassTopBar`):** altura visual concêntrica **`48.dp`**, `GlassVariant.REGULAR`, formato cápsula `RoundedCornerShape(999.dp)` (`paddingStart = 14.dp, paddingEnd = 6.dp`). Pílulas internas têm altura visual **`36.dp`** (respiro concêntrico uniforme de `6.dp` acima, abaixo e à direita) dentro de zona clicável **`>= 48.dp`**:
  - **Esquerda (`minHeight = 48.dp`):** LED de status + texto amigável (`"Casa (Wi-Fi) • 2 ms"`, `"Remoto • 18 ms"`, `"Conectando…"`, `"Sem conexão"`, `"Toque para conectar"`).
  - **Direita:**
    - Em `Remote` (**Modo Nuvio**): chave segmentada **`[ Navegar | Player | Teclado ]`** com trilha visual **`36.dp`** (`slider` **`32.dp`**) e botões estendidos para **`48.dp`**.
    - Em `Apps` (**Modo Nuvio**): selo neutro discreto **`Modo Nuvio`** (`34.dp`).
    - Em `Trackpad` (**Modo PC**): botões compactos **`Alt+Tab`** + **`Cortina`** (`36.dp` visual dentro de hitbox **`48.dp`**).
    - Em `Tela` janela (**Modo PC**): seletor **`PC 1 | TV 2`** (`36.dp` visual dentro de hitbox **`48.dp`**).
    - Em `Ajustes`: selo neutro **`Pareamento ativo`** (`34.dp`).
- **Dock Inferior de 5 Abas (`NuvioGlassDock`):** cápsula flutuante `GlassVariant.REGULAR`, altura visual **`56.dp`**, `paddingHorizontal = 5.dp`, pílula ativa visual **`44.dp`** (`6.dp` de respiro concêntrico vertical) e slots clicáveis **`weight(1f) × 48.dp`**:
  1. `Remote` (ícone controle) — Modo Nuvio
  2. `Trackpad` (ícone touchpad) — Modo PC *(renomeado de `Mouse`)*
  3. `Tela` (ícone monitor) — Modo PC
  4. `Apps` (ícone grade) — Modo Nuvio
  5. `Ajustes` (ícone engrenagem) — Sistema do App

---

### 5.2 Aba 1: `Remote` (Modo Nuvio HTPC v1.16.1)

Calibrada para caber integralmente em `360.dp × 800.dp` sem rolagem na visão padrão.

#### Zona Central: Cockpit Siri Remote (Vidro `REGULAR`)
- **Satélites superiores (2 botões circulares `42.dp × 42.dp` visuais centralizados em hitbox `48.dp × 48.dp`, `38.dp` com gaveta aberta):** alinhados verticalmente exatamente sobre o centro dos rockers `Volume` e `Canal` (`paddingHorizontal = 1.dp`).
  - Esquerda: `Voltar` (`nav: back` / `Backspace`)
  - Direita: `Início` (`key: H`)
- **Eixo Central (`Row`, largura útil `336.dp`):**
  - **Rocker Esquerdo `Volume` (`50.dp × 170.dp`, `158.dp` compacto, cápsula `25.dp`):**
    - `+` (`key: Up` no Nuvio / `VolumeUp` físico): área tátil `50.dp × 52.dp` (`48.dp` compacto)
    - Separador simétrico `24.dp` acima e abaixo + `Mudo` (`key: M`, visual `36.dp` / `32.dp` compacto, área tátil **`50.dp × 48.dp`**)
    - `−` (`key: Down`): área tátil `50.dp × 52.dp` (`48.dp` compacto)
  - **D-Pad Óptico Circular (`186.dp × 186.dp`, `168.dp` compacto):**
    - Anel externo em vidro `REGULAR` com reflexo especular diagonal e entalhes cardinais sutis (`up`, `down`, `left`, `right`, áreas de `48.dp × 48.dp` sem sobreposição com OK, hold-to-repeat `340ms` + `115ms`).
    - Botão central **`OK`** (`68.dp × 68.dp`, `56.dp` compacto, `nav: ok` / `Enter`) elevado em camada interna de vidro sem duplicar blur pesado.
  - **Rocker Direito `Canal` (`50.dp × 170.dp`, `158.dp` compacto, cápsula `25.dp`, geometria idêntica ao esquerdo):**
    - `▲` (`key: PageUp`): área tátil `50.dp × 52.dp` (`48.dp` compacto)
    - Separador simétrico `24.dp` acima e abaixo + rótulo central **`CH`**
    - `▼` (`key: PageDown`): área tátil `50.dp × 52.dp` (`48.dp` compacto)
- **Satélites inferiores (2 botões circulares `42.dp × 42.dp` visuais em hitbox `48.dp × 48.dp`, alinhados no eixo dos rockers):**
  - Esquerda: `Detalhes` (`key: I`)
  - Direita: `Tela Cheia` (`key: F11`)

#### Zona Inferior: `DynamicContextDock` (Folha Flutuante Vidro `REGULAR`)
Usa `morphEnter` / `morphExit` (`0.98 -> 1 + fade`, `250–400ms`). Conteúdo interno usa células estruturadas sem vidro aninhado, mantendo altura visual enxuta (`34–42.dp`) dentro de hitboxes `48.dp`.

1. **Estado A — `Navegar` (`HOME` / `DETAIL`):**
   - **Alça de expansão (`minHeight = 48.dp`):** `"ACESSO RÁPIDO"` / grabber / `"Todos"` (`expandido: "CENTRAL DO NUVIO"` / `"Recolher"`). Aceita toque ou arraste vertical (`±26.dp`).
   - **Compacto:** 4 botões circulares **`42.dp × 42.dp`** visuais + rótulo abaixo (hitbox `54.dp × 58.dp`): `Busca` (`search`), `Biblioteca` (`library`), `YouTube` (`youtube`), `Live TV` (`live`).
   - **Gaveta Expandida:**
     - **Grade 2×4 (8 módulos Nuvio, células `48.dp` sem vidro aninhado):** `Busca (S)`, `Biblioteca (L)`, `Descobrir (D)`, `YouTube (Y)`, `Música (U)`, `Live TV (V)`, `Jogos (G)`, `Agenda (C)`.
     - **Ação de saída + Barra de Cores TV (`minHeight = 48.dp` hitbox):** pílula `Sair da tela atual` (`38.dp` visual) + 4 pílulas cromáticas TV (`Verm.` -> `S`, `Verde` -> `L`, `Amar.` -> `C`, `Azul` -> `G`, `36.dp` visuais) todas com hitbox **`>= 48.dp`**.
     - **Zero botões de PC** (`Foco PC`, `Mudo PC`, `Apagar`) e **zero botão `Ajustes`**.
2. **Estado B — `Player` (`PLAYER` Nativo via Ponte `PhoneRemote` + fallback `mpv` — Fase 1):**
   - **Adaptação do Cockpit Superior em `360×800dp`:** quando o `DynamicContextDock` está no estado `Player` (ou `Gaveta`), o cockpit superior usa a disposição compacta de 3 colunas (`Voltar` + `Rocker Volume 150.dp` + `Detalhes` à esquerda; `D-Pad 164.dp` ao centro; `Início` + `Rocker Canal 150.dp` + `Tela Cheia` à direita), preservando os 4 satélites com hitbox `48.dp × 48.dp` sem comprimir a folha do Player.
   - **B.1 — Modo Filme / Série (`kind != "music"`):**
     - **Cabeçalho e Ações Dinâmicas de Segmento (`minHeight = 48.dp`):**
       - À esquerda: indicador lavanda `"PLAYER NUVIO"`.
       - À direita: botões contextuais dinâmicos exibidos apenas quando ativos no stream:
         - **`Pular intro`** (`Pular intro` / `Pular recap` / `Pular créditos`, visual `32.dp`, hitbox **`>= 48.dp`**).
         - **`Próx. ep.`** (`Próximo episódio`, visual `32.dp`, hitbox **`>= 48.dp`**, quando disponível).
     - **Mini Card *Now Playing* (`ContentCellSurface` opaca estruturada, ZERO vidro aninhado, `RoundedCornerShape(16.dp)`):**
       - **Linha de Metadados:** miniatura do pôster `2:3` (`34.dp × 46.dp`, `RoundedCornerShape(8.dp)`), título principal (`KeyLabelPrimary`, ex.: `"Andor"`), subtítulo (`KeyShortcutBadge`, ex.: `"S01 E03 · Acerto de Contas"`) e pílula superior direita **`"Termina às 22:34"`** (calculada a partir do tempo restante em filmes/séries).
       - **Barra de Progresso Interativa (`Seek` via `NuvioGlassSlider`):** linha com altura tátil **`48.dp`**, exibindo tempo atual (`18:42`, `tabular-nums`), trilha de seek customizada (`5.dp` visual, thumb `18.dp`, zero Material 3) e tempo total (`52:10`).
     - **Linha de Transporte (`height = 48.dp`, visual `38.dp`, 3 colunas `1fr : 1.45fr : 1fr`):**
       - **`−10s`** (ou `−5s` no fallback) | **`Play / Pause`** (pílula primária destacada) | **`+10s`** (ou `+5s`).
     - **Linha de Volume Fino do Player (`height = 48.dp`):**
       - Botão **`Mudo`** (`48.dp × 48.dp`, visual `34.dp` circular) + **`NuvioGlassSlider` de Volume** (`weight(1f)`, altura tátil `48.dp`, trilha `5.dp`, thumb `18.dp`) + valor percentual tabular (`78%`).
     - **Linha Inferior de 5 Seletores Reais (`height = 48.dp`, 5 células `ContentCellSurface` sem vidro, `minWidth >= 48.dp`, `minHeight = 48.dp`):**
       1. **`Legenda`**: toque rápido cicla legendas (`S`); toque longo (ou toque no seletor quando a ponte nativa está ativa) abre a folha flutuante **`Legendas`**.
       2. **`Áudio`**: abre a folha flutuante **`Faixas de Áudio`**.
       3. **`Fontes`**: abre a folha flutuante **`Fontes / Streams`**.
       4. **`1,0x • Timer`**: abre a folha flutuante **`Velocidade & Sleep Timer`** (`0.75x..2x` e `Desligado..60 min`).
       5. **`Aspecto`**: cicla proporção/zoom do vídeo (`C`).
   - **B.2 — Modo Música (`kind == "music"`):**
     - **Cabeçalho (`minHeight = 48.dp`):** indicador `"MÚSICA NO NUVIO"` à esquerda + botões **`Letra`** (abre a folha flutuante **`Letras Sincronizadas`**, Fase 3), **`Cinema`** e **`1,0x • Timer`** (`32.dp` visuais em hitboxes **`>= 48.dp`**) à direita.
     - **Mini Card *Now Playing* de Música (`ContentCellSurface` opaca, ZERO vidro):**
       - Miniatura quadrada da capa do álbum `1:1` (`42.dp × 42.dp`, `RoundedCornerShape(10.dp)`), título da faixa (`"Instant Crush"`), badge `"YT Music"`, subtítulo (`"Daft Punk · Random Access Memories"`) e barra de seek interativa (`NuvioGlassSlider` com `48.dp` de altura tátil, `02:14` / `05:37`, **sem** rótulo `"Termina às"`).
     - **Linha de Transporte de Música (`height = 48.dp`, visual `38.dp`):** **`Anterior`** | **`Play / Pause`** (destaque primário) | **`Próxima`**.
     - **Linha de Volume Fino do Player (`height = 48.dp`):** botão **`Mudo`** (`48.dp × 48.dp`) + **`NuvioGlassSlider`** (`48.dp`) + percentual (`65%`).
     - **Linha Inferior de 5 Controles de Música (`height = 48.dp`, 5 células `ContentCellSurface` sem vidro, `>= 48.dp × 48.dp`):**
       1. **`Aleatório`** (Shuffle on/off com destaque ativo)
       2. **`Repetir`** (cicla `Off` / `Todos` / `1` com micro-indicador de estado)
       3. **`Curtir`** (ativo quando logado no YouTube Music)
       4. **`Rádio`** (inicia rádio da faixa atual)
       5. **`Fila`** (abre a folha flutuante **`Fila de Música`**)

#### 5.2.1 Folhas Flutuantes Liquid Glass (`GlassVariant.REGULAR`) para Seletores Reais do Player
Todas as folhas abrem sobre a aba `Remote` com `morphEnter` / `morphExit` (`scale 0.98 -> 1 + fade`, `260–300ms`). **Apenas o container externo da folha usa `GlassVariant.REGULAR` (`elevated = true`)**; todos os chips de filtro, células de lista e badges internos usam superfícies opacas estruturadas (`ContentCellSurface` / `ContentCardSurface`, **zero vidro sobre vidro**) e zonas de toque **`>= 48.dp × 48.dp`**:

1. **Folha `Legendas` (`PlayerSubtitlesSheet`):**
   - Cabeçalho com título `"LEGENDAS"`, dica `"Toque rápido no botão Legenda alterna"` e botão fechar (`48.dp × 48.dp`, visual `34.dp`).
   - Faixa de status de addons (`"Addons sincronizados • OpenSubtitles v3"` ou indicador `"Carregando legendas de addons…"`).
   - Lista vertical de células opacas (`minHeight = 52.dp` por linha): `Desativada`, legendas embutidas (`Português (Brasil) · Embutida [Ativa]`, `Inglês · Embutida SDH`) e legendas de addons (`Português (Brasil) · OpenSubtitles`), com selo de seleção claro.
2. **Folha `Faixas de Áudio` (`PlayerAudioSheet`):**
   - Cabeçalho `"FAIXAS DE ÁUDIO"` + botão fechar (`48.dp × 48.dp`).
   - Lista de faixas reais do arquivo em células opacas (`minHeight = 52.dp`), exibindo título (`Inglês · Dolby Atmos 7.1`, `Português (Brasil) · 5.1`, `Inglês · Estéreo 2.0`), badges técnicos (`Atmos`, `E-AC3`, `AC3 5.1`, `Dublado`) e marcação da faixa ativa.
3. **Folha `Fontes / Streams` (`PlayerSourcesSheet`):**
   - Cabeçalho `"FONTES E STREAMS"` (`Ordem original do Nuvio`) + botão fechar (`48.dp × 48.dp`).
   - **Barra de Filtros (`height = 48.dp`):** 4 chips horizontais com hitbox **`>= 48.dp × 48.dp`** (visual `32.dp`, sem vidro): **`Todos`** | **`4K`** | **`HDR`** | **`Dolby Vision`**.
   - **Lista de Streams (células opacas `ContentCellSurface`, `minHeight = 64.dp`):** exibe provedor/título na ordem do Nuvio e linha de badges compactos por célula: resolução (`4K` / `1080p`), faixa dinâmica (`DV` / `HDR10+` / `HDR`), codec (`HEVC` / `AV1`), áudio (`Atmos` / `5.1`), qualidade (`Remux`) e indicador de cache/tamanho (`Cache • 18,4 GB`).
4. **Folha `Fila de Música` (`PlayerMusicQueueSheet`):**
   - Cabeçalho `"FILA DE REPRODUÇÃO"` + botão fechar (`48.dp × 48.dp`).
   - Lista de faixas em células opacas (`ContentCellSurface`, `minHeight = 56.dp`):
     - Faixa atual com selo `"Tocando"`.
     - Faixas futuras com área principal clicável (`weight(1f)`, `minHeight = 48.dp`, toca imediatamente ao tocar) e **2 botões de ação à direita com hitbox `48.dp × 48.dp` cada** (visual `34.dp × 34.dp`): **`Tocar a seguir`** e **`Remover`**.
5. **Folha `Velocidade & Sleep Timer` (`PlayerSpeedTimerSheet`):**
   - Cabeçalho `"VELOCIDADE E SLEEP TIMER"` + botão fechar (`48.dp × 48.dp`).
   - **Velocidade de reprodução:** grade de 5 células estruturadas (`0,75x`, `1,0x`, `1,25x`, `1,5x`, `2,0x`), cada uma com hitbox **`>= 48.dp × 48.dp`** (visual `36.dp`).
   - **Sleep Timer:** grade de 4 células estruturadas (`Desligado`, `15 min`, `30 min`, `60 min`), cada uma com hitbox **`>= 48.dp × 48.dp`** (visual `36.dp`), além de atalho rápido para `Lista de Episódios`.
6. **Folha `Letras Sincronizadas de Música` (`PlayerLyricsSheet` — `LYRICS`, Fase 3):**
   - **Gatilho:** botão discreto **`Letra`** (`minWidth = 48.dp, minHeight = 48.dp`, visual `32.dp`) no cabeçalho do `Remote › Player` quando `kind == "music"`.
   - **Container externo:** `GlassVariant.REGULAR` (`elevated = true`) com título `"LETRAS DA MÚSICA"`, subtítulo `"Rolagem automática sincronizada"` e botão fechar `✕` (`48.dp × 48.dp`).
   - **Seletor de modo da letra (`height = 48.dp`, 2 botões opacos `>= 48.dp`):** **`Sincronizada`** (tempo real linha a linha) | **`Texto simples`** (visão corrida estática quando a faixa não possui marcação de tempo).
   - **Palco da Letra (`ContentCardSurface` 100% opaco escuro/limpo, ZERO vidro na área rolável):**
     - Cabeçalho interno opaco com título da faixa (`"Instant Crush — Daft Punk · Julian Casablancas"`) e badge `"Sincronizada"`.
     - Lista vertical de versos (`minHeight = 48.dp` por verso clicável para saltar para o timestamp):
       - **Linha ativa atual:** destacada em `ContentCellSurface` opaca com borda lateral `ContextPlayerAccent` (`#C4B5FD` no escuro / `#6D28D9` no claro), texto `TextPrimary` em `13.sp` Bold (`700`) e marcador `"♪ Agora"`.
       - **Linhas anteriores e seguintes:** suavizadas em `TextSecondary` / `TextMuted` sem vidro.
   - **Rodapé de Transporte Compacto (`height = 48.dp`):** 3 botões opacos (`>= 48.dp`): **`Anterior`** | **`Play / Pause`** (primário) | **`Próxima`**.
7. **Folha `Espelho do Live TV` (`NuvioLiveTvSheet` — `LIVETV`, Fase 3):**
   - **Gatilho:** sobe automaticamente no **Modo Nuvio** (`Remote` / `Apps`) quando o Nuvio HTPC entra no Live TV (`LIVETV 1 ...`) ou ao tocar em `Live TV`.
   - **Container externo:** `GlassVariant.REGULAR` (`elevated = true`) com cabeçalho exibindo título `"ESPELHO DO LIVE TV"`, subtítulo do estágio (`"Estágio: Canais ao Vivo • Guia rápido"`) e botão fechar `✕` (`48.dp × 48.dp`).
   - **Chips de Estágio / Categoria (`height = 48.dp`, 4 botões opacos `>= 48.dp × 48.dp`):** **`Todos`** | **`Esportes`** | **`Notícias`** | **`Filmes`**.
   - **Lista Opaca de Canais e Programas (`ContentCellSurface`, ZERO vidro nas células, `minHeight = 58.dp`):**
     - Exibe nome do canal + programa atual (`"ESPN HD · Champions League"`, `"GloboNews · Jornal das Dez"`, `"HBO HD · Duna: Parte Dois"`, `"SporTV · Troca de Passes"`), **selo `AO VIVO`** de alto contraste, horário/tempo decorrido e **barra fina de progresso do programa atual (`3.dp`)** na base de cada célula. Toque troca imediatamente o canal no Nuvio.
   - **Rodapé de Ação Rápida (`height = 48.dp`, 3 botões opacos `>= 48.dp`):** **`Canal −`** | **`Guia / EPG`** | **`Canal +`**.
8. **Folha `"O que assistir hoje"` (`NuvioTonightSheet` — `TONIGHT`, Fase 3):**
   - **Gatilho:** sobe automaticamente no **Modo Nuvio** quando o Nuvio abre o seletor *Tonight* (`TONIGHT 1 ...`).
   - **Container externo:** `GlassVariant.REGULAR` (`elevated = true`) com cabeçalho exibindo título `"O QUE ASSISTIR HOJE"`, progresso da rodada (`"Pergunta 2 de 5 • Clima da sessão"`), barra segmentada de progresso e botão fechar `✕` (`48.dp × 48.dp`).
   - **Bloco de Pergunta e Opções Clicáveis (Células 100% opacas `ContentCellSurface`, ZERO vidro, `minHeight = 48.dp`):**
     - Enunciado da pergunta atual (`"Qual é o clima para assistir agora?"`) e grade 2×2 de respostas clicáveis (`Suspense & Sci-Fi`, `Ação Rápida (< 2h)`, `Comédia Leve`, `Surpreenda-me`).
   - **Card de Sugestão com Pôster `2:3` Opaco (`ContentCardSurface`, ZERO vidro):**
     - Pôster `2:3` (`44.dp × 62.dp`), título (`"Severance · 1ª Temporada"`), metadados (`"Série • Sci-Fi / Thriller • 4K DV • 97% match"`) e **motivo (`why`)** em destaque legível (`"Por quê: combina com Andor e seu histórico noturno de sci-fi."`).
   - **Rodapé de Decisão (`height = 48.dp`, 2 botões `>= 48.dp`):** **`Embaralhar`** (`ContentCellSurface` opaca) e **`Escolher e Assistir`** (pílula primária destacada).

#### 5.2.2 Modo Escuro de Cinema (`CinemaDarkModeOverlay` — Fase 2)
- **Entrada pelo `DynamicContextDock` (`Player` na aba `Remote`):** botão discreto **`Cinema`** (visual `32.dp`, hitbox **`>= 48.dp × 48.dp`**) no cabeçalho do `Player` (tanto em vídeo quanto em música).
- **Tela Cheia Preto Absoluto OLED (`#000000`):**
  - Superfície 100% `#000000` pura (**zero vidro, zero blur e zero emissão de fundo**) ocupando a tela inteira (`360×800dp`) para uso em sala escura sem ofuscar a visão.
  - **Topo Discreto (`height = 48.dp`):**
    - Controle de brilho do texto em 3 níveis (`Baixo` — alfa `0.38f`, `Médio` — alfa `0.62f`, `Alto` — alfa `0.86f` sobre `#000000`), cada opção com hitbox **`>= 48.dp × 48.dp`** (visual `30.dp`).
    - Botão de saída **`Sair (1s)`** (hitbox **`>= 48.dp × 48.dp`**, visual `32.dp`).
  - **Indicador Ultra-Discreto de Reprodução:** título (`"Andor · S01 E03 · Acerto de Contas"`), tempo/término (`"18:42 / 52:10 • Termina às 22:34"`) e linha fina de progresso (`2.dp` de espessura).
  - **Superfície Tátil Central com Guia Mínimo de Gestos:**
    - **Toque simples:** `Play / Pause`
    - **Arrastar horizontal (`← / →`):** `Voltar −10s / Avançar +10s (ou trocar faixa)`
    - **Arrastar vertical (`↑ / ↓`):** `Ajustar volume do player`
    - **Segurar por 1s:** `Sair do Modo Cinema`

3. **Estado C — `Teclado` (`SEARCH` — Digitação e Busca por Voz no Nuvio):**
   - Cabeçalho `"DIGITAÇÃO NA BUSCA DO NUVIO"`.
   - **Linha de entrada com Busca por Voz (`height = 48.dp`):**
     - Campo estruturado sem vidro (`SearchFieldBox`, `weight(1f)`, visual `40.dp` dentro de linha `48.dp`).
     - **Botão de Microfone / Busca por Voz (`Voz`):** hitbox **`48.dp × 48.dp`** (visual `40.dp × 40.dp` em `ContentCellSurface`, ícone microfone, aciona `RecognizerIntent.ACTION_RECOGNIZE_SPEECH` nativo do Android e preenche/envia a busca ao Nuvio).
     - **Botão `Teclado`:** hitbox **`>= 48.dp`** (visual `40.dp`, foca e abre o IME do celular).
   - Linha de ações (`38.dp` visual, hitbox `48.dp`): `Limpar`, `Buscar` (`Enter`), `Fechar` (`Escape`).

---

### 5.3 Aba 2: `Trackpad` (Modo PC — Área Ampliada e Simetria)

- **Superfícies Sem Vidro:** Área multitouch do trackpad (`weight(1f)` ocupando **`>= 50%` da altura total da tela (`~62%` do corpo útil entre barras)**), trilha de rolagem lateral (`48.dp × 100%`) e bloco de velocidade usam superfícies estruturadas foscas (`TrackpadSurface` / `ContentCardSurface`), com alvo limpo em claro e escuro.
- **Zero Duplicação de `Alt+Tab` e Barra Única Simétrica (4 colunas iguais):**
  - `Alt+Tab` e `Cortina` ficam **apenas no topo (`NuvioGlassTopBar`)** — removendo a duplicação no corpo que apertava o trackpad nas capturas de dispositivo real.
  - Logo abaixo do topo, **1 única linha simétrica de 4 pílulas verticais** (`44.dp` visuais em hitbox `48.dp`, `gap = 6.dp`, sem linha órfã e **sem truncamento `...`**):
    1. **`Teclado`** (abre `RemoteTextInputBar` flutuante do PC)
    2. **`Arrastar`** (`dragLocked` alternável com estado semântico claro)
    3. **`Mudo PC`** (`window: mute_toggle`)
    4. **`Apagar tela`** (`window: suspend_display`)
- **Área Multitouch Generosa:** subtítulo claro sem truncamento — `"Área tátil do PC"` e dicas em 2 linhas legíveis: `"1 toque: clique esquerdo • 2 dedos: rolar"` / `"2 toques + segurar: arrastar • toque 2 dedos: direito"`.
- **Barra Simétrica de 3 Cliques (`38.dp` visual em hitbox `48.dp`):** proporção estritamente simétrica **`1.35f : 0.90f : 1.35f`** (`Esquerdo`, `Meio`, `Direito` — corrigindo a assimetria `1.35f : 0.85f : 1.25f`).
- **Bloco Compacto de Velocidade do Cursor (Sem Material 3):**
  - Cabeçalho enxuto (`VELOCIDADE DO CURSOR` à esquerda, valor tabular `1,8x` à direita — sem botão solto de `Apagar Tela` competindo no cabeçalho).
  - **`NuvioGlassSlider` customizado** (`48.dp` interativo, trilha `5.dp`, indicador `20.dp`).
  - **Faixa segmentada única de 4 presets (`1,0x | 1,8x | 2,5x | 3,5x`):** trilha visual compacta **`32.dp`** (segmento ativo `28.dp`) centralizada dentro de 4 células `>= 48.dp × 48.dp` sem sobreposição, reduzindo a altura do card e devolvendo espaço nobre ao trackpad.
- **`RemoteTextInputBar` Flutuante (Vidro `REGULAR`):**
  - Teclas especiais (`ESC`, `TAB`, `ALT+TAB`, `WIN`, `CTRL+C`, `CTRL+V`) e campo com altura visual `34–40.dp` dentro de alvos `48.dp`.

---

### 5.4 Aba 3: `Tela` (Modo PC — Baixa Opacidade Real & Simetria)

#### Modo A: Janela (Retrato com Abas Visíveis)
- **Viewport de Mídia (`16:9`):** vídeo puro (**sem vidro**). Botões flutuantes nos cantos superiores **`Tela Cheia`** e **`Paisagem`** usam **Vidro `CLEAR` de baixa opacidade** com visual compacto **`32.dp`** dentro de hitbox transparente **`48.dp × 48.dp`** (cobrindo o mínimo possível do preview).
- **Painel de Controles Abaixo do Vídeo (Sem Vidro — `ContentCardSurface`):**
  - Status (`Ao vivo • Monitor PC 1 • Casa`) + `Reconectar` (`34.dp` visual, `48.dp` hitbox).
  - Botões principais `Abrir Tela Cheia` e `Som PC: Ativo` (`38.dp` visual, `48.dp` hitbox) + grade 3×2 de atalhos do computador (`Colar`, `Copiar`, `Alt+Tab`, `Foco PC`, `Cortina`, `Mudo PC`).

#### Modo B: Tela Cheia (Paisagem/Retrato) — **Baixa Opacidade Real e Simetria**

**Diagnóstico nas capturas reais do usuário (`1000261048.jpg`):**
1. **`Modifier.nuvioGlass` pintava `underlayLayer` opaco do app sobre o `SurfaceViewRenderer`:** como o vídeo fica em camada separada, capturar o fundo `#EEF2F7` do app tornava `CLEAR` blocos cinza 100% opacos.
2. **Opacidade em repouso (`0.72f–0.78f`) e tamanho visual (`48–64.dp`) eram excessivos:** `Orb`, `Sair` e `^ Barra` pareciam manchas cinzas pesadas atrapalhando a leitura da tela.
3. **Assimetria de posicionamento:** orbe solto de um lado e `Sair` do outro, enquanto a pílula central `^ Barra` bloqueava o centro inferior.

**Solução Especificada (Fase A.2):**
1. **Transparência Real + Baixa Opacidade Calibrada:**
   - **Proibido desenhar `underlayLayer` de fundo do app** em qualquer overlay sobre `VideoStreamViewport`.
   - **Estado Repouso (Discreto sobre vídeo):** opacidade de superfície reduzida para **`0.22f–0.28f`** em cenas normais/escuras e **`0.40f–0.44f`** adaptativo em áreas claras/taskbar branca, com borda fina `1.dp` (`alpha 0.22f`) + **drop-shadow sutil nos ícones e textos** garantindo leitura sem criar bloco opaco.
   - **Estado Barra Ativa / Popover:** opacidade moderada **`0.34f–0.40f`** (escuro) ou **`0.56f–0.62f`** (fundo claro adaptativo `+35%`, mantendo a área da tela visível através do vidro!).
2. **Simetria na Coluna Direita + Compactação Visual (`Hitbox 48.dp` invisível):**
   - **Top-Right `Sair da Tela Cheia`:** círculo visual **`34.dp`** (`15.dp` ícone) dentro de hitbox transparente **`48.dp × 48.dp`** em `(top = 6.dp, right = 10.dp)`.
   - **Mid-Right `Orbe Radial`:** círculo visual **`36.dp`** (`16.dp` ícone) dentro de hitbox **`48.dp × 48.dp`** alinhado **no mesmo eixo vertical direito (`right = 10.dp`, centro vertical `50%`)**, mantendo todo o centro e lado esquerdo da tela livres (suporta arraste livre para outra borda se desejado). Menu radial mantém as 8 fatias (`38.dp` visual em `48.dp` hitbox).
   - **Alça `^ Barra` em Repouso:** micro-pílula translúcida discreta (**`28.dp` visual × `86.dp`** centrada dentro de área tátil transparente `96.dp × 48.dp` a `2.dp` da borda inferior).
   - **Barra Slim Expandida (0 cortes):** cápsula externa visual **`40.dp`** de altura (trilha de toque **`48.dp`**) com **6 ações diretas de `32.dp` visuais** (`Recolher ▼`, `Qualidade/Monitor`, `Toque/Trackpad`, `Teclado PC`, `Retrato`, `Mais PC •••`) + popover `Mais PC` em grade 4×3 (`Colar no PC`, `Copiar do PC`, `Print`, `Cortina`, `Arrastar`, `Som PC`, `Alt+Tab`, `Foco PC`, `Mudo PC`, `Tela (F11)`, `ESC`, `Apagar tela`).

---

### 5.5 Aba 4: `Apps` Evoluída (`Assistir | Música | Módulos` — Modo Nuvio Fase 2)

- **Switcher Superior em Pílula (`[ Assistir | Música | Módulos ]`):**
  - Posicionado à direita na `NuvioGlassTopBar` (ou faixa superior da aba `Apps`), com trilha concêntrica de `36.dp` e 3 botões com hitbox **`>= 48.dp × 48.dp`** (`Assistir`, `Música`, `Módulos`).
- **Regra Inegociável de Camada:** **ZERO vidro** em listas, carrosséis, cards `16:9`, pôsteres `2:3`, capas de álbuns `1:1`, avatares de artistas ou células internas. Vidro (`GlassVariant.REGULAR`) aplica-se **exclusivamente** ao topo flutuante, dock inferior de 5 abas e container externo das 3 folhas flutuantes (`Temporadas e Episódios`, `Menu de Ações` e `Faixas do Álbum`).

#### 5.5.1 Sub-aba 1: `Assistir` (Biblioteca, Continuar Assistindo e Busca)
1. **Barra de Busca + Voz + Atualizar (`height = 48.dp`):**
   - Campo estruturado opaco (`ContentCellSurface`, visual `38.dp` em wrapper `48.dp`): placeholder `"Buscar na biblioteca e addons…"`.
   - Botão Microfone **`Voz`** (hitbox **`48.dp × 48.dp`**, visual `38.dp × 38.dp` em `ContentCellSurface`).
   - Botão **`Atualizar`** (hitbox **`48.dp × 48.dp`**, visual `38.dp × 38.dp` em `ContentCellSurface`).
2. **Barra de 5 Chips de Filtro (`height = 48.dp`, 5 alvos `>= 48.dp × 48.dp`, visual `30.dp` opaco sem vidro):**
   - **`Todos`** | **`Filmes`** | **`Séries`** | **`TV`** | **`Não vistos`** (`Não assistidos`).
3. **Seção `CONTINUAR ASSISTINDO` (Carrossel Horizontal 16:9 Opaco):**
   - Cards `16:9` estruturados (`ContentCardSurface`, **sem vidro**, `minHeight >= 48.dp`), com miniatura `16:9`, **barra fina de progresso na base da miniatura** (`3.dp`), título (`"Andor"`, `"O Urso"`) e subtítulo com episódio e tempo restante (ex.: `"S01 E03 · 19m restantes"`, `"S22 E02 · 19m restantes"`).
   - **Interação:** toque simples retoma a reprodução diretamente na TV.
4. **Seção `SUA BIBLIOTECA` (Grade 2 Colunas de Pôsteres Opacos + Contador de Títulos):**
   - Cabeçalho com título `"SUA BIBLIOTECA"` à esquerda e contador `"24 títulos"` à direita.
   - Cards em 2 colunas (`ContentCardSurface` opaco, **sem vidro**), com arte do pôster, **selo discreto de assistido (`✓ Visto` ou temporada)** no canto superior, título, subtítulo (`"Série · 2 temp."` ou `"Filme · 4K DV"`) e botão de menu `•••` (`48.dp × 48.dp` hitbox) para acessibilidade equivalente ao toque longo:
     - **Toque em Filme:** inicia/abre direto na TV.
     - **Toque em Série:** abre a folha flutuante **`Temporadas e Episódios`**.
     - **Segurar (Long-Press) ou tocar em `•••`:** abre a folha flutuante **`Menu de Ações`**.
5. **Estado `Resultados de Busca` (`apps-busca`):**
   - Ao pesquisar um termo (ex.: `"Duna"`), substitui ou filtra o corpo exibindo `"RESULTADOS NA BIBLIOTECA E ADDONS"`, botão `"Limpar"` (`>= 48.dp`) e lista de cards opacos com origem (`"Na Biblioteca"`, `"Cinemeta · Série"`, `"Addon TMDB · Filme"`), ano/qualidade e ação rápida (`>= 48.dp`).

#### 5.5.2 Folhas Flutuantes Liquid Glass (`GlassVariant.REGULAR`) da Sub-aba `Assistir`
1. **Folha `Temporadas e Episódios` (`AppsEpisodesSheet`):**
   - Container externo `GlassVariant.REGULAR` (`elevated = true`); todas as células internas são opacas (`ContentCellSurface`, **sem vidro**).
   - Cabeçalho com título da série (`"Severance"`), metadados (`"2 temporadas • Toque reproduz na TV"`) e botão fechar `✕` (`48.dp × 48.dp`).
   - **Chips de Temporada (`height = 48.dp`):** `T1` (ativa), `T2`, `T3` e botão `Ações •••` (todos com hitbox **`>= 48.dp × 48.dp`**).
   - **Lista de Episódios (`minHeight = 58.dp` por linha opaca):** miniatura `16:9` compacta com barra de progresso na base, número + título (`"E01 · Bom Dia, Inferno"`, `"E02 · Meio Período"`), duração/status (`"56m • Assistido"`, `"49m • 22m restantes"`) e botão `•••` (`48.dp × 48.dp`) / suporte a long-press para abrir o *Menu de Ações*.
2. **Folha `Menu de Ações (Long-Press)` (`AppsActionMenuSheet`) + Sub-estados `Playlists` e `Resumo com IA`:**
   - Container externo `GlassVariant.REGULAR` (`elevated = true`); itens internos 100% opacos (`ContentCellSurface`).
   - Cabeçalho com miniatura, título (`"Andor · S01 E03"`), detalhe (`"Série • 2022 • 4K Dolby Vision"`) e botão fechar `✕` (`48.dp × 48.dp`).
   - **Seletor rápido de sub-estado na folha (`Ações | Playlists | Resumo IA`, cada um `>= 48.dp × 48.dp`):**
     - **Aba `Ações` (5 ações reais do Nuvio, cada célula opaca `minHeight = 48.dp`):**
       1. **`Marcar como assistido`** (`Sincroniza progresso no Nuvio`)
       2. **`Remover da biblioteca`** (ou `Adicionar à biblioteca`)
       3. **`Playlists`** (`Organizar em listas personalizadas`)
       4. **`Resumo com IA`** (`Gerar síntese contextual sem spoilers`)
       5. **`Escolher fonte`** (`Abrir seletor de streams 4K / HDR`)
     - **Sub-estado `Playlists`:** lista opaca de playlists do usuário (`Favoritos Sci-Fi [✓]`, `Ver no Fim de Semana [✓]`, `Maratona 4K HDR [ ]`, `Lista da Família [ ]`, cada linha `minHeight = 48.dp`) + botão primário **`Salvar nas playlists`** (`>= 48.dp`).
     - **Sub-estado `Resumo com IA`:** card opaco estruturado (`ContentCellSurface`) com o resumo gerado pela IA do Nuvio (contexto do episódio/filme sem spoilers, tom e temas) + botões **`Voltar às ações`** e **`Reproduzir na TV`** (`>= 48.dp`).

#### 5.5.3 Sub-aba 2: `Música` (Álbuns, Artistas e Folha `Faixas do Álbum`)
1. **Seção `ÁLBUNS` (Grade 2 Colunas de Capas Quadradas Opacas):**
   - Cards opacos (`ContentCardSurface`, **sem vidro**) com capa `1:1`, **indicador de favorito (`♥`)** no canto superior direito, título do álbum e artista (`"Random Access Memories · Daft Punk"`, `"After Hours · The Weeknd"`). Toque abre a folha flutuante **`Faixas do Álbum`**.
2. **Seção `ARTISTAS` (Avatares Circulares Opacos + Ações Rápidas):**
   - Linhas/cards opacos (`ContentCardSurface`, **sem vidro**) com **avatar circular** (`40.dp`), nome do artista (`"Daft Punk"`, `"The Weeknd"`) e 2 botões de ação rápida com hitbox **`>= 48.dp × 48.dp`** (visual `34.dp`): **`Mix`** (`Mix do artista`) e **`Rádio`**.
3. **Folha Flutuante Liquid Glass — `Faixas do Álbum` (`AppsAlbumTracksSheet`):**
   - Container externo `GlassVariant.REGULAR` (`elevated = true`); células internas opacas (`ContentCellSurface`).
   - Cabeçalho com capa quadrada, título do álbum (`"Random Access Memories"`), artista/ano (`"Daft Punk • 13 faixas"`) e botão fechar `✕` (`48.dp × 48.dp`).
   - **Linha de 3 Ações do Álbum (`height = 48.dp`, 3 botões `>= 48.dp`):** **`Tocar`** (primário) | **`Aleatório`** | **`Na fila`**.
   - **Lista Opaca de Faixas (`minHeight = 48.dp` por faixa):** número, título da faixa, subtítulo e duração tabular (`01. Give Life Back to Music · 04:35`, `02. The Game of Love · 05:22`, `03. Giorgio by Moroder · 09:04`, `04. Instant Crush · 05:37`).

#### 5.5.4 Sub-aba 3: `Módulos` (Atalhos Nuvio v1.16.1 e Janela do Aplicativo)
- Preserva integralmente os cards opacos (`44.dp` visual em hitbox `48.dp`) da Fase 1:
  - **Seção 1 — Reprodução no Nuvio:** `Painel Player`, `Play / Pause`.
  - **Seção 2 — Módulos do Nuvio v1.16.1:** grade 2×5 (`Início`, `Busca`, `Biblioteca`, `Descobrir`, `YouTube`, `Música`, `Live TV`, `Modo Jogo`, `Calendário`, `Tela Cheia`).
  - **Seção 3 — Janela do Nuvio no Computador:** `Trazer à Frente` e `Reiniciar Nuvio`.

---

### 5.6 Aba 5: `Ajustes` (Sistema do App)

- **Zero vidro nos cartões de formulário, linhas de switch e campos de texto:** superfície estruturada limpa (`ContentCardSurface` e `ContentCellSurface`).
- **Zero jargão técnico visível ao usuário:**
  - `WS 8787 / WSS 443` -> `"Modo de conexão: Rede Wi-Fi local"` ou `"Acesso fora de casa"`
  - `UDP 8766` -> `"Busca automática na rede Wi-Fi"`
  - `Token: salvo e autenticado` -> `"Dispositivo pareado e autorizado"`
  - `Bloqueado por Xs (SECURITY §3)` -> `"Muitas tentativas. Aguarde X s para tentar novamente."`
  - `720p30 / 1080p60` -> `"720p • 30"`, `"720p • 60"`, `"1080p • 30"`, `"1080p • 60"`
  - Remover texto promocional técnico sobre nome de design system na UI.
- **Componentes Enxutos em Alvos `>= 48.dp`:**
  - Campo de texto (`Endereço do computador`, visual `40.dp`), botões de ação (visual `38.dp` dentro de wrapper **`48.dp`**), linha de switch `NuvioGlassSwitch` (`Vibração tátil ao tocar`, `50.dp × 30.dp` visual em linha `50.dp`) e seletor de qualidade padrão (trilha visual **`38.dp`**, pílula **`32.dp`** dentro de células `>= 48.dp`).
- **Wake-on-LAN (`Acordar PC` — Fase 2):**
  - Dentro do card opaco `CONEXÃO COM O COMPUTADOR` em `Ajustes`, botão dedicado **`Acordar PC`** (`minHeight = 48.dp`, visual `36.dp` em `ContentCellSurface`, sem exibir jargão como `Magic Packet UDP 9` ou `MAC Address` bruto).
  - **Estado Computador Offline / Em Suspensão:** quando a conexão falha ou o PC está desligado (`"Computador desligado ou em suspensão"`), o card exibe aviso claro com ponto âmbar e destaca o botão primário **`Acordar PC na rede`** (`>= 48.dp`) ao lado de `Tentar reconectar`.
- **Card Discreto de Pareamento da Ponte Nuvio (`CONTROLE DIRETO DO NUVIO` — Fase 1):**
  - Cartão opaco estruturado (`ContentCardSurface`, **zero vidro**) dedicado à conexão nativa com o Nuvio HTPC (*Phone remote*), **sem qualquer jargão técnico** (proibido exibir `TCP 47321`, `PhoneRemote socket`, `token` ou portas):
    - **Estado Vinculado (`Ativo`):** ponto verde + `"Sincronizado com o Nuvio no PC"` + descrição `"Recebe pôster, progresso, legendas, faixas de áudio, fontes e fila de música em tempo real"` + botão discreto `"Vincular novo código do Nuvio"` (`38.dp` visual em hitbox `48.dp`).
    - **Estado Não Vinculado (`Aguardando código`):** ponto âmbar + `"Código de 6 dígitos do Nuvio pendente"` + instrução `"Abra Ajustes > Controle pelo celular no Nuvio do PC e digite o código exibido na tela:"` + linha com campo estruturado de 6 dígitos (`40.dp` visual em hitbox `48.dp`) e botão primário **`"Vincular Nuvio"`** (`40.dp` visual em hitbox `48.dp`).
- **Modal Flutuante de Pareamento do Computador (`PairPinDialog`):** superfície com **Vidro `REGULAR` elevado**, código de 6 dígitos grande e legível, botões com visual `38.dp` e hitbox `>= 48.dp`.
- **Pareamento por QR Code (`Escanear QR` + `QrScannerModal` — Fase 3):**
  - **Botão `Escanear QR` (`minHeight = 48.dp, minWidth = 48.dp`, visual `36.dp` em `ContentCellSurface`):** presente nos cards `CONEXÃO COM O COMPUTADOR` e `CONTROLE DIRETO DO NUVIO` da aba `Ajustes`.
  - **Modal / Tela de Câmera Limpa (`QrScannerModal`):**
    - Visor ao vivo da câmera com **moldura de leitura e cápsulas de topo/rodapé em `GlassVariant.CLEAR`** (uso legítimo de `CLEAR` sobre vídeo ao vivo da câmera, com `+35%` de escurecimento adaptativo se o ambiente for claro).
    - Exibe instrução curta (`"Aponte para o QR Code exibido no Nuvio ou Companion do PC"`), feedback instantâneo quando detectado e botões **`Digitar código`** e **`Cancelar`** (`>= 48.dp × 48.dp`).
- **Atalho Rápido na Central de Controle do Android (`Quick Settings Tile` — `NuvioTileService`, Fase 3):**
  - Bloco nativo do sistema Android (`TileService`, superfície opaca do sistema, `minHeight >= 48.dp`) denominado **`Nuvio DeskRemote`** com dois estados operacionais:
    1. **Estado Conectado / Ativo:** ícone controle ativo + título **`Nuvio DeskRemote`** + subtítulo **`Casa (Wi-Fi) • 2 ms`** (toque abre imediatamente o controle remoto / D-pad).
    2. **Estado PC Desligado / Em Suspensão:** ícone raio/controle + título **`Nuvio DeskRemote`** + subtítulo **`Acordar PC (Rede)`** (toque dispara o pacote Wake-on-LAN imediatamente sem precisar abrir `Ajustes`).

