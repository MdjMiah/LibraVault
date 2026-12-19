/**
 * Static popular tag / archive-collection lists for sitemap generation
 * (specialist G, 2026-12-19) — coordinator wires these into the
 * sitemap config; nothing imports this file yet.
 *
 * Method (same static-list approach as the creator list): candidate
 * subjects/collections were taken from the hub topics
 * (web-app/js/pages/hubPage.js) plus classic archive subjects, then
 * each candidate was measured live against archive.org
 * advancedsearch (rows=0) with the discovery mediatype allowlist:
 *   subject:"<tag>" AND mediatype:(texts OR audio OR movies OR image OR software)
 *   collection:<id> AND mediatype:(texts OR audio OR movies OR image OR software)
 * `items` below is that measured numFound on 2026-12-19 — a priority
 * signal for capping, not a live count. Lists are sorted by it.
 * Bengali-audience tags (bengali/bangla/bangladesh) are included
 * deliberately even though they rank below the cut.
 *
 * Excluded after measurement: film_noir and sci_fi_horror measured 0
 * (no such collection id on archive.org — the video hub topics using
 * them currently return nothing; coordinator may want to fix hubPage).
 *
 * Suggested sitemap use: /tag/<encodeURIComponent(name)> for the top
 * ~50 tags and /archive-collection/<id> for the top ~30 collections,
 * in their own sitemap file(s) (tags / collections type), priority
 * ~0.6, changefreq weekly. In Safe Mode omit both types (bot SEO for
 * these routes is generic-only in Safe Mode, see [[path]].js).
 * Refresh counts occasionally by re-running the measurement above;
 * names/ids are stable even when counts drift.
 */

export const POPULAR_TAGS = [
  { name: 'india', items: 1905963 },
  { name: 'history', items: 1592520 },
  { name: 'music', items: 1195869 },
  { name: 'education', items: 1096076 },
  { name: 'science', items: 988213 },
  { name: 'politics', items: 969759 },
  { name: 'literature', items: 785840 },
  { name: 'art', items: 777315 },
  { name: 'health', items: 770891 },
  { name: 'fiction', items: 660686 },
  { name: 'war', items: 570645 },
  { name: 'economics', items: 559835 },
  { name: 'sports', items: 492144 },
  { name: 'technology', items: 485913 },
  { name: 'psychology', items: 428126 },
  { name: 'philosophy', items: 425274 },
  { name: 'islam', items: 418828 },
  { name: 'religion', items: 348538 },
  { name: 'comedy', items: 295981 },
  { name: 'physics', items: 263855 },
  { name: 'biography', items: 226029 },
  { name: 'computers', items: 221364 },
  { name: 'christianity', items: 219307 },
  { name: 'geography', items: 217241 },
  { name: 'mathematics', items: 214313 },
  { name: 'travel', items: 194344 },
  { name: 'children', items: 191921 },
  { name: 'photography', items: 185240 },
  { name: 'jazz', items: 159191 },
  { name: 'drama', items: 153978 },
  { name: 'poetry', items: 143275 },
  { name: 'fantasy', items: 141249 },
  { name: 'biology', items: 135976 },
  { name: 'classical', items: 119197 },
  { name: 'cooking', items: 118635 },
  { name: 'horror', items: 110135 },
  { name: 'ambient', items: 106126 },
  { name: 'blues', items: 101831 },
  { name: 'chemistry', items: 92302 },
  { name: 'romance', items: 88366 },
  { name: 'mystery', items: 81154 },
  { name: 'quran', items: 80784 },
  { name: 'adventure', items: 74839 },
  { name: 'science fiction', items: 70114 },
  { name: 'documentary', items: 62345 },
  { name: 'nature', items: 57007 },
  { name: 'astronomy', items: 47304 },
  { name: 'maps', items: 38723 },
  { name: 'botany', items: 38546 },
  { name: 'arabic', items: 38291 },
  { name: 'natural history', items: 37481 },
  { name: 'urdu', items: 34373 },
  { name: 'sanskrit', items: 32677 },
  { name: 'hindi', items: 30159 },
  { name: 'audiobook', items: 28379 },
  // Curated for the Bengali audience (measured, below the top-50 cut).
  { name: 'bangladesh', items: 25060 },
  { name: 'bengali', items: 21840 },
  { name: 'bangla', items: 6055 }
];

export const POPULAR_ARCHIVE_COLLECTIONS = [
  { id: 'radioprograms', items: 5140941 },
  { id: 'opensource_movies', items: 2734441 },
  { id: 'podcasts', items: 1317373 },
  { id: 'folksoundomy', items: 1283962 },
  { id: 'audio_religion', items: 1051293 },
  { id: 'opensource_image', items: 977358 },
  { id: 'folkscanomy', items: 615571 },
  { id: 'open_source_software', items: 394559 },
  { id: 'audio_islamic', items: 385156 },
  { id: 'emulation', items: 335853 },
  { id: 'softwarelibrary', items: 248647 },
  { id: 'nasa', items: 208770 },
  { id: 'metropolitanmuseumofart-gallery', items: 140926 },
  { id: 'moviesandfilms', items: 114593 },
  { id: 'softwarelibrary_c64', items: 102314 },
  { id: 'audio_bookspoetry', items: 77179 },
  { id: 'oldtimeradio', items: 57634 },
  { id: 'gutenberg', items: 57396 },
  { id: 'artsandmusicvideos', items: 38110 },
  { id: 'softwarelibrary_apple', items: 35198 },
  { id: 'feature_films', items: 30745 },
  { id: 'softwarelibrary_msdos', items: 23230 },
  { id: 'librivoxaudio', items: 22031 },
  { id: 'animationandcartoons', items: 16638 },
  { id: 'softwarelibrary_amiga', items: 13206 },
  { id: 'kodi_archive', items: 13095 },
  { id: 'logoarchive', items: 12551 },
  { id: 'prelinger', items: 10584 },
  { id: 'softwarelibrary_msdos_games', items: 8944 },
  { id: 'brooklynmuseum', items: 2974 },
  { id: 'ElectricSheep', items: 822 },
  { id: 'classic_cartoons', items: 81 }
];
