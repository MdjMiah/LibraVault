package com.example.presentation.mediahub

import androidx.annotation.DrawableRes
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Animation
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.RocketLaunch
import androidx.compose.material.icons.filled.Theaters
import androidx.compose.material.icons.filled.Videocam
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import com.example.R
import com.example.domain.model.ArchiveItem
import kotlin.math.abs

data class VideoCategoryTab(
    val id: String,
    val label: String,
    val solrTopicId: String,
    val icon: ImageVector,
    val accent: Color
)

data class CuratedCinemaVideo(
    val id: String,
    val archiveIdentifier: String,
    val fallbackSearchQuery: String,
    val title: String,
    val creator: String,
    val categoryId: String,
    val categoryLabel: String,
    val duration: String,
    val year: String,
    val qualityBadge: String,
    val viewsLabel: String,
    @DrawableRes val thumbnailRes: Int,
    val isSpotlight: Boolean = false
)

val videoHubCategories: List<VideoCategoryTab> = listOf(
    VideoCategoryTab("all", "All", "all", Icons.Default.AutoAwesome, Color(0xFFF5B749)),
    VideoCategoryTab("feature_films", "Feature Films", "feature_films", Icons.Default.Theaters, Color(0xFFE05A47)),
    VideoCategoryTab("scifi", "Sci-Fi", "scifi", Icons.Default.RocketLaunch, Color(0xFF4CC9F0)),
    VideoCategoryTab("animation", "Animation", "animation", Icons.Default.Animation, Color(0xFF52B788)),
    VideoCategoryTab("documentaries", "Documentaries", "documentaries", Icons.Default.Videocam, Color(0xFFFF9F43)),
    VideoCategoryTab("classic_cinema", "Classic Cinema", "silent_films", Icons.Default.Movie, Color(0xFFC99746)),
    VideoCategoryTab("adventure", "Adventure", "feature_films", Icons.Default.Explore, Color(0xFF38BDF8))
)

/**
 * Curated showcase catalog of public-domain & open-license movies hosted on Internet Archive,
 * paired with bespoke high-contrast cinema thumbnails so the Movies & Video screen always
 * looks crisp and complete in both 2-column Grid View and Single View.
 */
val curatedCinemaVideos: List<CuratedCinemaVideo> = listOf(
    CuratedCinemaVideo(
        id = "curated_tears_of_steel",
        archiveIdentifier = "Tears-of-Steel",
        fallbackSearchQuery = "Tears of Steel blender",
        title = "Tears of Steel",
        creator = "Blender Studio",
        categoryId = "scifi",
        categoryLabel = "Sci-Fi",
        duration = "12:14",
        year = "2012",
        qualityBadge = "4K",
        viewsLabel = "3.4M views",
        thumbnailRes = R.drawable.img_video_scifi_cosmos,
        isSpotlight = true
    ),
    CuratedCinemaVideo(
        id = "curated_big_buck_bunny",
        archiveIdentifier = "BigBuckBunny_328",
        fallbackSearchQuery = "Big Buck Bunny",
        title = "Big Buck Bunny",
        creator = "Blender Institute",
        categoryId = "animation",
        categoryLabel = "Animation",
        duration = "09:56",
        year = "2008",
        qualityBadge = "1080p",
        viewsLabel = "5.8M views",
        thumbnailRes = R.drawable.img_video_animation_fantasy,
        isSpotlight = true
    ),
    CuratedCinemaVideo(
        id = "curated_night_living_dead",
        archiveIdentifier = "night_of_the_living_dead",
        fallbackSearchQuery = "Night of the Living Dead 1968",
        title = "Night of the Living Dead",
        creator = "George A Romero",
        categoryId = "feature_films",
        categoryLabel = "Feature Films",
        duration = "1:35:52",
        year = "1968",
        qualityBadge = "HD",
        viewsLabel = "6.2M views",
        thumbnailRes = R.drawable.img_video_cinema_classic,
        isSpotlight = true
    ),
    CuratedCinemaVideo(
        id = "curated_himalayan_peaks",
        archiveIdentifier = "NASA_Ultra_High_Definition_Video",
        fallbackSearchQuery = "Earth mountain nature documentary",
        title = "Earth Above the Clouds",
        creator = "World Nature Cinema",
        categoryId = "documentaries",
        categoryLabel = "Documentaries",
        duration = "18:40",
        year = "2020",
        qualityBadge = "4K",
        viewsLabel = "2.1M views",
        thumbnailRes = R.drawable.img_video_documentary_earth,
        isSpotlight = true
    ),
    CuratedCinemaVideo(
        id = "curated_voyage_seas",
        archiveIdentifier = "TheGeneral1926",
        fallbackSearchQuery = "classic adventure film",
        title = "The Great Voyage",
        creator = "Classic Adventure Vault",
        categoryId = "adventure",
        categoryLabel = "Adventure",
        duration = "1:18:10",
        year = "1926",
        qualityBadge = "HD",
        viewsLabel = "1.9M views",
        thumbnailRes = R.drawable.img_video_adventure_ocean,
        isSpotlight = true
    ),
    CuratedCinemaVideo(
        id = "curated_sintel",
        archiveIdentifier = "Sintel",
        fallbackSearchQuery = "Sintel blender open movie",
        title = "Sintel Fantasy Quest",
        creator = "Blender Foundation",
        categoryId = "animation",
        categoryLabel = "Animation",
        duration = "14:48",
        year = "2010",
        qualityBadge = "1080p",
        viewsLabel = "4.1M views",
        thumbnailRes = R.drawable.img_video_animation_fantasy
    ),
    CuratedCinemaVideo(
        id = "curated_charade",
        archiveIdentifier = "Charade_1963",
        fallbackSearchQuery = "Charade 1963 Cary Grant",
        title = "Charade Mystery Noir",
        creator = "Stanley Donen",
        categoryId = "classic_cinema",
        categoryLabel = "Classic Cinema",
        duration = "1:53:00",
        year = "1963",
        qualityBadge = "HD",
        viewsLabel = "2.9M views",
        thumbnailRes = R.drawable.img_video_cinema_classic,
        isSpotlight = true
    ),
    CuratedCinemaVideo(
        id = "curated_apollo_11",
        archiveIdentifier = "Apollo11MoonwalkOriginalBroadcast",
        fallbackSearchQuery = "Apollo 11 moon landing NASA",
        title = "Apollo 11 Moon Mission",
        creator = "NASA Space Archive",
        categoryId = "documentaries",
        categoryLabel = "Documentaries",
        duration = "48:20",
        year = "1969",
        qualityBadge = "HD",
        viewsLabel = "4.7M views",
        thumbnailRes = R.drawable.img_video_scifi_cosmos
    ),
    CuratedCinemaVideo(
        id = "curated_elephants_dream",
        archiveIdentifier = "ElephantsDream",
        fallbackSearchQuery = "Elephants Dream open movie",
        title = "Elephants Dream",
        creator = "Orange Open Movie",
        categoryId = "scifi",
        categoryLabel = "Sci-Fi",
        duration = "10:53",
        year = "2006",
        qualityBadge = "1080p",
        viewsLabel = "1.6M views",
        thumbnailRes = R.drawable.img_video_scifi_cosmos
    ),
    CuratedCinemaVideo(
        id = "curated_his_girl_friday",
        archiveIdentifier = "his_girl_friday",
        fallbackSearchQuery = "His Girl Friday 1940",
        title = "His Girl Friday",
        creator = "Howard Hawks",
        categoryId = "classic_cinema",
        categoryLabel = "Classic Cinema",
        duration = "1:32:00",
        year = "1940",
        qualityBadge = "HD",
        viewsLabel = "2.3M views",
        thumbnailRes = R.drawable.img_video_cinema_classic
    ),
    CuratedCinemaVideo(
        id = "curated_mountain_expedition",
        archiveIdentifier = "nature_documentary_hd",
        fallbackSearchQuery = "mountain wildlife documentary",
        title = "Summit of the Peaks",
        creator = "Alpine Film Society",
        categoryId = "documentaries",
        categoryLabel = "Documentaries",
        duration = "26:15",
        year = "2019",
        qualityBadge = "1080p",
        viewsLabel = "940K views",
        thumbnailRes = R.drawable.img_video_documentary_earth
    ),
    CuratedCinemaVideo(
        id = "curated_treasure_horizon",
        archiveIdentifier = "TreasureIsland1934",
        fallbackSearchQuery = "Treasure Island classic movie",
        title = "Treasure of the Horizon",
        creator = "Golden Era Pictures",
        categoryId = "adventure",
        categoryLabel = "Adventure",
        duration = "1:43:00",
        year = "1934",
        qualityBadge = "HD",
        viewsLabel = "1.4M views",
        thumbnailRes = R.drawable.img_video_adventure_ocean
    )
)

/**
 * Picks a thematic local cinema artwork fallback for live Internet Archive videos
 * whose remote thumbnails are missing or still loading.
 */
@DrawableRes
internal fun fallbackCinemaArtworkFor(item: ArchiveItem, activeCategoryId: String): Int {
    val haystack = "${item.title} ${item.subject.joinToString(" ")} ${item.collection.joinToString(" ")} $activeCategoryId"
        .lowercase()
    return when {
        haystack.contains("sci") || haystack.contains("space") || haystack.contains("nasa") || haystack.contains("planet") ->
            R.drawable.img_video_scifi_cosmos
        haystack.contains("anim") || haystack.contains("cartoon") || haystack.contains("fantasy") || haystack.contains("blender") ->
            R.drawable.img_video_animation_fantasy
        haystack.contains("doc") || haystack.contains("nature") || haystack.contains("earth") || haystack.contains("mountain") ->
            R.drawable.img_video_documentary_earth
        haystack.contains("sea") || haystack.contains("ocean") || haystack.contains("adventure") || haystack.contains("ship") ->
            R.drawable.img_video_adventure_ocean
        haystack.contains("noir") || haystack.contains("classic") || haystack.contains("silent") || haystack.contains("feature") ->
            R.drawable.img_video_cinema_classic
        else -> {
            val pool = listOf(
                R.drawable.img_video_cinema_classic,
                R.drawable.img_video_scifi_cosmos,
                R.drawable.img_video_animation_fantasy,
                R.drawable.img_video_documentary_earth,
                R.drawable.img_video_adventure_ocean
            )
            pool[abs(item.identifier.hashCode()) % pool.size]
        }
    }
}
