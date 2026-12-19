/**
 * LibraVault — sitemap shared config (SINGLE SOURCE OF TRUTH).
 *
 * Every sitemap surface reads its type definitions from here:
 *   - functions/sitemap-index.xml.js  → /sitemap-index.xml
 *     (lists the static sitemap + one sitemap file per partition)
 *   - the item sitemap                → /sitemap-items.xml?type=<key>&part=<n>
 *     (fetches archive.org advancedsearch with the type's query plus
 *     the partition's downloads range, and maps identifiers onto the
 *     type's typed canonical route)
 *
 * ── WHY DOWNLOADS-RANGE PARTITIONS (deep-paging fix, 2026-12-19) ──
 * archive.org advancedsearch caps SORTED paging at 10,000 results:
 * rows=5000&page=3 (start=10,000) returns a DEEP_PAGING error, so the
 * old page-based model silently hub-fell-back for 67 of its 79 files.
 * The fix partitions each type by downloads range instead: every
 * partition holds ≤ ~9,500 items (measured 2026-12-19, adult clause
 * excluded — the clause only lowers counts) and is fetched in ONE
 * request with rows=10000&page=1, which never deep-pages. If a band
 * later grows past 10,000 the file simply lists its top 10,000 by
 * downloads (graceful truncation, never an error / hub fallback).
 * Adjacent small bands are merged so files stay full; the lowest band
 * of each full-coverage type starts at 0 so nothing is skipped.
 * Threshold types (popular, software) deliberately start at 1,000
 * downloads — the threshold is the junk/copyright-tail remedy there.
 *
 * Adding a new media type = adding ONE entry to SITEMAP_TYPES below
 * (with measured partitions). The index and the item sitemap pick it
 * up automatically; file/URL totals are derived, never hand-written.
 *
 * SAFE MODE: this config does not change with Safe Mode, and neither
 * does the sitemap index built from it. The item sitemap applies the
 * licensed-only filter (SAFE_LICENSE_CLAUSE from
 * functions/_safeMode.js) inside each partition when Safe Mode is on
 * — see buildSitemapQuery() below. Partition counts therefore
 * describe the Full-Mode catalogue; in Safe Mode partitions simply
 * return fewer (licensed-only) URLs, never unlicensed ones.
 * Known limitation: Met images carry ~no CC/public-domain licenseurl
 * (Safe count ≈ 0), so in Safe Mode every images partition returns
 * the hub fallback instead of item URLs. That is expected — the
 * alternative (listing unverified items) would break Safe Mode.
 *
 * Admin override: functions/_sitemapSettings.js can disable a type or
 * cap how many of its partitions are listed (enabled / partitions,
 * legacy alias pages) via Firestore settings/site.sitemap.
 *
 * Files in functions/ starting with "_" are helpers, not routes.
 */
import { SAFE_LICENSE_CLAUSE } from './_safeMode.js';
import { CREATOR_NAMES } from './_creators.js';
import { POPULAR_TAGS, POPULAR_ARCHIVE_COLLECTIONS } from './_tags.js';
import { PUBLISHER_NAMES } from './_publishers.js';

/** Canonical host — every sitemap URL lives here (never a redirect). */
export const SITE = 'https://ebookmela.co.in';

/** Static hub/static-pages sitemap, listed first in the index. */
export const STATIC_SITEMAP_URL = `${SITE}/sitemap.xml`;

/**
 * Rows fetched per partition file: one advancedsearch request,
 * page=1 only. 10,000 is both the archive.org sorted-paging ceiling
 * and well under the 50,000-URL sitemap protocol cap.
 */
export const ROWS_PER_PARTITION = 10000;
/** @deprecated alias kept for older imports; partitions replaced pages. */
export const ROWS_PER_PAGE = ROWS_PER_PARTITION;

/** Design ceiling per partition (headroom under the 10,000 cap). */
export const MAX_PARTITION_COUNT = 9500;

/*
 * Adult exclusion — same subject/title clause the web app's adult
 * filter uses, so a sitemap file never lists an adult-tagged item.
 * TITLE_BLOCK_TERMS are title-only additions (verified 2026-12-19:
 * feature_films has 26 and the Met collection 334 items with such
 * titles); 'erotic'/'nude' are already covered via ADULT_TERMS.
 * 'sex'/'nudist' stay out of the subject clause so legitimate
 * subject-tagged works (e.g. sex education) are not swept up.
 */
export const ADULT_TERMS = [
  'porn', 'pornography', 'pornographic', 'erotica', 'erotic',
  'hentai', 'xxx', 'nudity', 'nude', 'adult', 'explicit',
  'fetish', 'bdsm', 'playboy', 'penthouse'
];
export const TITLE_BLOCK_TERMS = ['sex', 'nudist'];
export const ADULT_CLAUSE =
  `NOT (subject:(${ADULT_TERMS.join(' OR ')}) OR ` +
  `title:(${[...ADULT_TERMS, ...TITLE_BLOCK_TERMS].join(' OR ')}))`;

/** One downloads-range partition. maxDownloads null = open-ended. */
function P(minDownloads, maxDownloads, estimatedCount) {
  return Object.freeze({ minDownloads, maxDownloads, estimatedCount });
}

/** Solr clause for one partition's downloads range. */
export function partitionClause(partition) {
  const max = partition.maxDownloads == null ? '*' : partition.maxDownloads;
  return `downloads:[${partition.minDownloads} TO ${max}]`;
}

/**
 * Normalise one type definition: derive estimatedCount (sum of the
 * measured partition counts), files (= partition count; `pages` is a
 * compat alias) and routeSegment ('/book/' → 'book').
 */
function defineType({ key, label, route, mediatype, query, partitions, staticPaths = null }) {
  const frozenPartitions = Object.freeze([...partitions]);
  const files = frozenPartitions.length;
  return Object.freeze({
    key,
    label,
    route,
    routeSegment: route.replace(/^\/|\/$/g, ''),
    mediatype,
    query,
    partitions: frozenPartitions,
    staticPaths: staticPaths ? Object.freeze([...staticPaths]) : null,
    estimatedCount: frozenPartitions.reduce((sum, p) => sum + p.estimatedCount, 0),
    rowsPerPage: ROWS_PER_PARTITION,
    files,
    pages: files
  });
}

/**
 * Sitemap type definitions. Partition counts measured against
 * archive.org 2026-12-19 (without the adult clause; it only lowers
 * them). Typed routes match the canonical mapping the [[path]]
 * function enforces (texts → /book/, audio → /audio/, movies →
 * /watch/, image → /image/), so no sitemap URL ever 301s.
 * Software points at /software/<id> (typed route being built by the
 * route specialist; if the canonical lands elsewhere this is the
 * one line to change).
 */
export const SITEMAP_TYPES = Object.freeze([
  defineType({
    key: 'books',
    label: 'Books (Project Gutenberg)',
    route: '/book/',
    mediatype: 'texts',
    query: `mediatype:texts AND collection:gutenberg AND ${ADULT_CLAUSE}`,
    partitions: [
      P(2000, null, 6037), P(1500, 1999, 2955), P(1000, 1499, 6610),
      P(750, 999, 6877), P(625, 749, 5197), P(500, 624, 6796),
      P(425, 499, 4933), P(350, 424, 5465), P(200, 349, 8323),
      P(0, 199, 2857)
    ]
  }),
  defineType({
    key: 'bengali',
    label: 'Bengali Books',
    route: '/book/',
    mediatype: 'texts',
    query: `mediatype:texts AND language:ben AND ${ADULT_CLAUSE}`,
    partitions: [
      P(2000, null, 6729), P(1000, 1999, 6402), P(750, 999, 3477),
      P(500, 749, 6537), P(350, 499, 7079), P(200, 349, 8386),
      P(100, 199, 4748), P(0, 99, 4800)
    ]
  }),
  defineType({
    key: 'audio',
    label: 'Audiobooks (LibriVox)',
    route: '/audio/',
    mediatype: 'audio',
    query: `mediatype:audio AND collection:librivoxaudio AND ${ADULT_CLAUSE}`,
    partitions: [
      P(100000, null, 3781), P(50000, 99999, 4488),
      P(30000, 49999, 5216), P(10000, 29999, 7253), P(0, 9999, 1270)
    ]
  }),
  defineType({
    // audio_bookspoetry contains librivoxaudio as a full subset
    // (22,013/22,013 verified 2026-12-19); NOT librivoxaudio avoids
    // listing every LibriVox item twice across the two audio types.
    key: 'audiobooks',
    label: 'Audiobooks & Poetry (non-LibriVox)',
    route: '/audio/',
    mediatype: 'audio',
    query: `mediatype:audio AND collection:audio_bookspoetry AND NOT collection:librivoxaudio AND ${ADULT_CLAUSE}`,
    partitions: [
      P(500, null, 6163), P(200, 499, 4564), P(100, 199, 5543),
      P(50, 99, 5339), P(35, 49, 5070), P(27, 34, 5341),
      P(20, 26, 8765), P(15, 19, 8607), P(0, 14, 4342)
    ]
  }),
  defineType({
    key: 'video',
    label: 'Films (Feature Films)',
    route: '/watch/',
    mediatype: 'movies',
    query: `mediatype:movies AND collection:feature_films AND ${ADULT_CLAUSE}`,
    partitions: [
      P(10000, null, 4713), P(2000, 9999, 5051), P(500, 1999, 7735),
      P(200, 499, 7621), P(0, 199, 5576)
    ]
  }),
  defineType({
    key: 'images',
    label: 'Images (Metropolitan Museum of Art)',
    route: '/image/',
    mediatype: 'image',
    query: `mediatype:image AND collection:metropolitanmuseumofart-gallery AND ${ADULT_CLAUSE}`,
    partitions: [
      P(1000, null, 987), P(300, 999, 8660), P(200, 299, 6270),
      P(170, 199, 6551), P(150, 169, 6833), P(130, 149, 9000),
      P(120, 129, 6350), P(110, 119, 8791), P(105, 109, 5556),
      P(100, 104, 6343), P(95, 99, 7170), P(90, 94, 7928),
      P(85, 89, 8761), P(80, 84, 9090), P(75, 79, 9295),
      P(70, 74, 9182), P(65, 69, 8441), P(60, 64, 7168),
      P(0, 59, 8547)
    ]
  }),
  defineType({
    // Popular open-source texts. collection:opensource alone is
    // ~1.5M items with a heavy junk / in-copyright tail; the
    // downloads>=1000 threshold (partitions start at 1,000) keeps
    // the proven-popular head (~114.8k) and drops that tail.
    key: 'popular',
    label: 'Popular Books (Open Source, 1k+ downloads)',
    route: '/book/',
    mediatype: 'texts',
    query: `mediatype:texts AND collection:opensource AND ${ADULT_CLAUSE}`,
    partitions: [
      P(20000, null, 7145), P(10000, 19999, 8559), P(7500, 9999, 5685),
      P(6000, 7499, 5503), P(5000, 5999, 5464), P(4000, 4999, 7317),
      P(3500, 3999, 4843), P(3000, 3499, 6135), P(2500, 2999, 8095),
      P(2200, 2499, 6080), P(2000, 2199, 4866), P(1800, 1999, 5838),
      P(1600, 1799, 6722), P(1400, 1599, 8396), P(1300, 1399, 4964),
      P(1200, 1299, 5603), P(1100, 1199, 6335), P(1000, 1099, 7304)
    ]
  }),
  defineType({
    // Software Library is 244k items, mostly near-duplicate disk
    // images in the long tail (opensource_software does not exist).
    // downloads>=1000 keeps the preserved classics people actually
    // fetch (Oregon Trail, Prince of Persia, Wolfenstein 3D, …).
    key: 'software',
    label: 'Software (Software Library, 1k+ downloads)',
    route: '/software/',
    mediatype: 'software',
    query: `mediatype:software AND collection:softwarelibrary AND ${ADULT_CLAUSE}`,
    partitions: [
      P(2000, null, 7125), P(1000, 1999, 8560)
    ]
  }),
  // ── Static facet types (2026-12-19): single-page-per-entity routes.
  // No archive.org fetch: URLs come from measured static lists
  // (_creators.js 5,000 / _tags.js / _publishers.js) or fixed ranges.
  // Safe Mode: creators/tags/collections bot SEO is generic-only, so
  // the item sitemap serves hub fallback for them in Safe Mode.
  defineType({
    key: 'creators', label: 'Creators', route: '/creator/', mediatype: '',
    query: 'static:creators', partitions: [P(0, null, CREATOR_NAMES.length)],
    staticPaths: CREATOR_NAMES.map((n) => `/creator/${encodeURIComponent(n)}`)
  }),
  defineType({
    key: 'tags', label: 'Tags / Subjects', route: '/tag/', mediatype: '',
    query: 'static:tags', partitions: [P(0, null, POPULAR_TAGS.length)],
    staticPaths: POPULAR_TAGS.map((t) => `/tag/${encodeURIComponent(t.name)}`)
  }),
  defineType({
    key: 'collections', label: 'Archive Collections', route: '/archive-collection/', mediatype: '',
    query: 'static:collections', partitions: [P(0, null, POPULAR_ARCHIVE_COLLECTIONS.length)],
    staticPaths: POPULAR_ARCHIVE_COLLECTIONS.map((c) => `/archive-collection/${encodeURIComponent(c.id || c.name)}`)
  }),
  defineType({
    key: 'languages', label: 'Languages', route: '/language/', mediatype: '',
    query: 'static:languages', partitions: [P(0, null, 27)],
    staticPaths: ['/bengali', ...['hin','eng','urd','ara','spa','fra','deu','por','rus','tam','tel','mar','guj','pan','kan','mal','ori','asm','san','fas','tur','ind','ita','jpn','kor','zho'].map((c) => `/language/${c}`)]
  }),
  defineType({
    key: 'years', label: 'Years & Decades', route: '/year/', mediatype: '',
    query: 'static:years', partitions: [P(0, null, 250)],
    staticPaths: [
      ...Array.from({ length: 227 }, (_, i) => `/year/${1800 + i}`),
      ...Array.from({ length: 23 }, (_, i) => `/year/${1800 + i * 10}s`)
    ]
  }),
  defineType({
    key: 'publishers', label: 'Publishers', route: '/publisher/', mediatype: '',
    query: 'static:publishers', partitions: [P(0, null, PUBLISHER_NAMES.length)],
    staticPaths: PUBLISHER_NAMES.map((n) => `/publisher/${encodeURIComponent(n)}`)
  })
]);

const TYPES_BY_KEY = new Map(SITEMAP_TYPES.map((type) => [type.key, type]));

/** Look up a type definition by key; undefined for unknown keys. */
export function getSitemapType(key) {
  return TYPES_BY_KEY.get(String(key || '').toLowerCase());
}

/**
 * archive.org query for a type, optionally narrowed to one partition
 * (object or 1-based index) and/or Safe Mode's licensed-only clause
 * (the item sitemap additionally re-checks each returned doc's
 * licenseurl — see functions/_safeMode.js).
 */
export function buildSitemapQuery(type, { safeMode = false, partition = null } = {}) {
  const parts = [type.query];
  const resolved = typeof partition === 'number'
    ? type.partitions?.[partition - 1]
    : partition;
  if (resolved) parts.push(partitionClause(resolved));
  if (safeMode) parts.push(SAFE_LICENSE_CLAUSE);
  return parts.join(' AND ');
}

/** Absolute URL of one partition sitemap, as listed in the index. */
export function pagedSitemapUrl(type, part) {
  return `${SITE}/sitemap-items.xml?type=${encodeURIComponent(type.key)}&part=${part}`;
}
export const partitionSitemapUrl = pagedSitemapUrl;

/** Canonical item URL for an identifier under a type's typed route. */
export function itemUrl(type, identifier) {
  return `${SITE}${type.route}${encodeURIComponent(identifier)}`;
}

/** Totals across all types (for reports / sanity checks). */
export function sitemapTotals(types = SITEMAP_TYPES) {
  const files = types.reduce(
    (sum, type) => sum + (type.partitions?.length ?? type.files ?? type.pages ?? 0), 0);
  return {
    types: types.length,
    files,
    pages: files,
    estimatedUrls: types.reduce((sum, type) => sum + (type.estimatedCount || 0), 0),
    perType: types.map((type) => ({
      key: type.key,
      files: type.partitions?.length ?? type.files ?? type.pages ?? 0,
      estimatedUrls: type.estimatedCount || 0
    }))
  };
}
