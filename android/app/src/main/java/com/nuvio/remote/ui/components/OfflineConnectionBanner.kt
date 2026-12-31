package com.nuvio.remote.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.nuvio.remote.connection.ConnState
import com.nuvio.remote.connection.NuvioConnection
import com.nuvio.remote.connection.NuvioRoute
import com.nuvio.remote.connection.NuvioWakeInfo
import com.nuvio.remote.connection.NuvioWakeOnLan
import com.nuvio.remote.data.AppPrefs
import com.nuvio.remote.pairing.PairingManager
import com.nuvio.remote.ui.i18n.l10n
import com.nuvio.remote.ui.theme.GlassVariant
import com.nuvio.remote.ui.theme.LocalNuvioColors
import com.nuvio.remote.ui.theme.NuvioLayout
import com.nuvio.remote.ui.theme.NuvioRadius
import com.nuvio.remote.ui.theme.NuvioTypography
import com.nuvio.remote.ui.theme.nuvioGlass
import com.nuvio.remote.ui.theme.rememberPillActiveBrush
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private const val WAKE_FEEDBACK_DURATION_MS = 2500L

internal fun shouldEnableRouteHaptics(hapticsEnabled: Boolean, route: NuvioRoute, connState: ConnState): Boolean =
    hapticsEnabled && (route is NuvioRoute.Settings || connState is ConnState.Connected)

internal fun shouldShowOfflineBanner(route: NuvioRoute, connState: ConnState): Boolean =
    route !is NuvioRoute.Settings && route !is NuvioRoute.Remote && connState !is ConnState.Connected

internal fun reconnectOrOpenSettings(
    conn: NuvioConnection,
    pairing: PairingManager,
    appPrefs: AppPrefs,
    onOpenSettings: () -> Unit,
) {
    val host = pairing.activeProfile()?.host?.takeIf { it.isNotBlank() }
        ?: appPrefs.savedLanHost.takeIf { it.isNotBlank() }
    if (host != null) conn.ensureConnected(host) else onOpenSettings()
}

@Composable
internal fun OfflineConnectionBanner(
    visible: Boolean,
    connState: ConnState,
    wakeInfo: NuvioWakeInfo?,
    hapticsEnabled: Boolean,
    onReconnect: () -> Unit,
) {
    if (!visible) return
    val context = LocalContext.current
    val scheme = LocalNuvioColors.current
    val scope = rememberCoroutineScope()
    var waking by remember { mutableStateOf(false) }
    var wakeSent by remember { mutableStateOf(false) }
    val statusText = when {
        wakeSent -> l10n("Wake packet sent", "Pacote WoL enviado")
        connState is ConnState.Connecting -> l10n("Reconnecting to PC…", "Reconectando ao PC…")
        else -> l10n("Disconnected from PC", "Sem conexão com o PC")
    }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = NuvioLayout.screenHorizontalMargin, vertical = 2.dp)
            .heightIn(min = NuvioLayout.minTouchTarget)
            .nuvioGlass(
                shape = RoundedCornerShape(NuvioRadius.button),
                variant = GlassVariant.REGULAR,
                elevated = true,
                accentTint = scheme.statusWarning,
            )
            .padding(horizontal = 12.dp, vertical = 6.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        NuvioText(
            text = statusText,
            style = NuvioTypography.KeyLabelCompact,
            color = scheme.textPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f),
        )
        if (wakeInfo != null && wakeInfo.macs.isNotEmpty()) {
            OfflineBannerActionChip(
                label = if (waking) l10n("Waking…", "Acordando…") else l10n("Wake PC", "Acordar PC"),
                onClick = {
                    if (waking) return@OfflineBannerActionChip
                    if (hapticsEnabled) Haptics.action(context)
                    waking = true
                    scope.launch {
                        val sent = withContext(Dispatchers.IO) { NuvioWakeOnLan.sendWake(wakeInfo) }
                        waking = false
                        wakeSent = sent
                        if (sent) {
                            delay(WAKE_FEEDBACK_DURATION_MS)
                            wakeSent = false
                        }
                    }
                },
            )
        }
        OfflineBannerActionChip(
            label = l10n("Reconnect", "Reconectar"),
            onClick = {
                if (hapticsEnabled) Haptics.action(context)
                onReconnect()
            },
        )
    }
}

@Composable
private fun OfflineBannerActionChip(label: String, onClick: () -> Unit) {
    val scheme = LocalNuvioColors.current
    val activeBrush = rememberPillActiveBrush(scheme)
    Box(
        modifier = Modifier
            .heightIn(min = NuvioLayout.minTouchTarget)
            .clip(CircleShape)
            .clickable(onClick = onClick)
            .padding(horizontal = 4.dp),
        contentAlignment = Alignment.Center,
    ) {
        Box(
            modifier = Modifier
                .clip(CircleShape)
                .background(activeBrush)
                .border(1.dp, scheme.pillActiveBorder, CircleShape)
                .padding(horizontal = 12.dp, vertical = 6.dp),
            contentAlignment = Alignment.Center,
        ) {
            NuvioText(
                text = label,
                style = NuvioTypography.KeyLabelCompact,
                color = scheme.pillActiveFg,
                maxLines = 1,
                softWrap = false,
            )
        }
    }
}
