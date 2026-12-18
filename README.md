<div align="center">

<img src="src/assets/images/libravault_icon_1797237380844.jpg" alt="LibraVault App Icon" width="110" style="border-radius: 24px;" />

# LIBRAVAULT

### Books, Audiobooks, Cinema & Open Archives — Android (Kotlin / Jetpack Compose) + Zero-Cost Web App

[![Platform: Android](https://img.shields.io/badge/Android-API%2024%E2%80%9336-3DDC84?logo=android&logoColor=white)](#4-tech-stack--pinned-versions)
[![Kotlin](https://img.shields.io/badge/Kotlin-2.2.10-7F52FF?logo=kotlin&logoColor=white)](#4-tech-stack--pinned-versions)
[![Jetpack Compose](https://img.shields.io/badge/Jetpack%20Compose-Material%203-4285F4?logo=jetpackcompose&logoColor=white)](#4-tech-stack--pinned-versions)
[![Media3 ExoPlayer](https://img.shields.io/badge/Media3-ExoPlayer%201.5.1-FF6D00)](#63-studio-cinema-video-player--background-notification)
[![Web App](https://img.shields.io/badge/Web%20App-Pure%20HTML%2FCSS%2FJS%20($0)-F5B749)](#9-companion-web-app-web-app--0-server-cost)

**LibraVault** is a flagship, studio-grade reading, listening, cinema streaming, and archival discovery suite connected directly to the **Internet Archive (`archive.org`)**—designed with the **Sovereign Vault Gold & Nocturnal Obsidian (Dark)** and **Sunlit Champagne Atelier (Light)** visual language.

</div>

---

## Table of Contents

1. [Visual Showcase (UI Screenshots & Blueprints)](#1-visual-showcase-ui-screenshots--blueprints)
2. [What Is LibraVault & Why This Architecture?](#2-what-is-libravault--why-this-architecture)
3. [Complete Feature Matrix (Android + Web)](#3-complete-feature-matrix-android--web)
4. [Tech Stack & Pinned Versions](#4-tech-stack--pinned-versions)
5. [Repository & Package Architecture (A–Z Map)](#5-repository--package-architecture-az-map)
6. [Deep Dive: How Every Core Engine Works](#6-deep-dive-how-every-core-engine-works)
   - [6.1 Direct Internet Archive API & Caching](#61-direct-internet-archive-api--caching)
   - [6.2 Smart File & Video Quality Variant Grouper](#62-smart-file--video-quality-variant-grouper)
   - [6.3 Studio Cinema Video Player & Background Notification](#63-studio-cinema-video-player--background-notification)
   - [6.4 Global Persistent Studio Audio Engine & Visualizer](#64-global-persistent-studio-audio-engine--visualizer)
   - [6.5 Room Local Database & Schema (v4)](#65-room-local-database--schema-v4)
   - [6.6 Navigation Graph & Deep Links](#66-navigation-graph--deep-links)
   - [6.7 Design System & Dual Theme Tokens](#67-design-system--dual-theme-tokens)
   - [6.8 Google AdMob & UMP Consent Integration](#68-google-admob--ump-consent-integration)
7. [Firebase Developer Integration Guide (Step-by-Step Technical Playbook)](#7-firebase-developer-integration-guide-step-by-step-technical-playbook)
   - [7.1 Pre-Wired Firebase Hooks in This Project](#71-pre-wired-firebase-hooks-in-this-project)
   - [7.2 Generating SHA-1 & SHA-256 Fingerprints](#72-generating-sha-1--sha-256-fingerprints)
   - [7.3 Connecting `google-services.json` & Package Config](#73-connecting-google-servicesjson--package-config)
   - [7.4 Enabling Firebase Auth + Google Sign-In (Credential Manager)](#74-enabling-firebase-auth--google-sign-in-credential-manager)
   - [7.5 Enabling Cloud Firestore, Schema & Zero-Trust Security Rules](#75-enabling-cloud-firestore-schema--zero-trust-security-rules)
   - [7.6 Enabling Firebase App Check (Release + Debug Token)](#76-enabling-firebase-app-check-release--debug-token)
   - [7.7 Optional: Firebase AI Logic (Gemini)](#77-optional-firebase-ai-logic-gemini)
   - [7.8 Firebase Troubleshooting Reference](#78-firebase-troubleshooting-reference)
8. [Android Build, Signing, Secrets & Google Play Release Guide](#8-android-build-signing-secrets--google-play-release-guide)
9. [Companion Web App (`web-app/`) — $0 Server Cost](#9-companion-web-app-web-app--0-server-cost)
10. [AI Coding Agent Playbook (Read Before Editing Code)](#10-ai-coding-agent-playbook-read-before-editing-code)

---

## 1. Visual Showcase (UI Screenshots & Blueprints)

### Android Studio Cinema & Item Details UI
| Studio Cinema Video Player | Item Details Luxury Layout |
| :---: | :---: |
| ![Android Studio Video Player](src/assets/images/studio_video_player_1797366962042.jpg) | ![Android Item Details](src/assets/images/item_details_mockup_1797354318709.jpg) |

### Companion Web App UI (1:1 Visual Parity — Dark & Light Modes)
| Explore Home & Mini Audio Player | YouTube-Style Video Watch & Unified ⚙️ Settings |
| :---: | :---: |
| ![Explore Home](src/assets/images/web_explore_home_1797530085744.jpg) | ![Video Watch](src/assets/images/web_video_watch_1797530088676.jpg) |

| Full-Bleed Studio Audiobook Player | Book Details & 4 Quick-Action Tiles |
| :---: | :---: |
| ![Studio Audio Player](src/assets/images/web_audio_player_1797530090039.jpg) | ![Book Details](src/assets/images/web_book_details_1797530127709.jpg) |

| Distraction-Free Book Reader | Creator Profile & Media Hub |
| :---: | :---: |
| ![Book Reader](src/assets/images/web_book_reader_1797530130160.jpg) | ![Creator Profile](src/assets/images/web_creator_library_1797530131204.jpg) |

| High-Res Image Lightbox | Library, Reading Goal & JSON Backup |
| :---: | :---: |
| ![Image Lightbox](src/assets/images/web_image_lightbox_1797530172511.jpg) | ![Library & Tools](src/assets/images/web_library_tools_1797530174558.jpg) |

| Mobile Dark + Parchment Light Theme | Modals (Cite / Sleep Timer / Filter) & Footer |
| :---: | :---: |
| ![Mobile & Light Mode](src/assets/images/fullpage_mobile_light_1797532642963.jpg) | ![Modals & Footer](src/assets/images/fullpage_modals_footer_1797532643449.jpg) |

---

## 2. What Is LibraVault & Why This Architecture?

**LibraVault** gives users a modern, high-craft interface to discover, read, listen to, watch, and download millions of public-domain books, audiobooks, films, photographs, and open software directly from the **Internet Archive (`archive.org`)**.

### Core Architectural Philosophy: Direct Client-to-Archive (`$0` Media Bandwidth)

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    LibraVault Client (Android / Web)                    │
│  • Discovery & Search UI     • Room SQLite / localStorage (Local Vault) │
│  • ArchiveFileGrouper        • Media3 ExoPlayer / HTML5 Cinema & Audio  │
└───────────────┬─────────────────────────────────────┬───────────────────┘
                │ 1. Search & Metadata JSON           │ 2. Direct Media Streams
                │    (cached locally)                 │    (MP4, MP3, PDF, JPG)
                ▼                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    Internet Archive (archive.org)                       │
│  • /advancedsearch.php?output=json   • /metadata/{identifier}           │
│  • /services/img/{identifier}        • /download/{identifier}/{file}    │
│  • /embed/{identifier} (BookReader)                                     │
└─────────────────────────────────────────────────────────────────────────┘
      ZERO backend media proxy • ZERO egress bills • 100% direct streaming
```

Why this matters:
- **Zero Server Bandwidth Cost:** Books, videos, audio tracks, and thumbnails stream directly from `archive.org` to the user's device—never through your server.
- **Offline-First & Private by Default:** Bookmarks, custom shelves, reading progress, PDF page bookmarks, search history, and daily reading logs are stored locally in **Room SQLite** (Android) and **`localStorage` + JSON Backup** (Web).
- **Cloud-Ready When Needed:** Firebase Auth (Google Sign-In via Credential Manager), Cloud Firestore, App Check, and Firebase AI Logic dependencies are pre-cataloged in `gradle/libs.versions.toml` and `app/build.gradle.kts` so developers can activate cloud sync in minutes (see [Section 7](#7-firebase-developer-integration-guide-step-by-step-technical-playbook)).

---

## 3. Complete Feature Matrix (Android + Web)

| Capability | Android App (`app/`) | Companion Web App (`web-app/`) |
| :--- | :--- | :--- |
| **Dual Luxury Theme** | Obsidian Dark + Sunlit Parchment Light + System | Obsidian Dark + Sunlit Parchment Light + System |
| **Explore Home** | Curated Spotlight, Continue Reading/Listening, Shelves, Bangla & Phone PDF shortcuts | Hero Spotlight Carousel, Continue Rail, 4 Live Shelves, Subject Grid |
| **Dedicated Media Hubs** | Books, Audio, Cinema Video Hub, Art & Photos, Apps/Software | Books, Audio, Video, High-Res Images (domain-accented) |
| **Advanced Search & Filters** | Live Search, Filter Bottom Sheet, Room Search History | Debounced Search, Media Type Tabs, Language/Year/Sort Modal, Recent Pills |
| **Smart File & Quality Grouper** | `ArchiveFileGrouper` (deduplicates same-video qualities, strips system junk) | 1:1 JS port (`fileGrouper.js`) with identical deduplication rules |
| **Video Watch Experience** | ExoPlayer `TextureView`, Live Ambient Status-Bar Color Sampling, Fit Default (`Fit/Fill/Stretch`), Unified ⚙️ Quality/Speed Overlay, Double-Tap Seek, Auto-Next, Play-Compliant Background Notification (`mediaPlayback` FGS) | Custom Cinema HTML5 Player, Live 24×14 Canvas Ambient Glow, Fit Default, Unified ⚙️ Quality/Speed Overlay, Keyboard + Double-Tap, 5s Auto-Next, Media Session API |
| **Persistent Audio Studio** | `GlobalAudioPlayerManager` + `AudioPlaybackService` + `VoiceReactiveAudioProcessor` (PCM visualizer) + Chapters + Sleep Timer + Mini Player | Global `<audio>` Engine (`audioEngine.js`) + Web Audio `AnalyserNode` Visualizer + Chapters + Sleep Timer + Persistent Mini Player |
| **Book Reader & PDFs** | Built-in `PdfReaderScreen` (local phone PDFs + Archive PDFs, page progress, page bookmarks, reading time tracking) | Distraction-Free Reader (`archive.org/embed/{id}` + Direct PDF + Plain Text fallback + Ambiance modes + Reading Goal timer) |
| **Image Lightbox** | `ImageViewerScreen` (pinch zoom, pan, metadata, download) | Zoom/Pan Lightbox (wheel, double-click, keyboard arrows, EXIF drawer, download) |
| **Creator Profiles** | `CreatorProfileScreen` (avatar, deterministic followers, Follow sync, catalog filter) | `/creator/:name` (avatar, synced Follow toggle, live media filter grid) |
| **Personal Vault & Tools** | Bookmarks, Custom Shelves, Offline Downloads, Daily Reading Goal & 7-Day Rhythm, Multi-Language (`LocaleManager`) | Saved Bookmarks, Watch Later, Following, History, Daily Reading Goal Ring, Citation Builder, JSON Export/Import Backup |
| **Monetization / SEO** | Google AdMob (Adaptive Banner + Frequency-Capped Interstitial) + UMP GDPR Consent | Clean History URLs, Dynamic OG/JSON-LD, `sitemap.xml`, `robots.txt`, `_redirects`, Bot-Only Cloudflare Edge Function |

---

## 4. Tech Stack & Pinned Versions

> **Important:** All versions below are tested as a single compatible matrix in `gradle/libs.versions.toml`. Do not upgrade AGP, Kotlin, or KSP independently without verifying compatibility.

### Android App (`app/`)
- **Application ID:** `com.aistudio.archivemela.kvmzql` | **Namespace:** `com.example`
- **SDK Levels:** `minSdk = 24`, `targetSdk = 36`, `compileSdk = 36.1`
- **Build Toolchain:** AGP `9.1.1`, Kotlin `2.2.10` (built-in AGP Kotlin support), KSP `2.3.6`, Java 11
- **UI:** Jetpack Compose BOM `2024.09.00`, Material 3, Material Icons Extended, Activity Compose `1.10.1`, Navigation Compose `2.8.9`, Coil Compose `2.7.0`
- **Media Playback:** AndroidX Media3 ExoPlayer `1.5.1` + Media3 UI `1.5.1`
- **Networking & Serialization:** Retrofit `2.12.0`, Moshi Kotlin `1.15.2`, OkHttp `4.10.0`
- **Local Persistence:** Room `2.7.0` (`room-runtime`, `room-ktx`, `room-compiler` via KSP)
- **Ads & Privacy:** Google Mobile Ads (`play-services-ads` `23.6.0`), Google UMP (`user-messaging-platform` `3.1.0`)
- **Pre-Wired Cloud / Secrets Plugins:** Google Services `4.5.0`, Firebase BOM `34.17.0`, Jetpack Credentials `1.5.0`, Google ID `1.1.1`, Secrets Gradle Plugin `2.0.1`
- **Testing:** JUnit 4, Coroutines Test `1.10.2`, Robolectric `4.16.1`, Roborazzi `1.59.0`

### Companion Web App (`web-app/`)
- **Zero-Build Static Architecture:** Semantic HTML5 + Modular CSS3 Custom Properties + ES2022 Vanilla JavaScript Modules (0 runtime npm dependencies)
- **Typography:** Google Fonts (`Cinzel`, `Fraunces`, `Outfit`, `Plus Jakarta Sans`, `JetBrains Mono`)
- **Hosting Target:** Cloudflare Pages (Free Plan — unlimited static bandwidth, `_redirects` + optional `functions/[[path]].js`)

---

## 5. Repository & Package Architecture (A–Z Map)

```text
/
├── README.md                              # ← Master documentation & AI Agent handbook (this file)
├── WEB_APP_MASTER_PLAN.md                 # Complete visual & functional blueprint for Web App
├── metadata.json                          # AI Studio platform identity (MUST sync app_name & keep majorCapabilities)
├── .env.example                           # Environment secrets template (Secrets Gradle Plugin)
├── build.gradle.kts                       # Root Gradle config
├── settings.gradle.kts                    # Project modules (:app)
├── gradle/libs.versions.toml              # Centralized Version Catalog
├── src/assets/images/                     # App icon, UI mockups & cinema artwork assets
│
├── app/                                   # ══ ANDROID APPLICATION (:app) ══
│   ├── build.gradle.kts                   # Dependencies, signingConfigs, Secrets & Google Services plugins
│   └── src/main/
│       ├── AndroidManifest.xml            # Permissions, singleTop MainActivity, archivemela:// deep link, AudioPlaybackService
│       ├── res/
│       │   ├── layout/studio_texture_player_view.xml  # TextureView-backed Media3 PlayerView (enables live ambient sampling)
│       │   └── values/strings.xml         # All localized UI strings (app_name = LibraVault)
│       └── java/com/example/
│           ├── ArchiveMelaApplication.kt  # Manual DI container (Room DB, Repositories, UseCases, GlobalAudioPlayerManager)
│           ├── MainActivity.kt            # Edge-to-edge host, UMP Consent, AdMob init, deep link handler
│           ├── core/
│           │   ├── ads/                   # AdMobConfig, AdConsentManager (UMP), AdaptiveBannerAd, InterstitialAdManager
│           │   ├── config/                # AppSettingsRepository, InternetArchiveConfig, LocaleManager
│           │   ├── player/                # GlobalAudioPlayerManager, AudioPlaybackService (mediaPlayback FGS),
│           │   │                          # VideoPlaybackNotificationBridge, VoiceReactiveAudioProcessor
│           │   └── util/                  # DownloadHelper, MediaHintRegistry, Result
│           ├── data/
│           │   ├── local/                 # ArchiveDatabase (v4), ArchiveDaos (7 DAOs), ArchiveEntities (8 tables)
│           │   ├── mapper/                # ArchiveMapper (DTO → Domain)
│           │   ├── remote/                # NetworkModule (Retrofit/OkHttp/Moshi)
│           │   └── repository/            # InternetArchiveRepositoryImpl, PdfReaderRepository,
│           │                              # ReadingGoalRepository, SearchHistoryRepository
│           ├── domain/
│           │   ├── model/                 # ArchiveItem, ArchiveFile, GroupedArchiveFile (ArchiveFileGrouper),
│           │   │                          # MediaTypeFilter, SearchQuery
│           │   ├── repository/            # InternetArchiveRepository interface
│           │   └── usecase/               # SearchArchiveItemsUseCase, GetArchiveItemDetailsUseCase, BookmarkAndHistoryUseCases
│           ├── presentation/
│           │   ├── account/               # AccountMockState (single swap point for Firebase Auth), Login, SignUp, Profile
│           │   ├── bookmarks/             # Saved Library + Custom Shelves
│           │   ├── components/            # ArchiveItemCard, StudioProceduralCover, MiniAudioPlayer, Skeletons, Motion
│           │   ├── creator/               # CreatorProfileScreen + ViewModel
│           │   ├── details/               # ItemDetailsScreen, Hero, 4 Quick Tiles, Files, Audio/Image Studio Views
│           │   ├── downloads/             # Offline Downloads manager
│           │   ├── home/                  # HomeScreen, CuratedCatalog, Sections, Widgets
│           │   ├── image/                 # ImageViewerScreen (zoomable lightbox)
│           │   ├── mediahub/              # MediaHubScreen, MediaHubConfig, VideoCinemaHubScreen, VideoHubCatalog
│           │   ├── navigation/            # ArchiveMelaNavHost, Screen routes, StudioBottomNavigationBar, LibraVaultDrawerContent
│           │   ├── player/                # MediaPlaybackScreen, StudioVideoPlayerContent, StudioAudioPlayerContent,
│           │   │                          # WatchPageExtraCards (InPlayerSettingsOverlay), YouTubeWatchFeedSection, WatchMetadataCleaner
│           │   ├── reader/                # PdfReaderScreen, PdfBookOpeningExperience
│           │   ├── search/                # SearchScreen, SearchDiscoveryContent, SearchViewModel
│           │   ├── settings/              # SettingsScreen, SettingsViewModel
│           │   └── tools/                 # ToolsScreen, ReadingGoalTrackerCard, ToolsComponents
│           └── ui/theme/                  # Color.kt, Theme.kt, Type.kt
│
└── web-app/                               # ══ COMPANION ZERO-COST WEB APP ══
    ├── index.html                         # Semantic shell, Google Fonts, pre-paint theme guard, mini audio bar
    ├── _redirects                         # Cloudflare Pages SPA fallback (/* /index.html 200)
    ├── robots.txt & sitemap.xml           # Search engine indexing files
    ├── manifest.json                      # Installable PWA manifest
    ├── functions/[[path]].js              # Bot-only Cloudflare Pages Function (24h cached OG/JSON-LD injector)
    ├── css/                               # tokens.css, layout.css, components.css, players.css
    └── js/
        ├── app.js & router.js             # Bootstrap, responsive shell, clean History API router
        ├── services/archiveApi.js         # Direct browser → Archive.org client + 10-min TTL cache + 4-tier related discovery
        ├── store/libraryStore.js          # localStorage state + JSON backup export/import
        ├── utils/                         # format.js (XSS-safe), fileGrouper.js (1:1 port), seo.js
        ├── components/                    # ui.js (cards, procedural cover, modals, footer), audioEngine.js
        └── pages/                         # explore, hub, search, itemDetails, bookReader, imageLightbox,
                                           # videoWatch, audioPlayer, creator, libraryTools
```

---

## 6. Deep Dive: How Every Core Engine Works

### 6.1 Direct Internet Archive API & Caching
- **Endpoints Used:**
  - Search: `https://archive.org/advancedsearch.php?q=...&fl[]=...&sort[]=...&rows=...&page=...&output=json`
  - Metadata + Files + Community Reviews: `https://archive.org/metadata/{identifier}`
  - Cover Thumbnail: `https://archive.org/services/img/{identifier}`
  - Direct File Download / Stream: `https://archive.org/download/{identifier}/{filename}`
  - In-Browser BookReader (Web): `https://archive.org/embed/{identifier}`
- **Solr Sanitization:** Queries built from creator names, subjects, or collections strip special Solr operators (`" ' ( ) [ ] { } \ * ? ^ ~ !`) before executing to prevent malformed Lucene queries.
- **Caching:**
  - **Android:** Room `CachedItemEntity` (`CacheDao`) caches item metadata offline + Coil handles disk/memory image caching.
  - **Web:** Two-tier memory `Map` + `sessionStorage` cache (10-minute TTL) eliminates duplicate API calls across route navigation.

### 6.2 Smart File & Video Quality Variant Grouper
Located in **`app/src/main/java/com/example/domain/model/GroupedArchiveFile.kt`** (Android) and **`web-app/js/utils/fileGrouper.js`** (Web).

Internet Archive items frequently store 4–8 encodings of the **same single video** (e.g., `Movie.ia.mp4`, `Movie_512kb.mp4`, `Movie_720p_h264.mp4`, `Movie.ogv`) plus internal junk files (`__ia_thumb.jpg`, `.thumbs/`, `*_spectrogram.png`, `*_hocr*`, `*_meta.xml`).

How `ArchiveFileGrouper.groupFiles()` solves this cleanly:
1. **Junk Filter (`isSystemJunkFile`):** Strips internal Archive.org metadata tiles, spectrograms, OCR/HOCR dumps, and `.thumbs/` frames.
2. **Stacked Derivative Suffix Stripping (`getCanonicalStem`):** Iteratively strips trailing quality/codec/derivative suffixes (`.ia`, `_512kb`, `_720p`, `_480p`, `_h264`, `_vbr`, `_archive`, etc.).
3. **Secondary Video Deduplication (`areSameVideoContent`):** Merges video groups within the same item if they share:
   - the same alphanumeric canonical stem, **OR**
   - the same cleaned file title, **OR**
   - the same duration within **±2.5 seconds** (for videos ≥ 5s) without distinct episode/part numbers (`ep1`, `part2`, `reel3`, etc.).
4. **Result:** Same-video quality variants collapse into **1 canonical video** whose encodings appear exclusively inside **Settings (⚙️) → Quality**. A **"Playlist Videos"** panel is rendered **only** when `groupedVideos.size > 1` (true multi-episode items), and switching episodes dynamically refreshes that episode's quality options.

### 6.3 Studio Cinema Video Player & Background Notification
- **TextureView Surface (`studio_texture_player_view.xml`):** Uses `app:surface_type="texture_view"` and `app:resize_mode="fit"` so Compose can read live video frames for the **Status Bar Ambient Backdrop** without SurfaceView Z-order glitches.
- **Live Ambient Status-Bar Color Sampling (`StudioVideoPlayerContent.kt`):** Periodically captures a tiny scaled bitmap from the `TextureView` top edge, skips dark letterbox bars (luminance threshold), and smoothly animates the extracted color behind `statusBarsPadding()`, falling back cleanly to a blurred cover backdrop.
- **Fit Default:** `resizeOption` always resets to `VideoResizeOption.FIT` when `activeUrl` changes so widescreen/4:3 archival films are never cropped unexpectedly.
- **Unified In-Player Settings Overlay (`WatchPageExtraCards.kt` → `InPlayerSettingsOverlay`):** Replaces cluttered control bars with a single **⚙️ Settings** icon opening a 2-row root overlay (`Quality ›`, `Speed ›`) that switches in-place to Quality or Speed lists while preserving the active playback timestamp.
- **Google Play-Compliant Background Video Notification:**
  - `AudioPlaybackService` (`android:foregroundServiceType="mediaPlayback"`) handles both Audio and active Video playback notifications.
  - `VideoPlaybackNotificationBridge` syncs video state (`title`, `creator`, `isPlaying`, `artworkUrl`) and action callbacks (`-10s`, `Play/Pause`, `+10s`, `Stop`) cleanly without leaking `ExoPlayer`. Calling `stopAndClose()` preserves callbacks while the Watch screen remains mounted (so resuming playback keeps notification buttons responsive); `clear()` runs only on `DisposableEffect` exit.
  - `MediaPlaybackScreen.kt` configures `ExoPlayer` with `AudioAttributes(USAGE_MEDIA, AUDIO_CONTENT_TYPE_MOVIE)`, `handleAudioFocus = true`, `setHandleAudioBecomingNoisy(true)`, and requests `POST_NOTIFICATIONS` on Android 13+. `MainActivity` uses `android:launchMode="singleTop"` so tapping the notification returns straight to the active player.

### 6.4 Global Persistent Studio Audio Engine & Visualizer
- **Android:**
  - `GlobalAudioPlayerManager` owns a single application-scoped `ExoPlayer` instance initialized in `ArchiveMelaApplication.onCreate()`.
  - `VoiceReactiveAudioProcessor` taps real-time PCM audio buffers to drive the voice-reactive wave visualizer in `StudioAudioPlayerContent.kt` (toggleable from the top bar).
  - `AudioPlaybackService` maintains the `mediaPlayback` foreground service and rich media notification controls.
  - `MiniAudioPlayer.kt` docks cleanly above the bottom navigation bar across all screens when audio is active.
- **Web (`web-app/js/components/audioEngine.js`):**
  - Single root `<audio id="global-audio-el">` persists across all SPA routes.
  - Uses Web Audio API `AnalyserNode` for real-time frequency bars around the rotating vinyl disc, with a smooth harmonic fallback if a remote Archive.org server lacks CORS audio headers.
  - Full `navigator.mediaSession` integration for mobile lock-screen & desktop OS media keys.

### 6.5 Room Local Database & Schema (v4)
Defined in `app/src/main/java/com/example/data/local/db/ArchiveDatabase.kt` (`archivemela_db`, version `4`):

| Table / Entity | DAO | Purpose |
| :--- | :--- | :--- |
| `BookmarkEntity` (`bookmarks`) | `BookmarkDao` | Saved books, audio, video, and images (supports `shelfName` column added in `MIGRATION_3_4`) |
| `CustomShelfEntity` (`custom_shelves`) | `CustomShelfDao` | User-created personal library shelves |
| `DailyReadingLogEntity` (`daily_reading_logs`) | `DailyReadingLogDao` | Daily minutes & pages read for the Reading Goal Tracker & 7-Day Rhythm |
| `HistoryEntity` | `HistoryDao` | Recently viewed/played items for Continue strips |
| `CachedItemEntity` | `CacheDao` | Offline metadata cache for visited Archive items |
| `PdfReadingProgressEntity` | `PdfReaderDao` | Last page & total pages for Archive and local phone PDFs |
| `PdfPageBookmarkEntity` | `PdfReaderDao` | Individual page bookmarks & notes inside PDFs |
| `SearchHistoryEntity` | `SearchHistoryDao` | Local search history chips |

> **Schema Change Rule:** Whenever adding/altering any Room `@Entity`, increment `version` in `ArchiveDatabase.kt` AND provide a `Migration(old, new)` object so existing users never lose bookmarks or reading logs.

### 6.6 Navigation Graph & Deep Links
All Android routes are defined in `app/src/main/java/com/example/presentation/navigation/Screen.kt` and wired in `ArchiveMelaNavHost.kt`:
- Primary Tabs: `home`, `media_hub/{mediaType}?topicQuery={topicQuery}`, `search?query={query}&type={type}`, `bookmarks`, `downloads`, `tools`, `settings`
- Content Routes: `details/{identifier}?mediaType={mediaType}`, `pdf_reader/{identifier}?title={title}&fileUrl={fileUrl}`, `player/{identifier}?title={title}&mediaUrl={mediaUrl}&isVideo={isVideo}`, `image_viewer?title={title}&imageUrl={imageUrl}`, `creator/{creatorName}`
- Account Routes: `login`, `signup`, `profile`
- **Deep Link:** `archivemela://item/{identifier}` (declared in `AndroidManifest.xml`, routes directly to `Details`).

### 6.7 Design System & Dual Theme Tokens
Defined in `app/src/main/java/com/example/ui/theme/Color.kt`, `Theme.kt`, `Type.kt` (Android) and `web-app/css/tokens.css` (Web):

| Token | Obsidian Dark (Default) | Sunlit Parchment Light |
| :--- | :--- | :--- |
| **Canvas Background** | `#0A0D14` | `#F5EFE3` |
| **Surface / Card** | `#111622` (`#1A2234` → `#111724`) | `#FFFDF9` (`#FFFFFF` → `#FAF5EA`) |
| **Primary Brand Gold** | `#F5B749` (Highlight `#FFDF9B`) | `#C26C08` (Highlight `#F0A22E`) |
| **Primary Ink / Text** | `#F3EFE6` | `#1A1510` |
| **Secondary Ink** | `#B4AC9E` | `#5D5344` |
| **Domain Accents** | Books `#E09124` • Audio `#1DA684` • Video `#E04F5F` • Images `#8B6CE8` • Apps `#2698D6` | Harmonized AA-contrast equivalents |

### 6.8 Google AdMob & UMP Consent Integration
Located in `app/src/main/java/com/example/core/ads/`:
- **`AdConsentManager.kt`:** Runs Google **User Messaging Platform (UMP)** GDPR/EEA consent checks before initializing Mobile Ads.
- **`AdMobConfig.kt`:** Automatically enforces **Google's Official Test Ad Unit IDs** whenever `BuildConfig.DEBUG == true` to prevent invalid-traffic policy violations during development.
- **`InterstitialAdManager.kt`:** Policy-safe frequency cap (**3-minute cooldown**, waits at least **2 natural breaks** before first impression).
- **Before Production Release:** Replace the sample App ID in `app/src/main/AndroidManifest.xml` (`com.google.android.gms.ads.APPLICATION_ID`) and `PROD_BANNER_AD_UNIT_ID` / `PROD_INTERSTITIAL_AD_UNIT_ID` in `AdMobConfig.kt` with your real AdMob IDs.

---

## 7. Firebase Developer Integration Guide (Step-by-Step Technical Playbook)

This repository is **pre-wired for Firebase** while remaining buildable offline without `google-services.json`. Follow this guide whenever you want to activate **Cloud Auth (Google Sign-In)**, **Cloud Firestore Sync**, **App Check**, or **Firebase AI Logic (Gemini)**.

### 7.1 Pre-Wired Firebase Hooks in This Project
Already configured in `gradle/libs.versions.toml` and `app/build.gradle.kts`:
- Plugin applied: `alias(libs.plugins.google.services)` with `googleServices { missingGoogleServicesStrategy = MissingGoogleServicesStrategy.WARN }` (so builds succeed with a warning until `app/google-services.json` is added).
- BOM already active: `implementation(platform(libs.firebase.bom))` (`34.17.0`).
- Secrets plugin active: `secrets { propertiesFileName = ".env"; defaultPropertiesFileName = ".env.example"; ignoreList.add("FIREBASE_APPCHECK_DEBUG_TOKEN") }`.
- Pre-cataloged dependencies (currently commented out in `app/build.gradle.kts` to keep APK size minimal):
  - `libs.firebase.firestore`
  - `libs.firebase.auth`, `libs.androidx.credentials`, `libs.androidx.credentials.play.services`, `libs.googleid`
  - `libs.firebase.appcheck.recaptcha`, `libs.firebase.appcheck.debug`
  - `libs.firebase.ai`

### 7.2 Generating SHA-1 & SHA-256 Fingerprints
Google Sign-In (`CredentialManager`) and Firebase App Check **require** your signing certificate SHA-1 and SHA-256 registered in Firebase Console → **Project Settings → Your Android App → Add fingerprint**.

**1. Debug Keystore (already in project root — password `android`):**
```bash
keytool -list -v \
  -keystore debug.keystore \
  -alias androiddebugkey \
  -storepass android \
  -keypass android
```

**2. Release Upload Keystore (`my-upload-key.jks`):**
```bash
keytool -list -v \
  -keystore my-upload-key.jks \
  -alias upload
```

**3. Google Play App Signing Certificate (CRITICAL for Play Store builds):**
- Go to **Google Play Console → Your App → Setup (or Test and release) → App signing**.
- Copy the **App signing key certificate** SHA-1 and SHA-256 (NOT just the Upload key!) and add BOTH to Firebase Console. Failing to add the Play App Signing SHA-1 causes Google Sign-In to fail on Play Store downloads even though debug builds work.

### 7.3 Connecting `google-services.json` & Package Config
1. Open [Firebase Console](https://console.firebase.google.com/) → Create/select project → **Add Android App**.
2. Enter the exact package name from `app/build.gradle.kts`:
   ```text
   com.aistudio.archivemela.kvmzql
   ```
3. Paste your Debug (and Release/Play) **SHA-1** fingerprint.
4. Download `google-services.json` and place it at:
   ```text
   app/google-services.json
   ```
5. **Security Note:** Never commit private service-account JSON keys to Git. (`app/google-services.json` only contains public client identifiers, while backend rules enforce security.)

### 7.4 Enabling Firebase Auth + Google Sign-In (Credential Manager)
> **Important:** Use **Google Sign-In via Jetpack Credential Manager** (`GetSignInWithGoogleOption`). Do **NOT** use deprecated `GoogleSignInClient` or unprovisioned `signInAnonymously()`.

**Step 1 — Uncomment all 4 Auth dependencies together in `app/build.gradle.kts`:**
```kotlin
implementation(libs.firebase.auth)
implementation(libs.androidx.credentials)
implementation(libs.androidx.credentials.play.services)
implementation(libs.googleid)
```

**Step 2 — Enable Google Provider in Firebase Console:**
- Go to **Authentication → Sign-in method → Google → Enable** → Set support email → Save.
- Copy the **Web Client ID** (type `3` inside `app/google-services.json` → `oauth_client`, or Firebase Console → Google Sign-In → Web SDK configuration) and store it in `.env` as `FIREBASE_WEB_CLIENT_ID=...` (exposed via `BuildConfig.FIREBASE_WEB_CLIENT_ID`).

**Step 3 — Swap `AccountSessionManager` (`AccountMockState.kt`) with real Firebase Auth:**
- All Login, Sign Up, Profile, and Drawer screens already observe `AccountSessionManager.state` (`StateFlow<AccountAuthState>`).
- Replace the mock sign-in methods inside `app/src/main/java/com/example/presentation/account/AccountMockState.kt` with a real repository calling:
  ```kotlin
  val googleIdOption = GetSignInWithGoogleOption.Builder(BuildConfig.FIREBASE_WEB_CLIENT_ID)
      .build()
  val request = GetCredentialRequest.Builder()
      .addCredentialOption(googleIdOption)
      .build()
  val result = CredentialManager.create(context).getCredential(activityContext, request)
  val googleIdToken = GoogleIdTokenCredential.createFrom(result.credential.data).idToken
  val firebaseCred = GoogleAuthProvider.getCredential(googleIdToken, null)
  Firebase.auth.signInWithCredential(firebaseCred).await()
  ```
- Bind `Firebase.auth.addAuthStateListener` so `AccountAuthState.isSignedIn` and `UserAccountProfile` stay reactive across app restarts—zero UI changes required!

### 7.5 Enabling Cloud Firestore, Schema & Zero-Trust Security Rules

**Step 1 — Uncomment Firestore in `app/build.gradle.kts`:**
```kotlin
implementation(libs.firebase.firestore)
```

**Step 2 — Recommended Multi-Device Sync Schema (Owner-Scoped Subcollections):**
```text
users/{uid}                           # User profile & preferences (email, displayName, themeMode, dailyGoalMinutes)
  ├── bookmarks/{identifier}          # Synced Bookmarks (title, creator, mediatype, shelfName, savedAt)
  ├── customShelves/{shelfId}         # Personal shelves (name, createdAt)
  ├── watchLater/{identifier}         # Queued cinema items
  ├── followedCreators/{creatorHash}  # Synced followed creators
  ├── readingLogs/{yyyy-MM-dd}        # Daily reading minutes & pages (streak sync)
  └── resumePositions/{identifier}    # Last PDF page or Audio track/timestamp
```

**Step 3 — Production Zero-Trust `firestore.rules` Template:**
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() {
      return request.auth != null;
    }
    function isOwner(uid) {
      return isSignedIn() && request.auth.uid == uid;
    }

    // Deny everything by default; allow strict per-user private vault access only
    match /users/{uid} {
      allow read, write: if isOwner(uid);

      match /{subcollection}/{docId} {
        allow read, write: if isOwner(uid)
          && subcollection in [
            'bookmarks', 'customShelves', 'watchLater',
            'followedCreators', 'readingLogs', 'resumePositions'
          ];
      }
    }

    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

**Step 4 — Local Emulator Verification & Deployment:**
```bash
# Test rules locally before deploying
firebase emulators:start --only firestore,auth

# Deploy rules to production
firebase deploy --only firestore:rules
```

**Cost Safety Tip:** Keep Internet Archive Search & Item Metadata **direct from `archive.org`** (NEVER mirror Archive.org catalog items into Firestore). Sync only small personal user records (`bookmarks`, `readingLogs`, `resumePositions`) so Firestore stays comfortably inside the free Spark tier!

### 7.6 Enabling Firebase App Check (Release + Debug Token)
Protects your Firestore / AI Logic backends from unauthorized API abuse.

1. Uncomment in `app/build.gradle.kts`:
   ```kotlin
   implementation(libs.firebase.appcheck.recaptcha) // or playintegrity for Play Store
   debugImplementation(libs.firebase.appcheck.debug)
   ```
2. Initialize in `ArchiveMelaApplication.onCreate()` right after `FirebaseApp.initializeApp(this)`:
   - In **Debug builds**, install `DebugAppCheckProviderFactory.getInstance()`. Read the printed debug secret UUID from Logcat (`DebugAppCheckProvider`) and register it in **Firebase Console → App Check → Apps → Manage debug tokens**.
   - Never hardcode debug tokens in Kotlin source; `app/build.gradle.kts` already ignores `FIREBASE_APPCHECK_DEBUG_TOKEN` from `BuildConfig` leaks.
   - In **Release builds**, enable **Play Integrity** in Firebase Console → App Check and link your Google Play Console project.

### 7.7 Optional: Firebase AI Logic (Gemini)
If adding AI summaries, study guides, or smart archive Q&A:
1. Uncomment `implementation(libs.firebase.ai)` in `app/build.gradle.kts` (plus App Check).
2. Enable **Firebase AI Logic (Gemini Developer API)** in Firebase Console—no raw `GEMINI_API_KEY` is needed inside the APK.
3. Call via `Firebase.ai(backend = GenerativeBackend.googleAI()).generativeModel("gemini-2.5-flash")`.

### 7.8 Firebase Troubleshooting Reference

| Error / Symptom | Root Cause | Exact Fix |
| :--- | :--- | :--- |
| `Google Sign-In failed: DEVELOPER_ERROR (10)` or `NoCredentialException` | Missing SHA-1/SHA-256 or wrong Web Client ID | Register Debug, Release, AND **Play App Signing** SHA-1 in Firebase Console; verify `serverClientId` is the **Web Client ID** (type 3), NOT Android Client ID. |
| `File google-services.json is missing` warning | Firebase not yet provisioned | Safe to ignore for local-only Room mode (`MissingGoogleServicesStrategy.WARN`); add `app/google-services.json` when activating Firebase. |
| `PERMISSION_DENIED: Missing or insufficient permissions` | User not signed in before Firestore read/write, or path mismatch | Gate all Firestore calls behind `Firebase.auth.currentUser != null` and match exact `users/{uid}/...` path in `firestore.rules`. |
| `App Check token is invalid (403)` | Debug build running against enforced App Check | Register the Logcat Debug App Check UUID in Firebase Console → App Check → Manage debug tokens. |
| Room crash after schema update | Added column/table without incrementing DB version | Increment `version` in `ArchiveDatabase.kt` and add explicit `Migration(old, new)`. |

---

## 8. Android Build, Signing, Secrets & Google Play Release Guide

### Local Build Commands
```bash
# Compile & build Debug APK (uses debug.keystore automatically)
./gradlew :app:assembleDebug

# Build signed Release Android App Bundle (.aab) for Google Play
KEYSTORE_PATH="/path/to/my-upload-key.jks" \
STORE_PASSWORD="your-store-password" \
KEY_PASSWORD="your-key-password" \
./gradlew :app:bundleRelease
```

### Environment Secrets Management
- Secrets are injected via the **Secrets Gradle Plugin** reading `.env` (with defaults in `.env.example`) into `BuildConfig`.
- In AI Studio, configure keys in the **Secrets panel**—do **NOT** create `local.properties` or hardcode API keys in Kotlin or Gradle files.

### Google Play Pre-Launch Checklist
- [ ] Replace test `com.google.android.gms.ads.APPLICATION_ID` in `app/src/main/AndroidManifest.xml` with your real AdMob App ID.
- [ ] Replace `PROD_BANNER_AD_UNIT_ID` and `PROD_INTERSTITIAL_AD_UNIT_ID` in `app/src/main/java/com/example/core/ads/AdMobConfig.kt`.
- [ ] Increment `versionCode` and `versionName` in `app/build.gradle.kts`.
- [ ] Declare `FOREGROUND_SERVICE_MEDIA_PLAYBACK` use case in Google Play Console (App Content → Foreground service permissions: continuous audio & video playback with user-visible media controls).
- [ ] If Firebase Auth is enabled, add your Google Play **App Signing SHA-1 & SHA-256** to Firebase Console.
- [ ] Add Privacy Policy URL in Google Play Console (covering AdMob / UMP consent & local storage).

---

## 9. Companion Web App (`web-app/`) — $0 Server Cost

The `/web-app/` directory is a **100% self-contained, zero-build static web application** completely isolated from Android's `:app` Gradle build.

### Deploy Directly from This Repo to Cloudflare Pages (`$0.00/month` — Zero Extra Steps!)

You do **NOT** need to download, copy, or create a separate GitHub repository for `web-app/`. Cloudflare Pages can deploy **only** the `web-app/` folder straight from this repository:

1. **Push to GitHub:** Sync this repository to GitHub (using the AI Studio GitHub button).
2. **Open Cloudflare Pages:** Go to [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
3. **Select Repository:** Pick this GitHub repository and choose your branch (e.g., `main`).
4. **Configure Exact Build Settings:**
   - **Framework preset:** `None`
   - **Build command:** *(leave completely empty)*
   - **Build output directory:** `.` *(just a single dot — or leave empty)*
   - Expand **Root directory (advanced)** → type **`web-app`**
   > **Why `Root directory = web-app` is important:** Setting `Root directory` (instead of only `Build output directory`) tells Cloudflare Pages to treat `web-app/` as the project root—so `web-app/index.html`, `web-app/_redirects`, `web-app/robots.txt`, `web-app/sitemap.xml`, **AND** the bot-only SEO Edge Function (`web-app/functions/[[path]].js`) are all automatically deployed together!
5. **Click `Save and Deploy`:** Within ~15 seconds your live `*.pages.dev` URL is online with unlimited free static bandwidth.
6. *(Optional Pro Tip — Skip Web Rebuilds on Android Commits)* After first deploy, go to **Project Settings → Builds & deployments → Build watch paths → Edit** and set **Include paths** to `web-app/*`. Now editing Android Kotlin code won't even trigger web redeploys!

*(If you ever move `web-app/` into its own standalone repository later, simply leave **Root directory** empty and set **Build output directory** to `.`.)*

### Local Web Testing
```bash
npx serve web-app
# or
python3 -m http.server 8080 --directory web-app
```

---

## 10. AI Coding Agent Playbook (Read Before Editing Code)

This section is written specifically so **any AI Coding Agent** (or new engineer) can safely add features, fix bugs, or extend LibraVault without regressions.

### Hard Guardrails (NEVER Violate)
1. **Signing & Build Integrity:** NEVER delete or modify `debug.keystore`, `debug.keystore.base64`, `signingConfigs` (`release` / `debugConfig`), `compileSdk`, `targetSdk`, `minSdk`, or AGP/Kotlin versions in `app/build.gradle.kts` / `gradle/libs.versions.toml`.
2. **Metadata Sync:** NEVER remove `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` from `metadata.json`. If renaming the app, update BOTH `metadata.json` (`name`) and `app/src/main/res/values/strings.xml` (`app_name`).
3. **No `local.properties`:** Never create or edit `local.properties`.
4. **No Fake Video Playlists:** Never bypass `ArchiveFileGrouper.groupFiles()` (Android) or `groupArchiveFiles()` (Web) when building video player playlists or quality menus. Same-video quality variants MUST stay collapsed under **Settings (⚙️) → Quality**.
5. **Fit Aspect Default:** Always default video aspect ratio to `FIT` (`object-contain`) whenever loading a new video URL.
6. **Zero-Cost Web Rule:** Never add backend media/image proxy routes inside `web-app/functions/`. All media, images, and search JSON must flow directly from the browser to `archive.org`.
7. **XSS & Policy Safety:** In `web-app/`, ALWAYS escape Archive.org metadata (`escapeHtml()`) before injecting into HTML templates. On Android, never request broad storage permissions (`READ_EXTERNAL_STORAGE` / `READ_MEDIA_*`)—use SAF / Android Photo Picker.
8. **Touch Targets & Strings:** On Android, keep all interactive controls ≥ `48.dp` and place user-facing strings in `res/values/strings.xml`.

### "Where to Edit" Quick Cookbook

| Task You Want to Perform | Exact Files to Edit |
| :--- | :--- |
| **Add a new Android screen** | 1. Add route to `presentation/navigation/Screen.kt`<br>2. Register composable in `presentation/navigation/ArchiveMelaNavHost.kt`<br>3. Create screen + ViewModel under `presentation/<feature>/` |
| **Add a new Android Media Hub / Topic** | `presentation/mediahub/MediaHubConfig.kt` & `VideoHubCatalog.kt` |
| **Modify Video Player HUD / Settings / Ambient Glow** | `presentation/player/StudioVideoPlayerContent.kt`, `WatchPageExtraCards.kt`, `MediaPlaybackScreen.kt` |
| **Modify Background Video/Audio Notification** | `core/player/AudioPlaybackService.kt`, `VideoPlaybackNotificationBridge.kt`, `GlobalAudioPlayerManager.kt` |
| **Modify Audio Visualizer / Chapters / Mini Player** | `core/player/VoiceReactiveAudioProcessor.kt`, `presentation/player/StudioAudioPlayerContent.kt`, `presentation/components/MiniAudioPlayer.kt` |
| **Change File/Quality Deduplication Rules** | Update BOTH `domain/model/GroupedArchiveFile.kt` (Android) AND `web-app/js/utils/fileGrouper.js` (Web) to keep 1:1 parity |
| **Add a new Room Database Table / Column** | `data/local/entity/ArchiveEntities.kt` → `ArchiveDaos.kt` → increment `version` + add `Migration` in `ArchiveDatabase.kt` → expose in `ArchiveMelaApplication.kt` |
| **Connect Real Firebase Auth / Firestore** | Follow [Section 7](#7-firebase-developer-integration-guide-step-by-step-technical-playbook); swap `AccountSessionManager` in `presentation/account/AccountMockState.kt` |
| **Update Brand Colors / Typography** | Android: `ui/theme/Color.kt`, `Theme.kt`, `Type.kt` • Web: `web-app/css/tokens.css` |
| **Add a new Web App Route / Page** | Create module in `web-app/js/pages/`, register route in `web-app/js/app.js`, add nav entry if primary |

### Verification Commands After Any Change
```bash
# 1. Verify Android compilation
./gradlew :app:assembleDebug

# 2. Verify all Web App ES Modules syntax (zero errors)
node -e "const fs=require('fs'),p=require('path'),{execFileSync}=require('child_process');(function w(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const f=p.join(d,e.name);if(e.isDirectory())w(f);else if(f.endsWith('.js'))execFileSync('node',['--check',f],{stdio:'inherit'});}})('web-app');console.log('Web JS OK');"
```

---

<div align="center">
  <sub>Built with craft for open knowledge • Powered directly by the <a href="https://archive.org">Internet Archive</a></sub>
</div>
