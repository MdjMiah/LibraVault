/**
 * Cloudflare Pages Function — sitemap index (/sitemap-index.xml)
 *
 * File-based routing: functions/sitemap-index.xml.js serves exactly
 * /sitemap-index.xml (more specific than the [[path]] catch-all).
 *
 * Lists, in order:
 *   1. the static hub/static-pages sitemap
 *      https://ebookmela.co.in/sitemap.xml
 *   2. every partition sitemap from the shared config
 *      (functions/_sitemapConfig.js — single source of truth):
 *      https://ebookmela.co.in/sitemap-items.xml?type=<key>&part=<n>
 *      for each media type and each of its downloads-range
 *      partitions (one file per partition, ≤ ~9,500 URLs each —
 *      partitions replaced paging because archive.org sorted paging
 *      caps at 10,000 results; see _sitemapConfig.js).
 *
 * The index is pure config — it never calls archive.org, so it can
 * never fail or return a dead end for crawlers. The optional admin
 * override (functions/_sitemapSettings.js, Firestore
 * settings/site.sitemap) can disable a type or cap its partition
 * count; Firebase unconfigured/unreachable ⇒ built-in defaults.
 *
 * SAFE MODE: the index itself does NOT change with Safe Mode — it
 * always lists the same partition sitemaps. The item sitemap applies
 * the licensed-only filter inside each partition when Safe Mode is
 * on (functions/_safeMode.js), so Safe Mode partitions return fewer,
 * licensed-only URLs while the index stays stable for crawlers.
 * (Images partitions hub-fallback in Safe Mode: Met items carry ~no
 * CC/public-domain licenseurl — known, accepted limitation.)
 */
import { STATIC_SITEMAP_URL, SITEMAP_TYPES, pagedSitemapUrl } from './_sitemapConfig.js';
import { resolveSitemapConfig } from './_sitemapSettings.js';

function escXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function partitionCount(type) {
  if (Array.isArray(type?.partitions)) return type.partitions.length;
  const n = Math.floor(Number(type?.files ?? type?.pages));
  return Number.isFinite(n) && n >= 1 ? n : 0;
}

/**
 * Ordered list of sitemap URLs in the index: static first, then each
 * type's partitions in config order. `types` defaults to the
 * built-in config; onRequest passes the settings-merged config.
 * Exported for tests.
 */
export function sitemapIndexUrls(types = SITEMAP_TYPES) {
  const urls = [STATIC_SITEMAP_URL];
  for (const type of Array.isArray(types) ? types : []) {
    const count = partitionCount(type);
    for (let part = 1; part <= count; part += 1) {
      urls.push(pagedSitemapUrl(type, part));
    }
  }
  return urls;
}

/**
 * Build the sitemapindex XML. `today` (YYYY-MM-DD) and `types` are
 * injectable for tests; defaults are the current UTC date and the
 * built-in config.
 */
export function buildSitemapIndexXml({
  today = new Date().toISOString().slice(0, 10),
  types = SITEMAP_TYPES
} = {}) {
  const urls = sitemapIndexUrls(types);
  const entries = urls.map((loc) =>
    `  <sitemap><loc>${escXml(loc)}</loc><lastmod>${today}</lastmod></sitemap>`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    `${entries.join('\n')}\n</sitemapindex>\n`;
  return { xml, count: urls.length };
}

export async function onRequest(context) {
  const method = context.request.method || 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    return new Response('Method Not Allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
  }
  let types = SITEMAP_TYPES;
  try {
    types = await resolveSitemapConfig(SITEMAP_TYPES, { env: context.env });
  } catch {
    types = SITEMAP_TYPES; // never a dead end: defaults always serve
  }
  const { xml } = buildSitemapIndexXml({ types });
  return new Response(method === 'HEAD' ? null : xml, {
    headers: {
      'content-type': 'application/xml; charset=UTF-8',
      // s-maxage 1800: an admin override / config deploy is picked
      // up within 30 minutes.
      'cache-control': 'public, max-age=1800, s-maxage=1800'
    }
  });
}
