package com.nuvio.remote.ui.screens

import android.graphics.Bitmap
import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import com.nuvio.remote.connection.NuvioNowPlaying
import com.nuvio.remote.connection.NuvioRoute
import kotlin.math.abs
import android.graphics.Color as AndroidColor

private const val LIGHT_MAX_LUMINANCE = 0.42f
private const val DARK_MIN_LUMINANCE = 0.58f
private const val HERO_DARK_SURFACE_MAX_LUMINANCE = 0.035f
private const val HERO_LIGHT_SURFACE_MIN_LUMINANCE = 0.78f
private const val HERO_TOP_LIGHT_THRESHOLD = 0.56f
private const val SAMPLE_GRID_STEP = 6
private const val MIN_SATURATION = 0.16f
private const val MIN_VALUE = 0.14f
private const val MAX_VALUE = 0.96f

@Immutable
data class RemoteVolumeHudEvent(
    val volume: Int?,
    val volumeMax: Int,
    val muted: Boolean,
    val bridgeBacked: Boolean,
    val tick: Long = System.currentTimeMillis(),
)

internal fun nowPlayingMediaKey(nowPlaying: NuvioNowPlaying?): String? {
    val item = nowPlaying ?: return null
    val title = item.title.trim()
    if (title.isEmpty()) return null
    return "${item.kind}|$title|${item.subtitle.orEmpty().trim()}"
}

/**
 * Decides whether the Now Playing panel should be shown.
 * Always starts closed on app open (even when serverState is PLAYER or media is paused/null)
 * and only auto-opens on a real transition into active playback (not playing -> playing),
 * or on a new title starting playback while not minimized, or via explicit user expansion.
 */
internal fun shouldAutoShowNowPlaying(
    nowPlaying: NuvioNowPlaying?,
    wasPlaying: Boolean,
    isCurrentlyShown: Boolean,
    minimizedMediaKey: String?,
    previousMediaKey: String? = null,
    manuallyExpanded: Boolean = false,
): Boolean {
    val activeKey = nowPlayingMediaKey(nowPlaying) ?: return false
    if (manuallyExpanded || isCurrentlyShown) return true
    if (minimizedMediaKey == activeKey) return false
    val isPlaying = nowPlaying?.isPlaying == true
    val switchedPlayingTitle = previousMediaKey != null && previousMediaKey != activeKey
    return isPlaying && (!wasPlaying || switchedPlayingTitle)
}

internal fun formatMediaBadgesLine(nowPlaying: NuvioNowPlaying?): String {
    val item = nowPlaying ?: return ""
    val ratingText = item.rating?.trim()?.takeIf { it.isNotEmpty() }?.let { raw ->
        if (raw.startsWith("★")) raw else "★ $raw"
    }
    return listOfNotNull(
        item.genre?.trim()?.takeIf { it.isNotEmpty() },
        ratingText,
        item.badge?.trim()?.takeIf { it.isNotEmpty() },
    ).joinToString(" • ")
}

internal fun isLiveTvSession(nowPlaying: NuvioNowPlaying?, liveTvOpen: Boolean): Boolean {
    if (liveTvOpen) return true
    val kind = nowPlaying?.kind?.lowercase().orEmpty()
    return kind == "livetv" || kind == "live_tv" || kind == "live" || kind == "channel"
}

private fun scoreVibrantPixel(px: Int, hsv: FloatArray): Float {
    if (AndroidColor.alpha(px) < 180) return -1f
    AndroidColor.colorToHSV(px, hsv)
    val value = hsv[2]
    if (value !in MIN_VALUE..MAX_VALUE) return -1f
    val sat = hsv[1]
    return if (sat >= MIN_SATURATION) sat * (0.4f + value * 0.6f) else 0f
}

internal fun shouldShowBottomDock(
    isScreenImmersive: Boolean,
    currentRoute: NuvioRoute,
    isRemoteSearchOverlayOpen: Boolean,
): Boolean = !isScreenImmersive && !(currentRoute is NuvioRoute.Remote && isRemoteSearchOverlayOpen)

internal fun appendRecentSearch(current: List<String>, query: String): List<String> =
    (listOf(query) + current.filterNot { it.equals(query, ignoreCase = true) }).take(6)

internal fun handleRemoteStatusTap(
    lastError: String?,
    hasProfiles: Boolean,
    onClearError: () -> Unit,
    onOpenMultiPc: () -> Unit,
    onOpenSettings: () -> Unit,
) {
    when {
        !lastError.isNullOrBlank() -> onClearError()
        hasProfiles -> onOpenMultiPc()
        else -> onOpenSettings()
    }
}

/**
 * Extracts a warm/vibrant dominant color from a poster bitmap for the Living Media Ambient Glow.
 * Returns null if the bitmap is missing or purely neutral/black.
 */
internal fun extractPosterAmbientColor(bitmap: Bitmap?): Color? {
    if (bitmap == null || bitmap.width <= 0 || bitmap.height <= 0) return null
    val w = bitmap.width
    val h = bitmap.height
    val stepX = (w / SAMPLE_GRID_STEP).coerceAtLeast(1)
    val stepY = (h / SAMPLE_GRID_STEP).coerceAtLeast(1)
    val hsv = FloatArray(3)
    var bestScore = 0f
    var bestColor: Int? = null
    var sumR = 0L
    var sumG = 0L
    var sumB = 0L
    var count = 0L

    val totalSamples = SAMPLE_GRID_STEP * SAMPLE_GRID_STEP
    for (idx in 0 until totalSamples) {
        val x = ((idx % SAMPLE_GRID_STEP) * stepX + stepX / 2).coerceAtMost(w - 1)
        val y = ((idx / SAMPLE_GRID_STEP) * stepY + stepY / 2).coerceAtMost(h - 1)
        val px = bitmap.getPixel(x, y)
        val score = scoreVibrantPixel(px, hsv)
        if (score < 0f) continue
        sumR += AndroidColor.red(px)
        sumG += AndroidColor.green(px)
        sumB += AndroidColor.blue(px)
        count++
        if (score > bestScore) {
            bestScore = score
            bestColor = px
        }
    }

    val chosen = bestColor ?: if (count > 0L) {
        AndroidColor.rgb((sumR / count).toInt(), (sumG / count).toInt(), (sumB / count).toInt())
    } else {
        return null
    }
    return Color(chosen)
}

/**
 * Clamps the poster-derived progress bar accent so it stays WCAG AA legible in both Light and Dark themes
 * (L <= 0.42 in Light theme, L >= 0.58 in Dark theme) using pure Kotlin color math.
 */
internal fun clampAmbientProgressColor(source: Color?, darkTheme: Boolean, fallback: Color): Color {
    val base = source ?: return fallback
    var r = base.red
    var g = base.green
    var b = base.blue
    var candidate = Color(red = r, green = g, blue = b, alpha = 1f)
    var guard = 0
    if (darkTheme) {
        while (candidate.luminance() < DARK_MIN_LUMINANCE && guard < 12) {
            r = (r + (1f - r) * 0.25f).coerceIn(0f, 1f)
            g = (g + (1f - g) * 0.25f).coerceIn(0f, 1f)
            b = (b + (1f - b) * 0.25f).coerceIn(0f, 1f)
            candidate = Color(red = r, green = g, blue = b, alpha = 1f)
            guard++
        }
    } else {
        while (candidate.luminance() > LIGHT_MAX_LUMINANCE && guard < 12) {
            r = (r * 0.78f).coerceIn(0f, 1f)
            g = (g * 0.78f).coerceIn(0f, 1f)
            b = (b * 0.78f).coerceIn(0f, 1f)
            candidate = Color(red = r, green = g, blue = b, alpha = 1f)
            guard++
        }
    }
    return candidate
}

/**
 * Samples the top 22% of a hero bitmap to decide whether status bar icons should switch to dark ink
 * when Light Mode is active over a bright artwork sky.
 */
internal fun isTopHeroRegionLight(bitmap: Bitmap?): Boolean {
    if (bitmap == null || bitmap.isRecycled) return false
    if (bitmap.width <= 0 || bitmap.height <= 0) return false
    val w = bitmap.width
    val maxY = (bitmap.height * 0.22f).toInt().coerceIn(1, bitmap.height)
    val stepX = (w / 10).coerceAtLeast(1)
    val stepY = (maxY / 4).coerceAtLeast(1)
    var sum = 0f
    var count = 0
    var y = 0
    while (y < maxY) {
        var x = 0
        while (x < w) {
            val px = bitmap.getPixel(x, y)
            val luma = (
                0.2126f * AndroidColor.red(px) +
                    0.7152f * AndroidColor.green(px) +
                    0.0722f * AndroidColor.blue(px)
                ) / 255f
            sum += luma
            count++
            x += stepX
        }
        y += stepY
    }
    return count > 0 && (sum / count) >= HERO_TOP_LIGHT_THRESHOLD
}

/**
 * Derives a dominant-palette surface color for the full-bleed Now Playing dissolve so the hero
 * artwork fades seamlessly without a cutoff line while preserving WCAG AA/AAA text contrast.
 */
internal fun resolveNowPlayingSurfaceColor(source: Color?, darkTheme: Boolean, fallbackSurface: Color): Color {
    val base = source ?: return fallbackSurface
    val hsv = rgbToHsvPure(base.red, base.green, base.blue)
    return if (darkTheme) {
        val target = hsvToColorPure(
            hue = hsv[0],
            sat = (hsv[1] * 0.65f).coerceIn(0f, 0.48f),
            value = 0.14f,
        )
        var blended = blendColors(fallbackSurface, target, 0.78f)
        var guard = 0
        while (blended.luminance() > HERO_DARK_SURFACE_MAX_LUMINANCE && guard < 12) {
            blended = Color(
                red = (blended.red * 0.85f).coerceIn(0f, 1f),
                green = (blended.green * 0.85f).coerceIn(0f, 1f),
                blue = (blended.blue * 0.85f).coerceIn(0f, 1f),
                alpha = 1f,
            )
            guard++
        }
        blended
    } else {
        val target = hsvToColorPure(
            hue = hsv[0],
            sat = (hsv[1] * 0.35f).coerceIn(0f, 0.16f),
            value = 0.96f,
        )
        var blended = blendColors(fallbackSurface, target, 0.72f)
        var guard = 0
        while (blended.luminance() < HERO_LIGHT_SURFACE_MIN_LUMINANCE && guard < 12) {
            blended = Color(
                red = (blended.red + (1f - blended.red) * 0.25f).coerceIn(0f, 1f),
                green = (blended.green + (1f - blended.green) * 0.25f).coerceIn(0f, 1f),
                blue = (blended.blue + (1f - blended.blue) * 0.25f).coerceIn(0f, 1f),
                alpha = 1f,
            )
            guard++
        }
        blended
    }
}

private fun blendColors(start: Color, end: Color, fraction: Float): Color {
    val t = fraction.coerceIn(0f, 1f)
    return Color(
        red = (start.red + (end.red - start.red) * t).coerceIn(0f, 1f),
        green = (start.green + (end.green - start.green) * t).coerceIn(0f, 1f),
        blue = (start.blue + (end.blue - start.blue) * t).coerceIn(0f, 1f),
        alpha = 1f,
    )
}

private fun rgbToHsvPure(red: Float, green: Float, blue: Float): FloatArray {
    val max = maxOf(red, green, blue)
    val min = minOf(red, green, blue)
    val delta = max - min
    val hue = when {
        delta == 0f -> 0f
        max == red -> 60f * (((green - blue) / delta) % 6f)
        max == green -> 60f * (((blue - red) / delta) + 2f)
        else -> 60f * (((red - green) / delta) + 4f)
    }.let { if (it < 0f) it + 360f else it }
    val sat = if (max <= 0f) 0f else delta / max
    return floatArrayOf(hue, sat, max)
}

private fun hsvToColorPure(hue: Float, sat: Float, value: Float): Color {
    val h = ((hue % 360f) + 360f) % 360f
    val c = value * sat
    val x = c * (1f - abs(((h / 60f) % 2f) - 1f))
    val m = value - c
    val sector = (h / 60f).toInt()
    val (r1, g1, b1) = when (sector) {
        0 -> Triple(c, x, 0f)
        1 -> Triple(x, c, 0f)
        2 -> Triple(0f, c, x)
        3 -> Triple(0f, x, c)
        4 -> Triple(x, 0f, c)
        else -> Triple(c, 0f, x)
    }
    return Color(
        red = (r1 + m).coerceIn(0f, 1f),
        green = (g1 + m).coerceIn(0f, 1f),
        blue = (b1 + m).coerceIn(0f, 1f),
        alpha = 1f,
    )
}
