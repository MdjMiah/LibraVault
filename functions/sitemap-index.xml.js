/**
 * Cloudflare Pages Function — sitemap index (/sitemap-index.xml)
 *
 * File-based routing: functions/sitemap-index.xml.js serves exactly
 * /sitemap-index.xml (more specific than the [[path]] catch-all).
 *
 * DISJOINT SCHEME (2026-12-20): every filter/type in the shared
 * config (functions/_sitemapConfig.js — single source of truth)
 * gets its OWN separate sitemap file(s):
 *   https://ebookmela.co.in/sitemap-items.xml?type=<key>&part=<n>
 * one file per downloads-range partition of that filter, and the
 * filters' queries are mutually exclusive (NOT-clauses in the
 * config), so no item link appears in more than one sitemap file.
 * This index is the registry of that scheme — it lists, in order:
 *   1. the static hub/static-pages sitemap
 *      https://ebookmela.co.in/sitemap.xml
 *   2. each filter's partition files, in config order, each filter
 *      exactly once (duplicate type keys / duplicate file URLs in a
 *      merged config are dropped, first occurrence wins, so the
 *      index itself can never point crawlers at the same file —
 *      and therefore the same item links — twice).
 *
 * Counts are DERIVED, never hard-coded here: entry count, per-filter
 * file counts and the estimated total URL count all come from the
 * config's partition lists, so when a filter's disjoint partitions
 * change in _sitemapConfig.js this index follows automatically.
 * (Partitions replaced paging because archive.org sorted paging caps
 * at 10,000 results; see _sitemapConfig.js. Each partition file
 * holds ≤ ~9,500 URLs.)
 *
 * The index is pure config — it never calls archive.org, so it can
 * never fail or return a dead end for crawlers. The optional admin
 * override (functions/_sitemapSettings.js, Firestore
 * settings/site.sitemap) can disable a type or cap its partition
 * count; Firebase unconfigured/unreachable ⇒ built-in defaults.
 * A cap (files/pages smaller than the partition list) is honoured
 * here too, so the index never lists partitions beyond the cap.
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

/**
 * How many partition files one filter contributes to the index.
 * The partition list is authoritative; an explicit files/pages cap
 * smaller than the list (admin override shape) narrows it, a larger
 * one never invents partitions that do not exist.
 */
function partitionCount(type) {
  const cap = Math.floor(Number(type?.files ?? type?.pages));
  const hasCap = Number.isFinite(cap);
  if (Array.isArray(type?.partitions)) {
    return hasCap
      ? Math.max(0, Math.min(type.partitions.length, cap))
      : type.partitions.length;
  }
  return hasCap && cap >= 1 ? cap : 0;
}

/**
 * Estimated URLs in the partitions actually listed for one filter.
 * Static taxonomy types (creators/tags/collections/languages/years/
 * publishers) carry clean slug paths already deduped after slugify
 * in _sitemapConfig.js, and their partition counts are derived from
 * that deduped length; the min() below keeps the reported total
 * honest even if a merged config's partition estimates still
 * describe the pre-dedupe raw list. Item partition estimates are
 * untouched — item URLs keep original archive.org identifiers.
 */
function listedEstimatedUrls(type, count) {
  if (Array.isArray(type?.partitions)) {
    const listed = type.partitions.slice(0, count).reduce(
      (sum, p) => sum + (Math.max(0, Number(p?.estimatedCount)) || 0), 0);
    return Array.isArray(type.staticPaths)
      ? Math.min(listed, new Set(type.staticPaths).size)
      : listed;
  }
  const n = Number(type?.estimatedCount);
  return count > 0 && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/**
 * Per-filter breakdown of the disjoint scheme as listed in the
 * index: [{ key, files, estimatedUrls }] in config order, one row
 * per filter (duplicate keys dropped, disabled/empty filters
 * omitted). Exported for tests / publish reports.
 */
export function sitemapIndexBreakdown(types = SITEMAP_TYPES) {
  const rows = [];
  const seenKeys = new Set();
  for (const type of Array.isArray(types) ? types : []) {
    const key = String(type?.key || '').trim().toLowerCase();
    if (!key || seenKeys.has(key) || type?.enabled === false) continue;
    seenKeys.add(key);
    const files = partitionCount(type);
    if (files < 1) continue;
    rows.push({ key, files, estimatedUrls: listedEstimatedUrls(type, files) });
  }
  return rows;
}

/**
 * Ordered list of sitemap URLs in the index: static first, then each
 * filter's own partition files in config order. No URL is ever
 * listed twice. `types` defaults to the built-in config; onRequest
 * passes the settings-merged config. Exported for tests.
 */
export function sitemapIndexUrls(types = SITEMAP_TYPES) {
  const urls = [];
  const seen = new Set();
  const push = (url) => {
    if (url && !seen.has(url)) { seen.add(url); urls.push(url); }
  };
  push(STATIC_SITEMAP_URL);
  const byKey = new Map();
  for (const type of Array.isArray(types) ? types : []) {
    const key = String(type?.key || '').trim().toLowerCase();
    if (key && !byKey.has(key)) byKey.set(key, type);
  }
  for (const row of sitemapIndexBreakdown(types)) {
    const type = byKey.get(row.key);
    for (let part = 1; part <= row.files; part += 1) {
      push(pagedSitemapUrl(type, part));
    }
  }
  return urls;
}

/**
 * Build the sitemapindex XML. `today` (YYYY-MM-DD) and `types` are
 * injectable for tests; defaults are the current UTC date and the
 * built-in config. Returns the XML plus derived totals:
 * count (index entries incl. static), partitionFiles (filter files
 * only), estimatedUrls (sum over listed partitions; excludes the
 * static hub sitemap) and the per-filter breakdown.
 */
export function buildSitemapIndexXml({
  today = new Date().toISOString().slice(0, 10),
  types = SITEMAP_TYPES
} = {}) {
  const lastmod = /^\d{4}-\d{2}-\d{2}$/.test(String(today))
    ? String(today)
    : new Date().toISOString().slice(0, 10);
  const urls = sitemapIndexUrls(types);
  const perType = sitemapIndexBreakdown(types);
  const entries = urls.map((loc) =>
    `  <sitemap><loc>${escXml(loc)}</loc><lastmod>${lastmod}</lastmod></sitemap>`);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    `${entries.join('\n')}\n</sitemapindex>\n`;
  return {
    xml,
    count: urls.length,
    partitionFiles: perType.reduce((sum, row) => sum + row.files, 0),
    estimatedUrls: perType.reduce((sum, row) => sum + row.estimatedUrls, 0),
    perType
  };
}

export async function onRequest(context) {
  const method = context.request.method || 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    return new Response('Method Not Allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
  }
  if (method === 'HEAD') {
    // Headers only — skip the Firestore settings read (quota).
    return new Response(null, {
      headers: {
        'content-type': 'application/xml; charset=UTF-8',
        'cache-control': 'public, max-age=300, s-maxage=300'
      }
    });
  }
  let types = SITEMAP_TYPES;
  try {
    types = await resolveSitemapConfig(SITEMAP_TYPES, { env: context.env });
  } catch {
    types = SITEMAP_TYPES; // never a dead end: defaults always serve
  }
  const { xml } = buildSitemapIndexXml({ types });
  return new Response(xml, {
    headers: {
      'content-type': 'application/xml; charset=UTF-8',
      // s-maxage 1800: an admin override / config deploy is picked
      // up within 30 minutes.
      // Index content is Safe-Mode-invariant, so long SWR is safe:
      // the edge serves stale while revalidating instead of
      // stampeding the Function every 30 minutes.
      'cache-control': 'public, max-age=1800, s-maxage=1800, ' +
        'stale-while-revalidate=86400, stale-if-error=86400'
    }
  });
}
