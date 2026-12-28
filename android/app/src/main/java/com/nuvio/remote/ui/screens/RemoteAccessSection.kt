package com.nuvio.remote.ui.screens

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ContentPaste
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
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.nuvio.remote.connection.ConnState
import com.nuvio.remote.connection.EndpointUrlResolver
import com.nuvio.remote.connection.TunnelUrlValidation
import com.nuvio.remote.ui.components.Haptics
import com.nuvio.remote.ui.components.NuvioIcon
import com.nuvio.remote.ui.components.NuvioText
import com.nuvio.remote.ui.i18n.l10n
import com.nuvio.remote.ui.theme.LocalHapticsEnabled
import com.nuvio.remote.ui.theme.LocalNuvioColors
import com.nuvio.remote.ui.theme.NuvioColorScheme
import com.nuvio.remote.ui.theme.NuvioRadius
import com.nuvio.remote.ui.theme.NuvioTypography
import kotlinx.coroutines.delay

@Composable
internal fun RemoteAccessSectionBody(
    tunnelUrl: String?,
    tunnelStatus: String,
    tunnelError: String?,
    connState: ConnState,
    isTunnelActive: Boolean,
    onConnectRemote: (String) -> TunnelUrlValidation,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    var copiedNotice by remember(tunnelUrl) { mutableStateOf(false) }
    var remoteUrlInput by remember { mutableStateOf(tunnelUrl.orEmpty()) }
    var isEditingRemoteUrl by remember { mutableStateOf(false) }
    var inlineValidationError by remember { mutableStateOf<TunnelUrlValidation?>(null) }

    LaunchedEffect(tunnelUrl) {
        if (!isEditingRemoteUrl) {
            remoteUrlInput = tunnelUrl.orEmpty()
        }
    }
    LaunchedEffect(copiedNotice) {
        if (copiedNotice) {
            delay(2_000L)
            copiedNotice = false
        }
    }

    val savedUrlNormalized = tunnelUrl?.trim().orEmpty()
    val hasTunnel = savedUrlNormalized.isNotEmpty()
    val isEditedOrNew = !hasTunnel || remoteUrlInput.trim() != savedUrlNormalized
    val visual = resolveRemoteAccessVisualState(
        scheme = scheme,
        hasTunnel = hasTunnel,
        tunnelStatus = tunnelStatus,
        tunnelError = tunnelError,
        connState = connState,
        isTunnelActive = isTunnelActive,
        copiedNotice = copiedNotice,
        isEditedOrNew = isEditedOrNew,
    )

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        NuvioText(
            text = l10n("REMOTE ACCESS (TUNNEL)", "ACESSO FORA DE CASA (TÚNEL)"),
            style = NuvioTypography.SectionMicroTitle,
            color = scheme.textMuted,
        )
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(8.dp)
                    .clip(CircleShape)
                    .background(visual.dotColor),
            )
            NuvioText(
                text = visual.headline,
                style = NuvioTypography.KeyLabelCompact,
                color = visual.headlineColor,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        NuvioText(
            text = visual.detail,
            style = NuvioTypography.KeyShortcutBadge,
            color = visual.detailColor,
            maxLines = 3,
        )
        RemoteUrlInputRow(
            value = remoteUrlInput,
            hasError = inlineValidationError != null,
            onValueChange = { next ->
                remoteUrlInput = next
                isEditingRemoteUrl = true
                inlineValidationError = null
            },
            onPaste = {
                val pasted = readClipboardText(context)
                if (pasted.isNotEmpty()) {
                    remoteUrlInput = pasted
                    isEditingRemoteUrl = true
                    inlineValidationError = null
                    if (hapticsEnabled) Haptics.action(context)
                }
            },
        )
        inlineValidationError?.let { error ->
            NuvioText(
                text = remoteValidationErrorMessage(error),
                style = NuvioTypography.KeyShortcutBadge,
                color = scheme.statusErrorOnCell,
            )
        }
        RemoteAccessActionsRow(
            primaryLabel = visual.connectLabel,
            hasSavedTunnel = hasTunnel,
            hasDraftText = remoteUrlInput.isNotBlank(),
            copiedNotice = copiedNotice,
            onPrimaryClick = {
                val validation = EndpointUrlResolver.validateTunnelUrl(remoteUrlInput)
                if (validation is TunnelUrlValidation.Valid) {
                    inlineValidationError = null
                    isEditingRemoteUrl = false
                    remoteUrlInput = validation.normalizedUrl
                    if (hapticsEnabled) Haptics.action(context)
                    val result = onConnectRemote(validation.normalizedUrl)
                    if (result !is TunnelUrlValidation.Valid) inlineValidationError = result
                } else {
                    inlineValidationError = validation
                    if (hapticsEnabled) Haptics.tab(context)
                }
            },
            onCopyClick = {
                copyClipboardText(context, savedUrlNormalized)
                if (hapticsEnabled) Haptics.action(context)
                copiedNotice = true
            },
            onClearClick = {
                remoteUrlInput = ""
                inlineValidationError = null
                isEditingRemoteUrl = false
                if (hapticsEnabled) Haptics.action(context)
            },
        )
    }
}

private fun readClipboardText(context: Context): String {
    val mgr = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
    val clip = mgr?.primaryClip ?: return ""
    return if (clip.itemCount > 0) clip.getItemAt(0)?.coerceToText(context)?.toString()?.trim().orEmpty() else ""
}

private fun copyClipboardText(context: Context, value: String) {
    val mgr = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
    mgr?.setPrimaryClip(ClipData.newPlainText("Nuvio DeskRemote", value))
}

@Composable
private fun RemoteUrlInputRow(value: String, hasError: Boolean, onValueChange: (String) -> Unit, onPaste: () -> Unit) {
    val scheme = LocalNuvioColors.current
    val borderColor = if (hasError) scheme.statusErrorOnCell else scheme.contentBorder
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            modifier = Modifier
                .weight(1f)
                .defaultMinSize(minHeight = 48.dp),
            contentAlignment = Alignment.Center,
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(44.dp)
                    .clip(RoundedCornerShape(NuvioRadius.md))
                    .background(scheme.contentCellSurface)
                    .border(1.dp, borderColor, RoundedCornerShape(NuvioRadius.md))
                    .padding(horizontal = 12.dp),
                contentAlignment = Alignment.CenterStart,
            ) {
                if (value.isEmpty()) {
                    NuvioText(
                        text = l10n(
                            "https://example.trycloudflare.com or custom domain",
                            "https://exemplo.trycloudflare.com ou domínio fixo",
                        ),
                        style = NuvioTypography.TabularMeta,
                        color = scheme.textMuted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                BasicTextField(
                    value = value,
                    onValueChange = onValueChange,
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri),
                    cursorBrush = SolidColor(scheme.textPrimary),
                    textStyle = NuvioTypography.TabularMeta.copy(color = scheme.textPrimary),
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }
        Box(
            modifier = Modifier
                .size(48.dp)
                .clickable(onClick = onPaste),
            contentAlignment = Alignment.Center,
        ) {
            Box(
                modifier = Modifier
                    .size(40.dp)
                    .clip(RoundedCornerShape(NuvioRadius.md))
                    .background(scheme.contentCellSurface)
                    .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.md)),
                contentAlignment = Alignment.Center,
            ) {
                NuvioIcon(
                    imageVector = Icons.Rounded.ContentPaste,
                    contentDescription = l10n("Paste remote URL", "Colar endereço remoto"),
                    tint = scheme.textSecondary,
                    modifier = Modifier.size(18.dp),
                )
            }
        }
    }
}

@Composable
private fun RemoteAccessActionsRow(
    primaryLabel: String,
    hasSavedTunnel: Boolean,
    hasDraftText: Boolean,
    copiedNotice: Boolean,
    onPrimaryClick: () -> Unit,
    onCopyClick: () -> Unit,
    onClearClick: () -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        SettingsButton(
            label = primaryLabel,
            highlighted = true,
            onClick = onPrimaryClick,
            modifier = Modifier
                .weight(1.35f)
                .defaultMinSize(minHeight = 48.dp),
        )
        if (hasSavedTunnel) {
            SettingsButton(
                label = if (copiedNotice) l10n("Copied", "Copiado") else l10n("Copy link", "Copiar link"),
                highlighted = false,
                onClick = onCopyClick,
                modifier = Modifier
                    .weight(1f)
                    .defaultMinSize(minHeight = 48.dp),
            )
        } else if (hasDraftText) {
            SettingsButton(
                label = l10n("Clear", "Limpar"),
                highlighted = false,
                onClick = onClearClick,
                modifier = Modifier
                    .weight(1f)
                    .defaultMinSize(minHeight = 48.dp),
            )
        }
    }
}

@Composable
private fun remoteValidationErrorMessage(error: TunnelUrlValidation): String = when (error) {
    TunnelUrlValidation.LocalAddressNotAllowed -> l10n(
        "Use a public https:// tunnel address. Local IPs belong in the Wi-Fi field above.",
        "Use um endereço https:// público do túnel. IPs locais ficam no campo Wi-Fi acima.",
    )
    TunnelUrlValidation.InvalidFormat -> l10n(
        "Invalid address. Use a valid https:// link (e.g. https://my-pc.example.com).",
        "Endereço inválido. Use um link https:// válido (ex.: https://meu-pc.exemplo.com).",
    )
    is TunnelUrlValidation.Valid -> ""
}

@Composable
private fun remoteAccessHeadline(hasTunnel: Boolean, tunnelStatus: String): String = when {
    tunnelStatus == "reconnecting" -> l10n(
        "Reconnecting remote tunnel…",
        "Reconectando túnel remoto…",
    )
    tunnelStatus == "downloading" -> l10n(
        "Downloading remote tunnel module on PC…",
        "Baixando módulo de acesso remoto no computador…",
    )
    tunnelStatus == "starting" -> l10n(
        "Starting remote tunnel on PC…",
        "Iniciando túnel remoto no computador…",
    )
    tunnelStatus == "error" -> l10n(
        "Remote tunnel failed on PC",
        "Falha no túnel remoto do computador",
    )
    hasTunnel -> l10n("Ready for mobile data (4G/5G)", "Pronto para usar no 4G/5G")
    else -> l10n("Remote tunnel off or waiting for PC", "Aguardando endereço remoto do computador")
}

@Composable
private fun remoteAccessDetail(
    copiedNotice: Boolean,
    hasTunnel: Boolean,
    tunnelStatus: String,
    tunnelError: String?,
): String = when {
    copiedNotice -> l10n(
        "Remote URL copied to clipboard.",
        "Endereço remoto copiado para a área de transferência.",
    )
    tunnelStatus == "reconnecting" -> l10n(
        "Your PC is restoring the remote address. Wait a few seconds or paste a new link below.",
        "O computador está restabelecendo o endereço fora de casa. " +
            "Aguarde alguns segundos ou cole um novo link abaixo.",
    )
    tunnelStatus == "error" && tunnelError == "download_failed" -> l10n(
        "The PC could not download cloudflared. Check internet on the PC and click Retry in the Companion.",
        "O computador não conseguiu baixar o cloudflared. Verifique a internet e clique em Tentar novamente.",
    )
    tunnelStatus == "error" -> l10n(
        "Could not start the remote tunnel on the PC. Open the Companion and click Retry.",
        "Não foi possível iniciar o túnel remoto no PC. Abra o Companion e clique em Tentar novamente.",
    )
    tunnelStatus == "downloading" || tunnelStatus == "starting" -> l10n(
        "Keep the Companion open while the remote address is being prepared.",
        "Aguarde alguns segundos enquanto o Companion prepara o endereço remoto.",
    )
    hasTunnel -> l10n(
        "When leaving home Wi-Fi, the app keeps a secure connection through your PC's remote tunnel URL.",
        "Quando sair do Wi-Fi de casa, o aplicativo mantém a conexão segura pelo endereço remoto do computador.",
    )
    else -> l10n(
        "Optional: enable Remote Tunnel in the Companion on home Wi-Fi to sync access away.",
        "Opcional: ative o Acesso Remoto no Companion no Wi-Fi de casa para sincronizar.",
    )
}

private data class RemoteAccessVisualState(
    val dotColor: Color,
    val headlineColor: Color,
    val detailColor: Color,
    val headline: String,
    val detail: String,
    val connectLabel: String,
)

private fun resolveRemoteAccessDotColor(
    scheme: NuvioColorScheme,
    hasTunnel: Boolean,
    tunnelStatus: String,
    connState: ConnState,
    isTunnelActive: Boolean,
): Color = when {
    isTunnelActive && connState is ConnState.Connected -> scheme.statusOnlineOnCell
    isTunnelActive && connState is ConnState.Connecting -> scheme.statusWarning
    isTunnelActive && connState is ConnState.Failed -> scheme.statusErrorOnCell
    tunnelStatus == "reconnecting" -> scheme.statusWarning
    tunnelStatus == "error" -> scheme.statusErrorOnCell
    tunnelStatus == "downloading" || tunnelStatus == "starting" -> scheme.statusWarning
    hasTunnel -> scheme.statusOnlineOnCell
    else -> scheme.textMuted
}

@Composable
private fun resolveRemoteAccessHeadlineText(
    isTunnelActive: Boolean,
    connState: ConnState,
    hasTunnel: Boolean,
    tunnelStatus: String,
): String = when {
    isTunnelActive && connState is ConnState.Connected -> l10n(
        "Connected via remote tunnel",
        "Conectado fora de casa",
    )
    isTunnelActive && connState is ConnState.Connecting -> l10n(
        "Connecting via remote tunnel…",
        "Conectando fora de casa…",
    )
    isTunnelActive && connState is ConnState.Failed -> l10n(
        "Remote connection failed",
        "Falha ao conectar fora de casa",
    )
    else -> remoteAccessHeadline(hasTunnel, tunnelStatus)
}

@Composable
private fun resolveRemoteAccessDetailText(
    failed: Boolean,
    copiedNotice: Boolean,
    hasTunnel: Boolean,
    tunnelStatus: String,
    tunnelError: String?,
): String = if (failed) {
    l10n(
        "The PC's temporary link may have expired or changed after a restart. " +
            "Open Companion on your PC and paste the new address below.",
        "O link temporário do computador pode ter expirado ou mudado após reiniciar. " +
            "Abra o Companion no PC e cole o novo endereço abaixo.",
    )
} else {
    remoteAccessDetail(copiedNotice, hasTunnel, tunnelStatus, tunnelError)
}

private fun isRemoteStatusEmphasized(hasTunnel: Boolean, tunnelStatus: String, failed: Boolean): Boolean =
    hasTunnel || failed || tunnelStatus == "error" || tunnelStatus == "reconnecting"

@Composable
private fun resolveRemoteAccessVisualState(
    scheme: NuvioColorScheme,
    hasTunnel: Boolean,
    tunnelStatus: String,
    tunnelError: String?,
    connState: ConnState,
    isTunnelActive: Boolean,
    copiedNotice: Boolean,
    isEditedOrNew: Boolean,
): RemoteAccessVisualState {
    val dotColor = resolveRemoteAccessDotColor(scheme, hasTunnel, tunnelStatus, connState, isTunnelActive)
    val failed = isTunnelActive && connState is ConnState.Failed
    val connecting = isTunnelActive && connState is ConnState.Connecting
    val headline = resolveRemoteAccessHeadlineText(isTunnelActive, connState, hasTunnel, tunnelStatus)
    val detail = resolveRemoteAccessDetailText(failed, copiedNotice, hasTunnel, tunnelStatus, tunnelError)
    val headlineColor = if (isRemoteStatusEmphasized(hasTunnel, tunnelStatus, failed)) {
        dotColor
    } else {
        scheme.textSecondary
    }
    val detailColor = when {
        failed -> scheme.statusErrorOnCell
        copiedNotice -> scheme.statusOnlineOnCell
        else -> scheme.textMuted
    }
    val connectLabel = when {
        connecting -> l10n("Connecting…", "Conectando…")
        isEditedOrNew -> l10n("Save & connect", "Salvar e conectar")
        else -> l10n("Connect remote", "Conectar remoto")
    }
    return RemoteAccessVisualState(dotColor, headlineColor, detailColor, headline, detail, connectLabel)
}
