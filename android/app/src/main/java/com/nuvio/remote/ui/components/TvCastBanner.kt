package com.nuvio.remote.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.VolumeOff
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.CastConnected
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.nuvio.remote.connection.CastDeviceProtocol
import com.nuvio.remote.connection.CastProfile
import com.nuvio.remote.connection.CastState
import com.nuvio.remote.connection.CastStreamStatus
import com.nuvio.remote.ui.i18n.l10n
import com.nuvio.remote.ui.theme.ClearContentShadow
import com.nuvio.remote.ui.theme.GlassVariant
import com.nuvio.remote.ui.theme.LocalHapticsEnabled
import com.nuvio.remote.ui.theme.LocalNuvioColors
import com.nuvio.remote.ui.theme.NuvioTypography
import com.nuvio.remote.ui.theme.nuvioGlass
import kotlinx.coroutines.delay

/**
 * 100% opaque active TV Cast banner shown in Portrait Screen tab (DESIGN-SPEC §5.16.3).
 */
@Composable
fun TvCastActiveBanner(
    castState: CastState,
    onChangeTarget: () -> Unit,
    onSelectProfile: (CastProfile) -> Unit,
    onToggleAudio: () -> Unit,
    onStopCast: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val scheme = LocalNuvioColors.current
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val accentColor = castStatusAccentColor(castState.status)

    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(scheme.contentCardSurface)
            .border(1.5.dp, accentColor, RoundedCornerShape(18.dp))
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        TvCastBannerHeader(
            castState = castState,
            accentColor = accentColor,
            onChangeTarget = {
                if (hapticsEnabled) Haptics.action(context)
                onChangeTarget()
            },
        )

        if (castState.device?.protocol == CastDeviceProtocol.WEB && castState.webReceiverUrl.isNotBlank()) {
            TvCastBannerWebUrlRow(url = castState.webReceiverUrl)
        }

        if (castState.status == CastStreamStatus.RUNNING) {
            TvCastBannerQualityRow(
                activeProfile = castState.profile,
                onSelectProfile = onSelectProfile,
            )
        }

        TvCastBannerActionsRow(
            audioEnabled = castState.audioEnabled,
            onToggleAudio = onToggleAudio,
            onStopCast = onStopCast,
        )
    }
}

@Composable
private fun castStatusAccentColor(status: CastStreamStatus): Color {
    val scheme = LocalNuvioColors.current
    return when (status) {
        CastStreamStatus.RUNNING -> scheme.statusOnline
        CastStreamStatus.STARTING -> scheme.statusWarning
        CastStreamStatus.ERROR -> scheme.statusError
        CastStreamStatus.IDLE -> scheme.contentBorder
    }
}

@Composable
private fun TvCastBannerHeader(castState: CastState, accentColor: Color, onChangeTarget: () -> Unit) {
    val scheme = LocalNuvioColors.current
    val deviceName = castState.device?.name ?: l10n("TV", "TV")
    val titleText = when (castState.status) {
        CastStreamStatus.RUNNING -> l10n("Casting • $deviceName", "Transmitindo • $deviceName")
        CastStreamStatus.STARTING -> l10n("Starting cast to $deviceName…", "Iniciando transmissão para $deviceName…")
        CastStreamStatus.ERROR -> l10n("Could not cast to TV", "Falha na transmissão")
        CastStreamStatus.IDLE -> ""
    }
    val audioTag = if (castState.audioEnabled) l10n("Audio On", "Com áudio") else l10n("Muted", "Mudo")
    val subtitleText = if (castState.status == CastStreamStatus.RUNNING) {
        "${l10n("Monitor PC", "Monitor PC")} ${castState.monitor} • ${castState.profile.label} • $audioTag"
    } else {
        castState.detail.orEmpty()
    }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = 48.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Box(
            modifier = Modifier
                .size(32.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(accentColor.copy(alpha = 0.14f))
                .border(1.dp, accentColor, RoundedCornerShape(10.dp)),
            contentAlignment = Alignment.Center,
        ) {
            NuvioIcon(
                imageVector = Icons.Rounded.CastConnected,
                contentDescription = null,
                tint = accentColor,
                modifier = Modifier.size(16.dp),
            )
        }
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            NuvioText(
                text = titleText,
                style = NuvioTypography.KeyLabelPrimary.copy(fontWeight = FontWeight.Bold),
                color = scheme.textPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            if (subtitleText.isNotBlank()) {
                NuvioText(
                    text = subtitleText,
                    style = NuvioTypography.KeyLabelCompact,
                    color = scheme.textSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
        CastCompactActionPill(
            label = l10n("Change TV", "Trocar TV"),
            highlighted = false,
            onClick = onChangeTarget,
        )
    }
}

@Composable
private fun TvCastBannerWebUrlRow(url: String) {
    val scheme = LocalNuvioColors.current
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    var copied by remember { mutableStateOf(false) }

    LaunchedEffect(copied) {
        if (copied) {
            delay(2000)
            copied = false
        }
    }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = 48.dp)
            .clip(RoundedCornerShape(12.dp))
            .background(scheme.contentCellSurface)
            .border(1.dp, scheme.contentBorder, RoundedCornerShape(12.dp))
            .padding(horizontal = 10.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        NuvioText(
            text = url,
            style = NuvioTypography.KeyLabelCompact,
            color = scheme.textPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f),
        )
        CastCompactActionPill(
            label = if (copied) l10n("Copied!", "Copiado!") else l10n("Copy URL", "Copiar URL"),
            icon = Icons.Rounded.ContentCopy,
            highlighted = false,
            onClick = {
                copyTextToClipboard(context, url)
                if (hapticsEnabled) Haptics.action(context)
                copied = true
            },
        )
    }
}

@Composable
private fun TvCastBannerQualityRow(activeProfile: CastProfile, onSelectProfile: (CastProfile) -> Unit) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        CastProfile.entries.forEach { profile ->
            CastOptionChip(
                label = profile.label,
                selected = activeProfile == profile,
                onClick = {
                    if (hapticsEnabled) Haptics.action(context)
                    onSelectProfile(profile)
                },
                modifier = Modifier.weight(1f),
            )
        }
    }
}

@Composable
private fun TvCastBannerActionsRow(audioEnabled: Boolean, onToggleAudio: () -> Unit, onStopCast: () -> Unit) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        CastCompactActionPill(
            label = if (audioEnabled) {
                l10n("TV Audio: On", "Som TV: Ativo")
            } else {
                l10n("TV Audio: Muted", "Som TV: Mudo")
            },
            icon = if (audioEnabled) {
                Icons.AutoMirrored.Rounded.VolumeUp
            } else {
                Icons.AutoMirrored.Rounded.VolumeOff
            },
            highlighted = false,
            onClick = {
                if (hapticsEnabled) Haptics.toggle(context)
                onToggleAudio()
            },
            modifier = Modifier.weight(1f),
        )
        CastCompactActionPill(
            label = l10n("Stop casting", "Parar transmissão"),
            icon = Icons.Rounded.Close,
            highlighted = false,
            destructive = true,
            onClick = {
                if (hapticsEnabled) Haptics.action(context)
                onStopCast()
            },
            modifier = Modifier.weight(1f),
        )
    }
}

/**
 * Compact GlassVariant.CLEAR floating pill at top-center in Fullscreen Screen mode (DESIGN-SPEC §5.16.3).
 */
@Composable
fun FullscreenTvCastPill(
    castState: CastState,
    isBackdropLight: Boolean,
    onOpenSheet: () -> Unit,
    onStopCast: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val scheme = LocalNuvioColors.current
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val dotColor = if (castState.status == CastStreamStatus.RUNNING) scheme.statusOnline else scheme.statusWarning
    val targetName = castState.device?.name ?: l10n("TV", "TV")
    val infoLabel = "$targetName • ${castState.profile.label}"
    val openCastDesc = l10n("Open TV Cast controls", "Abrir controles de TV Cast")
    val stopCastDesc = l10n("Stop casting", "Parar transmissão")

    Row(
        modifier = modifier
            .defaultMinSize(minHeight = 48.dp)
            .nuvioGlass(
                shape = CircleShape,
                variant = GlassVariant.CLEAR,
                isBackdropLight = isBackdropLight,
                captureStageBackdrop = false,
                resting = false,
            )
            .padding(horizontal = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Row(
            modifier = Modifier
                .weight(1f, fill = false)
                .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
                .semantics {
                    role = Role.Button
                    contentDescription = openCastDesc
                }
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                ) {
                    if (hapticsEnabled) Haptics.action(context)
                    onOpenSheet()
                }
                .padding(horizontal = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(7.dp)
                    .clip(CircleShape)
                    .background(dotColor),
            )
            NuvioText(
                text = infoLabel,
                style = NuvioTypography.KeyLabelCompact.copy(fontWeight = FontWeight.SemiBold),
                color = scheme.clearOverlayText,
                shadow = ClearContentShadow,
                maxLines = 1,
                softWrap = false,
                overflow = TextOverflow.Ellipsis,
            )
        }

        Box(
            modifier = Modifier
                .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
                .semantics {
                    role = Role.Button
                    contentDescription = stopCastDesc
                }
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                ) {
                    if (hapticsEnabled) Haptics.action(context)
                    onStopCast()
                },
            contentAlignment = Alignment.Center,
        ) {
            Box(
                modifier = Modifier
                    .height(28.dp)
                    .clip(CircleShape)
                    .background(scheme.clearPillDangerBg)
                    .padding(horizontal = 10.dp),
                contentAlignment = Alignment.Center,
            ) {
                NuvioText(
                    text = l10n("Stop", "Parar"),
                    style = NuvioTypography.KeyLabelCompact.copy(fontWeight = FontWeight.Bold),
                    color = Color.White,
                    maxLines = 1,
                    softWrap = false,
                )
            }
        }
    }
}
