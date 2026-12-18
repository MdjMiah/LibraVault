package com.example.presentation.player

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.OpenInBrowser
import androidx.compose.material.icons.filled.RateReview
import androidx.compose.material.icons.filled.Speed
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.domain.model.ArchiveFile
import com.example.domain.model.ArchiveItem
import com.example.domain.model.ArchiveReview
import com.example.ui.theme.LocalStudioBrand
import java.util.Locale

private val ReviewStarGold = Color(0xFFF5B749)

/**
 * Expandable Description & Video Metadata Card displayed beneath the action pills on the Watch Page.
 * Cleanly reveals stripped description text, year/language/license chips, and topic tags on tap.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun WatchDescriptionCard(
    item: ArchiveItem,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    val primaryText = MaterialTheme.colorScheme.onSurface
    val secondaryText = MaterialTheme.colorScheme.onSurfaceVariant
    val accent = brand.brandPrimary
    val accentHighlight = if (brand.isDark) Color(0xFFFFD97D) else brand.brandPrimary

    var expanded by remember(item.identifier) { mutableStateOf(false) }

    val cleanedDescription = remember(item.description) {
        item.description
            ?.replace(Regex("<br\\s*/?>", RegexOption.IGNORE_CASE), "\n")
            ?.replace(Regex("<[^>]*>"), " ")
            ?.replace("&nbsp;", " ")
            ?.replace("&amp;", "&")
            ?.replace("&quot;", "\"")
            ?.replace("&#39;", "'")
            ?.replace(Regex("[ \\t]+"), " ")
            ?.replace(Regex("\\n{3,}"), "\n\n")
            ?.trim()
            ?.takeIf { it.isNotBlank() }
    }

    val yearText = remember(item.year, item.date) {
        item.year?.takeIf { it.isNotBlank() }
            ?: item.date?.take(4)?.takeIf { it.length == 4 && it.all(Char::isDigit) }
    }

    val languageText = remember(item.language) {
        item.language?.trim()?.takeIf { it.isNotBlank() }?.let { raw ->
            when (raw.lowercase(Locale.US)) {
                "eng", "en" -> "English"
                "ben", "bn" -> "Bengali"
                "hin", "hi" -> "Hindi"
                "spa", "es" -> "Spanish"
                "fre", "fra", "fr" -> "French"
                "ger", "deu", "de" -> "German"
                "ara", "ar" -> "Arabic"
                "jpn", "ja" -> "Japanese"
                else -> raw.replaceFirstChar { it.uppercase() }.take(18)
            }
        }
    }

    val licenseText = remember(item.rights, item.licenseUrl) {
        val url = item.licenseUrl.orEmpty().lowercase(Locale.US)
        when {
            url.contains("publicdomain") || url.contains("/zero/") -> "Public Domain"
            url.contains("creativecommons.org/licenses/by") -> "Creative Commons"
            !item.rights.isNullOrBlank() -> item.rights.take(28)
            else -> null
        }
    }

    val metaPills = remember(yearText, languageText, licenseText) {
        listOfNotNull(yearText, languageText, licenseText)
    }

    val cleanSubjects = remember(item.subject) {
        item.subject
            .map { cleanWatchVideoTitle(it).trim() }
            .filter { it.length in 2..28 }
            .distinctBy { it.lowercase(Locale.US) }
            .take(8)
    }

    if (cleanedDescription == null && metaPills.isEmpty() && cleanSubjects.isEmpty()) return

    Surface(
        shape = RoundedCornerShape(16.dp),
        color = brand.cardSurfaceBottom,
        border = BorderStroke(1.dp, brand.cardBorderColor),
        shadowElevation = if (brand.isDark) 0.dp else 1.5.dp,
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp)
            .animateContentSize(
                animationSpec = spring(
                    dampingRatio = Spring.DampingRatioNoBouncy,
                    stiffness = Spring.StiffnessMediumLow
                )
            )
            .testTag("watch_description_card")
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clickable { expanded = !expanded }
                .padding(horizontal = 14.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            // Header row: Metadata pills + Expand toggle
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    modifier = Modifier.weight(1f),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(
                        text = "Description",
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.Bold,
                        color = primaryText
                    )
                    if (metaPills.isNotEmpty()) {
                        Text(
                            text = "• ${metaPills.take(2).joinToString(" • ")}",
                            style = MaterialTheme.typography.labelSmall,
                            color = secondaryText,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    Text(
                        text = if (expanded) "Less" else "More",
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = FontWeight.Bold,
                        color = accentHighlight
                    )
                    Icon(
                        imageVector = if (expanded) Icons.Default.ExpandLess else Icons.Default.ExpandMore,
                        contentDescription = if (expanded) "Collapse description" else "Expand description",
                        tint = accentHighlight,
                        modifier = Modifier.size(18.dp)
                    )
                }
            }

            // Description text preview / full
            if (cleanedDescription != null) {
                Text(
                    text = cleanedDescription,
                    style = MaterialTheme.typography.bodySmall,
                    color = secondaryText,
                    lineHeight = 18.sp,
                    maxLines = if (expanded) 24 else 2,
                    overflow = TextOverflow.Ellipsis
                )
            }

            // Expanded Metadata & Subject Tags
            AnimatedVisibility(visible = expanded) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = 4.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    if (metaPills.isNotEmpty()) {
                        HorizontalDivider(color = brand.cardBorderColor.copy(alpha = 0.7f))
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            metaPills.forEach { badge ->
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = accent.copy(alpha = if (brand.isDark) 0.14f else 0.10f),
                                    border = BorderStroke(0.75.dp, accent.copy(alpha = 0.30f))
                                ) {
                                    Text(
                                        text = badge,
                                        style = MaterialTheme.typography.labelSmall,
                                        fontWeight = FontWeight.SemiBold,
                                        color = accentHighlight,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                    )
                                }
                            }
                        }
                    }

                    if (cleanSubjects.isNotEmpty()) {
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            cleanSubjects.forEach { tag ->
                                Surface(
                                    shape = RoundedCornerShape(8.dp),
                                    color = MaterialTheme.colorScheme.surfaceVariant.copy(
                                        alpha = if (brand.isDark) 0.38f else 0.65f
                                    )
                                ) {
                                    Text(
                                        text = "#$tag",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = primaryText,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

/**
 * Compact Archive.org Community Reviews preview & expandable card.
 * Displays real reviews parsed directly from Internet Archive's /metadata/{id} API.
 */
@Composable
internal fun WatchArchiveReviewsCard(
    reviews: List<ArchiveReview>,
    onOpenOnArchive: (() -> Unit)? = null,
    modifier: Modifier = Modifier
) {
    val brand = LocalStudioBrand.current
    val primaryText = MaterialTheme.colorScheme.onSurface
    val secondaryText = MaterialTheme.colorScheme.onSurfaceVariant
    val accent = brand.brandPrimary
    val accentHighlight = if (brand.isDark) Color(0xFFFFD97D) else brand.brandPrimary

    var expanded by remember(reviews) { mutableStateOf(false) }

    val averageStars = remember(reviews) {
        val rated = reviews.mapNotNull { it.stars }
        if (rated.isEmpty()) null else rated.average()
    }

    Surface(
        shape = RoundedCornerShape(16.dp),
        color = brand.cardSurfaceBottom,
        border = BorderStroke(1.dp, brand.cardBorderColor),
        shadowElevation = if (brand.isDark) 0.dp else 1.5.dp,
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp)
            .animateContentSize(
                animationSpec = spring(
                    dampingRatio = Spring.DampingRatioNoBouncy,
                    stiffness = Spring.StiffnessMediumLow
                )
            )
            .testTag("watch_reviews_card")
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .then(
                    if (reviews.isNotEmpty()) Modifier.clickable { expanded = !expanded }
                    else Modifier
                )
                .padding(horizontal = 14.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(7.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Icon(
                        imageVector = Icons.Default.RateReview,
                        contentDescription = null,
                        tint = accentHighlight,
                        modifier = Modifier.size(16.dp)
                    )
                    Text(
                        text = "Archive Reviews",
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.Bold,
                        color = primaryText
                    )
                    if (reviews.isNotEmpty()) {
                        Surface(
                            shape = RoundedCornerShape(50),
                            color = MaterialTheme.colorScheme.surfaceVariant.copy(
                                alpha = if (brand.isDark) 0.45f else 0.72f
                            )
                        ) {
                            Text(
                                text = "${reviews.size}",
                                style = MaterialTheme.typography.labelSmall,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = secondaryText,
                                modifier = Modifier.padding(horizontal = 7.dp, vertical = 2.dp)
                            )
                        }
                    }
                    if (averageStars != null) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(2.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Star,
                                contentDescription = "Average rating",
                                tint = ReviewStarGold,
                                modifier = Modifier.size(13.dp)
                            )
                            Text(
                                text = String.format(Locale.US, "%.1f", averageStars),
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.Bold,
                                color = ReviewStarGold
                            )
                        }
                    }
                }

                if (reviews.isNotEmpty()) {
                    Icon(
                        imageVector = if (expanded) Icons.Default.ExpandLess else Icons.Default.ExpandMore,
                        contentDescription = if (expanded) "Collapse reviews" else "Expand reviews",
                        tint = secondaryText,
                        modifier = Modifier.size(18.dp)
                    )
                }
            }

            if (reviews.isEmpty()) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = "No community reviews on Archive.org yet.",
                        style = MaterialTheme.typography.bodySmall,
                        color = secondaryText,
                        modifier = Modifier.weight(1f)
                    )
                    if (onOpenOnArchive != null) {
                        Surface(
                            onClick = onOpenOnArchive,
                            shape = RoundedCornerShape(50),
                            color = accent.copy(alpha = if (brand.isDark) 0.14f else 0.10f),
                            border = BorderStroke(0.8.dp, accent.copy(alpha = 0.36f)),
                            modifier = Modifier.minimumInteractiveComponentSize()
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.OpenInBrowser,
                                    contentDescription = "Open on Archive.org",
                                    tint = accentHighlight,
                                    modifier = Modifier.size(13.dp)
                                )
                                Text(
                                    text = "Archive",
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.Bold,
                                    color = accentHighlight
                                )
                            }
                        }
                    }
                }
            } else {
                val visibleReviews = if (expanded) reviews.take(6) else reviews.take(1)
                visibleReviews.forEachIndexed { idx, review ->
                    if (idx > 0) {
                        HorizontalDivider(
                            color = brand.cardBorderColor.copy(alpha = 0.65f),
                            modifier = Modifier.padding(vertical = 2.dp)
                        )
                    }
                    ArchiveReviewRow(
                        review = review,
                        compact = !expanded
                    )
                }

                if (expanded && reviews.size > 6 && onOpenOnArchive != null) {
                    Surface(
                        onClick = onOpenOnArchive,
                        shape = RoundedCornerShape(10.dp),
                        color = accent.copy(alpha = if (brand.isDark) 0.14f else 0.10f),
                        border = BorderStroke(0.8.dp, accent.copy(alpha = 0.35f)),
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 48.dp)
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.Center
                        ) {
                            Icon(
                                imageVector = Icons.Default.OpenInBrowser,
                                contentDescription = null,
                                tint = accentHighlight,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = "Read all ${reviews.size} reviews on archive.org",
                                style = MaterialTheme.typography.labelMedium,
                                fontWeight = FontWeight.Bold,
                                color = accentHighlight
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ArchiveReviewRow(
    review: ArchiveReview,
    compact: Boolean
) {
    val primaryText = MaterialTheme.colorScheme.onSurface
    val secondaryText = MaterialTheme.colorScheme.onSurfaceVariant
    val avatarColors = remember(review.reviewer) { creatorAvatarColors(review.reviewer) }
    val initials = remember(review.reviewer) { extractCreatorInitials(review.reviewer) }

    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalAlignment = Alignment.Top
    ) {
        Box(
            modifier = Modifier
                .size(28.dp)
                .clip(CircleShape)
                .background(Brush.linearGradient(avatarColors)),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = initials,
                style = MaterialTheme.typography.labelSmall,
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                color = Color.White
            )
        }

        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(3.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Text(
                    text = review.reviewer,
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.SemiBold,
                    color = primaryText,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f, fill = false)
                )
                if (review.stars != null) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        repeat(review.stars) {
                            Icon(
                                imageVector = Icons.Default.Star,
                                contentDescription = null,
                                tint = ReviewStarGold,
                                modifier = Modifier.size(11.dp)
                            )
                        }
                    }
                }
                if (!compact && !review.date.isNullOrBlank()) {
                    Text(
                        text = review.date,
                        style = MaterialTheme.typography.labelSmall,
                        fontSize = 10.sp,
                        color = secondaryText
                    )
                }
            }

            if (!compact && !review.title.isNullOrBlank() && review.title != review.body) {
                Text(
                    text = review.title,
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.Bold,
                    color = primaryText,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }

            Text(
                text = review.body,
                style = MaterialTheme.typography.bodySmall,
                color = secondaryText,
                lineHeight = 17.sp,
                maxLines = if (compact) 2 else 8,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

/**
 * Resolves a human-friendly quality & format label for an Archive.org video file.
 * Example: "720p • MP4", "360p • MPEG4", "OGV", "WEBM".
 */
internal fun formatVideoQualityLabel(file: ArchiveFile): String {
    val ext = file.name.substringAfterLast('.', "").uppercase(Locale.US)
        .takeIf { it.isNotBlank() && it.length <= 5 }
        ?: "VIDEO"

    val heightLabel = file.height?.let { h ->
        when {
            h >= 2160 -> "4K"
            h >= 1440 -> "1440p"
            h >= 1080 -> "1080p"
            h >= 720 -> "720p"
            h >= 480 -> "480p"
            h >= 360 -> "360p"
            else -> "${h}p"
        }
    } ?: Regex("(2160p|1440p|1080p|720p|540p|480p|360p|240p)", RegexOption.IGNORE_CASE)
        .find("${file.name} ${file.format.orEmpty()}")
        ?.groupValues?.get(1)
        ?.lowercase(Locale.US)

    return when {
        heightLabel != null -> "$heightLabel • $ext"
        !file.format.isNullOrBlank() -> {
            val cleanFormat = file.format
                .replace("MPEG4", "MP4", ignoreCase = true)
                .replace("h.264", "H.264", ignoreCase = true)
                .take(22)
            cleanFormat
        }
        else -> ext
    }
}

/**
 * Builds crisp, YouTube-minimal single-line quality labels for the in-player floating menu
 * (e.g., "720p", "480p", "360p"; disambiguates with format like "480p · MP4" only when needed).
 */
private fun buildInPlayerQualityLabels(options: List<ArchiveFile>): List<Pair<ArchiveFile, String>> {
    val rawBases = options.map { file ->
        val heightTag = file.height?.let { h ->
            when {
                h >= 2160 -> "4K"
                h >= 1440 -> "1440p"
                h >= 1080 -> "1080p"
                h >= 720 -> "720p"
                h >= 480 -> "480p"
                h >= 360 -> "360p"
                else -> "${h}p"
            }
        } ?: Regex("(2160p|1440p|1080p|720p|540p|480p|360p|240p)", RegexOption.IGNORE_CASE)
            .find("${file.name} ${file.format.orEmpty()}")
            ?.groupValues?.get(1)
            ?.lowercase(Locale.US)

        val ext = file.name.substringAfterLast('.', "").uppercase(Locale.US)
            .takeIf { it.isNotBlank() && it.length <= 4 }
            ?: "VIDEO"

        val base = heightTag ?: file.format
            ?.replace("MPEG4", "MP4", ignoreCase = true)
            ?.replace("h.264", "H.264", ignoreCase = true)
            ?.take(14)
            ?: ext

        Triple(file, base, ext)
    }

    val baseCounts = rawBases.groupingBy { it.second }.eachCount()
    return rawBases.map { (file, base, ext) ->
        val label = if ((baseCounts[base] ?: 0) > 1 && !base.contains(ext, ignoreCase = true)) {
            "$base · $ext"
        } else {
            base
        }
        file to label
    }
}

private enum class PlayerSettingsMenuPage {
    ROOT, QUALITY, SPEED
}

private val PlayerSpeedOptions = listOf(0.5f, 0.75f, 1.0f, 1.25f, 1.5f, 1.75f, 2.0f)

private fun formatInPlayerSpeedLabel(speed: Float): String {
    return when {
        kotlin.math.abs(speed - 1.0f) < 0.01f -> "Normal"
        speed == speed.toInt().toFloat() -> "${speed.toInt()}.0x"
        else -> "${speed}x"
    }
}

/**
 * Clean, YouTube-style floating Settings overlay anchored directly inside the video player
 * above the Settings gear icon — consolidates Quality and Playback Speed cleanly in one menu.
 */
@Composable
internal fun InPlayerSettingsOverlay(
    qualityOptions: List<ArchiveFile>,
    activeUrl: String,
    currentResolutionLabel: String?,
    playbackSpeed: Float,
    isLandscapeFullscreen: Boolean,
    onSelectQuality: (ArchiveFile) -> Unit,
    onSelectSpeed: (Float) -> Unit,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier
) {
    val labeledOptions = remember(qualityOptions) { buildInPlayerQualityLabels(qualityOptions) }
    val activeQualitySummary = remember(labeledOptions, activeUrl, currentResolutionLabel) {
        labeledOptions.firstOrNull { it.first.url == activeUrl }?.second
            ?: currentResolutionLabel?.ifBlank { null }
            ?: "Auto"
    }
    val activeSpeedSummary = remember(playbackSpeed) { formatInPlayerSpeedLabel(playbackSpeed) }
    var currentPage by remember { mutableStateOf(PlayerSettingsMenuPage.ROOT) }

    Box(
        modifier = modifier
            .fillMaxSize()
            .clickable(
                indication = null,
                interactionSource = remember { MutableInteractionSource() },
                onClick = onDismiss
            )
            .testTag("video_settings_overlay")
    ) {
        Surface(
            shape = RoundedCornerShape(14.dp),
            color = Color(0xEB0E131D),
            border = BorderStroke(1.dp, Color.White.copy(alpha = 0.16f)),
            shadowElevation = 10.dp,
            modifier = Modifier
                .align(Alignment.BottomEnd)
                .padding(
                    end = if (isLandscapeFullscreen) 22.dp else 10.dp,
                    bottom = if (isLandscapeFullscreen) 62.dp else 46.dp
                )
                .widthIn(min = 186.dp, max = 224.dp)
                .animateContentSize(
                    animationSpec = spring(
                        dampingRatio = Spring.DampingRatioNoBouncy,
                        stiffness = Spring.StiffnessMedium
                    )
                )
                .clickable(
                    indication = null,
                    interactionSource = remember { MutableInteractionSource() },
                    onClick = { /* consume tap inside card */ }
                )
        ) {
            Column(modifier = Modifier.padding(vertical = 4.dp)) {
                when (currentPage) {
                    PlayerSettingsMenuPage.ROOT -> {
                        // 1. Quality Entry
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 48.dp)
                                .clickable { currentPage = PlayerSettingsMenuPage.QUALITY }
                                .padding(horizontal = 13.dp)
                                .testTag("video_settings_quality_row"),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Tune,
                                contentDescription = null,
                                tint = Color.White.copy(alpha = 0.88f),
                                modifier = Modifier.size(17.dp)
                            )
                            Text(
                                text = "Quality",
                                style = MaterialTheme.typography.labelMedium,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = Color.White,
                                modifier = Modifier.weight(1f)
                            )
                            Text(
                                text = activeQualitySummary,
                                style = MaterialTheme.typography.labelSmall,
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color(0xFFFFD97D),
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.KeyboardArrowRight,
                                contentDescription = "Open quality options",
                                tint = Color.White.copy(alpha = 0.58f),
                                modifier = Modifier.size(16.dp)
                            )
                        }

                        HorizontalDivider(color = Color.White.copy(alpha = 0.09f))

                        // 2. Speed Entry
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 48.dp)
                                .clickable { currentPage = PlayerSettingsMenuPage.SPEED }
                                .padding(horizontal = 13.dp)
                                .testTag("video_settings_speed_row"),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Default.Speed,
                                contentDescription = null,
                                tint = Color.White.copy(alpha = 0.88f),
                                modifier = Modifier.size(17.dp)
                            )
                            Text(
                                text = "Speed",
                                style = MaterialTheme.typography.labelMedium,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = Color.White,
                                modifier = Modifier.weight(1f)
                            )
                            Text(
                                text = activeSpeedSummary,
                                style = MaterialTheme.typography.labelSmall,
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (kotlin.math.abs(playbackSpeed - 1.0f) > 0.01f) {
                                    Color(0xFFFFD97D)
                                } else {
                                    Color.White.copy(alpha = 0.72f)
                                },
                                maxLines = 1
                            )
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.KeyboardArrowRight,
                                contentDescription = "Open speed options",
                                tint = Color.White.copy(alpha = 0.58f),
                                modifier = Modifier.size(16.dp)
                            )
                        }
                    }

                    PlayerSettingsMenuPage.QUALITY -> {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 48.dp)
                                .clickable { currentPage = PlayerSettingsMenuPage.ROOT }
                                .padding(horizontal = 11.dp)
                                .testTag("video_settings_back_button"),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                                contentDescription = "Back to settings",
                                tint = Color.White.copy(alpha = 0.82f),
                                modifier = Modifier.size(16.dp)
                            )
                            Text(
                                text = "Quality",
                                style = MaterialTheme.typography.labelMedium,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color.White.copy(alpha = 0.90f)
                            )
                        }
                        HorizontalDivider(color = Color.White.copy(alpha = 0.10f))

                        Column(
                            modifier = Modifier
                                .heightIn(max = if (isLandscapeFullscreen) 200.dp else 128.dp)
                                .verticalScroll(rememberScrollState())
                        ) {
                            if (labeledOptions.isEmpty()) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .heightIn(min = 48.dp)
                                        .clickable(onClick = onDismiss)
                                        .padding(horizontal = 12.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.Check,
                                        contentDescription = "Active quality",
                                        tint = ReviewStarGold,
                                        modifier = Modifier.size(15.dp)
                                    )
                                    Text(
                                        text = currentResolutionLabel?.ifBlank { "Auto" } ?: "Auto",
                                        style = MaterialTheme.typography.labelMedium,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = Color(0xFFFFD97D),
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            } else {
                                labeledOptions.forEachIndexed { index, (file, label) ->
                                    val isSelected = file.url == activeUrl
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .heightIn(min = 48.dp)
                                            .background(
                                                if (isSelected) ReviewStarGold.copy(alpha = 0.14f)
                                                else Color.Transparent
                                            )
                                            .clickable {
                                                onSelectQuality(file)
                                                onDismiss()
                                            }
                                            .padding(horizontal = 12.dp)
                                            .testTag("video_quality_option_$index"),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                                    ) {
                                        if (isSelected) {
                                            Icon(
                                                imageVector = Icons.Default.Check,
                                                contentDescription = "Selected quality",
                                                tint = ReviewStarGold,
                                                modifier = Modifier.size(15.dp)
                                            )
                                        } else {
                                            Spacer(modifier = Modifier.width(15.dp))
                                        }
                                        Text(
                                            text = label,
                                            style = MaterialTheme.typography.labelMedium,
                                            fontSize = 13.sp,
                                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                            color = if (isSelected) Color(0xFFFFD97D) else Color.White.copy(alpha = 0.92f),
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                }
                            }
                        }
                    }

                    PlayerSettingsMenuPage.SPEED -> {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .heightIn(min = 48.dp)
                                .clickable { currentPage = PlayerSettingsMenuPage.ROOT }
                                .padding(horizontal = 11.dp)
                                .testTag("video_settings_back_button"),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(
                                imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                                contentDescription = "Back to settings",
                                tint = Color.White.copy(alpha = 0.82f),
                                modifier = Modifier.size(16.dp)
                            )
                            Text(
                                text = "Speed",
                                style = MaterialTheme.typography.labelMedium,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color.White.copy(alpha = 0.90f)
                            )
                        }
                        HorizontalDivider(color = Color.White.copy(alpha = 0.10f))

                        Column(
                            modifier = Modifier
                                .heightIn(max = if (isLandscapeFullscreen) 200.dp else 128.dp)
                                .verticalScroll(rememberScrollState())
                        ) {
                            PlayerSpeedOptions.forEachIndexed { index, spd ->
                                val isSelected = kotlin.math.abs(spd - playbackSpeed) < 0.01f
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .heightIn(min = 48.dp)
                                        .background(
                                            if (isSelected) ReviewStarGold.copy(alpha = 0.14f)
                                            else Color.Transparent
                                        )
                                        .clickable {
                                            onSelectSpeed(spd)
                                            onDismiss()
                                        }
                                        .padding(horizontal = 12.dp)
                                        .testTag("video_speed_option_$index"),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    if (isSelected) {
                                        Icon(
                                            imageVector = Icons.Default.Check,
                                            contentDescription = "Selected speed",
                                            tint = ReviewStarGold,
                                            modifier = Modifier.size(15.dp)
                                        )
                                    } else {
                                        Spacer(modifier = Modifier.width(15.dp))
                                    }
                                    Text(
                                        text = formatInPlayerSpeedLabel(spd),
                                        style = MaterialTheme.typography.labelMedium,
                                        fontSize = 13.sp,
                                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                        color = if (isSelected) Color(0xFFFFD97D) else Color.White.copy(alpha = 0.92f),
                                        maxLines = 1
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
