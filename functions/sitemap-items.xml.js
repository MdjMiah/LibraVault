/**
 * Cloudflare Pages Function — dynamic item sitemap (/sitemap-items.xml)
 *
 * File-based routing: functions/sitemap-items.xml.js serves exactly
 * /sitemap-items.xml (more specific than the [[path]] catch-all, which
 * keeps handling canonical redirects + bot SEO previews untouched).
 * Referenced as the second Sitemap line in web-app/robots.txt; the
 * static web-app/sitemap.xml (hub/static pages) is unchanged.
 *
 * Lists curated/popular item pages so search engines can discover deep
 * catalogue URLs: top-downloaded Project Gutenberg books, LibriVox
 * audiobooks and public-domain feature films from archive.org
 * advancedsearch, mapped to each item's canonical LibraVault route
 * (texts → /book/, audio → /audio/, movies → /watch/) on the canonical
 * host https://ebookmela.co.in — the same mapping the [[path]]
 * canonical redirect enforces, so no sitemap URL ever 301s.
 *
 * Adult-tagged items are excluded with the same subject/title clause
 * the web app's adult filter uses. Responses are edge-cached for 6h;
 * if archive.org is unreachable the function still returns a valid
 * XML sitemap with a small verified fallback list (never a 500, never
 * a dead end for crawlers).
 *
 * SAFE MODE (functions/_safeMode.js switch): every query additionally
 * requires a Creative Commons / public-domain licenseurl — so
 * unlicensed feature films (and any other unlicensed item) drop out —
 * returned docs are re-checked client-side, and the offline fallback
 * shrinks to hub pages only (no item URL is ever listed unverified).
 * Full Mode lists exactly what it listed before.
 */
import { SAFE_LICENSE_CLAUSE, isLicensedLicense, isServerSafeModeOn } from './_safeMode.js';

const SITE = 'https://ebookmela.co.in';
const ROWS_PER_TYPE = 200; // 3 types → up to 600 item URLs

const ADULT_TERMS = [
  'porn', 'pornography', 'pornographic', 'erotica', 'erotic',
  'hentai', 'xxx', 'nudity', 'nude', 'adult', 'explicit',
  'fetish', 'bdsm', 'playboy', 'penthouse'
];
const ADULT_CLAUSE =
  `NOT (subject:(${ADULT_TERMS.join(' OR ')}) OR title:(${ADULT_TERMS.join(' OR ')}))`;

// Curated collections keep the "popular" list clean — a raw
// mediatype:texts downloads sort is topped by junk uploads.
const BASE_QUERIES = [
  { route: 'book', q: `mediatype:texts AND collection:gutenberg AND ${ADULT_CLAUSE}` },
  { route: 'audio', q: `mediatype:audio AND collection:librivoxaudio AND ${ADULT_CLAUSE}` },
  { route: 'watch', q: `mediatype:movies AND collection:feature_films AND ${ADULT_CLAUSE}` }
];

/** Item queries for the current mode (exported for tests). */
export function buildSitemapQueries(safeMode = false) {
  if (!safeMode) return BASE_QUERIES;
  return BASE_QUERIES.map(({ route, q }) => ({ route, q: `${q} AND ${SAFE_LICENSE_CLAUSE}` }));
}

// Verified-live fallback (checked against archive.org metadata/search
// 2026-12-19) + hub pages, used only when every fetch fails or
// returns nothing usable.
const FALLBACK = [
  ['books', ''], ['audio', ''], ['video', ''],
  ['book', 'amusementsinmath16713gut'],
  ['book', 'alicesadventures19002gut'],
  ['audio', 'alice_in_wonderland_librivox'],
  ['audio', 'pride_and_prejudice_librivox'],
  ['audio', 'dracula_librivox'],
  ['audio', 'moby_dick_librivox'],
  ['watch', 'charlie_chaplin_film_fest'],
  ['watch', 'HisNewJobCharlesChaplin-1915']
];

const IDENTIFIER_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

function escXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function searchUrl(q) {
  const params = new URLSearchParams();
  params.set('q', q);
  params.append('fl[]', 'identifier');
  params.append('fl[]', 'licenseurl');
  params.append('sort[]', 'downloads desc');
  params.set('rows', String(ROWS_PER_TYPE));
  params.set('page', '1');
  params.set('output', 'json');
  return `https://archive.org/advancedsearch.php?${params.toString()}`;
}

async function fetchIdentifiers(query, fetchImpl, safeMode = false) {
  const res = await fetchImpl(searchUrl(query.q), {
    headers: { accept: 'application/json' },
    // Edge-cache the archive.org response itself for 6h.
    cf: { cacheTtl: 21600, cacheEverything: true }
  });
  if (!res || !res.ok) throw new Error(`advancedsearch ${res ? res.status : 'no response'}`);
  const json = await res.json();
  const docs = json?.response?.docs;
  if (!Array.isArray(docs)) throw new Error('advancedsearch: no docs');
  return docs
    // Defence in depth (mirrors archiveApi.searchArchive): in Safe
    // Mode re-check each doc's licenseurl so a Solr wildcard quirk
    // can never list an unlicensed item.
    .filter((d) => !safeMode || isLicensedLicense(d))
    .map((d) => String(d?.identifier || '').trim())
    .filter((id) => IDENTIFIER_RE.test(id))
    .map((id) => [query.route, id]);
}

/** Build the sitemap XML. fetchImpl is injectable for node tests. */
export async function buildSitemapXml(fetchImpl = fetch, { safeMode = false } = {}) {
  const settled = await Promise.allSettled(
    buildSitemapQueries(safeMode).map((q) => fetchIdentifiers(q, fetchImpl, safeMode)));
  const seen = new Set();
  const entries = [];
  for (const result of settled) {
    if (result.status !== 'fulfilled') continue;
    for (const [route, id] of result.value) {
      const loc = `${SITE}/${route}/${encodeURIComponent(id)}`;
      if (seen.has(loc)) continue;
      seen.add(loc);
      entries.push(loc);
    }
  }
  const isFallback = entries.length === 0;
  if (isFallback) {
    // Safe Mode fallback: hub pages only — never list an item URL
    // whose license could not be verified just now.
    const fallback = safeMode ? FALLBACK.filter(([, id]) => !id) : FALLBACK;
    for (const [route, id] of fallback) {
      entries.push(id ? `${SITE}/${route}/${encodeURIComponent(id)}` : `${SITE}/${route}`);
    }
  }
  const today = new Date().toISOString().slice(0, 10);
  const urls = entries.map((loc) =>
    `  <url><loc>${escXml(loc)}</loc><lastmod>${today}</lastmod>` +
    `<changefreq>weekly</changefreq><priority>0.7</priority></url>`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    `${urls.join('\n')}\n</urlset>\n`;
  return { xml, count: entries.length, isFallback, safeMode };
}

export async function onRequest(context) {
  const method = context.request.method || 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    return new Response('Method Not Allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
  }
  const safeMode = await isServerSafeModeOn({ env: context.env });
  const { xml, isFallback } = await buildSitemapXml(fetch, { safeMode });
  return new Response(method === 'HEAD' ? null : xml, {
    headers: {
      'content-type': 'application/xml; charset=UTF-8',
      // Fallback answers cache briefly so recovery is picked up fast.
      // Safe Mode answers also cache briefly: the cache key is the URL,
      // so a mode flip must not keep serving the other mode's list.
      'cache-control': (isFallback || safeMode)
        ? 'public, max-age=300, s-maxage=300'
        : 'public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400'
    }
  });
}
