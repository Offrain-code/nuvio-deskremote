package com.nuvio.remote.ui.screens

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.nuvio.remote.ui.components.Haptics
import com.nuvio.remote.ui.components.NuvioText
import com.nuvio.remote.ui.i18n.l10n
import com.nuvio.remote.ui.theme.AppColorTheme
import com.nuvio.remote.ui.theme.LocalNuvioColors
import com.nuvio.remote.ui.theme.LocalReducedMotion
import com.nuvio.remote.ui.theme.NuvioMotion
import com.nuvio.remote.ui.theme.NuvioRadius
import com.nuvio.remote.ui.theme.NuvioTypography

/**
 * 2x3 organic color palette selector (DESIGN-SPEC §5.17.3).
 * Uses 100% opaque content cells so Liquid Glass remains strictly on floating chrome.
 */
@Composable
fun ThemePaletteSwatchGrid(
    selectedTheme: AppColorTheme,
    hapticsEnabled: Boolean,
    onSelectTheme: (AppColorTheme) -> Unit,
    modifier: Modifier = Modifier,
) {
    val rows = remember { AppColorTheme.entries.chunked(2) }
    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        rows.forEach { pair ->
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                pair.forEach { theme ->
                    ThemePaletteSwatchCard(
                        theme = theme,
                        isSelected = theme == selectedTheme,
                        hapticsEnabled = hapticsEnabled,
                        onSelect = { onSelectTheme(theme) },
                        modifier = Modifier.weight(1f),
                    )
                }
            }
        }
    }
}

@Composable
private fun ThemePaletteSwatchCard(
    theme: AppColorTheme,
    isSelected: Boolean,
    hapticsEnabled: Boolean,
    onSelect: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val scheme = LocalNuvioColors.current
    val reducedMotion = LocalReducedMotion.current
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed && !reducedMotion) 0.97f else 1f,
        animationSpec = NuvioMotion.spatialPress(reducedMotion),
        label = "swatch_scale_${theme.wire}",
    )

    val shape = RoundedCornerShape(NuvioRadius.md)
    val accentBorder = if (theme == AppColorTheme.OBSIDIAN) scheme.textPrimary else scheme.ctxPlayer
    val borderColor = if (isSelected) accentBorder else scheme.contentBorder
    val borderWidth = if (isSelected) 1.5.dp else 1.dp
    val title = colorThemeTitle(theme)
    val subtitle = colorThemeSubtitle(theme)

    Box(
        modifier = modifier
            .defaultMinSize(minWidth = 48.dp, minHeight = 56.dp)
            .graphicsLayer {
                scaleX = scale
                scaleY = scale
            }
            .clip(shape)
            .background(if (pressed) scheme.contentCellPressed else scheme.contentCellSurface)
            .border(borderWidth, borderColor, shape)
            .semantics { selected = isSelected }
            .clickable(
                interactionSource = interactionSource,
                indication = null,
                role = Role.RadioButton,
            ) {
                if (hapticsEnabled) Haptics.tab(context)
                onSelect()
            },
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(start = 8.dp, end = 8.dp, top = 8.dp, bottom = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(7.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            val swatchShape = RoundedCornerShape(NuvioRadius.sm)
            Box(
                modifier = Modifier
                    .size(24.dp)
                    .clip(swatchShape)
                    .background(
                        Brush.linearGradient(
                            listOf(theme.swatchOrbStart, theme.swatchOrbEnd),
                        ),
                    )
                    .border(
                        width = 1.dp,
                        brush = Brush.verticalGradient(
                            listOf(
                                Color.White.copy(alpha = 0.58f),
                                Color.Black.copy(alpha = 0.24f),
                            ),
                        ),
                        shape = swatchShape,
                    ),
            )

            Column(modifier = Modifier.weight(1f)) {
                NuvioText(
                    text = title,
                    style = NuvioTypography.KeyLabelCompact.copy(
                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                    ),
                    color = scheme.textPrimary,
                    maxLines = 1,
                    softWrap = false,
                )
                NuvioText(
                    text = subtitle,
                    style = NuvioTypography.KeyShortcutBadge,
                    color = scheme.textMuted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }

        Box(
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(6.dp)
                .size(8.dp)
                .clip(CircleShape)
                .background(if (isSelected) accentBorder else Color.Transparent)
                .border(
                    width = 1.dp,
                    color = if (isSelected) accentBorder else scheme.contentBorder,
                    shape = CircleShape,
                ),
        )
    }
}

@Composable
fun colorThemeTitle(theme: AppColorTheme): String = when (theme) {
    AppColorTheme.OBSIDIAN -> l10n("Obsidian", "Obsidiana")
    AppColorTheme.ULTRAVIOLET -> l10n("Ultraviolet", "Ultravioleta")
    AppColorTheme.SEA_GLASS -> l10n("Sea Glass", "Verde Mar")
    AppColorTheme.GLACIER_SKY -> l10n("Glacier Sky", "Céu Glacial")
    AppColorTheme.PEACH_SUNSET -> l10n("Peach Sunset", "Pôr do Sol")
    AppColorTheme.CHAMPAGNE_HAZE -> l10n("Champagne", "Champagne")
}

@Composable
private fun colorThemeSubtitle(theme: AppColorTheme): String = when (theme) {
    AppColorTheme.OBSIDIAN -> l10n("Default • Neutral", "Padrão • Neutro")
    AppColorTheme.ULTRAVIOLET -> l10n("Violet & Sapphire", "Violeta & Safira")
    AppColorTheme.SEA_GLASS -> l10n("Mint & Aqua", "Menta & Água")
    AppColorTheme.GLACIER_SKY -> l10n("Ice & Cobalt", "Gelo & Cobalto")
    AppColorTheme.PEACH_SUNSET -> l10n("Coral & Glow", "Coral & Poente")
    AppColorTheme.CHAMPAGNE_HAZE -> l10n("Ivory & Mauve", "Marfim & Malva")
}
