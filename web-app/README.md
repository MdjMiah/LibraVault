<div align="center">

<img src="docs/screenshots/icon.jpg" alt="LibraVault Logo" width="108" style="border-radius: 24px;" />

# LIBRAVAULT WEB APP

### Open Books, Audiobooks, Cinema & Visual Archives — Pure HTML5, CSS3 & Modular ES2022 JS (`$0.00/mo`)

[![Zero Build](https://img.shields.io/badge/Build-Zero%20Build%20(Pure%20HTML%2FCSS%2FJS)-F5B749)](#2-architecture--0-cost-guardrails)
[![Hosting](https://img.shields.io/badge/Deploy-Cloudflare%20Pages%20(%240)-F38020?logo=cloudflarepages&logoColor=white)](#7-local-preview-github-export--cloudflare-pages-0-deployment)
[![Media Source](https://img.shields.io/badge/Media-Direct%20Internet%20Archive-4FD1A5)](#52-direct-internet-archive-api--caching)
[![PWA Ready](https://img.shields.io/badge/PWA-Installable%20%2B%20Media%20Session-72B8FF)](#3-complete-feature-overview)

**LibraVault Web** is the standalone, zero-build web edition of **LibraVault** (*Books, Audio & Open Archives*)—crafted with 1:1 visual and functional parity to the Android app using the **Sovereign Vault Gold & Nocturnal Obsidian (Dark)** and **Sunlit Champagne Atelier (Light)** design system.

</div>

---

## Table of Contents

1. [Visual UI Showcase (All Pages, Mobile & Light Mode)](#1-visual-ui-showcase-all-pages-mobile--light-mode)
2. [Architecture & `$0` Cost Guardrails](#2-architecture--0-cost-guardrails)
3. [Complete Feature Overview](#3-complete-feature-overview)
4. [Complete File & Module Map](#4-complete-file--module-map)
5. [Deep Dive: How Every Engine Works](#5-deep-dive-how-every-engine-works)
   - [5.1 Clean History Router & Responsive Shell](#51-clean-history-router--responsive-shell)
   - [5.2 Direct Internet Archive API & Caching](#52-direct-internet-archive-api--caching)
   - [5.3 Smart File & Video Quality Variant Grouper](#53-smart-file--video-quality-variant-grouper)
   - [5.4 YouTube-Style Cinema Video Watch Engine](#54-youtube-style-cinema-video-watch-engine)
   - [5.5 Persistent Global Studio Audio Engine & Visualizer](#55-persistent-global-studio-audio-engine--visualizer)
   - [5.6 Local-First Personal Vault Store & JSON Backup](#56-local-first-personal-vault-store--json-backup)
   - [5.7 Design System & Dual Theme Tokens](#57-design-system--dual-theme-tokens)
   - [5.8 Dynamic SEO, OpenGraph & Bot-Only Edge Function](#58-dynamic-seo-opengraph--bot-only-edge-function)
6. [Optional Firebase Web Integration Guide (Developer Playbook)](#6-optional-firebase-web-integration-guide-developer-playbook)
   - [6.1 When to Add Firebase vs Stay Local-Only](#61-when-to-add-firebase-vs-stay-local-only)
   - [6.2 Firebase Console Web App Setup & Authorized Domains](#62-firebase-console-web-app-setup--authorized-domains)
   - [6.3 Adding Google Sign-In & Firestore Sync (Zero-Build ES Modules)](#63-adding-google-sign-in--firestore-sync-zero-build-es-modules)
   - [6.4 Production Zero-Trust `firestore.rules` (Shared with Android)](#64-production-zero-trust-firestore-rules-shared-with-android)
   - [6.5 Firebase App Check (reCAPTCHA v3) & Troubleshooting](#65-firebase-app-check-recaptcha-v3--troubleshooting)
7. [Local Preview, GitHub Export & Cloudflare Pages `$0` Deployment](#7-local-preview-github-export--cloudflare-pages-0-deployment)
8. [AI Coding Agent Playbook (Read Before Editing Code)](#8-ai-coding-agent-playbook-read-before-editing-code)

---

## 1. Visual UI Showcase (All Pages, Mobile & Light Mode)

| Explore Home & Floating Mini Audio Player | YouTube-Style Video Watch & Unified ⚙️ Settings |
| :---: | :---: |
| ![Explore Home](docs/screenshots/explore_home.jpg) | ![Video Watch](docs/screenshots/video_watch.jpg) |

| Full-Bleed Studio Audiobook Player | Book Details & 4 Quick-Action Tiles |
| :---: | :---: |
| ![Studio Audio Player](docs/screenshots/audio_player.jpg) | ![Book Details](docs/screenshots/book_details.jpg) |

| Distraction-Free Book Reader | Creator Profile & Media Hub |
| :---: | :---: |
| ![Book Reader](docs/screenshots/book_reader.jpg) | ![Creator Profile](docs/screenshots/creator_library.jpg) |

| High-Res Image Lightbox | My Library, Reading Goal & JSON Backup |
| :---: | :---: |
| ![Image Lightbox](docs/screenshots/image_lightbox.jpg) | ![Library & Tools](docs/screenshots/library_tools.jpg) |

| Mobile Dark + Sunlit Parchment Light Mode | Modals (Cite / Sleep Timer / Filter) & Footer |
| :---: | :---: |
| ![Mobile & Light Mode](docs/screenshots/mobile_light.jpg) | ![Modals & Footer](docs/screenshots/modals_footer.jpg) |

---

## 2. Architecture & `$0` Cost Guardrails

LibraVault Web runs **100% inside the user's browser** with **zero npm build steps**, **zero paid servers**, and **zero media bandwidth egress on your host**.

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                    User's Web Browser (Static SPA)                      │
│  • index.html + 4 CSS files + 20 ES2022 JS Modules (~120 KB total)      │
│  • localStorage Vault (Bookmarks, Watch Later, Goals, Resume, Theme)    │
│  • HTML5 Cinema <video>, Persistent Global <audio>, Canvas Visualizers  │
└───────────────┬─────────────────────────────────────┬───────────────────┘
                │ 1. Search & Metadata JSON           │ 2. Direct Media Streams
                │    (10-min Memory + Session Cache)  │    (MP4, MP3, PDF, JPG)
                ▼                                     ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    Internet Archive (archive.org)                       │
│  • /advancedsearch.php?output=json   • /metadata/{identifier}           │
│  • /services/img/{identifier}        • /download/{identifier}/{file}    │
│  • /embed/{identifier} (Official BookReader)                            │
└─────────────────────────────────────────────────────────────────────────┘
   Cloudflare Pages serves ONLY tiny static HTML/CSS/JS (unlimited free!)
   0 bytes of video, audio, PDF, or image bandwidth ever touch your host!
```

### Hard Cost-Prevention Rules
1. **Never Proxy Media or Images:** Never create serverless routes that download or pipe `.mp4`, `.mp3`, `.pdf`, or `.jpg` files from `archive.org`. Always load directly from `archive.org`.
2. **Bot-Only Edge SEO:** `functions/[[path]].js` bypasses normal human visitors completely (`return next()`) and runs only for search/social bots with `s-maxage=86400` edge caching (well within Cloudflare's free 100,000 requests/day quota).
3. **Zero Mandatory Cloud DB:** Personal bookmarks, history, watch later, followed creators, audio resume timestamps, and reading goals live in `localStorage` with instant `.json` Export/Import Backup.

---

## 3. Complete Feature Overview

- **Responsive Luxury Shell:**
  - **Desktop / Tablet (`>= 768px`):** Collapsible Left Navigation Rail/Sidebar + Sticky Frosted Search Topbar + Theme Toggle + Floating Bottom Mini Audio Player + 4-Column Luxury Footer.
  - **Mobile (`< 768px`):** Frosted Floating 5-Tab Bottom Navigation (**Explore, Books, Audio, Video, Images**) + Docked Mini Audio Player cleanly above it.
- **Discovery & Search:**
  - **Explore Home (`/`):** Auto-rotating Hero Spotlight Carousel, Continue Exploring rail (from local history), 4 live shelves (Trending Books, Classic Audiobooks, Featured Cinema, Vintage Visual Archives), and Subject Collections.
  - **4 Dedicated Media Hubs (`/books`, `/audio`, `/video`, `/images`):** Domain-accented banners, curated topic pills, sort dropdown (`Most Popular`, `Newest`, `Highest Rated`, `Oldest`), and Load More pagination.
  - **Unified Search (`/search`):** Debounced instant search, Media Type filter tabs, Filter Modal (Sort, Language, Year From/To), and Recent Search chips.
  - **Procedural Fallback Cover Art:** Whenever an Archive.org thumbnail fails to load, renders a gilded typographic `Fraunces` cover with deterministic palette instead of a broken image.
- **Full Playback ("All Media Playable"):**
  - **YouTube-Style Video Watch (`/watch/:id`):** Custom Cinema HUD, Fit default (`Fit`/`Fill`/`Stretch`), live 24×14 canvas Ambient Top-Edge Glow, Unified **⚙️ Settings** overlay (`Quality ›` & `Speed ›`), keyboard shortcuts (`Space/K`, `J/L`, `←/→`, `M`, `F`, `↑/↓`), mobile double-tap `±10s`, 5-second Auto-Play Next countdown, OS/lock-screen Media Session API, Creator row with `+ Follow`, Segmented Like/Dislike, real Archive.org community reviews, conditional multi-episode playlist, and 4-tier Up Next discovery.
  - **Studio Audio Player (`/audio/:id`) & Persistent Mini Player:** Audio never stops when switching pages! Rotating vinyl cover art, real-time circular Voice-Reactive Canvas Visualizer + top-bar toggle switch, cleaned human-readable Chapters & Tracks drawer, playback speed (`0.75x–2.0x`), Sleep Timer (`15m/30m/45m/60m/End of Chapter`), resume position saving, and Media Session API.
  - **Item Details (`/item/:id`) & Distraction-Free Book Reader (`/read/:id`):** Blurred cover hero, clickable Creator chip, **4 Uniform Glass-Bevel Quick-Action Tiles** (`Download`, `Save`, `Share`, `Files`), compact 3-dot overflow menu (`Save`, `Share`, `Archive`, `Copy`, `Cite` APA/MLA/BibTeX), Archive.org BookReader embed + Direct PDF & Plain Text fallbacks, Night/Sepia/Light ambiance toggle, fullscreen, and live Daily Reading Goal timer.
  - **High-Res Image Lightbox (`/image/:id`):** Wheel/button/double-click zoom, pointer drag pan, multi-image strip + keyboard Left/Right arrows, Artwork Metadata drawer, and direct high-res download.
- **Personal Vault & Tools:**
  - **Creator Profile (`/creator/:name`):** Gradient initials hero, deterministic follower count, synced `+ Follow` toggle, and live media-filtered catalog.
  - **My Library (`/library`):** Tabs for Saved Bookmarks, Watch Later, Following Creators, and History.
  - **Studio Tools & Settings (`/tools`, `/settings`):** Daily Reading Goal ring & streak tracker, Quick APA/MLA/BibTeX Citation Builder, **Export/Import JSON Backup**, Dark/Light/System Theme switcher, Auto-Play & Visualizer toggles, and Session Cache Clear button.

---

## 4. Complete File & Module Map

```text
web-app/
├── index.html                        # Semantic HTML5 shell, Google Fonts, pre-paint theme guard, SEO/JSON-LD, global <audio>
├── _redirects                        # Cloudflare Pages SPA fallback: /* /index.html 200
├── robots.txt                        # Allows full crawling + sitemap pointer
├── sitemap.xml                       # Core discovery hub routes for Google Search Console
├── manifest.json                     # Installable PWA Web App Manifest
├── README.md                         # Standalone A-to-Z documentation & AI Agent handbook (this file)
├── docs/screenshots/                 # 11 bundled UI preview screenshots for standalone GitHub README
├── functions/
│   └── [[path]].js                   # Optional Cloudflare Pages Function: bot-only 24h-cached OG & JSON-LD injector
├── css/
│   ├── tokens.css                    # Obsidian Dark & Parchment Light CSS variables, fonts, shimmer & pulse keyframes
│   ├── layout.css                    # Sidebar, Sticky Topbar, Mobile 5-Tab Nav, 4-Column Footer, Mini Audio Bar, Modals, Toasts
│   ├── components.css                # Hero Spotlight, Media Cards, Procedural Covers, Details 4-Tile Strip, Reviews, Tools
│   └── players.css                   # Cinema Video Stage, Ambient Glow, ⚙️ Settings Overlay, Studio Audio + Vinyl, Reader, Lightbox
└── js/
    ├── app.js                        # Main bootstrap: Shell, Topbar, Footer, Audio Engine init, Theme listener, Route registry
    ├── router.js                     # Clean History API router (/watch/:id, /item/:id, etc.) + automatic file:// hash fallback
    ├── services/
    │   └── archiveApi.js             # Direct archive.org Search/Metadata client, 10-min TTL cache, Solr sanitizer, 4-tier Related
    ├── store/
    │   └── libraryStore.js           # localStorage state pub/sub (Bookmarks, Watch Later, Following, History, Goals, JSON Backup)
    ├── utils/
    │   ├── format.js                 # XSS-safe escapeHtml, stripHtml, timecode/bytes/count formatters, citations, SVG icons
    │   ├── fileGrouper.js            # 1:1 port of Android ArchiveFileGrouper (video deduplication, junk filter, format priority)
    │   └── seo.js                    # Dynamic document.title, description, canonical, OG tags, and JSON-LD schema updater
    ├── components/
    │   ├── ui.js                     # Media Card, Procedural Fallback Cover, Skeletons, Modals, Citation Modal, Share, Footer, Toasts
    │   └── audioEngine.js            # Persistent global HTML5 <audio>, Web Audio AnalyserNode + fallback, Sleep Timer, Mini Player
    └── pages/
        ├── explorePage.js            # / — Hero Spotlight, Continue Rail, 4 Live Shelves, Subject Collections
        ├── hubPage.js                # /books, /audio, /video, /images — Domain Hubs with topics, sort & pagination
        ├── searchPage.js             # /search — Debounced search, tabs, Language/Year/Sort filter modal, recent pills
        ├── itemDetailsPage.js        # /item/:id — Hero, 4 Quick Tiles, 3-Dot Menu, Grouped Files, Reviews, Similar Works
        ├── bookReaderPage.js         # /read/:id — BookReader embed + Direct PDF/TXT fallback, Ambiance, Reading Goal timer
        ├── imageLightboxPage.js      # /image/:id — Zoom/pan Lightbox, multi-image strip, metadata drawer
        ├── videoWatchPage.js         # /watch/:id — Cinema Player, Ambient Glow, ⚙️ Quality/Speed, Reviews, Conditional Playlist, Up Next
        ├── audioPlayerPage.js        # /audio/:id — Vinyl + Circular Visualizer, Cleaned Chapters, Speed & Sleep Timer
        ├── creatorPage.js            # /creator/:name — Avatar, Follow sync, live media-filtered creator catalog
        └── libraryToolsPage.js       # /library, /tools, /settings — Vault tabs, Goal Ring, JSON Backup, Theme & Preferences
```

---

## 5. Deep Dive: How Every Engine Works

### 5.1 Clean History Router & Responsive Shell
- `js/router.js` uses `window.history.pushState` on `http:`/`https:` so every page has clean, indexable URLs (`/item/prideandprejudic00aust`, `/watch/DuckandC1951`, `/creator/LibriVox`), and automatically falls back to `#/` hash routing if opened directly via `file://`.
- Internal links use `<a href="..." data-nav>` so clicks intercept cleanly without full-page reloads (keeping `audioEngine` playing continuously!).
- Every route handler can return an optional **cleanup function** (automatically invoked before switching routes) to remove `keydown` listeners, stop `requestAnimationFrame` loops, clear timers, and unload `<video>` buffers cleanly.

### 5.2 Direct Internet Archive API & Caching
- `js/services/archiveApi.js` fetches directly from:
  - `https://archive.org/advancedsearch.php?output=json`
  - `https://archive.org/metadata/{identifier}`
  - `https://archive.org/services/img/{identifier}`
  - `https://archive.org/download/{identifier}/{file}`
- **Caching (`CACHE_TTL_MS = 10 min`):** Results are cached in both an in-memory `Map` and `sessionStorage` (`lv_cache_*`), preventing redundant API hits on back/forward navigation.
- **4-Tier Cascading Related Discovery (`getRelatedItems`):** Queries in order: (1) Same Creator → (2) Same Subject → (3) Same Collection → (4) Popular works in the same media type, deduplicating against the current item.

### 5.3 Smart File & Video Quality Variant Grouper
`js/utils/fileGrouper.js` mirrors Android's `ArchiveFileGrouper` 1:1:
1. **`isSystemJunkFile()`:** Removes `__ia*`, `.thumbs/`, `*_thumb.*`, `*_itemimage.*`, `*_spectrogram.png`, `*_hocr*`, `*_scandata.xml`, `*_meta.xml`, `.torrent`, `.sqlite`.
2. **`getCanonicalStem()`:** Repeatedly strips stacked trailing quality/codec suffixes (`.ia`, `_512kb`, `_720p`, `_480p`, `_h264`, `_vbr`, `_mp4`, `_webm`, etc.).
3. **`areSameVideoContent()`:** Merges video variants within an item if they share the same alphanumeric stem, cleaned title, or identical duration within **±2.5 seconds** without distinct episode/part numbers.
4. **Result:** Single-video items with 5 encodings collapse into **1 canonical video** (no fake "Playlist Videos" panel!), placing all resolutions inside **Settings (⚙️) → Quality**. True multi-episode items (`groupedVideos.length > 1`) display the **Playlist Videos** card and dynamically swap available qualities per episode.

### 5.4 YouTube-Style Cinema Video Watch Engine
`js/pages/videoWatchPage.js`:
- **Fit Default:** Resets `aspectIdx = 0` (`object-fit: contain`) whenever `applySource()` loads a video; toggleable between `Fit`, `Fill` (`cover`), and `Stretch` (`fill`).
- **Live Ambient Top-Edge Glow:** Every 550ms while playing, draws the current video frame onto an offscreen `24×14` `<canvas>`, skips black letterbox pixels (`luma <= 22`), averages the top visible row color, and transitions `#watch-ambient-glow` smoothly. If CORS restricts `getImageData` on a stream, falls back cleanly to a warm gold ambient radial glow.
- **Unified Settings Overlay (`#vid-settings-overlay`):** Two root options (`Quality ›` and `Playback Speed ›`) switching in-place. Changing quality captures `video.currentTime` and `wasPlaying` and resumes seamlessly at the exact timestamp.
- **OS Lock-Screen & Media Controls:** Publishes title, creator, artwork, `play`, `pause`, `seekbackward`, `seekforward`, and `nexttrack` to `navigator.mediaSession`.

### 5.5 Persistent Global Studio Audio Engine & Visualizer
`js/components/audioEngine.js` + `js/pages/audioPlayerPage.js`:
- Mounts a single `<audio id="global-audio-el">` at the document root outside `#page-root`.
- Automatically persists `{ trackIndex, timeSec }` every 5 seconds into `libraryStore` so returning to an audiobook resumes right where you paused.
- Renders a 40-bar circular **Voice-Reactive Visualizer** on `<canvas>` around the rotating vinyl cover driven by `AudioContext.createAnalyser()` (with an automatic smooth harmonic fallback if an Archive.org CDN node omits `Access-Control-Allow-Origin` on raw audio bytes).
- `#mini-audio-bar` auto-hides while viewing that item's full `/audio/:id` player and auto-appears across all other pages.

### 5.6 Local-First Personal Vault Store & JSON Backup
`js/store/libraryStore.js` stores all user data under `localStorage["libravault_web_store_v1"]`:
- `bookmarks[]`, `watchLater[]`, `followedCreators[]`, `history[]`, `recentSearches[]`, `likes{}`
- `audioResume{ [identifier]: { trackIndex, timeSec, updatedAt } }`
- `readingGoal: { dailyMinutesTarget, todayDate, todayMinutes, streakDays, totalMinutes }` (auto-rolls over streaks daily)
- `settings: { themeMode, autoPlayNext, sidebarCollapsed, visualizerEnabled }`
- `exportJson()` & `importJson()` enable 1-click zero-cloud backup & cross-device transfer from `/tools`.

### 5.7 Design System & Dual Theme Tokens
Defined in `css/tokens.css` (exact 1:1 match with Android `Color.kt`):
- **Pre-paint theme script** in `index.html` sets `data-theme="dark" | "light"` before CSS loads, preventing white/dark flicker.
- **Dark (Obsidian):** Canvas `#0A0D14`, Surface `#111622`, Sovereign Gold `#F5B749`, Champagne `#FFDF9B`, Ivory Ink `#F3EFE6`.
- **Light (Parchment):** Canvas `#F5EFE3`, Surface `#FFFDF9`, Royal Gold `#C26C08`, Espresso Ink `#1A1510`.

### 5.8 Dynamic SEO, OpenGraph & Bot-Only Edge Function
- **Client-side (`js/utils/seo.js`):** Updates `<title>`, `<meta name="description">`, `<link rel="canonical">`, `og:*` tags, and injects Schema.org JSON-LD (`Book`, `VideoObject`, `AudioObject`, `ImageObject`) on every navigation.
- **Edge-side (`functions/[[path]].js`):** Automatically active when deployed on Cloudflare Pages. Detects crawlers (`Googlebot`, `Bingbot`, `WhatsApp`, `Twitterbot`, `facebookexternalhit`, `TelegramBot`, `Discordbot`) on `/item/:id`, `/watch/:id`, `/audio/:id`, `/read/:id`, and `/image/:id`, fetches `/metadata/{id}` once with `cacheTtl: 86400`, and returns HTML with populated `<title>`, `og:image`, and JSON-LD so rich link previews and Google indexing work natively at `$0` cost.

---

## 6. Optional Firebase Web Integration Guide (Developer Playbook)

By default, LibraVault Web requires **zero Firebase** and runs completely free with `localStorage` + JSON Backup. Follow this guide **only if you want optional Google Sign-In & multi-device Cloud Firestore sync** shared with your Android app.

### 6.1 When to Add Firebase vs Stay Local-Only
- **Stay Local-Only (Default):** Zero setup, zero auth friction, 100% private, `$0.00/month` guaranteed forever.
- **Add Optional Firebase Sync:** Best if you want users to sign in with the same Google Account on both the **LibraVault Android App** and **LibraVault Web App** so bookmarks, watch later, and reading streaks stay synchronized across phone and desktop.

### 6.2 Firebase Console Web App Setup & Authorized Domains
1. Open the **same Firebase project** used by your Android app in [Firebase Console](https://console.firebase.google.com/).
2. Click **Project Settings → General → Your apps → Add app → Web (`</>`)** and register `LibraVault Web`.
3. Copy the generated `firebaseConfig` object (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).
4. **CRITICAL — Add Authorized Domains:** Go to **Authentication → Settings → Authorized domains** and add:
   - `localhost` (for local testing)
   - `your-project.pages.dev` (your Cloudflare Pages preview/production domain)
   - `yourdomain.com` (if using a custom domain)
   > Without adding your `.pages.dev` / custom domain here, Google Sign-In will fail with `auth/unauthorized-domain`.
5. Ensure **Authentication → Sign-in method → Google** is enabled.

### 6.3 Adding Google Sign-In & Firestore Sync (Zero-Build ES Modules)
Because LibraVault Web uses native browser ES Modules (no bundler required), you can import Firebase Web SDK v11 directly from Google's official gstatic CDN inside a new file `js/services/firebaseSync.js`:

```javascript
// Example: web-app/js/services/firebaseSync.js (optional — create only when enabling cloud sync)
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js';
import { getFirestore, doc, setDoc, collection, getDocs, deleteDoc } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'YOUR_WEB_API_KEY',
  authDomain: 'YOUR_PROJECT.firebaseapp.com',
  projectId: 'YOUR_PROJECT_ID',
  appId: 'YOUR_WEB_APP_ID'
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  return signInWithPopup(auth, provider);
}

export async function syncBookmarkToCloud(uid, item) {
  await setDoc(doc(db, 'users', uid, 'bookmarks', item.identifier), {
    ...item,
    syncedAt: Date.now()
  });
}
```

> **Architecture Tip:** Keep `libraryStore.js` as the immediate synchronous UI source of truth, and mirror writes asynchronously to Firestore only when `auth.currentUser != null`. Never mirror Internet Archive catalog items into Firestore—sync only small user records!

### 6.4 Production Zero-Trust `firestore.rules` (Shared with Android)
Use the exact same owner-scoped rules as the Android app so both platforms read/write the same user vault safely:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isOwner(uid) {
      return request.auth != null && request.auth.uid == uid;
    }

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

### 6.5 Firebase App Check (reCAPTCHA v3) & Troubleshooting
- **App Check on Web:** In Firebase Console → **App Check → Apps → LibraVault Web → reCAPTCHA v3** (or reCAPTCHA Enterprise), register your site key and initialize `initializeAppCheck(app, { provider: new ReCaptchaV3Provider('SITE_KEY'), isTokenAutoRefreshEnabled: true })`.
- **Common Web Firebase Errors:**
  - `auth/unauthorized-domain`: Add your Cloudflare Pages `.pages.dev` or custom domain in Firebase Console → Authentication → Settings → Authorized domains.
  - `auth/popup-blocked`: Trigger `signInWithGoogle()` directly inside a user `click` handler (never inside `async` delays before click).
  - `permission-denied`: Verify `auth.currentUser?.uid` matches the `users/{uid}` document path in `firestore.rules`.

---

## 7. Local Preview, GitHub Export & Cloudflare Pages `$0` Deployment

### 1. Run Locally (Zero Install)
```bash
# Option A: Node
npx serve .

# Option B: Python 3
python3 -m http.server 8080
```
Open `http://localhost:8080` in your browser.

### 2. Publish `web-app/` as Its Own Standalone GitHub Repository
If copying out of the combined Android monorepo:
```bash
# Copy web-app/ contents into a fresh standalone folder/repo
cp -r web-app/ ../libravault-web
cd ../libravault-web
git init
git add .
git commit -m "Initial LibraVault Web App release"
git branch -M main
git remote add origin https://github.com/<your-username>/libravault-web.git
git push -u origin main
```

### 3. Deploy to Cloudflare Pages (`$0.00/month` — Zero Extra Steps!)

#### Option A — Direct from the Combined Android + Web Repo (Recommended, No Download Needed!)
1. Push your combined repository to GitHub.
2. Open [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
3. Select your repository and branch (`main`), then enter these **exact settings**:
   - **Framework preset:** `None`
   - **Build command:** *(leave completely empty)*
   - **Build output directory:** `.` *(single dot)*
   - Expand **Root directory (advanced)** → enter **`web-app`**
   > **Why `Root directory = web-app` matters:** It ensures Cloudflare Pages detects `web-app/index.html`, `web-app/_redirects`, `web-app/robots.txt`, `web-app/sitemap.xml`, **AND** `web-app/functions/[[path]].js` (the bot-only SEO/OpenGraph Edge function) automatically!
4. Click **Save and Deploy** — live in ~15 seconds at `https://<your-project>.pages.dev`.
5. *(Optional)* In **Settings → Builds & deployments → Build watch paths**, set **Include paths = `web-app/*`** so Android-only commits don't trigger unnecessary web redeploys.

#### Option B — From a Standalone `web-app` Repository
1. Follow the same Cloudflare Pages steps above, leaving **Root directory (advanced)** empty and **Build output directory** set to `.`.
2. *(Optional SEO)* After connecting a custom domain, update the domain inside `sitemap.xml` and submit `/sitemap.xml` in **Google Search Console**.

---

## 8. AI Coding Agent Playbook (Read Before Editing Code)

Read this section before making any code edits, feature additions, or refactors to `web-app/`.

### Hard Guardrails (NEVER Violate)
1. **Zero Build Dependencies:** Keep `web-app/` 100% pure HTML5, CSS3, and native browser ES2022 Modules (`import ... from './...'` with explicit `.js` file extensions). Do NOT introduce Webpack/Vite/TypeScript compilation requirements unless the user explicitly asks to migrate frameworks.
2. **XSS Prevention (Mandatory):** ALL metadata coming from `archive.org` (titles, creators, descriptions, reviews, filenames, subjects) is untrusted external text. ALWAYS wrap dynamic values in `escapeHtml()` from `js/utils/format.js` when constructing HTML strings, or assign via `.textContent`.
3. **Zero Server Media Proxies:** Never route Archive.org videos, audio, PDFs, or images through `functions/[[path]].js` or any external proxy.
4. **Preserve Video Deduplication:** Never bypass `groupArchiveFiles()` in `js/utils/fileGrouper.js`. Same-video quality variants must stay collapsed inside **Settings (⚙️) → Quality** and must NEVER trigger the "Playlist Videos" card.
5. **Preserve Fit Default & Persistent Audio:** Video Watch must always start in `Fit` (`object-fit: contain`) on every new video load. Never destroy `#global-audio-el` during route transitions.
6. **Clean Route Cleanup:** Any page attaching `window` event listeners, `setInterval`, or `requestAnimationFrame` MUST return a cleanup function from its `render*Page()` handler so `router.js` disposes it cleanly on navigation.
7. **Theme Parity:** Never hardcode hex colors inside JS page templates when a CSS custom property from `css/tokens.css` exists (`var(--brand-gold)`, `var(--text-primary)`, `var(--bg-surface)`, etc.) so both **Obsidian Dark** and **Parchment Light** themes stay visually flawless.

### "Where to Edit" Quick Cookbook

| Task You Want to Perform | Exact Files to Edit |
| :--- | :--- |
| **Add a new page / route** | 1. Create `js/pages/<feature>Page.js` exporting `render<Feature>Page({ root, params, query, navigate })`<br>2. Register route with `router.add('/path', ...)` in `js/app.js`<br>3. Add link in `PRIMARY_NAV` or `SECONDARY_NAV` (`js/app.js`) if top-level |
| **Add/modify Media Hub topics or collections** | `js/pages/hubPage.js` (`HUB_CONFIG`) and `js/pages/explorePage.js` (`SUBJECT_COLLECTIONS`) |
| **Modify Video Watch controls, Ambient Glow, or ⚙️ Settings** | `js/pages/videoWatchPage.js` + `css/players.css` |
| **Modify Persistent Audio Engine, Visualizer, or Mini Player** | `js/components/audioEngine.js`, `js/pages/audioPlayerPage.js`, `css/players.css` |
| **Modify Book Reader modes or Reading Goal timer** | `js/pages/bookReaderPage.js` + `js/store/libraryStore.js` |
| **Modify Item Details 4-Tile Strip or Citation Formats** | `js/pages/itemDetailsPage.js` + `js/utils/format.js` (`buildCitations`) |
| **Update File / Video Quality Grouping Rules** | `js/utils/fileGrouper.js` |
| **Add a new persistent user preference / vault field** | `js/store/libraryStore.js` (`DEFAULT_STATE` + getter/setter) + `js/pages/libraryToolsPage.js` |
| **Update Theme Colors, Typography, or Footer** | `css/tokens.css`, `css/layout.css`, `js/components/ui.js` (`renderGlobalFooter`) |
| **Update Bot SEO / OpenGraph Edge Tags** | `js/utils/seo.js` + `functions/[[path]].js` |

### Verification Commands After Any Change
Run from inside `web-app/` (or adjust paths from parent repo):
```bash
# 1. Verify syntax of every JS module (0 syntax errors)
node -e "const fs=require('fs'),p=require('path'),{execFileSync}=require('child_process');(function w(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const f=p.join(d,e.name);if(e.isDirectory())w(f);else if(f.endsWith('.js'))execFileSync('node',['--check',f],{stdio:'inherit'});}})('.');console.log('All JS modules syntax OK');"

# 2. Verify Smart Video Quality Grouper deduplication
node --input-type=module -e "import { groupArchiveFiles } from './js/utils/fileGrouper.js'; const g = groupArchiveFiles('DuckandC1951', [{name:'DuckandC1951.ia.mp4',height:720,length:'554.2'},{name:'DuckandC1951_512kb.mp4',height:360,length:'554.0'},{name:'DuckandC1951.ogv',height:480,length:'554.1'},{name:'__ia_thumb.jpg',format:'Item Tile'}]); if (g.length !== 1 || g[0].variants.length !== 3) throw new Error('Grouper failed'); console.log('Grouper OK');"
```

---

<div align="center">
  <sub>Built with craft for open knowledge • 100% Direct Browser Streaming from <a href="https://archive.org">Internet Archive</a></sub>
</div>
