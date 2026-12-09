package com.nuvio.remote.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.nuvio.remote.connection.AppsSubTab
import com.nuvio.remote.ui.components.Haptics
import com.nuvio.remote.ui.components.NuvioGlassSwitch
import com.nuvio.remote.ui.components.NuvioText
import com.nuvio.remote.ui.i18n.LocalAppLanguage
import com.nuvio.remote.ui.i18n.l10n
import com.nuvio.remote.ui.theme.LocalNuvioColors
import com.nuvio.remote.ui.theme.NuvioTypography

private data class AppsSubTabOptionSpec(
    val tab: AppsSubTab,
    val subtitleEn: String,
    val subtitlePt: String,
)

private val APPS_SUBTAB_OPTIONS = listOf(
    AppsSubTabOptionSpec(AppsSubTab.WATCH, "Movies, series and your library", "Filmes, séries e sua biblioteca"),
    AppsSubTabOptionSpec(AppsSubTab.MUSIC, "Albums, artists and tracks", "Álbuns, artistas e faixas"),
    AppsSubTabOptionSpec(
        AppsSubTab.YOUTUBE,
        "Home, subscriptions, history and search",
        "Início, inscrições, histórico e busca",
    ),
    AppsSubTabOptionSpec(
        AppsSubTab.LIVE_TV,
        "Sports, channels and live events",
        "Esportes, canais e eventos ao vivo",
    ),
    AppsSubTabOptionSpec(AppsSubTab.MODULES, "Quick shortcuts for Nuvio HTPC", "Atalhos rápidos do Nuvio HTPC"),
)

/**
 * 100% opaque Settings card to hide/show Apps sub-tabs (DESIGN-SPEC.md section 5.19.4).
 * Modules is always locked ON so at least 1 sub-tab remains visible.
 */
@Composable
fun AppsSubTabsVisibilityCard(
    hiddenSubTabs: Set<String>,
    hapticsEnabled: Boolean,
    onToggleSubTab: (prefKey: String, visible: Boolean) -> Unit,
) {
    val scheme = LocalNuvioColors.current
    val lang = LocalAppLanguage.current
    val context = LocalContext.current

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .background(scheme.contentCardSurface)
            .border(1.dp, scheme.contentBorder, RoundedCornerShape(18.dp))
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        NuvioText(
            text = l10n(lang, "APPS TAB SECTIONS", "SUB-ABAS DA ABA APPS"),
            style = NuvioTypography.KeyShortcutBadge.copy(
                fontSize = 11.sp,
                fontWeight = FontWeight.SemiBold,
            ),
            color = scheme.textMuted,
        )
        NuvioText(
            text = l10n(
                lang,
                "Choose which sub-tabs appear at the top of the Apps tab.",
                "Escolha quais sub-abas aparecem no topo da aba Apps.",
            ),
            style = NuvioTypography.KeyLabelCompact.copy(fontSize = 12.sp),
            color = scheme.textSecondary,
        )

        APPS_SUBTAB_OPTIONS.forEach { spec ->
            val canHide = spec.tab.canHide
            val isVisible = !canHide || spec.tab.prefKey !in hiddenSubTabs
            val lockedDesc = l10n(lang, "Always visible (required)", "Sempre visível (obrigatório)")
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 54.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(scheme.contentCellSurface)
                    .border(1.dp, scheme.contentBorder, RoundedCornerShape(12.dp))
                    .then(
                        if (canHide) {
                            Modifier.clickable {
                                if (hapticsEnabled) Haptics.toggle(context)
                                onToggleSubTab(spec.tab.prefKey, !isVisible)
                            }
                        } else {
                            Modifier.semantics { contentDescription = "${spec.tab.label(lang)}: $lockedDesc" }
                        },
                    )
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(2.dp),
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        NuvioText(
                            text = spec.tab.label(lang),
                            style = NuvioTypography.BodyRegular.copy(fontWeight = FontWeight.SemiBold),
                            color = scheme.textPrimary,
                        )
                        if (!canHide) {
                            NuvioText(
                                text = l10n(lang, "Always visible", "Sempre visível"),
                                style = NuvioTypography.KeyShortcutBadge.copy(fontSize = 11.sp),
                                color = scheme.textMuted,
                            )
                        }
                    }
                    NuvioText(
                        text = l10n(lang, spec.subtitleEn, spec.subtitlePt),
                        style = NuvioTypography.KeyLabelCompact.copy(fontSize = 12.sp),
                        color = scheme.textSecondary,
                    )
                }

                NuvioGlassSwitch(
                    checked = isVisible,
                    onCheckedChange = { next ->
                        if (canHide) {
                            if (hapticsEnabled) Haptics.toggle(context)
                            onToggleSubTab(spec.tab.prefKey, next)
                        }
                    },
                    modifier = if (canHide) Modifier else Modifier.alpha(0.55f),
                )
            }
        }
    }
}
