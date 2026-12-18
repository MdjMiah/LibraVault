package com.example

import android.content.Context
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import com.example.data.local.db.ArchiveDatabase
import com.example.data.local.entity.BookmarkEntity
import com.example.data.local.entity.HistoryEntity
import com.example.domain.model.MediaTypeFilter
import com.example.domain.model.SearchQuery
import com.example.domain.model.SortOrder
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class ExampleRobolectricTest {

    private lateinit var db: ArchiveDatabase

    @Before
    fun setupDb() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        db = Room.inMemoryDatabaseBuilder(context, ArchiveDatabase::class.java)
            .allowMainThreadQueries()
            .build()
    }

    @After
    fun tearDownDb() {
        db.close()
    }

    @Test
    fun `read string from context matches LibraVault`() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val appName = context.getString(R.string.app_name)
        assertEquals("LibraVault", appName)
    }

    @Test
    fun `test SearchQuery Solr query builder with filters`() {
        val query = SearchQuery(
            text = "Shakespeare",
            mediaType = MediaTypeFilter.BOOKS,
            year = "1623",
            creator = "William"
        )
        val solrQuery = query.buildSolrQuery()
        assertTrue(solrQuery.contains("Shakespeare"))
        assertTrue(solrQuery.contains("mediatype:(texts)"))
        assertTrue(solrQuery.contains("year:(1623)"))
        assertTrue(solrQuery.contains("creator:(William)"))
    }

    @Test
    fun `test SearchQuery with explicit Solr query is not corrupted`() {
        val query = SearchQuery(
            text = "collection:(gutenberg OR librivoxaudio) AND -mediatype:(collection)"
        )
        val solrQuery = query.buildSolrQuery()
        assertEquals("collection:(gutenberg OR librivoxaudio) AND -mediatype:(collection)", solrQuery)
    }

    @Test
    fun `test Room bookmark insert and retrieval`() = runBlocking {
        val bookmark = BookmarkEntity(
            identifier = "test_item_01",
            title = "Hamlet",
            creator = "William Shakespeare",
            mediatype = "texts",
            thumbnailUrl = "https://archive.org/services/img/test_item_01",
            itemUrl = "https://archive.org/details/test_item_01"
        )
        db.bookmarkDao().insertBookmark(bookmark)

        val isBookmarked = db.bookmarkDao().isBookmarked("test_item_01").first()
        assertTrue(isBookmarked)

        val all = db.bookmarkDao().getAllBookmarks().first()
        assertEquals(1, all.size)
        assertEquals("Hamlet", all[0].title)

        db.bookmarkDao().deleteBookmarkById("test_item_01")
        val isStillBookmarked = db.bookmarkDao().isBookmarked("test_item_01").first()
        assertFalse(isStillBookmarked)
    }

    @Test
    fun `test ArchiveMela light and dark color schemes configuration`() {
        val lightScheme = com.example.ui.theme.ArchiveMelaLightColorScheme
        val darkScheme = com.example.ui.theme.ArchiveMelaDarkColorScheme

        // Verify primary amber and secondary indigo branding
        assertEquals(com.example.ui.theme.ArchiveAmberPrimaryLight, lightScheme.primary)
        assertEquals(com.example.ui.theme.ArchiveAmberPrimaryDark, darkScheme.primary)
        assertEquals(com.example.ui.theme.ArchiveIndigoSecondaryLight, lightScheme.secondary)
        assertEquals(com.example.ui.theme.ArchiveIndigoSecondaryDark, darkScheme.secondary)

        // Verify parchment light background vs obsidian dark background
        assertEquals(com.example.ui.theme.ArchiveBackgroundLight, lightScheme.background)
        assertEquals(com.example.ui.theme.ArchiveBackgroundDark, darkScheme.background)
    }

    @Test
    fun `test FullscreenHelper findActivity and state toggling`() {
        val scenario = androidx.test.core.app.ActivityScenario.launch(MainActivity::class.java)
        scenario.onActivity { activity ->
            assertNotNull(activity)
            com.example.util.FullscreenHelper.enterFullscreen(activity)
            com.example.util.FullscreenHelper.exitFullscreen(activity)
            com.example.util.FullscreenHelper.setFullscreen(activity, true)
            com.example.util.FullscreenHelper.setFullscreen(activity, false)
        }
    }

    @Test
    fun `test ArchiveMapper correctly maps SearchDocDto to Domain ArchiveItem`() {
        val docDto = com.example.data.remote.dto.SearchDocDto(
            identifier = "test_doc_42",
            title = "Pride and Prejudice",
            creator = "Jane Austen",
            description = "A classic novel",
            date = "1813-01-28",
            year = "1813",
            publicdate = "2020-01-01",
            mediatype = "texts",
            downloads = 45000,
            collection = listOf("gutenberg", "americana"),
            subject = listOf("Romance", "Literature")
        )

        val item = com.example.data.mapper.ArchiveMapper.toDomain(dto = docDto, isBookmarked = true)

        assertEquals("test_doc_42", item.identifier)
        assertEquals("Pride and Prejudice", item.title)
        assertEquals("Jane Austen", item.creator)
        assertEquals("A classic novel", item.description)
        assertEquals("1813-01-28", item.date)
        assertEquals("1813", item.year)
        assertEquals("texts", item.mediatype)
        assertEquals(45000L, item.downloads)
        assertEquals(2, item.collection.size)
        assertEquals("gutenberg", item.collection[0])
        assertEquals(2, item.subject.size)
        assertTrue(item.isBookmarked)
        assertEquals("https://archive.org/services/img/test_doc_42", item.thumbnailUrl)
        assertEquals("https://archive.org/details/test_doc_42", item.itemUrl)
    }

    @Test
    fun `test ArchiveMapper correctly maps metadata and files with category classification`() {
        val metadataDto = com.example.data.remote.dto.ItemMetadataDto(
            identifier = "test_audio_item",
            title = "Beethoven Symphony No 5",
            creator = "Ludwig van Beethoven",
            description = "Classical masterwork",
            mediatype = "audio",
            downloads = 12500
        )

        val item = com.example.data.mapper.ArchiveMapper.toDomain(
            identifier = "test_audio_item",
            metadataDto = metadataDto,
            isBookmarked = false
        )
        assertEquals("test_audio_item", item.identifier)
        assertEquals("Beethoven Symphony No 5", item.title)
        assertFalse(item.isBookmarked)

        val fileDtoPdf = com.example.data.remote.dto.MetadataFileDto(
            name = "score.pdf",
            format = "Text PDF",
            size = 2048576,
            title = "Full Score"
        )
        val domainPdf = com.example.data.mapper.ArchiveMapper.toDomain("test_audio_item", fileDtoPdf)
        assertEquals(com.example.domain.model.FileCategory.DOCUMENTS, domainPdf.category)
        assertTrue(domainPdf.isPreviewablePdf)
        assertFalse(domainPdf.isPlayable)

        val fileDtoAudio = com.example.data.remote.dto.MetadataFileDto(
            name = "movement1.mp3",
            format = "VBR MP3",
            size = 8388608,
            title = "Allegro con brio"
        )
        val domainAudio = com.example.data.mapper.ArchiveMapper.toDomain("test_audio_item", fileDtoAudio)
        assertEquals(com.example.domain.model.FileCategory.AUDIO, domainAudio.category)
        assertTrue(domainAudio.isPlayable)
        assertFalse(domainAudio.isPreviewablePdf)
    }

    @Test
    fun `test core InternetArchiveConfig constants`() {
        assertEquals("https://archive.org/", com.example.core.InternetArchiveConfig.API_BASE_URL)
        assertEquals(24, com.example.core.InternetArchiveConfig.DEFAULT_PAGE_SIZE)
        assertEquals(400L, com.example.core.InternetArchiveConfig.SEARCH_DEBOUNCE_MS)
        assertEquals(24 * 60 * 60 * 1000L, com.example.core.InternetArchiveConfig.CACHE_DURATION)
    }

    @Test
    fun `test file grouping and audio priority`() {
        val files = listOf(
            com.example.domain.model.ArchiveFile(
                name = "track01_64kb.mp3",
                format = "64Kbps MP3",
                category = com.example.domain.model.FileCategory.AUDIO,
                url = "https://archive.org/download/test/track01_64kb.mp3"
            ),
            com.example.domain.model.ArchiveFile(
                name = "track01_vbr.mp3",
                format = "VBR MP3",
                category = com.example.domain.model.FileCategory.AUDIO,
                url = "https://archive.org/download/test/track01_vbr.mp3"
            ),
            com.example.domain.model.ArchiveFile(
                name = "track01.flac",
                format = "Flac",
                category = com.example.domain.model.FileCategory.AUDIO,
                url = "https://archive.org/download/test/track01.flac"
            ),
            com.example.domain.model.ArchiveFile(
                name = "test_meta.xml",
                format = "Metadata",
                category = com.example.domain.model.FileCategory.OTHER,
                url = "https://archive.org/download/test/test_meta.xml"
            )
        )

        // When mediatype is audio, filter to AUDIO only:
        val audioOnly = files.filter { it.category == com.example.domain.model.FileCategory.AUDIO }
        assertEquals(3, audioOnly.size)

        val groups = com.example.domain.model.ArchiveFileGrouper.groupFiles(audioOnly)
        assertEquals(1, groups.size)
        // VBR MP3 should be prioritized as the default file
        assertEquals("VBR MP3", groups.first().defaultFile.format)
        assertEquals(3, groups.first().variants.size)
    }
}
