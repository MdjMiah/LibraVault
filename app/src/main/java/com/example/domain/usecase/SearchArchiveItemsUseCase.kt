package com.example.domain.usecase

import com.example.domain.model.ArchiveItem
import com.example.domain.model.SearchQuery
import com.example.domain.repository.InternetArchiveRepository

class SearchArchiveItemsUseCase(
    private val repository: InternetArchiveRepository
) {
    suspend operator fun invoke(query: SearchQuery): Result<List<ArchiveItem>> {
        return repository.searchItems(query)
    }
}
