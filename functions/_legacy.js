/**
 * Legacy indexed-URL rescue (2026-12-19).
 * Old ebookmela.co.in had ~2 lakh indexed archive-item pages; the site was
 * off ~6 months and those URLs now dead-end. This maps legacy shapes to the
 * current app and NEVER returns a dead 404 for a page-like path:
 *   identifier found + verified on archive.org -> 301 /item/<id> (query kept)
 *   otherwise -> 302 /search?q=<slug words> so the visitor still lands useful.
 * Legacy topic pages (2026-12-20, ~159K in Search Console "Blocked 4xx"):
 *   /topic/<slug> (and /topics/) -> 301 /tag/<clean slug>, the current
 *   subject page; a slug that cannot be a tag -> 302 /search?q=<words>;
 *   bare /topic -> 301 /search. Purely syntactic — NO archive.org fetch,
 *   so a crawl of 159K topic URLs costs one cheap redirect each and can
 *   never 4xx/dead-end (an empty tag page still offers search + hubs).
 * Legacy author pages (2026-12-20): /author/<name> (and /authors/)
 *   -> 301 /creator/<clean slug>, same syntactic rules; junk/placeholder/
 *   numeric names -> 302 /search, bare /author -> 301 /search.
 * Clean-slug canonicals (2026-12-22): every taxonomy legacy target is
 *   emitted through taxonomySlug(kind, value) from ./_slug.js — the same
 *   API the current routes canonicalise with — so encoded commas/spaces
 *   (/author/Doe%2C%20John, /topic/film%20noir) land on the clean slug
 *   (/creator/john-doe — catalogue 'Last, First' reorders —
 *   /tag/film-noir) in ONE hop, never via an
 *   intermediate %20/%2C URL that would redirect again. Covers all
 *   taxonomy kinds: creator, tag, archive-collection (exact archive id,
 *   spaces/commas -> the id's own underscore), uploader, publisher,
 *   language, year. Item legacy is the exception: the typed canonical
 *   (/book/, /watch/…) keeps the ORIGINAL archive identifier byte-exact.
 * Native-script slugs (2026-12-22): pure non-Latin values now slug to
 *   an encoded native hyphen segment (রবীন্দ্রনাথ-ঠাকুর), so every
 *   legacy target above lands on that form in one hop, and a current
 *   taxonomy URL still carrying the old encoded form
 *   (/creator/encodeURIComponent('রবীন্দ্রনাথ ঠাকুর') — %20 spaces,
 *   encoded commas/punctuation, uppercase native) 301s to the hyphen
 *   canonical here too. functions/[[path]].js normally intercepts
 *   taxonomy routes before this module and does the same 301 for
 *   human + bot (bot canonical = the hyphen segment); this is the
 *   same rule in the legacy layer so the redirect holds whichever
 *   layer sees the URL first. The canonical hyphen form itself, and
 *   every Latin/current route, passes through untouched.
 * Plausible old/bookmarked routes (2026-12-20): /recent, /latest,
 *   /popular, /trending, /signin … -> 301 live equivalent (alias
 *   tables below; most also static rules in web-app/_redirects).
 * Current routes and static assets pass through untouched (return null).
 */
import { taxonomySlug } from './_slug.js';
const KNOWN = new Set(['', 'about', 'admin', 'audio', 'bengali', 'blog', 'book',
  'books', 'collection', 'collections', 'contact', 'dashboard', 'dmca', 'donate',
  'download', 'faq', 'features', 'gift', 'image', 'images', 'item', 'leaderboard',
  'library', 'login', 'offline', 'privacy', 'pro', 'product', 'products', 'quiz',
  'read', 'redeem', 'search', 'settings', 'signup', 'software', 'terms', 'tools',
  'updates', 'video', 'watch', 'wishlist', 'dl', 'creator', 'tag',
  'archive-collection', 'uploader', 'language', 'year', 'publisher', 'software',
  'sitemap-index.xml', 'sitemap.xml', 'sitemap-items.xml',
  'robots.txt', 'llms.txt', 'manifest.json', 'sw.js', 'favicon.ico']);
const ASSET = /\.(js|css|png|jpe?g|gif|svg|webp|ico|json|xml|txt|woff2?|map|mp3|mp4|pdf|epub)$/i;
// Legacy prefixes that carried an archive identifier as the next segment.
const ID_PREFIX = /^\/(?:details?|items?|item-details|ebooks?|books|audiobooks?|movies?|videos?|films?|archive|view|post|p|read-online|listen|play)\/([^/?#]+)/i;
// Legacy topic/subject pages: /topic/<slug>[/anything…] (extra segments
// were pagination etc. — the tag page is the destination either way).
const TOPIC_PREFIX = /^\/topics?(?:\/+([^/?#]+))?(?:\/.*)?$/i;
// Slugs that are routing junk, not subjects — send to search instead of
// minting an empty /tag/feed-style page.
const TOPIC_JUNK = new Set(['index', 'page', 'feed', 'rss', 'amp', 'topic',
  'topics', 'tag', 'tags', 'search', 'home', 'all', 'uncategorized',
  'uncategorised', 'category', 'categories']);
// Legacy author pages: /author/<name>[/anything…] -> /creator/<name>.
const AUTHOR_PREFIX = /^\/authors?(?:\/+([^/?#]+))?(?:\/.*)?$/i;
// Legacy collection pages: /collections/<slug> -> /archive-collection/<id>
// (slug is the archive collection id: keep it exact — dots, hyphens,
// underscores; only spaces/commas become the id's underscore, and the
// slug API lowercases it, its canonical form).
// Plural ONLY: singular /collection/:id is the live user-shelf route
// and must reach the SPA (it was 301'ing away — broken share links).
const COLLECTION_PREFIX = /^\/collections(?:\/+([^/?#]+))?(?:\/.*)?$/i;
// Routing junk + creator placeholders (mirrors [[path]].js
// CREATOR_PLACEHOLDERS) — never mint an empty /creator/unknown page.
const AUTHOR_JUNK = new Set(['index', 'page', 'feed', 'rss', 'amp', 'author',
  'authors', 'creator', 'creators', 'search', 'home', 'all', 'unknown',
  'unknown author', 'internet archive', 'anonymous', 'various',
  'various authors', 'n a', 'na', 'none']);

// Plausible old/bookmarked routes (2026-12-20): /recent 404'd because
// it was in neither _routes.json nor the SPA router — a static dead
// end. These aliases 301 to the live equivalent (sorted search for
// recent/popular/rated, the matching hub/static page otherwise), so
// no plausible old URL dead-ends. Purely syntactic, no fetch. Tree
// aliases tolerate extra segments (/recent/page/2); bare aliases are
// exact-only because /<name>/<id> is a real route or legacy ID
// prefix (/book/<id>, /ebooks/<id>…). Slug aliases carry their slug
// to the facet page (/category/history -> /tag/history). Query params
// carry over; an explicit ?sort=/?q= always wins over the alias
// default. Mirrored client-side in web-app/js/app.js (ALIAS_ROUTES)
// for in-app navigation and as static rules in web-app/_redirects
// (zero Function quota — _routes.json caps at 100 rules combined, so
// only the slug-alias wildcards are routed to the Function).
// tests/legacy-alias-test.mjs locks all copies together.
export const LEGACY_TREE_ALIASES = {
  'about-us': '/about',
  'account': '/dashboard',
  'advanced-search': '/search',
  'advancedsearch': '/search',
  'android': '/features',
  'android-app': '/features',
  'app': '/features',
  'artworks': '/images',
  'atom': '/blog',
  'audio-books': '/audio',
  'bangla': '/bengali',
  'bangla-books': '/bengali',
  'bengali-books': '/bengali',
  'best-rated': '/search?sort=avg_rating+desc',
  'best-sellers': '/search?sort=downloads+desc',
  'bestsellers': '/search?sort=downloads+desc',
  'bookmarks': '/library',
  'browse': '/',
  'changelog': '/updates',
  'cinema': '/video',
  'contact-us': '/contact',
  'copyright': '/dmca',
  'create-account': '/signup',
  'discover': '/',
  'dmca-policy': '/dmca',
  'download-app': '/features',
  'explore': '/',
  'favorites': '/library',
  'favourites': '/library',
  'featured': '/',
  'feed': '/blog',
  'free-books': '/books',
  'free-ebooks': '/books',
  'fresh': '/search?sort=publicdate+desc',
  'gallery': '/images',
  'games': '/software',
  'help': '/faq',
  'help-center': '/faq',
  'highest-rated': '/search?sort=avg_rating+desc',
  'home': '/',
  'hot': '/search?sort=downloads+desc',
  'index': '/',
  'install': '/features',
  'join': '/signup',
  'just-added': '/search?sort=publicdate+desc',
  'latest': '/search?sort=publicdate+desc',
  'log-in': '/login',
  'main': '/',
  'membership': '/pro',
  'most-downloaded': '/search?sort=downloads+desc',
  'most-popular': '/search?sort=downloads+desc',
  'music': '/audio',
  'my-account': '/dashboard',
  'my-books': '/library',
  'my-library': '/library',
  'new': '/search?sort=publicdate+desc',
  'new-arrivals': '/search?sort=publicdate+desc',
  'newly-added': '/search?sort=publicdate+desc',
  'news': '/updates',
  'photos': '/images',
  'pictures': '/images',
  'plans': '/pro',
  'podcasts': '/audio',
  'popular': '/search?sort=downloads+desc',
  'premium': '/pro',
  'pricing': '/pro',
  'privacy-policy': '/privacy',
  'profile': '/dashboard',
  'quizzes': '/quiz',
  'random': '/search',
  'rankings': '/leaderboard',
  'reading-list': '/library',
  'recent': '/search?sort=publicdate+desc',
  'recent-adds': '/search?sort=publicdate+desc',
  'register': '/signup',
  'releases': '/updates',
  'retro': '/software',
  'rss': '/blog',
  'saved': '/library',
  'search-results': '/search',
  'shop': '/products',
  'sign-in': '/login',
  'sign-up': '/signup',
  'signin': '/login',
  'sitemap': '/sitemap-index.xml',
  'songs': '/audio',
  'store': '/products',
  'support': '/faq',
  'support-us': '/donate',
  'terms-and-conditions': '/terms',
  'terms-of-service': '/terms',
  'top': '/search?sort=downloads+desc',
  'top-rated': '/search?sort=avg_rating+desc',
  'tos': '/terms',
  'trending': '/search?sort=downloads+desc',
  'whats-new': '/updates'
};
// Plural/synonym legacy prefix -> taxonomy kind it carries a value for.
// Every taxonomy type has one: creator (creators), tag (categories/
// genre/subject/tags), archive-collection (archive-collections),
// uploader (uploaders), publisher, language, year. topic/author/
// collections have dedicated prefix regexes above.
export const LEGACY_SLUG_ALIASES = {
  'archive-collections': 'archive-collection',
  'categories': 'topic',
  'category': 'topic',
  'creators': 'author',
  'genre': 'topic',
  'genres': 'topic',
  'languages': 'language',
  'publishers': 'publisher',
  'subject': 'topic',
  'subjects': 'topic',
  'tags': 'topic',
  'uploaders': 'uploader',
  'years': 'year'
};
export const LEGACY_BARE_ALIASES = {
  'archive': '/search',
  'archive-collection': '/collections',
  'audiobook': '/audio',
  'audiobooks': '/audio',
  'book': '/books',
  'collection': '/collections',
  'creator': '/search',
  'detail': '/search',
  'details': '/search',
  'ebook': '/books',
  'ebooks': '/books',
  'film': '/video',
  'films': '/video',
  'image': '/images',
  'item': '/search',
  'items': '/search',
  'language': '/search',
  'listen': '/audio',
  'movie': '/video',
  'movies': '/video',
  'p': '/blog',
  'play': '/video',
  'post': '/blog',
  'product': '/products',
  'publisher': '/search',
  'read': '/books',
  'tag': '/search',
  'uploader': '/search',
  'videos': '/video',
  'view': '/search',
  'watch': '/video',
  'year': '/search'
};
export const LEGACY_ALIASES = {
  ...LEGACY_TREE_ALIASES,
  ...Object.fromEntries(Object.keys(LEGACY_SLUG_ALIASES).map((k) => [k, '/search'])),
  ...LEGACY_BARE_ALIASES
};

/**
 * Normalise a legacy topic slug to the current /tag/:name value:
 * slug separators (- _ / +) become spaces (subjects are phrases, e.g.
 * science-fiction -> "science fiction", matching /tag/science%20fiction
 * and the subject:("…") query), unsafe punctuation is dropped, case is
 * folded for one canonical URL. Returns '' when nothing tag-like is
 * left (caller falls back to search — never a 4xx).
 */
function slugWords(raw) {
  let s = String(raw || '');
  try { s = decodeURIComponent(s); }
  catch {
    // Stray % (e.g. "100%-history") is salvageable; genuinely broken
    // UTF-8 %-encoding is not a name/tag — caller sends it to search.
    try { s = decodeURIComponent(s.replace(/%(?![0-9A-Fa-f]{2})/g, ' ')); }
    catch { return ''; }
  }
  return s.replace(/\.(html?|php|json|xml|rss|amp)$/i, '')
    .replace(/[-_+/\\]+/g, ' ')
    // \p{M}: combining marks — Bengali vowel signs/virama must survive.
    .replace(/[^\p{L}\p{M}\p{N}\s.'&(),:;+-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[\s.'&(),:;+-]+|[\s.'&(),:;+-]+$/g, '');
}

export function topicTag(raw) {
  const s = slugWords(raw).toLowerCase();
  if (!s || s.length > 120 || !/[\p{L}\p{N}]/u.test(s) || TOPIC_JUNK.has(s)) return '';
  return s;
}

/**
 * Normalise a legacy author slug to the current /creator/:name value.
 * Case is preserved when the slug carries any (Reason, McDonald);
 * an all-lowercase slug is title-cased for the creator heading
 * (john-doe -> "John Doe" — the creator query is case-insensitive).
 * Returns '' for junk/placeholder/purely-numeric names (search instead).
 */
export function authorName(raw) {
  let s = slugWords(raw);
  if (!s || s.length > 120 || !/\p{L}/u.test(s) || AUTHOR_JUNK.has(s.toLowerCase())) return '';
  if (s === s.toLowerCase()) {
    s = s.replace(/(^|\s)(\S)/gu, (_, sp, ch) => sp + ch.toUpperCase());
  }
  return s;
}

// decodeURIComponent that never throws: a malformed %-sequence in a
// legacy path (%E0%A4%A) must rescue to search, not 500 the Function.
function safeDecode(raw) {
  try { return decodeURIComponent(String(raw || '')); }
  catch { return String(raw || ''); }
}

// Current taxonomy routes and the taxonomySlug kind each carries.
const TAXONOMY_ROUTES = {
  creator: 'creator', tag: 'tag', publisher: 'publisher',
  uploader: 'uploader', language: 'language', year: 'year',
  'archive-collection': 'collection'
};

/**
 * Canonical native hyphen slug for a pure non-Latin taxonomy
 * segment in a non-canonical form (old %20 spaces, encoded
 * comma/punctuation, uppercase native, decoded native), or ''
 * when the segment is already canonical or is not pure
 * non-Latin (any [A-Za-z0-9] present — Latin/mixed slugs and
 * exact collection/uploader ids are [[path]].js territory and
 * must pass through untouched here). Purely syntactic, no fetch.
 */
export function nativeTaxonomyCanonical(kind, segment) {
  const taxKind = TAXONOMY_ROUTES[String(kind || '').toLowerCase()] || kind;
  let decoded;
  try { decoded = decodeURIComponent(String(segment || '')).trim(); }
  catch { return ''; }
  if (!decoded || /[A-Za-z0-9]/.test(decoded) ||
      !/[\p{L}\p{N}]/u.test(decoded)) return '';
  const slug = taxonomySlug(taxKind, decoded);
  return slug && slug !== segment ? slug : '';
}

/**
 * Clean a legacy collection slug to the exact archive collection id:
 * decode, drop a file extension, and turn separator runs a legacy URL
 * may carry (encoded spaces/commas/semicolons/plus) into the underscore
 * archive ids themselves use (feature%20films / feature%2Cfilms ->
 * feature_films). Dots and hyphens stay byte-exact (taxonomySlug
 * lowercases the id, the canonical collection form). Returns ''
 * when what is left cannot be an id (caller falls back to search).
 */
export function collectionId(raw) {
  const id = safeDecode(raw)
    .replace(/\.(html?|php|json|xml|rss|amp)$/i, '')
    .trim()
    .replace(/[\s,;+]+/g, '_')
    .replace(/_{2,}/g, '_')
    .replace(/^[._-]+|[._-]+$/g, '');
  if (id.length > 121 || id.includes('..')
    || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id)) return '';
  return id;
}

// Legacy language values may be names, not codes (/languages/english);
// the canonical /language/:code page is keyed by code. Common names
// only — anything else that is not already a code goes to search.
const LANGUAGE_NAMES = {
  arabic: 'ara', assamese: 'asm', bangla: 'ben', bengali: 'ben',
  chinese: 'chi', english: 'eng', french: 'fre', german: 'deu',
  gujarati: 'guj', hindi: 'hin', italian: 'ita', japanese: 'jpn',
  kannada: 'kan', korean: 'kor', malayalam: 'mal', marathi: 'mar',
  odia: 'ori', oriya: 'ori', panjabi: 'pan', persian: 'per',
  portuguese: 'por', punjabi: 'pan', russian: 'rus', sanskrit: 'san',
  spanish: 'spa', tamil: 'tam', telugu: 'tel', urdu: 'urd'
};

export function legacyCandidate(url) {
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const first = (path.split('/')[1] || '').toLowerCase();
  // Topic rescue first: even /topic/<slug>.json|.xml (feed variants)
  // must redirect, never fall through to the static-asset 404.
  const topic = TOPIC_PREFIX.exec(path);
  if (topic) return { topic: topic[1] || '' };
  const author = AUTHOR_PREFIX.exec(path);
  if (author) return { author: author[1] || '' };
  const coll = COLLECTION_PREFIX.exec(path);
  if (coll && coll[1]) return { collection: coll[1] };
  const dl = /^\/download\/([^/]+)\/(.+)$/.exec(path);
  if (dl) return { dl: `/dl/${dl[1]}/${dl[2]}` };
  // Current taxonomy route still carrying the old native encoded
  // form (/creator/<name with %20 spaces>): 301 to the native
  // hyphen canonical. [[path]].js normally intercepts taxonomy
  // routes first and does this itself (human + bot); keeping the
  // rule here too means the old form can never dead-end or stay
  // indexed whichever layer sees it. Canonical/Latin forms pass.
  const routeSegments = path.split('/').filter(Boolean);
  if (routeSegments.length === 2 && TAXONOMY_ROUTES[first]) {
    const slug = nativeTaxonomyCanonical(first, routeSegments[1]);
    if (slug) return { taxonomy: first, slug };
  }
  // Plausible old/bookmarked aliases (/recent, /popular, /signin…).
  // Most are also static rules in web-app/_redirects (zero Function
  // quota); this is the second layer for paths the Function does see
  // (/*.html, /*.php, slug-alias wildcards in _routes.json) and keeps
  // query params the static rules cannot merge. Real files
  // (/sitemap.xml, /robots.txt…) are never alias-hijacked.
  const segments = path.split('/').filter(Boolean);
  const aliasName = (segments[0] || '').toLowerCase()
    .replace(/\.(html?|php|xml|rss|amp)$/i, '').replace(/_/g, '-');
  // (Bare-alias names in KNOWN — book, watch, creator… — are param-route
  // bases with no bare page, so they still alias; dotted real files don't.)
  if (aliasName && !(KNOWN.has(first) && first.includes('.'))) {
    const slugKind = LEGACY_SLUG_ALIASES[aliasName];
    if (slugKind) {
      if (segments.length < 2) return { alias: LEGACY_ALIASES[aliasName] };
      if (slugKind === 'topic') return { topic: segments[1] };
      if (slugKind === 'author') return { author: segments[1] };
      if (slugKind === 'archive-collection') return { collection: segments[1] };
      return { facet: slugKind, value: segments[1] };
    }
    if (LEGACY_TREE_ALIASES[aliasName]) return { alias: LEGACY_TREE_ALIASES[aliasName] };
    if (segments.length === 1 && LEGACY_BARE_ALIASES[aliasName]) {
      return { alias: LEGACY_BARE_ALIASES[aliasName] };
    }
  }
  if (ASSET.test(path) && !/\.(html?|php)$/i.test(path)) return null;
  const qid = url.searchParams.get('id') || url.searchParams.get('identifier') || url.searchParams.get('item');
  if (qid && !KNOWN.has(first)) return { id: qid };
  if (KNOWN.has(first) && !ID_PREFIX.test(path)) return null;
  const m = ID_PREFIX.exec(path);
  // Item id stays byte-exact (never slugified); safeDecode only undoes
  // the URL encoding, malformed %-sequences rescue to search below.
  if (m) return { id: safeDecode(m[1]).replace(/\.(html?|php)$/i, '') };
  if (KNOWN.has(first)) return null;
  // Bare slug: /some-book-title, /some_book.html, /2023/05/some-title
  const slug = path.split('/').filter(Boolean).pop() || '';
  return { slug: safeDecode(slug).replace(/\.(html?|php)$/i, '') };
}

// Quota: deterministic legacy 301s are edge-cacheable (zone Cache
// Rule respect-origin then serves repeats without invoking us);
// junk 302-to-search stays short so a bad slug is not locked in.
function legacyRedirectResponse(location, status) {
  return new Response(null, { status, headers: {
    location,
    'cache-control': status === 301
      ? 'public, max-age=86400, s-maxage=604800'
      : 'public, max-age=300, s-maxage=3600'
  } });
}
export async function legacyRedirect(url, fetchFn = fetch) {
  const cand = legacyCandidate(url);
  if (!cand) return null;
  if (cand.dl) return legacyRedirectResponse(`${url.origin}${cand.dl}${url.search}`, 301);
  const keep = new URLSearchParams(url.search);
  ['id', 'identifier', 'item'].forEach((k) => keep.delete(k));
  const qs = keep.toString() ? `?${keep}` : '';
  if (cand.taxonomy !== undefined) {
    // Old native encoded taxonomy URL -> hyphen canonical, one
    // hop; filter params (?type=&lang=…) carry over, as on the
    // legacy topic/author redirects below.
    return legacyRedirectResponse(
      `${url.origin}/${cand.taxonomy}/${cand.slug}${qs}`, 301);
  }
  if (cand.collection !== undefined) {
    // Exact archive id (feature_films), one hop: encoded spaces/commas
    // become the id's underscore first, then the shared slug API emits
    // the canonical segment — never an intermediate %20/%2C URL.
    const id = collectionId(cand.collection);
    const slug = id && taxonomySlug('archive-collection', id);
    if (slug) {
      return legacyRedirectResponse(`${url.origin}/archive-collection/${slug}${qs}`, 301);
    }
    keep.set('q', safeDecode(cand.collection)
      .replace(/\.(html?|php|json|xml|rss|amp)$/i, '')
      .replace(/[-_+,;\s]+/g, ' ').trim().slice(0, 120));
    return legacyRedirectResponse(`${url.origin}/search?${keep}`, 302);
  }
  if (cand.alias !== undefined) {
    const [targetPath, targetQs = ''] = cand.alias.split('?');
    const merged = new URLSearchParams(targetQs);
    // Visitor's own params win over the alias default (?sort=/?q=…).
    for (const [k, v] of keep) merged.set(k, v);
    const suffix = merged.toString() ? `?${merged}` : '';
    return legacyRedirectResponse(`${url.origin}${targetPath}${suffix}`, 301);
  }
  if (cand.facet !== undefined) {
    // /publishers/<name> /uploaders/<name> /languages/<code|name>
    // /years/<yyyy> -> facet page at its clean slug, one hop (encoded
    // commas/spaces cleaned here, never via a %20/%2C intermediate);
    // a value that cannot be that facet lands on search, never 4xx.
    const value = safeDecode(cand.value)
      .replace(/\.(html?|php|json|xml|rss|amp)$/i, '').trim();
    let facetValue = '';
    if (cand.facet === 'language') {
      const v = value.toLowerCase().replace(/[\s,;]+/g, '-');
      facetValue = LANGUAGE_NAMES[v]
        || (/^[a-z0-9_-]{2,10}$/.test(v) ? v : '');
    } else if (cand.facet === 'year') {
      const v = value.replace(/[\s,]+/g, '');
      facetValue = /^\d{3,4}(?:-\d{3,4})?s?$/i.test(v) ? v.toLowerCase() : '';
    } else if (cand.facet === 'publisher') {
      const words = slugWords(value);
      facetValue = words.length >= 2 ? words : '';
    } else { // uploader: archive username/email — slug API cleans it
      const words = slugWords(value);
      facetValue = words && !AUTHOR_JUNK.has(words.toLowerCase()) ? value : '';
    }
    const slug = facetValue && taxonomySlug(cand.facet, facetValue);
    if (slug) {
      const target = `${url.origin}/${cand.facet}/${slug}${qs}`;
      // Email-uploader target is noindex by design: say so on the
      // redirect itself, mirroring the main taxonomy 301.
      if (cand.facet === 'uploader' && slug.includes('@')) {
        return new Response(null, { status: 301, headers: {
          location: target, 'x-robots-tag': 'noindex' } });
      }
      return legacyRedirectResponse(target, 301);
    }
    keep.set('q', value.replace(/[-_+/\\]+/g, ' ').slice(0, 120));
    return legacyRedirectResponse(`${url.origin}/search?${keep}`, 302);
  }
  if (cand.topic !== undefined || cand.author !== undefined) {
    const rawSlug = cand.topic !== undefined ? cand.topic : cand.author;
    const kind = cand.topic !== undefined ? 'tag' : 'creator';
    const value = cand.topic !== undefined ? topicTag(rawSlug) : authorName(rawSlug);
    // Clean slug in ONE hop: Doe%2C%20John -> /creator/doe-john and
    // film%20noir -> /tag/film-noir directly, never via the encoded
    // name URL the current route would only redirect again.
    const slug = value && taxonomySlug(kind, value);
    const target = slug && `/${kind}/${slug}`;
    if (target) {
      // Filter params (?type=&lang=&sort=…) carry over — /tag/:name
      // honours the same spellings; unknown params are ignored there.
      return legacyRedirectResponse(`${url.origin}${target}${qs}`, 301);
    }
    if (!rawSlug) return legacyRedirectResponse(`${url.origin}/search${qs}`, 301);
    // Invalid/junk slug: useful search landing, 302 (not a permanent
    // claim that this junk URL *is* that search).
    let words = '';
    try { words = decodeURIComponent(rawSlug); } catch { words = rawSlug; }
    words = words.replace(/\.(html?|php|json|xml|rss|amp)$/i, '')
      .replace(/%[0-9A-Fa-f]{0,2}/g, ' ')
      .replace(/[-_+/\\]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!words) return legacyRedirectResponse(`${url.origin}/search${qs}`, 301);
    keep.set('q', words);
    return legacyRedirectResponse(`${url.origin}/search?${keep}`, 302);
  }
  const idLike = cand.id || (/^[A-Za-z0-9][A-Za-z0-9._-]{2,}$/.test(cand.slug || '') ? cand.slug : null);
  if (idLike) {
    try {
      const r = await fetchFn(`https://archive.org/metadata/${encodeURIComponent(idLike)}`,
        { cf: { cacheTtl: 86400, cacheEverything: true } });
      if (r.ok) {
        const d = await r.json();
        if (d && d.metadata && d.metadata.identifier) {
          // One hop straight to the typed canonical URL Google indexes
          // (texts->/book/, movies->/watch/, audio->/audio/, image->/image/,
          // software->/software/); data/collection/web/unknown keep /item/.
          const rawMt = d.metadata.mediatype;
          const mt = String(Array.isArray(rawMt) ? (rawMt[0] || '') : (rawMt || '')).toLowerCase();
          const primary = (mt === 'movies' || mt === 'video') ? 'watch'
            : (mt === 'audio' || mt === 'etree') ? 'audio'
            : mt === 'image' ? 'image'
            : mt === 'software' ? 'software'
            : mt === 'texts' ? 'book'
            : 'item';
          return legacyRedirectResponse(`${url.origin}/${primary}/${encodeURIComponent(idLike)}${qs}`, 301);
        }
      }
    } catch { /* fall through to search */ }
  }
  const words = (cand.slug || cand.id || '').replace(/[-_]+/g, ' ').trim();
  if (!words) return null;
  return legacyRedirectResponse(`${url.origin}/search?q=${encodeURIComponent(words)}`, 302);
}
