package com.nuvio.remote.ui.components

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.nuvio.remote.connection.ConnState
import com.nuvio.remote.ui.i18n.LocalAppLanguage
import com.nuvio.remote.ui.i18n.ResolvedLanguage
import com.nuvio.remote.ui.i18n.l10n
import com.nuvio.remote.ui.theme.LocalHapticsEnabled
import com.nuvio.remote.ui.theme.LocalNuvioColors
import com.nuvio.remote.ui.theme.LocalReducedMotion
import com.nuvio.remote.ui.theme.NuvioMotion
import com.nuvio.remote.ui.theme.NuvioTypography

/**
 * GPU-only transition (scale 0.98 -> 1 + fade, 260-300ms) between icons.
 */
@Composable
fun LiquidAnimatedIcon(
    icon: ImageVector,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    tint: Color = Color.Unspecified,
) {
    val reducedMotion = LocalReducedMotion.current
    val resolvedTint = if (tint != Color.Unspecified) tint else LocalNuvioColors.current.textPrimary
    AnimatedContent(
        targetState = icon,
        transitionSpec = {
            NuvioMotion.morphEnter(reducedMotion) togetherWith NuvioMotion.morphExit(reducedMotion)
        },
        label = "liquid_animated_icon",
    ) { currentIcon ->
        NuvioIcon(
            imageVector = currentIcon,
            contentDescription = contentDescription,
            tint = resolvedTint,
            modifier = modifier,
        )
    }
}

/** Minimalist connection status LED. */
@Composable
fun StatusLed(connState: ConnState, modifier: Modifier = Modifier) {
    val scheme = LocalNuvioColors.current
    val color = when (connState) {
        is ConnState.Connected -> scheme.statusOnline
        is ConnState.Connecting -> scheme.statusWarning
        is ConnState.Failed -> scheme.statusError
        is ConnState.Disconnected -> scheme.textMuted
    }
    Box(
        modifier
            .size(8.dp)
            .clip(CircleShape)
            .background(color),
    )
}

/** Boolean overload for status LED compatibility. */
@Composable
fun StatusLed(connected: Boolean, modifier: Modifier = Modifier) {
    val scheme = LocalNuvioColors.current
    Box(
        modifier
            .size(8.dp)
            .clip(CircleShape)
            .background(if (connected) scheme.statusOnline else scheme.textMuted),
    )
}

/**
 * Discreet 4-color TV bar in flat opaque cells (no inner nested glass) with 48dp hitboxes.
 */
@Composable
fun TvColorBar(onColor: (NuvioTvColor) -> Unit) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    val lang = LocalAppLanguage.current
    Row(
        Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        val items = listOf(
            NuvioTvColor.RED,
            NuvioTvColor.GREEN,
            NuvioTvColor.YELLOW,
            NuvioTvColor.BLUE,
        )
        for (item in items) {
            val reducedMotion = LocalReducedMotion.current
            val interactionSource = remember { MutableInteractionSource() }
            val isPressed by interactionSource.collectIsPressedAsState()
            val scale by animateFloatAsState(
                targetValue = if (isPressed && !reducedMotion) 0.95f else 1f,
                animationSpec = NuvioMotion.snappyPressSpring(reducedMotion),
                label = "tvColorScale",
            )
            val tint = item.color()
            Box(
                Modifier
                    .weight(1f)
                    .height(48.dp)
                    .clickable(
                        interactionSource = interactionSource,
                        indication = null,
                    ) {
                        if (hapticsEnabled) Haptics.toggle(context)
                        onColor(item)
                    },
                contentAlignment = Alignment.Center,
            ) {
                Box(
                    Modifier
                        .fillMaxWidth()
                        .height(36.dp)
                        .graphicsLayer {
                            scaleX = scale
                            scaleY = scale
                        }
                        .clip(RoundedCornerShape(14.dp))
                        .background(if (isPressed) scheme.contentCellPressed else scheme.contentCellSurface)
                        .border(1.dp, tint.copy(alpha = 0.34f), RoundedCornerShape(14.dp)),
                    contentAlignment = Alignment.Center,
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp),
                    ) {
                        Box(
                            Modifier
                                .size(8.dp)
                                .clip(CircleShape)
                                .background(tint),
                        )
                        NuvioText(
                            text = item.label(lang),
                            style = NuvioTypography.KeyShortcutBadge,
                            color = scheme.textPrimary,
                            maxLines = 1,
                            softWrap = false,
                        )
                    }
                }
            }
        }
    }
}

data class NuvioTvColor(
    val labelEn: String,
    val labelPt: String,
    val keyShortcut: String,
    val color: @Composable () -> Color,
) {
    val label: String
        get() = labelEn

    fun label(lang: ResolvedLanguage): String = l10n(lang, labelEn, labelPt)

    companion object {
        val RED = NuvioTvColor("Red", "Verm.", "S") { LocalNuvioColors.current.tvRed }
        val GREEN = NuvioTvColor("Green", "Verde", "L") { LocalNuvioColors.current.tvGreen }
        val YELLOW = NuvioTvColor("Yellow", "Amar.", "C") { LocalNuvioColors.current.tvYellow }
        val BLUE = NuvioTvColor("Blue", "Azul", "G") { LocalNuvioColors.current.tvBlue }
    }
}
