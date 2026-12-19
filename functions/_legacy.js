/**
 * Legacy indexed-URL rescue (2026-12-19).
 * Old ebookmela.co.in had ~2 lakh indexed archive-item pages; the site was
 * off ~6 months and those URLs now dead-end. This maps legacy shapes to the
 * current app and NEVER returns a dead 404 for a page-like path:
 *   identifier found + verified on archive.org -> 301 /item/<id> (query kept)
 *   otherwise -> 302 /search?q=<slug words> so the visitor still lands useful.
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

export function legacyCandidate(url) {
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const first = (path.split('/')[1] || '').toLowerCase();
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
