# Nuvio DeskRemote — Sub-aba YouTube em Apps & Seletor de Sub-abas em Ajustes

> [← Índice Principal (DESIGN-SPEC.md)](../DESIGN-SPEC.md) · [5.18 Liquid Glass v3](10-liquid-glass-v3-optica-e-interacao.md) · [5.17 Temas de Cor & Motion 2.0](09-temas-de-cor-e-motion-v2.md) · [Catálogo de Mockups](07-catalogo-mockups-entregaveis.md)

---

## 5.19 Sub-aba `YouTube` em `Apps` + Ocultar Sub-abas em `Ajustes`

Esta especificação cobre a inclusão da 4ª sub-aba **`YouTube`** no **Modo Nuvio** (`AppsScreen.kt`) — conectada aos feeds e busca reais do Nuvio HTPC (PR #21) — e o controle de visibilidade das sub-abas de `Apps` em **`Ajustes`** (`SettingsScreen.kt`), preservando 100% do sistema visual **Liquid Glass v3.1** (zero Material 3, vidro apenas na camada funcional flutuante, cards e listas 100% opacos).

---

### 5.19.1 Seletor Superior `AppsSubTabSegmentedControl` (4 Sub-abas e Largura Compacta `360.dp`)

O controle segmentado flutuante da `NuvioGlassTopBar` na aba `Apps` (`LiquidSegmentedControl`) passa a suportar até **4 sub-abas** do **Modo Nuvio**:

| Ordem | Enum `AppsSubTab` | Rótulo PT-BR | Rótulo EN | Visibilidade Padrão | Pode Ocultar? |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `WATCH` | `Assistir` | `Watch` | Visível (`true`) | Sim |
| 2 | `MUSIC` | `Música` | `Music` | Visível (`true`) | Sim |
| 3 | `YOUTUBE` | `YouTube` | `YouTube` | Visível (`true`) | Sim |
| 4 | `MODULES` | `Módulos` | `Modules` | Visível (`true`) | **Não** (sempre visível — trava de UX) |

> **Fora de escopo nesta versão:** `Live TV` permanece reservado para uma etapa futura e **não** entra no seletor nem em `Ajustes` agora.

#### Regras de Responsividade (`360.dp` e `2–4` Sub-abas Visíveis)
1. **4 sub-abas visíveis (`360.dp`):**
   - Cada segmento ocupa largura proporcional (`weight(1f)`) sem truncar rótulos (`maxLines = 1`, `softWrap = false`).
   - Tipografia compacta de 4 itens: `11.sp` Medium (`12.sp` quando houver `2` ou `3` sub-abas visíveis).
   - Padding horizontal interno por segmento: `6.dp` (4 itens) ou `10.dp` (2–3 itens).
   - Altura tátil obrigatória: `>= 48.dp` (cápsula visual `40.dp` em hitbox transparente `48.dp`).
2. **2 ou 3 sub-abas visíveis:**
   - O `LiquidSegmentedControl` redistribui automaticamente a largura disponível entre os itens ativos, mantendo o mesmo indicador único deslizante com `liquidSlideBounceSpring (0.58f / 390f)`, `liquidDragFollowSpring (0.72f / 680f)`, `jellyStretchSpring (0.54f / 420f)` e *overscroll* `±6.dp` (congelados em `LocalReducedMotion`).
   - Seleção translúcida Liquid Glass v3.1 (`PillActiveBgTop/Bottom` `16% -> 10%` escuro / `9% -> 5%` claro + `PillActiveBorder` `1.dp` + `PillActiveFg`, zero branco chapado).
3. **1 sub-aba visível (`Módulos` apenas):**
   - Quando o usuário ocultar `Assistir`, `Música` e `YouTube`, o controle segmentado é substituído por uma pílula estática discreta `Módulos` (evitando seletor de item único).

---

### 5.19.2 Anatomia da Sub-aba `YouTube` (100% Opaca — Zero Vidro na Lista)

Todo o conteúdo rolável da sub-aba `YouTube` pertence à **Camada de Conteúdo**: é **proibido** aplicar `Modifier.nuvioGlass` em barras de busca internas, chips de feed ou cards de vídeo. O vidro aparece apenas na `NuvioGlassTopBar` e no `NuvioGlassDock` flutuantes (com `NuvioLivePageBackdrop` capturando os cards rolando por trás).

1. **Barra de Busca (`YT_SEARCH`):**
   - Container opaco `ContentCellSurface`, `RoundedCornerShape(14.dp)`, borda `1.dp ContentBorder`, altura mínima `48.dp`.
   - Ícone de busca (`Icons.Rounded.Search`, `18.dp`, `TextMuted`), campo `BasicTextField` (`14.sp`, `TextPrimary`, placeholder `"Buscar no YouTube..."` / `"Search YouTube..."` em `TextMuted`), botão `Limpar` (`X`, `>= 48.dp`) quando há texto e ação `ImeAction.Search`.
2. **Chips de Feed (`home` | `subscriptions` | `history`):**
   - Linha horizontal (`Arrangement.spacedBy(8.dp)`) com 3 chips opacos (`Início`, `Inscrições`, `Histórico`; EN: `Home`, `Subscriptions`, `History`), hitbox `>= 48.dp` (pílula visual `36.dp` em wrapper `48.dp`).
   - Chip inativo: `ContentCellSurface` + borda `1.dp ContentBorder` + texto `TextSecondary`.
   - Chip ativo: `PillActiveBgTop/Bottom` + borda `1.dp PillActiveBorder` + texto `PillActiveFg` (`>= 10:1` de contraste, zero branco chapado).
   - **Banner de contexto em busca ativa:** quando há termo buscado, exibe faixa compacta acima dos resultados (`Resultados para "<termo>"` + botão `Limpar busca` `>= 48.dp`).
3. **Cards de Vídeo `16:9` (100% Opacos):**
   - Container `ContentCardSurface`, `RoundedCornerShape(16.dp)`, borda `1.dp ContentBorder`, espaçamento vertical `12.dp` entre cards.
   - **Thumbnail `16:9`** (`aspectRatio(16f / 9f)`, clip nos cantos superiores `16.dp`):
     - **Badge de duração (`duration`):** canto inferior direito (`padding = 8.dp`), fundo `#0D1117` a `88%` de opacidade, cantos `6.dp`, texto `#FFFFFF` `11.sp` SemiBold (contraste `>= 10:1` independente da miniatura).
     - **Barra de progresso (`watchedPercent` `0–100`):** renderizada na borda inferior da thumbnail somente quando `watchedPercent > 0`, altura `3.dp`, trilho `rgba(255, 255, 255, 0.28)` e preenchimento `#EF4444`.
   - **Metadados (padding `12.dp`):**
     - `title`: `14.sp` SemiBold, `TextPrimary`, até 2 linhas com `TextOverflow.Ellipsis`.
     - `channel` + `details`: `12.sp` Regular, `TextSecondary`, até 2 linhas (ex.: `Canal Tech • 128 mil visualizações • há 2 dias`).
   - **Ação de 1 toque:** tocar em qualquer área do card (`>= 48.dp`) envia o `videoId` para abrir imediatamente na TV + `Haptics.tap`.
   - **Mini-Player Persistente:** `AppsPersistentMiniPlayer` (100% opaco) continua visível acima do `NuvioGlassDock` quando há mídia ativa.

---

### 5.19.3 Matriz dos 6 Estados Obrigatórios da Sub-aba `YouTube`

Todos os estados usam superfícies 100% opacas (`ContentCardSurface` / `ContentCellSurface`) e mantêm a barra de busca e os chips de feed acessíveis no topo:

| Estado | Condição Real | Comportamento Visual e Ações (`>= 48.dp`) |
| :--- | :--- | :--- |
| **1. Carregando** | Requisição de feed ou `YT_SEARCH` em andamento | 3 cards skeleton `16:9` opacos (`ContentCardSurface` + blocos `ContentCellSurface`, sem shimmer em `LocalReducedMotion`). |
| **2. Feed Populado** | Lista `>= 1` vídeos em `home` / `subscriptions` / `history` | Lista vertical rolável de cards `16:9` com thumbnail, `duration`, `watchedPercent`, `title`, `channel` e `details`. |
| **3. Resultado de Busca** | Resposta de `YT_SEARCH` com `>= 1` vídeos | Faixa de contexto `Resultados para "..."` + botão `Limpar busca` (`>= 48.dp`) + lista de cards `16:9`. |
| **4. Lista Vazia** | Feed ou busca retornou `0` itens | Card opaco centralizado (`"Nenhum vídeo encontrado"` ou `"Seu histórico está vazio"`) + botão `Atualizar` / `Limpar busca` (`>= 48.dp`). |
| **5. Não Logado / Erro** | YouTube deslogado no PC ou erro do servidor | Card opaco com borda `1.5.dp StatusWarning` (não logado) ou `StatusError` (erro), mensagem legível sem jargão (`"Faça login no YouTube no Nuvio HTPC no computador para ver este feed."`) + botão `Tentar novamente` (`>= 48.dp`). |
| **6. Timeout 8s (HTPC Antigo)** | Comando `YOUTUBE` sem resposta após `8s` | Card opaco informativo (`"Seu Nuvio HTPC ainda não suporta o feed do YouTube no celular"` + `"Atualize para v1.17.0+ ou abra o YouTube direto na TV."`) + botões `Abrir YouTube na TV` (envia tecla `Y`) e `Tentar novamente` (`>= 48.dp`). |

---

### 5.19.4 Seletor de Sub-abas Visíveis em `Ajustes` (`SettingsScreen.kt`)

Novo card **100% opaco** (`ContentCardSurface`, `RoundedCornerShape(18.dp)`, borda `1.dp ContentBorder`, zero vidro) posicionado logo abaixo do card `APARÊNCIA E TEMA DE COR`:

- **Cabeçalho:** `SUB-ABAS DA ABA APPS` (EN: `APPS TAB SECTIONS`) em `11.sp` SemiBold uppercase (`TextMuted`).
- **Subtítulo:** `"Escolha quais sub-abas aparecem no topo da aba Apps."` (`12.sp`, `TextSecondary`).
- **4 linhas opacas (`ContentCellSurface`, `minHeight = 54.dp`, hitbox `>= 48.dp` na linha inteira):**
  1. **`Assistir`** — *"Filmes, séries e sua biblioteca"* + `NuvioGlassSwitch` (padrão `ON`).
  2. **`Música`** — *"Álbuns, artistas e faixas"* + `NuvioGlassSwitch` (padrão `ON`).
  3. **`YouTube`** — *"Início, inscrições, histórico e busca"* + `NuvioGlassSwitch` (padrão `ON`).
  4. **`Módulos`** — *"Atalhos rápidos do Nuvio HTPC"* + badge discreto **`Sempre visível`** (`TextMuted`) + `NuvioGlassSwitch` travado em `ON` (não interativo, `alpha = 0.55f`, `contentDescription` indicando item obrigatório).
- **Trava de UX e Redirecionamento Seguro:**
  - Manter `Módulos` sempre ativo garante que a aba `Apps` tenha sempre pelo menos **1 sub-aba visível**, eliminando estados vazios ou erros ao desmarcar o último item.
  - Se o usuário desativar a sub-aba que estava selecionada em `Apps`, `AppsScreen` seleciona automaticamente a primeira sub-aba visível restante.
- **Persistência (`AppPrefs.kt`):** armazenar o conjunto de sub-abas ocultas (`hidden_apps_subtabs`, padrão vazio = todas visíveis).

---

### 5.19.5 Entregáveis de Aprovação (`ui/mockups/`)

- [`mockup-apps-youtube-dark.png`](../mockups/mockup-apps-youtube-dark.png) e [`mockup-apps-youtube-light.png`](../mockups/mockup-apps-youtube-light.png) — Aba `Apps` com 4 sub-abas em `360.dp`, barra de busca, chips `Início | Inscrições | Histórico` e cards `16:9` opacos com `duration` e `watchedPercent`.
- [`mockup-settings-apps-subtabs-dark.png`](../mockups/mockup-settings-apps-subtabs-dark.png) e [`mockup-settings-apps-subtabs-light.png`](../mockups/mockup-settings-apps-subtabs-light.png) — Aba `Ajustes` com o card opaco `SUB-ABAS DA ABA APPS`, toggles `NuvioGlassSwitch` e trava `Sempre visível` em `Módulos`.
- [`mockup-apps-youtube-overview.png`](../mockups/mockup-apps-youtube-overview.png) e [`mockup-apps-youtube-overview-light.png`](../mockups/mockup-apps-youtube-overview-light.png) — Painéis comparativos Dark e Light (YouTube + Ajustes).
