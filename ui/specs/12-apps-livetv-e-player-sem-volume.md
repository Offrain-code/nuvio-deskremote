# Nuvio DeskRemote — Sub-aba Live TV em Apps & Remoção da Barra de Volume no Player Expandido

> [← Índice Principal (DESIGN-SPEC.md)](../DESIGN-SPEC.md) · [5.19 Sub-aba YouTube & Sub-abas](11-apps-youtube-e-subabas.md) · [5.18 Liquid Glass v3.1](10-liquid-glass-v3-optica-e-interacao.md) · [Catálogo de Mockups](07-catalogo-mockups-entregaveis.md)

---

## 5.2 (Atualização) `Remote` — `PlayerNowPlayingDock` Expandido sem `PlayerVolumeRow`

Para eliminar duplicação de controles (os rockers/botões de volume já ficam fixos na tela `Remote`), a linha **`PlayerVolumeRow`** é **removida** do bloco `if (expanded)` em `PlayerNowPlayingDock.kt`:

- **Ordem vertical do `PlayerNowPlayingDock` expandido (`GlassVariant.REGULAR`, `RoundedCornerShape(24.dp)`, `uCornerRadius` real):**
  1. Cabeçalho *Now Playing* (miniatura opaca, título, subtítulo e botão recolher/expandir `>= 48.dp`).
  2. Barra de progresso / seek (`NuvioGlassSlider` com cápsula lente 3D v3.1).
  3. Linha de transporte (`PlayerTransportRow`: `-10s`, `Anterior`, `Pausar/Tocar` translúcido v3.1, `Próximo`, `+10s`).
  4. **Sem `PlayerVolumeRow`:** segue diretamente para `FilmBottomActionsRow` (`Legendas`, `Áudio`, `Fontes`, `Velocidade/Timer`) ou `MusicBottomActionsRow` (`Fila`, `Letras`, `Repetir`, `Aleatório`).
- **Ganho de ergonomia:** libera ~`52.dp` verticais no `Remote` expandido, mantendo o D-Pad / `PrecisionSwipePad` mais respirável em telas de `360.dp`.

---

## 5.20 Sub-aba `Live TV` em `Apps` + Barra de até 5 Sub-abas + `Ajustes`

A funcionalidade de **Live TV** passa a ser uma sub-aba dedicada dentro da aba **`Apps` (Modo Nuvio)**, seguindo o mesmo padrão estrutural de `AppsYouTubeTab.kt` (camada de conteúdo **100% opaca**, zero vidro em listas/cards/chips/botões internos) e ligada diretamente ao modelo real `NuvioLiveTvScreen` do bridge `LIVETV`.

### 5.20.1 Barra Superior `AppsSubTabSegmentedControl` com até 5 Sub-abas

| Ordem | Enum `AppsSubTab` | Rótulo PT-BR | Rótulo EN | Visibilidade Padrão | Pode Ocultar? |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `WATCH` | `Assistir` | `Watch` | Visível (`true`) | Sim |
| 2 | `MUSIC` | `Música` | `Music` | Visível (`true`) | Sim |
| 3 | `YOUTUBE` | `YouTube` | `YouTube` | Visível (`true`) | Sim |
| 4 | `LIVE_TV` | `Live TV` | `Live TV` | Visível (`true`) | Sim |
| 5 | `MODULES` | `Módulos` | `Modules` | Visível (`true`) | **Não** (`Sempre visível`) |

#### Regra de Responsividade para 5 Itens em `360.dp`
- **5 sub-abas visíveis:** o `LiquidSegmentedControl` dentro da cápsula Liquid Glass adota **scroll horizontal suave (`horizontalScroll`)** com largura intrínseca por segmento (`paddingHorizontal = 12.dp`, fonte `12.sp` Medium, `maxLines = 1`, `softWrap = false`, altura tátil `>= 48.dp`) e auto-scroll suave para manter o item selecionado visível, garantindo **0 truncamentos** em `360.dp`.
- **2 a 4 sub-abas visíveis:** mantém distribuição proporcional (`weight(1f)`) sem scroll (`11.sp` com 4 itens; `12.sp` com 2–3 itens).
- **1 sub-aba visível (`Módulos` apenas):** oculta o controle segmentado e exibe pílula discreta `Módulos`.

---

### 5.20.2 Anatomia da Sub-aba `Live TV` (`NuvioLiveTvScreen` — 100% Opaca)

1. **Chips Horizontais de Estágios (`stages: List<NuvioLiveTvStage>`):**
   - Exemplos reais enviados pelo Nuvio HTPC: `Sports`, `Canais`, `Favoritos`, `Guia`.
   - Linha com `horizontalScroll` (`Arrangement.spacedBy(8.dp)`), hitboxes `>= 48.dp` (pílula visual `34.dp`).
   - Chip ativo: `PillActiveBgTop/Bottom` + `PillActiveBorder` + `PillActiveFg` (zero branco chapado). Chip inativo: `ContentCellSurface` + `ContentBorder` + `TextSecondary`.
2. **Cabeçalho (`heading` e `sub`):**
   - `heading`: `15.sp` SemiBold (`TextPrimary`).
   - `sub` (opcional): `12.sp` Regular (`TextSecondary`).
3. **Lista Vertical de Canais / Eventos (`items: List<NuvioLiveTvItem>` — 100% Opaca):**
   - Card `ContentCardSurface` (`RoundedCornerShape(16.dp)`, borda `1.dp ContentBorder`, espaçamento vertical `10.dp`, toque único enviando `item.action` + `Haptics.tap`).
   - **Thumbnail opcional (`picture`):** `84.dp × 48.dp` (`16:9`, cantos `10.dp`); quando ausente, exibe badge compacto com `slot` em `ContentCellSurface`.
   - **Metadados:** `title` (`13.5.sp` SemiBold, `TextPrimary`, até 2 linhas) + `sub` / `slot` (`12.sp`, `TextSecondary`).
   - **Badge `AO VIVO` (`live == true`):** pílula compacta `#DC2626` com texto `#FFFFFF` `10.sp` Bold (`contraste >= 5.1:1` em Dark e Light).
   - **Barra de progresso (`progress` `0..100`):** renderizada na base interna do card quando `progress > 0`, altura `3.dp`, trilho `ContentBorder`, preenchimento `#EF4444`.
4. **Linha de Botões de Ação (`buttons: List<NuvioLiveTvButton>`):**
   - Linha horizontal (`horizontalScroll` se necessário, `Arrangement.spacedBy(8.dp)`), botões opacos `>= 48.dp`.
   - `accent == true`: destaque translúcido/acento (`PillActiveBgTop/Bottom` + `PillActiveBorder` + `PillActiveFg`, contraste `>= 4.5:1`); `accent == false`: `ContentCellSurface` + `ContentBorder` + `TextPrimary`.

---

### 5.20.3 Matriz dos 4 Estados Reais da Sub-aba `Live TV`

| Estado | Condição Real | Comportamento Visual e Ações (`>= 48.dp`) |
| :--- | :--- | :--- |
| **1. Ativo e Populado** | Bridge conectado + `liveTv != null` + `items.isNotEmpty()` | Chips de `stages` (`Sports`, `Canais`, ...), `heading`/`sub`, cards opacos com `AO VIVO` e `progress`, e linha de `buttons`. |
| **2. Fechado na TV** | Bridge conectado + `liveTv == null` | Card opaco centralizado (`"Live TV fechado na TV"` + `"Abra o módulo Live TV no Nuvio HTPC para ver canais e jogos ao vivo aqui."`) + botão **`Abrir Live TV na TV`** (`>= 48.dp`, envia tecla `V`). |
| **3. Estágio Sem Itens** | `liveTv != null` + `items.isEmpty()` | Mantém chips de `stages` e `buttons` acessíveis + card opaco exibindo `liveTv.empty` (ou fallback `"Nenhum canal ou evento neste estágio."`). |
| **4. Bridge Desconectado** | `bridgeStatus != CONNECTED` | Mesmo estado offline padrão de `AppsYouTubeTab`. |

---

### 5.20.4 Atualização em `Configurações > Sub-abas da aba Apps` (`AppsSubTabsSettingsCard.kt`)

Adicionar a linha opaca **`Live TV`** (*"Esportes, canais e eventos ao vivo"*) com `NuvioGlassSwitch` (padrão `ON`) entre `YouTube` e `Módulos` (`Sempre visível`).

---

### 5.20.5 Entregáveis de Aprovação (`ui/mockups/`)

- [`mockup-apps-livetv-dark.png`](../mockups/mockup-apps-livetv-dark.png) e [`mockup-apps-livetv-light.png`](../mockups/mockup-apps-livetv-light.png) — `Apps > Live TV` populado (barra de 5 sub-abas sem truncar, chips `Sports | Canais | Favoritos | Guia`, cards opacos com `AO VIVO` e progresso, e botões de ação).
- [`mockup-apps-livetv-empty-dark.png`](../mockups/mockup-apps-livetv-empty-dark.png) e [`mockup-apps-livetv-empty-light.png`](../mockups/mockup-apps-livetv-empty-light.png) — `Apps > Live TV` fechado na TV com CTA `Abrir Live TV na TV`.
- [`mockup-remote-player-no-vol-dark.png`](../mockups/mockup-remote-player-no-vol-dark.png) e [`mockup-remote-player-no-vol-light.png`](../mockups/mockup-remote-player-no-vol-light.png) — `Remote > Player expandido` sem a barra de volume (`PlayerVolumeRow`).
