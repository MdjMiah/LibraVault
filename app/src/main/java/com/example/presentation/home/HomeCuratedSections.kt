package com.example.presentation.home

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.Headphones
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.Schedule
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Shuffle
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.R
import com.example.domain.model.ArchiveItem
import com.example.presentation.components.studioCardCornerGlow
import com.example.presentation.components.studioGlassBevel
import com.example.presentation.components.studioLuminousBorder
import com.example.presentation.components.studioPressScale
import com.example.presentation.mediahub.CuratedCinemaVideo
import com.example.presentation.player.cleanWatchCreatorName
import com.example.presentation.player.cleanWatchVideoTitle
import com.example.ui.theme.LocalStudioBrand
import com.example.ui.theme.StudioTextStyles

/**
 * Flagship editorial hero card for the custom Studio Home Page.
 */
@Composable
fun HomeStudioHeroCard(
    onExploreArchive: () -> Unit,
    onSurprisePick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    Card(
        modifier = modifier
            .fillMaxWidth()
            .studioPressScale(0.985f)
            .testTag("home_studio_hero_card"),
        shape = RoundedCornerShape(26.dp),
        colors = CardDefaults.cardColors(
            containerColor = if (brand.isDark) Color(0xFF0E1524) else brand.cardSurfaceTop
        ),
        elevation = CardDefaults.cardElevation(defaultElevation = if (brand.isDark) 0.dp else 4.dp)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .studioLuminousBorder(cornerRadius = 26.dp, borderWidth = 1.3.dp, durationMillis = 5600)
        ) {
            Image(
                painter = painterResource(id = R.drawable.hero_library_1790150775683),
                contentDescription = "LibraVault Editorial Library",
                contentScale = ContentScale.Crop,
                modifier = Modifier.matchParentSize()
            )
            Box(
                modifier = Modifier
                    .matchParentSize()
                    .background(
                        brush = Brush.horizontalGradient(
                            colors = if (brand.isDark) {
                                listOf(
                                    Color(0xF5090E18),
                                    Color(0xDE0E1524),
                                    Color(0x780E1524)
                                )
                            } else {
                                listOf(
                                    Color(0xFAFFFDF8),
                                    Color(0xEAFCF5E6),
                                    Color(0x66F5D79F)
                                )
                            }
                        )
                    )
            )
            Box(
                modifier = Modifier
                    .matchParentSize()
                    .background(
                        brush = Brush.verticalGradient(
                            colors = listOf(
                                Color.Transparent,
                                if (brand.isDark) Color(0x66060910) else Color(0x228C4900)
                            )
                        )
                    )
            )

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 20.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = brand.brandPrimary.copy(alpha = if (brand.isDark) 0.18f else 0.12f),
                    border = BorderStroke(
                        0.9.dp,
                        brand.brandPrimary.copy(alpha = if (brand.isDark) 0.48f else 0.36f)
                    )
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.AutoAwesome,
                            contentDescription = null,
                            tint = brand.brandPrimary,
                            modifier = Modifier.size(12.dp)
                        )
                        Text(
                            text = "STUDIO ARCHIVE • OPEN ACCESS",
                            style = StudioTextStyles.eyebrow,
                            color = brand.brandPrimary
                        )
                    }
                }

                Text(
                    text = "Read, Watch & Listen\nWithout Limits",
                    style = StudioTextStyles.editorialHero,
                    color = if (brand.isDark) Color(0xFFFDFBF7) else MaterialTheme.colorScheme.onSurface
                )

                Text(
                    text = "Collector classics, HD cinema, studio audiobooks, local PDF reader & millions of open records.",
                    style = MaterialTheme.typography.bodySmall,
                    color = if (brand.isDark) Color.White.copy(alpha = 0.76f) else MaterialTheme.colorScheme.onSurfaceVariant,
                    lineHeight = 18.sp
                )

                Row(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    listOf("BOOKS", "4K CINEMA", "AUDIO", "PDF").forEach { tag ->
                        Surface(
                            shape = RoundedCornerShape(6.dp),
                            color = if (brand.isDark) {
                                Color.White.copy(alpha = 0.08f)
                            } else {
                                brand.brandPrimary.copy(alpha = 0.08f)
                            }
                        ) {
                            Text(
                                text = tag,
                                style = StudioTextStyles.monoPill,
                                fontSize = 9.sp,
                                color = if (brand.isDark) {
                                    Color.White.copy(alpha = 0.82f)
                                } else {
                                    MaterialTheme.colorScheme.onSurfaceVariant
                                },
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(2.dp))

                Row(
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Button(
                        onClick = onExploreArchive,
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = MaterialTheme.colorScheme.primary,
                            contentColor = MaterialTheme.colorScheme.onPrimary
                        ),
                        elevation = ButtonDefaults.buttonElevation(defaultElevation = 2.dp),
                        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 11.dp),
                        modifier = Modifier.testTag("home_hero_explore_button")
                    ) {
                        Icon(
                            imageVector = Icons.Default.Explore,
                            contentDescription = null,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = "Explore Archive",
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.Bold
                        )
                    }

                    OutlinedButton(
                        onClick = onSurprisePick,
                        shape = RoundedCornerShape(14.dp),
                        border = BorderStroke(
                            1.dp,
                            if (brand.isDark) {
                                Color.White.copy(alpha = 0.28f)
                            } else {
                                brand.brandPrimary.copy(alpha = 0.42f)
                            }
                        ),
                        contentPadding = PaddingValues(horizontal = 14.dp, vertical = 11.dp),
                        modifier = Modifier.testTag("home_hero_surprise_button")
                    ) {
                        Icon(
                            imageVector = Icons.Default.Shuffle,
                            contentDescription = null,
                            tint = brand.brandPrimary,
                            modifier = Modifier.size(16.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = "Surprise Pick",
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.SemiBold,
                            color = if (brand.isDark) Color.White else MaterialTheme.colorScheme.onSurface
                        )
                    }
                }
            }
        }
    }
}

/**
 * Collector's cloth-bound hardcover book card for the Home "Essential Books" carousel.
 */
@Composable
fun HomeEditorialBookCard(
    book: CuratedHomeBook,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(20.dp),
        color = brand.cardSurfaceBottom,
        shadowElevation = if (brand.isDark) 0.dp else 3.dp,
        modifier = modifier
            .width(154.dp)
            .studioPressScale(0.96f)
            .testTag("home_curated_book_${book.id}")
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(brand.cardSurfaceBrush)
                .studioGlassBevel(cornerRadius = 20.dp, accentColor = book.foilAccentColor.copy(alpha = 0.6f))
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(192.dp)
                    .background(
                        brush = Brush.verticalGradient(
                            colors = listOf(book.coverTopColor, book.coverBottomColor)
                        )
                    )
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            brush = Brush.linearGradient(
                                colors = listOf(
                                    Color.White.copy(alpha = 0.10f),
                                    Color.Transparent,
                                    Color.Black.copy(alpha = 0.28f)
                                )
                            )
                        )
                )

                Box(
                    modifier = Modifier
                        .fillMaxHeight()
                        .width(14.dp)
                        .background(
                            brush = Brush.horizontalGradient(
                                colors = listOf(
                                    Color.Black.copy(alpha = 0.56f),
                                    Color.White.copy(alpha = 0.14f),
                                    Color.Black.copy(alpha = 0.24f),
                                    Color.Transparent
                                )
                            )
                        )
                )

                Canvas(modifier = Modifier.fillMaxSize()) {
                    val leftInset = 18.dp.toPx()
                    val inset = 8.dp.toPx()
                    drawRoundRect(
                        color = book.foilAccentColor.copy(alpha = 0.26f),
                        topLeft = Offset(leftInset, inset),
                        size = Size(size.width - leftInset - inset, size.height - inset * 2f),
                        cornerRadius = CornerRadius(8.dp.toPx(), 8.dp.toPx()),
                        style = Stroke(width = 0.9.dp.toPx())
                    )
                    drawCircle(
                        color = book.foilAccentColor.copy(alpha = 0.12f),
                        radius = size.minDimension * 0.38f,
                        center = Offset(size.width * 0.84f, size.height * 0.22f),
                        style = Stroke(width = 1.dp.toPx())
                    )
                    drawCircle(
                        color = book.foilAccentColor.copy(alpha = 0.06f),
                        radius = size.minDimension * 0.24f,
                        center = Offset(size.width * 0.84f, size.height * 0.22f)
                    )
                }

                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(start = 24.dp, end = 14.dp, top = 14.dp, bottom = 14.dp),
                    verticalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Surface(
                            shape = RoundedCornerShape(6.dp),
                            color = Color.Black.copy(alpha = 0.34f),
                            border = BorderStroke(0.75.dp, book.foilAccentColor.copy(alpha = 0.45f))
                        ) {
                            Text(
                                text = book.genre.uppercase(),
                                style = StudioTextStyles.monoPill,
                                fontSize = 8.5.sp,
                                color = book.foilAccentColor,
                                maxLines = 1,
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }

                        Icon(
                            imageVector = book.emblemIcon,
                            contentDescription = null,
                            tint = book.foilAccentColor.copy(alpha = 0.88f),
                            modifier = Modifier.size(15.dp)
                        )
                    }

                    Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        Box(
                            modifier = Modifier
                                .width(28.dp)
                                .height(2.dp)
                                .clip(RoundedCornerShape(2.dp))
                                .background(book.foilAccentColor.copy(alpha = 0.9f))
                        )
                        Text(
                            text = book.title,
                            style = StudioTextStyles.bookCoverTitle,
                            color = Color(0xFFFFFCF6),
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = book.author,
                            style = MaterialTheme.typography.labelSmall,
                            color = Color.White.copy(alpha = 0.78f),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = book.formatBadge,
                            style = StudioTextStyles.monoPill,
                            fontSize = 9.sp,
                            color = book.foilAccentColor.copy(alpha = 0.94f),
                            maxLines = 1
                        )
                        Text(
                            text = book.year,
                            style = StudioTextStyles.monoPill,
                            fontSize = 9.sp,
                            color = Color.White.copy(alpha = 0.66f),
                            maxLines = 1
                        )
                    }
                }
            }

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                Text(
                    text = book.title,
                    style = StudioTextStyles.cardHeading,
                    fontSize = 13.5.sp,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = book.author,
                    style = MaterialTheme.typography.bodySmall,
                    fontSize = 11.5.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

/**
 * Widescreen 16:9 Studio Cinema Spotlight card.
 */
@Composable
fun HomeEditorialCinemaCard(
    video: CuratedCinemaVideo,
    isResolving: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(20.dp),
        color = brand.cardSurfaceBottom,
        shadowElevation = if (brand.isDark) 0.dp else 3.dp,
        modifier = modifier
            .width(242.dp)
            .studioPressScale(0.97f)
            .testTag("home_curated_cinema_${video.id}")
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
                    .background(Color(0xFF0A0E17))
            ) {
                Image(
                    painter = painterResource(id = video.thumbnailRes),
                    contentDescription = video.title,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            brush = Brush.verticalGradient(
                                colors = listOf(
                                    Color.Black.copy(alpha = 0.24f),
                                    Color.Transparent,
                                    Color.Black.copy(alpha = 0.78f)
                                )
                            )
                        )
                )

                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = Color(0xE0F5B749),
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .padding(9.dp)
                ) {
                    Text(
                        text = "${video.qualityBadge} • ${video.categoryLabel.uppercase()}",
                        style = StudioTextStyles.monoPill,
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFF140F07),
                        modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp)
                    )
                }

                Surface(
                    shape = CircleShape,
                    color = Color(0xA6090D16),
                    border = BorderStroke(1.2.dp, Color(0xCCF5C869)),
                    modifier = Modifier
                        .align(Alignment.Center)
                        .size(44.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        if (isResolving) {
                            CircularProgressIndicator(
                                strokeWidth = 2.dp,
                                color = Color(0xFFF5B749),
                                modifier = Modifier.size(19.dp)
                            )
                        } else {
                            Icon(
                                imageVector = Icons.Default.PlayArrow,
                                contentDescription = "Play ${video.title}",
                                tint = Color.White,
                                modifier = Modifier.size(24.dp)
                            )
                        }
                    }
                }

                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = Color(0xE00A0E17),
                    border = BorderStroke(0.75.dp, Color.White.copy(alpha = 0.22f)),
                    modifier = Modifier
                        .align(Alignment.BottomEnd)
                        .padding(9.dp)
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Schedule,
                            contentDescription = null,
                            tint = Color(0xFFF5B749),
                            modifier = Modifier.size(11.dp)
                        )
                        Text(
                            text = video.duration,
                            style = StudioTextStyles.monoPill,
                            color = Color.White
                        )
                    }
                }
            }

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 13.dp, vertical = 11.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Text(
                    text = video.title,
                    style = StudioTextStyles.cardHeading,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = video.creator,
                        style = MaterialTheme.typography.bodySmall,
                        fontSize = 11.5.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = MaterialTheme.colorScheme.primary.copy(alpha = if (brand.isDark) 0.14f else 0.10f),
                        modifier = Modifier.padding(start = 6.dp)
                    ) {
                        Text(
                            text = video.year,
                            style = StudioTextStyles.monoPill,
                            fontSize = 9.5.sp,
                            color = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                        )
                    }
                }
            }
        }
    }
}

/**
 * Square Studio Audiobook / Old Time Radio Master Edition vinyl sleeve card.
 */
@Composable
fun HomeEditorialAudioCard(
    audio: CuratedHomeAudio,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(20.dp),
        color = brand.cardSurfaceBottom,
        shadowElevation = if (brand.isDark) 0.dp else 3.dp,
        modifier = modifier
            .width(170.dp)
            .studioPressScale(0.96f)
            .testTag("home_curated_audio_${audio.id}")
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(brand.cardSurfaceBrush)
                .studioGlassBevel(cornerRadius = 20.dp, accentColor = audio.accentColor.copy(alpha = 0.55f))
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(150.dp)
                    .background(
                        brush = Brush.linearGradient(
                            colors = listOf(audio.gradientStart, audio.gradientEnd)
                        )
                    )
            ) {
                Canvas(modifier = Modifier.fillMaxSize()) {
                    val center = Offset(size.width * 0.5f, size.height * 0.52f)
                    drawCircle(
                        brush = Brush.radialGradient(
                            colors = listOf(
                                audio.accentColor.copy(alpha = 0.24f),
                                Color.Transparent
                            ),
                            center = center,
                            radius = size.minDimension * 0.45f
                        ),
                        radius = size.minDimension * 0.45f,
                        center = center
                    )
                    listOf(0.24f, 0.35f, 0.46f, 0.57f).forEach { factor ->
                        drawCircle(
                            color = audio.accentColor.copy(alpha = 0.15f),
                            radius = size.minDimension * factor,
                            center = center,
                            style = Stroke(width = 0.9.dp.toPx())
                        )
                    }
                }

                Surface(
                    shape = RoundedCornerShape(7.dp),
                    color = Color.Black.copy(alpha = 0.38f),
                    border = BorderStroke(0.75.dp, audio.accentColor.copy(alpha = 0.48f)),
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .padding(9.dp)
                ) {
                    Text(
                        text = audio.category.uppercase(),
                        style = StudioTextStyles.monoPill,
                        fontSize = 8.5.sp,
                        color = audio.accentColor,
                        modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.5.dp)
                    )
                }

                Surface(
                    shape = CircleShape,
                    color = audio.accentColor.copy(alpha = 0.22f),
                    border = BorderStroke(1.3.dp, audio.accentColor.copy(alpha = 0.72f)),
                    modifier = Modifier
                        .align(Alignment.Center)
                        .size(54.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = audio.icon,
                            contentDescription = audio.title,
                            tint = Color.White,
                            modifier = Modifier.size(25.dp)
                        )
                    }
                }

                Surface(
                    shape = RoundedCornerShape(7.dp),
                    color = Color(0xDC090D16),
                    border = BorderStroke(0.75.dp, Color.White.copy(alpha = 0.18f)),
                    modifier = Modifier
                        .align(Alignment.BottomEnd)
                        .padding(9.dp)
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.5.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(3.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Schedule,
                            contentDescription = null,
                            tint = audio.accentColor,
                            modifier = Modifier.size(11.dp)
                        )
                        Text(
                            text = audio.duration,
                            style = StudioTextStyles.monoPill,
                            color = Color.White
                        )
                    }
                }
            }

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                Text(
                    text = audio.title,
                    style = StudioTextStyles.cardHeading,
                    fontSize = 13.5.sp,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = audio.narrator,
                    style = MaterialTheme.typography.bodySmall,
                    fontSize = 11.5.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

/**
 * 2-column grid of Curated Archive Vaults with ambient corner glow & glass bevel craftsmanship.
 */
@Composable
fun HomeVaultGridSection(
    vaults: List<CuratedHomeVault>,
    onVaultClick: (CuratedHomeVault) -> Unit,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(11.dp)
    ) {
        vaults.chunked(2).forEach { rowVaults ->
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(11.dp)
            ) {
                rowVaults.forEach { vault ->
                    HomeVaultCard(
                        vault = vault,
                        onClick = { onVaultClick(vault) },
                        modifier = Modifier.weight(1f)
                    )
                }
                if (rowVaults.size == 1) {
                    Spacer(modifier = Modifier.weight(1f))
                }
            }
        }
    }
}

@Composable
private fun HomeVaultCard(
    vault: CuratedHomeVault,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(20.dp),
        color = brand.cardSurfaceBottom,
        shadowElevation = if (brand.isDark) 0.dp else 3.dp,
        modifier = modifier
            .studioPressScale(0.96f)
            .testTag("home_vault_${vault.id}")
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(brand.cardSurfaceBrush)
                .studioCardCornerGlow(accentColor = vault.accentColor, isDark = brand.isDark)
                .studioGlassBevel(cornerRadius = 20.dp, accentColor = vault.accentColor)
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = vault.accentColor.copy(alpha = if (brand.isDark) 0.18f else 0.14f),
                    border = BorderStroke(0.9.dp, vault.accentColor.copy(alpha = 0.36f)),
                    modifier = Modifier.size(38.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = vault.icon,
                            contentDescription = vault.title,
                            tint = vault.accentColor,
                            modifier = Modifier.size(19.dp)
                        )
                    }
                }

                Surface(
                    shape = RoundedCornerShape(8.dp),
                    color = vault.accentColor.copy(alpha = if (brand.isDark) 0.16f else 0.12f)
                ) {
                    Text(
                        text = vault.countLabel.uppercase(),
                        style = StudioTextStyles.monoPill,
                        fontSize = 9.sp,
                        color = vault.accentColor,
                        modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp)
                    )
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    text = vault.title,
                    style = StudioTextStyles.cardHeading,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = vault.subtitle,
                    style = MaterialTheme.typography.bodySmall,
                    fontSize = 11.5.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

/**
 * Clean, beveled Recently Viewed card using cleaned studio titles and accent iconography.
 */
@Composable
fun HomeRecentlyViewedCompactCard(
    item: ArchiveItem,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    val cleanedTitle = cleanWatchVideoTitle(item.title)
    val cleanedCreator = cleanWatchCreatorName(item.creator)
    val mediaLower = item.mediatype.orEmpty().lowercase()
    val (icon, badgeLabel, accent) = when {
        mediaLower.contains("movie") || mediaLower.contains("video") ->
            Triple(Icons.Default.Movie, "VIDEO", Color(0xFFE05A47))
        mediaLower.contains("audio") || mediaLower.contains("etree") ->
            Triple(Icons.Default.Headphones, "AUDIO", Color(0xFF4BA3E3))
        mediaLower.contains("text") ->
            Triple(Icons.Default.MenuBook, "BOOK", Color(0xFFD99B38))
        else ->
            Triple(Icons.Default.History, "RECORD", MaterialTheme.colorScheme.primary)
    }

    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(18.dp),
        color = brand.cardSurfaceBottom,
        shadowElevation = if (brand.isDark) 0.dp else 3.dp,
        modifier = modifier
            .width(244.dp)
            .studioPressScale(0.97f)
            .testTag("home_recent_item_${item.identifier}")
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(brand.cardSurfaceBrush)
                .studioGlassBevel(cornerRadius = 18.dp, accentColor = accent.copy(alpha = 0.65f))
                .padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = accent.copy(alpha = if (brand.isDark) 0.18f else 0.13f),
                border = BorderStroke(0.9.dp, accent.copy(alpha = 0.35f)),
                modifier = Modifier.size(44.dp)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = icon,
                        contentDescription = badgeLabel,
                        tint = accent,
                        modifier = Modifier.size(21.dp)
                    )
                }
            }

            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(3.dp)
            ) {
                Text(
                    text = cleanedTitle,
                    style = StudioTextStyles.cardHeading,
                    fontSize = 13.5.sp,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = badgeLabel,
                        style = StudioTextStyles.monoPill,
                        fontSize = 9.sp,
                        color = accent
                    )
                    Text(
                        text = "• $cleanedCreator",
                        style = MaterialTheme.typography.bodySmall,
                        fontSize = 11.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
    }
}

/**
 * Bottom Studio Archive Gateway CTA inviting users to explore millions of live Internet Archive records.
 */
@Composable
fun HomeExploreArchiveFooterCard(
    onOpenSearch: () -> Unit,
    onOpenVideoHub: () -> Unit,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    Surface(
        shape = RoundedCornerShape(24.dp),
        color = brand.cardSurfaceBottom,
        shadowElevation = if (brand.isDark) 0.dp else 3.dp,
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp)
            .testTag("home_explore_archive_footer")
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(brand.cardSurfaceBrush)
                .studioCardCornerGlow(accentColor = brand.brandPrimary, isDark = brand.isDark)
                .studioGlassBevel(cornerRadius = 24.dp, accentColor = brand.brandPrimary)
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = brand.brandPrimary.copy(alpha = if (brand.isDark) 0.20f else 0.14f),
                    border = BorderStroke(1.dp, brand.brandPrimary.copy(alpha = 0.42f)),
                    modifier = Modifier.size(44.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = Icons.Default.Search,
                            contentDescription = null,
                            tint = brand.brandPrimary,
                            modifier = Modifier.size(22.dp)
                        )
                    }
                }
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    Text(
                        text = "GLOBAL ARCHIVE GATEWAY",
                        style = StudioTextStyles.eyebrow,
                        color = brand.brandPrimary
                    )
                    Text(
                        text = "Search Millions of Open Records",
                        style = StudioTextStyles.sectionHeading,
                        fontSize = 16.5.sp,
                        color = MaterialTheme.colorScheme.onSurface
                    )
                }
            }

            Text(
                text = "Dive directly into Internet Archive's worldwide library of free books, cinema, audiobooks, historical photography & vintage software.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                lineHeight = 18.sp
            )

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Button(
                    onClick = onOpenSearch,
                    shape = RoundedCornerShape(14.dp),
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 11.dp),
                    modifier = Modifier
                        .weight(1f)
                        .testTag("home_footer_search_button")
                ) {
                    Text(
                        text = "Open Search",
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.Bold
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Icon(
                        imageVector = Icons.AutoMirrored.Filled.ArrowForward,
                        contentDescription = null,
                        modifier = Modifier.size(15.dp)
                    )
                }

                OutlinedButton(
                    onClick = onOpenVideoHub,
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(1.dp, brand.brandPrimary.copy(alpha = 0.45f)),
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 11.dp),
                    modifier = Modifier
                        .weight(1f)
                        .testTag("home_footer_cinema_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.Movie,
                        contentDescription = null,
                        tint = brand.brandPrimary,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(modifier = Modifier.width(6.dp))
                    Text(
                        text = "Cinema Hub",
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
        }
    }
}
