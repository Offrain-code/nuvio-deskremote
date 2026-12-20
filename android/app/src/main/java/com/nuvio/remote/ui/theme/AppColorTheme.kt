package com.nuvio.remote.ui.theme

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import kotlin.math.PI

/**
 * Curated organic Liquid Glass color palettes (independent of System/Dark/Light mode).
 * Colors live exclusively on the ambient backdrop stage and semantic accents;
 * the Liquid Glass layer remains 100% achromatic and refracts the backdrop underneath.
 */
enum class AppColorTheme(
    val wire: String,
    val swatchOrbStart: Color,
    val swatchOrbEnd: Color,
) {
    OBSIDIAN("obsidian", Color(0xFF334155), Color(0xFF6366F1)),
    ULTRAVIOLET("ultraviolet", Color(0xFFA78BFA), Color(0xFF5364EF)),
    SEA_GLASS("sea_glass", Color(0xFFC6F7D7), Color(0xFF58B9C4)),
    GLACIER_SKY("glacier_sky", Color(0xFF8FE3FF), Color(0xFF527BEF)),
    PEACH_SUNSET("peach_sunset", Color(0xFFFF9F7A), Color(0xFFF4588D)),
    CHAMPAGNE_HAZE("champagne_haze", Color(0xFFF8E9D4), Color(0xFFB5A4D8)),
    ;

    companion object {
        fun fromWire(value: String?): AppColorTheme = entries.find { it.wire == value } ?: OBSIDIAN
    }
}

val LocalNuvioColorTheme = staticCompositionLocalOf { AppColorTheme.OBSIDIAN }

private fun NuvioColorScheme.withChromaticCta(theme: AppColorTheme): NuvioColorScheme = if (isDark) {
    copy(
        ctaBgTop = theme.swatchOrbStart.copy(alpha = 0.26f),
        ctaBgBottom = theme.swatchOrbStart.copy(alpha = 0.15f),
        ctaBorder = theme.swatchOrbEnd.copy(alpha = 0.52f),
        ctaFg = Color(0xFFF8FAFC),
    )
} else {
    copy(
        ctaBgTop = theme.swatchOrbStart.copy(alpha = 0.15f),
        ctaBgBottom = theme.swatchOrbStart.copy(alpha = 0.08f),
        ctaBorder = ctxPlayer.copy(alpha = 0.36f),
        ctaFg = Color(0xFF0D1117),
    )
}

private val UltravioletDarkColors = DarkNuvioColors.copy(
    canvasGradientTop = Color(0xFF130F24),
    canvasBackground = Color(0xFF0A0814),
    canvasGradientBottom = Color(0xFF06050C),
    ambientGlowPrimary = Color(0x428333EA),
    ambientGlowSecondary = Color(0x34A78BFA),
    ambientGlowTertiary = Color(0x2E5364EF),
    contentCardSurface = Color(0xFF141222),
    contentCellSurface = Color(0xFF1B182D),
    contentCellPressed = Color(0xFF25213D),
    trackpadSurfaceTop = Color(0xFF181529),
    trackpadSurfaceBottom = Color(0xFF110E1E),
    textPrimary = Color(0xFFF6F4FF),
    textSecondary = Color(0xFFBDB8D6),
    textMuted = Color(0xFF948EB2),
    ctxNav = Color(0xFFEDE9FE),
    ctxPlayer = Color(0xFFC4B5FD),
    ctxSearch = Color(0xFFFCD34D),
)

private val SeaGlassDarkColors = DarkNuvioColors.copy(
    canvasGradientTop = Color(0xFF0C1A1D),
    canvasBackground = Color(0xFF071012),
    canvasGradientBottom = Color(0xFF04090B),
    ambientGlowPrimary = Color(0x3E58B9C4),
    ambientGlowSecondary = Color(0x3087CDD5),
    ambientGlowTertiary = Color(0x286EC2CC),
    contentCardSurface = Color(0xFF10191C),
    contentCellSurface = Color(0xFF162226),
    contentCellPressed = Color(0xFF1E2E33),
    trackpadSurfaceTop = Color(0xFF132024),
    trackpadSurfaceBottom = Color(0xFF0D171A),
    textPrimary = Color(0xFFF1FAF8),
    textSecondary = Color(0xFFB0C6C4),
    textMuted = Color(0xFF869F9D),
    ctxNav = Color(0xFFCCFBF1),
    ctxPlayer = Color(0xFF67E8F9),
    ctxSearch = Color(0xFFFDE047),
)

private val GlacierSkyDarkColors = DarkNuvioColors.copy(
    canvasGradientTop = Color(0xFF0C1524),
    canvasBackground = Color(0xFF070C14),
    canvasGradientBottom = Color(0xFF04070D),
    ambientGlowPrimary = Color(0x3E5EC6FF),
    ambientGlowSecondary = Color(0x32527BEF),
    ambientGlowTertiary = Color(0x288FE3FF),
    contentCardSurface = Color(0xFF101722),
    contentCellSurface = Color(0xFF16202E),
    contentCellPressed = Color(0xFF1F2C3F),
    trackpadSurfaceTop = Color(0xFF141D2B),
    trackpadSurfaceBottom = Color(0xFF0E1520),
    textPrimary = Color(0xFFF2F8FF),
    textSecondary = Color(0xFFB2C3D8),
    textMuted = Color(0xFF899BB2),
    ctxNav = Color(0xFFE0F2FE),
    ctxPlayer = Color(0xFF7DD3FC),
    ctxSearch = Color(0xFFFCD34D),
)

private val PeachSunsetDarkColors = DarkNuvioColors.copy(
    canvasGradientTop = Color(0xFF1B0E13),
    canvasBackground = Color(0xFF11080B),
    canvasGradientBottom = Color(0xFF090406),
    ambientGlowPrimary = Color(0x3EFF9F7A),
    ambientGlowSecondary = Color(0x32F4588D),
    ambientGlowTertiary = Color(0x28F789AD),
    contentCardSurface = Color(0xFF1C1317),
    contentCellSurface = Color(0xFF25191E),
    contentCellPressed = Color(0xFF322229),
    trackpadSurfaceTop = Color(0xFF22161B),
    trackpadSurfaceBottom = Color(0xFF170F13),
    textPrimary = Color(0xFFFFF5F3),
    textSecondary = Color(0xFFD4B6BE),
    textMuted = Color(0xFFAA8B94),
    ctxNav = Color(0xFFFFE4E6),
    ctxPlayer = Color(0xFFFDA4AF),
    ctxSearch = Color(0xFFFDBA74),
)

private val ChampagneHazeDarkColors = DarkNuvioColors.copy(
    canvasGradientTop = Color(0xFF17141C),
    canvasBackground = Color(0xFF0E0C11),
    canvasGradientBottom = Color(0xFF08070A),
    ambientGlowPrimary = Color(0x38F8E9D4),
    ambientGlowSecondary = Color(0x32B5A4D8),
    ambientGlowTertiary = Color(0x26C6B0E3),
    contentCardSurface = Color(0xFF18161C),
    contentCellSurface = Color(0xFF211E27),
    contentCellPressed = Color(0xFF2C2834),
    trackpadSurfaceTop = Color(0xFF1E1B24),
    trackpadSurfaceBottom = Color(0xFF141218),
    textPrimary = Color(0xFFFAF7F2),
    textSecondary = Color(0xFFC8C0CE),
    textMuted = Color(0xFF9E95A6),
    ctxNav = Color(0xFFF8E9D4),
    ctxPlayer = Color(0xFFD8B4FE),
    ctxSearch = Color(0xFFFCD34D),
)

private val ObsidianLightColors = LightNuvioColors.copy(ctxNav = Color(0xFF0F172A))

private val UltravioletLightColors = LightNuvioColors.copy(
    canvasGradientTop = Color(0xFFF8F5FF),
    canvasBackground = Color(0xFFEFEAFD),
    canvasGradientBottom = Color(0xFFE2DCFA),
    ambientGlowPrimary = Color(0x3E8333EA),
    ambientGlowSecondary = Color(0x34A78BFA),
    ambientGlowTertiary = Color(0x2C5364EF),
    contentCardSurface = Color(0xFFFFFFFF),
    contentCellSurface = Color(0xFFF4F1FD),
    contentCellPressed = Color(0xFFE9E3FA),
    trackpadSurfaceTop = Color(0xFFFFFFFF),
    trackpadSurfaceBottom = Color(0xFFF2EEFC),
    textPrimary = Color(0xFF120E24),
    textSecondary = Color(0xFF3B3358),
    textMuted = Color(0xFF534A73),
    ctxNav = Color(0xFF281E5D),
    ctxPlayer = Color(0xFF6D28D9),
    ctxSearch = Color(0xFF92400E),
)

private val SeaGlassLightColors = LightNuvioColors.copy(
    canvasGradientTop = Color(0xFFF4FCF8),
    canvasBackground = Color(0xFFE9F6F3),
    canvasGradientBottom = Color(0xFFD8ECEE),
    ambientGlowPrimary = Color(0x4287CDD5),
    ambientGlowSecondary = Color(0x3658B9C4),
    ambientGlowTertiary = Color(0x30A3D8DF),
    contentCardSurface = Color(0xFFFFFFFF),
    contentCellSurface = Color(0xFFEFF8F6),
    contentCellPressed = Color(0xFFE2F1EE),
    trackpadSurfaceTop = Color(0xFFFFFFFF),
    trackpadSurfaceBottom = Color(0xFFECF7F5),
    textPrimary = Color(0xFF0B191B),
    textSecondary = Color(0xFF2B4649),
    textMuted = Color(0xFF436063),
    ctxNav = Color(0xFF134E4A),
    ctxPlayer = Color(0xFF0E7490),
    ctxSearch = Color(0xFF92400E),
)

private val GlacierSkyLightColors = LightNuvioColors.copy(
    canvasGradientTop = Color(0xFFF2FAFF),
    canvasBackground = Color(0xFFE7F3FC),
    canvasGradientBottom = Color(0xFFD8E5F8),
    ambientGlowPrimary = Color(0x405EC6FF),
    ambientGlowSecondary = Color(0x34527BEF),
    ambientGlowTertiary = Color(0x2CA0B5F6),
    contentCardSurface = Color(0xFFFFFFFF),
    contentCellSurface = Color(0xFFEFF6FC),
    contentCellPressed = Color(0xFFE2EEF9),
    trackpadSurfaceTop = Color(0xFFFFFFFF),
    trackpadSurfaceBottom = Color(0xFFECF4FB),
    textPrimary = Color(0xFF0B1524),
    textSecondary = Color(0xFF2C425C),
    textMuted = Color(0xFF455C78),
    ctxNav = Color(0xFF1E3A8A),
    ctxPlayer = Color(0xFF0369A1),
    ctxSearch = Color(0xFFB45309),
)

private val PeachSunsetLightColors = LightNuvioColors.copy(
    canvasGradientTop = Color(0xFFFFF8F5),
    canvasBackground = Color(0xFFFDEEE9),
    canvasGradientBottom = Color(0xFFFADCE6),
    ambientGlowPrimary = Color(0x42FF9F7A),
    ambientGlowSecondary = Color(0x34F789AD),
    ambientGlowTertiary = Color(0x28F4588D),
    contentCardSurface = Color(0xFFFFFFFF),
    contentCellSurface = Color(0xFFFDF2F0),
    contentCellPressed = Color(0xFFF9E5E2),
    trackpadSurfaceTop = Color(0xFFFFFFFF),
    trackpadSurfaceBottom = Color(0xFFFCEFEB),
    textPrimary = Color(0xFF220E14),
    textSecondary = Color(0xFF57323D),
    textMuted = Color(0xFF6E4652),
    ctxNav = Color(0xFF881337),
    ctxPlayer = Color(0xFFBE185D),
    ctxSearch = Color(0xFF9A3412),
)

private val ChampagneHazeLightColors = LightNuvioColors.copy(
    canvasGradientTop = Color(0xFFFDFAF6),
    canvasBackground = Color(0xFFF6F2F4),
    canvasGradientBottom = Color(0xFFEAE4F2),
    ambientGlowPrimary = Color(0x4AF8E9D4),
    ambientGlowSecondary = Color(0x3AB5A4D8),
    ambientGlowTertiary = Color(0x2EC6B0E3),
    contentCardSurface = Color(0xFFFFFFFF),
    contentCellSurface = Color(0xFFF7F4FA),
    contentCellPressed = Color(0xFFEDE8F3),
    trackpadSurfaceTop = Color(0xFFFFFFFF),
    trackpadSurfaceBottom = Color(0xFFF5F1F8),
    textPrimary = Color(0xFF1A1621),
    textSecondary = Color(0xFF463E52),
    textMuted = Color(0xFF5C536B),
    ctxNav = Color(0xFF3B3054),
    ctxPlayer = Color(0xFF6B21A8),
    ctxSearch = Color(0xFF92400E),
)

private val DarkSchemesByTheme: Map<AppColorTheme, NuvioColorScheme> = mapOf(
    AppColorTheme.OBSIDIAN to DarkNuvioColors,
    AppColorTheme.ULTRAVIOLET to UltravioletDarkColors.withChromaticCta(AppColorTheme.ULTRAVIOLET),
    AppColorTheme.SEA_GLASS to SeaGlassDarkColors.withChromaticCta(AppColorTheme.SEA_GLASS),
    AppColorTheme.GLACIER_SKY to GlacierSkyDarkColors.withChromaticCta(AppColorTheme.GLACIER_SKY),
    AppColorTheme.PEACH_SUNSET to PeachSunsetDarkColors.withChromaticCta(AppColorTheme.PEACH_SUNSET),
    AppColorTheme.CHAMPAGNE_HAZE to ChampagneHazeDarkColors.withChromaticCta(AppColorTheme.CHAMPAGNE_HAZE),
)

private val LightSchemesByTheme: Map<AppColorTheme, NuvioColorScheme> = mapOf(
    AppColorTheme.OBSIDIAN to ObsidianLightColors,
    AppColorTheme.ULTRAVIOLET to UltravioletLightColors.withChromaticCta(AppColorTheme.ULTRAVIOLET),
    AppColorTheme.SEA_GLASS to SeaGlassLightColors.withChromaticCta(AppColorTheme.SEA_GLASS),
    AppColorTheme.GLACIER_SKY to GlacierSkyLightColors.withChromaticCta(AppColorTheme.GLACIER_SKY),
    AppColorTheme.PEACH_SUNSET to PeachSunsetLightColors.withChromaticCta(AppColorTheme.PEACH_SUNSET),
    AppColorTheme.CHAMPAGNE_HAZE to ChampagneHazeLightColors.withChromaticCta(AppColorTheme.CHAMPAGNE_HAZE),
)

/** Resolves the exact WCAG-audited Dark or Light semantic palette for [colorTheme]. */
fun resolveNuvioColorScheme(colorTheme: AppColorTheme, isDark: Boolean): NuvioColorScheme = if (isDark) {
    DarkSchemesByTheme[colorTheme] ?: DarkNuvioColors
} else {
    LightSchemesByTheme[colorTheme] ?: ObsidianLightColors
}

/**
 * Smoothly crossfades chromatic backdrop and semantic accents (~360ms, critically damped)
 * when switching [AppColorTheme] or [AppThemeMode] without recreating the Activity.
 */
@Composable
fun animateNuvioColorSchemeAsState(target: NuvioColorScheme, reducedMotion: Boolean): NuvioColorScheme {
    if (reducedMotion) return target
    val spec = NuvioMotion.themeCrossfade<Color>(reducedMotion = false)
    val canvasBg by animateColorAsState(target.canvasBackground, spec, label = "t_bg")
    val canvasTop by animateColorAsState(target.canvasGradientTop, spec, label = "t_top")
    val canvasBottom by animateColorAsState(target.canvasGradientBottom, spec, label = "t_bot")
    val glowPrimary by animateColorAsState(target.ambientGlowPrimary, spec, label = "t_g1")
    val glowSecondary by animateColorAsState(target.ambientGlowSecondary, spec, label = "t_g2")
    val glowTertiary by animateColorAsState(target.ambientGlowTertiary, spec, label = "t_g3")
    val cardSurface by animateColorAsState(target.contentCardSurface, spec, label = "t_card")
    val cellSurface by animateColorAsState(target.contentCellSurface, spec, label = "t_cell")
    val ctxNav by animateColorAsState(target.ctxNav, spec, label = "t_nav")
    val ctxPlayer by animateColorAsState(target.ctxPlayer, spec, label = "t_ply")
    val ctxSearch by animateColorAsState(target.ctxSearch, spec, label = "t_src")
    val ctaTop by animateColorAsState(target.ctaBgTop, spec, label = "t_cta_top")
    val ctaBottom by animateColorAsState(target.ctaBgBottom, spec, label = "t_cta_bot")
    val ctaBorder by animateColorAsState(target.ctaBorder, spec, label = "t_cta_bdr")

    return target.copy(
        canvasBackground = canvasBg,
        canvasGradientTop = canvasTop,
        canvasGradientBottom = canvasBottom,
        ambientGlowPrimary = glowPrimary,
        ambientGlowSecondary = glowSecondary,
        ambientGlowTertiary = glowTertiary,
        contentCardSurface = cardSurface,
        contentCellSurface = cellSurface,
        ctxNav = ctxNav,
        ctxPlayer = ctxPlayer,
        ctxSearch = ctxSearch,
        ctaBgTop = ctaTop,
        ctaBgBottom = ctaBottom,
        ctaBorder = ctaBorder,
    )
}

@Composable
internal fun rememberIsLifecycleResumed(): Boolean {
    val lifecycleOwner = LocalLifecycleOwner.current
    var resumed by remember(lifecycleOwner) {
        mutableStateOf(lifecycleOwner.lifecycle.currentState.isAtLeast(Lifecycle.State.RESUMED))
    }
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) resumed = true
            if (event == Lifecycle.Event.ON_PAUSE) resumed = false
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }
    return resumed
}

@Composable
internal fun rememberSilkAmbientPhase(active: Boolean): Float {
    if (!active) return 0f
    val infinite = rememberInfiniteTransition(label = "silk_ambient_drift")
    val phase by infinite.animateFloat(
        initialValue = 0f,
        targetValue = (2.0 * PI).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = NuvioMotion.SILK_DRIFT_CYCLE_MS, easing = LinearEasing),
            repeatMode = RepeatMode.Restart,
        ),
        label = "silk_drift_phase",
    )
    return phase
}
