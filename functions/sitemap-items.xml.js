/**
 * Cloudflare Pages Function — dynamic item sitemap (/sitemap-items.xml)
 *
 * File-based routing: functions/sitemap-items.xml.js serves exactly
 * /sitemap-items.xml (more specific than the [[path]] catch-all, which
 * keeps handling canonical redirects + bot SEO previews untouched).
 *
 * TWO MODES, one route:
 *
 *  1. Partitioned catalogue sitemap (the scale-out path):
 *       /sitemap-items.xml?type=<key>&part=<n>
 *     `type` selects an entry from SITEMAP_TYPES in
 *     functions/_sitemapConfig.js; `part` selects one of its
 *     downloads-range partitions (each ≤9,500 items — hard cap,
 *     fetched in a single rows=9500&page=1 advancedsearch request — sorted
 *     paging past 10,000 results is a DEEP_PAGING error on
 *     archive.org, which is why partitions replaced pages).
 *     Identifiers map to the typed canonical URL
 *     https://ebookmela.co.in/<route>/<identifier> — the same mapping
 *     the [[path]] canonical redirect enforces, so no sitemap URL
 *     ever 301s. `page=<n>` is accepted as a backward-compatible
 *     alias for `part=<n>` (old index links keep serving a real
 *     sitemap file, never a dead end).
 *
 *  2. Bare /sitemap-items.xml (no `type` param): a sitemap INDEX of
 *     the per-filter partition files (same content as
 *     /sitemap-index.xml). The legacy curated top-600 list was
 *     retired 2026-12-20: its items also live in their filter
 *     files, which broke the no-duplicate-item-link rule, and it
 *     cost 3 archive.org fetches per crawl. buildSitemapXml()
 *     remains exported for tests only — do not re-wire it here.
 *     robots.txt no longer points crawlers at the bare URL.
 *
 * Filters (functions/_itemFilters.js): admin blocklist / featured
 * allowlist / minDownloads from Firestore settings/site.filters are
 * applied to every query and doc list; the zero-file guard
 * (item_size floor for movies/audio) excludes empty stub items.
 * Firebase unconfigured/unreachable ⇒ empty filters, pre-filter
 * behaviour. The sitemap settings override
 * (functions/_sitemapSettings.js) can disable a type or cap its
 * partition count; same honest-default contract.
 *
 * Adult-tagged items are excluded by the clause inside each query
 * (ADULT_CLAUSE from _sitemapConfig.js, incl. title-only sex/nudist).
 *
 * DISJOINT FILTERS (user rule 2026-12-20): each filter/type owns its
 * OWN sitemap file(s) (?type=<key>&part=<n>, never merged) and no
 * item link may appear in two sitemaps. Types are priority-ordered
 * in _sitemapConfig.js; lower-priority queries carry NOT clauses
 * excluding every higher-priority same-mediatype set (bengali NOT
 * gutenberg; popular NOT gutenberg AND NOT language:ben;
 * audiobooks NOT librivoxaudio). This file enforces it twice more:
 * buildPartitionQuery() re-adds any NOT clause a settings-merged
 * config might have stripped, and docsToEntries() drops returned
 * docs that belong to a higher-priority filter, carry a different
 * mediatype, or fall outside the partition's downloads range.
 * The bare URL (mode 2) serves only the index of filter files, so
 * there is no cross-file item overlap anywhere.
 *
 * CLEAN TAXONOMY SLUGS: static facet files (creators/tags/
 * collections/languages/years/publishers, and uploaders if a list
 * ever exists) emit ONLY clean slug URLs
 * /<route>/<taxonomySlug(kind, value)> — config staticPaths are
 * already slugified + deduped in functions/_sitemapConfig.js, and
 * this handler re-normalises them on the way out (decode segment →
 * taxonomySlug → dedupe, drop empty/dirty) so even a stale or
 * settings-merged config can never make the sitemap emit a %2C/%20
 * taxonomy URL or a post-slugify duplicate; partition chunk counts
 * are re-derived from the deduped length. Approved exception
 * (2026-12-22): non-Latin-only creator/publisher names list under
 * taxonomySlug's percent-encoded native-script hyphen slug,
 * inserted into <loc> exactly as returned (buildXml XML-escapes
 * the loc; the slug itself is never re-encoded, so no %2520
 * double-encoding and no raw native bytes). Item URLs are the
 * opposite: the segment stays the ORIGINAL archive.org identifier,
 * canonical and never slugified.
 *
 * SAFE MODE (functions/_safeMode.js switch): every query additionally
 * requires a Creative Commons / public-domain licenseurl, returned
 * docs are re-checked with isLicensedLicense(), and any fallback
 * shrinks to hub pages only. Known limitation: Met images have ~no
 * licensed items, so images partitions hub-fallback in Safe Mode.
 *
 * Never a dead end: invalid type, out-of-range part, or an
 * archive.org failure (HTTP error, json.error, timeout) all return
 * HTTP 200 with a valid XML sitemap (hub-page fallback), never a
 * 500. Cache: s-maxage 1800 (30m) so a Safe Mode flip is picked up
 * within half an hour; fallback/Safe answers cache 5m.
 */
import { SAFE_LICENSE_CLAUSE, isLicensedLicense, isServerSafeModeOn } from './_safeMode.js';
import {
  SITEMAP_TYPES, ROWS_PER_PARTITION, MAX_PARTITION_COUNT,
  ADULT_CLAUSE, partitionClause, isSitemapTaxonomySlug,
  getSitemapType, disjointClauses, belongsToHigherPriorityType
} from './_sitemapConfig.js';
import { taxonomySlug } from './_slug.js';
import { resolveSitemapConfig } from './_sitemapSettings.js';
import { buildSitemapIndexXml } from './sitemap-index.xml.js';
import {
  fetchItemFilters, filterBlockedDocs, downloadsClause, itemSizeClause
} from './_itemFilters.js';

const SITE = 'https://ebookmela.co.in';
const ROWS_PER_TYPE = 200; // curated default: 3 types → up to 600 item URLs
const MAX_PARTS = 1000; // absolute safety cap, whatever the config says
const CACHE_TTL = 1800; // 30m edge cache (response s-maxage + archive.org cf)
export const ARCHIVE_FETCH_TIMEOUT_MS = 10_000;

// Curated collections keep the bare-URL "popular" list clean — a raw
// mediatype:texts downloads sort is topped by junk uploads.
const BASE_QUERIES = [
  { route: 'book', mediatype: 'texts', q: `mediatype:texts AND collection:gutenberg AND ${ADULT_CLAUSE}` },
  { route: 'audio', mediatype: 'audio', q: `mediatype:audio AND collection:librivoxaudio AND ${ADULT_CLAUSE}` },
  { route: 'watch', mediatype: 'movies', q: `mediatype:movies AND collection:feature_films AND ${ADULT_CLAUSE}` }
];

/** Curated-default queries for the current mode (exported for tests). */
export function buildSitemapQueries(safeMode = false, filters = null) {
  return BASE_QUERIES.map(({ route, mediatype, q }) => {
    const extra = [
      downloadsClause(filters), itemSizeClause(mediatype),
      safeMode ? SAFE_LICENSE_CLAUSE : ''
    ].filter(Boolean).join(' AND ');
    return { route, mediatype, q: extra ? `${q} AND ${extra}` : q };
  });
}

// Hub pages — the universal fallback (also the Safe Mode fallback:
// never list an item URL whose license could not be verified).
const HUB_PATHS = ['', 'books', 'audio', 'video', 'images', 'software'];

// Verified-live curated fallback (checked against archive.org
// metadata/search 2026-12-19), used only when the curated default's
// fetches all fail or return nothing usable. Full Mode only, and
// still run through the admin blocklist before serving.
// (HisNewJobCharlesChaplin-1915 removed: zero-file stub, 20 KB.)
const FALLBACK = [
  ['books', ''], ['audio', ''], ['video', ''],
  ['book', 'amusementsinmath16713gut'],
  ['book', 'alicesadventures19002gut'],
  ['audio', 'alice_in_wonderland_librivox'],
  ['audio', 'pride_and_prejudice_librivox'],
  ['audio', 'dracula_librivox'],
  ['audio', 'moby_dick_librivox'],
  ['watch', 'charlie_chaplin_film_fest']
];

const IDENTIFIER_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const ROUTE_RE = /^[A-Za-z0-9][A-Za-z0-9/_-]*$/;

/* ── clean taxonomy slugs (static facet files) ────────────────────── */

// Sitemap type key → taxonomy kind for taxonomySlug(kind, value).
// `collections` is the archive-collection facet; `uploaders` has no
// static list today but is mapped so a future list is slug-clean
// (and Safe-Mode hub-fallback) from day one.
const TAXONOMY_KIND_BY_TYPE = {
  creators: 'creator',
  tags: 'tag',
  collections: 'collection',
  languages: 'language',
  years: 'year',
  publishers: 'publisher',
  uploaders: 'uploader'
};
/**
 * Normalise one static facet type's paths to clean, deduped slug
 * paths (exported for tests). Config paths are already slugs, and
 * taxonomySlug is idempotent on its own output (the percent-
 * encoded native hyphen slug decodes to the hyphen form and
 * re-slugifies to itself), so for the built-in config this is a
 * no-op; its job is to guarantee the emitted sitemap stays clean
 * even if a settings-merged/stale config hands us raw percent-
 * encoded values (/creator/Dickens%2C%20Charles →
 * /creator/charles-dickens; a stale %20-encoded Bengali creator →
 * the hyphen native slug, still no %20 emitted) or raw native
 * text (→ percent-encoded slug, never raw bytes in <loc>). The
 * cleanliness bar is isSitemapTaxonomySlug() from
 * _sitemapConfig.js — identical to the config's own, including
 * the creator/publisher native-script exception. Collisions
 * after slugify keep the first path; empty/dirty slugs are
 * dropped, as are double-encoded segments (%25…: decoding once
 * would slugify the percent triplets into a garbage URL).
 * Unknown (non-taxonomy) static types keep their paths, deduped,
 * minus any %2C/%20, raw-native, or double-encoded path.
 */
export function normalizeStaticTaxonomyPaths(typeKey, route, staticPaths) {
  if (!Array.isArray(staticPaths)) return null;
  const kind = TAXONOMY_KIND_BY_TYPE[String(typeKey || '').toLowerCase()];
  const cleanRoute = String(route || '').trim().replace(/^\/+|\/+$/g, '');
  const seen = new Set();
  const out = [];
  for (const rawPath of staticPaths) {
    const path = String(rawPath || '');
    let cleanPath = null;
    if (kind && cleanRoute && path.startsWith(`/${cleanRoute}/`)) {
      const segment = path.slice(cleanRoute.length + 2).replace(/\/+$/, '');
      // Double-encoded segment (%2520…): never decode-and-slugify
      // it into a garbage slug, and never emit it as-is.
      if (!/%25/i.test(segment)) {
        let value = segment;
        try { value = decodeURIComponent(segment); } catch { /* keep raw */ }
        const slug = taxonomySlug(kind, value);
        if (isSitemapTaxonomySlug(kind, slug)) {
          // Slug inserted as-is: the native-script form is already
          // percent-encoded; re-encoding would double-encode it.
          cleanPath = `/${cleanRoute}/${slug}`;
        }
      }
    } else if (path && !/%2c|%20|%25|[\s,]|[^\x00-\x7F]/i.test(path)) {
      cleanPath = path;
    }
    if (!cleanPath || seen.has(cleanPath)) continue;
    seen.add(cleanPath);
    out.push(cleanPath);
  }
  return out;
}

/**
 * Chunk partitions for a deduped static path list (≤9,500/file),
 * capped at `maxChunks` so an admin partitions cap already applied
 * to the config is never undone — counts only ever shrink with
 * dedupe, they never grow past the cap.
 */
function staticChunkPartitions(pathCount, maxChunks) {
  const needed = Math.max(1, Math.ceil(pathCount / MAX_PARTITION_COUNT));
  const chunks = Math.max(1, Math.min(needed, maxChunks || needed));
  return Array.from({ length: chunks }, (_, i) => ({
    minDownloads: 0,
    maxDownloads: null,
    estimatedCount: Math.max(0, Math.min(
      MAX_PARTITION_COUNT, pathCount - i * MAX_PARTITION_COUNT))
  }));
}

/* ── config normalisation ─────────────────────────────────────────── */

/**
 * Rows per partition sitemap: config value, hard-clamped to
 * MAX_PARTITION_COUNT (9,500) so no file can ever exceed the cap
 * or approach archive.org's 10,000 deep-paging ceiling.
 */
export function rowsPerPage() {
  const n = Math.floor(Number(ROWS_PER_PARTITION));
  if (!Number.isFinite(n) || n < 1) return MAX_PARTITION_COUNT;
  return Math.min(n, MAX_PARTITION_COUNT);
}

function normalisePartitions(entry, isStatic = false) {
  if (!Array.isArray(entry.partitions)) return [];
  const out = [];
  for (const p of entry.partitions.slice(0, MAX_PARTS)) {
    const min = Math.floor(Number(p?.minDownloads));
    const maxRaw = p?.maxDownloads;
    const max = maxRaw == null ? null : Math.floor(Number(maxRaw));
    if (!Number.isFinite(min) || min < 0) continue;
    if (max !== null && (!Number.isFinite(max) || max < min)) continue;
    // Disjointness guard: drop any range overlapping an earlier
    // kept partition, so a corrupt/settings-merged config can
    // never list the same item in two part files of one filter.
    const overlaps = !isStatic && out.some((kept) =>
      min <= (kept.maxDownloads ?? Infinity)
      && kept.minDownloads <= (max ?? Infinity));
    if (overlaps) continue;
    out.push({
      minDownloads: min,
      maxDownloads: max,
      estimatedCount: Math.max(0, Math.floor(Number(p?.estimatedCount)) || 0)
    });
  }
  return out;
}

/**
 * Normalised config types:
 * [{ key, label, route, mediatype, query, partitions, files, pages }].
 * `source` defaults to the built-in config; onRequest passes the
 * settings-merged config. Entries missing a usable
 * key/route/query/partitions are dropped (they can never produce a
 * valid typed URL).
 */
export function sitemapTypes(source = SITEMAP_TYPES) {
  if (!Array.isArray(source)) return [];
  const out = [];
  for (const entry of source) {
    if (!entry || typeof entry !== 'object') continue;
    const key = String(entry.key || '').trim().toLowerCase();
    const route = String(entry.route || '').trim().replace(/^\/+|\/+$/g, '');
    const query = String(entry.query || entry.q || '').trim();
    let partitions = normalisePartitions(entry, Array.isArray(entry.staticPaths));
    if (!key || !query || !partitions.length || !ROUTE_RE.test(route)) continue;
    // Static taxonomy paths: clean slugs only (plus approved
    // native-script creator/publisher slugs), deduped after
    // slugify; chunk partitions/estimatedCount re-derived from the
    // deduped length (capped at the config's chunk count, so an
    // admin cap survives and counts only shrink with dedupe).
    const staticPaths = Array.isArray(entry.staticPaths)
      ? normalizeStaticTaxonomyPaths(key, route, entry.staticPaths)
      : null;
    if (staticPaths) {
      partitions = staticChunkPartitions(staticPaths.length, partitions.length);
    }
    // Disjointness metadata must survive normalisation (and a
    // settings merge that dropped it): fall back to the built-in
    // definition for known keys so NOT-exclusions can never be lost.
    const builtin = getSitemapType(key);
    const excludes = Array.isArray(entry.excludes) && entry.excludes.length
      ? entry.excludes
      : (builtin?.excludes || []);
    out.push({
      key,
      label: String(entry.label || key),
      route,
      mediatype: String(entry.mediatype || '').trim().toLowerCase(),
      query,
      priority: Number(entry.priority) || builtin?.priority || 0,
      match: entry.match || builtin?.match || null,
      partitionField: ['downloads', 'week', 'month'].includes(entry.partitionField)
        ? entry.partitionField
        : (builtin?.partitionField || 'downloads'),
      excludes,
      excludeCollections: entry.excludeCollections || builtin?.excludeCollections || [],
      excludeLanguages: entry.excludeLanguages || builtin?.excludeLanguages || [],
      staticPaths,
      partitions,
      estimatedCount: partitions.reduce((sum, p) => sum + p.estimatedCount, 0),
      files: partitions.length,
      pages: partitions.length
    });
  }
  return out;
}

/**
 * Resolve ?type=&part= (page= alias) into a serving decision
 * (exported for tests):
 *   { mode: 'curated' }                        — no type param
 *   { mode: 'paged', type, part, partition }   — valid type + part
 *   { mode: 'fallback', reason }               — invalid type / part
 *                                                beyond the range
 * A non-numeric or <1 part is leniently treated as part 1 (crawlers
 * following a slightly-off link still get a real sitemap).
 */
export function resolveSitemapRequest(searchParams, types = sitemapTypes()) {
  const typeKey = String(searchParams?.get?.('type') || '').trim().toLowerCase();
  if (!typeKey) return { mode: 'curated' };
  const type = types.find((t) => t.key === typeKey);
  if (!type) return { mode: 'fallback', reason: `unknown type "${typeKey}"` };
  const raw = searchParams.get('part') ?? searchParams.get('page');
  const partRaw = Math.floor(Number(raw));
  const part = Number.isFinite(partRaw) && partRaw >= 1 ? partRaw : 1;
  if (part > type.partitions.length) {
    return {
      mode: 'fallback',
      reason: `part ${part} beyond ${type.key} partitions=${type.partitions.length}`
    };
  }
  return { mode: 'paged', type, part, page: part, partition: type.partitions[part - 1] };
}

/* ── XML building ─────────────────────────────────────────────────── */

function escXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildXml(entries, priority) {
  // No lastmod/changefreq/priority: stamping today on ~800k URLs
  // every fetch destroys lastmod trust and invites needless
  // recrawl (quota). Google ignores changefreq/priority anyway.
  const urls = entries.map((loc) =>
    `  <url><loc>${escXml(loc)}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    `${urls.join('\n')}\n</urlset>\n`;
}

function hubEntries() {
  return HUB_PATHS.map((p) => (p ? `${SITE}/${p}` : `${SITE}/`));
}

/** Hub-only fallback sitemap (exported for tests). */
export function buildHubFallbackXml() {
  const entries = hubEntries();
  return { xml: buildXml(entries, '0.8'), count: entries.length, isFallback: true };
}

/* ── archive.org fetch ────────────────────────────────────────────── */

function searchUrl(q, rows, sortField = 'downloads') {
  const safeSort = ['downloads', 'week', 'month'].includes(sortField)
    ? sortField : 'downloads';
  const params = new URLSearchParams();
  params.set('q', q);
  params.append('fl[]', 'identifier');
  params.append('fl[]', 'licenseurl');
  params.append('fl[]', 'collection'); // blockCollections + disjoint re-check
  params.append('fl[]', 'language'); // disjoint re-check (popular NOT ben)
  params.append('fl[]', 'downloads'); // partition-range re-check
  params.append('fl[]', 'week'); // weekly partition-range re-check
  params.append('fl[]', 'creator'); // filter disjoint re-check
  params.append('fl[]', 'format'); // filter disjoint re-check
  params.append('fl[]', 'year'); // filter disjoint re-check
  params.append('fl[]', 'mediatype'); // zero-file + disjoint re-check
  params.append('fl[]', 'item_size'); // zero-file re-check
  params.append('sort[]', `${safeSort} desc`); // weekly filters sort by week
  params.append('sort[]', 'identifier asc'); // stable order within ties
  params.set('rows', String(rows));
  params.set('page', '1'); // partitions never deep-page
  params.set('output', 'json');
  return `https://archive.org/advancedsearch.php?${params.toString()}`;
}

async function fetchDocs(q, rows, fetchImpl, sortField = 'downloads') {
  const controller = typeof AbortController !== 'undefined'
    ? new AbortController()
    : null;
  const timer = controller
    ? setTimeout(() => { try { controller.abort(); } catch { /* settled */ } },
      ARCHIVE_FETCH_TIMEOUT_MS)
    : null;
  try {
    const res = await fetchImpl(searchUrl(q, rows, sortField), {
      headers: { accept: 'application/json' },
      ...(controller ? { signal: controller.signal } : {}),
      // Edge-cache the archive.org response itself for 30m.
      cf: { cacheTtl: CACHE_TTL, cacheEverything: true }
    });
    if (!res || !res.ok) throw new Error(`advancedsearch ${res ? res.status : 'no response'}`);
    const json = await res.json();
    // archive.org reports query errors (e.g. DEEP_PAGING) as
    // HTTP 200 + { error: ... } — never mistake that for "0 docs".
    if (json?.error) throw new Error(`advancedsearch error: ${json.error}`);
    const docs = json?.response?.docs;
    if (!Array.isArray(docs)) throw new Error('advancedsearch: no docs');
    return docs;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Docs → deduped typed canonical URLs. Blocked / zero-file docs are
 * dropped first (admin filters); in Safe Mode every doc is also
 * re-checked with isLicensedLicense() (defence in depth) so a Solr
 * wildcard quirk can never list an unlicensed item.
 */
function docsToEntries(docs, route, safeMode, filters = null, { type = null, partition = null } = {}) {
  const seen = new Set();
  const entries = [];
  for (const doc of filterBlockedDocs(docs, filters)) {
    if (safeMode && !isLicensedLicense(doc)) continue;
    // Disjointness re-check: never list an item that belongs to a
    // higher-priority filter's file, a different mediatype's route,
    // or a different downloads-range partition of this filter.
    // Missing doc fields fail open (the query clauses are primary).
    if (type && belongsToHigherPriorityType(type, doc)) continue;
    const docMediatype = String(doc?.mediatype || '').trim().toLowerCase();
    if (type?.mediatype && docMediatype && docMediatype !== type.mediatype) continue;
    const rangeField = ['downloads', 'week', 'month'].includes(type?.partitionField)
      ? type.partitionField : 'downloads';
    const rangeValue = Number(doc?.[rangeField]);
    if (partition && Number.isFinite(rangeValue)
      && (rangeValue < partition.minDownloads
        || (partition.maxDownloads != null && rangeValue > partition.maxDownloads))) continue;
    const id = String(doc?.identifier || '').trim();
    if (!IDENTIFIER_RE.test(id)) continue;
    // Original archive.org identifier, canonical — item URLs are
    // never slugified (only taxonomy URLs are). encodeURIComponent
    // is a no-op for IDENTIFIER_RE-valid ids.
    const loc = `${SITE}/${route}/${encodeURIComponent(id)}`;
    if (seen.has(loc)) continue;
    seen.add(loc);
    entries.push(loc);
  }
  return entries;
}

/* ── curated default (bare URL, backward compatible) ──────────────── */

/** Build the curated sitemap XML. fetchImpl is injectable for node tests. */
export async function buildSitemapXml(fetchImpl = fetch, { safeMode = false, filters = null } = {}) {
  const settled = await Promise.allSettled(
    buildSitemapQueries(safeMode, filters).map(async ({ route, mediatype, q }) =>
      docsToEntries(await fetchDocs(q, ROWS_PER_TYPE, fetchImpl), route, safeMode, filters,
        { type: { mediatype } })));
  const seen = new Set();
  const entries = [];
  for (const result of settled) {
    if (result.status !== 'fulfilled') continue;
    for (const loc of result.value) {
      if (seen.has(loc)) continue;
      seen.add(loc);
      entries.push(loc);
    }
  }
  const isFallback = entries.length === 0;
  if (isFallback) {
    // Safe Mode fallback: hub pages only — never list an item URL
    // whose license could not be verified just now.
    if (safeMode) {
      entries.push(...hubEntries());
    } else {
      // Fallback item ids still honour the admin blocklist.
      const allowed = new Set(
        filterBlockedDocs(
          FALLBACK.filter(([, id]) => id).map(([, id]) => ({ identifier: id })),
          filters
        ).map((d) => d.identifier));
      for (const [route, id] of FALLBACK) {
        if (!id) entries.push(`${SITE}/${route}`);
        else if (allowed.has(id)) entries.push(`${SITE}/${route}/${encodeURIComponent(id)}`);
      }
    }
  }
  return { xml: buildXml(entries, '0.7'), count: entries.length, isFallback, safeMode };
}

/* ── partitioned catalogue sitemap (?type=&part=) ─────────────────── */

/**
 * Full archive.org query for one filter partition (exported for
 * tests): the type's own query + partition downloads range + admin
 * thresholds + Safe clause — with any disjoint NOT-exclusion the
 * type declares re-added if the (possibly settings-merged) query
 * lost it, so a lower-priority filter can never re-list a
 * higher-priority filter's items.
 */
export function buildPartitionQuery(type, partition, { safeMode = false, filters = null } = {}) {
  const missingNotClauses = disjointClauses(type)
    .filter((clause) => !String(type?.query || '').includes(clause));
  const extra = [
    ...missingNotClauses,
    partition ? partitionClause(partition, type?.partitionField) : '',
    downloadsClause(filters),
    itemSizeClause(type?.mediatype),
    safeMode ? SAFE_LICENSE_CLAUSE : ''
  ].filter(Boolean).join(' AND ');
  return extra ? `${type.query} AND ${extra}` : type.query;
}

/**
 * Build one partition sitemap XML for a normalised config type +
 * part (1-based; `page` accepted as alias). fetchImpl is injectable
 * for node tests. Archive.org failure or an empty partition ⇒ hub
 * fallback (valid XML, never a throw).
 */
export async function buildPagedSitemapXml(
  fetchImpl = fetch,
  { type, part = 1, page = null, safeMode = false, filters = null } = {}
) {
  const partNo = Math.floor(Number(page ?? part)) || 1;
  // Static facet types (creators/tags/collections/languages/years/
  // publishers/uploaders): URLs from measured static lists, no
  // archive fetch. Safe Mode: creators/tags/collections/uploaders
  // bot SEO is generic-only, so serve hub fallback rather than
  // listing unverified facet pages.
  if (type?.staticPaths?.length) {
    if (safeMode && ['creators', 'tags', 'collections', 'uploaders'].includes(type.key)) {
      return { ...buildHubFallbackXml(), safeMode, type: type.key, part: partNo, page: partNo };
    }
    // Clean slugs only (plus approved native-script creator/
    // publisher slugs, as-is), deduped after slugify —
    // re-normalised here too so a direct caller with raw/dirty
    // paths still cannot make this file emit %2C/%20, raw native
    // bytes, a double-encoded slug, or a duplicate facet URL.
    // Chunk by part so the 9,500 hard cap holds even if a facet list
    // outgrows one file (part 2 = next 9,500 paths, disjoint).
    const uniquePaths = normalizeStaticTaxonomyPaths(
      type.key, type.route, type.staticPaths) || [];
    const start = (partNo - 1) * MAX_PARTITION_COUNT;
    const entries = uniquePaths
      .slice(start, start + MAX_PARTITION_COUNT)
      .map((path) => `${SITE}${path}`);
    if (entries.length === 0) {
      // Every path dropped as empty/dirty, or part beyond the
      // deduped list: hub fallback, never an empty urlset.
      return { ...buildHubFallbackXml(), safeMode, type: type.key, part: partNo, page: partNo };
    }
    return {
      xml: buildXml(entries, '0.6'), count: entries.length,
      isFallback: false, safeMode, type: type.key, part: partNo, page: partNo
    };
  }
  try {
    const partition = type.partitions[partNo - 1];
    if (!partition) throw new Error(`no partition ${partNo} for ${type?.key}`);
    const docs = await fetchDocs(
      buildPartitionQuery(type, partition, { safeMode, filters }),
      rowsPerPage(), fetchImpl, type.partitionField);
    // Hard cap belt-and-braces: rows=9500 already bounds the fetch,
    // slice anyway so no code path can emit >9,500 URLs in one file.
    const entries = docsToEntries(docs, type.route, safeMode, filters, { type, partition })
      .slice(0, MAX_PARTITION_COUNT);
    if (entries.length === 0) {
      return { ...buildHubFallbackXml(), safeMode, type: type.key, part: partNo, page: partNo };
    }
    return {
      xml: buildXml(entries, '0.6'),
      count: entries.length,
      isFallback: false,
      safeMode,
      type: type.key,
      part: partNo,
      page: partNo
    };
  } catch {
    return { ...buildHubFallbackXml(), safeMode, type: type?.key, part: partNo, page: partNo };
  }
}

/* ── request handler ──────────────────────────────────────────────── */

export async function onRequest(context) {
  const method = context.request.method || 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    return new Response('Method Not Allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
  }
  // Quota (2026-12-20): HEAD previously ran the full pipeline
  // (3 Firestore reads + a rows=10000 archive.org fetch + XML build)
  // and then discarded the body. Existence is all a HEAD can ask
  // here; answer it with headers only. (No content-length: it is
  // not known without building, and sitemap crawlers use GET.)
  if (method === 'HEAD') {
    return new Response(null, {
      headers: {
        'content-type': 'application/xml; charset=UTF-8',
        'cache-control': 'public, max-age=300, s-maxage=300'
      }
    });
  }
  let result;
  let safeMode = false;
  let cacheControl = null;
  try {
    const url = new URL(context.request.url);
    // Decide against the BUILT-IN config first (quota): an unknown
    // type / out-of-range part can never become valid via the admin
    // override (it only disables/caps), so hub-fallback those with
    // ZERO Firestore/archive fetches instead of 3 settings reads.
    const pre = resolveSitemapRequest(url.searchParams);
    if (pre.mode === 'fallback') {
      result = buildHubFallbackXml();
    } else if (pre.mode === 'curated') {
      // Bare URL = index of the per-filter files (mode 2 above).
      // Only the sitemap-settings read is needed — no Safe/filters
      // reads, no archive.org fetch, no duplicate item links.
      let merged = SITEMAP_TYPES;
      try {
        merged = await resolveSitemapConfig(SITEMAP_TYPES, { env: context.env });
      } catch { merged = SITEMAP_TYPES; }
      result = { xml: buildSitemapIndexXml({ types: merged }).xml, isFallback: false };
      cacheControl = 'public, max-age=1800, s-maxage=1800, ' +
        'stale-while-revalidate=86400, stale-if-error=86400';
    } else {
      const [safe, filters, merged] = await Promise.all([
        isServerSafeModeOn({ env: context.env }),
        fetchItemFilters(context.env),
        resolveSitemapConfig(SITEMAP_TYPES, { env: context.env })
      ]);
      safeMode = safe;
      const decision = resolveSitemapRequest(url.searchParams, sitemapTypes(merged));
      if (decision.mode === 'paged') {
        result = await buildPagedSitemapXml(fetch, {
          type: decision.type, part: decision.part, safeMode, filters
        });
      } else {
        result = buildHubFallbackXml();
      }
    }
  } catch {
    // Last-resort guard: a crawler must never see a 500 here.
    result = buildHubFallbackXml();
  }
  return new Response(result.xml, {
    headers: {
      'content-type': 'application/xml; charset=UTF-8',
      // Fallback answers cache briefly so recovery is picked up fast.
      // Safe Mode answers also cache briefly: the cache key is the URL,
      // so a mode flip must not keep serving the other mode's list.
      // Normal answers: s-maxage 1800 bounds the Safe-flip window;
      // SWR 300 lets the edge serve stale briefly while revalidating
      // instead of stampeding the Function at expiry.
      'cache-control': cacheControl || ((result.isFallback || safeMode)
        ? 'public, max-age=300, s-maxage=300'
        : `public, max-age=1800, s-maxage=86400, stale-while-revalidate=86400, stale-if-error=86400`)
    }
  });
}
