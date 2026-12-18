package com.example.presentation.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.slideInVertically
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.ui.theme.LocalStudioBrand
import kotlinx.coroutines.delay

/**
 * Tactile spring scale press animation for studio cards, tiles, and interactive pills.
 * Uses GPU-accelerated graphicsLayer so scrolling remains locked at 60fps.
 */
fun Modifier.studioPressScale(
    pressedScale: Float = 0.965f,
    enabled: Boolean = true
): Modifier = composed {
    if (!enabled) return@composed this
    var isPressed by remember { mutableStateOf(false) }
    val scale by animateFloatAsState(
        targetValue = if (isPressed) pressedScale else 1f,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioMediumBouncy,
            stiffness = Spring.StiffnessMedium
        ),
        label = "studio_press_scale"
    )

    this
        .graphicsLayer {
            scaleX = scale
            scaleY = scale
        }
        .pointerInput(Unit) {
            awaitPointerEventScope {
                while (true) {
                    awaitFirstDown(requireUnconsumed = false)
                    isPressed = true
                    waitForUpOrCancellation()
                    isPressed = false
                }
            }
        }
}

/**
 * Subtle metallic brand border sheen animation that gently sweeps across
 * flagship hero cards, active media docks, and featured spotlight banners.
 */
fun Modifier.studioLuminousBorder(
    cornerRadius: Dp = 20.dp,
    borderWidth: Dp = 1.25.dp,
    accentColor: Color? = null,
    durationMillis: Int = 5200
): Modifier = composed {
    val brand = LocalStudioBrand.current
    val baseColor = accentColor ?: brand.brandPrimary
    val baseAlpha = if (brand.isDark) 0.22f else 0.34f
    val highlightAlpha = if (brand.isDark) 0.78f else 0.92f
    val highlightColor = if (accentColor != null) {
        accentColor.copy(alpha = highlightAlpha)
    } else {
        brand.brandHighlight.copy(alpha = highlightAlpha)
    }
    val resolvedWidth = if (brand.isDark) borderWidth else borderWidth + 0.15.dp

    val infiniteTransition = rememberInfiniteTransition(label = "studio_luminous_border")
    val progress by infiniteTransition.animateFloat(
        initialValue = -0.5f,
        targetValue = 1.5f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = durationMillis, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "border_sheen_phase"
    )

    this.drawWithContent {
        drawContent()
        val strokePx = resolvedWidth.toPx()
        val radiusPx = cornerRadius.toPx()
        val startX = size.width * progress
        val brush = Brush.linearGradient(
            colors = listOf(
                baseColor.copy(alpha = baseAlpha),
                highlightColor,
                brand.brandSecondary.copy(alpha = if (brand.isDark) 0.30f else 0.34f),
                baseColor.copy(alpha = baseAlpha)
            ),
            start = Offset(startX - size.width * 0.5f, 0f),
            end = Offset(startX + size.width * 0.5f, size.height)
        )
        drawRoundRect(
            brush = brush,
            cornerRadius = CornerRadius(radiusPx, radiusPx),
            style = Stroke(width = strokePx)
        )
    }
}

/**
 * Tactile studio glass bevel border: catches a crisp luminous highlight along the top-left
 * rim and tapers gracefully into an architectural hairline along the bottom-right edge.
 * Gives every card physical layered depth in both Dark (Obsidian) and Light (Atelier) themes.
 */
fun Modifier.studioGlassBevel(
    cornerRadius: Dp = 20.dp,
    accentColor: Color? = null,
    borderWidth: Dp = 1.dp
): Modifier = composed {
    val brand = LocalStudioBrand.current
    val topRim = when {
        accentColor != null -> accentColor.copy(alpha = if (brand.isDark) 0.52f else 0.56f)
        brand.isDark -> Color.White.copy(alpha = 0.15f)
        else -> Color.White.copy(alpha = 0.95f)
    }
    val midTone = when {
        accentColor != null -> accentColor.copy(alpha = if (brand.isDark) 0.18f else 0.24f)
        else -> brand.cardBorderColor
    }
    val bottomEdge = if (brand.isDark) {
        Color.Black.copy(alpha = 0.42f)
    } else {
        brand.cardBorderColor.copy(alpha = 0.92f)
    }

    this.drawWithContent {
        drawContent()
        val strokePx = borderWidth.toPx()
        val radiusPx = cornerRadius.toPx()
        drawRoundRect(
            brush = Brush.linearGradient(
                colors = listOf(topRim, midTone, bottomEdge),
                start = Offset(0f, 0f),
                end = Offset(size.width * 0.85f, size.height)
            ),
            cornerRadius = CornerRadius(radiusPx, radiusPx),
            style = Stroke(width = strokePx)
        )
    }
}

/**
 * Whisper-subtle ambient corner illumination painted inside a studio card's background,
 * giving tinted hubs, vaults, and featured tiles atmospheric depth without visual clutter.
 */
fun Modifier.studioCardCornerGlow(
    accentColor: Color,
    isDark: Boolean
): Modifier = this.drawWithContent {
    val glowRadius = size.maxDimension * 0.92f
    if (glowRadius > 0f) {
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(
                    accentColor.copy(alpha = if (isDark) 0.16f else 0.12f),
                    accentColor.copy(alpha = if (isDark) 0.05f else 0.03f),
                    Color.Transparent
                ),
                center = Offset(size.width * 0.14f, 0f),
                radius = glowRadius
            ),
            radius = glowRadius,
            center = Offset(size.width * 0.14f, 0f)
        )
    }
    drawContent()
}

/**
 * Living dual-orb ambient studio aurora backdrop placed softly behind the top
 * of Home, Search, Media Hub, and Library screens. Calibrated for both Dark
 * (Obsidian Gold glow) and Light (Sunlit Champagne Gold studio mist) themes.
 */
@Composable
fun StudioAmbientAuroraBackdrop(
    primaryAccent: Color? = null,
    secondaryAccent: Color? = null,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    val orbPrimary = primaryAccent ?: brand.ambientGlowPrimary
    val orbSecondary = secondaryAccent ?: brand.ambientGlowSecondary
    val topMist = if (primaryAccent != null) {
        primaryAccent.copy(alpha = (primaryAccent.alpha * 0.65f).coerceIn(0.08f, 0.26f))
    } else {
        brand.topWashColor
    }

    val infiniteTransition = rememberInfiniteTransition(label = "studio_aurora")
    val drift by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 8400, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "aurora_drift"
    )

    Box(modifier = modifier) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height
            if (w <= 0f || h <= 0f) return@Canvas

            // Top-edge seamless brand atmospheric wash (blends status bar & header)
            drawRect(
                brush = Brush.verticalGradient(
                    colors = listOf(
                        topMist,
                        topMist.copy(alpha = topMist.alpha * 0.45f),
                        Color.Transparent
                    ),
                    startY = 0f,
                    endY = h * 0.88f
                )
            )

            val primaryCenter = Offset(
                x = w * (0.16f + 0.18f * drift),
                y = h * (0.20f + 0.10f * (1f - drift))
            )
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(orbPrimary, Color.Transparent),
                    center = primaryCenter,
                    radius = w * 0.78f
                ),
                radius = w * 0.78f,
                center = primaryCenter
            )

            val secondaryCenter = Offset(
                x = w * (0.86f - 0.16f * drift),
                y = h * (0.32f + 0.14f * drift)
            )
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(orbSecondary, Color.Transparent),
                    center = secondaryCenter,
                    radius = w * 0.68f
                ),
                radius = w * 0.68f,
                center = secondaryCenter
            )
        }
    }
}

/**
 * Smooth staggered entrance reveal for studio cards & dashboard sections.
 */
@Composable
fun StudioStaggeredReveal(
    delayMillis: Int = 0,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit
) {
    var visible by remember { mutableStateOf(delayMillis == 0) }
    LaunchedEffect(Unit) {
        if (delayMillis > 0) delay(delayMillis.toLong())
        visible = true
    }

    AnimatedVisibility(
        visible = visible,
        enter = fadeIn(animationSpec = tween(280, easing = FastOutSlowInEasing)) +
            slideInVertically(
                initialOffsetY = { it / 8 },
                animationSpec = spring(
                    dampingRatio = Spring.DampingRatioLowBouncy,
                    stiffness = Spring.StiffnessMediumLow
                )
            ),
        modifier = modifier
    ) {
        content()
    }
}

/**
 * Helper returning an animated spring scale + color pair for bookmark toggles & favorite hearts.
 */
@Composable
fun rememberStudioToggleFeedback(
    isActive: Boolean,
    activeColor: Color,
    inactiveColor: Color
): Pair<Float, Color> {
    val scale by animateFloatAsState(
        targetValue = if (isActive) 1.18f else 1f,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioMediumBouncy,
            stiffness = Spring.StiffnessMedium
        ),
        label = "toggle_scale"
    )
    val tint by animateColorAsState(
        targetValue = if (isActive) activeColor else inactiveColor,
        animationSpec = tween(220),
        label = "toggle_color"
    )
    return scale to tint
}
