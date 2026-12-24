/**
 * LibraVault — public update history (single source of truth for /updates)
 *
 * HOW TO ADD A FUTURE UPDATE (one entry, nothing else to touch):
 *   1. Copy the top object in UPDATES below and paste it above it
 *      (newest first — the page renders in array order).
 *   2. Bump `version` (patch = fix, minor = feature), set `date`/`time`,
 *      write a short `title`, and list each change in `items`
 *      ({ tag: 'New' | 'Improved' | 'Fixed', text: '...' }).
 *   3. Update APP_VERSION in js/config/version.js to match. Done —
 *      page, footer badge and "current version" header all read it
 *      (re-exported below so existing imports keep working). The
 *      version lives in its own tiny module so the shell does not
 *      download this whole history file on first paint.
 */
import { APP_VERSION } from '../config/version.js?v=20261224b';
export { APP_VERSION };

export const UPDATES = [
  {
    version: '1.11.6',
    date: '2026-12-24',
    time: 'Morning IST',
    title: 'Faster crawling, lower server load',
    items: [
      { tag: 'Improved', text: 'Pages cache better and duplicate crawl links removed.' },
    ],
  },
  {
    version: '1.11.5',
    date: '2026-12-22',
    time: 'Night IST',
    title: 'Amazon affiliate links active',
    items: [
      { tag: 'New', text: 'Buy on Amazon links now carry the LibraVault affiliate tag.' },
    ],
  },
  {
    version: '1.11.4',
    date: '2026-12-22',
    time: 'Evening IST',
    title: 'Uploader privacy and Bengali names in sitemap',
    items: [
      { tag: 'Fixed', text: 'Uploader email pages are hidden from search engines.' },
      { tag: 'Improved', text: 'Bengali and Arabic creator names now appear in the sitemap.' },
    ],
  },
  {
    version: '1.11.3',
    date: '2026-12-22',
    time: 'Morning IST',
    title: 'Clean SEO-friendly URLs',
    items: [
      { tag: 'Improved', text: 'Creator, tag, language and publisher pages now use clean readable URLs.' },
    ],
  },
  {
    version: '1.11.2',
    date: '2026-12-21',
    time: 'Night IST',
    title: 'Branded 404 page',
    items: [
      { tag: 'New', text: 'Lost pages now show a helpful LibraVault 404 with search and popular links.' },
    ],
  },
  {
    version: '1.11.1',
    date: '2026-12-20',
    time: 'Evening IST',
    title: 'Mobile design cleanup',
    items: [
      { tag: 'Fixed', text: 'Old links like /recent and /popular now open the right page instead of 404.' },
      { tag: 'Improved', text: 'Compact buttons and file cards, clean chips and tags, uploader email hidden.' },
    ],
  },
  {
    version: '1.11.0',
    date: '2026-12-20',
    time: 'Afternoon IST',
    title: 'Analytics, filter sitemaps and legacy redirects',
    items: [
      { tag: 'New', text: 'Google Analytics live: visitors, page views, search, downloads and plays tracked.' },
      { tag: 'Improved', text: 'Every filter now has its own sitemap file, about 8 lakh URLs, no duplicates.' },
      { tag: 'Fixed', text: 'Old /topic/, /author/ and /collections/ links redirect to the right pages.' },
    ],
  },
  {
    version: '1.10.7',
    date: '2026-12-20',
    time: 'Night IST',
    title: 'Server routing quota fix',
    items: [
      { tag: 'Fixed', text: 'Only item, sitemap, download and legacy routes use server functions; static files bypass them, protecting the free daily quota.' },
    ],
  },
  {
    version: '1.10.6',
    date: '2026-12-20',
    time: 'Night IST',
    title: 'Compact language panel + sitemap routing fix',
    items: [
      { tag: 'Improved', text: 'Language panel fully compact: one-row header, no subtitle, centered search, smaller language cards.' },
      { tag: 'Fixed', text: 'Sitemap, legacy redirects, bot SEO and downloads routing restored (SPA fallback no longer shadows server functions).' },
    ],
  },
  {
    version: '1.10.5',
    date: '2026-12-20',
    time: 'Night IST',
    title: 'Language panel + mobile menu overlap fix',
    items: [
      { tag: 'Fixed', text: 'Language panel header and mobile menu no longer overlap page content; solid background, Bengali/Arabic text not clipped.' },
    ],
  },
  {
    version: '1.10.4',
    date: '2026-12-20',
    time: 'Night IST',
    title: 'Layout shift fix + AI manifest schema',
    items: [
      { tag: 'Fixed', text: 'Page no longer jumps while loading (CLS measured 0 mobile, ~0 desktop) — skeleton geometry now inline.' },
      { tag: 'Fixed', text: 'AI agent manifest schema completed; duplicate preconnects removed.' },
    ],
  },
  {
    version: '1.10.3',
    date: '2026-12-19',
    time: 'Late night IST',
    title: 'Main cover first, branded loading, uniform covers + rich results',
    items: [
      { tag: 'Improved', text: 'Main cover loads first with preload; everything else lazy-loads. Proper skeleton with branded book/video/audio loading animation only while loading.' },
      { tag: 'Fixed', text: 'Watch page Up Next back to YouTube-style 16:9 video cards. All card covers same height per type, full cover shown without crop.' },
      { tag: 'Improved', text: 'Simple language mega menu: one click switches the whole site language. Rich-result markup fixed (breadcrumbs, video, review). Faster: less unused JS/CSS, render-blocking removed.' },
    ],
  },
  {
    version: '1.10.2',
    date: '2026-12-19',
    time: 'Late night IST',
    title: 'Lazy images on every page + AI agent manifest',
    items: [
      { tag: 'Improved', text: 'Every image on every page lazy-loads: main cover shows an instant placeholder then fades in, similar items and all grids load as you scroll. No layout shift.' },
      { tag: 'New', text: 'ARD agent manifest (/.well-known/ard.json) so AI agents can discover the library, sitemap and search.' },
      { tag: 'Improved', text: 'Developer guidebook: bot crawl-control to-do for later, with PageSpeed scores recorded.' },
    ],
  },
  {
    version: '1.10.1',
    date: '2026-12-19',
    time: 'Night IST',
    title: 'Speed fix, language mega menu + categories section',
    summary: 'Page no longer jumps while loading (layout shift measured 0), first paint is never blank, cover images preload, and a globe icon opens all 23 languages as browse categories or interface language.',
    items: [
      { tag: 'Fixed', text: 'Layout shift removed: pages keep their shape while content loads (measured CLS 0 on book, hub and home, mobile and desktop).' },
      { tag: 'Fixed', text: 'App opens instantly with logo and skeleton — no blank screen.' },
      { tag: 'Improved', text: 'Faster loading: cover image preload, long cache for versioned files, llms.txt for AI agents, hardened app manifest.' },
      { tag: 'New', text: 'Language mega menu: globe icon opens all 23 languages — tap a card to browse that language, or set it as interface language.' },
      { tag: 'New', text: 'Sidebar Categories section (by language) separate from media types.' },
      { tag: 'Improved', text: 'Single item page keeps one clean Reviews section; duplicate reader comments removed.' }
    ]
  },
  {
    version: '1.10.0',
    date: '2026-12-19',
    time: 'Night IST',
    title: 'Vast sitemap, Developer guidebook, facet pages + full single-page SEO',
    summary: 'One sitemap index with about 4.88 lakh typed URLs, a Developer tab with sitemap control and a 28-guide help book, professional creator/tag/language/year pages, and complete bot-visible content with schema on every item page.',
    items: [
      { tag: 'New', text: 'Sitemap index: submit only sitemap-index.xml — 14 types, 82 partition files, about 4,88,075 URLs (books, Bengali, popular, audio, video, images, software, creators, tags, collections, languages, years, publishers).' },
      { tag: 'New', text: 'Admin Developer tab: sitemap size control, manual blocklist/featured pin, adult mode, live count check, and a 28-guide Bengali Developer Help book.' },
      { tag: 'New', text: 'Professional facet pages: creator, tag, collection, uploader, language, year and publisher — with filters, counts and downloads.' },
      { tag: 'New', text: 'Software gets its own page /software/<id>. Site UI in 23 languages; item descriptions auto-translate to your language.' },
      { tag: 'Improved', text: 'Files & Download shows only real readable formats with clean names and format icons; no readable file shows a clear notice plus similar items.' },
      { tag: 'Improved', text: 'Archive and LibraVault reviews in one mixed list with real photos, stars and dates; Similar Items moved up near the top.' },
      { tag: 'Fixed', text: 'Search bots now receive full page content (title, description, links) plus Book/Movie/Audiobook schema with star ratings.' },
      { tag: 'New', text: 'Adult items are blurred with an 18+ warning; useless archive items are filtered automatically and by manual blocklist.' }
    ]
  },
  {
    version: '1.9.7',
    date: '2026-12-19',
    time: 'Night IST',
    title: 'Dashboard professional audit + old links rescued',
    summary: 'Every dashboard screen audited on desktop, tablet and mobile in dark and light. Old indexed links now redirect to the right page.',
    items: [
      { tag: 'Improved', text: 'Compact professional footer with short single-line menus; mobile APP widget centered with two-column menus.' },
      { tag: 'Improved', text: 'Dashboard sidebar stays fixed full-height; no double sidebar, no empty gutter.' },
      { tag: 'Fixed', text: 'Tables become readable cards on small screens; all tap targets at least 44px; no horizontal overflow anywhere.' },
      { tag: 'Fixed', text: 'Wishlist section now shows your wishlist; invisible theme button and clipped titles fixed.' },
      { tag: 'New', text: 'Old indexed URLs like /items/<id> redirect straight to the typed page (/book/, /watch/, /audio/) Google indexes.' }
    ]
  },
  {
    version: '1.9.6',
    date: '2026-12-19',
    time: 'Night IST',
    title: 'Footer kept in dashboards',
    summary: 'Site footer stays visible inside admin and user dashboards, as chosen.',
    items: [
      { tag: 'Improved', text: 'Footer restored in dashboards, aligned with the dashboard sidebar.' }
    ]
  },
  {
    version: '1.9.5',
    date: '2026-12-19',
    time: 'Night IST',
    title: 'Profile photo + dashboard footer removed',
    summary: 'Upload a profile photo shown across dashboards and menus. Main site footer no longer appears inside dashboards.',
    items: [
      { tag: 'New', text: 'Profile photo upload in dashboard and admin settings.' },
      { tag: 'Fixed', text: 'Footer hidden inside admin and user dashboards.' }
    ]
  },
  {
    version: '1.9.4',
    date: '2026-12-19',
    time: 'Night IST',
    title: 'Professional dashboards + Firebase connected',
    summary: 'Admin and user dashboards are now full-screen professional panels with their own sidebar, every menu in its own file. Firebase project connected for real accounts and data.',
    items: [
      { tag: 'Improved', text: 'No double sidebar — dashboard has its own professional layout.' },
      { tag: 'New', text: 'Firebase connected: real login, Google sign-in and cloud data ready.' }
    ]
  },
  {
    version: '1.9.3',
    date: '2026-12-19',
    time: 'Evening IST',
    title: 'Comments, collections, reading goal, backup, install',
    summary: 'Comment system with moderation, author follow alerts, shareable collections, yearly reading goal, admin backup/export and PWA install prompt.',
    items: [
      { tag: 'New', text: 'Comments on books and blog with admin moderation.' },
      { tag: 'New', text: 'Follow authors, build shareable collections, set a reading goal.' },
      { tag: 'New', text: 'Admin backup/export and app install prompt.' }
    ]
  },
  {
    version: '1.9.2',
    date: '2026-12-19',
    time: 'Evening IST',
    title: 'Safe Mode complete + reviews, quiz, offline, gift Pro',
    summary: 'Safe Mode now guards direct watch/audio/read/image links, downloads and sitemap. Plus Google login, wishlist, reviews, sleep timer, offline reading, daily quote, quiz, newsletter, BN/EN/HI UI, gift Pro and admin SEO tool.',
    items: [
      { tag: 'Fixed', text: 'Safe Mode direct-link, download proxy and sitemap gaps closed.' },
      { tag: 'New', text: 'Reviews and ratings, wishlist with price alerts, gift Pro.' },
      { tag: 'New', text: 'Offline reading, daily quote and Book of the Day, quiz with points.' },
      { tag: 'New', text: 'Bangla/English/Hindi UI switch, newsletter, admin SEO tool.' }
    ]
  },
  {
    version: '1.9.1',
    date: '2026-12-19',
    time: 'Evening IST',
    title: 'Affiliate, streaks, coupons, referral, analytics + more',
    summary: 'Ten new features: Amazon buy button, reading streak and leaderboard, Bengali collection, notifications, coupons, referral, admin analytics, item sitemap, reading themes, download history and resume reading.',
    items: [
      { tag: 'New', text: 'Buy on Amazon affiliate button with admin tag setting.' },
      { tag: 'New', text: 'Reading streak, leaderboard and Bengali collection page.' },
      { tag: 'New', text: 'Coupons, referral bonus Pro days and admin analytics.' },
      { tag: 'New', text: 'Reading themes, download history, continue reading, item sitemap.' }
    ]
  },
  {
    version: '1.9.0',
    date: '2026-12-19',
    time: 'Evening IST',
    title: 'Admin, Pro, Donate, Shop, Blog + Safe Mode',
    summary: 'Complete platform: admin dashboard with Safe/Full site mode, Pro membership, Razorpay-ready payments, products, blog and important pages. Demo data now, Firebase-ready.',
    items: [
      { tag: 'New', text: 'Admin dashboard: users, products, blog, donations, payments, subscriptions, settings.' },
      { tag: 'New', text: 'Safe Mode switch — copyright-safe Public Domain/CC only, controlled from admin.' },
      { tag: 'New', text: 'Pro membership, donation, product shop and blog with Razorpay-ready checkout.' },
      { tag: 'New', text: 'About, Contact, Privacy, Terms, DMCA and FAQ pages.' }
    ]
  },
  {
    version: '1.8.7',
    date: '2026-12-19',
    time: 'Night IST',
    title: 'Copy download link icons',
    summary: 'Every file now has a copy icon — tap it to copy the shareable download link.',
    items: [
      { tag: 'New', text: 'Copy-link icon beside every download button, with copied confirmation.' }
    ]
  },
  {
    version: '1.8.6',
    date: '2026-12-19',
    time: 'Night IST',
    title: 'Downloads actually download',
    summary: 'After the waiting countdown the file now downloads directly instead of opening in the browser.',
    items: [
      { tag: 'Fixed', text: 'Files are served as attachments through our download path, with resume/range support.' }
    ]
  },
  {
    version: '1.8.5',
    date: '2026-12-19',
    time: 'Night IST',
    title: 'Download waiting page',
    summary: 'Downloads open a waiting page with a 10-second countdown, then start automatically.',
    items: [
      { tag: 'New', text: 'Download waiting page with countdown ring, progress bar and ad slots on all four sides.' },
      { tag: 'Improved', text: 'Only verified archive.org file links pass through — no open redirects.' }
    ]
  },
  {
    version: '1.8.4',
    date: '2026-12-19',
    time: 'Night IST',
    title: 'Files section restored',
    summary: 'Undid the curated-files change — the Files & Direct Downloads section is back as before.',
    items: [
      { tag: 'Fixed', text: 'Reverted v1.8.3 files curation at the owner request; previous downloads layout restored.' }
    ]
  },
  {
    version: '1.8.3',
    date: '2026-12-19',
    time: 'Night IST',
    title: 'Only necessary files per media type',
    summary: 'Downloads are curated by media type — audiobook, chapters ZIP and best chapters for audio; PDF/EPUB for books.',
    items: [
      { tag: 'Improved', text: 'Files section shows curated downloads only; duplicates and technical files stay collapsed.' },
      { tag: 'Improved', text: 'Art of War went from 31 main formats to 3 clear downloads.' }
    ]
  },
  {
    version: '1.8.2',
    date: '2026-12-19',
    time: 'Night IST',
    title: 'Progress handle centered on the line',
    summary: 'The gold scrubber handle now sits exactly in the center of the progress bar, like standard players.',
    items: [
      { tag: 'Fixed', text: 'Scrubber thumb vertically centered on the track on desktop and mobile.' }
    ]
  },
  {
    version: '1.8.1',
    date: '2026-12-19',
    time: 'Night IST',
    title: 'Watch page UI fully restored',
    summary: 'Every film opens the full watch page — player, controls and Up Next — never a lone card.',
    items: [
      { tag: 'Fixed', text: 'Unplayable-stream films now get the full watch UI with embed player, actions and Up Next.' },
      { tag: 'Fixed', text: 'Controls clearly visible again; HUD never hides while paused and wakes on tap.' },
      { tag: 'Improved', text: 'MKV films play directly in Chrome; version number visible in mobile topbar too.' }
    ]
  },
  {
    version: '1.8.0',
    date: '2026-12-19',
    time: 'Night IST',
    title: 'CD artwork spins while playing',
    summary: 'Audio artwork now rotates like a CD with grooves, sheen and tonearm while sound plays.',
    items: [
      { tag: 'Fixed', text: 'Vinyl disc spin visible again (14s per turn), pauses in place, buffering no longer freezes it.' },
      { tag: 'Improved', text: 'High-quality CD look — groove rings, light sheen, gold label and tonearm that swings onto the record.' }
    ]
  },
  {
    version: '1.7.9',
    date: '2026-12-19',
    time: 'Night IST',
    title: 'Progress handle and volume slider back',
    summary: 'Drag the gold progress handle to any point, and control volume with a slider beside the volume icon.',
    items: [
      { tag: 'Fixed', text: 'Progress bar handle visible again — drag to seek, with time preview while scrubbing.' },
      { tag: 'New', text: 'Volume slider beside the volume icon, remembered between visits.' }
    ]
  },
  {
    version: '1.7.8',
    date: '2026-12-19',
    time: 'Night IST',
    title: 'Compact sidebar card, centered controls',
    summary: 'Sidebar user card is one slim row, and player center controls are back in the middle of the screen.',
    items: [
      { tag: 'Improved', text: 'Desktop sidebar Guest/user card compacted to a single 56px row.' },
      { tag: 'Fixed', text: 'Player play/skip controls centered again instead of stuck at the top.' }
    ]
  },
  {
    version: '1.7.7',
    date: '2026-12-19',
    time: 'Night IST',
    title: 'Scrollable chips, license icon on cards',
    summary: 'Search chip rows swipe sideways properly, and cards show a license icon with tooltip instead of a bottom badge.',
    items: [
      { tag: 'Fixed', text: 'Media and license chip rows now scroll by touch, drag and wheel; Apply Filters stays on one line.' },
      { tag: 'Improved', text: 'License icon at card top-right — tap it to see which license the work is under.' }
    ]
  },
  {
    version: '1.7.6',
    date: '2026-12-19',
    time: 'Night IST',
    title: 'Organized search + filter sidebar',
    summary: 'Media formats with icons in one line, and Filters opens a side drawer with everything at hand.',
    items: [
      { tag: 'Improved', text: 'Search panel reorganized: icon chips for All/Books/Audio/Video/Images/Software in one scrollable line.' },
      { tag: 'New', text: 'Filter sidebar drawer — license, sort, language and year, with active-filter chips and count badge.' }
    ]
  },
  {
    version: '1.7.5',
    date: '2026-12-19',
    time: 'Night IST',
    title: 'License filter: CC & Public Domain',
    summary: 'Search can now filter by Creative Commons or CC0/Public Domain, with license badges on cards and item pages.',
    items: [
      { tag: 'New', text: 'License chips right in the search panel — All, Creative Commons, CC0 & Public Domain.' },
      { tag: 'New', text: 'License badge on result cards and item pages, linking to the actual license.' }
    ]
  },
  {
    version: '1.7.4',
    date: '2026-12-18',
    time: 'Night IST',
    title: 'Autoplay toggle in the player',
    summary: 'Turn next-video autoplay on or off from the player bar; next video opens its own page and URL.',
    items: [
      { tag: 'New', text: 'Autoplay icon in the player bottom bar, synced with the Up Next checkbox and remembered.' },
      { tag: 'Improved', text: 'Autoplay off ends with Replay / Play Next choices; episode switches update the URL (?ep=N).' }
    ]
  },
  {
    version: '1.7.3',
    date: '2026-12-18',
    time: 'Night IST',
    title: 'Play and volume where you expect them',
    summary: 'Bottom bar now starts with play/pause, then time, then volume — settings and fullscreen stay right.',
    items: [
      { tag: 'Improved', text: 'Player bottom bar rearranged: play/pause, timecode, volume on the left; settings, aspect, fullscreen on the right.' }
    ]
  },
  {
    version: '1.7.2',
    date: '2026-12-18',
    time: 'Night IST',
    title: 'Transparent glass player controls',
    summary: 'Play buttons, settings menu and bottom bar are now glass — video shows through, everything stays readable.',
    items: [
      { tag: 'Improved', text: 'Center controls, Quality/Speed menu and HUD use transparent blur glass over the video.' }
    ]
  },
  {
    version: '1.7.1',
    date: '2026-12-18',
    time: 'Night IST',
    title: 'Cleaner player: no title overlay',
    summary: 'Removed the title and quality chip from the top of the video player — the screen stays clean.',
    items: [
      { tag: 'Improved', text: 'Player top overlay (title + quality badge) removed on desktop and mobile; details remain below the player.' }
    ]
  },
  {
    version: '1.7.0',
    date: '2026-12-18',
    time: 'Night IST',
    title: 'Every screen mobile-checked',
    summary: 'All sections tested at 320/360/390/430 in both themes — audio player, lightbox, reader and more fixed.',
    items: [
      { tag: 'Fixed', text: 'Audio player no longer overflows the phone screen; artwork spins only while sound is really playing, slowly.' },
      { tag: 'Fixed', text: 'Image lightbox, book reader bar and admin table rebuilt for mobile.' },
      { tag: 'Improved', text: 'Home, hubs, search, library, login and dashboard adjusted at every small width; no dead-end skeletons.' }
    ]
  },
  {
    version: '1.6.7',
    date: '2026-12-18',
    time: 'Night IST',
    title: 'Mobile player full width, controls inside',
    summary: 'The video player now runs edge to edge on phones with every control fully visible.',
    items: [
      { tag: 'Improved', text: 'Mobile player is full width with no side padding or inset corners.' },
      { tag: 'Fixed', text: 'Seek bar, time and buttons no longer clip at small widths; title overlay removed on phones.' }
    ]
  },
  {
    version: '1.6.6',
    date: '2026-12-18',
    time: 'Night IST',
    title: 'Watch page: player first, theme-true panels',
    summary: 'Up Next no longer covers the player on mobile or turns white in dark theme.',
    items: [
      { tag: 'Fixed', text: 'Mobile watch page stacks player, title, then Up Next below — never overlaying the video.' },
      { tag: 'Fixed', text: 'Watch panels and sidebar keep their theme colour in dark and light; ambient glow softened.' }
    ]
  },
  {
    version: '1.6.5',
    date: '2026-12-18',
    time: 'Night IST',
    title: 'Mobile book cover on top, preview fixed',
    summary: 'Book pages stack cover-first on phones, and Device Preview can no longer sit on a black frame.',
    items: [
      { tag: 'Improved', text: 'Mobile book page: large cover on top, title and actions below — no more cramped side-by-side hero.' },
      { tag: 'Fixed', text: 'Cover images retry once before falling back, so real covers are not hidden by a network hiccup.' },
      { tag: 'Fixed', text: 'Device Preview loads the fresh build with a loading state and Reload button instead of a black frame.' }
    ]
  },
  {
    version: '1.6.4',
    date: '2026-12-18',
    time: 'Night IST',
    title: 'Book page: clean downloads & real About',
    summary: 'Primary formats as download cards, technical files tucked away, sensible About text and relevant Similar Works.',
    items: [
      { tag: 'Improved', text: 'Files & Direct Downloads redesigned — PDF/EPUB cards first, technical files under a More files toggle.' },
      { tag: 'Fixed', text: 'About This Work no longer shows junk like "book"; built from real metadata with proper subject chips.' },
      { tag: 'Improved', text: 'Similar Works now matches creator, subject and title keywords instead of random popular books.' }
    ]
  },
  {
    version: '1.6.3',
    date: '2026-12-18',
    time: 'Night IST',
    title: 'No dead ends: fallback player everywhere',
    summary: 'Films and audiobooks that cannot stream directly now play through the archive.org player instead of a dead-end message.',
    items: [
      { tag: 'Fixed', text: 'Video detection broadened to many more archive formats; unplayable items embed the archive.org player.' },
      { tag: 'Fixed', text: 'Audiobooks without playable tracks get the same embed fallback; duplicate whole-book track filter restored.' },
      { tag: 'Improved', text: 'Search, creator and shelf failures now offer Retry and Explore — no broken links or dead ends anywhere.' }
    ]
  },
  {
    version: '1.6.2',
    date: '2026-12-18',
    time: 'Night IST',
    title: 'Compact one-row mobile header',
    summary: 'Search in the middle, theme in the user menu, header hides on scroll — and you can choose the style in Settings.',
    items: [
      { tag: 'Improved', text: 'Mobile header is now one compact row (~121px to ~50px): hamburger, logo, search in the middle, user icon.' },
      { tag: 'New', text: 'Header hides when scrolling down and returns on scroll up; Settings offers Compact / Hide on Scroll / Classic Two-Row.' },
      { tag: 'Improved', text: 'Theme Dark/Light/System moved into the user dropdown on mobile.' }
    ]
  },
  {
    version: '1.6.1',
    date: '2026-12-18',
    time: 'Night IST',
    title: 'Mobile drawer card fixed',
    summary: 'Compact user card in the mobile drawer; every menu section reachable.',
    items: [
      { tag: 'Fixed', text: 'Mobile drawer Guest card shrunk to one compact row; nav scrolls independently so Personal Vault and APP sections are never covered.' }
    ]
  },
  {
    version: '1.6.0',
    date: '2026-12-18',
    time: 'Night IST',
    title: 'Studio UI: drawer, Software & user menu',
    summary: 'A professional shell everywhere — sticky sidebar with user card, mobile drawer, Software archive, and a studio login.',
    items: [
      { tag: 'New', text: 'Software archive added to Open Archives, with its own hub page.' },
      { tag: 'New', text: 'Mobile side drawer with full navigation; mobile topbar keeps only user + theme icons with centered search.' },
      { tag: 'Improved', text: 'Sidebar: sticky header, version under the logo, panel toggle at the edge, user card with Log Out at the bottom.' },
      { tag: 'Improved', text: 'Topbar: Device preview sits in the icon row; user icon opens a full account dropdown.' },
      { tag: 'Improved', text: 'Login / Sign Up redesigned as a studio split layout; footer completed professionally.' }
    ]
  },
  {
    version: '1.5.0',
    date: '2026-12-18',
    time: 'Night IST',
    title: 'Features, dashboards & half the data',
    summary: 'A public Features page, local accounts with user and admin dashboards, a smarter router/menu, and first-load JavaScript cut by about half.',
    items: [
      { tag: 'New', text: 'Features page — everything available now, plus clearly marked upcoming features.' },
      { tag: 'New', text: 'Local account: sign up / log in, user dashboard with library, history and continue listening, and an admin dashboard (stored only in your browser — no server yet).' },
      { tag: 'Improved', text: 'Router & menu: correct active tab on book pages, real 404 page, scroll restored on back/forward, keyboard focus on navigation.' },
      { tag: 'Improved', text: 'Data saving: page code now loads only when opened — first-load JavaScript roughly halved; fewer font weights; duplicate API calls merged.' }
    ]
  },
  {
    version: '1.4.0',
    date: '2026-12-18',
    time: 'Evening IST',
    title: 'Playback fixed, device preview & instant updates',
    summary: 'Films play again for everyone, and new fixes now reach visitors immediately instead of being trapped in cache.',
    items: [
      { tag: 'Fixed', text: 'Video playback restored — films were blocked for every visitor; the player now streams correctly from all archive.org file servers.' },
      { tag: 'Fixed', text: 'Audiobooks: removed the dead whole-book duplicate track that sat before chapter 1 and would not play.' },
      { tag: 'Fixed', text: 'Studio Tools: the “System Auto” theme button is no longer clipped at the card edge.' },
      { tag: 'Improved', text: 'Service worker is now network-first — code fixes reach your browser right away; cache is only the offline fallback.' },
      { tag: 'New', text: 'Device Preview toolbar (desktop web): preview the whole app at real phone, tablet, laptop and desktop sizes to check every layout.' },
      { tag: 'Improved', text: 'Cache headers tuned so HTML, JS and CSS are revalidated instead of being frozen for a year.' },
      { tag: 'New', text: 'This Updates page — every release, organised as a public timeline.' }
    ]
  },
  {
    version: '1.3.0',
    date: '2026-12-18',
    time: 'Evening IST',
    title: 'Clean, consistent URLs',
    summary: 'Every item now has exactly one correct address, so links and search engines always land on the right page.',
    items: [
      { tag: 'New', text: 'Books moved to /book/:id — matching /audio/:id, /watch/:id and /image/:id. Old /item/ book links redirect automatically.' },
      { tag: 'Improved', text: 'Canonical URL control: opening an item under the wrong type (e.g. a book under /watch/) now redirects to its real page.' },
      { tag: 'Improved', text: 'One canonical URL per item means cleaner sharing and no duplicate pages in search results.' }
    ]
  },
  {
    version: '1.2.0',
    date: '2026-12-18',
    time: 'Afternoon IST',
    title: 'Studio-quality responsive design + installable app',
    summary: 'A full mobile-first rebuild: the app now fits every phone, tablet and desktop, and can be installed like a native app.',
    items: [
      { tag: 'Improved', text: 'Responsive upgrade for all sizes (320px phones to widescreen): two-row mobile topbar with full-width search, tablet icon rail, fluid shelves and grids.' },
      { tag: 'Improved', text: 'Touch polish: 44px+ tap targets, bottom-sheet dialogs, safe-area support, no accidental zoom on iOS inputs, reduced-motion support.' },
      { tag: 'New', text: 'PWA: install LibraVault to your home screen — app icons, shortcuts and an offline app shell (media still streams live, never cached).' },
      { tag: 'Improved', text: 'Footer columns adapt: 2 columns on small phones, 3 columns from 480px up.' }
    ]
  },
  {
    version: '1.1.0',
    date: '2026-12-18',
    time: '15:47 IST',
    title: 'Custom domain & search visibility',
    summary: 'LibraVault moved onto its own home — ebookmela.co.in — with proper search and social sharing metadata.',
    items: [
      { tag: 'New', text: 'Custom domain connected: ebookmela.co.in (and www) with SSL, serving the full app.' },
      { tag: 'Improved', text: 'SEO fix: absolute sitemap URL in robots.txt, OpenGraph and Twitter card tags, structured-data search action.' },
      { tag: 'Improved', text: 'Rich link previews: sharing a book, audiobook or film shows its real title and cover on Facebook, WhatsApp and X.' }
    ]
  },
  {
    version: '1.0.0',
    date: '2026-12-18',
    time: '14:11 IST',
    title: 'LibraVault goes live',
    summary: 'The first public release — a zero-cost open archive of books, audiobooks, cinema and images, streaming directly from the Internet Archive.',
    items: [
      { tag: 'New', text: 'Deployed live on Cloudflare Pages (free tier) from the MdjMiah/LibraVault repository.' },
      { tag: 'New', text: 'Browse and search millions of public-domain books, LibriVox audiobooks, classic films and historical images.' },
      { tag: 'New', text: 'Built-in book reader, audio player with chapters, cinema watch page, personal library and studio tools — all in the browser, no account, no tracking.' }
    ]
  }
];
