package com.example.presentation.home

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalance
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.AutoStories
import androidx.compose.material.icons.filled.Castle
import androidx.compose.material.icons.filled.Headphones
import androidx.compose.material.icons.filled.HistoryEdu
import androidx.compose.material.icons.filled.LocalLibrary
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Movie
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material.icons.filled.Podcasts
import androidx.compose.material.icons.filled.Psychology
import androidx.compose.material.icons.filled.Radio
import androidx.compose.material.icons.filled.Science
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Terminal
import androidx.compose.material.icons.filled.Translate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import com.example.domain.model.MediaTypeFilter

data class CuratedHomeBook(
    val id: String,
    val archiveIdentifier: String,
    val title: String,
    val author: String,
    val genre: String,
    val year: String,
    val formatBadge: String,
    val coverTopColor: Color,
    val coverBottomColor: Color,
    val foilAccentColor: Color,
    val emblemIcon: ImageVector
)

data class CuratedHomeAudio(
    val id: String,
    val archiveIdentifier: String,
    val title: String,
    val narrator: String,
    val category: String,
    val duration: String,
    val gradientStart: Color,
    val gradientEnd: Color,
    val accentColor: Color,
    val icon: ImageVector
)

data class CuratedHomeVault(
    val id: String,
    val title: String,
    val subtitle: String,
    val countLabel: String,
    val mediaType: MediaTypeFilter,
    val topicQuery: String,
    val accentColor: Color,
    val icon: ImageVector
)

/**
 * Curated literary classics hosted on Internet Archive.
 * Styled with bespoke cloth-bound Studio hardcover art on the Home screen so users
 * never encounter broken scans or blank thumbnails before opening a book.
 */
val curatedHomeBooks: List<CuratedHomeBook> = listOf(
    CuratedHomeBook(
        id = "book_art_of_war",
        archiveIdentifier = "TheArtOfWar_201408",
        title = "The Art of War",
        author = "Sun Tzu",
        genre = "Strategy",
        year = "5th c. BC",
        formatBadge = "PDF • EPUB",
        coverTopColor = Color(0xFF5D1824),
        coverBottomColor = Color(0xFF24090E),
        foilAccentColor = Color(0xFFF5C869),
        emblemIcon = Icons.Default.Shield
    ),
    CuratedHomeBook(
        id = "book_gitanjali",
        archiveIdentifier = "gitanjali00tago",
        title = "Gitanjali",
        author = "Rabindranath Tagore",
        genre = "Poetry",
        year = "1913",
        formatBadge = "Classic Edition",
        coverTopColor = Color(0xFF7B3B10),
        coverBottomColor = Color(0xFF2D1408),
        foilAccentColor = Color(0xFFFFD685),
        emblemIcon = Icons.Default.HistoryEdu
    ),
    CuratedHomeBook(
        id = "book_sherlock_holmes",
        archiveIdentifier = "adventuresofsher00doylrich",
        title = "Sherlock Holmes",
        author = "Arthur Conan Doyle",
        genre = "Mystery",
        year = "1892",
        formatBadge = "Illustrated",
        coverTopColor = Color(0xFF172C4B),
        coverBottomColor = Color(0xFF0A1324),
        foilAccentColor = Color(0xFFE7B85D),
        emblemIcon = Icons.Default.Search
    ),
    CuratedHomeBook(
        id = "book_pride_prejudice",
        archiveIdentifier = "prideprejudice00aust",
        title = "Pride & Prejudice",
        author = "Jane Austen",
        genre = "Literature",
        year = "1813",
        formatBadge = "PDF • Text",
        coverTopColor = Color(0xFF154538),
        coverBottomColor = Color(0xFF082019),
        foilAccentColor = Color(0xFFF3D593),
        emblemIcon = Icons.Default.AutoStories
    ),
    CuratedHomeBook(
        id = "book_meditations",
        archiveIdentifier = "meditations00marc",
        title = "Meditations",
        author = "Marcus Aurelius",
        genre = "Philosophy",
        year = "180 AD",
        formatBadge = "Stoic Text",
        coverTopColor = Color(0xFF2F3545),
        coverBottomColor = Color(0xFF13161E),
        foilAccentColor = Color(0xFFD6B272),
        emblemIcon = Icons.Default.AccountBalance
    ),
    CuratedHomeBook(
        id = "book_alice_wonderland",
        archiveIdentifier = "alicesadventures00carr",
        title = "Alice in Wonderland",
        author = "Lewis Carroll",
        genre = "Fantasy",
        year = "1865",
        formatBadge = "Illustrated",
        coverTopColor = Color(0xFF422164),
        coverBottomColor = Color(0xFF1B0C2B),
        foilAccentColor = Color(0xFFF4B6D6),
        emblemIcon = Icons.Default.Castle
    ),
    CuratedHomeBook(
        id = "book_frankenstein",
        archiveIdentifier = "frankensteinormo00shel",
        title = "Frankenstein",
        author = "Mary Shelley",
        genre = "Classic Sci-Fi",
        year = "1818",
        formatBadge = "PDF • EPUB",
        coverTopColor = Color(0xFF143E4A),
        coverBottomColor = Color(0xFF071B22),
        foilAccentColor = Color(0xFF8BE2DC),
        emblemIcon = Icons.Default.Science
    ),
    CuratedHomeBook(
        id = "book_the_republic",
        archiveIdentifier = "therepublicofpla00plat",
        title = "The Republic",
        author = "Plato",
        genre = "Classics",
        year = "375 BC",
        formatBadge = "Complete",
        coverTopColor = Color(0xFF4E2335),
        coverBottomColor = Color(0xFF200C15),
        foilAccentColor = Color(0xFFF3C574),
        emblemIcon = Icons.Default.Psychology
    )
)

/**
 * Curated LibriVox audiobooks & historic Old Time Radio broadcasts hosted on Internet Archive.
 */
val curatedHomeAudio: List<CuratedHomeAudio> = listOf(
    CuratedHomeAudio(
        id = "audio_art_of_war",
        archiveIdentifier = "art_of_war_librivox",
        title = "The Art of War",
        narrator = "LibriVox Studio",
        category = "Audiobook",
        duration = "1h 12m",
        gradientStart = Color(0xFF6B2A14),
        gradientEnd = Color(0xFF1F110B),
        accentColor = Color(0xFFFFB84D),
        icon = Icons.Default.Headphones
    ),
    CuratedHomeAudio(
        id = "audio_sherlock",
        archiveIdentifier = "adventures_sherlock_holmes_rg_librivox",
        title = "Sherlock Holmes",
        narrator = "Ruth Golding • LibriVox",
        category = "Mystery",
        duration = "10h 15m",
        gradientStart = Color(0xFF15375E),
        gradientEnd = Color(0xFF091426),
        accentColor = Color(0xFF6CC4FF),
        icon = Icons.Default.Podcasts
    ),
    CuratedHomeAudio(
        id = "audio_war_of_worlds",
        archiveIdentifier = "OrsonWellesMrBruns",
        title = "War of the Worlds",
        narrator = "Orson Welles • 1938",
        category = "Radio Drama",
        duration = "58m",
        gradientStart = Color(0xFF5A1D3D),
        gradientEnd = Color(0xFF1E0A16),
        accentColor = Color(0xFFFF85B3),
        icon = Icons.Default.Radio
    ),
    CuratedHomeAudio(
        id = "audio_meditations",
        archiveIdentifier = "meditations_0710_librivox",
        title = "Meditations",
        narrator = "Marcus Aurelius Audio",
        category = "Philosophy",
        duration = "4h 40m",
        gradientStart = Color(0xFF184B43),
        gradientEnd = Color(0xFF091F1C),
        accentColor = Color(0xFF5EEAD4),
        icon = Icons.Default.Headphones
    ),
    CuratedHomeAudio(
        id = "audio_pride_prejudice",
        archiveIdentifier = "pride_and_prejudice_librivox",
        title = "Pride & Prejudice",
        narrator = "Karen Savage • LibriVox",
        category = "Literature",
        duration = "11h 35m",
        gradientStart = Color(0xFF3E296B),
        gradientEnd = Color(0xFF160E29),
        accentColor = Color(0xFFC4A7FF),
        icon = Icons.Default.AutoAwesome
    ),
    CuratedHomeAudio(
        id = "audio_alice",
        archiveIdentifier = "alice_in_wonderland_librivox",
        title = "Alice's Adventures",
        narrator = "LibriVox Cast",
        category = "Fantasy",
        duration = "2h 48m",
        gradientStart = Color(0xFF1E4259),
        gradientEnd = Color(0xFF0B1924),
        accentColor = Color(0xFF7DD3FC),
        icon = Icons.Default.Headphones
    )
)

/**
 * Curated Archive vaults providing structured 1-tap gateways into Internet Archive's best collections.
 */
val curatedHomeVaults: List<CuratedHomeVault> = listOf(
    CuratedHomeVault(
        id = "vault_gutenberg",
        title = "Project Gutenberg",
        subtitle = "World literature & classics",
        countLabel = "70K+ Books",
        mediaType = MediaTypeFilter.BOOKS,
        topicQuery = "collection:(gutenberg)",
        accentColor = Color(0xFFD99B38),
        icon = Icons.Default.MenuBook
    ),
    CuratedHomeVault(
        id = "vault_bangla",
        title = "Bangla Heritage",
        subtitle = "Novels, poetry & essays",
        countLabel = "Bangla",
        mediaType = MediaTypeFilter.BOOKS,
        topicQuery = "language:(ben OR bengali)",
        accentColor = Color(0xFF2EA87E),
        icon = Icons.Default.Translate
    ),
    CuratedHomeVault(
        id = "vault_librivox",
        title = "LibriVox Studio",
        subtitle = "Free public audiobooks",
        countLabel = "18K+ Audio",
        mediaType = MediaTypeFilter.AUDIO,
        topicQuery = "collection:(librivoxaudio)",
        accentColor = Color(0xFF4BA3E3),
        icon = Icons.Default.Headphones
    ),
    CuratedHomeVault(
        id = "vault_cinema",
        title = "Classic Cinema",
        subtitle = "Feature & silent films",
        countLabel = "HD Films",
        mediaType = MediaTypeFilter.VIDEO,
        topicQuery = "collection:(feature_films)",
        accentColor = Color(0xFFE05A47),
        icon = Icons.Default.Movie
    ),
    CuratedHomeVault(
        id = "vault_gallery",
        title = "NASA & Museum Art",
        subtitle = "Space & fine art archive",
        countLabel = "Gallery",
        mediaType = MediaTypeFilter.IMAGES,
        topicQuery = "collection:(NASA-Image-Gallery OR metropolitanmuseumofart-gallery)",
        accentColor = Color(0xFFA86CE8),
        icon = Icons.Default.Palette
    ),
    CuratedHomeVault(
        id = "vault_arcade",
        title = "Internet Arcade",
        subtitle = "Historic retro software",
        countLabel = "Retro",
        mediaType = MediaTypeFilter.SOFTWARE,
        topicQuery = "collection:(internetarcade)",
        accentColor = Color(0xFFF08C3E),
        icon = Icons.Default.Terminal
    )
)

/**
 * Curated surprise identifiers so "Surprise Pick" always opens a high-quality record.
 */
val curatedSurpriseIdentifiers: List<String> =
    curatedHomeBooks.map { it.archiveIdentifier } +
        curatedHomeAudio.map { it.archiveIdentifier } +
        listOf("Tears-of-Steel", "BigBuckBunny_328", "night_of_the_living_dead", "Charade_1963")
