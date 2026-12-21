package com.nuvio.remote.ui.screens

import android.graphics.Bitmap
import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import com.nuvio.remote.connection.NuvioNowPlaying
import com.nuvio.remote.connection.NuvioRoute
import com.nuvio.remote.connection.NuvioScreenState
import android.graphics.Color as AndroidColor

private const val LIGHT_MAX_LUMINANCE = 0.42f
private const val DARK_MIN_LUMINANCE = 0.58f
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

internal fun shouldAutoShowNowPlaying(
    nowPlaying: NuvioNowPlaying?,
    serverState: NuvioScreenState,
    minimizedMediaKey: String?,
): Boolean {
    val activeKey = nowPlayingMediaKey(nowPlaying)
    if (activeKey != null) {
        if (minimizedMediaKey == activeKey) return false
        return nowPlaying?.isPlaying == true || serverState == NuvioScreenState.PLAYER
    }
    return serverState == NuvioScreenState.PLAYER && minimizedMediaKey != FALLBACK_MEDIA_KEY
}

internal const val FALLBACK_MEDIA_KEY = "__fallback_player__"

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
