package com.nuvio.remote.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.VolumeOff
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.Cast
import androidx.compose.material.icons.rounded.CastConnected
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Fullscreen
import androidx.compose.material.icons.rounded.Headphones
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.MoreHoriz
import androidx.compose.material.icons.rounded.PowerSettingsNew
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.ScreenRotation
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import com.nuvio.remote.connection.CastProfile
import com.nuvio.remote.connection.CastState
import com.nuvio.remote.connection.CastStreamStatus
import com.nuvio.remote.connection.ConnState
import com.nuvio.remote.connection.NuvioConnection
import com.nuvio.remote.connection.ScreenProfile
import com.nuvio.remote.ui.components.Haptics
import com.nuvio.remote.ui.components.NuvioIcon
import com.nuvio.remote.ui.components.NuvioText
import com.nuvio.remote.ui.components.StatusLed
import com.nuvio.remote.ui.components.TvCastActiveBanner
import com.nuvio.remote.ui.i18n.l10n
import com.nuvio.remote.ui.theme.ClearContentShadow
import com.nuvio.remote.ui.theme.GlassVariant
import com.nuvio.remote.ui.theme.LocalHapticsEnabled
import com.nuvio.remote.ui.theme.LocalNuvioColors
import com.nuvio.remote.ui.theme.NuvioLayout
import com.nuvio.remote.ui.theme.NuvioRadius
import com.nuvio.remote.ui.theme.NuvioTypography
import com.nuvio.remote.ui.theme.nuvioGlass
import com.nuvio.remote.ui.theme.rememberCtaBrush
import org.webrtc.SurfaceViewRenderer

@Composable
internal fun PortraitScreenShareContent(
    conn: NuvioConnection,
    connState: ConnState,
    isTunnelActive: Boolean,
    videoAspect: Float,
    showFallbackCursor: Boolean,
    directTouch: Boolean,
    activeMonitor: Int,
    defaultProfile: ScreenProfile,
    screenAudioEnabled: Boolean,
    curtainActive: Boolean,
    isBackdropLight: Boolean,
    moreCallbacks: MorePcMenuCallbacks,
    onSurfaceReady: (SurfaceViewRenderer) -> Unit,
    onSurfaceRelease: (SurfaceViewRenderer) -> Unit = {},
    hideFallbackFrame: Boolean = false,
    onEnterFullscreen: () -> Unit,
    onRotateLandscape: () -> Unit,
    onReconnect: () -> Unit,
    privateListeningActive: Boolean = false,
    onTogglePrivateListening: () -> Unit = {},
    onOpenAudioMixer: () -> Unit = {},
    castState: CastState = CastState(),
    onOpenCastSheet: () -> Unit = {},
    onSelectCastProfile: (CastProfile) -> Unit = {},
    onToggleCastAudio: () -> Unit = {},
    onStopCast: () -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val scheme = LocalNuvioColors.current
    var showMoreSheet by remember { mutableStateOf(false) }

    LazyColumn(
        modifier = modifier.fillMaxSize(),
        contentPadding = PaddingValues(
            start = NuvioLayout.screenHorizontalMargin,
            end = NuvioLayout.screenHorizontalMargin,
            top = 8.dp,
            bottom = 24.dp,
        ),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            PortraitPreviewCard(
                conn = conn,
                connState = connState,
                isTunnelActive = isTunnelActive,
                videoAspect = videoAspect,
                showFallbackCursor = showFallbackCursor,
                directTouch = directTouch,
                activeMonitor = activeMonitor,
                defaultProfile = defaultProfile,
                isBackdropLight = isBackdropLight,
                hideFallbackFrame = hideFallbackFrame,
                onSurfaceReady = onSurfaceReady,
                onSurfaceRelease = onSurfaceRelease,
                onRotateLandscape = onRotateLandscape,
                onReconnect = onReconnect,
            )
        }

        if (castState.status != CastStreamStatus.IDLE) {
            item {
                TvCastActiveBanner(
                    castState = castState,
                    onChangeTarget = onOpenCastSheet,
                    onSelectProfile = onSelectCastProfile,
                    onToggleAudio = onToggleCastAudio,
                    onStopCast = onStopCast,
                )
            }
        }

        item {
            PortraitPrimaryActionsCard(
                screenAudioEnabled = screenAudioEnabled,
                castStatus = castState.status,
                isTunnelActive = isTunnelActive,
                onEnterFullscreen = onEnterFullscreen,
                onToggleAudio = moreCallbacks.onToggleAudio,
                onOpenCastSheet = onOpenCastSheet,
                onOpenMore = { showMoreSheet = true },
            )
        }
    }

    if (showMoreSheet) {
        PortraitMorePcDialog(
            privateListeningActive = privateListeningActive,
            curtainActive = curtainActive,
            onOpenAudioMixer = {
                showMoreSheet = false
                onOpenAudioMixer()
            },
            onTogglePrivateListening = {
                showMoreSheet = false
                onTogglePrivateListening()
            },
            onToggleCurtain = {
                showMoreSheet = false
                moreCallbacks.onToggleCurtain()
            },
            onOpenPowerMenu = {
                showMoreSheet = false
                moreCallbacks.onSuspendDisplay()
            },
            onDismiss = { showMoreSheet = false },
        )
    }
}

@Composable
private fun PortraitPreviewCard(
    conn: NuvioConnection,
    connState: ConnState,
    isTunnelActive: Boolean,
    videoAspect: Float,
    showFallbackCursor: Boolean,
    directTouch: Boolean,
    activeMonitor: Int,
    defaultProfile: ScreenProfile,
    isBackdropLight: Boolean,
    hideFallbackFrame: Boolean,
    onSurfaceReady: (SurfaceViewRenderer) -> Unit,
    onSurfaceRelease: (SurfaceViewRenderer) -> Unit,
    onRotateLandscape: () -> Unit,
    onReconnect: () -> Unit,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    val monitorTitle = if (activeMonitor == 1) {
        l10n("Windows Desktop • Monitor 1", "Desktop Windows • Monitor 1")
    } else {
        l10n("Windows Desktop • TV 2", "Desktop Windows • TV 2")
    }
    val liveBadgeText = when (connState) {
        is ConnState.Connected -> {
            val origin = if (isTunnelActive) "4G" else "Wi-Fi"
            "${l10n("LIVE", "AO VIVO")} • ${defaultProfile.shortLabel} • $origin"
        }
        is ConnState.Connecting -> l10n("CONNECTING…", "CONECTANDO…")
        is ConnState.Failed -> l10n("FAILED", "FALHA")
        is ConnState.Disconnected -> l10n("OFFLINE", "DESCONECTADO")
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(NuvioRadius.lg))
            .background(scheme.contentCardSurface)
            .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.lg))
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    StatusLed(connState = connState)
                    NuvioText(
                        text = monitorTitle,
                        style = NuvioTypography.CardTitle,
                        color = scheme.textPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(NuvioRadius.xs))
                        .background(scheme.contentCellSurface)
                        .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.xs))
                        .padding(horizontal = 8.dp, vertical = 3.dp),
                ) {
                    NuvioText(
                        text = liveBadgeText,
                        style = NuvioTypography.TabularMeta,
                        color = if (connState is ConnState.Connected) {
                            scheme.statusOnlineOnCell
                        } else {
                            scheme.textSecondary
                        },
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }

            val reconnectDesc = l10n("Reconnect screen", "Reconectar tela")
            Box(
                modifier = Modifier
                    .size(NuvioLayout.minTouchTarget)
                    .semantics {
                        role = Role.Button
                        contentDescription = reconnectDesc
                    }
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                    ) {
                        if (hapticsEnabled) Haptics.action(context)
                        onReconnect()
                    },
                contentAlignment = Alignment.Center,
            ) {
                Box(
                    modifier = Modifier
                        .size(NuvioLayout.chipHeight)
                        .clip(RoundedCornerShape(NuvioRadius.button))
                        .background(scheme.contentCellSurface)
                        .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.button)),
                    contentAlignment = Alignment.Center,
                ) {
                    NuvioIcon(
                        imageVector = Icons.Rounded.Refresh,
                        contentDescription = null,
                        tint = scheme.textPrimary,
                        modifier = Modifier.size(18.dp),
                    )
                }
            }
        }

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(videoAspect.coerceIn(1.2f, 2.4f))
                .clip(RoundedCornerShape(NuvioRadius.md))
                .background(Color.Black)
                .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.md)),
        ) {
            VideoStreamViewport(
                conn = conn,
                showFallbackCursor = showFallbackCursor,
                directTouch = directTouch,
                activeMonitor = activeMonitor,
                isBackdropLight = isBackdropLight,
                hideFallbackFrame = hideFallbackFrame,
                onSurfaceReady = onSurfaceReady,
                onSurfaceRelease = onSurfaceRelease,
            )

            PortraitCornerGlassPill(
                label = l10n("Landscape", "Paisagem"),
                icon = Icons.Rounded.ScreenRotation,
                isBackdropLight = isBackdropLight,
                onClick = onRotateLandscape,
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(end = 4.dp, top = 2.dp),
            )
        }
    }
}

@Composable
private fun PortraitPrimaryActionsCard(
    screenAudioEnabled: Boolean,
    castStatus: CastStreamStatus,
    isTunnelActive: Boolean,
    onEnterFullscreen: () -> Unit,
    onToggleAudio: () -> Unit,
    onOpenCastSheet: () -> Unit,
    onOpenMore: () -> Unit,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(NuvioRadius.lg))
            .background(scheme.contentCardSurface)
            .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.lg))
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        NuvioText(
            text = l10n("QUICK ACTIONS", "AÇÕES RÁPIDAS"),
            style = NuvioTypography.SectionMicroTitle,
            color = scheme.textMuted,
        )

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            PortraitActionTile(
                label = l10n("Fullscreen", "Tela Cheia"),
                icon = Icons.Rounded.Fullscreen,
                highlighted = false,
                onClick = {
                    if (hapticsEnabled) Haptics.action(context)
                    onEnterFullscreen()
                },
                modifier = Modifier.weight(1f),
            )
            PortraitActionTile(
                label = if (screenAudioEnabled) {
                    l10n("Phone Audio", "Som no Celular")
                } else {
                    l10n("Audio Muted", "Som Mudo")
                },
                icon = if (screenAudioEnabled) {
                    Icons.AutoMirrored.Rounded.VolumeUp
                } else {
                    Icons.AutoMirrored.Rounded.VolumeOff
                },
                highlighted = screenAudioEnabled,
                onClick = {
                    if (hapticsEnabled) Haptics.toggle(context)
                    onToggleAudio()
                },
                modifier = Modifier.weight(1f),
            )
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            PortraitCastTile(
                castStatus = castStatus,
                isTunnelActive = isTunnelActive,
                onClick = {
                    if (hapticsEnabled) Haptics.action(context)
                    onOpenCastSheet()
                },
                modifier = Modifier.weight(1f),
            )
            PortraitActionTile(
                label = l10n("More", "Mais"),
                icon = Icons.Rounded.MoreHoriz,
                highlighted = false,
                onClick = {
                    if (hapticsEnabled) Haptics.action(context)
                    onOpenMore()
                },
                modifier = Modifier.weight(1f),
            )
        }
    }
}

@Composable
private fun PortraitActionTile(
    label: String,
    icon: ImageVector,
    highlighted: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val scheme = LocalNuvioColors.current
    val ctaBrush = rememberCtaBrush(scheme)
    val shape = RoundedCornerShape(NuvioRadius.button)
    val fg = if (highlighted) scheme.ctaFg else scheme.textPrimary
    val bgModifier = if (highlighted) {
        Modifier
            .background(ctaBrush, shape)
            .border(1.dp, scheme.ctaBorder, shape)
    } else {
        Modifier
            .background(scheme.contentCellSurface, shape)
            .border(1.dp, scheme.contentBorder, shape)
    }

    Box(
        modifier = modifier
            .defaultMinSize(minWidth = NuvioLayout.minTouchTarget, minHeight = NuvioLayout.primaryCtaHeight)
            .semantics {
                role = Role.Button
                contentDescription = label
            }
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onClick,
            ),
        contentAlignment = Alignment.Center,
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(NuvioLayout.primaryCtaHeight)
                .clip(shape)
                .then(bgModifier)
                .padding(horizontal = 12.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            NuvioIcon(
                imageVector = icon,
                contentDescription = null,
                tint = fg,
                modifier = Modifier.size(18.dp),
            )
            NuvioText(
                text = label,
                style = NuvioTypography.KeyLabelPrimary.copy(fontWeight = FontWeight.SemiBold),
                color = fg,
                maxLines = 1,
                softWrap = false,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

private data class CastTileVisual(
    val label: String,
    val contentDescription: String,
    val icon: ImageVector,
    val borderColor: Color,
    val fgColor: Color,
    val emphasizedBorder: Boolean,
)

@Composable
private fun resolveCastTileVisual(castStatus: CastStreamStatus, isTunnelActive: Boolean): CastTileVisual {
    val scheme = LocalNuvioColors.current
    if (isTunnelActive && castStatus == CastStreamStatus.IDLE) {
        return CastTileVisual(
            label = l10n("TV Cast • Wi-Fi", "TV Cast • Wi-Fi"),
            contentDescription = l10n(
                "TV Cast — available only on home Wi-Fi",
                "TV Cast — disponível apenas no Wi-Fi de casa",
            ),
            icon = Icons.Rounded.Lock,
            borderColor = scheme.statusWarning.copy(alpha = 0.65f),
            fgColor = scheme.statusWarning,
            emphasizedBorder = true,
        )
    }
    return when (castStatus) {
        CastStreamStatus.IDLE -> CastTileVisual(
            label = l10n("TV Cast", "TV Cast"),
            contentDescription = l10n("TV Cast", "TV Cast"),
            icon = Icons.Rounded.Cast,
            borderColor = scheme.contentBorder,
            fgColor = scheme.textPrimary,
            emphasizedBorder = false,
        )
        CastStreamStatus.STARTING -> CastTileVisual(
            label = l10n("Starting…", "Conectando…"),
            contentDescription = l10n("Starting…", "Conectando…"),
            icon = Icons.Rounded.Cast,
            borderColor = scheme.statusWarning,
            fgColor = scheme.statusWarning,
            emphasizedBorder = true,
        )
        CastStreamStatus.RUNNING -> CastTileVisual(
            label = l10n("Casting", "TV Ativa"),
            contentDescription = l10n("Casting", "TV Ativa"),
            icon = Icons.Rounded.CastConnected,
            borderColor = scheme.statusOnlineOnCell,
            fgColor = scheme.statusOnlineOnCell,
            emphasizedBorder = true,
        )
        CastStreamStatus.ERROR -> CastTileVisual(
            label = l10n("Cast Error", "Erro Cast"),
            contentDescription = l10n("Cast Error", "Erro Cast"),
            icon = Icons.Rounded.Cast,
            borderColor = scheme.statusError,
            fgColor = scheme.statusErrorOnCell,
            emphasizedBorder = true,
        )
    }
}

@Composable
private fun PortraitCastTile(
    castStatus: CastStreamStatus,
    isTunnelActive: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val scheme = LocalNuvioColors.current
    val visual = resolveCastTileVisual(castStatus, isTunnelActive)
    val shape = RoundedCornerShape(NuvioRadius.button)

    Box(
        modifier = modifier
            .defaultMinSize(minWidth = NuvioLayout.minTouchTarget, minHeight = NuvioLayout.primaryCtaHeight)
            .semantics {
                role = Role.Button
                contentDescription = visual.contentDescription
            }
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onClick,
            ),
        contentAlignment = Alignment.Center,
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(NuvioLayout.primaryCtaHeight)
                .clip(shape)
                .background(scheme.contentCellSurface)
                .border(if (visual.emphasizedBorder) 1.5.dp else 1.dp, visual.borderColor, shape)
                .padding(horizontal = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
        ) {
            NuvioIcon(
                imageVector = visual.icon,
                contentDescription = null,
                tint = visual.fgColor,
                modifier = Modifier.size(18.dp),
            )
            NuvioText(
                text = visual.label,
                style = NuvioTypography.KeyLabelPrimary.copy(fontWeight = FontWeight.SemiBold),
                color = visual.fgColor,
                maxLines = 1,
                softWrap = false,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
private fun PortraitMorePcDialog(
    privateListeningActive: Boolean,
    curtainActive: Boolean,
    onOpenAudioMixer: () -> Unit,
    onTogglePrivateListening: () -> Unit,
    onToggleCurtain: () -> Unit,
    onOpenPowerMenu: () -> Unit,
    onDismiss: () -> Unit,
) {
    val scheme = LocalNuvioColors.current
    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .nuvioGlass(shape = RoundedCornerShape(NuvioRadius.xl), variant = GlassVariant.REGULAR, elevated = true)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                NuvioText(
                    text = l10n("MORE PC CONTROLS", "MAIS CONTROLES DO PC"),
                    style = NuvioTypography.SectionMicroTitle,
                    color = scheme.textMuted,
                )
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
                    NuvioIcon(
                        imageVector = Icons.Rounded.Close,
                        contentDescription = l10n("Close", "Fechar"),
                        tint = scheme.textPrimary,
                        modifier = Modifier.size(18.dp),
                    )
                }
            }
            PortraitActionTile(
                label = l10n("Audio Mixer", "Mixer de Áudio"),
                icon = Icons.Rounded.Tune,
                highlighted = false,
                onClick = onOpenAudioMixer,
                modifier = Modifier.fillMaxWidth(),
            )
            PortraitActionTile(
                label = l10n("Private Listening", "Escuta Privada"),
                icon = Icons.Rounded.Headphones,
                highlighted = privateListeningActive,
                onClick = onTogglePrivateListening,
                modifier = Modifier.fillMaxWidth(),
            )
            PortraitActionTile(
                label = l10n("Privacy Curtain", "Cortina de Privacidade"),
                icon = Icons.Rounded.VisibilityOff,
                highlighted = curtainActive,
                onClick = onToggleCurtain,
                modifier = Modifier.fillMaxWidth(),
            )
            PortraitActionTile(
                label = l10n("PC Power", "Energia do PC"),
                icon = Icons.Rounded.PowerSettingsNew,
                highlighted = false,
                onClick = onOpenPowerMenu,
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}

@Composable
private fun PortraitCornerGlassPill(
    label: String,
    icon: ImageVector,
    isBackdropLight: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current

    Box(
        modifier = modifier
            .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
            .semantics {
                role = Role.Button
                contentDescription = label
            }
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
            ) {
                if (hapticsEnabled) Haptics.action(context)
                onClick()
            },
        contentAlignment = Alignment.Center,
    ) {
        Row(
            modifier = Modifier
                .height(NuvioLayout.chipHeight)
                .nuvioGlass(
                    shape = CircleShape,
                    variant = GlassVariant.CLEAR,
                    isBackdropLight = isBackdropLight,
                    captureStageBackdrop = false,
                    resting = false,
                )
                .padding(horizontal = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            NuvioIcon(
                imageVector = icon,
                contentDescription = null,
                tint = scheme.clearOverlayText,
                modifier = Modifier.size(14.dp),
            )
            NuvioText(
                text = label,
                style = NuvioTypography.KeyLabelCompact,
                color = scheme.clearOverlayText,
                shadow = ClearContentShadow,
                maxLines = 1,
                softWrap = false,
            )
        }
    }
}
