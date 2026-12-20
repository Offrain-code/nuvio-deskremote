package com.nuvio.remote.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.nuvio.remote.connection.NuvioNowPlaying
import com.nuvio.remote.connection.NuvioScreenState
import com.nuvio.remote.connection.formatMediaTime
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

private const val CAST_AVATAR_MAX_PX = 180

/**
 * Floating Watch-along Trivia sheet (GlassVariant.REGULAR, NuvioRadius.xl = 24.dp)
 * showing spoiler-safe facts and cast members up to the current playback minute
 * (DESIGN-SPEC.md section 5.21.6.2).
 */
@Composable
fun PlayerTriviaSheetBody(nowPlaying: NuvioNowPlaying?, onDismiss: () -> Unit) {
    val scheme = LocalNuvioColors.current
    val lang = LocalAppLanguage.current
    val langCode = if (lang == ResolvedLanguage.PT_BR) "pt-BR" else "en"
    val rawTitle = nowPlaying?.title.orEmpty()
    var loading by remember(rawTitle, langCode) { mutableStateOf(rawTitle.isNotBlank()) }
    var bundle by remember(rawTitle, langCode) { mutableStateOf<WatchAlongTriviaBundle?>(null) }

    LaunchedEffect(rawTitle, langCode) {
        if (rawTitle.isBlank()) {
            loading = false
            bundle = null
        } else {
            loading = true
            bundle = WatchAlongTriviaService.loadForTitle(rawTitle, langCode)
            loading = false
        }
    }

    val livePos = nowPlaying?.positionAt(System.currentTimeMillis()) ?: 0L
    val duration = nowPlaying?.durationMs ?: 0L
    val currentFrac = if (duration > 0L) (livePos.toFloat() / duration.toFloat()).coerceIn(0f, 1f) else 0.35f

    val visibleFacts = remember(bundle, currentFrac) {
        bundle?.facts
            ?.filter { it.unlockProgressFrac <= currentFrac }
            ?.sortedByDescending { it.unlockProgressFrac }
            .orEmpty()
    }
    val visibleCast = remember(bundle, currentFrac) {
        bundle?.cast
            ?.filter { it.unlockProgressFrac <= currentFrac }
            .orEmpty()
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(max = 520.dp),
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
            unlockedCount = visibleFacts.size,
            totalCount = bundle?.facts?.size ?: 0,
            sourceLabel = bundle?.sourceLabel ?: "Wikipedia / Wikidata",
            langBadge = if (lang == ResolvedLanguage.PT_BR) "PT-BR" else "EN",
            onDismiss = onDismiss,
        )

        when {
            loading -> TriviaStateCard(
                text = l10n("Loading trivia…", "Carregando curiosidades…"),
            )
            bundle == null -> TriviaStateCard(
                text = l10n(
                    "No trivia available for this title.",
                    "Sem curiosidades disponíveis para este título.",
                ),
            )
            visibleFacts.isEmpty() && visibleCast.isEmpty() -> TriviaStateCard(
                text = l10n(
                    "Start of movie (no trivia unlocked yet to avoid spoilers).",
                    "Início do filme (nenhuma curiosidade liberada ainda para evitar spoilers).",
                ),
            )
            else -> TriviaSheetBody(
                cast = visibleCast,
                facts = visibleFacts,
                durationMs = duration,
            )
        }
    }
}

@Composable
private fun TriviaSheetHeader(
    title: String,
    unlockedCount: Int,
    totalCount: Int,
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
            modifier = Modifier.weight(1f),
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
                )
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(NuvioRadius.xs))
                        .background(scheme.contentCellSurface)
                        .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.xs))
                        .padding(horizontal = 6.dp, vertical = 2.dp),
                ) {
                    NuvioText(
                        text = l10n("● Spoiler-free", "● Sem spoilers"),
                        style = NuvioTypography.KeyShortcutBadge,
                        color = scheme.statusOnlineOnCell,
                    )
                }
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(NuvioRadius.xs))
                        .background(scheme.contentCellSurface)
                        .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.xs))
                        .padding(horizontal = 6.dp, vertical = 2.dp),
                ) {
                    NuvioText(
                        text = langBadge,
                        style = NuvioTypography.KeyShortcutBadge,
                        color = scheme.textSecondary,
                    )
                }
            }
            NuvioText(
                text = title,
                style = NuvioTypography.KeyLabelPrimary,
                color = scheme.textPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            if (totalCount > 0) {
                NuvioText(
                    text = l10n(
                        "$unlockedCount of $totalCount so far • $sourceLabel",
                        "$unlockedCount de $totalCount até agora • $sourceLabel",
                    ),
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
private fun TriviaSheetBody(cast: List<WatchAlongCastMember>, facts: List<WatchAlongTriviaFact>, durationMs: Long) {
    val scheme = LocalNuvioColors.current
    LazyColumn(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        if (cast.isNotEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    NuvioText(
                        text = l10n("CAST ON SCREEN", "ELENCO EM CENA"),
                        style = NuvioTypography.SectionMicroTitle,
                        color = scheme.textMuted,
                    )
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        items(cast, key = { it.actorName }) { member ->
                            CastAvatarItem(member = member)
                        }
                    }
                }
            }
        }

        if (facts.isNotEmpty()) {
            item {
                NuvioText(
                    text = l10n("SO FAR", "ATÉ AGORA"),
                    style = NuvioTypography.SectionMicroTitle,
                    color = scheme.textMuted,
                )
            }
            items(facts, key = { it.id }) { fact ->
                val timestampMs = if (durationMs > 0L) (fact.unlockProgressFrac * durationMs).toLong() else 0L
                TriviaFactCard(fact = fact, timestampMs = timestampMs)
            }
        }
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
        modifier = Modifier.width(74.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Box(
            modifier = Modifier
                .size(56.dp)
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
private fun TriviaFactCard(fact: WatchAlongTriviaFact, timestampMs: Long) {
    val scheme = LocalNuvioColors.current
    val playerAccent = accentForScreen(NuvioScreenState.PLAYER)

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(NuvioRadius.md))
            .background(scheme.contentCellSurface)
            .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.md))
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(5.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            NuvioText(
                text = fact.tag,
                style = NuvioTypography.KeyShortcutBadge.copy(fontWeight = FontWeight.SemiBold),
                color = playerAccent.primary,
            )
            if (timestampMs > 0L) {
                NuvioText(
                    text = formatMediaTime(timestampMs),
                    style = NuvioTypography.TabularMeta,
                    color = scheme.textMuted,
                )
            }
        }
        NuvioText(
            text = fact.text,
            style = NuvioTypography.BodyRegular,
            color = scheme.textPrimary,
        )
    }
}
