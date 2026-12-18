package com.example.presentation.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.RestartAlt
import androidx.compose.material.icons.filled.Tune
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SheetState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.domain.model.MediaTypeFilter
import com.example.domain.model.SearchQuery
import com.example.domain.model.SortOrder

private val quickLanguagePresets = listOf(
    "English" to "eng",
    "Bengali" to "ben",
    "Hindi" to "hin",
    "Arabic" to "ara",
    "French" to "fre",
    "Spanish" to "spa"
)

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun FilterBottomSheet(
    sheetState: SheetState,
    currentQuery: SearchQuery,
    onApply: (SearchQuery) -> Unit,
    onDismiss: () -> Unit
) {
    var selectedMediaType by remember(currentQuery) { mutableStateOf(currentQuery.mediaType) }
    var selectedSortOrder by remember(currentQuery) { mutableStateOf(currentQuery.sortOrder) }
    var yearText by remember(currentQuery) { mutableStateOf(currentQuery.year.orEmpty()) }
    var languageText by remember(currentQuery) { mutableStateOf(currentQuery.language.orEmpty()) }
    var creatorText by remember(currentQuery) { mutableStateOf(currentQuery.creator.orEmpty()) }
    var collectionText by remember(currentQuery) { mutableStateOf(currentQuery.collection.orEmpty()) }
    var subjectText by remember(currentQuery) { mutableStateOf(currentQuery.subject.orEmpty()) }

    val activeFilterCount = listOf(
        selectedMediaType != MediaTypeFilter.ALL,
        selectedSortOrder != SortOrder.RELEVANCE,
        yearText.isNotBlank(),
        languageText.isNotBlank(),
        creatorText.isNotBlank(),
        collectionText.isNotBlank(),
        subjectText.isNotBlank()
    ).count { it }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = MaterialTheme.colorScheme.surface,
        shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Surface(
                        shape = RoundedCornerShape(10.dp),
                        color = MaterialTheme.colorScheme.primary.copy(alpha = 0.14f)
                    ) {
                        Icon(
                            imageVector = Icons.Default.Tune,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.padding(8.dp).size(20.dp)
                        )
                    }
                    Column {
                        Text(
                            text = "Search Filters",
                            style = MaterialTheme.typography.titleLarge,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = if (activeFilterCount == 0) "Refine archive results" else "$activeFilterCount active filters",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }

            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

            // Media Type
            FilterSectionTitle("Media Type")
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                MediaTypeFilter.entries
                    .filter { it != MediaTypeFilter.COLLECTIONS }
                    .forEach { mediaType ->
                    val selected = selectedMediaType == mediaType
                    FilterChip(
                        selected = selected,
                        onClick = { selectedMediaType = mediaType },
                        label = { Text(mediaType.label) },
                        leadingIcon = if (selected) {
                            { Icon(Icons.Default.Check, contentDescription = null, modifier = Modifier.size(16.dp)) }
                        } else null,
                        shape = RoundedCornerShape(12.dp),
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = MaterialTheme.colorScheme.primaryContainer,
                            selectedLabelColor = MaterialTheme.colorScheme.onPrimaryContainer,
                            selectedLeadingIconColor = MaterialTheme.colorScheme.primary
                        )
                    )
                }
            }

            // Sort Order
            FilterSectionTitle("Sort Order")
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                SortOrder.entries.forEach { sort ->
                    val selected = selectedSortOrder == sort
                    FilterChip(
                        selected = selected,
                        onClick = { selectedSortOrder = sort },
                        label = { Text(sort.label) },
                        leadingIcon = if (selected) {
                            { Icon(Icons.Default.Check, contentDescription = null, modifier = Modifier.size(16.dp)) }
                        } else null,
                        shape = RoundedCornerShape(12.dp),
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = MaterialTheme.colorScheme.primaryContainer,
                            selectedLabelColor = MaterialTheme.colorScheme.onPrimaryContainer,
                            selectedLeadingIconColor = MaterialTheme.colorScheme.primary
                        )
                    )
                }
            }

            // Quick Language Presets
            FilterSectionTitle("Quick Language")
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                quickLanguagePresets.forEach { (label, code) ->
                    val selected = languageText.equals(code, ignoreCase = true)
                    FilterChip(
                        selected = selected,
                        onClick = {
                            languageText = if (selected) "" else code
                        },
                        label = { Text(label) },
                        shape = RoundedCornerShape(12.dp),
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = MaterialTheme.colorScheme.primaryContainer,
                            selectedLabelColor = MaterialTheme.colorScheme.onPrimaryContainer
                        )
                    )
                }
            }

            // Optional fields
            FilterSectionTitle("Refine By Metadata")

            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                OutlinedTextField(
                    value = yearText,
                    onValueChange = { yearText = it },
                    label = { Text("Year") },
                    placeholder = { Text("e.g. 1920") },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.weight(1f),
                    singleLine = true
                )

                OutlinedTextField(
                    value = languageText,
                    onValueChange = { languageText = it },
                    label = { Text("Language Code") },
                    placeholder = { Text("eng, ben…") },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.weight(1f),
                    singleLine = true
                )
            }

            OutlinedTextField(
                value = creatorText,
                onValueChange = { creatorText = it },
                label = { Text("Creator / Author") },
                placeholder = { Text("e.g. Rabindranath Tagore") },
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth(),
                singleLine = true
            )

            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                OutlinedTextField(
                    value = collectionText,
                    onValueChange = { collectionText = it },
                    label = { Text("Collection") },
                    placeholder = { Text("gutenberg") },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.weight(1f),
                    singleLine = true
                )

                OutlinedTextField(
                    value = subjectText,
                    onValueChange = { subjectText = it },
                    label = { Text("Subject") },
                    placeholder = { Text("fiction") },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.weight(1f),
                    singleLine = true
                )
            }

            Spacer(modifier = Modifier.height(4.dp))

            // Action Buttons
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                OutlinedButton(
                    onClick = {
                        selectedMediaType = MediaTypeFilter.ALL
                        selectedSortOrder = SortOrder.RELEVANCE
                        yearText = ""
                        languageText = ""
                        creatorText = ""
                        collectionText = ""
                        subjectText = ""
                    },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .weight(1f)
                        .height(48.dp)
                        .testTag("reset_filters_button")
                ) {
                    Icon(
                        imageVector = Icons.Default.RestartAlt,
                        contentDescription = null,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.size(6.dp))
                    Text("Reset")
                }

                Button(
                    onClick = {
                        val updated = currentQuery.copy(
                            mediaType = selectedMediaType,
                            sortOrder = selectedSortOrder,
                            year = yearText.trim().ifEmpty { null },
                            language = languageText.trim().ifEmpty { null },
                            creator = creatorText.trim().ifEmpty { null },
                            collection = collectionText.trim().ifEmpty { null },
                            subject = subjectText.trim().ifEmpty { null },
                            page = 1
                        )
                        onApply(updated)
                    },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier
                        .weight(1.4f)
                        .height(48.dp)
                        .testTag("apply_filters_button")
                ) {
                    Text(
                        text = if (activeFilterCount > 0) "Apply ($activeFilterCount)" else "Apply Filters",
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
        }
    }
}

@Composable
private fun FilterSectionTitle(title: String) {
    Text(
        text = title,
        style = MaterialTheme.typography.titleSmall,
        fontWeight = FontWeight.SemiBold,
        color = MaterialTheme.colorScheme.onSurface
    )
}
