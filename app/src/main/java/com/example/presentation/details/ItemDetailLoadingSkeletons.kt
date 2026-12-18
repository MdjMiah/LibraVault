package com.example.presentation.details

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Headphones
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.example.domain.model.MediaTypeFilter
import com.example.presentation.components.ShimmerBox
import com.example.presentation.components.StudioFormatLoadingHeaderPill
import com.example.presentation.components.rememberStudioShimmerBrush
import com.example.presentation.components.studioGlassBevel
import com.example.ui.theme.LocalStudioBrand
import com.example.ui.theme.MediaAudioAccent
import com.example.ui.theme.MediaImageAccent
import com.example.ui.theme.MediaSoftwareAccent
import com.example.ui.theme.MediaVideoAccent

/**
 * Format-aware Studio Detail Loading Skeleton.
 * Mirrors the exact visual layout of the destination format screen before metadata arrives:
 * - IMAGES  -> Pinterest / Art Gallery full-width artwork canvas + related pins
 * - AUDIO   -> Spotify / Audible square vinyl cover + play controls + chapter track rows
 * - VIDEO   -> Cinema 16:9 stage + creator bar + action pills + Up Next rows
 * - BOOKS / SOFTWARE -> Classic Editorial Book cover + Sovereign CTA + metadata & file rows
 */
@Composable
fun ItemDetailLoadingSkeleton(
    mediaType: MediaTypeFilter,
    topInset: Dp,
    modifier: Modifier = Modifier
) {
    when (mediaType) {
        MediaTypeFilter.IMAGES -> ImageDetailShimmerSkeleton(topInset = topInset, modifier = modifier)
        MediaTypeFilter.AUDIO -> AudioDetailShimmerSkeleton(topInset = topInset, modifier = modifier)
        MediaTypeFilter.VIDEO -> VideoDetailShimmerSkeleton(topInset = topInset, modifier = modifier)
        else -> BookDetailShimmerSkeleton(
            mediaType = mediaType,
            topInset = topInset,
            modifier = modifier
        )
    }
}

@Composable
private fun ImageDetailShimmerSkeleton(
    topInset: Dp,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    val brush = rememberStudioShimmerBrush(MediaImageAccent)

    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(top = topInset + 6.dp, bottom = 110.dp)
            .testTag("details_skeleton_image"),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // Large Pinterest Artwork Canvas Shimmer
        Surface(
            shape = RoundedCornerShape(26.dp),
            color = brand.cardSurfaceBottom,
            shadowElevation = if (brand.isDark) 0.dp else 5.dp,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp)
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(360.dp)
                    .background(brush)
                    .studioGlassBevel(
                        cornerRadius = 26.dp,
                        accentColor = MediaImageAccent.copy(alpha = 0.45f)
                    )
            ) {
                StudioFormatLoadingHeaderPill(
                    mediaType = MediaTypeFilter.IMAGES,
                    label = "Loading HD Artwork",
                    accentColor = MediaImageAccent,
                    modifier = Modifier
                        .align(Alignment.Center)
                )
                ShimmerBox(
                    brush = brush,
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .padding(14.dp)
                        .size(width = 88.dp, height = 24.dp),
                    shape = RoundedCornerShape(10.dp)
                )
                ShimmerBox(
                    brush = brush,
                    modifier = Modifier
                        .align(Alignment.BottomEnd)
                        .padding(14.dp)
                        .size(width = 86.dp, height = 30.dp),
                    shape = RoundedCornerShape(12.dp)
                )
            }
        }

        // Primary HD Download + Bookmark Row
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            ShimmerBox(brush, Modifier.weight(1f).height(50.dp), RoundedCornerShape(16.dp))
            ShimmerBox(brush, Modifier.size(width = 92.dp, height = 50.dp), RoundedCornerShape(16.dp))
        }

        // Quick Action Row
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            repeat(3) {
                ShimmerBox(brush, Modifier.weight(1f).height(40.dp), RoundedCornerShape(13.dp))
            }
        }

        // Metadata Card Shimmer
        Surface(
            shape = RoundedCornerShape(22.dp),
            color = brand.cardSurfaceBottom,
            shadowElevation = if (brand.isDark) 0.dp else 2.dp,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(brand.cardSurfaceBrush)
                    .studioGlassBevel(cornerRadius = 22.dp)
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                ShimmerBox(brush, Modifier.fillMaxWidth(0.86f).height(20.dp), RoundedCornerShape(8.dp))
                ShimmerBox(brush, Modifier.fillMaxWidth(0.58f).height(16.dp), RoundedCornerShape(7.dp))
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    ShimmerBox(brush, Modifier.size(28.dp), CircleShape)
                    ShimmerBox(brush, Modifier.width(130.dp).height(14.dp), RoundedCornerShape(6.dp))
                }
            }
        }

        // Pinterest 2-Column Related Preview Shimmer
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            ShimmerBox(brush, Modifier.weight(1f).height(170.dp), RoundedCornerShape(18.dp))
            ShimmerBox(brush, Modifier.weight(1f).height(170.dp), RoundedCornerShape(18.dp))
        }
    }
}

@Composable
private fun AudioDetailShimmerSkeleton(
    topInset: Dp,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    val brush = rememberStudioShimmerBrush(MediaAudioAccent)

    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .testTag("details_skeleton_audio"),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // Atmospheric Square Audiobook Hero Stage
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            MediaAudioAccent.copy(alpha = if (brand.isDark) 0.22f else 0.12f),
                            MaterialTheme.colorScheme.background
                        )
                    )
                )
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = topInset + 12.dp, start = 20.dp, end = 20.dp, bottom = 6.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // Square 208.dp Audiobook / Vinyl Cover Shimmer
                Surface(
                    shape = RoundedCornerShape(26.dp),
                    color = brand.cardSurfaceBottom,
                    shadowElevation = if (brand.isDark) 0.dp else 6.dp,
                    modifier = Modifier.size(208.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(brush)
                            .studioGlassBevel(
                                cornerRadius = 26.dp,
                                accentColor = MediaAudioAccent.copy(alpha = 0.55f)
                            ),
                        contentAlignment = Alignment.Center
                    ) {
                        Canvas(modifier = Modifier.fillMaxSize()) {
                            val c = Offset(size.width * 0.5f, size.height * 0.5f)
                            listOf(0.24f, 0.36f, 0.46f).forEach { factor ->
                                drawCircle(
                                    color = MediaAudioAccent.copy(alpha = 0.20f),
                                    radius = size.minDimension * factor,
                                    center = c,
                                    style = Stroke(width = 1.dp.toPx())
                                )
                            }
                        }
                        Icon(
                            imageVector = Icons.Default.Headphones,
                            contentDescription = null,
                            tint = MediaAudioAccent.copy(alpha = 0.65f),
                            modifier = Modifier.size(48.dp)
                        )
                    }
                }

                StudioFormatLoadingHeaderPill(
                    mediaType = MediaTypeFilter.AUDIO,
                    label = "Preparing Audio Studio",
                    accentColor = MediaAudioAccent
                )

                ShimmerBox(brush, Modifier.fillMaxWidth(0.78f).height(22.dp), RoundedCornerShape(8.dp))
                ShimmerBox(brush, Modifier.width(156.dp).height(28.dp), RoundedCornerShape(999.dp))
            }
        }

        // Play + Player Button Row
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            ShimmerBox(brush, Modifier.weight(1f).height(50.dp), RoundedCornerShape(16.dp))
            ShimmerBox(brush, Modifier.size(width = 96.dp, height = 50.dp), RoundedCornerShape(16.dp))
        }

        // Secondary 4-Tile Strip
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(9.dp)
        ) {
            repeat(4) {
                ShimmerBox(brush, Modifier.weight(1f).height(50.dp), RoundedCornerShape(14.dp))
            }
        }

        // Spotify / Audible Chapter Track Rows
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            ShimmerBox(brush, Modifier.width(150.dp).height(14.dp), RoundedCornerShape(6.dp))
            repeat(4) {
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
                            .padding(horizontal = 12.dp, vertical = 11.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        ShimmerBox(brush, Modifier.size(38.dp), RoundedCornerShape(11.dp))
                        Column(
                            modifier = Modifier.weight(1f),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            ShimmerBox(brush, Modifier.fillMaxWidth(0.82f).height(13.dp), RoundedCornerShape(5.dp))
                            ShimmerBox(brush, Modifier.fillMaxWidth(0.45f).height(10.dp), RoundedCornerShape(5.dp))
                        }
                        ShimmerBox(brush, Modifier.size(26.dp), CircleShape)
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(80.dp))
    }
}

@Composable
private fun VideoDetailShimmerSkeleton(
    topInset: Dp,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    val brush = rememberStudioShimmerBrush(MediaVideoAccent)

    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(top = topInset + 4.dp, bottom = 110.dp)
            .testTag("details_skeleton_video"),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // 16:9 Cinema Stage Shimmer
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp)
                .aspectRatio(16f / 9f)
                .clip(RoundedCornerShape(22.dp))
                .background(brush)
                .studioGlassBevel(
                    cornerRadius = 22.dp,
                    accentColor = MediaVideoAccent.copy(alpha = 0.45f)
                ),
            contentAlignment = Alignment.Center
        ) {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Surface(
                    shape = CircleShape,
                    color = MediaVideoAccent.copy(alpha = 0.24f),
                    border = BorderStroke(1.dp, MediaVideoAccent.copy(alpha = 0.55f)),
                    modifier = Modifier.size(54.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = Icons.Default.PlayArrow,
                            contentDescription = null,
                            tint = MediaVideoAccent,
                            modifier = Modifier.size(30.dp)
                        )
                    }
                }
                StudioFormatLoadingHeaderPill(
                    mediaType = MediaTypeFilter.VIDEO,
                    label = "Loading Cinema Stream",
                    accentColor = MediaVideoAccent
                )
            }
        }

        // Title & Creator Bar
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            ShimmerBox(brush, Modifier.fillMaxWidth(0.92f).height(20.dp), RoundedCornerShape(7.dp))
            ShimmerBox(brush, Modifier.fillMaxWidth(0.55f).height(14.dp), RoundedCornerShape(6.dp))
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                ShimmerBox(brush, Modifier.size(38.dp), CircleShape)
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    ShimmerBox(brush, Modifier.width(120.dp).height(13.dp), RoundedCornerShape(5.dp))
                    ShimmerBox(brush, Modifier.width(84.dp).height(10.dp), RoundedCornerShape(5.dp))
                }
                ShimmerBox(brush, Modifier.size(width = 86.dp, height = 34.dp), RoundedCornerShape(999.dp))
            }
        }

        // Action Pills
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            repeat(4) {
                ShimmerBox(brush, Modifier.weight(1f).height(36.dp), RoundedCornerShape(999.dp))
            }
        }

        // Up Next Shimmer Rows
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            repeat(3) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    ShimmerBox(brush, Modifier.size(width = 136.dp, height = 78.dp), RoundedCornerShape(12.dp))
                    Column(
                        modifier = Modifier.weight(1f),
                        verticalArrangement = Arrangement.spacedBy(7.dp)
                    ) {
                        ShimmerBox(brush, Modifier.fillMaxWidth(0.92f).height(13.dp), RoundedCornerShape(5.dp))
                        ShimmerBox(brush, Modifier.fillMaxWidth(0.68f).height(11.dp), RoundedCornerShape(5.dp))
                        ShimmerBox(brush, Modifier.fillMaxWidth(0.42f).height(9.dp), RoundedCornerShape(5.dp))
                    }
                }
            }
        }
    }
}

@Composable
private fun BookDetailShimmerSkeleton(
    mediaType: MediaTypeFilter,
    topInset: Dp,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    val accent = if (mediaType == MediaTypeFilter.SOFTWARE) MediaSoftwareAccent else brand.brandPrimary
    val brush = rememberStudioShimmerBrush(accent)

    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .testTag("details_skeleton_book"),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // Editorial Book Cover Aura Stage
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    Brush.verticalGradient(
                        colors = listOf(
                            accent.copy(alpha = if (brand.isDark) 0.18f else 0.10f),
                            MaterialTheme.colorScheme.background
                        )
                    )
                )
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = topInset + 14.dp, start = 20.dp, end = 20.dp, bottom = 6.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // Tall Editorial Book Cover 164 x 232 dp
                Surface(
                    shape = RoundedCornerShape(20.dp),
                    color = brand.cardSurfaceBottom,
                    shadowElevation = if (brand.isDark) 0.dp else 6.dp,
                    modifier = Modifier.size(width = 164.dp, height = 232.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(brush)
                            .studioGlassBevel(
                                cornerRadius = 20.dp,
                                accentColor = accent.copy(alpha = 0.45f)
                            ),
                        contentAlignment = Alignment.Center
                    ) {
                        // Subtle book-spine crease
                        Box(
                            modifier = Modifier
                                .align(Alignment.CenterStart)
                                .padding(start = 14.dp)
                                .width(1.5.dp)
                                .height(212.dp)
                                .background(accent.copy(alpha = 0.25f))
                        )
                        Icon(
                            imageVector = Icons.Default.MenuBook,
                            contentDescription = null,
                            tint = accent.copy(alpha = 0.58f),
                            modifier = Modifier.size(44.dp)
                        )
                    }
                }

                StudioFormatLoadingHeaderPill(
                    mediaType = mediaType,
                    label = if (mediaType == MediaTypeFilter.SOFTWARE) "Loading Archive Package" else "Opening Editorial Edition",
                    accentColor = accent
                )

                ShimmerBox(brush, Modifier.fillMaxWidth(0.82f).height(22.dp), RoundedCornerShape(8.dp))
                ShimmerBox(brush, Modifier.width(148.dp).height(16.dp), RoundedCornerShape(7.dp))
            }
        }

        // Metallic Primary CTA Bar + 4 Quick Action Tiles
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            ShimmerBox(brush, Modifier.fillMaxWidth().height(52.dp), RoundedCornerShape(26.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                repeat(4) {
                    ShimmerBox(brush, Modifier.weight(1f).height(56.dp), RoundedCornerShape(16.dp))
                }
            }
        }

        // Description Card Shimmer
        Surface(
            shape = RoundedCornerShape(20.dp),
            color = brand.cardSurfaceBottom,
            shadowElevation = if (brand.isDark) 0.dp else 2.dp,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(brand.cardSurfaceBrush)
                    .studioGlassBevel(cornerRadius = 20.dp)
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                ShimmerBox(brush, Modifier.width(110.dp).height(14.dp), RoundedCornerShape(6.dp))
                ShimmerBox(brush, Modifier.fillMaxWidth().height(12.dp), RoundedCornerShape(5.dp))
                ShimmerBox(brush, Modifier.fillMaxWidth(0.92f).height(12.dp), RoundedCornerShape(5.dp))
                ShimmerBox(brush, Modifier.fillMaxWidth(0.70f).height(12.dp), RoundedCornerShape(5.dp))
            }
        }

        // File Rows Shimmer
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            repeat(3) {
                ShimmerBox(brush, Modifier.fillMaxWidth().height(64.dp), RoundedCornerShape(14.dp))
            }
        }

        Spacer(modifier = Modifier.height(80.dp))
    }
}
