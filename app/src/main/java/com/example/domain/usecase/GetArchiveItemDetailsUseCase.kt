package com.example.domain.usecase

import com.example.domain.model.ArchiveFile
import com.example.domain.model.ArchiveItem
import com.example.domain.repository.InternetArchiveRepository

class GetArchiveItemDetailsUseCase(
    private val repository: InternetArchiveRepository
) {
    fun peekMemoryCache(identifier: String): Pair<ArchiveItem, List<ArchiveFile>>? {
        return repository.getMemoryCachedItemDetails(identifier)
    }

    suspend fun getCached(identifier: String): Pair<ArchiveItem, List<ArchiveFile>>? {
        return repository.getCachedItemDetails(identifier)
    }

    suspend operator fun invoke(
        identifier: String,
        forceRefresh: Boolean = false
    ): Result<Pair<ArchiveItem, List<ArchiveFile>>> {
        return repository.getItemDetails(identifier, forceRefresh = forceRefresh)
    }

    fun getCachedRelated(identifier: String): List<ArchiveItem>? {
        return repository.getCachedRelatedItems(identifier)
    }

    fun cacheRelated(identifier: String, items: List<ArchiveItem>) {
        repository.cacheRelatedItems(identifier, items)
    }
}
