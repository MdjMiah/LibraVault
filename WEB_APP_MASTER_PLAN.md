# LibraVault Web App — Complete A-to-Z Master Plan ($0 Server Cost)

> **Purpose:** This document is a complete, **AI-Agent-ready engineering & design specification** to build the web version of **LibraVault** (*Books, Audio & Open Archives*) at the exact same luxury quality level as the Android app — with **guaranteed $0 server/bandwidth bills** and full playback for **Videos, Audiobooks/Audio, Books/PDFs, and High-Res Images**.

---

## 0. Complete Visual UI Mockups (All 8 Pages)

### 1. Explore Home & Floating Mini Audio Player
![Explore Home UI](src/assets/images/web_explore_home_1797530085744.jpg)

### 2. YouTube-Style Cinema Video Watch Page (Ambient Top Glow + Unified Settings Overlay)
![Video Watch Page UI](src/assets/images/web_video_watch_1797530088676.jpg)

### 3. Full-Bleed Studio Audiobook Player & Chapters Drawer
![Studio Audio Player UI](src/assets/images/web_audio_player_1797530090039.jpg)

### 4. Book Details Page (4 Quick-Action Tiles + Compact 3-Dot Menu + Files)
![Book Details Page UI](src/assets/images/web_book_details_1797530127709.jpg)

### 5. Distraction-Free In-Browser Book Reader
![In-Browser Book Reader UI](src/assets/images/web_book_reader_1797530130160.jpg)

### 6. Creator Profile & Media Hub
![Creator Profile & Media Hub UI](src/assets/images/web_creator_library_1797530131204.jpg)

### 7. High-Res Image Lightbox & Artwork Metadata Drawer
![High-Res Image Lightbox UI](src/assets/images/web_image_lightbox_1797530172511.jpg)

### 8. My Library, Daily Reading Goal & Zero-Cloud Backup Tools
![My Library & Studio Tools UI](src/assets/images/web_library_tools_1797530174558.jpg)

---

## 0B. Full-Page Top-to-Bottom Scrollable Layouts (Header → Mid → Footer), Mobile & Modals

These vertical full-page blueprints show **every section from top navigation bar through middle content down to the complete footer** so the visual design stays 100% consistent across the entire scroll:

### A. Full-Page Explore Home (Header → Hero → Continue Strip → Shelves → Subjects → Footer)
![Full-Page Explore Home](src/assets/images/fullpage_explore_home_1797532593184.jpg)

### B. Full-Page Video Watch (Player → Creator → Pills → Expanded Description & Reviews → More Cinema → Footer)
![Full-Page Video Watch](src/assets/images/fullpage_video_watch_1797532596156.jpg)

### C. Full-Page Book Details (Hero → 4 Tiles → Synopsis & Files → Community Reviews → Similar Classics → Footer)
![Full-Page Book Details](src/assets/images/fullpage_book_details_1797532596931.jpg)

### D. Full-Page Search & Media Hub Discovery (Category Pills → Filter Strip → 4-Col Grid → Pagination → Footer)
![Full-Page Search & Media Hubs](src/assets/images/fullpage_search_hubs_1797532639653.jpg)

### E. Mobile Dark Mode + Mobile Watch Page + Light Mode (Sunlit Archival Parchment `#F5EFE3`)
![Mobile & Light Mode Showcase](src/assets/images/fullpage_mobile_light_1797532642963.jpg)

### F. Modals (Cite APA/MLA/BibTeX, Sleep Timer & Speed, Search Filter Drawer) & Global Luxury Footer Close-Up
![Modals & Footer Spec Sheet](src/assets/images/fullpage_modals_footer_1797532643449.jpg)

### Global Footer Structure (Shared Across All Scrollable Pages)
- Top edge: thin horizontal Sovereign Gold hairline (`linear-gradient(90deg, transparent, rgba(245,183,73,0.45), transparent)`).
- **4 Columns on Desktop (stacked cleanly on Mobile):**
  1. **Brand Column:** `LIBRAVAULT` (`Cinzel` gold serif wordmark) + `"Open Public Archives • 100% Browser Direct • Zero Tracking"`.
  2. **Browse:** Books, Audiobooks, Cinema & Video, High-Res Images, Featured Creators.
  3. **Library & Tools:** My Bookmarks, Watch Later, Daily Reading Goal, Export/Import JSON Backup.
  4. **Archive & Info:** Powered by Internet Archive (`archive.org`), Public Domain Notice, Privacy (Local-Only Data), About.
- **Bottom Legal Bar:** Copyright notice + direct Internet Archive attribution + extra bottom padding (`pb-24`) when the Floating Mini Audio Player is active so footer links are never covered.

---

## 1. Zero-Cost Architecture & Hard Cost-Prevention Rules

To guarantee **$0.00/month hosting & bandwidth bills** (avoiding Firebase Blaze / Cloud Run egress charges completely):

| Layer | Recommended Choice | Monthly Cost | Why |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | **React 19 + TypeScript + Vite (Static SPA)** + Tailwind CSS v4 | **$0** | Builds into lightweight static HTML/CSS/JS bundles (~250 KB gzipped); runs 100% in the user's browser. |
| **Static Hosting & CDN** | **Cloudflare Pages (Free Plan)** | **$0** | **Unlimited static bandwidth** (no credit card required, zero overage charges). |
| **SEO / Dynamic Indexing** | Clean History URLs (`/item/:id`, `/watch/:id`, `/creator/:name`) + `sitemap.xml` + optional **Cloudflare Pages Function** (HTML meta/OG tag injection only, cached 24h via `Cache-Control: s-maxage=86400`) | **$0** | Free tier includes 100,000 Edge requests/day (3M/month); only tiny ~4 KB HTML meta runs on Edge. |
| **Data & Media APIs** | **Direct Browser → Internet Archive (`archive.org`)** | **$0** | Search JSON, Metadata JSON, Video MP4/WebM, Audio MP3/OGG, BookReader embeds, and Cover Images go **directly from Archive.org to the user's browser** (**0 bytes** through your host!). |
| **User Persistence** | **Browser `localStorage` + `IndexedDB`** + JSON Backup Export/Import | **$0** | Stores Bookmarks, Watch Later, Followed Creators, Recently Viewed, Reading Goals, Theme, and Audio Resume Position with **0 database reads**. |

### Mandatory Anti-Bill Guardrails (For the AI Agent)
1. **NO Backend Media/API Proxy:** Never create `/api/proxy` or serverless functions that download/stream videos, audio, PDFs, or images from Archive.org.
2. **NO Server Image Optimization:** Never route Archive.org thumbnails through `/_next/image` or any paid image optimizer. Use native `<img loading="lazy" decoding="async" src="https://archive.org/services/img/{id}" />`.
3. **NO Firestore / Cloud Database:** All personal state lives locally in `IndexedDB`/`localStorage` with an instant **Export / Import JSON** backup tool.
4. **Client-Side Caching:** Cache Archive.org Search & Metadata JSON responses in memory + `sessionStorage` (TTL 10 min) so revisiting a page or switching tabs makes zero duplicate requests.

---

## 2. Exact Brand & Design System (1:1 Match with Android App)

### Identity: *"Sovereign Vault Gold & Nocturnal Obsidian"* (Dark) + *"Sunlit Champagne Atelier"* (Light)

#### Typography (Google Fonts — loaded cleanly via `<link>` with `display=swap`)
1. **Brand Wordmark:** `Cinzel` (`600, 700, 800`) — `LIBRAVAULT` logo header.
2. **Editorial Serif:** `Fraunces` (`500, 600, 700, 800`) — Hero headlines, book titles, book cover artwork.
3. **Display Sans:** `Outfit` (`500, 600, 700, 800`) — Section headings, card titles, primary buttons.
4. **UI Body Sans:** `Plus Jakarta Sans` (`400, 500, 600, 700`) — Descriptions, reviews, labels.
5. **Tabular Monospace:** `JetBrains Mono` (`500, 600, 700`) — Timecodes (`02:14 / 12:14`), quality pills (`MP4 • 720p`), file sizes, eyebrows (`tabular-nums`).

#### Exact Color Tokens (CSS Custom Properties)

**Dark Mode (Default Studio Theme):**
- `--bg-canvas`: `#0A0D14` (Midnight Obsidian)
- `--bg-surface`: `#111622` (Velvet Dark Slate)
- `--bg-surface-low`: `#121826`
- `--bg-surface-high`: `#1F283D`
- `--card-top`: `#1A2234` / `--card-bottom`: `#111724` (subtle vertical gradient bevel)
- `--card-border`: `rgba(45, 57, 82, 0.68)`
- `--text-primary`: `#F3EFE6` (Warm Ivory)
- `--text-secondary`: `#B4AC9E` (Soft Pewter)
- `--brand-gold`: `#F5B749` | `--brand-gold-highlight`: `#FFDF9B` | `--brand-gold-deep`: `#C78316`
- `--brand-sapphire`: `#72B8FF`
- `--brand-emerald`: `#4FD1A5`

**Light Mode (Sunlit Archival Parchment):**
- `--bg-canvas`: `#F5EFE3` (Warm Sunlit Parchment)
- `--bg-surface`: `#FFFDF9` (Gallery Pearl)
- `--bg-surface-variant`: `#EDE4D2` (Gilded Vellum)
- `--card-top`: `#FFFFFF` / `--card-bottom`: `#FAF5EA`
- `--card-border`: `rgba(222, 203, 168, 0.88)`
- `--text-primary`: `#1A1510` (Espresso Ink)
- `--text-secondary`: `#5D5344` (Scholarly Umber)
- `--brand-gold`: `#C26C08` | `--brand-gold-highlight`: `#F0A22E` | `--brand-gold-deep`: `#8C4900`
- `--brand-sapphire`: `#1D4E89`
- `--brand-emerald`: `#0F7C60`

**Domain Hub Accents:**
- Books (`texts`): `#E09124` (Gold-Amber)
- Audio (`audio`): `#1DA684` (Studio Emerald)
- Video (`movies`): `#E04F5F` (Cinema Crimson)
- Images (`image`): `#8B6CE8` (Gallery Amethyst)

#### Visual Polish & Glassmorphism Standards
- Subtle glass bevel borders (`1px solid`), hairline gold dividers (`linear-gradient(90deg, transparent, rgba(245,183,73,0.45), transparent)`), smooth Framer Motion / CSS transitions, skeleton shimmer loaders for every card and detail hero, and **48px minimum touch targets** on mobile.
- **Responsive Shell:**
  - **Mobile (`< 768px`):** Sticky floating frosted bottom navigation bar (5 tabs: **Explore, Books, Audio, Video, Images**) + Floating Mini Audio Player docked cleanly right above it.
  - **Desktop / Tablet (`>= 768px`):** Sleek collapsible left **Navigation Rail / Sidebar** (Explore, Books, Audio, Video, Images + Library, Watch Later, Tools, Settings) + Top search bar + Theme switch + Floating bottom Mini Audio Player bar.

---

## 3. Direct Internet Archive API Layer & Smart Grouping Engine

All requests execute directly in the browser (`src/services/archiveApi.ts`):

1. **Search API:**
   - `GET https://archive.org/advancedsearch.php?q={solrQuery}&fl[]=identifier,title,creator,mediatype,description,date,year,downloads,avg_rating,num_reviews,subject,collection,language,runtime&sort[]={sort}&rows={rows}&page={page}&output=json`
   - Always sanitize Solr clauses (strip special characters `":()[]{}\*?^~!`) before querying by creator/subject/collection.
2. **Item Metadata & Reviews API:**
   - `GET https://archive.org/metadata/{identifier}`
   - Parses `metadata` (title, creator, description, year, language, rights, licenseurl, subject, collection, runtime), `files[]` (name, source, format, size, title, length, height, width), and **`reviews[]`** (reviewer, reviewtitle, reviewbody, stars, reviewdate).
3. **Direct Asset URLs:**
   - Thumbnail / Cover: `https://archive.org/services/img/{identifier}` (with procedural luxury typographic book/film cover fallback if an image fails to load!)
   - Direct Media File: `https://archive.org/download/{identifier}/{encodeURIComponent(file.name)}`
   - In-Browser Book Reader Embed: `https://archive.org/embed/{identifier}`
   - Archive.org Web Page: `https://archive.org/details/{identifier}`

### Critical Logic: Smart Variant & Quality Grouping (`src/utils/fileGrouper.ts`)
Must replicate our Android `ArchiveFileGrouper` logic exactly so duplicate quality/format files NEVER clutter file lists or create fake duplicate playlists:
- **Filter System Junk:** Hide `__ia*`, `.thumbs/`, `*_thumb.*`, `*_itemimage.*`, `*_spectrogram.png`, `*_waveform.png`, `*_hocr*`, `*_scandata.xml`, `*_meta.xml`, `*_files.xml`, `*_djvu.xml`.
- **Canonical Stem Extraction:** Repeatedly strip stacked trailing derivative/quality/codec suffixes (case-insensitive): `.ia`, `_ia`, `_archive`, `_64kb`, `_128kb`, `_256kb`, `_512kb`, `_\d+kbps`, `2160p/1440p/1080p/720p/540p/480p/360p/240p`, `4k/uhd/fhd/hd/sd`, `h264/h.264/x264/h265/hevc/mpeg4/mp4/webm/ogv/vbr/abr/hq/lq`.
- **Video Content Deduplication:** Merge video files within the same item if they share the same normalized alphanumeric stem, same cleaned title, OR identical duration (within ±2.5s for videos ≥ 5s) without distinct episode/part numbers.
  - **Result:** If an item has 1 video in 5 qualities (`720p.mp4`, `480p.mp4`, `.ia.mp4`, `_512kb.mp4`, `.ogv`), it collapses into **1 canonical video** (so **NO "Playlist Videos" panel is shown!**) and all 5 variants appear cleanly inside **Settings (⚙️) → Quality**.
  - Only when an item genuinely has **2+ distinct episodes/parts** does the **Playlist Videos** panel appear — and selecting any episode updates the Quality menu to that episode's specific variants!
- **Browser Format Priority:** For Web `<video>` playback, score browser-native formats highest: **MP4 (H.264) > WebM (VP8/VP9) > OGV**, preferring `720p/1080p` over `512kb` as default. For Web `<audio>`, prioritize **VBR MP3 / MP3 > M4A/M4B > OGG > FLAC/WAV**.

---

## 4. Complete Feature & Playback Matrix ("Sob Play")

### A. YouTube-Style Video Watch Page (`/watch/:identifier`)
- **Video Player Stage:**
  - Native HTML5 `<video>` with custom luxury Cinema HUD (no ugly default browser controls!).
  - **Default Fit Aspect Ratio:** Always starts in `object-contain` (**Fit**) mode on every video load; optional aspect toggle (`Fit` / `Fill` / `Stretch`).
  - **Live Ambient Top-Edge Backdrop:** Samples the current video's top edge on an offscreen tiny `24×14` `<canvas>` every ~550ms (skipping black letterbox bars!) and smoothly animates a blurred ambient glow behind the top header / mobile top bar so there is never a harsh black cut. (Falls back cleanly to blurred cover thumbnail if CORS blocks canvas read on any stream.)
  - **Pro Controls & Gestures:**
    - Center controls: Prev (if playlist), `-10s`, Glowing Sovereign Gold Play/Pause/Replay button, `+10s`, Next.
    - Desktop keyboard shortcuts: `Space`/`K` (Play/Pause), `J`/`L` or `←`/`→` (-10s/+10s), `M` (Mute), `F` (Fullscreen), `↑`/`↓` (Volume).
    - Mobile double-tap left/right (`-10s` / `+10s`) with golden ripple pill, screen lock toggle, and buffered golden scrubber with hover timestamp preview.
  - **Clean Bottom Control Bar:** Timecode on left + 4 compact icons on right: **Settings (⚙️)**, **Volume/Mute**, **Aspect Fit**, **Fullscreen**.
  - **Unified In-Player Settings Overlay (⚙️):** Clean floating menu anchored right above the gear icon with 2 root options:
    1. **Quality ›** (shows active resolution e.g. `720p`) → switches in-place to clean selectable list (`✓ 720p`, `480p`, `360p`… preserves current playback timestamp on switch!).
    2. **Speed ›** (shows active speed e.g. `Normal` / `1.25x`) → switches in-place to `0.5x`, `0.75x`, `Normal`, `1.25x`, `1.5x`, `1.75x`, `2.0x`.
  - **Auto-Play Next:** 5-second glass countdown overlay at video end (Cancel / Play Now) feeding into next playlist episode or first Up Next related video.
  - **Background / OS Media Notification:** Full **Browser Media Session API (`navigator.mediaSession`)** integration publishing title, creator, artwork, `play`, `pause`, `seekbackward`, `seekforward`, and `nexttrack` so mobile lock-screen, notification shade, and desktop OS media controls show active playback transparently!
- **Watch Feed Below Video (2-column on Desktop like YouTube, single scrollable column on Mobile):**
  - Clean formatted video title + format/resolution badge (`MP4 • 720p`) + duration • views • year.
  - **YouTube-Style Creator Row:** Gradient initials avatar + character-limited creator name + subtle inline outward-link icon (clickable → `/creator/:name`) + deterministic formatted follower count directly below (`218K followers`) + synced `+ Follow / Following` pill button.
  - **Action Pill Strip:** Segmented **Like | Dislike** pill, **Save** (Bookmark), **Watch Later**, **Loop**, **Download** (direct file link), **Share** (Web Share API / Copy link).
  - **Expandable Description Card:** Cleaned HTML-stripped description, year/language/license badges, and `#subject` tags.
  - **Real Archive.org Community Reviews Card:** Live reviews from `/metadata/{id}` with average star rating, reviewer avatars, expandable review list, and link to read all on Archive.org.
  - **Playlist Videos Card:** Shown *only* when `canonicalVideos.length > 1`.
  - **Up Next / Related Videos Feed:** 4-tier cascading discovery (same creator → same subject → same collection → popular videos) + `Auto-Play` toggle switch.

### B. Flagship Studio Audiobook & Audio Player (`/audio/:identifier` + Persistent Global Mini Player)
- **Global Audio Context (`AudioPlayerProvider`):** Single `<audio>` element mounted at the app root so audio **never stops when navigating** across Explore, Books, Search, or Creator Profiles!
- **Floating Persistent Mini Player:** Displays cover thumbnail, cleaned track title, live timecode (`02:20 / 07:45`), golden progress hairline, Play/Pause button, and Close button. Clicking opens the Full Studio Audio Player.
- **Full-Bleed Studio Audio Player:**
  - Floating frosted top bar: Minimize (`↓`), `NOW PLAYING • 2/8`, **Voice-Reactive Audio Wave Toggle Switch** (`GraphicEq` icon), Download, Share.
  - **Vinyl / Cover Art Stage + Real-Time Voice-Reactive Visualizer:** Uses Web Audio API `AnalyserNode` (with smooth synthetic harmonic fallback if a stream lacks CORS audio headers) around the rotating vinyl/artwork disc — toggleable on/off from the top bar switch!
  - **High-Craft Chapters & Tracks Drawer:** Cleaned human-readable chapter titles (strips ugly raw filenames, underscores, extensions, bitrates), track numbers, active golden pulse equalizer indicator, play icon per track, format badge, and instant chapter switching.
  - **Controls:** Scrubber, `-10s`, Previous, Play/Pause, Next, `+10s`, Playback Speed (`0.75x–2.0x`), **Sleep Timer** (`15m, 30m, 45m, 60m, End of Track`), and **Media Session API** lock-screen & notification controls.

### C. Books & Documents Details + In-Browser Reader (`/item/:identifier` & `/read/:identifier`)
- **Item Details Page (Matching Android Luxury Layout):**
  - Atmospheric blurred cover hero + crisp cover artwork + Editorial Serif title + Creator chip (clickable to Creator Profile) + Duration/Year metadata.
  - Primary CTA (`Read Book` / `Listen Now` / `Watch Video` / `View Gallery`) + **4 Uniform Glass Bevel Quick-Action Tiles** (`Download`, `Save`, `Share`, `Files`).
  - Compact 3-dot overflow menu (`Save`, `Share`, `Archive`, `Copy`, `Cite` — with APA/MLA/BibTeX citation modal!).
  - Expandable Files & Formats section (using `ArchiveFileGrouper` with clean format chips & direct download links).
- **In-Browser Book Reader (`/read/:identifier`):**
  - Primary Mode: Official **Internet Archive BookReader Embed** (`https://archive.org/embed/{identifier}`) inside a full-bleed Distraction-Free Reader frame with top studio bar (Back, Toggle Fullscreen, Theme ambiance: Night / Sepia / Parchment, Reading Progress Tracker, Open Direct PDF/EPUB, Download).
  - Fallback Mode: Direct PDF view (`<iframe>` / new tab) and plain-text reader mode if item has `.txt` files.
  - Tracks daily reading minutes automatically for the **Reading Goal Tracker** in Tools!

### D. High-Res Image Gallery & Lightbox (`/images` & `/image/:identifier`)
- Masonry/editorial grid of historical photos, vintage posters, botanical art, NASA space imagery, and maps.
- Full-screen zoomable Lightbox (pinch/wheel zoom, pan, double-click zoom, prev/next multi-image support, EXIF/metadata drawer, direct high-res download).

### E. Discovery Hubs, Search, Creator Profile, Library & Tools
1. **Explore Home (`/`):** Curated hero spotlight carousel, Continue Reading/Listening strip (from local history), Trending Books, Classic Audiobooks, Cinema Classics, Vintage Art Galleries, and Subject Collections.
2. **Media Hubs (`/books`, `/audio`, `/video`, `/images`):** Dedicated category hubs with curated topic chips, sort options (`Most Popular`, `Newest`, `Highest Rated`, `Oldest`), and infinite scroll pagination.
3. **Unified Search (`/search`):** Instant search bar with debounced queries, Media Type filter tabs (`All`, `Books`, `Audio`, `Video`, `Images`), Language/Year/Sort filter drawer, and recent search history.
4. **Creator Profile (`/creator/:name`):** Gradient avatar, limited name, synced follower count & `+ Follow / Following` button, media-type filter pills, and all works by that creator fetched live from Archive.org.
5. **Library & Bookmarks (`/library`):** Tabs for **Saved Bookmarks**, **Watch Later**, **Following Creators**, and **History**.
6. **Tools & Settings (`/tools`, `/settings`):** Daily Reading Goal Tracker card, Citation Generator, Storage/Cache Manager, **Export/Import Library JSON Backup**, Light/Dark/System Theme Toggle, Auto-Play Toggle.

---

## 5. SEO & Google Indexing Setup ($0 Cost)

1. **Semantic Clean Routes:** Use `BrowserRouter` (never HashRouter):
   - `/` (Home), `/books`, `/audio`, `/video`, `/images`
   - `/item/:identifier` (Details), `/watch/:identifier` (Video Watch), `/read/:identifier` (Book Reader), `/creator/:name` (Creator)
2. **Dynamic Head Management (`src/utils/seo.ts`):** Update `document.title`, `<meta name="description">`, `<link rel="canonical">`, OpenGraph (`og:title`, `og:description`, `og:image`), and inject **JSON-LD structured data** (`Book`, `VideoObject`, `AudioObject`, `ImageObject`) on every route.
3. **Cloudflare Pages `_redirects` & Optional Edge Meta Injector:**
   - Add `public/_redirects` (`/* /index.html 200`) and `public/robots.txt` + `public/sitemap.xml` (pre-populated with core hubs & curated public domain classics).
   - Optional `functions/[[path]].ts` (Cloudflare Pages Function — free 100k/day): intercepts bot requests (`Googlebot`, `WhatsApp`, `Twitterbot`, `facebookexternalhit`) on `/item/:id` and `/watch/:id`, fetches lightweight `/metadata/{id}` once, injects `<title>`, `<meta>`, `og:image`, and JSON-LD into `index.html` with `Cache-Control: public, s-maxage=86400`, while normal users get instant cached static SPA!

---

## 6. Phase-by-Phase Execution Plan (Copy-Paste Prompts for AI Coding Agent)

Build the web app in **6 focused phases** inside a **new Web App project** so every single screen reaches flagship Android-level craft without regressions.

---

### Phase 1 — Project Foundation, Luxury Design System & Direct Archive.org Engine
**Goal:** Scaffold Vite + React + TypeScript + Tailwind, exact Sovereign Gold / Obsidian & Parchment themes, responsive navigation shell, direct Archive API client, smart file/video variant grouper, and local persistence store.

> **Agent Prompt (Phase 1):**
> Build the foundation of **LibraVault**, a 100% browser-first, **$0 server-cost** web app for browsing and streaming Internet Archive Books, Audiobooks, Videos, and Images — designed to deploy on **Cloudflare Pages** with ZERO backend/proxy routes and ZERO paid databases.
> 1. Set up React + TypeScript + Vite + Tailwind CSS + `react-router-dom` + `lucide-react`. Load Google Fonts: `Cinzel`, `Fraunces`, `Outfit`, `Plus Jakarta Sans`, and `JetBrains Mono`.
> 2. Implement the exact **LibraVault Dual Theme** (Dark Default: Obsidian `#0A0D14`, Surface `#111622`, Sovereign Gold `#F5B749`, Champagne `#FFDF9B`; Light Mode: Parchment `#F5EFE3`, Pearl `#FFFDF9`, Royal Gold `#C26C08`) with theme switcher persisted in `localStorage`.
> 3. Build `src/services/archiveApi.ts` calling Internet Archive directly from the browser (`advancedsearch.php?output=json`, `/metadata/{id}`, `/services/img/{id}`, `/download/{id}/{file}`) with in-memory + `sessionStorage` caching (10-min TTL) and Solr query sanitization. Never proxy media or images through a server.
> 4. Build `src/utils/fileGrouper.ts` implementing smart canonical variant grouping: strip system junk (`__ia*`, `.thumbs/`, `*_thumb.*`, `*_hocr*`, `*_meta.xml`), repeatedly strip trailing quality/codec/derivative suffixes (`.ia`, `_512kb`, `_720p`, `_480p`, `_h264`, `_vbr`, etc.), and merge video files that share the same normalized stem, cleaned title, or identical duration (±2.5s) so quality variants NEVER appear as duplicate playlist entries.
> 5. Build `src/store/libraryStore.ts` (`localStorage` + JSON export/import) for Bookmarks, Watch Later, Followed Creators, Recently Viewed, Reading Goal progress, and Settings.
> 6. Build the responsive app shell: Desktop collapsible left sidebar + top global search bar + theme toggle; Mobile frosted bottom navigation bar (5 tabs: **Explore, Books, Audio, Video, Images**). Add placeholder routes and verify clean build.

---

### Phase 2 — Explore Home, 4 Media Hubs & Advanced Search Discovery
**Goal:** Build the lush editorial Explore Home, dedicated Books/Audio/Video/Images hubs, procedural fallback cover art, skeleton shimmers, and full Search + Filter experience.

> **Agent Prompt (Phase 2):**
> Now build the complete Discovery & Browse experience for LibraVault using live Internet Archive data (zero mock data):
> 1. **Explore Home (`/`):** Editorial Hero Spotlight banner, Continue Reading/Listening rail (from local history), and horizontal carousels for Trending Books, Classic Audiobooks, Featured Cinema & Short Films, and Vintage Visual Archives, plus Subject Collections chips.
> 2. **Procedural Fallback Cover (`StudioProceduralCover`):** When an Archive.org thumbnail fails to load, render an authentic luxury typographic book/film cover with `Fraunces` serif title, gilded border, and deterministic palette rather than a broken image icon.
> 3. **4 Media Hubs (`/books`, `/audio`, `/video`, `/images`):** Each styled with its domain accent (Books `#E09124`, Audio `#1DA684`, Video `#E04F5F`, Images `#8B6CE8`), curated sub-topic chips (e.g., Sci-Fi, History, Philosophy, LibriVox, Classic Cinema, Blender Open Movies, NASA, Vintage Posters), Sort selector (`Most Popular`, `Newest`, `Highest Rated`), and Load More / infinite scroll pagination.
> 4. **Unified Search (`/search`):** Debounced search with Media Type tabs, Year/Language/Sort filter drawer, recent search pills, and polished shimmer loading skeletons.

---

### Phase 3 — Luxury Item Details, In-Browser Book Reader & Image Lightbox
**Goal:** Match the Android Item Details layout (4 uniform quick-action tiles, compact 3-dot menu, citation tool, grouped files) and make all Books and Images immediately readable/viewable with zero CORS failures.

> **Agent Prompt (Phase 3):**
> Build the Item Details page, Book Reader, and Image Gallery Lightbox:
> 1. **Item Details (`/item/:identifier`):** Atmospheric blurred cover hero, crisp cover art, `Fraunces` title, clickable Creator chip, duration/year pills, primary CTA (`Read Book` / `Listen Now` / `Watch Video` / `View Gallery`), **4 uniform glass-bevel quick-action tiles** (`Download`, `Save`, `Share`, `Files` — identical size and style across Books and Audiobooks), and a **compact 3-dot overflow menu** (`Save`, `Share`, `Archive`, `Copy`, `Cite`) with an APA/MLA/BibTeX Citation modal.
> 2. **Smart Files & Formats Drawer/Section:** Uses `fileGrouper.ts` to group variants cleanly with format pills (`PDF`, `EPUB`, `MP4`, `VBR MP3`), file sizes, and direct Archive.org download links.
> 3. **In-Browser Book Reader (`/read/:identifier`):** Full-viewport distraction-free reader embedding Archive.org's official BookReader (`https://archive.org/embed/{identifier}`) with top studio bar (Back, Fullscreen, Sepia/Night/Light surround ambiance, Direct PDF/Download fallback, and automatic reading time tracking toward the user's daily reading goal).
> 4. **High-Res Image Lightbox (`/image/:identifier`):** Smooth zoom/pan viewer (wheel, pinch, double-click zoom, keyboard arrow navigation for multi-image items), metadata panel, and direct download.

---

### Phase 4 — YouTube-Style Cinema Video Watch Page (`/watch/:identifier`)
**Goal:** Replicate every detail of our polished Android Video Watch Page in the browser with custom cinema controls, ambient top glow, unified Quality + Speed Settings overlay, and Media Session lock-screen controls.

> **Agent Prompt (Phase 4):**
> Build the flagship YouTube-style **Video Watch Page (`/watch/:identifier`)** with direct HTML5 `<video>` streaming from Archive.org:
> 1. **Custom Cinema Player Stage:**
>    - Always defaults to **Fit** (`object-contain`) aspect ratio whenever a video loads; supports toggling `Fit / Fill / Stretch`.
>    - **Live Ambient Top-Edge Backdrop:** Sample the playing video's top visible edge onto a tiny `24×14` offscreen `<canvas>` every ~550ms (skipping black letterbox bars) and smoothly transition a subtle blurred ambient glow above/behind the player (with blurred cover thumbnail fallback if canvas is tainted).
>    - Center HUD: Prev (only if multi-video playlist), `-10s`, Glowing Sovereign Gold Play/Pause/Replay, `+10s`, Next; desktop keyboard shortcuts (`Space/K`, `J/L`, `←/→`, `M`, `F`) & mobile double-tap `-10s/+10s`.
>    - Clean bottom bar: Golden buffered timeline scrubber + tabular timecode + 4 compact buttons: **Settings (⚙️)**, **Volume/Mute**, **Aspect Fit**, **Fullscreen**.
>    - **Unified In-Player Settings Overlay (⚙️):** Floating card anchored above ⚙️ with 2 root rows (`Quality ›` and `Speed ›`). Tapping `Quality` switches in-place to clean selectable quality options (`720p`, `480p`, `360p`… seeking cleanly to current timestamp on switch). Tapping `Speed` switches in-place to `0.5x`–`2.0x` (`Normal` = `1.0x`).
>    - **Auto-Play Next:** 5-second countdown overlay at video end (Cancel / Play Now).
>    - **OS / Lock-Screen Media Notification:** Integrate `navigator.mediaSession` with title, creator, artwork, play/pause, seek ±10s, and next handlers.
> 2. **Watch Feed (2-column YouTube layout on Desktop, single scroll on Mobile):**
>    - Cleaned title + resolution/format pill (`MP4 • 720p`) + duration/views/year.
>    - **YouTube-Style Creator Row:** Gradient avatar + character-limited name + inline outward-link icon (`/creator/:name`) + deterministic formatted follower count below + synced `+ Follow / Following` button.
>    - **Action Pills:** Segmented `Like | Dislike`, `Save`, `Watch Later`, `Loop`, `Download`, `Share`.
>    - **Expandable Description Card** (HTML-stripped description, year/language/license badges, `#tags`).
>    - **Real Archive.org Community Reviews Card** (live from `/metadata/{id}` with average stars & expandable list).
>    - **Playlist Videos Card:** Show ONLY when `groupedVideos.length > 1` (never for same-video quality variants!). Switching episodes updates the Quality menu for that episode.
>    - **Up Next / Related Videos Feed:** 4-tier cascading Archive.org discovery + `Auto-Play` switch.

---

### Phase 5 — Global Studio Audio Player, Voice-Reactive Visualizer & Persistent Mini Player
**Goal:** Build the persistent audio playback engine that stays alive across all pages, complete with vinyl stage, real-time audio wave visualizer + toggle switch, cleaned chapter drawer, and sleep timer.

> **Agent Prompt (Phase 5):**
> Build the **Global Studio Audio Engine & Persistent Mini Player**:
> 1. **Root `AudioPlayerProvider`:** Manages a single `<audio>` element at app root so audiobooks and archive audio keep playing smoothly across route changes, with resume-position saving in `localStorage` and full `navigator.mediaSession` OS/lock-screen controls.
> 2. **Persistent Floating Mini Audio Player:** Docked above the mobile bottom bar (or bottom-center on desktop) whenever audio is active — shows thumbnail, cleaned chapter title, live `MM:SS / MM:SS`, golden hairline progress bar, Play/Pause, and Close. Clicking opens `/audio/:identifier`.
> 3. **Full-Bleed Studio Audio Player (`/audio/:identifier`):**
>    - Floating frosted top bar: Minimize, `NOW PLAYING • X/Y`, **Voice-Reactive Wave Toggle Icon**, Download, Share.
>    - Rotating vinyl/artwork stage surrounded by a smooth circular/linear **Voice-Reactive Audio Visualizer** driven by Web Audio API `AnalyserNode` (with smooth harmonic fallback if CORS restricts `AudioContext` on a track) controlled by the top-bar toggle switch.
>    - **Chapters & Tracks Drawer:** Human-cleaned chapter titles (strip underscores, raw extensions, bitrate tags), numbered badges, active golden equalizer state, and play icon on each row.
>    - **Controls:** Scrubber, `-10s`, Prev, Play/Pause, Next, `+10s`, Speed selector (`0.75x–2.0x`), and **Sleep Timer** (`15m, 30m, 45m, 60m, End of Track`).

---

### Phase 6 — Creator Profile, Personal Library, Tools, SEO & Cloudflare Pages Deployment
**Goal:** Complete Creator Profile, Library, Tools/Settings, dynamic SEO metadata + JSON-LD + Cloudflare Pages deployment config (`_redirects`, `robots.txt`, `sitemap.xml`, optional bot-only Edge meta injector).

> **Agent Prompt (Phase 6):**
> Finish LibraVault with Creator Profiles, Library, Tools, SEO, and zero-cost Cloudflare Pages deployment config:
> 1. **Creator Profile (`/creator/:name`):** Gradient initials hero, synced follower count & `+ Follow / Following` button, media-type filter chips (`All`, `Books`, `Audio`, `Video`, `Images`), and live creator catalog grid.
> 2. **Library (`/library`):** Tabs for **Saved Bookmarks**, **Watch Later**, **Following Creators**, and **History**, with instant filtering and empty states.
> 3. **Tools & Settings (`/tools`, `/settings`):** Daily Reading Goal Tracker (with progress ring & streak), Citation Builder, Cache Clear button, **Export / Import Library JSON Backup**, Theme selector (Dark / Light / System), and Auto-Play toggle.
> 4. **SEO & Cloudflare Pages Zero-Cost Config:**
>    - Dynamic `<title>`, `<meta description>`, `<link rel="canonical">`, OpenGraph tags, and JSON-LD (`Book`, `VideoObject`, `AudioObject`) on every page.
>    - Add `public/_redirects` (`/* /index.html 200`), `public/robots.txt`, and `public/sitemap.xml`.
>    - Add optional lightweight `functions/[[path]].ts` (Cloudflare Pages Function) that injects `<title>`, `<meta>`, `og:image`, and JSON-LD **only for search/social bots** on `/item/:id` and `/watch/:id` with `Cache-Control: public, s-maxage=86400` so Google & social shares see rich metadata at **$0 cost**.
> 5. Run final production build (`npm run build`) and verify zero TypeScript/console errors and zero server-side media proxies.

---

## 7. Pre-Launch Zero-Bill Verification Checklist

Before deploying to **Cloudflare Pages**, verify every item:
- [ ] **Network Tab Check:** Play a Video, an Audiobook, and open a Book — confirm 100% of `.mp4`, `.mp3`, `.jpg`, and `/embed/` requests go directly to `archive.org` / `*.us.archive.org`, NOT your own domain.
- [ ] **No Duplicate Video Playlists:** Test a single video item with multiple quality files (e.g., `DuckandC1951` or `tears-of-steel`) — confirm NO "Playlist Videos" card appears and all resolutions show inside **Settings (⚙️) → Quality**.
- [ ] **Media Session Check:** Play video or audio on mobile browser and lock screen / minimize browser — confirm OS media notification shows title, creator, and working Play/Pause controls.
- [ ] **Hosting Plan Check:** Deployed to **Cloudflare Pages (Free)** with no credit card attached — unlimited static bandwidth, **$0.00/month**.
