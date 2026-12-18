package com.example.presentation.mediahub

import androidx.annotation.StringRes
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Android
import androidx.compose.material.icons.filled.Animation
import androidx.compose.material.icons.filled.Audiotrack
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.AutoStories
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.Code
import androidx.compose.material.icons.filled.Computer
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.Headphones
import androidx.compose.material.icons.filled.HistoryEdu
import androidx.compose.material.icons.filled.Image
import androidx.compose.material.icons.filled.Map
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.MusicNote
import androidx.compose.material.icons.filled.Museum
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material.icons.filled.Podcasts
import androidx.compose.material.icons.filled.Public
import androidx.compose.material.icons.filled.Radio
import androidx.compose.material.icons.filled.RocketLaunch
import androidx.compose.material.icons.filled.Science
import androidx.compose.material.icons.filled.SportsEsports
import androidx.compose.material.icons.filled.Terminal
import androidx.compose.material.icons.filled.Theaters
import androidx.compose.material.icons.filled.Translate
import androidx.compose.material.icons.filled.Tv
import androidx.compose.material.icons.filled.Videocam
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import com.example.R
import com.example.domain.model.MediaTypeFilter
import com.example.ui.theme.MediaAudioAccent
import com.example.ui.theme.MediaImageAccent
import com.example.ui.theme.MediaSoftwareAccent
import com.example.ui.theme.MediaTextAccent
import com.example.ui.theme.MediaVideoAccent

data class MediaHubTopic(
    val id: String,
    val label: String,
    @StringRes val labelRes: Int? = null,
    val solrClause: String,
    val icon: ImageVector
)

data class MediaHubConfig(
    val mediaType: MediaTypeFilter,
    @StringRes val titleRes: Int,
    @StringRes val subtitleRes: Int,
    val icon: ImageVector,
    val accentColor: Color,
    val defaultGridView: Boolean,
    val allowedApiMediaTypes: Set<String>,
    val topics: List<MediaHubTopic>,
    val defaultTopicId: String = "all"
) {
    fun matchesMediaType(rawMediaType: String?): Boolean {
        val normalized = rawMediaType?.trim()?.lowercase() ?: return false
        return normalized in allowedApiMediaTypes
    }
}

private val BooksHubConfig = MediaHubConfig(
    mediaType = MediaTypeFilter.BOOKS,
    titleRes = R.string.hub_books_title,
    subtitleRes = R.string.hub_books_sub,
    icon = Icons.Default.MenuBook,
    accentColor = MediaTextAccent,
    defaultGridView = true,
    allowedApiMediaTypes = setOf("texts"),
    topics = listOf(
        MediaHubTopic("all", "All", R.string.hub_topic_all, "", Icons.Default.AutoAwesome),
        MediaHubTopic("bangla", "Bangla", null, "language:(ben OR bengali)", Icons.Default.Translate),
        MediaHubTopic("gutenberg", "Gutenberg", null, "collection:(gutenberg)", Icons.Default.AutoStories),
        MediaHubTopic("novels", "Classic Novels", null, "subject:(fiction) AND collection:(gutenberg)", Icons.Default.MenuBook),
        MediaHubTopic("science", "Science", null, "subject:(science)", Icons.Default.Science),
        MediaHubTopic("comics", "Comics", null, "collection:(comics)", Icons.Default.Palette),
        MediaHubTopic("poetry", "Poetry", null, "subject:(poetry)", Icons.Default.HistoryEdu),
        MediaHubTopic("history", "History", null, "subject:(history)", Icons.Default.Public),
        MediaHubTopic("programming", "Programming", null, "subject:(computer OR programming)", Icons.Default.Code)
    )
)

private val AudioHubConfig = MediaHubConfig(
    mediaType = MediaTypeFilter.AUDIO,
    titleRes = R.string.hub_audio_title,
    subtitleRes = R.string.hub_audio_sub,
    icon = Icons.Default.Headphones,
    accentColor = MediaAudioAccent,
    defaultGridView = false,
    allowedApiMediaTypes = setOf("audio"),
    defaultTopicId = "librivox",
    topics = listOf(
        MediaHubTopic("all", "All", R.string.hub_topic_all, "", Icons.Default.AutoAwesome),
        MediaHubTopic("librivox", "LibriVox", null, "collection:(librivoxaudio)", Icons.Default.Headphones),
        MediaHubTopic("old_radio", "Old Time Radio", null, "collection:(oldtimeradio)", Icons.Default.Radio),
        MediaHubTopic("music", "Music", null, "collection:(etree OR audio_music)", Icons.Default.MusicNote),
        MediaHubTopic("podcasts", "Podcasts", null, "collection:(podcasts)", Icons.Default.Podcasts),
        MediaHubTopic("bangla_audio", "Bangla Audio", null, "language:(ben OR bengali)", Icons.Default.Translate),
        MediaHubTopic("lectures", "Lectures", null, "subject:(lecture OR speech)", Icons.Default.Audiotrack)
    )
)

private val VideoHubConfig = MediaHubConfig(
    mediaType = MediaTypeFilter.VIDEO,
    titleRes = R.string.hub_video_title,
    subtitleRes = R.string.hub_video_sub,
    icon = Icons.Default.Movie,
    accentColor = MediaVideoAccent,
    defaultGridView = true,
    allowedApiMediaTypes = setOf("movies", "video"),
    topics = listOf(
        MediaHubTopic("all", "All", R.string.hub_topic_all, "", Icons.Default.AutoAwesome),
        MediaHubTopic("feature_films", "Feature Films", null, "collection:(feature_films)", Icons.Default.Theaters),
        MediaHubTopic("documentaries", "Documentaries", null, "subject:(documentary)", Icons.Default.Videocam),
        MediaHubTopic("animation", "Animation", null, "collection:(animationandcartoons)", Icons.Default.Animation),
        MediaHubTopic("silent_films", "Silent Films", null, "collection:(silent_films)", Icons.Default.Movie),
        MediaHubTopic("scifi", "Sci-Fi", null, "collection:(SciFi_Horror)", Icons.Default.RocketLaunch),
        MediaHubTopic("classic_tv", "Classic TV", null, "collection:(classic_tv)", Icons.Default.Tv)
    )
)

private val ImagesHubConfig = MediaHubConfig(
    mediaType = MediaTypeFilter.IMAGES,
    titleRes = R.string.hub_images_title,
    subtitleRes = R.string.hub_images_sub,
    icon = Icons.Default.Image,
    accentColor = MediaImageAccent,
    defaultGridView = true,
    allowedApiMediaTypes = setOf("image"),
    topics = listOf(
        MediaHubTopic("all", "All", R.string.hub_topic_all, "", Icons.Default.AutoAwesome),
        MediaHubTopic("met_gallery", "Art Museum", null, "collection:(metropolitanmuseumofart-gallery)", Icons.Default.Museum),
        MediaHubTopic("historical", "Historical", null, "subject:(history OR historical)", Icons.Default.Public),
        MediaHubTopic("maps", "Maps", null, "subject:(maps OR cartography)", Icons.Default.Map),
        MediaHubTopic("photography", "Photography", null, "subject:(photography OR photographs)", Icons.Default.CameraAlt),
        MediaHubTopic("posters", "Vintage Art", null, "subject:(poster OR illustration)", Icons.Default.Palette),
        MediaHubTopic("space", "NASA & Space", null, "collection:(nasa) OR subject:(space)", Icons.Default.RocketLaunch)
    )
)

private val SoftwareHubConfig = MediaHubConfig(
    mediaType = MediaTypeFilter.SOFTWARE,
    titleRes = R.string.hub_software_title,
    subtitleRes = R.string.hub_software_sub,
    icon = Icons.Default.Android,
    accentColor = MediaSoftwareAccent,
    defaultGridView = false,
    allowedApiMediaTypes = setOf("software"),
    defaultTopicId = "all",
    topics = listOf(
        MediaHubTopic("all", "All APKs", R.string.hub_topic_all, "collection:(apkarchive)", Icons.Default.Android),
        MediaHubTopic("games", "Games", null, "collection:(apkarchive) AND (game OR games)", Icons.Default.SportsEsports),
        MediaHubTopic("tools", "Utilities", null, "collection:(apkarchive) AND (tool OR utility OR launcher OR browser)", Icons.Default.Code),
        MediaHubTopic("media", "Media & Player", null, "collection:(apkarchive) AND (player OR music OR video OR camera)", Icons.Default.Movie),
        MediaHubTopic("education", "Education", null, "collection:(apkarchive) AND (book OR dictionary OR education OR study)", Icons.Default.MenuBook),
        MediaHubTopic("open_source", "Open Source", null, "collection:(apkarchive) AND (fdroid OR open source OR foss)", Icons.Default.Description)
    )
)

val dedicatedMediaHubConfigs: List<MediaHubConfig> = listOf(
    BooksHubConfig,
    AudioHubConfig,
    VideoHubConfig,
    ImagesHubConfig,
    SoftwareHubConfig
)

fun getMediaHubConfig(mediaType: MediaTypeFilter): MediaHubConfig {
    return when (mediaType) {
        MediaTypeFilter.BOOKS -> BooksHubConfig
        MediaTypeFilter.AUDIO -> AudioHubConfig
        MediaTypeFilter.VIDEO -> VideoHubConfig
        MediaTypeFilter.IMAGES -> ImagesHubConfig
        MediaTypeFilter.SOFTWARE -> SoftwareHubConfig
        else -> BooksHubConfig
    }
}

fun parseDedicatedMediaType(raw: String?): MediaTypeFilter {
    return when (raw?.trim()?.uppercase()) {
        "BOOKS", "TEXTS" -> MediaTypeFilter.BOOKS
        "AUDIO" -> MediaTypeFilter.AUDIO
        "VIDEO", "MOVIES" -> MediaTypeFilter.VIDEO
        "IMAGES", "IMAGE" -> MediaTypeFilter.IMAGES
        "SOFTWARE" -> MediaTypeFilter.SOFTWARE
        else -> MediaTypeFilter.BOOKS
    }
}
