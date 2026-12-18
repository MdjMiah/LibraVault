package com.example.presentation.navigation

import java.net.URLEncoder
import java.nio.charset.StandardCharsets

sealed class Screen(val route: String) {
    data object Home : Screen("home")
    data object Search : Screen("search?query={query}&type={type}") {
        fun createRoute(query: String = "", type: String = "ALL"): String {
            val encQ = URLEncoder.encode(query, StandardCharsets.UTF_8.name())
            return "search?query=$encQ&type=$type"
        }
    }
    data object MediaHub : Screen("media_hub/{mediaType}?topicQuery={topicQuery}") {
        fun createRoute(mediaType: String, topicQuery: String = ""): String {
            val encTopic = URLEncoder.encode(topicQuery, StandardCharsets.UTF_8.name())
            return "media_hub/$mediaType?topicQuery=$encTopic"
        }
    }
    data object Details : Screen("details/{identifier}?mediaType={mediaType}") {
        fun createRoute(identifier: String, mediaType: String = ""): String {
            return if (mediaType.isBlank()) {
                "details/$identifier"
            } else {
                "details/$identifier?mediaType=${URLEncoder.encode(mediaType, StandardCharsets.UTF_8.name())}"
            }
        }
    }
    data object PdfReader : Screen("pdf_reader/{identifier}?title={title}&fileUrl={fileUrl}") {
        fun createRoute(identifier: String, title: String, fileUrl: String): String {
            val encTitle = URLEncoder.encode(title, StandardCharsets.UTF_8.name())
            val encUrl = URLEncoder.encode(fileUrl, StandardCharsets.UTF_8.name())
            return "pdf_reader/$identifier?title=$encTitle&fileUrl=$encUrl"
        }
    }
    data object Player : Screen("player/{identifier}?title={title}&mediaUrl={mediaUrl}&isVideo={isVideo}") {
        fun createRoute(identifier: String, title: String, mediaUrl: String, isVideo: Boolean): String {
            val encTitle = URLEncoder.encode(title, StandardCharsets.UTF_8.name())
            val encUrl = URLEncoder.encode(mediaUrl, StandardCharsets.UTF_8.name())
            return "player/$identifier?title=$encTitle&mediaUrl=$encUrl&isVideo=$isVideo"
        }
    }
    data object ImageViewer : Screen("image_viewer?title={title}&imageUrl={imageUrl}") {
        fun createRoute(title: String, imageUrl: String): String {
            val encTitle = URLEncoder.encode(title, StandardCharsets.UTF_8.name())
            val encUrl = URLEncoder.encode(imageUrl, StandardCharsets.UTF_8.name())
            return "image_viewer?title=$encTitle&imageUrl=$encUrl"
        }
    }
    data object Bookmarks : Screen("bookmarks")
    data object Downloads : Screen("downloads")
    data object Tools : Screen("tools")
    data object Settings : Screen("settings")
    data object Creator : Screen("creator/{creatorName}") {
        fun createRoute(creatorName: String): String {
            val enc = URLEncoder.encode(creatorName.trim(), StandardCharsets.UTF_8.name())
            return "creator/$enc"
        }
    }
    data object Login : Screen("login")
    data object SignUp : Screen("signup")
    data object Profile : Screen("profile")
}
