package com.example.data.remote

import com.example.core.config.InternetArchiveConfig
import com.example.data.remote.api.InternetArchiveApiService
import com.example.data.remote.dto.FlexibleLongAdapter
import com.example.data.remote.dto.FlexibleStringAdapter
import com.example.data.remote.dto.FlexibleStringListAdapter
import com.squareup.moshi.Moshi
import com.squareup.moshi.kotlin.reflect.KotlinJsonAdapterFactory
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.moshi.MoshiConverterFactory
import java.util.concurrent.TimeUnit

object NetworkModule {

    val moshi: Moshi by lazy {
        Moshi.Builder()
            .add(FlexibleStringAdapter())
            .add(FlexibleStringListAdapter())
            .add(FlexibleLongAdapter())
            .addLast(KotlinJsonAdapterFactory())
            .build()
    }

    private val okHttpClient: OkHttpClient by lazy {
        val logging = HttpLoggingInterceptor().apply {
            level = HttpLoggingInterceptor.Level.BASIC
        }
        OkHttpClient.Builder()
            .addInterceptor(logging)
            .connectTimeout(20, TimeUnit.SECONDS)
            .readTimeout(30, TimeUnit.SECONDS)
            .build()
    }

    val apiService: InternetArchiveApiService by lazy {
        Retrofit.Builder()
            .baseUrl(InternetArchiveConfig.BASE_URL)
            .client(okHttpClient)
            .addConverterFactory(MoshiConverterFactory.create(moshi))
            .build()
            .create(InternetArchiveApiService::class.java)
    }
}
