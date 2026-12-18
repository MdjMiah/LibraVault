package com.example.presentation.components

import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Headphones
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Terminal
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.domain.model.MediaTypeFilter
import com.example.ui.theme.LocalStudioBrand
import com.example.ui.theme.MediaAudioAccent
import com.example.ui.theme.MediaImageAccent
import com.example.ui.theme.MediaSoftwareAccent
import com.example.ui.theme.MediaVideoAccent
import com.example.ui.theme.StudioTextStyles

/**
 * Produces a smooth diagonal Studio shimmer brush subtly tinted with the active format's
 * signature accent color, designed for both dark and light surfaces with zero harsh flashes.
 */
@Composable
fun rememberStudioShimmerBrush(accentColor: Color): Brush {
    val brand = LocalStudioBrand.current
    val transition = rememberInfiniteTransition(label = "studio_shimmer_sweep")
    val translate by transition.animateFloat(
        initialValue = -320f,
        targetValue = 1120f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 1280, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "shimmer_offset"
    )

    val base = if (brand.isDark) {
        Color(0xFF171D2A)
    } else {
        Color(0xFFE9E5DD)
    }
    val highlight = if (brand.isDark) {
        Color(0xFF242D40).copy(alpha = 0.95f)
    } else {
        Color(0xFFF7F4EE)
    }
    val tintedPeak = if (brand.isDark) {
        accentColor.copy(alpha = 0.16f)
    } else {
        accentColor.copy(alpha = 0.10f)
    }

    return Brush.linearGradient(
        colors = listOf(base, highlight, tintedPeak, highlight, base),
        start = Offset(translate - 260f, translate - 260f),
        end = Offset(translate + 220f, translate + 220f)
    )
}

@Composable
fun ShimmerBox(
    brush: Brush,
    modifier: Modifier = Modifier,
    shape: Shape = RoundedCornerShape(10.dp)
) {
    Box(
        modifier = modifier
            .clip(shape)
            .background(brush)
    )
}

@Composable
fun StudioFormatLoadingHeaderPill(
    mediaType: MediaTypeFilter,
    label: String,
    accentColor: Color,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    val transition = rememberInfiniteTransition(label = "format_pill_pulse")
    val pulseAlpha by transition.animateFloat(
        initialValue = 0.45f,
        targetValue = 1.0f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 900, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "pill_pulse_alpha"
    )

    val icon = when (mediaType) {
        MediaTypeFilter.BOOKS -> Icons.Default.MenuBook
        MediaTypeFilter.AUDIO -> Icons.Default.Headphones
        MediaTypeFilter.VIDEO -> Icons.Default.Movie
        MediaTypeFilter.IMAGES -> Icons.Default.Image
        MediaTypeFilter.SOFTWARE -> Icons.Default.Terminal
        else -> Icons.Default.MenuBook
    }

    Surface(
        shape = RoundedCornerShape(999.dp),
        color = brand.cardSurfaceBottom,
        border = BorderStroke(1.dp, accentColor.copy(alpha = 0.36f)),
        shadowElevation = if (brand.isDark) 0.dp else 2.dp,
        modifier = modifier
    ) {
        Row(
            modifier = Modifier
                .background(brand.cardSurfaceBrush)
                .padding(horizontal = 14.dp, vertical = 7.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = accentColor.copy(alpha = pulseAlpha),
                modifier = Modifier.size(15.dp)
            )
            Text(
                text = label.uppercase(),
                style = StudioTextStyles.monoPill,
                fontSize = 10.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            AnimatedMiniEqualizer(
                accentColor = accentColor,
                barCount = if (mediaType == MediaTypeFilter.AUDIO) 4 else 3
            )
        }
    }
}

@Composable
fun AnimatedMiniEqualizer(
    accentColor: Color,
    barCount: Int = 4,
    modifier: Modifier = Modifier
) {
    val transition = rememberInfiniteTransition(label = "mini_eq")
    Row(
        modifier = modifier.height(12.dp),
        verticalAlignment = Alignment.Bottom,
        horizontalArrangement = Arrangement.spacedBy(2.5.dp)
    ) {
        repeat(barCount) { idx ->
            val heightFrac by transition.animateFloat(
                initialValue = 0.28f,
                targetValue = 1f,
                animationSpec = infiniteRepeatable(
                    animation = tween(
                        durationMillis = 460 + (idx * 130),
                        easing = FastOutSlowInEasing
                    ),
                    repeatMode = RepeatMode.Reverse
                ),
                label = "eq_bar_$idx"
            )
            Box(
                modifier = Modifier
                    .width(2.5.dp)
                    .height((11f * heightFrac).dp)
                    .clip(RoundedCornerShape(2.dp))
                    .background(accentColor)
            )
        }
    }
}

/**
 * Format-aware Studio Shimmer Skeleton for every Media Hub (Books, Audio, Video, Images, Software).
 */
@Composable
fun MediaHubLoadingSkeleton(
    mediaType: MediaTypeFilter,
    isGridView: Boolean,
    accentColor: Color? = null,
    statusLabel: String? = null,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    val resolvedAccent = accentColor ?: when (mediaType) {
        MediaTypeFilter.AUDIO -> MediaAudioAccent
        MediaTypeFilter.VIDEO -> MediaVideoAccent
        MediaTypeFilter.IMAGES -> MediaImageAccent
        MediaTypeFilter.SOFTWARE -> MediaSoftwareAccent
        else -> brand.brandPrimary
    }
    val brush = rememberStudioShimmerBrush(resolvedAccent)
    val defaultStatus = statusLabel ?: when (mediaType) {
        MediaTypeFilter.BOOKS -> "Opening Reading Shelf"
        MediaTypeFilter.AUDIO -> "Tuning Audio Library"
        MediaTypeFilter.VIDEO -> "Preparing Cinema Feed"
        MediaTypeFilter.IMAGES -> "Curating Art Gallery"
        MediaTypeFilter.SOFTWARE -> "Loading Apps Vault"
        else -> "Loading Archive"
    }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp)
            .testTag("media_hub_skeleton_${mediaType.name.lowercase()}"),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Box(
            modifier = Modifier.fillMaxWidth(),
            contentAlignment = Alignment.Center
        ) {
            StudioFormatLoadingHeaderPill(
                mediaType = mediaType,
                label = defaultStatus,
                accentColor = resolvedAccent
            )
        }

        when (mediaType) {
            MediaTypeFilter.IMAGES -> PinterestImagesHubSkeleton(brush = brush, accent = resolvedAccent)
            MediaTypeFilter.AUDIO -> AudioHubSkeleton(brush = brush, accent = resolvedAccent, isGridView = isGridView)
            MediaTypeFilter.VIDEO -> VideoCinemaHubSkeleton(brush = brush, accent = resolvedAccent, isGridView = isGridView)
            MediaTypeFilter.SOFTWARE -> SoftwareHubSkeleton(brush = brush, accent = resolvedAccent, isGridView = isGridView)
            else -> BooksHubSkeleton(brush = brush, accent = resolvedAccent, isGridView = isGridView)
        }
    }
}

@Composable
private fun BooksHubSkeleton(brush: Brush, accent: Color, isGridView: Boolean) {
    val brand = LocalStudioBrand.current
    if (isGridView) {
        repeat(3) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                repeat(2) {
                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = brand.cardSurfaceBottom,
                        shadowElevation = if (brand.isDark) 0.dp else 2.dp,
                        modifier = Modifier.weight(1f)
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(brand.cardSurfaceBrush)
                                .studioGlassBevel(cornerRadius = 18.dp)
                                .padding(10.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            // Tall Editorial Book Cover 3:4
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .aspectRatio(0.76f)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(brush)
                            ) {
                                // Subtle book spine line
                                Box(
                                    modifier = Modifier
                                        .padding(start = 10.dp)
                                        .width(1.5.dp)
                                        .height(240.dp)
                                        .background(accent.copy(alpha = 0.22f))
                                )
                            }
                            ShimmerBox(brush, Modifier.fillMaxWidth(0.9f).height(13.dp), RoundedCornerShape(6.dp))
                            ShimmerBox(brush, Modifier.fillMaxWidth(0.6f).height(10.dp), RoundedCornerShape(6.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                ShimmerBox(brush, Modifier.width(42.dp).height(16.dp), RoundedCornerShape(6.dp))
                                ShimmerBox(brush, Modifier.width(50.dp).height(16.dp), RoundedCornerShape(6.dp))
                            }
                        }
                    }
                }
            }
        }
    } else {
        repeat(4) {
            Surface(
                shape = RoundedCornerShape(18.dp),
                color = brand.cardSurfaceBottom,
                shadowElevation = if (brand.isDark) 0.dp else 2.dp,
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(brand.cardSurfaceBrush)
                        .studioGlassBevel(cornerRadius = 18.dp)
                        .padding(12.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    ShimmerBox(brush, Modifier.size(width = 68.dp, height = 92.dp), RoundedCornerShape(11.dp))
                    Column(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        ShimmerBox(brush, Modifier.fillMaxWidth(0.88f).height(14.dp), RoundedCornerShape(6.dp))
                        ShimmerBox(brush, Modifier.fillMaxWidth(0.62f).height(12.dp), RoundedCornerShape(6.dp))
                        ShimmerBox(brush, Modifier.fillMaxWidth(0.45f).height(10.dp), RoundedCornerShape(6.dp))
                    }
                }
            }
        }
    }
}

@Composable
private fun AudioHubSkeleton(brush: Brush, accent: Color, isGridView: Boolean) {
    val brand = LocalStudioBrand.current
    if (isGridView) {
        repeat(3) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                repeat(2) {
                    Surface(
                        shape = RoundedCornerShape(18.dp),
                        color = brand.cardSurfaceBottom,
                        shadowElevation = if (brand.isDark) 0.dp else 2.dp,
                        modifier = Modifier.weight(1f)
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(brand.cardSurfaceBrush)
                                .studioGlassBevel(cornerRadius = 18.dp)
                                .padding(10.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            // Square 1:1 Audiobook / Album Cover
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .aspectRatio(1f)
                                    .clip(RoundedCornerShape(14.dp))
                                    .background(brush),
                                contentAlignment = Alignment.BottomEnd
                            ) {
                                Surface(
                                    shape = CircleShape,
                                    color = accent.copy(alpha = 0.24f),
                                    modifier = Modifier
                                        .padding(8.dp)
                                        .size(30.dp)
                                ) {
                                    Box(contentAlignment = Alignment.Center) {
                                        Icon(
                                            imageVector = Icons.Default.Headphones,
                                            contentDescription = null,
                                            tint = accent.copy(alpha = 0.7f),
                                            modifier = Modifier.size(16.dp)
                                        )
                                    }
                                }
                            }
                            ShimmerBox(brush, Modifier.fillMaxWidth(0.85f).height(13.dp), RoundedCornerShape(6.dp))
                            ShimmerBox(brush, Modifier.fillMaxWidth(0.55f).height(10.dp), RoundedCornerShape(6.dp))
                        }
                    }
                }
            }
        }
    } else {
        repeat(5) {
            Surface(
                shape = RoundedCornerShape(16.dp),
                color = brand.cardSurfaceBottom,
                shadowElevation = if (brand.isDark) 0.dp else 2.dp,
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(brand.cardSurfaceBrush)
                        .studioGlassBevel(cornerRadius = 16.dp)
                        .padding(12.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    ShimmerBox(brush, Modifier.size(64.dp), RoundedCornerShape(12.dp))
                    Column(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(7.dp)
                    ) {
                        ShimmerBox(brush, Modifier.fillMaxWidth(0.84f).height(14.dp), RoundedCornerShape(6.dp))
                        ShimmerBox(brush, Modifier.fillMaxWidth(0.52f).height(10.dp), RoundedCornerShape(6.dp))
                    }
                    ShimmerBox(brush, Modifier.size(34.dp), CircleShape)
                }
            }
        }
    }
}

@Composable
private fun PinterestImagesHubSkeleton(brush: Brush, accent: Color) {
    val brand = LocalStudioBrand.current
    val leftHeights = listOf(210.dp, 165.dp, 195.dp)
    val rightHeights = listOf(165.dp, 215.dp, 175.dp)

    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.Top
    ) {
        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            leftHeights.forEach { cardHeight ->
                PinterestCardSkeleton(brush = brush, accent = accent, imageHeight = cardHeight, brandDark = brand.isDark)
            }
        }
        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            rightHeights.forEach { cardHeight ->
                PinterestCardSkeleton(brush = brush, accent = accent, imageHeight = cardHeight, brandDark = brand.isDark)
            }
        }
    }
}

@Composable
private fun PinterestCardSkeleton(
    brush: Brush,
    accent: Color,
    imageHeight: Dp,
    brandDark: Boolean
) {
    val brand = LocalStudioBrand.current
    Surface(
        shape = RoundedCornerShape(18.dp),
        color = brand.cardSurfaceBottom,
        shadowElevation = if (brandDark) 0.dp else 2.dp,
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(brand.cardSurfaceBrush)
                .studioGlassBevel(cornerRadius = 18.dp, accentColor = accent.copy(alpha = 0.25f))
        ) {
            ShimmerBox(
                brush = brush,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(imageHeight),
                shape = RoundedCornerShape(topStart = 18.dp, topEnd = 18.dp)
            )
            Column(
                modifier = Modifier.padding(10.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                ShimmerBox(brush, Modifier.fillMaxWidth(0.85f).height(12.dp), RoundedCornerShape(5.dp))
                ShimmerBox(brush, Modifier.fillMaxWidth(0.5f).height(9.dp), RoundedCornerShape(5.dp))
            }
        }
    }
}

@Composable
private fun VideoCinemaHubSkeleton(brush: Brush, accent: Color, isGridView: Boolean) {
    val brand = LocalStudioBrand.current
    if (isGridView) {
        repeat(3) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                repeat(2) {
                    Surface(
                        shape = RoundedCornerShape(16.dp),
                        color = brand.cardSurfaceBottom,
                        shadowElevation = if (brand.isDark) 0.dp else 2.dp,
                        modifier = Modifier.weight(1f)
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .background(brand.cardSurfaceBrush)
                                .studioGlassBevel(cornerRadius = 16.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .aspectRatio(16f / 9f)
                                    .clip(RoundedCornerShape(topStart = 16.dp, topEnd = 16.dp))
                                    .background(brush),
                                contentAlignment = Alignment.Center
                            ) {
                                Surface(
                                    shape = CircleShape,
                                    color = accent.copy(alpha = 0.22f),
                                    modifier = Modifier.size(32.dp)
                                ) {
                                    Box(contentAlignment = Alignment.Center) {
                                        Icon(
                                            imageVector = Icons.Default.PlayArrow,
                                            contentDescription = null,
                                            tint = accent.copy(alpha = 0.72f),
                                            modifier = Modifier.size(18.dp)
                                        )
                                    }
                                }
                            }
                            Column(
                                modifier = Modifier.padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                ShimmerBox(brush, Modifier.fillMaxWidth(0.92f).height(12.dp), RoundedCornerShape(5.dp))
                                ShimmerBox(brush, Modifier.fillMaxWidth(0.62f).height(10.dp), RoundedCornerShape(5.dp))
                            }
                        }
                    }
                }
            }
        }
    } else {
        repeat(3) {
            Surface(
                shape = RoundedCornerShape(20.dp),
                color = brand.cardSurfaceBottom,
                shadowElevation = if (brand.isDark) 0.dp else 2.dp,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(brand.cardSurfaceBrush)
                        .studioGlassBevel(cornerRadius = 20.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .aspectRatio(16f / 9f)
                            .clip(RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp))
                            .background(brush),
                        contentAlignment = Alignment.Center
                    ) {
                        Surface(
                            shape = CircleShape,
                            color = accent.copy(alpha = 0.22f),
                            modifier = Modifier.size(48.dp)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                Icon(
                                    imageVector = Icons.Default.PlayArrow,
                                    contentDescription = null,
                                    tint = accent.copy(alpha = 0.78f),
                                    modifier = Modifier.size(26.dp)
                                )
                            }
                        }
                    }
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(12.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        ShimmerBox(brush, Modifier.size(36.dp), CircleShape)
                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            ShimmerBox(brush, Modifier.fillMaxWidth(0.88f).height(14.dp), RoundedCornerShape(6.dp))
                            ShimmerBox(brush, Modifier.fillMaxWidth(0.54f).height(10.dp), RoundedCornerShape(6.dp))
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SoftwareHubSkeleton(brush: Brush, accent: Color, isGridView: Boolean) {
    val brand = LocalStudioBrand.current
    repeat(if (isGridView) 3 else 4) {
        Surface(
            shape = RoundedCornerShape(18.dp),
            color = brand.cardSurfaceBottom,
            shadowElevation = if (brand.isDark) 0.dp else 2.dp,
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(brand.cardSurfaceBrush)
                    .studioGlassBevel(cornerRadius = 18.dp, accentColor = accent.copy(alpha = 0.22f))
                    .padding(12.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                ShimmerBox(brush, Modifier.size(56.dp), RoundedCornerShape(14.dp))
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(7.dp)
                ) {
                    ShimmerBox(brush, Modifier.fillMaxWidth(0.76f).height(14.dp), RoundedCornerShape(6.dp))
                    ShimmerBox(brush, Modifier.fillMaxWidth(0.5f).height(10.dp), RoundedCornerShape(6.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        ShimmerBox(brush, Modifier.width(54.dp).height(18.dp), RoundedCornerShape(6.dp))
                        ShimmerBox(brush, Modifier.width(44.dp).height(18.dp), RoundedCornerShape(6.dp))
                    }
                }
            }
        }
    }
}
