package com.example

import android.app.Application
import com.example.core.config.AppSettingsRepository
import com.example.core.util.DownloadHelper
import com.example.data.local.db.ArchiveDatabase
import com.example.data.remote.NetworkModule
import com.example.data.repository.InternetArchiveRepositoryImpl
import com.example.data.repository.PdfReaderRepository
import com.example.data.repository.ReadingGoalRepository
import com.example.data.repository.SearchHistoryRepository
import com.example.domain.repository.InternetArchiveRepository
import com.example.domain.usecase.BookmarkUseCases
import com.example.domain.usecase.GetArchiveItemDetailsUseCase
import com.example.domain.usecase.HistoryUseCases
import com.example.domain.usecase.SearchArchiveItemsUseCase

class ArchiveMelaApplication : Application() {

    lateinit var database: ArchiveDatabase
        private set

    lateinit var settingsRepository: AppSettingsRepository
        private set

    lateinit var repository: InternetArchiveRepository
        private set

    lateinit var readingGoalRepository: ReadingGoalRepository
        private set

    lateinit var pdfReaderRepository: PdfReaderRepository
        private set

    lateinit var searchHistoryRepository: SearchHistoryRepository
        private set

    lateinit var searchUseCase: SearchArchiveItemsUseCase
        private set

    lateinit var detailsUseCase: GetArchiveItemDetailsUseCase
        private set

    lateinit var bookmarkUseCases: BookmarkUseCases
        private set

    lateinit var historyUseCases: HistoryUseCases
        private set

    lateinit var downloadHelper: DownloadHelper
        private set

    override fun onCreate() {
        super.onCreate()
        settingsRepository = AppSettingsRepository(this)
        database = ArchiveDatabase.getDatabase(this)
        readingGoalRepository = ReadingGoalRepository(
            dao = database.dailyReadingLogDao(),
            settingsRepository = settingsRepository
        )
        repository = InternetArchiveRepositoryImpl(
            apiService = NetworkModule.apiService,
            bookmarkDao = database.bookmarkDao(),
            historyDao = database.historyDao(),
            cacheDao = database.cacheDao()
        )
        pdfReaderRepository = PdfReaderRepository(
            pdfReaderDao = database.pdfReaderDao(),
            readingGoalRepository = readingGoalRepository
        )
        searchHistoryRepository = SearchHistoryRepository(database.searchHistoryDao())

        searchUseCase = SearchArchiveItemsUseCase(repository)
        detailsUseCase = GetArchiveItemDetailsUseCase(repository)
        bookmarkUseCases = BookmarkUseCases(repository)
        historyUseCases = HistoryUseCases(repository)
        downloadHelper = DownloadHelper(this, settingsRepository)
        com.example.core.player.GlobalAudioPlayerManager.initialize(this, settingsRepository, downloadHelper)
    }
}

