package com.nuvio.remote.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.LiveTv
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.nuvio.remote.connection.NuvioBridgeStateHolder
import com.nuvio.remote.connection.NuvioLiveTvButton
import com.nuvio.remote.connection.NuvioLiveTvItem
import com.nuvio.remote.connection.NuvioLiveTvScreen
import com.nuvio.remote.connection.NuvioLiveTvStage
import com.nuvio.remote.ui.components.Haptics
import com.nuvio.remote.ui.components.NuvioIcon
import com.nuvio.remote.ui.components.NuvioText
import com.nuvio.remote.ui.components.rememberRemoteBitmap
import com.nuvio.remote.ui.i18n.LocalAppLanguage
import com.nuvio.remote.ui.i18n.l10n
import com.nuvio.remote.ui.theme.LocalHapticsEnabled
import com.nuvio.remote.ui.theme.LocalNuvioColors
import com.nuvio.remote.ui.theme.NuvioTypography
import com.nuvio.remote.ui.theme.nuvioScrollFreeze
import com.nuvio.remote.ui.theme.nuvioScrollableContentPadding

private val LIVE_BADGE_BG = Color(0xFFDC2626)
private val LIVE_PROGRESS_FILL = Color(0xFFEF4444)
private const val LIVETV_THUMB_MAX_PX = 256

/**
 * Host wiring [NuvioBridgeStateHolder.phase3] into [AppsLiveTvTab].
 */
@Composable
fun AppsLiveTvTabHost(
    bridgeConnected: Boolean,
    bridge: NuvioBridgeStateHolder,
    onKey: (String) -> Unit,
    extraBottom: Dp = 0.dp,
) {
    val liveTv by bridge.phase3.liveTv.collectAsState()
    AppsLiveTvTab(
        bridgeConnected = bridgeConnected,
        screen = liveTv,
        onLiveTvDo = { args -> bridge.phase3.sendLiveTvDo(args) },
        onOpenLiveTvOnTv = { onKey("V") },
        extraBottom = extraBottom,
    )
}

/**
 * Live TV sub-tab inside Apps (DESIGN-SPEC.md section 5.20).
 * 100% opaque content layer (zero glass on stage chips, channel/sports cards, or action buttons).
 */
@Composable
fun AppsLiveTvTab(
    bridgeConnected: Boolean,
    screen: NuvioLiveTvScreen?,
    onLiveTvDo: (List<String>) -> Unit,
    onOpenLiveTvOnTv: () -> Unit,
    extraBottom: Dp = 0.dp,
) {
    val lang = LocalAppLanguage.current
    val ctx = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .nuvioScrollFreeze(),
        contentPadding = nuvioScrollableContentPadding(
            horizontal = 16.dp,
            extraTop = 8.dp,
            extraBottom = 16.dp + extraBottom,
        ),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        if (!bridgeConnected) {
            item(key = "livetv-offline") {
                LiveTvStateCard(
                    title = l10n(lang, "Bridge disconnected", "Bridge desconectada"),
                    body = l10n(
                        lang,
                        "Connect to Nuvio HTPC to browse Live TV, Sports and channels here.",
                        "Conecte-se ao Nuvio HTPC para ver Live TV, Sports e canais por aqui.",
                    ),
                    ctaLabel = null,
                    onCta = null,
                )
            }
            return@LazyColumn
        }

        if (screen == null) {
            item(key = "livetv-closed") {
                LiveTvStateCard(
                    title = l10n(lang, "Live TV is closed on TV", "Live TV fechado na TV"),
                    body = l10n(
                        lang,
                        "Open the Live TV module on Nuvio HTPC to browse channels and live sports here.",
                        "Abra o módulo Live TV no Nuvio HTPC para ver canais e jogos ao vivo aqui.",
                    ),
                    ctaLabel = l10n(lang, "Open Live TV on TV", "Abrir Live TV na TV"),
                    onCta = {
                        if (hapticsEnabled) Haptics.action(ctx)
                        onOpenLiveTvOnTv()
                    },
                )
            }
            return@LazyColumn
        }

        if (screen.stages.isNotEmpty()) {
            item(key = "livetv-stages") {
                LiveTvStagesRow(
                    stages = screen.stages,
                    activeStage = screen.stage,
                    onSelectStage = { stageName ->
                        if (hapticsEnabled) Haptics.action(ctx)
                        onLiveTvDo(listOf("stage", stageName))
                    },
                )
            }
        }

        item(key = "livetv-heading") {
            LiveTvHeadingSection(heading = screen.heading, sub = screen.sub)
        }

        if (screen.items.isEmpty()) {
            item(key = "livetv-empty-stage") {
                LiveTvStateCard(
                    title = l10n(lang, "Nothing live here", "Nada ao vivo aqui"),
                    body = screen.empty ?: l10n(
                        lang,
                        "No channels or events listed in this stage.",
                        "Nenhum canal ou evento neste estágio.",
                    ),
                    ctaLabel = null,
                    onCta = null,
                )
            }
        } else {
            itemsIndexed(
                items = screen.items,
                key = { idx, item -> "livetv_${item.group}_${item.index}_$idx" },
            ) { _, item ->
                LiveTvEventCard(
                    item = item,
                    onClick = {
                        if (hapticsEnabled) Haptics.action(ctx)
                        onLiveTvDo(listOf("item", item.group, item.index.toString()))
                    },
                )
            }
        }

        if (screen.buttons.isNotEmpty()) {
            item(key = "livetv-buttons") {
                LiveTvActionButtonsRow(
                    buttons = screen.buttons,
                    onPress = { btn ->
                        if (hapticsEnabled) Haptics.action(ctx)
                        onLiveTvDo(listOf("btn", btn.group, btn.index.toString()))
                    },
                )
            }
        }
    }
}

@Composable
private fun LiveTvStagesRow(stages: List<NuvioLiveTvStage>, activeStage: String, onSelectStage: (String) -> Unit) {
    val scheme = LocalNuvioColors.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        stages.forEach { st ->
            val selected = st.name.equals(activeStage, ignoreCase = true)
            Box(
                modifier = Modifier
                    .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
                    .clickable { onSelectStage(st.name) },
                contentAlignment = Alignment.Center,
            ) {
                Box(
                    modifier = Modifier
                        .height(34.dp)
                        .clip(CircleShape)
                        .then(
                            if (selected) {
                                Modifier
                                    .background(
                                        Brush.verticalGradient(
                                            listOf(scheme.pillActiveBgTop, scheme.pillActiveBgBottom),
                                        ),
                                    )
                                    .border(1.dp, scheme.pillActiveBorder, CircleShape)
                            } else {
                                Modifier
                                    .background(scheme.contentCellSurface)
                                    .border(1.dp, scheme.contentBorder, CircleShape)
                            },
                        )
                        .padding(horizontal = 14.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    NuvioText(
                        text = st.label,
                        style = NuvioTypography.KeyLabelCompact.copy(
                            fontSize = 12.sp,
                            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
                        ),
                        color = if (selected) scheme.pillActiveFg else scheme.textSecondary,
                        maxLines = 1,
                        softWrap = false,
                    )
                }
            }
        }
    }
}

@Composable
private fun LiveTvHeadingSection(heading: String, sub: String?) {
    val scheme = LocalNuvioColors.current
    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        NuvioText(
            text = heading,
            style = NuvioTypography.KeyLabelPrimary.copy(fontSize = 15.sp, fontWeight = FontWeight.SemiBold),
            color = scheme.textPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        if (!sub.isNullOrBlank()) {
            NuvioText(
                text = sub,
                style = NuvioTypography.KeyLabelCompact.copy(fontSize = 12.sp),
                color = scheme.textSecondary,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
private fun LiveTvEventCard(item: NuvioLiveTvItem, onClick: () -> Unit) {
    val scheme = LocalNuvioColors.current
    val lang = LocalAppLanguage.current
    val thumb = rememberRemoteBitmap(item.picture, maxDimensionPx = LIVETV_THUMB_MAX_PX)
    val clampedProgress = item.progress.coerceIn(0, 100)

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = 64.dp)
            .clip(RoundedCornerShape(16.dp))
            .background(scheme.contentCardSurface)
            .border(1.dp, scheme.contentBorder, RoundedCornerShape(16.dp))
            .clickable(onClick = onClick)
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (thumb != null) {
                Image(
                    bitmap = thumb.asImageBitmap(),
                    contentDescription = item.title,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .width(84.dp)
                        .height(48.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(scheme.contentCellSurface),
                )
            } else if (item.slot.isNotBlank()) {
                Box(
                    modifier = Modifier
                        .defaultMinSize(minWidth = 48.dp, minHeight = 40.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(scheme.contentCellSurface)
                        .border(1.dp, scheme.contentBorder, RoundedCornerShape(10.dp))
                        .padding(horizontal = 8.dp, vertical = 6.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    NuvioText(
                        text = item.slot,
                        style = NuvioTypography.KeyShortcutBadge.copy(fontWeight = FontWeight.SemiBold),
                        color = scheme.textSecondary,
                        maxLines = 1,
                    )
                }
            }

            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    NuvioText(
                        text = item.title,
                        style = NuvioTypography.KeyLabelPrimary.copy(
                            fontSize = 13.5.sp,
                            fontWeight = FontWeight.SemiBold,
                        ),
                        color = scheme.textPrimary,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f),
                    )
                    if (item.live) {
                        Box(
                            modifier = Modifier
                                .clip(CircleShape)
                                .background(LIVE_BADGE_BG)
                                .padding(horizontal = 8.dp, vertical = 3.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            NuvioText(
                                text = l10n(lang, "LIVE", "AO VIVO"),
                                style = NuvioTypography.KeyShortcutBadge.copy(
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                ),
                                color = Color.White,
                                maxLines = 1,
                                softWrap = false,
                            )
                        }
                    }
                }
                val subtitle = item.sub?.takeIf { it.isNotBlank() }
                    ?: item.slot.takeIf { it.isNotBlank() && thumb != null }
                if (!subtitle.isNullOrBlank()) {
                    NuvioText(
                        text = subtitle,
                        style = NuvioTypography.KeyLabelCompact.copy(fontSize = 12.sp),
                        color = scheme.textSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }

        if (clampedProgress > 0) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(3.dp)
                    .clip(CircleShape)
                    .background(scheme.contentBorder),
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth(clampedProgress / 100f)
                        .fillMaxHeight()
                        .clip(CircleShape)
                        .background(LIVE_PROGRESS_FILL),
                )
            }
        }
    }
}

@Composable
private fun LiveTvActionButtonsRow(buttons: List<NuvioLiveTvButton>, onPress: (NuvioLiveTvButton) -> Unit) {
    val scheme = LocalNuvioColors.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        buttons.forEach { btn ->
            Box(
                modifier = Modifier
                    .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .then(
                        if (btn.accent) {
                            Modifier
                                .background(
                                    Brush.verticalGradient(
                                        listOf(scheme.pillActiveBgTop, scheme.pillActiveBgBottom),
                                    ),
                                )
                                .border(1.dp, scheme.pillActiveBorder, RoundedCornerShape(14.dp))
                        } else {
                            Modifier
                                .background(scheme.contentCellSurface)
                                .border(1.dp, scheme.contentBorder, RoundedCornerShape(14.dp))
                        },
                    )
                    .clickable { onPress(btn) }
                    .padding(horizontal = 14.dp, vertical = 10.dp),
                contentAlignment = Alignment.Center,
            ) {
                NuvioText(
                    text = btn.label,
                    style = NuvioTypography.KeyLabelCompact.copy(
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                    ),
                    color = if (btn.accent) scheme.pillActiveFg else scheme.textPrimary,
                    maxLines = 1,
                    softWrap = false,
                )
            }
        }
    }
}

@Composable
private fun LiveTvStateCard(title: String, body: String, ctaLabel: String?, onCta: (() -> Unit)?) {
    val scheme = LocalNuvioColors.current
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(scheme.contentCardSurface)
            .border(1.dp, scheme.contentBorder, RoundedCornerShape(18.dp))
            .padding(20.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Box(
            modifier = Modifier
                .size(48.dp)
                .clip(CircleShape)
                .background(scheme.contentCellSurface)
                .border(1.dp, scheme.contentBorder, CircleShape),
            contentAlignment = Alignment.Center,
        ) {
            NuvioIcon(
                imageVector = Icons.Rounded.LiveTv,
                contentDescription = null,
                tint = scheme.textPrimary,
                modifier = Modifier.size(22.dp),
            )
        }
        NuvioText(
            text = title,
            style = NuvioTypography.KeyLabelPrimary.copy(fontSize = 15.sp, fontWeight = FontWeight.SemiBold),
            color = scheme.textPrimary,
            textAlign = TextAlign.Center,
        )
        NuvioText(
            text = body,
            style = NuvioTypography.KeyLabelCompact.copy(fontSize = 12.5.sp),
            color = scheme.textSecondary,
            textAlign = TextAlign.Center,
        )
        if (!ctaLabel.isNullOrBlank() && onCta != null) {
            Box(
                modifier = Modifier
                    .padding(top = 4.dp)
                    .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
                    .clip(CircleShape)
                    .background(
                        Brush.verticalGradient(
                            listOf(scheme.pillActiveBgTop, scheme.pillActiveBgBottom),
                        ),
                    )
                    .border(1.dp, scheme.pillActiveBorder, CircleShape)
                    .clickable(onClick = onCta)
                    .padding(horizontal = 20.dp, vertical = 12.dp),
                contentAlignment = Alignment.Center,
            ) {
                NuvioText(
                    text = ctaLabel,
                    style = NuvioTypography.KeyLabelCompact.copy(
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                    ),
                    color = scheme.pillActiveFg,
                    maxLines = 1,
                )
            }
        }
    }
}
