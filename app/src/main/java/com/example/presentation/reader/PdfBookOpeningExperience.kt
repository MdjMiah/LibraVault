package com.example.presentation.reader

import androidx.compose.animation.core.EaseInOutCubic
import androidx.compose.animation.core.EaseInOutSine
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.util.Locale
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.roundToInt
import kotlin.math.sin

/**
 * Premium editorial book-opening experience displayed while downloading or preparing a PDF book.
 * Features a custom-rendered hardcover volume with smoothly turning parchment pages,
 * a gilded Sovereign Gold spine & bookmark ribbon, an orbital progress halo, and live % telemetry.
 */
@Composable
internal fun PremiumBookOpeningView(
    bookTitle: String,
    isDownloading: Boolean,
    downloadedBytes: Long,
    totalBytes: Long,
    isDarkTheme: Boolean,
    screenBgColor: Color,
    cardBgColor: Color,
    cardBorderColor: Color,
    accentColor: Color,
    textColor: Color,
    onCancel: () -> Unit,
    modifier: Modifier = Modifier
) {
    val hasTotal = isDownloading && totalBytes > 0L
    val rawProgress = if (hasTotal) {
        (downloadedBytes.toFloat() / totalBytes.toFloat()).coerceIn(0f, 1f)
    } else if (!isDownloading) {
        1f
    } else {
        0f
    }

    val animatedProgress by animateFloatAsState(
        targetValue = rawProgress,
        animationSpec = tween(durationMillis = 220, easing = FastOutSlowInEasing),
        label = "book_download_progress"
    )
    val percent = (animatedProgress * 100f).roundToInt().coerceIn(0, 100)

    val infiniteTransition = rememberInfiniteTransition(label = "book_opening_motion")

    // Continuous 0..1 page-turn cycle
    val pageTurnPhase by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 2400, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "page_turn_phase"
    )

    // Gentle vertical levitation so the book feels alive and tactile
    val floatWave by infiniteTransition.animateFloat(
        initialValue = -1f,
        targetValue = 1f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 2200, easing = EaseInOutSine),
            repeatMode = RepeatMode.Reverse
        ),
        label = "book_float_wave"
    )

    // Indeterminate orbital sweep angle when total size is unknown or opening locally
    val orbitalSweepAngle by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = 360f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 2600, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "orbital_sweep"
    )

    // Subtle shimmer pulse for ambient halo
    val haloPulse by infiniteTransition.animateFloat(
        initialValue = 0.88f,
        targetValue = 1.08f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1900, easing = EaseInOutCubic),
            repeatMode = RepeatMode.Reverse
        ),
        label = "halo_pulse"
    )

    val statusHeadline = when {
        !isDownloading -> "Opening book…"
        hasTotal && percent >= 99 -> "Opening pages…"
        isDownloading -> "Preparing your book…"
        else -> "Opening book…"
    }

    val statusSubtitle = when {
        !isDownloading -> "Rendering high-resolution pages"
        hasTotal -> "${formatPremiumBookBytes(downloadedBytes)} of ${formatPremiumBookBytes(totalBytes)} • Saved offline"
        downloadedBytes > 0L -> "${formatPremiumBookBytes(downloadedBytes)} downloaded • Saved offline"
        else -> "Connecting to digital archive…"
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(
                Brush.radialGradient(
                    colors = listOf(
                        accentColor.copy(alpha = if (isDarkTheme) 0.14f else 0.11f),
                        screenBgColor.copy(alpha = 0.96f),
                        screenBgColor
                    ),
                    radius = 950f
                )
            )
            .padding(horizontal = 24.dp, vertical = 20.dp)
            .testTag("pdf_download_progress_card"),
        contentAlignment = Alignment.Center
    ) {
        Column(
            modifier = Modifier
                .widthIn(max = 380.dp)
                .fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            // Animated Opening Hardcover Book inside an Orbital Sovereign Gold Progress Halo
            Box(
                modifier = Modifier.size(230.dp),
                contentAlignment = Alignment.Center
            ) {
                Canvas(modifier = Modifier.fillMaxSize()) {
                    val center = Offset(size.width / 2f, size.height / 2f)
                    val ringRadius = size.minDimension * 0.44f

                    // 1. Soft breathing golden ambient aura behind the opening book
                    drawCircle(
                        brush = Brush.radialGradient(
                            colors = listOf(
                                accentColor.copy(alpha = if (isDarkTheme) 0.24f else 0.16f),
                                accentColor.copy(alpha = if (isDarkTheme) 0.06f else 0.04f),
                                Color.Transparent
                            ),
                            center = center,
                            radius = ringRadius * 1.22f * haloPulse
                        ),
                        radius = ringRadius * 1.22f * haloPulse,
                        center = center
                    )

                    // 2. Crisp architectural track ring
                    val ringStrokeWidth = 4.5.dp.toPx()
                    val ringTopLeft = Offset(center.x - ringRadius, center.y - ringRadius)
                    val ringSize = Size(ringRadius * 2f, ringRadius * 2f)

                    drawArc(
                        color = cardBorderColor.copy(alpha = if (isDarkTheme) 0.55f else 0.7f),
                        startAngle = 0f,
                        sweepAngle = 360f,
                        useCenter = false,
                        topLeft = ringTopLeft,
                        size = ringSize,
                        style = Stroke(width = ringStrokeWidth, cap = StrokeCap.Round)
                    )

                    // 3. Live luminous progress arc (determinate when total known, orbiting otherwise)
                    if (hasTotal) {
                        val sweep = (animatedProgress * 360f).coerceAtLeast(8f)
                        drawArc(
                            brush = Brush.sweepGradient(
                                colors = listOf(
                                    accentColor.copy(alpha = 0.72f),
                                    accentColor,
                                    Color(0xFFFFD875),
                                    accentColor
                                ),
                                center = center
                            ),
                            startAngle = -90f,
                            sweepAngle = sweep,
                            useCenter = false,
                            topLeft = ringTopLeft,
                            size = ringSize,
                            style = Stroke(width = ringStrokeWidth, cap = StrokeCap.Round)
                        )
                        // Glowing leading jewel dot at the tip of the progress arc
                        val tipRad = ((-90f + sweep) * PI / 180.0)
                        val tipX = center.x + ringRadius * cos(tipRad).toFloat()
                        val tipY = center.y + ringRadius * sin(tipRad).toFloat()
                        drawCircle(
                            color = accentColor.copy(alpha = 0.35f),
                            radius = 7.dp.toPx(),
                            center = Offset(tipX, tipY)
                        )
                        drawCircle(
                            color = if (isDarkTheme) Color(0xFFFFE49E) else accentColor,
                            radius = 3.5.dp.toPx(),
                            center = Offset(tipX, tipY)
                        )
                    } else {
                        drawArc(
                            brush = Brush.sweepGradient(
                                colors = listOf(
                                    Color.Transparent,
                                    accentColor.copy(alpha = 0.35f),
                                    accentColor,
                                    Color(0xFFFFD875)
                                ),
                                center = center
                            ),
                            startAngle = orbitalSweepAngle - 90f,
                            sweepAngle = 115f,
                            useCenter = false,
                            topLeft = ringTopLeft,
                            size = ringSize,
                            style = Stroke(width = ringStrokeWidth, cap = StrokeCap.Round)
                        )
                    }

                    // 4. Tactile Animated Opening Hardcover Book
                    drawAnimatedOpeningBook(
                        center = Offset(center.x, center.y + floatWave * 4.dp.toPx()),
                        bookWidth = size.minDimension * 0.56f,
                        bookHeight = size.minDimension * 0.38f,
                        pageTurnPhase = pageTurnPhase,
                        openProgress = if (hasTotal) 0.65f + (animatedProgress * 0.35f) else 0.92f,
                        isDarkTheme = isDarkTheme,
                        accentColor = accentColor
                    )
                }
            }

            Spacer(modifier = Modifier.height(6.dp))

            // Hero Percentage or Phase Readout
            if (hasTotal) {
                Row(
                    verticalAlignment = Alignment.Bottom,
                    horizontalArrangement = Arrangement.Center
                ) {
                    Text(
                        text = "$percent",
                        style = MaterialTheme.typography.displaySmall.copy(
                            fontFeatureSettings = "tnum",
                            letterSpacing = (-1).sp
                        ),
                        fontWeight = FontWeight.ExtraBold,
                        color = accentColor
                    )
                    Text(
                        text = "%",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                        color = accentColor.copy(alpha = 0.85f),
                        modifier = Modifier.padding(bottom = 5.dp, start = 2.dp)
                    )
                }
            } else {
                Surface(
                    shape = RoundedCornerShape(50),
                    color = accentColor.copy(alpha = if (isDarkTheme) 0.16f else 0.12f),
                    border = BorderStroke(1.dp, accentColor.copy(alpha = 0.32f))
                ) {
                    Text(
                        text = if (isDownloading) "DOWNLOADING" else "OPENING",
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 1.4.sp,
                        color = accentColor,
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 5.dp)
                    )
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            // Elevated Editorial Title & Progress Glass Card
            Surface(
                shape = RoundedCornerShape(24.dp),
                color = cardBgColor,
                border = BorderStroke(1.dp, cardBorderColor.copy(alpha = 0.85f)),
                shadowElevation = if (isDarkTheme) 0.dp else 6.dp,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 22.dp, vertical = 20.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    Text(
                        text = bookTitle,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = textColor,
                        textAlign = TextAlign.Center,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )

                    Spacer(modifier = Modifier.height(6.dp))

                    Text(
                        text = statusHeadline,
                        style = MaterialTheme.typography.bodyMedium,
                        fontWeight = FontWeight.SemiBold,
                        color = accentColor,
                        textAlign = TextAlign.Center
                    )

                    Spacer(modifier = Modifier.height(4.dp))

                    Text(
                        text = statusSubtitle,
                        style = MaterialTheme.typography.labelMedium,
                        color = textColor.copy(alpha = 0.68f),
                        textAlign = TextAlign.Center
                    )

                    Spacer(modifier = Modifier.height(16.dp))

                    // Sleek Metallic Progress Bar Track
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(7.dp)
                            .clip(CircleShape)
                            .background(cardBorderColor.copy(alpha = if (isDarkTheme) 0.55f else 0.6f))
                    ) {
                        if (hasTotal) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth(animatedProgress.coerceIn(0.03f, 1f))
                                    .height(7.dp)
                                    .clip(CircleShape)
                                    .background(
                                        Brush.horizontalGradient(
                                            listOf(
                                                accentColor.copy(alpha = 0.85f),
                                                accentColor,
                                                Color(0xFFFFD97D)
                                            )
                                        )
                                    )
                            )
                        } else {
                            // Smooth sliding gold highlight bar
                            val shimmerFraction = ((orbitalSweepAngle / 360f) % 1f)
                            Canvas(modifier = Modifier.fillMaxSize()) {
                                val segWidth = size.width * 0.36f
                                val startX = (size.width + segWidth) * shimmerFraction - segWidth
                                drawRoundRect(
                                    brush = Brush.horizontalGradient(
                                        colors = listOf(
                                            Color.Transparent,
                                            accentColor,
                                            Color(0xFFFFD97D),
                                            Color.Transparent
                                        ),
                                        startX = startX,
                                        endX = startX + segWidth
                                    ),
                                    topLeft = Offset(startX, 0f),
                                    size = Size(segWidth, size.height),
                                    cornerRadius = CornerRadius(size.height / 2f)
                                )
                            }
                        }
                    }

                    if (isDownloading) {
                        Spacer(modifier = Modifier.height(14.dp))
                        Text(
                            text = "Saves automatically for instant offline reading",
                            style = MaterialTheme.typography.labelSmall,
                            color = textColor.copy(alpha = 0.54f),
                            textAlign = TextAlign.Center
                        )
                    }
                }
            }

            if (isDownloading) {
                Spacer(modifier = Modifier.height(18.dp))

                OutlinedButton(
                    onClick = onCancel,
                    shape = RoundedCornerShape(50),
                    border = BorderStroke(1.dp, cardBorderColor.copy(alpha = 0.9f)),
                    modifier = Modifier
                        .height(48.dp)
                        .testTag("pdf_cancel_download_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.Close,
                        contentDescription = null,
                        tint = textColor.copy(alpha = 0.78f),
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "Cancel Download",
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.SemiBold,
                        color = textColor.copy(alpha = 0.82f)
                    )
                }
            }
        }
    }
}

/**
 * Renders a tactile 3D-perspective open hardcover book with:
 * - Soft desk shadow
 * - Twin dark leather/gold-trimmed cover boards opening smoothly
 * - Stacked left & right archival parchment page blocks with subtle typography lines
 * - 3 staggered turning pages arcing smoothly across the spine with warm curling shade
 * - A Sovereign Gold bookmark ribbon peeking beneath the center spine
 */
private fun DrawScope.drawAnimatedOpeningBook(
    center: Offset,
    bookWidth: Float,
    bookHeight: Float,
    pageTurnPhase: Float,
    openProgress: Float,
    isDarkTheme: Boolean,
    accentColor: Color
) {
    val spreadFactor = (0.76f + 0.24f * openProgress.coerceIn(0f, 1f))
    val halfW = (bookWidth * 0.5f) * spreadFactor
    val halfH = bookHeight * 0.5f
    val topY = center.y - halfH
    val bottomY = center.y + halfH
    val spineDip = bookHeight * 0.13f

    val coverColor = if (isDarkTheme) Color(0xFF1D273B) else Color(0xFF2B2118)
    val coverRimColor = accentColor.copy(alpha = if (isDarkTheme) 0.88f else 0.78f)
    val pageBaseLight = if (isDarkTheme) Color(0xFFF6EEDF) else Color(0xFFFFFCF5)
    val pageShade = if (isDarkTheme) Color(0xFFD6C7AE) else Color(0xFFE6D8BE)
    val pageEdgeColor = if (isDarkTheme) Color(0xFFB5A184) else Color(0xFFCBB896)
    val inkLineColor = if (isDarkTheme) Color(0xFF8C7B63).copy(alpha = 0.42f) else Color(0xFF9E8B70).copy(alpha = 0.45f)

    // 1. Soft floating desk shadow beneath the book
    drawOval(
        brush = Brush.radialGradient(
            colors = listOf(
                Color.Black.copy(alpha = if (isDarkTheme) 0.45f else 0.16f),
                Color.Transparent
            ),
            center = Offset(center.x, bottomY + bookHeight * 0.20f),
            radius = halfW * 1.12f
        ),
        topLeft = Offset(center.x - halfW * 1.05f, bottomY + bookHeight * 0.08f),
        size = Size(halfW * 2.1f, bookHeight * 0.26f)
    )

    // 2. Sovereign Gold silk bookmark ribbon peeking from the bottom spine
    val ribbonSwing = sin(pageTurnPhase * 2f * PI.toFloat()) * 4.dp.toPx()
    val ribbonWidth = 9.dp.toPx()
    val ribbonPath = Path().apply {
        moveTo(center.x - ribbonWidth * 0.45f, bottomY - 2f)
        lineTo(center.x + ribbonWidth * 0.55f, bottomY - 2f)
        lineTo(center.x + ribbonWidth * 0.55f + ribbonSwing, bottomY + bookHeight * 0.24f)
        lineTo(center.x + ribbonWidth * 0.05f + ribbonSwing * 0.8f, bottomY + bookHeight * 0.17f)
        lineTo(center.x - ribbonWidth * 0.45f + ribbonSwing, bottomY + bookHeight * 0.24f)
        close()
    }
    drawPath(
        path = ribbonPath,
        brush = Brush.verticalGradient(
            colors = listOf(accentColor.copy(alpha = 0.85f), accentColor, Color(0xFFFFD875)),
            startY = bottomY,
            endY = bottomY + bookHeight * 0.25f
        )
    )

    // 3. Hardcover boards (Left & Right) with subtle gilded rim
    val coverPadX = 6.dp.toPx()
    val coverPadY = 5.dp.toPx()

    val leftCover = Path().apply {
        moveTo(center.x, bottomY + coverPadY)
        lineTo(center.x - halfW - coverPadX, bottomY + coverPadY * 0.75f)
        lineTo(center.x - halfW - coverPadX * 0.55f, topY + coverPadY * 0.35f)
        lineTo(center.x, topY + spineDip)
        close()
    }
    val rightCover = Path().apply {
        moveTo(center.x, bottomY + coverPadY)
        lineTo(center.x + halfW + coverPadX, bottomY + coverPadY * 0.75f)
        lineTo(center.x + halfW + coverPadX * 0.55f, topY + coverPadY * 0.35f)
        lineTo(center.x, topY + spineDip)
        close()
    }
    drawPath(leftCover, color = coverColor)
    drawPath(rightCover, color = coverColor)
    drawPath(leftCover, color = coverRimColor, style = Stroke(width = 1.4.dp.toPx()))
    drawPath(rightCover, color = coverRimColor, style = Stroke(width = 1.4.dp.toPx()))

    // 4. Stacked lower parchment page thickness blocks
    val stackThickness = 5.dp.toPx()
    val leftStack = Path().apply {
        moveTo(center.x, bottomY + stackThickness * 0.4f)
        quadraticTo(
            center.x - halfW * 0.5f, bottomY - spineDip * 0.3f + stackThickness,
            center.x - halfW, bottomY + stackThickness * 0.45f
        )
        lineTo(center.x - halfW, bottomY - stackThickness * 0.4f)
        lineTo(center.x, bottomY - stackThickness * 0.2f)
        close()
    }
    val rightStack = Path().apply {
        moveTo(center.x, bottomY + stackThickness * 0.4f)
        quadraticTo(
            center.x + halfW * 0.5f, bottomY - spineDip * 0.3f + stackThickness,
            center.x + halfW, bottomY + stackThickness * 0.45f
        )
        lineTo(center.x + halfW, bottomY - stackThickness * 0.4f)
        lineTo(center.x, bottomY - stackThickness * 0.2f)
        close()
    }
    drawPath(leftStack, color = pageEdgeColor)
    drawPath(rightStack, color = pageEdgeColor)

    // 5. Left static open parchment page
    val leftPage = Path().apply {
        moveTo(center.x, topY + spineDip)
        cubicTo(
            center.x - halfW * 0.34f, topY - spineDip * 0.45f,
            center.x - halfW * 0.74f, topY - spineDip * 0.2f,
            center.x - halfW, topY + spineDip * 0.25f
        )
        lineTo(center.x - halfW, bottomY - stackThickness * 0.3f)
        cubicTo(
            center.x - halfW * 0.72f, bottomY - spineDip * 0.55f,
            center.x - halfW * 0.34f, bottomY - spineDip * 0.45f,
            center.x, bottomY
        )
        close()
    }
    drawPath(
        path = leftPage,
        brush = Brush.horizontalGradient(
            colors = listOf(pageBaseLight, pageBaseLight, pageShade),
            startX = center.x - halfW,
            endX = center.x
        )
    )
    drawPath(leftPage, color = pageEdgeColor.copy(alpha = 0.65f), style = Stroke(width = 1.dp.toPx()))

    // 6. Right static open parchment page
    val rightPage = Path().apply {
        moveTo(center.x, topY + spineDip)
        cubicTo(
            center.x + halfW * 0.34f, topY - spineDip * 0.45f,
            center.x + halfW * 0.74f, topY - spineDip * 0.2f,
            center.x + halfW, topY + spineDip * 0.25f
        )
        lineTo(center.x + halfW, bottomY - stackThickness * 0.3f)
        cubicTo(
            center.x + halfW * 0.72f, bottomY - spineDip * 0.55f,
            center.x + halfW * 0.34f, bottomY - spineDip * 0.45f,
            center.x, bottomY
        )
        close()
    }
    drawPath(
        path = rightPage,
        brush = Brush.horizontalGradient(
            colors = listOf(pageShade, pageBaseLight, pageBaseLight),
            startX = center.x,
            endX = center.x + halfW
        )
    )
    drawPath(rightPage, color = pageEdgeColor.copy(alpha = 0.65f), style = Stroke(width = 1.dp.toPx()))

    // Subtle decorative typography lines on the resting pages
    for (row in 0..3) {
        val frac = 0.24f + row * 0.16f
        val y = topY + spineDip + (bottomY - topY - spineDip) * frac
        val lineInset = halfW * 0.18f
        val lineEnd = halfW * (if (row == 3) 0.58f else 0.78f)
        drawLine(
            color = inkLineColor,
            start = Offset(center.x - lineEnd, y - spineDip * 0.2f),
            end = Offset(center.x - lineInset, y - spineDip * 0.1f),
            strokeWidth = 1.6.dp.toPx(),
            cap = StrokeCap.Round
        )
        drawLine(
            color = inkLineColor,
            start = Offset(center.x + lineInset, y - spineDip * 0.1f),
            end = Offset(center.x + lineEnd, y - spineDip * 0.2f),
            strokeWidth = 1.6.dp.toPx(),
            cap = StrokeCap.Round
        )
    }

    // 7. Three staggered turning parchment leaves arcing fluidly from right -> left
    val pageOffsets = floatArrayOf(0f, 0.33f, 0.66f)
    for (offset in pageOffsets) {
        val t = (pageTurnPhase + offset) % 1f
        // Smooth ease-in-out curve for each leaf flip
        val easedT = 0.5f - 0.5f * cos(t * PI).toFloat()
        val angle = easedT * PI.toFloat() // 0 (right) -> PI (left)
        val leafTipX = center.x + cos(angle) * halfW * 0.97f
        val lift = sin(angle) * bookHeight * 0.34f
        val leafTopY = topY + spineDip * 0.2f - lift
        val leafBottomY = bottomY - lift * 0.52f

        val ctrlX = center.x + cos(angle) * halfW * 0.50f
        val ctrlTopY = topY + spineDip * 0.1f - lift * 1.15f
        val ctrlBottomY = bottomY - lift * 0.65f

        val turningLeaf = Path().apply {
            moveTo(center.x, topY + spineDip)
            quadraticTo(ctrlX, ctrlTopY, leafTipX, leafTopY)
            lineTo(leafTipX, leafBottomY)
            quadraticTo(ctrlX, ctrlBottomY, center.x, bottomY)
            close()
        }

        // Dynamic light & shadow shading depending on the leaf's angle
        val lightMix = (0.55f + 0.45f * sin(angle)).coerceIn(0f, 1f)
        val leafColor = Color(
            red = pageShade.red + (pageBaseLight.red - pageShade.red) * lightMix,
            green = pageShade.green + (pageBaseLight.green - pageShade.green) * lightMix,
            blue = pageShade.blue + (pageBaseLight.blue - pageShade.blue) * lightMix,
            alpha = 0.96f
        )

        drawPath(path = turningLeaf, color = leafColor)
        drawPath(
            path = turningLeaf,
            color = accentColor.copy(alpha = 0.28f + 0.22f * sin(angle)),
            style = Stroke(width = 1.1.dp.toPx())
        )
    }

    // 8. Center golden spine crease highlight
    drawLine(
        color = accentColor.copy(alpha = 0.72f),
        start = Offset(center.x, topY + spineDip),
        end = Offset(center.x, bottomY + coverPadY * 0.5f),
        strokeWidth = 2.dp.toPx(),
        cap = StrokeCap.Round
    )
}

internal fun formatPremiumBookBytes(bytes: Long): String {
    if (bytes < 1024L) return "$bytes B"
    val kb = bytes / 1024.0
    if (kb < 1024.0) return String.format(Locale.US, "%.0f KB", kb)
    val mb = kb / 1024.0
    if (mb < 1024.0) return String.format(Locale.US, "%.1f MB", mb)
    val gb = mb / 1024.0
    return String.format(Locale.US, "%.2f GB", gb)
}
