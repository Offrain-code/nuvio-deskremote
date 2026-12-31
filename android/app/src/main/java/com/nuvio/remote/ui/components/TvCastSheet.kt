package com.nuvio.remote.ui.components

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Cast
import androidx.compose.material.icons.rounded.CastConnected
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Tv
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.nuvio.remote.connection.CastDevice
import com.nuvio.remote.connection.CastDeviceProtocol
import com.nuvio.remote.connection.CastDiscoveryState
import com.nuvio.remote.connection.CastProfile
import com.nuvio.remote.connection.CastState
import com.nuvio.remote.connection.CastStreamStatus
import com.nuvio.remote.ui.i18n.l10n
import com.nuvio.remote.ui.theme.GlassVariant
import com.nuvio.remote.ui.theme.LocalHapticsEnabled
import com.nuvio.remote.ui.theme.LocalNuvioColors
import com.nuvio.remote.ui.theme.NuvioLayout
import com.nuvio.remote.ui.theme.NuvioRadius
import com.nuvio.remote.ui.theme.NuvioTypography
import com.nuvio.remote.ui.theme.nuvioGlass
import com.nuvio.remote.ui.theme.rememberPillActiveBrush
import kotlinx.coroutines.delay

/**
 * Floating Liquid Glass sheet for PC Mode TV Cast (DESIGN-SPEC §5.16.4).
 * Outer container uses GlassVariant.REGULAR; all option cards and TV rows are 100% opaque.
 */
@Composable
fun TvCastSheetDialog(
    castState: CastState,
    discovery: CastDiscoveryState,
    activeMonitor: Int,
    onRefresh: () -> Unit,
    onStartCast: (deviceId: String, profile: CastProfile, monitor: Int, audio: Boolean) -> Unit,
    onStopCast: () -> Unit,
    onDismiss: () -> Unit,
    isTunnelActive: Boolean = false,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current

    var selectedMonitor by remember(castState.monitor, activeMonitor) {
        mutableIntStateOf(if (castState.status != CastStreamStatus.IDLE) castState.monitor else activeMonitor)
    }
    var selectedProfile by remember(castState.profile) { mutableStateOf(castState.profile) }
    var audioEnabled by remember(castState.audioEnabled) { mutableStateOf(castState.audioEnabled) }
    var copiedFeedback by remember { mutableStateOf(false) }

    LaunchedEffect(isTunnelActive) { if (!isTunnelActive) onRefresh() }
    LaunchedEffect(copiedFeedback) {
        if (copiedFeedback) {
            delay(2000)
            copiedFeedback = false
        }
    }

    val nonWebDevices = remember(discovery.devices) {
        discovery.devices.filter { it.protocol != CastDeviceProtocol.WEB }
    }
    val webReceiverUrl = discovery.webReceiverUrl.ifEmpty { castState.webReceiverUrl }

    val handleStartDevice: (String) -> Unit = { deviceId ->
        if (!isTunnelActive) onStartCast(deviceId, selectedProfile, selectedMonitor, audioEnabled)
    }
    val handleRefresh: () -> Unit = {
        if (!isTunnelActive) {
            if (hapticsEnabled) Haptics.action(context)
            onRefresh()
        }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false),
    ) {
        SwipeToDismissSheetContainer(
            onDismiss = onDismiss,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
                .nuvioGlass(shape = RoundedCornerShape(24.dp), variant = GlassVariant.REGULAR, elevated = true)
                .padding(start = 14.dp, end = 14.dp, top = 10.dp, bottom = 14.dp),
        ) {
            TvCastSheetHeader(onRefresh = handleRefresh, onDismiss = onDismiss)
            TvCastSheetBody(
                castState = castState,
                discovery = discovery,
                nonWebDevices = nonWebDevices,
                webReceiverUrl = webReceiverUrl,
                isTunnelActive = isTunnelActive,
                selectedMonitor = selectedMonitor,
                selectedProfile = selectedProfile,
                audioEnabled = audioEnabled,
                copiedFeedback = copiedFeedback,
                onSelectMonitor = { selectedMonitor = it },
                onSelectProfile = { selectedProfile = it },
                onToggleAudio = { audioEnabled = it },
                onRefresh = onRefresh,
                onStartDevice = handleStartDevice,
                onStopCast = onStopCast,
                onCopyUrl = {
                    if (webReceiverUrl.isNotBlank()) {
                        copyTextToClipboard(context, webReceiverUrl)
                        if (hapticsEnabled) Haptics.action(context)
                        copiedFeedback = true
                    }
                },
            )
        }
    }
}

@Composable
private fun TvCastSheetBody(
    castState: CastState,
    discovery: CastDiscoveryState,
    nonWebDevices: List<CastDevice>,
    webReceiverUrl: String,
    isTunnelActive: Boolean,
    selectedMonitor: Int,
    selectedProfile: CastProfile,
    audioEnabled: Boolean,
    copiedFeedback: Boolean,
    onSelectMonitor: (Int) -> Unit,
    onSelectProfile: (CastProfile) -> Unit,
    onToggleAudio: (Boolean) -> Unit,
    onRefresh: () -> Unit,
    onStartDevice: (String) -> Unit,
    onStopCast: () -> Unit,
    onCopyUrl: () -> Unit,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(max = 480.dp)
            .verticalScroll(rememberScrollState()),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        if (isTunnelActive) {
            TvCastLanOnlyNoticeCard()
        }
        TvCastOptionsCard(
            selectedMonitor = selectedMonitor,
            selectedProfile = selectedProfile,
            audioEnabled = audioEnabled,
            onSelectMonitor = onSelectMonitor,
            onSelectProfile = onSelectProfile,
            onToggleAudio = onToggleAudio,
        )

        if (castState.status == CastStreamStatus.ERROR) {
            TvCastErrorCard(
                detail = castState.detail,
                onRetry = {
                    if (hapticsEnabled) Haptics.action(context)
                    val targetId = castState.device?.id
                    if (targetId != null) onStartDevice(targetId) else onRefresh()
                },
                onUseWebReceiver = {
                    if (hapticsEnabled) Haptics.action(context)
                    onStartDevice("web:lan")
                },
            )
        }

        TvCastDevicesHeader(foundCount = nonWebDevices.size)

        TvCastDeviceListSection(
            discovery = discovery,
            nonWebDevices = nonWebDevices,
            castState = castState,
            onRefresh = onRefresh,
            onSelectDevice = onStartDevice,
            onStopCast = onStopCast,
        )

        TvCastWebReceiverCard(
            url = webReceiverUrl,
            isActive = castState.device?.protocol == CastDeviceProtocol.WEB &&
                castState.status.isCastingOrStarting(),
            copied = copiedFeedback,
            onCopyUrl = onCopyUrl,
            onStartWeb = {
                if (hapticsEnabled) Haptics.action(context)
                onStartDevice("web:lan")
            },
            onStopWeb = {
                if (hapticsEnabled) Haptics.action(context)
                onStopCast()
            },
        )
    }
}

@Composable
private fun TvCastLanOnlyNoticeCard() {
    val scheme = LocalNuvioColors.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(NuvioRadius.button))
            .background(scheme.contentCardSurface)
            .border(1.dp, scheme.statusWarning.copy(alpha = 0.65f), RoundedCornerShape(NuvioRadius.button))
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        NuvioIcon(
            imageVector = Icons.Rounded.Lock,
            contentDescription = null,
            tint = scheme.statusWarning,
            modifier = Modifier.size(16.dp),
        )
        NuvioText(
            text = l10n(
                "TV Cast requires home Wi-Fi. Reconnect on local Wi-Fi to cast to a TV.",
                "TV Cast exige o Wi-Fi de casa. Reconecte no Wi-Fi local para transmitir para a TV.",
            ),
            style = NuvioTypography.KeyLabelCompact,
            color = scheme.statusWarning,
        )
    }
}

private fun CastStreamStatus.isCastingOrStarting(): Boolean =
    this == CastStreamStatus.RUNNING || this == CastStreamStatus.STARTING

@Composable
private fun TvCastDeviceListSection(
    discovery: CastDiscoveryState,
    nonWebDevices: List<CastDevice>,
    castState: CastState,
    onRefresh: () -> Unit,
    onSelectDevice: (String) -> Unit,
    onStopCast: () -> Unit,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    when {
        discovery.loading -> TvCastLoadingCard()
        nonWebDevices.isEmpty() && discovery.hasCompletedOnce -> TvCastEmptyCard(
            onRetry = {
                if (hapticsEnabled) Haptics.action(context)
                onRefresh()
            },
        )
        else -> nonWebDevices.forEach { device ->
            val isActive = castState.device?.id == device.id && castState.status.isCastingOrStarting()
            TvCastDeviceRow(
                device = device,
                isActive = isActive,
                onSelect = {
                    if (hapticsEnabled) Haptics.action(context)
                    onSelectDevice(device.id)
                },
                onStop = {
                    if (hapticsEnabled) Haptics.action(context)
                    onStopCast()
                },
            )
        }
    }
}

@Composable
private fun TvCastSheetHeader(onRefresh: () -> Unit, onDismiss: () -> Unit) {
    val scheme = LocalNuvioColors.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(bottom = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            NuvioText(
                text = l10n(
                    "PC MODE • CAST PC SCREEN ON WI-FI",
                    "MODO PC • TRANSMITIR TELA NA REDE LOCAL",
                ),
                style = NuvioTypography.SectionMicroTitle.copy(fontSize = 10.sp, letterSpacing = 0.7.sp),
                color = scheme.statusOnline,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            NuvioText(
                text = l10n("Cast to TV", "Transmitir para TV"),
                style = NuvioTypography.DisplayKey.copy(fontWeight = FontWeight.Bold),
                color = scheme.textPrimary,
                maxLines = 1,
            )
        }
        Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            CastHeaderCircleButton(
                icon = Icons.Rounded.Refresh,
                contentDescription = l10n("Refresh TVs", "Atualizar TVs"),
                onClick = onRefresh,
            )
            CastHeaderCircleButton(
                icon = Icons.Rounded.Close,
                contentDescription = l10n("Close", "Fechar"),
                onClick = onDismiss,
            )
        }
    }
}

@Composable
private fun CastHeaderCircleButton(icon: ImageVector, contentDescription: String, onClick: () -> Unit) {
    val scheme = LocalNuvioColors.current
    Box(
        modifier = Modifier
            .size(48.dp)
            .semantics {
                role = Role.Button
                this.contentDescription = contentDescription
            }
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onClick,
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
                imageVector = icon,
                contentDescription = null,
                tint = scheme.textPrimary,
                modifier = Modifier.size(16.dp),
            )
        }
    }
}

@Composable
private fun TvCastOptionsCard(
    selectedMonitor: Int,
    selectedProfile: CastProfile,
    audioEnabled: Boolean,
    onSelectMonitor: (Int) -> Unit,
    onSelectProfile: (CastProfile) -> Unit,
    onToggleAudio: (Boolean) -> Unit,
) {
    val scheme = LocalNuvioColors.current
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(scheme.contentCardSurface)
            .border(1.dp, scheme.contentBorder, RoundedCornerShape(16.dp))
            .padding(10.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        NuvioText(
            text = l10n("PC MONITOR", "MONITOR DO PC"),
            style = NuvioTypography.SectionMicroTitle.copy(fontSize = 10.sp),
            color = scheme.textSecondary,
        )
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            listOf(1, 2).forEach { monIdx ->
                val label = if (monIdx == 1) {
                    l10n("PC Monitor 1", "Monitor PC 1")
                } else {
                    l10n("TV Monitor 2", "Monitor TV 2")
                }
                CastOptionChip(
                    label = label,
                    selected = selectedMonitor == monIdx,
                    onClick = {
                        if (hapticsEnabled) Haptics.action(context)
                        onSelectMonitor(monIdx)
                    },
                    modifier = Modifier.weight(1f),
                )
            }
        }

        NuvioText(
            text = l10n("STREAM QUALITY", "QUALIDADE DA TRANSMISSÃO"),
            style = NuvioTypography.SectionMicroTitle.copy(fontSize = 10.sp),
            color = scheme.textSecondary,
        )
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            CastProfile.entries.forEach { profile ->
                CastOptionChip(
                    label = profile.label,
                    selected = selectedProfile == profile,
                    onClick = {
                        if (hapticsEnabled) Haptics.action(context)
                        onSelectProfile(profile)
                    },
                    modifier = Modifier.weight(1f),
                )
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .defaultMinSize(minHeight = 48.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(scheme.contentCellSurface)
                .border(1.dp, scheme.contentBorder, RoundedCornerShape(12.dp))
                .padding(horizontal = 10.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                NuvioText(
                    text = l10n("Stream PC audio to TV", "Áudio do PC na TV"),
                    style = NuvioTypography.KeyLabelPrimary,
                    color = scheme.textPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                NuvioText(
                    text = l10n(
                        "Sends Windows audio along with the screen",
                        "Envia o som do Windows junto com a imagem",
                    ),
                    style = NuvioTypography.KeyLabelCompact,
                    color = scheme.textSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            NuvioGlassSwitch(
                checked = audioEnabled,
                onCheckedChange = {
                    if (hapticsEnabled) Haptics.toggle(context)
                    onToggleAudio(it)
                },
            )
        }
    }
}

@Composable
internal fun CastOptionChip(label: String, selected: Boolean, onClick: () -> Unit, modifier: Modifier = Modifier) {
    val scheme = LocalNuvioColors.current
    val activeBrush = rememberPillActiveBrush(scheme)
    val shape = RoundedCornerShape(NuvioRadius.button)
    Box(
        modifier = modifier
            .defaultMinSize(minWidth = NuvioLayout.minTouchTarget, minHeight = NuvioLayout.minTouchTarget)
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
        val pillMod = if (selected) {
            Modifier
                .fillMaxWidth()
                .height(NuvioLayout.chipHeight)
                .clip(shape)
                .background(activeBrush)
        } else {
            Modifier
                .fillMaxWidth()
                .height(NuvioLayout.chipHeight)
                .clip(shape)
                .background(scheme.contentCellSurface)
                .border(1.dp, scheme.contentBorder, shape)
        }
        Box(modifier = pillMod, contentAlignment = Alignment.Center) {
            NuvioText(
                text = label,
                style = NuvioTypography.KeyLabelCompact.copy(
                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                ),
                color = if (selected) scheme.pillActiveFg else scheme.textPrimary,
                maxLines = 1,
                softWrap = false,
            )
        }
    }
}

@Composable
private fun TvCastDevicesHeader(foundCount: Int) {
    val scheme = LocalNuvioColors.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(top = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        NuvioText(
            text = l10n("AVAILABLE TVS ON WI-FI", "TVS DISPONÍVEIS NO WI-FI"),
            style = NuvioTypography.SectionMicroTitle.copy(fontSize = 10.sp),
            color = scheme.textSecondary,
        )
        if (foundCount > 0) {
            val countText = if (foundCount == 1) {
                l10n("1 found", "1 encontrada")
            } else {
                l10n("$foundCount found", "$foundCount encontradas")
            }
            NuvioText(
                text = countText,
                style = NuvioTypography.KeyLabelCompact,
                color = scheme.statusOnline,
            )
        }
    }
}

@Composable
private fun TvCastLoadingCard() {
    val scheme = LocalNuvioColors.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = 54.dp)
            .clip(RoundedCornerShape(14.dp))
            .background(scheme.contentCardSurface)
            .border(1.dp, scheme.statusWarning.copy(alpha = 0.6f), RoundedCornerShape(14.dp))
            .padding(horizontal = 12.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Box(
            modifier = Modifier
                .size(8.dp)
                .clip(CircleShape)
                .background(scheme.statusWarning),
        )
        Column(modifier = Modifier.weight(1f)) {
            NuvioText(
                text = l10n(
                    "Searching Wi-Fi for DLNA & Chromecast TVs…",
                    "Procurando TVs DLNA e Chromecast no Wi-Fi…",
                ),
                style = NuvioTypography.KeyLabelPrimary,
                color = scheme.textPrimary,
            )
            NuvioText(
                text = l10n(
                    "TV Browser (/tv) is already available below",
                    "Navegador da TV (/tv) já disponível abaixo",
                ),
                style = NuvioTypography.KeyLabelCompact,
                color = scheme.textSecondary,
            )
        }
    }
}

@Composable
private fun TvCastEmptyCard(onRetry: () -> Unit) {
    val scheme = LocalNuvioColors.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(scheme.contentCardSurface)
            .border(1.dp, scheme.contentBorder, RoundedCornerShape(14.dp))
            .padding(12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            NuvioText(
                text = l10n("No DLNA or Chromecast TV found", "Nenhuma TV DLNA ou Chromecast encontrada"),
                style = NuvioTypography.KeyLabelPrimary,
                color = scheme.textPrimary,
            )
            NuvioText(
                text = l10n(
                    "Make sure your TV is on the same Wi-Fi network, or use TV Browser below.",
                    "Verifique se a TV está na mesma rede Wi-Fi ou use o Navegador da TV abaixo.",
                ),
                style = NuvioTypography.KeyLabelCompact,
                color = scheme.textSecondary,
            )
        }
        CastCompactActionPill(
            label = l10n("Retry", "Buscar"),
            highlighted = false,
            onClick = onRetry,
        )
    }
}

@Composable
private fun TvCastErrorCard(detail: String?, onRetry: () -> Unit, onUseWebReceiver: () -> Unit) {
    val scheme = LocalNuvioColors.current
    val errorTextColor = scheme.statusErrorOnCell
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(14.dp))
            .background(scheme.contentCardSurface)
            .border(1.5.dp, scheme.statusError, RoundedCornerShape(14.dp))
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        NuvioText(
            text = l10n("Could not cast to TV", "Não foi possível transmitir para a TV"),
            style = NuvioTypography.KeyLabelPrimary.copy(fontWeight = FontWeight.Bold),
            color = errorTextColor,
        )
        if (!detail.isNullOrBlank()) {
            NuvioText(
                text = detail,
                style = NuvioTypography.KeyLabelCompact,
                color = scheme.textSecondary,
            )
        }
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            CastCompactActionPill(
                label = l10n("Try again", "Tentar novamente"),
                highlighted = false,
                onClick = onRetry,
                modifier = Modifier.weight(1f),
            )
            CastCompactActionPill(
                label = l10n("Use TV Browser /tv", "Usar Navegador /tv"),
                highlighted = true,
                onClick = onUseWebReceiver,
                modifier = Modifier.weight(1f),
            )
        }
    }
}

@Composable
private fun TvCastDeviceRow(device: CastDevice, isActive: Boolean, onSelect: () -> Unit, onStop: () -> Unit) {
    val scheme = LocalNuvioColors.current
    val shape = RoundedCornerShape(14.dp)
    val badge = when (device.protocol) {
        CastDeviceProtocol.CHROMECAST -> "CAST"
        CastDeviceProtocol.DLNA -> "DLNA"
        CastDeviceProtocol.WEB -> "WEB"
    }
    val icon = when (device.protocol) {
        CastDeviceProtocol.CHROMECAST -> if (isActive) Icons.Rounded.CastConnected else Icons.Rounded.Cast
        else -> Icons.Rounded.Tv
    }
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = 54.dp)
            .clip(shape)
            .background(scheme.contentCellSurface)
            .border(
                width = if (isActive) 1.5.dp else 1.dp,
                color = if (isActive) scheme.statusOnline else scheme.contentBorder,
                shape = shape,
            )
            .clickable(onClick = onSelect)
            .padding(horizontal = 12.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        NuvioIcon(
            imageVector = icon,
            contentDescription = null,
            tint = if (isActive) scheme.statusOnline else scheme.textPrimary,
            modifier = Modifier.size(18.dp),
        )
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            NuvioText(
                text = device.name,
                style = NuvioTypography.KeyLabelPrimary,
                color = scheme.textPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            val sub = buildString {
                if (!device.manufacturer.isNullOrBlank()) {
                    append(device.manufacturer)
                    append(" • ")
                }
                append(badge)
                if (device.host.isNotBlank()) {
                    append(" • ")
                    append(device.host)
                }
            }
            NuvioText(
                text = sub,
                style = NuvioTypography.KeyLabelCompact,
                color = if (isActive) scheme.statusOnline else scheme.textSecondary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        if (isActive) {
            CastCompactActionPill(
                label = l10n("Stop", "Parar"),
                highlighted = false,
                destructive = true,
                onClick = onStop,
            )
        } else {
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(8.dp))
                    .background(scheme.contentCardSurface)
                    .border(1.dp, scheme.contentBorder, RoundedCornerShape(8.dp))
                    .padding(horizontal = 8.dp, vertical = 4.dp),
            ) {
                NuvioText(
                    text = badge,
                    style = NuvioTypography.SectionMicroTitle.copy(fontSize = 10.sp),
                    color = scheme.textSecondary,
                )
            }
        }
    }
}

@Composable
private fun TvCastWebReceiverCard(
    url: String,
    isActive: Boolean,
    copied: Boolean,
    onCopyUrl: () -> Unit,
    onStartWeb: () -> Unit,
    onStopWeb: () -> Unit,
) {
    val scheme = LocalNuvioColors.current
    val shape = RoundedCornerShape(14.dp)
    val displayUrl = url.ifBlank { "http://LAN:8787/tv" }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(scheme.contentCardSurface)
            .border(1.5.dp, scheme.statusOnline.copy(alpha = if (isActive) 1f else 0.65f), shape)
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                NuvioText(
                    text = l10n("TV Browser (/tv)", "Navegador da TV (/tv)"),
                    style = NuvioTypography.KeyLabelPrimary.copy(fontWeight = FontWeight.Bold),
                    color = scheme.textPrimary,
                )
                NuvioText(
                    text = l10n(
                        "Open this address in your Smart TV browser:",
                        "Abra este endereço no navegador da Smart TV:",
                    ),
                    style = NuvioTypography.KeyLabelCompact,
                    color = scheme.textSecondary,
                )
            }
            NuvioText(
                text = "Web LAN",
                style = NuvioTypography.SectionMicroTitle.copy(fontSize = 10.sp),
                color = scheme.statusOnline,
            )
        }

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(10.dp))
                .background(scheme.contentCellSurface)
                .border(1.dp, scheme.contentBorder, RoundedCornerShape(10.dp))
                .padding(horizontal = 10.dp, vertical = 8.dp),
        ) {
            NuvioText(
                text = displayUrl,
                style = NuvioTypography.KeyLabelCompact.copy(fontWeight = FontWeight.SemiBold),
                color = scheme.textPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            CastCompactActionPill(
                label = if (copied) l10n("URL copied!", "URL copiada!") else l10n("Copy URL", "Copiar URL"),
                icon = Icons.Rounded.ContentCopy,
                highlighted = false,
                onClick = onCopyUrl,
                modifier = Modifier.weight(1f),
            )
            if (isActive) {
                CastCompactActionPill(
                    label = l10n("Stop casting", "Parar"),
                    highlighted = false,
                    destructive = true,
                    onClick = onStopWeb,
                    modifier = Modifier.weight(1f),
                )
            } else {
                CastCompactActionPill(
                    label = l10n("Start /tv", "Iniciar /tv"),
                    highlighted = true,
                    onClick = onStartWeb,
                    modifier = Modifier.weight(1f),
                )
            }
        }
    }
}

@Composable
internal fun CastCompactActionPill(
    label: String,
    highlighted: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
    destructive: Boolean = false,
) {
    val scheme = LocalNuvioColors.current
    val activeBrush = rememberPillActiveBrush(scheme)
    val shape = RoundedCornerShape(NuvioRadius.button)
    val errorFg = scheme.statusErrorOnCell

    Box(
        modifier = modifier
            .defaultMinSize(minWidth = NuvioLayout.minTouchTarget, minHeight = NuvioLayout.minTouchTarget)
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
        val innerMod = when {
            destructive ->
                Modifier
                    .fillMaxWidth()
                    .height(NuvioLayout.chipHeight)
                    .clip(shape)
                    .background(scheme.statusError.copy(alpha = if (scheme.isDark) 0.14f else 0.09f))
                    .border(1.5.dp, scheme.statusError, shape)
            highlighted ->
                Modifier
                    .fillMaxWidth()
                    .height(NuvioLayout.chipHeight)
                    .clip(shape)
                    .background(activeBrush)
            else ->
                Modifier
                    .fillMaxWidth()
                    .height(NuvioLayout.chipHeight)
                    .clip(shape)
                    .background(scheme.contentCellSurface)
                    .border(1.dp, scheme.contentBorder, shape)
        }
        val fgColor = when {
            destructive -> errorFg
            highlighted -> scheme.pillActiveFg
            else -> scheme.textPrimary
        }
        Row(
            modifier = innerMod.padding(horizontal = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp, Alignment.CenterHorizontally),
        ) {
            if (icon != null) {
                NuvioIcon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = fgColor,
                    modifier = Modifier.size(14.dp),
                )
            }
            NuvioText(
                text = label,
                style = NuvioTypography.KeyLabelCompact.copy(fontWeight = FontWeight.SemiBold),
                color = fgColor,
                maxLines = 1,
                softWrap = false,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

internal fun copyTextToClipboard(context: Context, text: String) {
    val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager ?: return
    cm.setPrimaryClip(ClipData.newPlainText("Nuvio TV Cast URL", text))
}
