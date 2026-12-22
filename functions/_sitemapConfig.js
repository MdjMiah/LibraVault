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
 * partition holds ≤9,500 items (live-measured 2026-12-20 with the
 * adult clause in: max partition 9,295) and is fetched in ONE
 * request with rows=9500&page=1, which never deep-pages. 9,500 is
 * a HARD per-file cap (user rule 2026-12-20): if a band later grows
 * past it the file simply lists its top 9,500 by downloads
 * (graceful truncation, never an error / hub fallback) until the
 * band is re-split. Coarse downloads bands (>=100k / 10k-100k /
 * 1k-10k / 100-1k / <100) are subdivided wherever a band alone
 * would exceed the cap, and adjacent small bands are merged where
 * the merged range still fits — ranges stay contiguous/disjoint.
 * Adjacent small bands are merged so files stay full; the lowest band
 * of each full-coverage type starts at 0 so nothing is skipped.
 * Threshold types (popular, software) deliberately start at 1,000
 * downloads — the threshold is the junk/copyright-tail remedy there.
 *
 * Adding a new media type = adding ONE entry to SITEMAP_TYPES below
 * (with measured partitions). The index and the item sitemap pick it
 * up automatically; file/URL totals are derived, never hand-written.
 *
 * ── DISJOINT FILTERS: own file(s) per filter, no duplicate item ──
 * User rule (2026-12-20): EACH filter gets its OWN separate sitemap
 * file(s) — one ?type=<key>&part=<n> file set per type below, never
 * merged with another filter — AND no item link may appear in more
 * than one sitemap. Types are therefore PRIORITY-ORDERED (array
 * order = priority 1..n, curated/narrow filters first, broad
 * residual filters last) and every lower-priority type EXCLUDES
 * every higher-priority type that could produce the same item URL
 * (same mediatype ⇒ same typed route) with an explicit NOT clause
 * in its archive.org query:
 *   1 books (gutenberg)          — highest texts priority
 *   2 bengali (language:ben)     — NOT collection:gutenberg
 *   3 audio (librivoxaudio)      — highest audio priority
 *   4 audiobooks (audio_bookspoetry) — NOT collection:librivoxaudio
 *   5 video, 6 images, 8 software — sole type for their mediatype,
 *                                  so no same-route rival exists
 *   7 popular (opensource, 1k+)  — residual texts filter:
 *                                  NOT collection:gutenberg
 *                                  AND NOT language:ben
 *   9-13 weekly-* (week>=100)    — weekly-popular residual filters,
 *                                  one per mediatype, partitioned by
 *                                  the archive.org `week` field (NOT
 *                                  downloads_week — that field does
 *                                  not exist; verified 2026-12-20).
 *                                  Each excludes EVERY higher
 *                                  same-mediatype all-time filter, so
 *                                  a weekly file only ever lists items
 *                                  no all-time file lists.
 *   14-135 per-filter types    — language/collection/creator/
 *                                  license/year/format per mediatype
 *                                  (specialist 6, FILTER_SPECS below),
 *                                  each excluding all-time + weekly
 *                                  + every earlier same-mediatype
 *                                  filter at its downloads floor.
 * Different mediatypes can never collide: an archive.org item has
 * exactly one mediatype and each mediatype maps to one typed route,
 * so e.g. a /book/ URL can only come from the three texts types
 * above. Within a type, downloads-range partitions are contiguous
 * and non-overlapping, so an item lands in exactly one part file.
 * Static facet types (creators/tags/…) each own one file and use
 * distinct routes; their staticPaths are globally unique (the
 * /bengali hub lives only in the static sitemap.xml, NOT repeated
 * in the languages file).
 *
 * CLEAN TAXONOMY SLUGS: every taxonomy URL the sitemap emits —
 * creator / tag / language / year / publisher / uploader /
 * collection (/archive-collection/) — is the clean slug form
 * /<route>/<taxonomySlug(kind, value)> from functions/_slug.js,
 * never the raw value percent-encoded (no %2C / %20 taxonomy URLs:
 * "Dickens, Charles" lists as /creator/charles-dickens, not
 * /creator/Dickens%2C%20Charles). One approved exception
 * (2026-12-22): a creator/publisher name written ONLY in a
 * non-Latin script (Bengali, Arabic, Cyrillic, …) has no Latin
 * slug, so taxonomySlug returns its native-script hyphen slug
 * percent-encoded (encodeURIComponent form, e.g.
 * /creator/%E0%A6%B0…-…); those pages ARE listed, with the slug
 * inserted into <loc> exactly as returned — never re-encoded
 * (no %2520 double-encoding), never raw unencoded native bytes,
 * and still no %20/%2C (word breaks are hyphens). Every other
 * kind keeps the no-percent-encoding bar. Values whose slug is
 * empty or still dirty are dropped, and collisions AFTER slugify are
 * deduped (first/most-popular value wins), so partition counts and
 * estimatedCount below always describe the deduped slug list, not
 * the raw source list. There is no static uploader list, so no
 * uploader URLs are emitted today; taxonomySitemapPaths() already
 * supports the kind if one is ever added. Item URLs are NOT
 * taxonomy URLs: they keep the original archive.org identifier as
 * the canonical segment, never slugified (see itemUrl()).
 * disjointConfigProblems() below machine-
 * checks all of this; functions/sitemap-items.xml.js additionally
 * re-checks every returned doc against the type's exclusions
 * (belongsToHigherPriorityType) so even a Solr quirk or a stripped
 * query can never list an item in two filters' files.
 * Partition estimatedCounts were measured BEFORE these exclusions,
 * so for bengali/popular/audiobooks they are now upper bounds
 * (exclusions only lower a partition's real count — the ≤9,500
 * deep-paging headroom therefore still holds; files may simply be
 * less full until partitions are re-measured).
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
import { taxonomySlug } from './_slug.js';
import { CREATOR_NAMES } from './_creators.js';
import { POPULAR_TAGS, POPULAR_ARCHIVE_COLLECTIONS } from './_tags.js';
import { PUBLISHER_NAMES } from './_publishers.js';

/** Canonical host — every sitemap URL lives here (never a redirect). */
export const SITE = 'https://ebookmela.co.in';

/** Static hub/static-pages sitemap, listed first in the index. */
export const STATIC_SITEMAP_URL = `${SITE}/sitemap.xml`;

/**
 * Rows fetched per partition file: one advancedsearch request,
 * page=1 only. 9,500 is the hard per-file cap — headroom under
 * archive.org's 10,000 sorted-paging (deep-paging) ceiling and
 * well under the 50,000-URL sitemap protocol cap. Never raise
 * this above MAX_PARTITION_COUNT.
 */
export const ROWS_PER_PARTITION = 9500;
/** @deprecated alias kept for older imports; partitions replaced pages. */
export const ROWS_PER_PAGE = ROWS_PER_PARTITION;

/** Hard cap: max URLs in any one sitemap file (deep-paging guard). */
export const MAX_PARTITION_COUNT = 9500;

/**
 * Taxonomy kinds whose sitemap URLs are clean slugs, and the route
 * each kind lives under. `collection` is the archive.org collection
 * facet, routed at /archive-collection/ (singular /collection/ is
 * the user-shelf route). Item routes (/book/, /watch/, …) are
 * deliberately absent: item URLs keep the original archive.org
 * identifier canonical and are never slugified.
 */
export const TAXONOMY_SITEMAP_ROUTES = Object.freeze({
  creator: '/creator/',
  tag: '/tag/',
  language: '/language/',
  year: '/year/',
  publisher: '/publisher/',
  uploader: '/uploader/',
  collection: '/archive-collection/'
});

// A slug segment is sitemap-clean only if it needs no percent-
// encoding and cannot break out of its one path segment. Anything
// else is dropped rather than listed dirty — a missing facet URL
// is recoverable, a dirty/duplicate canonical is not.
// Collection/uploader canonical ids keep their underscores/@
// (feature_films, foo@bar.com) — that is their slug form.
//
// Approved exception (2026-12-22): creator/publisher names that
// are non-Latin-only (Bengali/Arabic/Cyrillic/…) list under
// taxonomySlug's native-script hyphen slug, percent-encoded
// (encodeURIComponent form). isNativeScriptSitemapSlug() below is
// the exact bar for that form: canonical uppercase %XX only, no
// %20/%2C (hyphens separate words), no raw native bytes, no
// double-encoding (%2520…), nothing that breaks the one segment.
// The slug is inserted into <loc> AS-IS — re-encoding it would
// double-encode. All other kinds stay percent-free.
const DIRTY_SLUG_RE = /[\s%,/?#\\]/;
const NATIVE_SCRIPT_SITEMAP_KINDS = new Set(['creator', 'publisher']);
// encodeURIComponent leaves A-Za-z0-9 - _ . ! ~ * ' ( ) unescaped;
// everything else in a native slug must be a canonical %XX triplet.
const ENCODED_SLUG_RE = /^(?:[A-Za-z0-9\-_.!~*'()]|%[0-9A-F]{2})+$/;

/**
 * True only for taxonomySlug's non-Latin form: the native-script
 * hyphen slug percent-encoded exactly as encodeURIComponent emits
 * it. Rejects raw unencoded native text, %20/%2C (raw-value
 * encoding, not a slug), lowercase/non-canonical %xx, segment
 * breakers, and double-encoding (the decoded form of a
 * double-encoded slug still contains '%', e.g. %2520 → %20).
 */
export function isNativeScriptSitemapSlug(slug) {
  if (typeof slug !== 'string' || !slug.includes('%')) return false;
  if (!ENCODED_SLUG_RE.test(slug)) return false;
  if (/%20|%2c/i.test(slug)) return false;
  let decoded;
  try { decoded = decodeURIComponent(slug); } catch { return false; }
  // Decoded form must be a native-script hyphen slug: it carries a
  // non-ASCII letter, and no whitespace/comma/segment breaker/'%'
  // (a '%' here means the input was encoded twice). Re-encoding
  // must reproduce the slug byte-for-byte (canonical form only).
  if (![...decoded].some((ch) => ch.codePointAt(0) > 127 && /\p{L}/u.test(ch))) return false;
  if (/[\s%,/?#\\&<>"]/.test(decoded)) return false;
  try { return encodeURIComponent(decoded) === slug; } catch { return false; }
}

/**
 * May this taxonomySlug() result be listed in the sitemap for
 * `kind`? Clean ASCII slugs always; the percent-encoded native
 * form only for creator/publisher (see above). Exported so
 * functions/sitemap-items.xml.js applies the identical bar when
 * it re-normalises static paths on the way out.
 */
export function isSitemapTaxonomySlug(kind, slug) {
  if (typeof slug !== 'string' || !slug) return false;
  // Hard guard: an email-bearing slug (uploader address) must never
  // enter a sitemap, even if an uploader list is added later — those
  // pages are noindex by design.
  if (slug.includes('@') || /%40/i.test(slug)) return false;
  if (!DIRTY_SLUG_RE.test(slug)) return true;
  return NATIVE_SCRIPT_SITEMAP_KINDS.has(kind)
    && isNativeScriptSitemapSlug(slug);
}

/**
 * Raw taxonomy values → deduped clean slug paths for one kind:
 * ['/<route>/<taxonomySlug(kind, value)>', …] in input order.
 * Non-Latin-only creator/publisher values keep taxonomySlug's
 * percent-encoded native hyphen slug as-is (isSitemapTaxonomySlug
 * is the bar); every other dirty/empty slug is dropped.
 * Collisions after slugify (e.g. "Charlotte Brontë" vs
 * "Charlotte Bronte", "Maktab E Ashraf" vs "Maktab_e_Ashraf",
 * "ঠাকুর, রবীন্দ্রনাথ" vs "রবীন্দ্রনাথ ঠাকুর")
 * keep the FIRST value only — source lists are popularity-ordered,
 * so the surviving URL is the most-downloaded variant's slug, and
 * every later variant resolves to that same canonical page.
 * Unknown kinds yield [] (never a guessed route).
 */
export function taxonomySitemapPaths(kind, values) {
  const route = TAXONOMY_SITEMAP_ROUTES[kind];
  if (!route || !Array.isArray(values)) return [];
  const seen = new Set();
  const paths = [];
  for (const value of values) {
    const slug = taxonomySlug(kind, value);
    if (!isSitemapTaxonomySlug(kind, slug)) continue;
    const path = `${route}${slug}`;
    if (seen.has(path)) continue;
    seen.add(path);
    paths.push(path);
  }
  return paths;
}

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

export const PARTITION_FIELDS = Object.freeze(['downloads', 'week', 'month']);

/**
 * Solr clause for one partition's range on `field` ('downloads' for
 * the all-time filters, 'week' for the weekly-popular filters —
 * archive.org's weekly-downloads field is literally `week`, with
 * `month` beside it; `downloads_week` returns nothing, verified
 * against advancedsearch + metadata 2026-12-20). Partition bounds
 * keep the minDownloads/maxDownloads names whatever the field.
 */
export function partitionClause(partition, field = 'downloads') {
  const safeField = PARTITION_FIELDS.includes(field) ? field : 'downloads';
  const max = partition.maxDownloads == null ? '*' : partition.maxDownloads;
  return `${safeField}:[${partition.minDownloads} TO ${max}]`;
}

/**
 * One higher-priority exclusion: `type` is the higher-priority type
 * key this type must never duplicate, `clause` is the Solr clause
 * that defines that higher set (negated in this type's query), and
 * field/values let the item sitemap re-check returned docs without
 * parsing Solr. field is 'collection' or 'language'.
 */
function X(type, clause, field, values, minDownloads = null) {
  return Object.freeze({
    type, clause, field, values: Object.freeze([...values]), minDownloads
  });
}

/** Solr NOT clauses for a type's exclusions, in priority order. */
export function disjointClauses(type) {
  return (type?.excludes || []).map((x) => `NOT ${x.clause}`);
}

/**
 * Normalise one type definition: derive estimatedCount (sum of the
 * measured partition counts), files (= partition count; `pages` is a
 * compat alias) and routeSegment ('/book/' → 'book').
 *
 * Catalogue types declare `match` (their own defining clause:
 * { clause, field, values }) and `excludes` (higher-priority sets,
 * see X above); the archive.org `query` is BUILT from those parts —
 * mediatype + match + NOT-exclusions + adult clause — so the query
 * can never drift from the disjointness metadata. Static facet
 * types pass an explicit `query: 'static:<key>'` and no match.
 * `priority` is assigned from array order after SITEMAP_TYPES is
 * built (see below); defineType leaves it 0 until then.
 */
function defineType({ key, label, route, mediatype, query = null, match = null, excludes = [], partitions, staticPaths = null, partitionField = 'downloads' }) {
  // Static facet lists are deduped here as a final guard (taxonomy
  // lists arrive already slug-deduped via taxonomySitemapPaths):
  // partition chunks and estimatedCount are derived from the
  // DEDUPED length, so counts shrink with any collision removed.
  const uniqueStaticPaths = staticPaths ? [...new Set(staticPaths)] : null;
  // Static facet lists auto-chunk into <=9,500-URL files (hard cap):
  // one partition per chunk, so the index lists part=2,3… if a list
  // (e.g. creators) ever outgrows a single file. The declared
  // partitions arg is ignored for static types.
  const effectivePartitions = uniqueStaticPaths
    ? Array.from(
        { length: Math.max(1, Math.ceil(uniqueStaticPaths.length / MAX_PARTITION_COUNT)) },
        (_, i) => P(0, null, Math.min(
          MAX_PARTITION_COUNT, uniqueStaticPaths.length - i * MAX_PARTITION_COUNT)))
    : partitions;
  const frozenPartitions = Object.freeze([...effectivePartitions]);
  const files = frozenPartitions.length;
  const frozenExcludes = Object.freeze([...excludes]);
  const builtQuery = query || [
    `mediatype:${mediatype}`,
    match?.clause,
    // Dedupe: grouped exclusions (filter types) repeat one clause
    // per higher type in excludes[]; the query carries it once.
    ...new Set(frozenExcludes.map((x) => `NOT ${x.clause}`)),
    ADULT_CLAUSE
  ].filter(Boolean).join(' AND ');
  return Object.freeze({
    key,
    label,
    route,
    routeSegment: route.replace(/^\/|\/$/g, ''),
    mediatype,
    partitionField: PARTITION_FIELDS.includes(partitionField) ? partitionField : 'downloads',
    query: builtQuery,
    match: match
      ? Object.freeze({ ...match, values: Object.freeze([...(match.values || [])]) })
      : null,
    excludes: frozenExcludes,
    excludeCollections: Object.freeze(
      frozenExcludes.filter((x) => x.field === 'collection').flatMap((x) => x.values)),
    excludeLanguages: Object.freeze(
      frozenExcludes.filter((x) => x.field === 'language').flatMap((x) => x.values)),
    priority: 0, // stamped from array order below
    partitions: frozenPartitions,
    staticPaths: uniqueStaticPaths ? Object.freeze(uniqueStaticPaths) : null,
    estimatedCount: frozenPartitions.reduce((sum, p) => sum + p.estimatedCount, 0),
    rowsPerPage: ROWS_PER_PARTITION,
    files,
    pages: files
  });
}

const FILTER_SPECS = {
  texts: [
    ['books-lang-pan', 'Books — Language PAN', 'language:pan', 'language', ['pan'], 1000, 547],
    ['books-lang-ori', 'Books — Language ORI', 'language:ori', 'language', ['ori'], 1000, 346],
    ['books-lang-asm', 'Books — Language ASM', 'language:asm', 'language', ['asm'], 1000, 357],
    ['books-lang-tam', 'Books — Language TAM', 'language:tam', 'language', ['tam'], 2000, 1951],
    ['books-lang-tel', 'Books — Language TEL', 'language:tel', 'language', ['tel'], 2000, 2234],
    ['books-lang-mar', 'Books — Language MAR', 'language:mar', 'language', ['mar'], 2000, 1069],
    ['books-lang-guj', 'Books — Language GUJ', 'language:guj', 'language', ['guj'], 2000, 761],
    ['books-lang-kan', 'Books — Language KAN', 'language:kan', 'language', ['kan'], 2000, 973],
    ['books-lang-mal', 'Books — Language MAL', 'language:mal', 'language', ['mal'], 2000, 889],
    ['books-lang-fas', 'Books — Language FAS', 'language:fas', 'language', ['fas'], 1000, 1159],
    ['books-lang-kor', 'Books — Language KOR', 'language:kor', 'language', ['kor'], 1000, 174],
    ['books-lang-hin', 'Books — Language HIN', 'language:hin', 'language', ['hin'], 5000, 4051],
    ['books-lang-urd', 'Books — Language URD', 'language:urd', 'language', ['urd'], 5000, 3832],
    ['books-lang-ara', 'Books — Language ARA', 'language:ara', 'language', ['ara'], 5000, 7442],
    ['books-lang-san', 'Books — Language SAN', 'language:san', 'language', ['san'], 5000, 1745],
    ['books-lang-tur', 'Books — Language TUR', 'language:tur', 'language', ['tur'], 2000, 1270],
    ['books-lang-ind', 'Books — Language IND', 'language:ind', 'language', ['ind'], 2000, 1170],
    ['books-lang-spa', 'Books — Language SPA', 'language:spa', 'language', ['spa'], 10000, 1631],
    ['books-lang-ita', 'Books — Language ITA', 'language:ita', 'language', ['ita'], 10000, 875],
    ['books-lang-por', 'Books — Language POR', 'language:por', 'language', ['por'], 5000, 1606],
    ['books-lang-rus', 'Books — Language RUS', 'language:rus', 'language', ['rus'], 5000, 1015],
    ['books-lang-jpn', 'Books — Language JPN', 'language:jpn', 'language', ['jpn'], 5000, 1257],
    ['books-lang-chi', 'Books — Language CHI', 'language:chi', 'language', ['chi'], 5000, 428],
    ['books-lang-dut', 'Books — Language DUT', 'language:dut', 'language', ['dut'], 5000, 793],
    ['books-lang-swe', 'Books — Language SWE', 'language:swe', 'language', ['swe'], 5000, 607],
    ['books-lang-dan', 'Books — Language DAN', 'language:dan', 'language', ['dan'], 5000, 352],
    ['books-lang-pol', 'Books — Language POL', 'language:pol', 'language', ['pol'], 5000, 575],
    ['books-lang-hun', 'Books — Language HUN', 'language:hun', 'language', ['hun'], 5000, 221],
    ['books-lang-heb', 'Books — Language HEB', 'language:heb', 'language', ['heb'], 5000, 182],
    ['books-lang-ukr', 'Books — Language UKR', 'language:ukr', 'language', ['ukr'], 5000, 231],
    ['books-lang-fre', 'Books — Language FRE', 'language:fre', 'language', ['fre'], 20000, 262],
    ['books-lang-ger', 'Books — Language GER', 'language:ger', 'language', ['ger'], 20000, 181],
    ['books-lang-eng', 'Books — Language ENG', 'language:eng', 'language', ['eng'], 50000, 716],
    ['books-collection-library_of_congress', 'Books — Collection library_of_congress', 'collection:library_of_congress', 'collection', ['library_of_congress'], 10000, 1456],
    ['books-collection-biodiversity', 'Books — Collection biodiversity', 'collection:biodiversity', 'collection', ['biodiversity'], 10000, 1205],
    ['books-collection-smithsonian', 'Books — Collection smithsonian', 'collection:smithsonian', 'collection', ['smithsonian'], 10000, 340],
    ['books-collection-wellcomelibrary', 'Books — Collection wellcomelibrary', 'collection:wellcomelibrary', 'collection', ['wellcomelibrary'], 10000, 105],
    ['books-collection-medicalheritagelibrary', 'Books — Collection medicalheritagelibrary', 'collection:medicalheritagelibrary', 'collection', ['medicalheritagelibrary'], 10000, 357],
    ['books-collection-university_of_illinois_urbana-champaign', 'Books — Collection university_of_illinois_urbana-champaign', 'collection:university_of_illinois_urbana-champaign', 'collection', ['university_of_illinois_urbana-champaign'], 10000, 327],
    ['books-collection-americana', 'Books — Collection americana', 'collection:americana', 'collection', ['americana'], 20000, 4183],
    ['books-collection-toronto', 'Books — Collection toronto', 'collection:toronto', 'collection', ['toronto'], 10000, 6498],
    ['books-creator-nasa', 'Books — Creator NASA', 'creator:(NASA)', 'creator', ['nasa'], 2000, 389],
    ['books-creator-library-of-congress', 'Books — Creator Library of Congress', 'creator:("Library of Congress")', 'creator', ['library', 'of', 'congress'], 5000, 1240],
    ['books-license-pd', 'Books — Public Domain', 'licenseurl:(*publicdomain*)', 'licenseurl', ['publicdomain'], 10000, 3246],
    ['books-license-cc', 'Books — Creative Commons', 'licenseurl:(*creativecommons*)', 'licenseurl', ['creativecommons'], 10000, 2379],
    ['books-year-pre1800', 'Books — Year Before 1800', 'year:[* TO 1799]', 'year', [0, 1799], 10000, 296],
    ['books-year-1800s', 'Books — Year 1800–1899', 'year:[1800 TO 1899]', 'year', [1800, 1899], 20000, 176],
    ['books-year-1900-1929', 'Books — Year 1900–1929', 'year:[1900 TO 1929]', 'year', [1900, 1929], 20000, 306],
    ['books-year-1930-1969', 'Books — Year 1930–1969', 'year:[1930 TO 1969]', 'year', [1930, 1969], 20000, 453],
    ['books-year-1970-1999', 'Books — Year 1970–1999', 'year:[1970 TO 1999]', 'year', [1970, 1999], 20000, 377],
    ['books-year-2000s', 'Books — Year 2000–2026', 'year:[2000 TO 2026]', 'year', [2000, 2026], 20000, 684],
    ['books-format-epub', 'Books — EPUB format', 'format:EPUB', 'format', ['epub'], 50000, 460],
    ['books-format-pdf', 'Books — PDF format', 'format:"Text PDF"', 'format', ['pdf'], 50000, 1332],
  ],
  audio: [
    ['audio-lang-ben', 'Audio — Language BEN', 'language:ben', 'language', ['ben'], 1000, 494],
    ['audio-lang-hin', 'Audio — Language HIN', 'language:hin', 'language', ['hin'], 1000, 882],
    ['audio-lang-urd', 'Audio — Language URD', 'language:urd', 'language', ['urd'], 1000, 577],
    ['audio-lang-ara', 'Audio — Language ARA', 'language:ara', 'language', ['ara'], 10000, 668],
    ['audio-lang-spa', 'Audio — Language SPA', 'language:spa', 'language', ['spa'], 10000, 1745],
    ['audio-lang-eng', 'Audio — Language ENG', 'language:eng', 'language', ['eng'], 50000, 308],
    ['audio-collection-oldtimeradio', 'Audio — Collection oldtimeradio', 'collection:oldtimeradio', 'collection', ['oldtimeradio'], 10000, 922],
    ['audio-collection-audio_music', 'Audio — Collection audio_music', 'collection:audio_music', 'collection', ['audio_music'], 10000, 866],
    ['audio-collection-audio_islamic', 'Audio — Collection audio_islamic', 'collection:audio_islamic', 'collection', ['audio_islamic'], 10000, 4436],
    ['audio-collection-audio_religion', 'Audio — Collection audio_religion', 'collection:audio_religion', 'collection', ['audio_religion'], 10000, 1358],
    ['audio-collection-radioprograms', 'Audio — Collection radioprograms', 'collection:radioprograms', 'collection', ['radioprograms'], 10000, 1535],
    ['audio-collection-netlabels', 'Audio — Collection netlabels', 'collection:netlabels', 'collection', ['netlabels'], 10000, 4023],
    ['audio-collection-podcasts', 'Audio — Collection podcasts', 'collection:podcasts', 'collection', ['podcasts'], 50000, 571],
    ['audio-collection-opensource_audio', 'Audio — Collection opensource_audio', 'collection:opensource_audio', 'collection', ['opensource_audio'], 100000, 3728],
    ['audio-license-pd', 'Audio — Public Domain', 'licenseurl:(*publicdomain*)', 'licenseurl', ['publicdomain'], 10000, 1551],
    ['audio-license-cc', 'Audio — Creative Commons', 'licenseurl:(*creativecommons*)', 'licenseurl', ['creativecommons'], 10000, 7006],
    ['audio-year-pre1950', 'Audio — Year Before 1950', 'year:[* TO 1949]', 'year', [0, 1949], 2000, 2315],
    ['audio-year-1950-1999', 'Audio — Year 1950–1999', 'year:[1950 TO 1999]', 'year', [1950, 1999], 10000, 312],
    ['audio-year-2000s', 'Audio — Year 2000–2026', 'year:[2000 TO 2026]', 'year', [2000, 2026], 10000, 3985],
    ['audio-format-flac', 'Audio — FLAC format', 'format:FLAC', 'format', ['flac'], 10000, 414],
    ['audio-format-ogg', 'Audio — Ogg Vorbis format', 'format:"Ogg Vorbis"', 'format', ['vorbis'], 50000, 3591],
    ['audio-format-mp3', 'Audio — MP3 format', 'format:MP3', 'format', ['mp3'], 50000, 2092],
  ],
  movies: [
    ['video-lang-ben', 'Video — Language BEN', 'language:ben', 'language', ['ben'], 1000, 302],
    ['video-lang-hin', 'Video — Language HIN', 'language:hin', 'language', ['hin'], 1000, 975],
    ['video-lang-urd', 'Video — Language URD', 'language:urd', 'language', ['urd'], 1000, 215],
    ['video-lang-spa', 'Video — Language SPA', 'language:spa', 'language', ['spa'], 10000, 548],
    ['video-lang-eng', 'Video — Language ENG', 'language:eng', 'language', ['eng'], 50000, 437],
    ['video-collection-animationandcartoons', 'Video — Collection animationandcartoons', 'collection:animationandcartoons', 'collection', ['animationandcartoons'], 5000, 835],
    ['video-collection-prelinger', 'Video — Collection prelinger', 'collection:prelinger', 'collection', ['prelinger'], 5000, 1193],
    ['video-collection-classic_tv', 'Video — Collection classic_tv', 'collection:classic_tv', 'collection', ['classic_tv'], 5000, 1735],
    ['video-collection-television', 'Video — Collection television', 'collection:television', 'collection', ['television'], 10000, 1528],
    ['video-collection-newsandpublicaffairs', 'Video — Collection newsandpublicaffairs', 'collection:newsandpublicaffairs', 'collection', ['newsandpublicaffairs'], 10000, 1242],
    ['video-collection-artsandmusicvideos', 'Video — Collection artsandmusicvideos', 'collection:artsandmusicvideos', 'collection', ['artsandmusicvideos'], 10000, 6302],
    ['video-collection-moviesandfilms', 'Video — Collection moviesandfilms', 'collection:moviesandfilms', 'collection', ['moviesandfilms'], 10000, 1047],
    ['video-collection-opensource_movies', 'Video — Collection opensource_movies', 'collection:opensource_movies', 'collection', ['opensource_movies'], 50000, 3163],
    ['video-creator-nasa', 'Video — Creator NASA', 'creator:(NASA)', 'creator', ['nasa'], 2000, 402],
    ['video-license-pd', 'Video — Public Domain', 'licenseurl:(*publicdomain*)', 'licenseurl', ['publicdomain'], 5000, 6041],
    ['video-license-cc', 'Video — Creative Commons', 'licenseurl:(*creativecommons*)', 'licenseurl', ['creativecommons'], 5000, 7556],
    ['video-year-pre1950', 'Video — Year Before 1950', 'year:[* TO 1949]', 'year', [0, 1949], 2000, 3120],
    ['video-year-1950-1999', 'Video — Year 1950–1999', 'year:[1950 TO 1999]', 'year', [1950, 1999], 10000, 1550],
    ['video-year-2000s', 'Video — Year 2000–2026', 'year:[2000 TO 2026]', 'year', [2000, 2026], 10000, 4286],
    ['video-format-matroska', 'Video — Matroska format', 'format:Matroska', 'format', ['matroska'], 10000, 1915],
    ['video-format-webm', 'Video — WebM format', 'format:WebM', 'format', ['webm'], 5000, 742],
    ['video-format-h264', 'Video — H.264 format', 'format:h.264', 'format', ['264'], 20000, 3792],
  ],
  image: [
    ['images-lang-ben', 'Images — Language BEN', 'language:ben', 'language', ['ben'], 100, 160],
    ['images-collection-nasa', 'Images — Collection nasa', 'collection:nasa', 'collection', ['nasa'], 1000, 1478],
    ['images-collection-brooklynmuseum', 'Images — Collection brooklynmuseum', 'collection:brooklynmuseum', 'collection', ['brooklynmuseum'], 500, 638],
    ['images-collection-logoarchive', 'Images — Collection logoarchive', 'collection:logoarchive', 'collection', ['logoarchive'], 1000, 1819],
    ['images-collection-flickrcommons', 'Images — Collection flickrcommons', 'collection:flickrcommons', 'collection', ['flickrcommons'], 500, 302],
    ['images-collection-opensource_image', 'Images — Collection opensource_image', 'collection:opensource_image', 'collection', ['opensource_image'], 20000, 6021],
    ['images-license-pd', 'Images — Public Domain', 'licenseurl:(*publicdomain*)', 'licenseurl', ['publicdomain'], 5000, 1711],
    ['images-license-cc', 'Images — Creative Commons', 'licenseurl:(*creativecommons*)', 'licenseurl', ['creativecommons'], 5000, 1831],
    ['images-year-pre1950', 'Images — Year Before 1950', 'year:[* TO 1949]', 'year', [0, 1949], 5000, 168],
    ['images-year-1950-1999', 'Images — Year 1950–1999', 'year:[1950 TO 1999]', 'year', [1950, 1999], 10000, 232],
    ['images-year-2000s', 'Images — Year 2000–2026', 'year:[2000 TO 2026]', 'year', [2000, 2026], 10000, 3159],
    ['images-format-tiff', 'Images — TIFF format', 'format:TIFF', 'format', ['tiff'], 5000, 332],
    ['images-format-png', 'Images — PNG format', 'format:PNG', 'format', ['png'], 10000, 3669],
    ['images-format-jpeg', 'Images — JPEG format', 'format:JPEG', 'format', ['jpeg'], 10000, 4145],
  ],
  software: [
    ['software-collection-open_source_software', 'Software — Collection open_source_software', 'collection:open_source_software', 'collection', ['open_source_software'], 10000, 2143],
    ['software-collection-emulation', 'Software — Collection emulation', 'collection:emulation', 'collection', ['emulation'], 5000, 1232],
    ['software-collection-classicpcgames', 'Software — Collection classicpcgames', 'collection:classicpcgames', 'collection', ['classicpcgames'], 5000, 966],
    ['software-collection-consolelivingroom', 'Software — Collection consolelivingroom', 'collection:consolelivingroom', 'collection', ['consolelivingroom'], 2000, 725],
    ['software-collection-internetarcade', 'Software — Collection internetarcade', 'collection:internetarcade', 'collection', ['internetarcade'], 1000, 658],
    ['software-license-pd', 'Software — Public Domain', 'licenseurl:(*publicdomain*)', 'licenseurl', ['publicdomain'], 5000, 868],
    ['software-license-cc', 'Software — Creative Commons', 'licenseurl:(*creativecommons*)', 'licenseurl', ['creativecommons'], 5000, 424],
    ['software-year-1950-1999', 'Software — Year 1950–1999', 'year:[1950 TO 1999]', 'year', [1950, 1999], 10000, 622],
    ['software-year-2000s', 'Software — Year 2000–2026', 'year:[2000 TO 2026]', 'year', [2000, 2026], 10000, 2128],
    ['software-format-zip', 'Software — ZIP format', 'format:ZIP', 'format', ['zip'], 10000, 618],
    ['software-format-iso', 'Software — ISO format', 'format:ISO', 'format', ['iso'], 10000, 668],
  ],
};

/**
 * ── Per-filter residual types (2026-12-20, specialist 6) ──
 * User rule: EACH filter gets its OWN sitemap file(s), no duplicate
 * item link across any sitemap. Below the all-time + weekly filters
 * sit 122 single-filter types — language / collection / creator /
 * license / year-range / format, per mediatype — each owning exactly
 * one file (?type=<key>&part=1; every measured count ≤7,442, under
 * the 9,500 cap). Priority order within a mediatype is the table
 * order: language → collection → creator → license (public-domain
 * before CC: PD licenseurls live under creativecommons.org, so CC
 * first would swallow them) → year ranges → format.
 *
 * Disjointness is exact, not approximate: a type excludes the
 * all-time sets, the weekly set (NOT week:[100 TO *] — a trending
 * item is already listed by its weekly file), and every earlier
 * same-mediatype filter at ITS downloads floor:
 * NOT (<earlier clause> AND downloads:[<floor> TO *]). Simple
 * language/collection clauses sharing a floor are grouped into one
 * NOT (language:(pan OR ori) AND downloads:[1000 TO *]) so the Solr
 * query stays short (archive.org rejects very long queries with
 * UNSUPPORTED_VALUE — verified 2026-12-20); grouping changes
 * nothing semantically. defineType dedupes the repeated grouped
 * clause when building the query, while excludes[] keeps one entry
 * per higher type for disjointConfigProblems() + the doc re-check.
 *
 * Floors are proven-downloads thresholds (regional languages and
 * curated collections lower, world languages / generic axes
 * higher) so each file is a useful head slice, not the junk tail:
 * measured 2026-12-20 against advancedsearch WITH adult clause +
 * all exclusions, 122 types ≈195,733 URLs. Rejected as not useful
 * or not disjoint (see report): inlibrary (lending/copyright),
 * folkscanomy/folksoundomy/opensource_* tails below the floors,
 * per-creator files beyond NASA/Library of Congress (5,000 creator
 * facet pages already own that axis), DAISY/handheld/classic_cartoons
 * residual ≤26 items after higher filters, fra/deu/zho language
 * codes (archive.org uses fre/ger/chi — those are the types below).
 * Spec row: [key, label, matchClause, field, values, floor, count].
 */
const FILTER_ROUTES = {
  texts: '/book/', audio: '/audio/', movies: '/watch/',
  image: '/image/', software: '/software/'
};
// Higher-priority sets every filter type must exclude, per mediatype.
const FILTER_HIGHER = {
  texts: [
    X('books', 'collection:gutenberg', 'collection', ['gutenberg']),
    X('bengali', 'language:ben', 'language', ['ben']),
    X('popular', '(collection:opensource AND downloads:[1000 TO *])',
      'collection', ['opensource'], 1000),
    X('weekly-books', 'week:[100 TO *]', 'week', [100])
  ],
  audio: [
    X('audio', 'collection:librivoxaudio', 'collection', ['librivoxaudio']),
    X('audiobooks', 'collection:audio_bookspoetry', 'collection', ['audio_bookspoetry']),
    X('weekly-audio', 'week:[100 TO *]', 'week', [100])
  ],
  movies: [
    X('video', 'collection:feature_films', 'collection', ['feature_films']),
    X('weekly-video', 'week:[100 TO *]', 'week', [100])
  ],
  image: [
    X('images', 'collection:metropolitanmuseumofart-gallery',
      'collection', ['metropolitanmuseumofart-gallery']),
    X('weekly-images', 'week:[100 TO *]', 'week', [100])
  ],
  software: [
    X('software', '(collection:softwarelibrary AND downloads:[1000 TO *])',
      'collection', ['softwarelibrary'], 1000),
    X('weekly-software', 'week:[100 TO *]', 'week', [100])
  ]
};

function buildFilterTypes() {
  const types = [];
  for (const [mediatype, specs] of Object.entries(FILTER_SPECS)) {
    const earlier = []; // [key, clause, field, values, floor]
    for (const [key, label, clause, field, values, floor, count] of specs) {
      // Grouped exact-exclusion clause per earlier filter.
      const groups = new Map();
      for (const [, eClause, eField, eValues, eFloor] of earlier) {
        if (eField !== 'language' && eField !== 'collection') continue;
        const gk = `${eField}|${eFloor}`;
        if (!groups.has(gk)) groups.set(gk, []);
        groups.get(gk).push(eValues[0]);
      }
      const groupedClause = (eField, eFloor) =>
        `(${eField}:(${groups.get(`${eField}|${eFloor}`).join(' OR ')})` +
        ` AND downloads:[${eFloor} TO *])`;
      const excludes = [
        ...FILTER_HIGHER[mediatype],
        ...earlier.map(([eKey, eClause, eField, eValues, eFloor]) => X(
          eKey,
          (eField === 'language' || eField === 'collection')
            ? groupedClause(eField, eFloor)
            : `(${eClause} AND downloads:[${eFloor} TO *])`,
          eField, eValues, eFloor))
      ];
      types.push(defineType({
        key, label, route: FILTER_ROUTES[mediatype], mediatype,
        match: { clause, field, values },
        excludes,
        partitions: [P(floor, null, count)]
      }));
      earlier.push([key, clause, field, values, floor]);
    }
  }
  return types;
}
const FILTER_TYPES = buildFilterTypes();

/**
 * Static taxonomy facet paths — clean slugs only (plus the
 * approved percent-encoded native-script creator/publisher
 * slugs), deduped after slugify (see taxonomySitemapPaths).
 * Lengths here, NOT the raw
 * source-list lengths, are the counts the static types below
 * declare: slug collisions and empty-slug values have already
 * been removed. No uploader list exists, so no uploader type is
 * declared and no /uploader/ URL is emitted.
 */
const CREATOR_PATHS = taxonomySitemapPaths('creator', CREATOR_NAMES);
const TAG_PATHS = taxonomySitemapPaths('tag', POPULAR_TAGS.map((t) => t.name));
const COLLECTION_PATHS = taxonomySitemapPaths(
  'collection', POPULAR_ARCHIVE_COLLECTIONS.map((c) => c.id || c.name));
const LANGUAGE_PATHS = taxonomySitemapPaths('language',
  ['Hindi', 'English', 'Urdu', 'Arabic', 'Spanish', 'French', 'German',
    'Portuguese', 'Russian', 'Tamil', 'Telugu', 'Marathi', 'Gujarati',
    'Punjabi', 'Kannada', 'Malayalam', 'Odia', 'Assamese', 'Sanskrit',
    'Persian', 'Turkish', 'Indonesian', 'Italian', 'Japanese', 'Korean',
    'Chinese']); // name slugs: /language/english (Bengali = /bengali hub)
const YEAR_PATHS = taxonomySitemapPaths('year', [
  ...Array.from({ length: 227 }, (_, i) => String(1800 + i)),
  ...Array.from({ length: 23 }, (_, i) => `${1800 + i * 10}s`)
]);
const PUBLISHER_PATHS = taxonomySitemapPaths('publisher', PUBLISHER_NAMES);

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
const TYPE_DEFS = [
  defineType({
    key: 'books',
    label: 'Books (Project Gutenberg)',
    route: '/book/',
    mediatype: 'texts',
    match: { clause: 'collection:gutenberg', field: 'collection', values: ['gutenberg'] },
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
    match: { clause: 'language:ben', field: 'language', values: ['ben'] },
    // Gutenberg Bengali texts already live in books (priority 1).
    excludes: [X('books', 'collection:gutenberg', 'collection', ['gutenberg'])],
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
    match: { clause: 'collection:librivoxaudio', field: 'collection', values: ['librivoxaudio'] },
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
    match: { clause: 'collection:audio_bookspoetry', field: 'collection', values: ['audio_bookspoetry'] },
    excludes: [X('audio', 'collection:librivoxaudio', 'collection', ['librivoxaudio'])],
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
    match: { clause: 'collection:feature_films', field: 'collection', values: ['feature_films'] },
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
    match: { clause: 'collection:metropolitanmuseumofart-gallery', field: 'collection', values: ['metropolitanmuseumofart-gallery'] },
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
    match: { clause: 'collection:opensource', field: 'collection', values: ['opensource'] },
    // Residual texts filter: Gutenberg items live in books and
    // Bengali items in bengali — never list them here as well.
    excludes: [
      X('books', 'collection:gutenberg', 'collection', ['gutenberg']),
      X('bengali', 'language:ben', 'language', ['ben'])
    ],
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
    match: { clause: 'collection:softwarelibrary', field: 'collection', values: ['softwarelibrary'] },
    partitions: [
      P(2000, null, 7125), P(1000, 1999, 8560)
    ]
  }),
  // ── Weekly-popular residual filters (2026-12-20, specialist 5) ──
  // One filter per mediatype, each with its OWN sitemap file(s)
  // (?type=weekly-<x>&part=<n>), partitioned by archive.org `week`
  // (downloads in the last week; `downloads_week` does not exist).
  // Threshold week>=100 = genuinely trending this week. They sit
  // BELOW every all-time filter in priority and exclude every
  // higher same-mediatype set, so they only surface trending items
  // the all-time catalogue does not already list — no item link is
  // ever duplicated between a weekly and an all-time file (or
  // between weekly files: mediatypes/routes differ, week bands are
  // contiguous). Counts measured 2026-12-20 against advancedsearch
  // WITH the adult clause + exclusions (item_size/admin filters at
  // runtime only lower them); bands keep headroom under the 9,500
  // cap because weekly counts move — a band that outgrows it lists
  // its top 9,500 by week (sort follows partitionField), never an
  // error. Safe Mode's license clause applies as for every type.
  defineType({
    key: 'weekly-books',
    label: 'Weekly Popular Books (100+ downloads this week)',
    route: '/book/', mediatype: 'texts', partitionField: 'week',
    match: { clause: 'week:[100 TO *]', field: 'week', values: [100] },
    excludes: [
      X('books', 'collection:gutenberg', 'collection', ['gutenberg']),
      X('bengali', 'language:ben', 'language', ['ben']),
      X('popular', '(collection:opensource AND downloads:[1000 TO *])',
        'collection', ['opensource'], 1000)
    ],
    partitions: [
      P(400, null, 6754), P(250, 399, 6182), P(175, 249, 7915),
      P(140, 174, 7101), P(120, 139, 6305), P(110, 119, 4034),
      P(100, 109, 5249)
    ]
  }),
  defineType({
    key: 'weekly-audio',
    label: 'Weekly Popular Audio (100+ downloads this week)',
    route: '/audio/', mediatype: 'audio', partitionField: 'week',
    match: { clause: 'week:[100 TO *]', field: 'week', values: [100] },
    excludes: [
      X('audio', 'collection:librivoxaudio', 'collection', ['librivoxaudio']),
      X('audiobooks', 'collection:audio_bookspoetry', 'collection', ['audio_bookspoetry'])
    ],
    partitions: [
      P(250, null, 6510), P(150, 249, 6161), P(120, 149, 4461),
      P(100, 119, 4659)
    ]
  }),
  defineType({
    key: 'weekly-video',
    label: 'Weekly Popular Films (100+ downloads this week)',
    route: '/watch/', mediatype: 'movies', partitionField: 'week',
    match: { clause: 'week:[100 TO *]', field: 'week', values: [100] },
    excludes: [
      X('video', 'collection:feature_films', 'collection', ['feature_films'])
    ],
    partitions: [
      P(500, null, 8894), P(250, 499, 5367), P(175, 249, 4742),
      P(120, 174, 7270), P(100, 119, 5030)
    ]
  }),
  defineType({
    key: 'weekly-images',
    label: 'Weekly Popular Images (100+ downloads this week)',
    route: '/image/', mediatype: 'image', partitionField: 'week',
    match: { clause: 'week:[100 TO *]', field: 'week', values: [100] },
    excludes: [
      X('images', 'collection:metropolitanmuseumofart-gallery',
        'collection', ['metropolitanmuseumofart-gallery'])
    ],
    partitions: [P(175, null, 5864), P(100, 174, 3164)]
  }),
  defineType({
    key: 'weekly-software',
    label: 'Weekly Popular Software (100+ downloads this week)',
    route: '/software/', mediatype: 'software', partitionField: 'week',
    match: { clause: 'week:[100 TO *]', field: 'week', values: [100] },
    excludes: [
      X('software', '(collection:softwarelibrary AND downloads:[1000 TO *])',
        'collection', ['softwarelibrary'], 1000)
    ],
    partitions: [P(250, null, 4689), P(100, 249, 5692)]
  }),
  ...FILTER_TYPES,
  // ── Static facet types (2026-12-19): single-page-per-entity routes.
  // No archive.org fetch: URLs come from measured static lists
  // (_creators.js / _tags.js / _publishers.js) or fixed ranges,
  // slugified + deduped above (CREATOR_PATHS &c.) — counts are the
  // deduped slug counts, never the raw list lengths, and no path
  // carries %2C/%20 (non-Latin creator/publisher paths carry the
  // percent-encoded native hyphen slug instead). Safe Mode:
  // creators/tags/collections bot SEO
  // is generic-only, so the item sitemap serves hub fallback for
  // them in Safe Mode.
  defineType({
    key: 'creators', label: 'Creators', route: '/creator/', mediatype: '',
    query: 'static:creators', partitions: [P(0, null, CREATOR_PATHS.length)],
    staticPaths: CREATOR_PATHS
  }),
  defineType({
    key: 'tags', label: 'Tags / Subjects', route: '/tag/', mediatype: '',
    query: 'static:tags', partitions: [P(0, null, TAG_PATHS.length)],
    staticPaths: TAG_PATHS
  }),
  defineType({
    key: 'collections', label: 'Archive Collections', route: '/archive-collection/', mediatype: '',
    query: 'static:collections', partitions: [P(0, null, COLLECTION_PATHS.length)],
    staticPaths: COLLECTION_PATHS
  }),
  defineType({
    // No '/bengali' here: that hub URL already lives in the static
    // sitemap.xml — repeating it would duplicate a link across files.
    key: 'languages', label: 'Languages', route: '/language/', mediatype: '',
    query: 'static:languages', partitions: [P(0, null, LANGUAGE_PATHS.length)],
    staticPaths: LANGUAGE_PATHS
  }),
  defineType({
    key: 'years', label: 'Years & Decades', route: '/year/', mediatype: '',
    query: 'static:years', partitions: [P(0, null, YEAR_PATHS.length)],
    staticPaths: YEAR_PATHS
  }),
  defineType({
    key: 'publishers', label: 'Publishers', route: '/publisher/', mediatype: '',
    query: 'static:publishers', partitions: [P(0, null, PUBLISHER_PATHS.length)],
    staticPaths: PUBLISHER_PATHS
  })
];

/**
 * All sitemap filter types in PRIORITY ORDER (array order above):
 * each owns its own sitemap file(s) — ?type=<key>&part=1..files —
 * and lower-priority types exclude higher-priority sets (see the
 * disjointness note at the top), so no item link is ever listed by
 * two filters. `priority` is 1-based array position.
 */
export const SITEMAP_TYPES = Object.freeze(
  TYPE_DEFS.map((type, i) => Object.freeze({ ...type, priority: i + 1 })));

/** Filter keys in priority order (highest first). */
export const SITEMAP_PRIORITY = Object.freeze(SITEMAP_TYPES.map((t) => t.key));

const TYPES_BY_KEY = new Map(SITEMAP_TYPES.map((type) => [type.key, type]));

/** Look up a type definition by key; undefined for unknown keys. */
export function getSitemapType(key) {
  return TYPES_BY_KEY.get(String(key || '').toLowerCase());
}

/* ── disjointness: doc-level re-check + config proof ─────────────── */

// archive.org language values are messy ('ben', 'Bengali', 'bn', …);
// the Solr clause language:ben is the primary filter, this alias
// expansion only hardens the doc-level re-check below.
const LANGUAGE_ALIASES = { ben: ['ben', 'bn', 'bengali', 'bangla'] };

function docTokens(value) {
  const raw = Array.isArray(value) ? value : [value];
  return raw.flatMap((v) => String(v ?? '').toLowerCase().split(/[^a-z0-9_-]+/))
    .filter(Boolean);
}

function fieldMatches(doc, field, values) {
  // Numeric threshold fields (week/month/downloads): match = value
  // at or above the declared floor. Missing value never matches.
  if (PARTITION_FIELDS.includes(field)) {
    const value = Number(doc?.[field]);
    const floor = Number(values?.[0]);
    return Number.isFinite(value) && Number.isFinite(floor) && value >= floor;
  }
  if (field === 'year') {
    const year = Number(doc?.year);
    return Number.isFinite(year) && year >= Number(values?.[0] ?? 0)
      && year <= Number(values?.[1] ?? 9999);
  }
  const wanted = new Set((values || []).flatMap((v) =>
    field === 'language' ? (LANGUAGE_ALIASES[v] || [v]) : [String(v).toLowerCase()]));
  if (!wanted.size) return false;
  // Generic token match on the named doc field (language, collection,
  // creator, licenseurl, format, …); missing field fails open.
  const tokens = docTokens(doc?.[field]);
  return tokens.some((t) => wanted.has(t));
}

/**
 * True when a returned archive.org doc belongs to a HIGHER-priority
 * filter than `type` (per its excludes metadata) and therefore must
 * NOT be listed in this type's file — it is already listed in the
 * higher filter's own file(s). Fail-open on missing doc fields:
 * the NOT clause in the query is the primary defence, this is the
 * belt-and-braces re-check (needs fl[]=collection,language).
 */
export function belongsToHigherPriorityType(type, doc) {
  return (type?.excludes || []).some((x) => {
    if (!fieldMatches(doc, x.field, x.values)) return false;
    // Thresholded higher set (popular/software: collection AND
    // downloads>=1000): below the threshold the doc is NOT in the
    // higher file, so the residual (weekly) filter may list it.
    if (x.minDownloads != null) {
      const downloads = Number(doc?.downloads);
      if (Number.isFinite(downloads) && downloads < x.minDownloads) return false;
    }
    return true;
  });
}

/**
 * Catalogue membership of one doc in one type, from metadata only
 * (mediatype + match clause + exclusions + downloads threshold from
 * the lowest partition). Adult/Safe/admin filters are query-time
 * concerns and are not modelled here. Missing doc fields fail open
 * except the match clause itself, which must positively match.
 */
export function docMatchesSitemapType(type, doc) {
  if (!type?.match || !doc) return false;
  const mediatype = String(doc.mediatype || '').toLowerCase();
  if (mediatype && type.mediatype && mediatype !== type.mediatype) return false;
  if (!fieldMatches(doc, type.match.field, type.match.values)) return false;
  if (belongsToHigherPriorityType(type, doc)) return false;
  const thresholdField = PARTITION_FIELDS.includes(type.partitionField)
    ? type.partitionField : 'downloads';
  const thresholdValue = Number(doc[thresholdField]);
  if (Number.isFinite(thresholdValue) && type.partitions?.length) {
    const floor = Math.min(...type.partitions.map((p) => p.minDownloads));
    if (thresholdValue < floor) return false;
  }
  return true;
}

/** Every catalogue type a doc belongs to — must be 0 or 1 (disjoint). */
export function matchingSitemapTypes(doc, types = SITEMAP_TYPES) {
  return types.filter((t) => docMatchesSitemapType(t, doc)).map((t) => t.key);
}

/** The single owning filter key for a doc, or null if in no sitemap. */
export function classifySitemapDoc(doc, types = SITEMAP_TYPES) {
  return matchingSitemapTypes(doc, types)[0] ?? null;
}

/**
 * Machine-check the disjoint-own-file invariants; returns a list of
 * problems ([] = proof holds for this config):
 *  - priorities are 1..n in array order, keys unique;
 *  - every catalogue type excludes EVERY higher-priority type with
 *    the same mediatype (the only ones that could emit the same
 *    typed item URL), and its query really carries each NOT clause;
 *  - partitions per type are contiguous, non-overlapping ranges;
 *  - staticPaths are globally unique across facet types and never
 *    repeat a hub path owned by the static sitemap.xml;
 *  - each type owns ≥1 file and no two types share a file URL.
 */
export function disjointConfigProblems(types = SITEMAP_TYPES) {
  const problems = [];
  const seenKeys = new Set();
  const seenFiles = new Set();
  const seenStatic = new Set();
  types.forEach((type, i) => {
    if (seenKeys.has(type.key)) problems.push(`duplicate type key ${type.key}`);
    seenKeys.add(type.key);
    if (type.priority !== i + 1) {
      problems.push(`${type.key}: priority ${type.priority} != ${i + 1}`);
    }
    if (!type.partitions?.length) problems.push(`${type.key}: owns no sitemap file`);
    for (let part = 1; part <= (type.partitions?.length || 0); part += 1) {
      const url = pagedSitemapUrl(type, part);
      if (seenFiles.has(url)) problems.push(`shared sitemap file ${url}`);
      seenFiles.add(url);
    }
    (type.partitions || []).forEach((p, j, arr) => {
      if (p.estimatedCount > MAX_PARTITION_COUNT) {
        problems.push(`${type.key}: partition ${j + 1} estimated ${p.estimatedCount} > ${MAX_PARTITION_COUNT} cap`);
      }
      // Static facet partitions are list chunks, not downloads
      // ranges — contiguity applies to catalogue types only.
      if (!type.staticPaths && j > 0 && arr[j - 1].minDownloads !== p.maxDownloads + 1) {
        problems.push(`${type.key}: partition ${j + 1} range overlaps/gaps`);
      }
    });
    if (type.staticPaths
      && (type.partitions || []).reduce((sum, p) => sum + p.estimatedCount, 0)
        !== type.staticPaths.length) {
      problems.push(`${type.key}: static chunks do not cover staticPaths`);
    }
    if (type.staticPaths && type.estimatedCount !== type.staticPaths.length) {
      problems.push(`${type.key}: estimatedCount ${type.estimatedCount}`
        + ` != deduped staticPaths ${type.staticPaths.length}`);
    }
    for (const path of type.staticPaths || []) {
      if (seenStatic.has(path)) problems.push(`duplicate static path ${path}`);
      seenStatic.add(path);
      // Taxonomy paths are clean slugs only: a %2C/%20 (or raw
      // comma/space/native bytes) means a raw value leaked past
      // taxonomySlug. Sole exception: a creator/publisher path
      // whose segment is the approved percent-encoded native
      // hyphen slug (isNativeScriptSitemapSlug) — inserted as-is,
      // never re-encoded, so %2520 double-encoding still flags.
      const segment = String(path).split('/').filter(Boolean).pop() || '';
      const nativeOk = (path.startsWith('/creator/')
        || path.startsWith('/publisher/'))
        && isNativeScriptSitemapSlug(segment);
      if (!nativeOk
        && (/%|[\s,]|[^\x00-\x7F]/.test(path))) {
        problems.push(`${type.key}: dirty taxonomy path ${path}`);
      }
    }
    if (type.partitionField && !PARTITION_FIELDS.includes(type.partitionField)) {
      problems.push(`${type.key}: unknown partitionField ${type.partitionField}`);
    }
    if (type.match) {
      if (!type.query.includes(type.match.clause)) {
        problems.push(`${type.key} query missing match clause ${type.match.clause}`);
      }
      for (const higher of types.slice(0, i)) {
        if (!higher.match || higher.mediatype !== type.mediatype) continue;
        const exclusion = (type.excludes || []).find((x) => x.type === higher.key);
        if (!exclusion) {
          problems.push(`${type.key} does not exclude higher-priority ${higher.key}`);
        } else if (!type.query.includes(`NOT ${exclusion.clause}`)) {
          problems.push(`${type.key} query missing NOT ${exclusion.clause}`);
        }
      }
    }
  });
  // Hub paths owned by the static sitemap.xml (web-app/sitemap.xml).
  for (const hub of ['/', '/books', '/audio', '/video', '/images', '/software', '/bengali']) {
    if (seenStatic.has(hub)) problems.push(`static path ${hub} duplicates static sitemap.xml`);
  }
  return problems;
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
  if (resolved) parts.push(partitionClause(resolved, type.partitionField));
  if (safeMode) parts.push(SAFE_LICENSE_CLAUSE);
  return parts.join(' AND ');
}

/** Absolute URL of one partition sitemap, as listed in the index. */
export function pagedSitemapUrl(type, part) {
  return `${SITE}/sitemap-items.xml?type=${encodeURIComponent(type.key)}&part=${part}`;
}
export const partitionSitemapUrl = pagedSitemapUrl;

/**
 * Canonical item URL for an identifier under a type's typed route.
 * The segment is the ORIGINAL archive.org identifier, unchanged —
 * item URLs are never slugified (only taxonomy URLs are slugs).
 * encodeURIComponent is a no-op for valid identifiers
 * ([A-Za-z0-9._-]) and only guards against a malformed one.
 */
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
