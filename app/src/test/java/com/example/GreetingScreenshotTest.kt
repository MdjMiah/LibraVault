package com.example

import androidx.compose.foundation.layout.padding
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.unit.dp
import com.example.domain.model.ArchiveItem
import com.example.presentation.components.ArchiveItemCard
import com.example.ui.theme.ArchiveMelaTheme
import com.github.takahirom.roborazzi.RobolectricDeviceQualifiers
import com.github.takahirom.roborazzi.captureRoboImage
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = RobolectricDeviceQualifiers.Pixel8, sdk = [36])
class GreetingScreenshotTest {

    @get:Rule val composeTestRule = createComposeRule()

    @Test
    fun archiveItemCard_screenshot() {
        val testItem = ArchiveItem(
            identifier = "first_folio_1623",
            title = "Mr. William Shakespeares Comedies, Histories, & Tragedies",
            creator = "William Shakespeare",
            mediatype = "texts",
            date = "1623-01-01",
            downloads = 45200,
            thumbnailUrl = "https://archive.org/services/img/first_folio_1623",
            itemUrl = "https://archive.org/details/first_folio_1623",
            isBookmarked = true
        )

        composeTestRule.setContent {
            ArchiveMelaTheme {
                ArchiveItemCard(
                    item = testItem,
                    onClick = {},
                    onBookmarkToggle = {},
                    modifier = Modifier.padding(16.dp)
                )
            }
        }

        composeTestRule.onRoot().captureRoboImage(filePath = "src/test/screenshots/archive_item_card.png")
    }
}
