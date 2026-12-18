package com.example.presentation.components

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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Headphones
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.Terminal
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import android.graphics.Bitmap
import android.graphics.Color as AndroidColor
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.os.Build
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.IntSize
import coil.compose.AsyncImage
import coil.compose.AsyncImagePainter
import coil.request.ImageRequest
import com.example.presentation.player.cleanWatchCreatorName
import com.example.presentation.player.cleanWatchVideoTitle
import kotlin.math.abs

private data class ProceduralCoverPalette(
    val start: Color,
    val mid: Color,
    val end: Color,
    val accent: Color
)

private val bookCoverPalettes = listOf(
    ProceduralCoverPalette(Color(0xFF4A1D24), Color(0xFF311017), Color(0xFF1A090D), Color(0xFFF5C97B)), // Royal Burgundy & Gold
    ProceduralCoverPalette(Color(0xFF153B34), Color(0xFF0E2924), Color(0xFF071714), Color(0xFF7BE0C0)), // Antique Emerald & Jade
    ProceduralCoverPalette(Color(0xFF182F52), Color(0xFF10203B), Color(0xFF091324), Color(0xFF8CC4FF)), // Imperial Sapphire
    ProceduralCoverPalette(Color(0xFF4C3316), Color(0xFF33200D), Color(0xFF1D1207), Color(0xFFFFD485)), // Burnished Leather Amber
    ProceduralCoverPalette(Color(0xFF33214E), Color(0xFF221536), Color(0xFF130B20), Color(0xFFD2B4FF)), // Scholarly Plum
    ProceduralCoverPalette(Color(0xFF1F3842), Color(0xFF14252C), Color(0xFF0B1519), Color(0xFF8CE0F0))  // Archival Slate Teal
)

private val audioCoverPalettes = listOf(
    ProceduralCoverPalette(Color(0xFF0D4A3E), Color(0xFF0A2E28), Color(0xFF071A18), Color(0xFF4FD1A5)),
    ProceduralCoverPalette(Color(0xFF143C54), Color(0xFF0D2536), Color(0xFF081621), Color(0xFF68C9FF)),
    ProceduralCoverPalette(Color(0xFF2E1F4F), Color(0xFF1C1333), Color(0xFF0F0A1D), Color(0xFFC2A3FF)),
    ProceduralCoverPalette(Color(0xFF472A18), Color(0xFF2D190D), Color(0xFF180D07), Color(0xFFF5B749))
)

private val videoCoverPalettes = listOf(
    ProceduralCoverPalette(Color(0xFF4E1622), Color(0xFF2A0C14), Color(0xFF11070A), Color(0xFFFF6B7A)),
    ProceduralCoverPalette(Color(0xFF1E223B), Color(0xFF111426), Color(0xFF090B14), Color(0xFFF5B749)),
    ProceduralCoverPalette(Color(0xFF3C1C14), Color(0xFF24100C), Color(0xFF110806), Color(0xFFFF9B6A))
)

private val imageCoverPalettes = listOf(
    ProceduralCoverPalette(Color(0xFF362457), Color(0xFF23173A), Color(0xFF140D22), Color(0xFFC5AEFF)),
    ProceduralCoverPalette(Color(0xFF2B3A4E), Color(0xFF1B2635), Color(0xFF101721), Color(0xFFA7D3FF)),
    ProceduralCoverPalette(Color(0xFF4A3628), Color(0xFF302218), Color(0xFF1A120D), Color(0xFFFFD8A8))
)

private val softwareCoverPalettes = listOf(
    ProceduralCoverPalette(Color(0xFF0C2E45), Color(0xFF081D2D), Color(0xFF05111B), Color(0xFF53C8FF)),
    ProceduralCoverPalette(Color(0xFF132D38), Color(0xFF0C1D24), Color(0xFF071115), Color(0xFF63E6BE)),
    ProceduralCoverPalette(Color(0xFF1B2344), Color(0xFF11172E), Color(0xFF0A0D1C), Color(0xFF8EA8FF))
)

/**
 * Smart Archive.org cover image component that automatically renders a bespoke
 * procedural studio cover whenever an item's thumbnail is missing, fails to load,
 * or resolves to an Archive.org generic stub/not-found icon.
 */
@Composable
fun StudioItemCoverImage(
    item: com.example.domain.model.ArchiveItem,
    modifier: Modifier = Modifier,
    contentScale: ContentScale = ContentScale.Crop,
    preferProceduralOnTinyArchiveIcon: Boolean = true
) {
    StudioItemCoverImage(
        identifier = item.identifier,
        title = item.title,
        creator = item.creator,
        mediatype = item.mediatype,
        thumbnailUrl = item.thumbnailUrl,
        year = item.year ?: item.date,
        modifier = modifier,
        contentScale = contentScale,
        preferProceduralOnTinyArchiveIcon = preferProceduralOnTinyArchiveIcon
    )
}

@Composable
fun StudioItemCoverImage(
    identifier: String,
    title: String,
    creator: String?,
    mediatype: String?,
    thumbnailUrl: String,
    modifier: Modifier = Modifier,
    year: String? = null,
    contentScale: ContentScale = ContentScale.Crop,
    preferProceduralOnTinyArchiveIcon: Boolean = true
) {
    val context = LocalContext.current
    val isAudioType = remember(mediatype) {
        mediatype?.trim()?.lowercase() in listOf("audio", "etree", "sound", "audio_book", "podcasts", "music")
    }
    var useProceduralCover by remember(identifier, thumbnailUrl) {
        mutableStateOf(thumbnailUrl.isBlank())
    }
    var isLoading by remember(identifier, thumbnailUrl) {
        mutableStateOf(thumbnailUrl.isNotBlank())
    }

    val imageModel = remember(context, thumbnailUrl, isAudioType) {
        if (isAudioType) {
            ImageRequest.Builder(context)
                .data(thumbnailUrl)
                .allowHardware(false)
                .build()
        } else {
            thumbnailUrl
        }
    }

    Box(modifier = modifier) {
        if (useProceduralCover) {
            StudioProceduralCover(
                identifier = identifier,
                title = title,
                creator = creator,
                mediatype = mediatype,
                year = year,
                modifier = Modifier.fillMaxSize()
            )
        } else {
            // Subtle procedural underlay only while the remote Archive.org thumbnail is streaming in
            if (isLoading) {
                StudioProceduralCover(
                    identifier = identifier,
                    title = title,
                    creator = creator,
                    mediatype = mediatype,
                    year = year,
                    modifier = Modifier.fillMaxSize()
                )
            }

            AsyncImage(
                model = imageModel,
                contentDescription = title,
                contentScale = contentScale,
                onState = { state ->
                    when (state) {
                        is AsyncImagePainter.State.Error -> {
                            isLoading = false
                            useProceduralCover = true
                        }
                        is AsyncImagePainter.State.Success -> {
                            isLoading = false
                            val d = state.result.drawable
                            val w = d.intrinsicWidth
                            val h = d.intrinsicHeight
                            val isTinyArchiveStub = preferProceduralOnTinyArchiveIcon &&
                                (w in 1..48 || h in 1..48)
                            val isPlainAudioWaveform = preferProceduralOnTinyArchiveIcon &&
                                isAudioType &&
                                isArchiveMonochromeWaveform(d)
                            if (isTinyArchiveStub || isPlainAudioWaveform) {
                                useProceduralCover = true
                            }
                        }
                        is AsyncImagePainter.State.Empty -> {
                            // Initial state before Coil starts the request — never unmount AsyncImage here
                            isLoading = true
                        }
                        is AsyncImagePainter.State.Loading -> {
                            isLoading = true
                        }
                    }
                },
                modifier = Modifier.fillMaxSize()
            )
        }
    }
}

/**
 * Fast, crash-safe detector for Archive.org's auto-generated plain black-and-white
 * audio waveform thumbnails (`_spectrogram.png`): pure black top/bottom bars with
 * zero color saturation across a 5x5 interior sample grid.
 * Real LibriVox book covers & colored album artwork are always preserved.
 */
private fun isArchiveMonochromeWaveform(drawable: Drawable): Boolean {
    return try {
        val bmp = (drawable as? BitmapDrawable)?.bitmap ?: return false
        if (bmp.isRecycled) return false
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && bmp.config == Bitmap.Config.HARDWARE) {
            return false
        }
        val w = bmp.width
        val h = bmp.height
        if (w < 32 || h < 32) return false

        // 1. Check 6 top & bottom border points — Archive.org waveforms have solid black margins
        val borderPoints = arrayOf(
            2 to 2,
            (w / 2) to 2,
            (w - 3) to 2,
            2 to (h - 3),
            (w / 2) to (h - 3),
            (w - 3) to (h - 3)
        )
        var blackBorderCount = 0
        for ((x, y) in borderPoints) {
            val px = bmp.getPixel(x, y)
            if (AndroidColor.red(px) <= 24 && AndroidColor.green(px) <= 24 && AndroidColor.blue(px) <= 24) {
                blackBorderCount++
            }
        }
        if (blackBorderCount < 5) return false

        // 2. Sample a 5x5 grid: every pixel must be grayscale, and middle must have bright waveform peaks
        var hasBrightMidPixel = false
        for (gx in 1..5) {
            val x = (w * gx) / 6
            for (gy in 1..5) {
                val y = (h * gy) / 6
                val px = bmp.getPixel(x, y)
                val r = AndroidColor.red(px)
                val g = AndroidColor.green(px)
                val b = AndroidColor.blue(px)
                if (abs(r - g) > 10 || abs(g - b) > 10 || abs(r - b) > 10) {
                    return false
                }
                if (gy in 2..4 && r >= 130) {
                    hasBrightMidPixel = true
                }
            }
        }
        hasBrightMidPixel
    } catch (_: Exception) {
        false
    }
}

/**
 * Deterministic, native-rendered procedural cover artwork tailored per media type
 * and item metadata (title, creator, year, identifier hash).
 */
@Composable
fun StudioProceduralCover(
    identifier: String,
    title: String,
    creator: String?,
    mediatype: String?,
    year: String? = null,
    modifier: Modifier = Modifier
) {
    val type = mediatype?.trim()?.lowercase().orEmpty()
    val seed = (identifier.ifBlank { title }).hashCode() and 0x7FFFFFFF

    val palette = remember(type, seed) {
        val list = when (type) {
            "audio", "etree" -> audioCoverPalettes
            "movies", "video" -> videoCoverPalettes
            "image" -> imageCoverPalettes
            "software" -> softwareCoverPalettes
            else -> bookCoverPalettes
        }
        list[seed % list.size]
    }

    val cleanTitle = remember(title) { cleanWatchVideoTitle(title).ifBlank { "Archive Item" } }
    val cleanCreator = remember(creator) { creator?.let { cleanWatchCreatorName(it) }.orEmpty() }
    val shortYear = remember(year) { year?.take(4)?.takeIf { it.length == 4 && it.all(Char::isDigit) } }

    val icon: ImageVector = when (type) {
        "audio", "etree" -> Icons.Default.Headphones
        "movies", "video" -> Icons.Default.Movie
        "image" -> Icons.Default.Image
        "software" -> Icons.Default.Terminal
        else -> Icons.Default.MenuBook
    }

    val density = LocalDensity.current
    var measuredSize by remember { mutableStateOf(IntSize.Zero) }

    Box(
        modifier = modifier
            .onSizeChanged { measuredSize = it }
            .background(
                Brush.linearGradient(
                    colors = listOf(palette.start, palette.mid, palette.end)
                )
            )
    ) {
        val widthDp = with(density) { measuredSize.width.toDp() }
        val heightDp = with(density) { measuredSize.height.toDp() }
        val hasMeasured = measuredSize.width > 0 && measuredSize.height > 0
        val isCompact = !hasMeasured || widthDp < 105.dp || heightDp < 105.dp
        val isWide = hasMeasured && widthDp > heightDp * 1.18f
        val isExtraSmall = hasMeasured && widthDp < 80.dp

        // Per-format bespoke vector artwork layer
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height
            if (w < 2f || h < 2f) return@Canvas

            when (type) {
                "audio", "etree" -> {
                    val glowRadius = (maxOf(w, h) * 0.75f).coerceAtLeast(1f)
                    drawCircle(
                        brush = Brush.radialGradient(
                            colors = listOf(palette.accent.copy(alpha = 0.28f), Color.Transparent),
                            center = Offset(w * 0.72f, h * 0.28f),
                            radius = glowRadius
                        ),
                        radius = glowRadius,
                        center = Offset(w * 0.72f, h * 0.28f)
                    )
                    val ringCenter = Offset(w * 0.5f, h * 0.46f)
                    val baseR = minOf(w, h) * 0.24f
                    for (i in 1..3) {
                        drawCircle(
                            color = palette.accent.copy(alpha = 0.14f - i * 0.03f),
                            radius = (baseR + i * (minOf(w, h) * 0.09f)).coerceAtLeast(1f),
                            center = ringCenter,
                            style = Stroke(width = 1.2f)
                        )
                    }
                    // Subtle equalizer waveform strip near bottom
                    val bars = 11
                    val barW = (w / (bars * 2.2f)).coerceAtLeast(1f)
                    val startX = (w - bars * barW * 1.7f) / 2f
                    for (i in 0 until bars) {
                        val heightFactor = 0.28f + ((seed + i * 37) % 10) / 14f
                        val barH = (h * 0.18f * heightFactor).coerceAtLeast(1f)
                        drawRoundRect(
                            color = palette.accent.copy(alpha = 0.24f),
                            topLeft = Offset(startX + i * barW * 1.7f, h * 0.88f - barH),
                            size = Size(barW, barH),
                            cornerRadius = CornerRadius(barW / 2f, barW / 2f)
                        )
                    }
                }

                "movies", "video" -> {
                    val glowRadius = (maxOf(w, h) * 0.65f).coerceAtLeast(1f)
                    drawCircle(
                        brush = Brush.radialGradient(
                            colors = listOf(palette.accent.copy(alpha = 0.26f), Color.Transparent),
                            center = Offset(w * 0.5f, h * 0.42f),
                            radius = glowRadius
                        )
                    )
                    val holes = 7
                    val step = (w / holes).coerceAtLeast(2f)
                    val holeW = (step * 0.42f).coerceAtLeast(1f)
                    val holeH = (h * 0.065f).coerceIn(3f, 8f)
                    for (i in 0 until holes) {
                        val x = i * step + (step - holeW) / 2f
                        drawRoundRect(
                            color = Color.White.copy(alpha = 0.14f),
                            topLeft = Offset(x, h * 0.05f),
                            size = Size(holeW, holeH),
                            cornerRadius = CornerRadius(2f, 2f)
                        )
                        drawRoundRect(
                            color = Color.White.copy(alpha = 0.14f),
                            topLeft = Offset(x, (h - h * 0.05f - holeH).coerceAtLeast(0f)),
                            size = Size(holeW, holeH),
                            cornerRadius = CornerRadius(2f, 2f)
                        )
                    }
                }

                "software" -> {
                    val step = (minOf(w, h) / 6f).coerceAtLeast(8f)
                    var x = step
                    while (x < w) {
                        drawLine(
                            color = palette.accent.copy(alpha = 0.10f),
                            start = Offset(x, 0f),
                            end = Offset(x, h),
                            strokeWidth = 1f
                        )
                        x += step
                    }
                    var y = step
                    while (y < h) {
                        drawLine(
                            color = palette.accent.copy(alpha = 0.10f),
                            start = Offset(0f, y),
                            end = Offset(w, y),
                            strokeWidth = 1f
                        )
                        y += step
                    }
                    val glowRadius = (maxOf(w, h) * 0.7f).coerceAtLeast(1f)
                    drawCircle(
                        brush = Brush.radialGradient(
                            colors = listOf(palette.accent.copy(alpha = 0.24f), Color.Transparent),
                            center = Offset(w * 0.8f, h * 0.2f),
                            radius = glowRadius
                        )
                    )
                }

                "image" -> {
                    val pad = minOf(w, h) * 0.08f
                    drawRoundRect(
                        color = palette.accent.copy(alpha = 0.28f),
                        topLeft = Offset(pad, pad),
                        size = Size((w - pad * 2).coerceAtLeast(1f), (h - pad * 2).coerceAtLeast(1f)),
                        cornerRadius = CornerRadius(8f, 8f),
                        style = Stroke(width = 1.4f)
                    )
                    val glowRadius = (maxOf(w, h) * 0.65f).coerceAtLeast(1f)
                    drawCircle(
                        brush = Brush.radialGradient(
                            colors = listOf(palette.accent.copy(alpha = 0.25f), Color.Transparent),
                            center = Offset(w * 0.3f, h * 0.3f),
                            radius = glowRadius
                        )
                    )
                }

                else -> {
                    val spineX = (w * 0.11f).coerceAtLeast(1f)
                    drawRect(
                        brush = Brush.horizontalGradient(
                            colors = listOf(
                                Color.Black.copy(alpha = 0.38f),
                                Color.White.copy(alpha = 0.10f),
                                Color.Transparent
                            ),
                            startX = 0f,
                            endX = (spineX * 1.6f).coerceAtLeast(1f)
                        ),
                        size = Size((spineX * 1.6f).coerceAtLeast(1f), h)
                    )
                    drawLine(
                        color = palette.accent.copy(alpha = 0.26f),
                        start = Offset(spineX, 0f),
                        end = Offset(spineX, h),
                        strokeWidth = 1.2f
                    )
                    val inset = minOf(w, h) * 0.09f
                    drawRoundRect(
                        color = palette.accent.copy(alpha = 0.34f),
                        topLeft = Offset(spineX + inset * 0.65f, inset),
                        size = Size(
                            (w - spineX - inset * 1.65f).coerceAtLeast(1f),
                            (h - inset * 2f).coerceAtLeast(1f)
                        ),
                        cornerRadius = CornerRadius(6f, 6f),
                        style = Stroke(width = 1.3f)
                    )
                }
            }
        }

        // Typographic centerpiece tailored to card dimensions
        if (isCompact) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(horizontal = 7.dp, vertical = 7.dp),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Surface(
                    shape = CircleShape,
                    color = palette.accent.copy(alpha = 0.20f),
                    modifier = Modifier.size(if (isExtraSmall) 26.dp else 30.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = icon,
                            contentDescription = null,
                            tint = palette.accent,
                            modifier = Modifier.size(if (isExtraSmall) 14.dp else 16.dp)
                        )
                    }
                }
                Spacer(modifier = Modifier.height(5.dp))
                Text(
                    text = cleanTitle,
                    style = MaterialTheme.typography.labelSmall.copy(
                        fontFamily = if (type == "texts") FontFamily.Serif else FontFamily.Default,
                        fontSize = if (isExtraSmall) 9.sp else 10.sp,
                        lineHeight = if (isExtraSmall) 11.sp else 12.sp
                    ),
                    fontWeight = FontWeight.Bold,
                    color = Color.White.copy(alpha = 0.94f),
                    textAlign = TextAlign.Center,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }
        } else if (isWide) {
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = palette.accent.copy(alpha = 0.20f),
                    modifier = Modifier.size(44.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = icon,
                            contentDescription = null,
                            tint = palette.accent,
                            modifier = Modifier.size(22.dp)
                        )
                    }
                }
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(3.dp)
                ) {
                    Text(
                        text = cleanTitle,
                        style = MaterialTheme.typography.titleSmall.copy(
                            fontFamily = if (type == "texts") FontFamily.Serif else FontFamily.Default
                        ),
                        fontWeight = FontWeight.Bold,
                        color = Color.White.copy(alpha = 0.96f),
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                    if (cleanCreator.isNotBlank()) {
                        Text(
                            text = cleanCreator,
                            style = MaterialTheme.typography.labelSmall,
                            color = palette.accent.copy(alpha = 0.92f),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }
        } else {
            // Portrait book / large poster cover layout
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(start = 18.dp, end = 12.dp, top = 14.dp, bottom = 14.dp),
                verticalArrangement = Arrangement.SpaceBetween,
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Surface(
                    shape = CircleShape,
                    color = palette.accent.copy(alpha = 0.20f),
                    modifier = Modifier.size(34.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Icon(
                            imageVector = icon,
                            contentDescription = null,
                            tint = palette.accent,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }

                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = cleanTitle,
                        style = MaterialTheme.typography.titleSmall.copy(
                            fontFamily = if (type == "texts") FontFamily.Serif else FontFamily.Default,
                            lineHeight = 17.sp
                        ),
                        fontWeight = FontWeight.Bold,
                        color = Color.White.copy(alpha = 0.96f),
                        textAlign = TextAlign.Center,
                        maxLines = 3,
                        overflow = TextOverflow.Ellipsis
                    )
                    if (cleanCreator.isNotBlank()) {
                        Text(
                            text = cleanCreator,
                            style = MaterialTheme.typography.labelSmall,
                            color = palette.accent.copy(alpha = 0.90f),
                            textAlign = TextAlign.Center,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }

                if (shortYear != null) {
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = Color.Black.copy(alpha = 0.28f)
                    ) {
                        Text(
                            text = shortYear,
                            style = MaterialTheme.typography.labelSmall,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = palette.accent,
                            modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp)
                        )
                    }
                } else {
                    Spacer(modifier = Modifier.height(4.dp))
                }
            }
        }
    }
}
