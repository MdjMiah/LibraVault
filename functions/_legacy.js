/**
 * Legacy indexed-URL rescue (2026-12-19).
 * Old ebookmela.co.in had ~2 lakh indexed archive-item pages; the site was
 * off ~6 months and those URLs now dead-end. This maps legacy shapes to the
 * current app and NEVER returns a dead 404 for a page-like path:
 *   identifier found + verified on archive.org -> 301 /item/<id> (query kept)
 *   otherwise -> 302 /search?q=<slug words> so the visitor still lands useful.
 * Legacy topic pages (2026-12-20, ~159K in Search Console "Blocked 4xx"):
 *   /topic/<slug> (and /topics/) -> 301 /tag/<slug words>, the current
 *   subject page; a slug that cannot be a tag -> 302 /search?q=<words>;
 *   bare /topic -> 301 /search. Purely syntactic — NO archive.org fetch,
 *   so a crawl of 159K topic URLs costs one cheap redirect each and can
 *   never 4xx/dead-end (an empty tag page still offers search + hubs).
 * Legacy author pages (2026-12-20): /author/<name> (and /authors/)
 *   -> 301 /creator/<name>, same syntactic rules; junk/placeholder/
 *   numeric names -> 302 /search, bare /author -> 301 /search.
 * Current routes and static assets pass through untouched (return null).
 */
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
// Legacy collection pages: /collections/<slug> -> /archive-collection/<slug>
// (slug is archive collection id, keep as-is lowercase, no spaces).
const COLLECTION_PREFIX = /^\/collections?(?:\/+([^/?#]+))?(?:\/.*)?$/i;
// Routing junk + creator placeholders (mirrors [[path]].js
// CREATOR_PLACEHOLDERS) — never mint an empty /creator/unknown page.
const AUTHOR_JUNK = new Set(['index', 'page', 'feed', 'rss', 'amp', 'author',
  'authors', 'creator', 'creators', 'search', 'home', 'all', 'unknown',
  'unknown author', 'internet archive', 'anonymous', 'various',
  'various authors', 'n a', 'na', 'none']);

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
  if (ASSET.test(path) && !/\.(html?|php)$/i.test(path)) return null;
  const qid = url.searchParams.get('id') || url.searchParams.get('identifier') || url.searchParams.get('item');
  if (qid && !KNOWN.has(first)) return { id: qid };
  if (KNOWN.has(first) && !ID_PREFIX.test(path)) return null;
  const m = ID_PREFIX.exec(path);
  if (m) return { id: decodeURIComponent(m[1]).replace(/\.(html?|php)$/i, '') };
  if (KNOWN.has(first)) return null;
  // Bare slug: /some-book-title, /some_book.html, /2023/05/some-title
  const slug = path.split('/').filter(Boolean).pop() || '';
  return { slug: decodeURIComponent(slug).replace(/\.(html?|php)$/i, '') };
}

export async function legacyRedirect(url, fetchFn = fetch) {
  const cand = legacyCandidate(url);
  if (!cand) return null;
  if (cand.dl) return Response.redirect(`${url.origin}${cand.dl}${url.search}`, 301);
  const keep = new URLSearchParams(url.search);
  ['id', 'identifier', 'item'].forEach((k) => keep.delete(k));
  const qs = keep.toString() ? `?${keep}` : '';
  if (cand.collection !== undefined) {
    let slug = '';
    try { slug = decodeURIComponent(cand.collection); } catch { slug = cand.collection; }
    slug = slug.replace(/\.(html?|php|json|xml)$/i, '').trim();
    if (/^[A-Za-z0-9][A-Za-z0-9._-]{1,120}$/.test(slug)) {
      return Response.redirect(`${url.origin}/archive-collection/${encodeURIComponent(slug)}${qs}`, 301);
    }
    keep.set('q', slug.replace(/[-_]+/g, ' ').slice(0, 120));
    return Response.redirect(`${url.origin}/search?${keep}`, 302);
  }
  if (cand.topic !== undefined || cand.author !== undefined) {
    const rawSlug = cand.topic !== undefined ? cand.topic : cand.author;
    const value = cand.topic !== undefined ? topicTag(rawSlug) : authorName(rawSlug);
    const target = value
      && `/${cand.topic !== undefined ? 'tag' : 'creator'}/${encodeURIComponent(value)}`;
    if (target) {
      // Filter params (?type=&lang=&sort=…) carry over — /tag/:name
      // honours the same spellings; unknown params are ignored there.
      return Response.redirect(`${url.origin}${target}${qs}`, 301);
    }
    if (!rawSlug) return Response.redirect(`${url.origin}/search${qs}`, 301);
    // Invalid/junk slug: useful search landing, 302 (not a permanent
    // claim that this junk URL *is* that search).
    let words = '';
    try { words = decodeURIComponent(rawSlug); } catch { words = rawSlug; }
    words = words.replace(/\.(html?|php|json|xml|rss|amp)$/i, '')
      .replace(/%[0-9A-Fa-f]{0,2}/g, ' ')
      .replace(/[-_+/\\]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
    if (!words) return Response.redirect(`${url.origin}/search${qs}`, 301);
    keep.set('q', words);
    return Response.redirect(`${url.origin}/search?${keep}`, 302);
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
          return Response.redirect(`${url.origin}/${primary}/${encodeURIComponent(idLike)}${qs}`, 301);
        }
      }
    } catch { /* fall through to search */ }
  }
  const words = (cand.slug || cand.id || '').replace(/[-_]+/g, ' ').trim();
  if (!words) return null;
  return Response.redirect(`${url.origin}/search?q=${encodeURIComponent(words)}`, 302);
}
