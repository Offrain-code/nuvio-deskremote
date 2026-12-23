package com.nuvio.remote.ui.components

import kotlin.math.abs

/**
 * Pure directional step classifier for the Remote Swipe Pad gesture surface.
 */
internal fun resolveSwipeStepDirection(accX: Float, accY: Float, stepPx: Float): String? {
    if (abs(accX) < stepPx && abs(accY) < stepPx) return null
    return if (abs(accX) >= abs(accY)) {
        if (accX > 0f) "right" else "left"
    } else {
        if (accY > 0f) "down" else "up"
    }
}
