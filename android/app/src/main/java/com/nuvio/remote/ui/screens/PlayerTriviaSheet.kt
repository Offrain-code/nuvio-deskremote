package com.nuvio.remote.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Close
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.nuvio.remote.connection.NuvioNowPlaying
import com.nuvio.remote.connection.NuvioScreenState
import com.nuvio.remote.media.WatchAlongCastMember
import com.nuvio.remote.media.WatchAlongTriviaBundle
import com.nuvio.remote.media.WatchAlongTriviaFact
import com.nuvio.remote.media.WatchAlongTriviaService
import com.nuvio.remote.ui.components.NuvioIcon
import com.nuvio.remote.ui.components.NuvioText
import com.nuvio.remote.ui.components.rememberRemoteBitmap
import com.nuvio.remote.ui.i18n.LocalAppLanguage
import com.nuvio.remote.ui.i18n.ResolvedLanguage
import com.nuvio.remote.ui.i18n.l10n
import com.nuvio.remote.ui.theme.LocalNuvioColors
import com.nuvio.remote.ui.theme.NuvioRadius
import com.nuvio.remote.ui.theme.NuvioTypography
import com.nuvio.remote.ui.theme.accentForScreen

private const val CAST_AVATAR_MAX_PX = 240
private const val SHEET_MAX_HEIGHT_FRACTION = 0.88f

/**
 * Floating Watch-along Trivia sheet (GlassVariant.REGULAR, NuvioRadius.xl = 24.dp)
 * showing spoiler-safe multi-section trivia and cast/character portraits
 * (DESIGN-SPEC.md section 5.21.6.2).
 */
@Composable
fun PlayerTriviaSheetBody(nowPlaying: NuvioNowPlaying?, onDismiss: () -> Unit) {
    val scheme = LocalNuvioColors.current
    val lang = LocalAppLanguage.current
    val langCode = if (lang == ResolvedLanguage.PT_BR) "pt-BR" else "en"
    val rawTitle = nowPlaying?.title.orEmpty()
    val rawSubtitle = nowPlaying?.subtitle?.takeIf { it.isNotBlank() }
    val mediaContext = remember(rawTitle, rawSubtitle) {
        WatchAlongTriviaService.inferMediaContext(rawTitle, rawSubtitle)
    }

    var loading by remember(rawTitle, rawSubtitle, langCode) { mutableStateOf(rawTitle.isNotBlank()) }
    var bundle by remember(rawTitle, rawSubtitle, langCode) { mutableStateOf<WatchAlongTriviaBundle?>(null) }
    var selectedCategory by remember(rawTitle, langCode) { mutableStateOf<String?>(null) }

    LaunchedEffect(rawTitle, rawSubtitle, langCode) {
        if (rawTitle.isBlank()) {
            loading = false
            bundle = null
        } else {
            loading = true
            bundle = WatchAlongTriviaService.loadForTitle(rawTitle, langCode, mediaContext)
            loading = false
        }
    }

    val livePos = nowPlaying?.positionAt(System.currentTimeMillis()) ?: 0L
    val duration = nowPlaying?.durationMs ?: 0L
    val currentFrac = if (duration > 0L) (livePos.toFloat() / duration.toFloat()).coerceIn(0f, 1f) else 1f

    val allMiniCards = remember(bundle, currentFrac) {
        val raw = bundle?.facts?.filter { it.unlockProgressFrac <= currentFrac }.orEmpty()
        splitTriviaIntoMiniCards(raw)
    }
    val visibleCast = remember(bundle, currentFrac) {
        bundle?.cast?.filter { it.unlockProgressFrac <= currentFrac }.orEmpty()
    }
    val categories = remember(allMiniCards) { allMiniCards.map { it.tag }.distinct() }
    val filteredFacts = remember(allMiniCards, selectedCategory) {
        if (selectedCategory == null) allMiniCards else allMiniCards.filter { it.tag == selectedCategory }
    }
    val dynamicFacts = remember(filteredFacts, currentFrac) {
        selectDynamicTriviaWindow(filteredFacts, currentFrac)
    }

    val maxSheetHeight = (LocalConfiguration.current.screenHeightDp * SHEET_MAX_HEIGHT_FRACTION).dp

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(max = maxSheetHeight)
            .navigationBarsPadding(),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box(
            modifier = Modifier
                .align(Alignment.CenterHorizontally)
                .width(36.dp)
                .height(4.dp)
                .clip(CircleShape)
                .background(scheme.textMuted.copy(alpha = 0.45f)),
        )

        TriviaSheetHeader(
            title = bundle?.title ?: rawTitle.ifBlank { l10n("Nuvio Player", "Player Nuvio") },
            episodeSubtitle = rawSubtitle,
            factCount = dynamicFacts.size,
            totalFactCount = filteredFacts.size,
            sourceLabel = bundle?.sourceLabel ?: "Wikipedia / Wikidata",
            langBadge = if (lang == ResolvedLanguage.PT_BR) "PT-BR" else "EN",
            onDismiss = onDismiss,
        )

        when {
            loading -> TriviaStateCard(
                text = l10n("Loading trivia and cast…", "Carregando curiosidades e elenco…"),
            )
            bundle == null -> TriviaStateCard(
                text = l10n(
                    "No trivia available for this title.",
                    "Sem curiosidades disponíveis para este título.",
                ),
            )
            dynamicFacts.isEmpty() && visibleCast.isEmpty() -> TriviaStateCard(
                text = l10n(
                    "No spoiler-free trivia found for this title.",
                    "Nenhuma curiosidade sem spoilers encontrada para este título.",
                ),
            )
            else -> TriviaSheetContent(
                cast = visibleCast,
                categories = categories,
                selectedCategory = selectedCategory,
                onSelectCategory = { selectedCategory = it },
                facts = dynamicFacts,
                modifier = Modifier.weight(1f, fill = false),
            )
        }
    }
}

@Composable
private fun TriviaSheetHeader(
    title: String,
    episodeSubtitle: String?,
    factCount: Int,
    totalFactCount: Int,
    sourceLabel: String,
    langBadge: String,
    onDismiss: () -> Unit,
) {
    val scheme = LocalNuvioColors.current
    val playerAccent = accentForScreen(NuvioScreenState.PLAYER)

    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.Top,
    ) {
        Column(
            modifier = Modifier.weight(1f).padding(end = 6.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                NuvioIcon(
                    imageVector = Icons.Rounded.AutoAwesome,
                    contentDescription = null,
                    tint = playerAccent.primary,
                    modifier = Modifier.size(14.dp),
                )
                NuvioText(
                    text = l10n("TRIVIA", "CURIOSIDADES"),
                    style = NuvioTypography.SectionMicroTitle,
                    color = scheme.textMuted,
                    maxLines = 1,
                    softWrap = false,
                )
            }
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                TriviaBadgePill(
                    text = l10n("● Spoiler-free", "● Sem spoilers"),
                    textColor = scheme.statusOnlineOnCell,
                )
                TriviaBadgePill(
                    text = langBadge,
                    textColor = scheme.textSecondary,
                )
            }
            NuvioText(
                text = title,
                style = NuvioTypography.CardTitle,
                color = scheme.textPrimary,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            if (!episodeSubtitle.isNullOrBlank()) {
                NuvioText(
                    text = episodeSubtitle,
                    style = NuvioTypography.KeyLabelCompact,
                    color = scheme.textSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            if (factCount > 0) {
                val countLabel = if (totalFactCount > factCount) {
                    l10n(
                        "$factCount of $totalFactCount live facts • $sourceLabel",
                        "$factCount de $totalFactCount curiosidades agora • $sourceLabel",
                    )
                } else {
                    l10n(
                        "$factCount spoiler-free facts • $sourceLabel",
                        "$factCount curiosidades sem spoilers • $sourceLabel",
                    )
                }
                NuvioText(
                    text = countLabel,
                    style = NuvioTypography.TabularMeta,
                    color = scheme.textMuted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
        Box(
            modifier = Modifier
                .size(48.dp)
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                    onClick = onDismiss,
                ),
            contentAlignment = Alignment.Center,
        ) {
            Box(
                modifier = Modifier
                    .size(34.dp)
                    .clip(CircleShape)
                    .background(scheme.contentCellSurface)
                    .border(1.dp, scheme.contentBorder, CircleShape),
                contentAlignment = Alignment.Center,
            ) {
                NuvioIcon(
                    imageVector = Icons.Rounded.Close,
                    contentDescription = l10n("Close", "Fechar"),
                    tint = scheme.textPrimary,
                    modifier = Modifier.size(16.dp),
                )
            }
        }
    }
}

@Composable
private fun TriviaBadgePill(text: String, textColor: androidx.compose.ui.graphics.Color) {
    val scheme = LocalNuvioColors.current
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(NuvioRadius.xs))
            .background(scheme.contentCellSurface)
            .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.xs))
            .padding(horizontal = 7.dp, vertical = 2.dp),
    ) {
        NuvioText(
            text = text,
            style = NuvioTypography.KeyShortcutBadge,
            color = textColor,
            maxLines = 1,
            softWrap = false,
        )
    }
}

@Composable
private fun TriviaStateCard(text: String) {
    val scheme = LocalNuvioColors.current
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(NuvioRadius.md))
            .background(scheme.contentCellSurface)
            .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.md))
            .padding(horizontal = 14.dp, vertical = 18.dp),
        contentAlignment = Alignment.Center,
    ) {
        NuvioText(
            text = text,
            style = NuvioTypography.BodyRegular,
            color = scheme.textSecondary,
            textAlign = TextAlign.Center,
        )
    }
}

@Composable
private fun TriviaSheetContent(
    cast: List<WatchAlongCastMember>,
    categories: List<String>,
    selectedCategory: String?,
    onSelectCategory: (String?) -> Unit,
    facts: List<WatchAlongTriviaFact>,
    modifier: Modifier = Modifier,
) {
    val scheme = LocalNuvioColors.current
    LazyColumn(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        if (cast.isNotEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    NuvioText(
                        text = l10n("CAST & CHARACTERS", "ELENCO E PERSONAGENS"),
                        style = NuvioTypography.SectionMicroTitle,
                        color = scheme.textMuted,
                    )
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        items(cast, key = { "${it.actorName}:${it.characterName}" }) { member ->
                            CastAvatarItem(member = member)
                        }
                    }
                }
            }
        }

        if (categories.size > 1) {
            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    TriviaFilterChip(
                        label = l10n("All", "Tudo"),
                        selected = selectedCategory == null,
                        onClick = { onSelectCategory(null) },
                    )
                    categories.forEach { category ->
                        TriviaFilterChip(
                            label = category,
                            selected = selectedCategory == category,
                            onClick = { onSelectCategory(category) },
                        )
                    }
                }
            }
        }

        if (facts.isNotEmpty()) {
            items(facts, key = { it.id }) { fact ->
                TriviaFactCard(fact = fact)
            }
        }
    }
}

@Composable
private fun TriviaFilterChip(label: String, selected: Boolean, onClick: () -> Unit) {
    val scheme = LocalNuvioColors.current
    val playerAccent = accentForScreen(NuvioScreenState.PLAYER)
    val shape = RoundedCornerShape(NuvioRadius.pill)
    Box(
        modifier = Modifier
            .clip(shape)
            .background(if (selected) playerAccent.surfaceTint else scheme.contentCellSurface)
            .border(
                width = 1.dp,
                color = if (selected) playerAccent.primary else scheme.contentBorder,
                shape = shape,
            )
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 6.dp),
    ) {
        NuvioText(
            text = label,
            style = NuvioTypography.KeyShortcutBadge.copy(
                fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
            ),
            color = if (selected) playerAccent.primary else scheme.textSecondary,
            maxLines = 1,
            softWrap = false,
        )
    }
}

@Composable
private fun CastAvatarItem(member: WatchAlongCastMember) {
    val scheme = LocalNuvioColors.current
    val photo = rememberRemoteBitmap(member.photoUrl, maxDimensionPx = CAST_AVATAR_MAX_PX)
    val initials = remember(member.actorName) {
        member.actorName
            .split(' ')
            .filter { it.isNotBlank() }
            .take(2)
            .joinToString("") { it.first().uppercase() }
            .ifBlank { "?" }
    }

    Column(
        modifier = Modifier.width(84.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Box(
            modifier = Modifier
                .size(64.dp)
                .clip(CircleShape)
                .background(scheme.contentCellSurface)
                .border(1.dp, scheme.contentBorder, CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            if (photo != null) {
                Image(
                    bitmap = photo.asImageBitmap(),
                    contentDescription = member.actorName,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.matchParentSize(),
                )
            } else {
                NuvioText(
                    text = initials,
                    style = NuvioTypography.KeyLabelPrimary,
                    color = scheme.textSecondary,
                )
            }
        }
        NuvioText(
            text = member.actorName,
            style = NuvioTypography.KeyLabelCompact.copy(fontWeight = FontWeight.SemiBold),
            color = scheme.textPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            textAlign = TextAlign.Center,
        )
        NuvioText(
            text = member.characterName,
            style = NuvioTypography.KeyShortcutBadge,
            color = scheme.textSecondary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            textAlign = TextAlign.Center,
        )
    }
}

@Composable
private fun TriviaFactCard(fact: WatchAlongTriviaFact) {
    val scheme = LocalNuvioColors.current
    val playerAccent = accentForScreen(NuvioScreenState.PLAYER)

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(NuvioRadius.md))
            .background(scheme.contentCellSurface)
            .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.md))
            .padding(horizontal = 13.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(5.dp),
    ) {
        NuvioText(
            text = fact.tag,
            style = NuvioTypography.KeyShortcutBadge.copy(fontWeight = FontWeight.SemiBold),
            color = playerAccent.primary,
            maxLines = 1,
            softWrap = false,
        )
        NuvioText(
            text = fact.text,
            style = NuvioTypography.BodyRegular.copy(lineHeight = 20.sp),
            color = scheme.textPrimary,
        )
    }
}

private const val MINI_CARD_MAX_CHARS = 220
private const val DYNAMIC_TRIVIA_WINDOW_SIZE = 3
private val SENTENCE_SPLIT_REGEX = Regex("(?<=[.!?])\\s+")

internal fun selectDynamicTriviaWindow(
    facts: List<WatchAlongTriviaFact>,
    progressFrac: Float,
    windowSize: Int = DYNAMIC_TRIVIA_WINDOW_SIZE,
): List<WatchAlongTriviaFact> {
    if (facts.size <= windowSize || windowSize <= 0) return facts
    val totalBatches = (facts.size + windowSize - 1) / windowSize
    val clamped = progressFrac.coerceIn(0f, 0.999f)
    val batchIdx = (clamped * totalBatches).toInt().coerceIn(0, totalBatches - 1)
    val start = batchIdx * windowSize
    val end = (start + windowSize).coerceAtMost(facts.size)
    return facts.subList(start, end)
}

internal fun splitTriviaIntoMiniCards(facts: List<WatchAlongTriviaFact>): List<WatchAlongTriviaFact> {
    val result = mutableListOf<WatchAlongTriviaFact>()
    for (fact in facts) {
        val clean = fact.text.trim()
        if (clean.length <= MINI_CARD_MAX_CHARS) {
            result += fact
            continue
        }
        val chunks = chunkTriviaSentences(clean)
        if (chunks.size <= 1) {
            result += fact
        } else {
            chunks.forEachIndexed { idx, chunk ->
                result += fact.copy(
                    id = "${fact.id}#${idx + 1}",
                    text = chunk,
                )
            }
        }
    }
    return result
}

private fun chunkTriviaSentences(text: String): List<String> {
    val sentences = text.split(SENTENCE_SPLIT_REGEX).map { it.trim() }.filter { it.isNotEmpty() }
    if (sentences.size <= 1) return listOf(text)
    val chunks = mutableListOf<String>()
    val current = StringBuilder()
    for (sentence in sentences) {
        val projected = if (current.isEmpty()) sentence.length else current.length + 1 + sentence.length
        if (current.isNotEmpty() && projected > MINI_CARD_MAX_CHARS) {
            chunks += current.toString()
            current.clear()
        }
        if (current.isNotEmpty()) current.append(' ')
        current.append(sentence)
    }
    if (current.isNotEmpty()) chunks += current.toString()
    return chunks
}
