package com.nuvio.remote.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import com.nuvio.remote.pairing.PairResult
import com.nuvio.remote.pairing.PairingManager
import com.nuvio.remote.pairing.RequestPinResult
import com.nuvio.remote.ui.components.Haptics
import com.nuvio.remote.ui.components.NuvioText
import com.nuvio.remote.ui.i18n.AppLanguage
import com.nuvio.remote.ui.i18n.LocalAppLanguage
import com.nuvio.remote.ui.i18n.l10n
import com.nuvio.remote.ui.theme.AppThemeMode
import com.nuvio.remote.ui.theme.GlassVariant
import com.nuvio.remote.ui.theme.LocalHapticsEnabled
import com.nuvio.remote.ui.theme.LocalNuvioColors
import com.nuvio.remote.ui.theme.NuvioColorScheme
import com.nuvio.remote.ui.theme.NuvioLayout
import com.nuvio.remote.ui.theme.NuvioRadius
import com.nuvio.remote.ui.theme.NuvioTypography
import com.nuvio.remote.ui.theme.nuvioGlass
import com.nuvio.remote.ui.theme.rememberCtaBrush
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
internal fun ThemeSelectorRow(
    selectedTheme: AppThemeMode,
    hapticsEnabled: Boolean,
    onSelectTheme: (AppThemeMode) -> Unit,
) {
    val context = LocalContext.current
    val scheme = LocalNuvioColors.current
    val options = listOf(
        AppThemeMode.SYSTEM to l10n("System", "Sistema"),
        AppThemeMode.DARK to l10n("Dark", "Escuro"),
        AppThemeMode.LIGHT to l10n("Light", "Claro"),
    )
    SegmentedOptionRow(
        options = options.map { (mode, label) -> (mode == selectedTheme) to label },
        onSelectIndex = { idx ->
            if (hapticsEnabled) Haptics.tab(context)
            onSelectTheme(options[idx].first)
        },
        scheme = scheme,
    )
}

@Composable
internal fun LanguageSelectorRow(
    selectedLanguage: AppLanguage,
    hapticsEnabled: Boolean,
    onSelectLanguage: (AppLanguage) -> Unit,
) {
    val context = LocalContext.current
    val scheme = LocalNuvioColors.current
    val options = listOf(
        AppLanguage.SYSTEM to l10n("System", "Sistema"),
        AppLanguage.ENGLISH to "English",
        AppLanguage.PORTUGUESE_BR to "Português",
    )
    SegmentedOptionRow(
        options = options.map { (langOpt, label) -> (langOpt == selectedLanguage) to label },
        onSelectIndex = { idx ->
            if (hapticsEnabled) Haptics.tab(context)
            onSelectLanguage(options[idx].first)
        },
        scheme = scheme,
    )
}

@Composable
internal fun SegmentedOptionRow(
    options: List<Pair<Boolean, String>>,
    onSelectIndex: (Int) -> Unit,
    scheme: NuvioColorScheme,
) {
    val ctaBrush = rememberCtaBrush(scheme)
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(NuvioLayout.minTouchTarget),
        contentAlignment = Alignment.Center,
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(NuvioLayout.chipHeight)
                .clip(RoundedCornerShape(NuvioRadius.button))
                .background(scheme.contentCellSurface)
                .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.button)),
        )
        Row(
            modifier = Modifier.fillMaxSize(),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            options.forEachIndexed { idx, (selected, label) ->
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight()
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = null,
                        ) { onSelectIndex(idx) },
                    contentAlignment = Alignment.Center,
                ) {
                    if (selected) {
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 3.dp)
                                .height(30.dp)
                                .clip(RoundedCornerShape(NuvioRadius.sm))
                                .background(ctaBrush)
                                .border(1.dp, scheme.ctaBorder, RoundedCornerShape(NuvioRadius.sm)),
                        )
                    }
                    NuvioText(
                        text = label,
                        style = NuvioTypography.KeyShortcutBadge.copy(
                            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                        ),
                        color = if (selected) scheme.ctaFg else scheme.textSecondary,
                        maxLines = 1,
                        softWrap = false,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
    }
}

@Composable
internal fun PairPinDialog(pairing: PairingManager, host: String, onDismiss: () -> Unit, onPairedSuccess: () -> Unit) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    val lang = LocalAppLanguage.current
    val scope = rememberCoroutineScope()
    var pin by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var statusMessage by remember(lang) {
        mutableStateOf(
            l10n(
                lang,
                "1. Tap request to show the 6-digit code on your PC screen.\n" +
                    "2. Enter the digits below to authorize this phone.",
                "1. Toque em solicitar para exibir o código de 6 dígitos na tela do computador.\n" +
                    "2. Digite os números abaixo para autorizar este celular.",
            ),
        )
    }

    Dialog(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier
                .widthIn(max = 360.dp)
                .fillMaxWidth()
                .nuvioGlass(
                    shape = RoundedCornerShape(NuvioRadius.xl),
                    variant = GlassVariant.REGULAR,
                    elevated = true,
                )
                .padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            NuvioText(
                text = l10n("PIN CODE PAIRING", "PAREAMENTO POR CÓDIGO"),
                style = NuvioTypography.SectionMicroTitle,
                color = scheme.textPrimary,
            )
            NuvioText(
                text = statusMessage,
                style = NuvioTypography.BodyRegular,
                color = scheme.textSecondary,
            )

            SettingsButton(
                label = l10n("Request code on PC", "Solicitar código no computador"),
                highlighted = false,
                enabled = !busy,
                onClick = {
                    busy = true
                    statusMessage = l10n(
                        lang,
                        "Requesting 6-digit code on the PC screen…",
                        "Solicitando código de 6 dígitos na tela do computador…",
                    )
                    scope.launch {
                        val res = withContext(Dispatchers.IO) { pairing.requestPin(host) }
                        busy = false
                        statusMessage = when (res) {
                            is RequestPinResult.Success -> l10n(
                                lang,
                                "Code displayed on PC for ${res.expiresInSeconds}s.",
                                "Código exibido no computador por ${res.expiresInSeconds}s.",
                            )
                            is RequestPinResult.LanOnly -> l10n(
                                lang,
                                "Only available on the same local Wi-Fi as your PC.",
                                "Disponível apenas conectado ao mesmo Wi-Fi do PC.",
                            )
                            is RequestPinResult.RateLimited -> l10n(
                                lang,
                                "Too many attempts. Wait ${res.retryAfterSeconds}s.",
                                "Muitas tentativas. Aguarde ${res.retryAfterSeconds}s.",
                            )
                            is RequestPinResult.NetworkError -> l10n(
                                lang,
                                "PC did not respond at this address.",
                                "Computador não respondeu neste endereço.",
                            )
                        }
                    }
                },
                modifier = Modifier.fillMaxWidth(),
            )

            PinCodeBoxes(
                pin = pin,
                onPinChange = { raw -> pin = raw.filter { it.isDigit() }.take(6) },
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                SettingsButton(
                    label = l10n("Cancel", "Cancelar"),
                    highlighted = false,
                    onClick = onDismiss,
                    modifier = Modifier.weight(1f),
                )
                SettingsButton(
                    label = l10n("Confirm", "Confirmar"),
                    highlighted = true,
                    enabled = !busy && pin.length == 6,
                    onClick = {
                        busy = true
                        scope.launch {
                            val res = withContext(Dispatchers.IO) { pairing.pair(host, pin = pin) }
                            busy = false
                            when (res) {
                                is PairResult.Paired -> {
                                    if (hapticsEnabled) Haptics.ok(context)
                                    onPairedSuccess()
                                }
                                is PairResult.WrongPin -> {
                                    statusMessage = l10n(
                                        lang,
                                        "Incorrect code. Attempts left: ${res.attemptsRemaining}.",
                                        "Código incorreto. Tentativas restantes: ${res.attemptsRemaining}.",
                                    )
                                }
                                is PairResult.LanOnly -> {
                                    statusMessage = l10n(
                                        lang,
                                        "PIN pairing only works on the same Wi-Fi as your PC.",
                                        "O pareamento por código só funciona no mesmo Wi-Fi do PC.",
                                    )
                                }
                                is PairResult.RateLimited -> {
                                    statusMessage = l10n(
                                        lang,
                                        "Temporarily blocked. Wait ${res.retryAfterSeconds}s.",
                                        "Bloqueado temporariamente. Aguarde ${res.retryAfterSeconds}s.",
                                    )
                                }
                                is PairResult.NetworkError -> {
                                    statusMessage = l10n(
                                        lang,
                                        "Could not reach the computer.",
                                        "Não foi possível comunicar com o computador.",
                                    )
                                }
                            }
                        }
                    },
                    modifier = Modifier.weight(1.2f),
                )
            }
            Spacer(Modifier.height(2.dp))
        }
    }
}

@Composable
private fun PinCodeBoxes(pin: String, onPinChange: (String) -> Unit) {
    val scheme = LocalNuvioColors.current
    val boxShape = RoundedCornerShape(NuvioRadius.md)

    BasicTextField(
        value = pin,
        onValueChange = onPinChange,
        singleLine = true,
        cursorBrush = SolidColor(scheme.textPrimary),
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword),
        decorationBox = {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                repeat(6) { idx ->
                    val ch = pin.getOrNull(idx)?.toString() ?: ""
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .height(50.dp)
                            .clip(boxShape)
                            .background(scheme.contentCellSurface)
                            .border(
                                width = if (idx == pin.length && pin.length < 6) 1.5.dp else 1.dp,
                                color = if (idx == pin.length && pin.length < 6) {
                                    scheme.glassRim
                                } else {
                                    scheme.contentBorder
                                },
                                shape = boxShape,
                            ),
                        contentAlignment = Alignment.Center,
                    ) {
                        NuvioText(
                            text = if (ch.isEmpty()) "•" else ch,
                            style = NuvioTypography.DisplayKey.copy(
                                fontSize = 22.sp,
                                fontWeight = FontWeight.Bold,
                                fontFeatureSettings = "tnum",
                            ),
                            color = if (ch.isEmpty()) scheme.textMuted else scheme.textPrimary,
                            textAlign = TextAlign.Center,
                        )
                    }
                }
            }
        },
        modifier = Modifier.fillMaxWidth(),
    )
}

@Composable
internal fun SettingsSectionCard(title: String, content: @Composable () -> Unit) {
    val scheme = LocalNuvioColors.current
    val shape = RoundedCornerShape(NuvioRadius.lg)
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(scheme.contentCardSurface)
            .border(1.dp, scheme.contentBorder, shape)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        NuvioText(
            text = title,
            style = NuvioTypography.SectionMicroTitle,
            color = scheme.textMuted,
        )
        content()
    }
}

@Composable
internal fun HostInputBox(
    value: String,
    onValueChange: (String) -> Unit,
    placeholder: String,
    modifier: Modifier = Modifier,
) {
    val scheme = LocalNuvioColors.current
    val shape = RoundedCornerShape(NuvioRadius.button)
    Box(
        modifier = modifier.defaultMinSize(minHeight = NuvioLayout.minTouchTarget),
        contentAlignment = Alignment.Center,
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(NuvioLayout.topIconButtonSize)
                .clip(shape)
                .background(scheme.contentCellSurface)
                .border(1.dp, scheme.contentBorder, shape)
                .padding(horizontal = 12.dp),
            contentAlignment = Alignment.CenterStart,
        ) {
            if (value.isEmpty()) {
                NuvioText(placeholder, style = NuvioTypography.BodyRegular, color = scheme.textMuted)
            }
            BasicTextField(
                value = value,
                onValueChange = onValueChange,
                singleLine = true,
                cursorBrush = SolidColor(scheme.textPrimary),
                textStyle = NuvioTypography.BodyRegular.copy(color = scheme.textPrimary),
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}

@Composable
internal fun SettingsButton(
    label: String,
    highlighted: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    fillWidth: Boolean = true,
) {
    val scheme = LocalNuvioColors.current
    val ctaBrush = rememberCtaBrush(scheme)
    val shape = RoundedCornerShape(NuvioRadius.button)
    val fg = if (highlighted) scheme.ctaFg else scheme.textPrimary
    val visualHeight = if (fillWidth) NuvioLayout.primaryCtaHeight else NuvioLayout.chipHeight
    val bgModifier = if (highlighted) {
        Modifier
            .background(ctaBrush)
            .border(1.dp, scheme.ctaBorder, shape)
    } else {
        Modifier
            .background(scheme.contentCellSurface)
            .border(1.dp, scheme.contentBorder, shape)
    }

    Box(
        modifier = modifier
            .defaultMinSize(minWidth = NuvioLayout.minTouchTarget, minHeight = NuvioLayout.minTouchTarget)
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                enabled = enabled,
                onClick = onClick,
            ),
        contentAlignment = Alignment.Center,
    ) {
        Box(
            modifier = Modifier
                .then(if (fillWidth) Modifier.fillMaxWidth() else Modifier)
                .height(visualHeight)
                .clip(shape)
                .then(bgModifier)
                .padding(horizontal = 14.dp),
            contentAlignment = Alignment.Center,
        ) {
            NuvioText(
                text = label,
                style = NuvioTypography.KeyLabelCompact,
                color = if (enabled) fg else scheme.textMuted,
                maxLines = 1,
                softWrap = false,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}
