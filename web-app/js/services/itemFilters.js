/**
 * LibraVault — useless-item filter engine (client side, pure).
 *
 * Two layers keep junk archive.org items out of search / hub / home
 * shelves WITHOUT ever creating a dead end: a filtered item still
 * opens normally when a visitor goes straight to /item/<id> (or the
 * typed /book/ /audio/ /watch/ /image/ route) — filtering only
 * removes it from discovery surfaces.
 *
 *   AUTOMATIC (always on, no settings):
 *     • mediatype allowlist in archiveApi.searchArchive() — web /
 *       data / collection / etree items never enter default search.
 *     • adult clause (archiveApi, settings.adultFilter).
 *     • zero-file guard below: a movies/audio item whose total
 *       item_size is a few KB holds only *_meta.xml stubs — there is
 *       nothing to play (e.g. HisNewJobCharlesChaplin-1915: 20,829
 *       bytes, 4.5M downloads, no film file). Verified 2026-12-19:
 *       only 31 of 30,717 feature_films are under 100 KB and the
 *       sampled ones are all empty stubs.
 *
 *   MANUAL (admin, Developer tab — specialist D owns that UI):
 *     settings/site.filters in Firestore (demo mode: localStorage),
 *     read through dataService.getSettings().filters:
 *       {
 *         blockIdentifiers:    ['some-junk-id', ...],
 *         blockCollections:    ['spam_collection', ...],
 *         featuredIdentifiers: ['great-film-id', ...],  // allowlist
 *         minDownloads: 0   // 0 = off; browse surfaces + sitemap only
 *       }
 *     Featured is an ALLOWLIST: a featured item is never blocked and
 *     never dropped by minDownloads / the zero-file guard, and it is
 *     pinned ahead of other results on the page it appears on (and
 *     into the home hero — see explorePage.js).
 *     minDownloads deliberately does NOT apply to keyword search: a
 *     visitor searching an obscure title by name must still find it.
 *     archiveApi applies it only to browse queries (empty / *:* /
 *     collection:…); the sitemap applies it as a Solr clause via
 *     functions/_itemFilters.js downloadsClause().
 *
 * This module imports nothing and touches no browser API, so node
 * tests (tests/item-filters-test.mjs) exercise it directly.
 * functions/_itemFilters.js is the server-side mirror of the shape +
 * sanitize/match rules — keep the two in sync.
 */

/** Max entries kept per list (a runaway paste can never bloat settings). */
export const ITEM_FILTER_LIST_MAX = 500;
/** Sanity ceiling for minDownloads. */
export const ITEM_FILTER_MAX_MIN_DOWNLOADS = 100_000_000;

/** The empty/default filter shape. Always return clones, never this. */
export const DEFAULT_ITEM_FILTERS = Object.freeze({
  blockIdentifiers: Object.freeze([]),
  blockCollections: Object.freeze([]),
  featuredIdentifiers: Object.freeze([]),
  minDownloads: 0
});

/*
 * archive.org identifiers / collection ids: start alphanumeric, then
 * letters, digits, dot, underscore, hyphen. Anything else (spaces,
 * slashes, Solr syntax) is dropped during sanitize so a stored value
 * can never break a query or a URL.
 */
const IDENTIFIER_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/;

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Clean one identifier list. Accepts an array, or a string split on
 * commas / whitespace / newlines (so a Developer-tab textarea can be
 * saved as-is). Trims, drops invalid entries, dedupes
 * case-insensitively keeping the first-seen casing (archive.org ids
 * are case-sensitive; the admin's casing is what featured fetching
 * needs), and caps the length. Never throws.
 */
export function sanitizeIdentifierList(raw) {
  const entries = Array.isArray(raw)
    ? raw
    : (typeof raw === 'string' ? raw.split(/[\s,]+/) : []);
  const seen = new Set();
  const out = [];
  for (const entry of entries) {
    if (typeof entry !== 'string') continue;
    const id = entry.trim();
    if (!IDENTIFIER_RE.test(id)) continue;
    const key = id.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(id);
    if (out.length >= ITEM_FILTER_LIST_MAX) break;
  }
  return out;
}

/**
 * Any stored value → the exact filters shape above. Missing /
 * malformed input yields the empty defaults (nothing blocked),
 * never an exception — a broken settings doc must not break search.
 */
export function sanitizeItemFilters(raw) {
  if (!isPlainObject(raw)) {
    return {
      blockIdentifiers: [],
      blockCollections: [],
      featuredIdentifiers: [],
      minDownloads: 0
    };
  }
  const minRaw = typeof raw.minDownloads === 'string' && raw.minDownloads.trim() !== ''
    ? Number(raw.minDownloads)
    : raw.minDownloads;
  const minDownloads = typeof minRaw === 'number' && Number.isFinite(minRaw) && minRaw > 0
    ? Math.min(ITEM_FILTER_MAX_MIN_DOWNLOADS, Math.floor(minRaw))
    : 0;
  return {
    blockIdentifiers: sanitizeIdentifierList(raw.blockIdentifiers),
    blockCollections: sanitizeIdentifierList(raw.blockCollections),
    featuredIdentifiers: sanitizeIdentifierList(raw.featuredIdentifiers),
    minDownloads
  };
}

const lowerSet = (list) => new Set((list || []).map((v) => String(v).toLowerCase()));

/** True when the identifier is on the featured allowlist. */
export function isFeaturedItem(filters, identifier) {
  const id = String(identifier || '').trim().toLowerCase();
  if (!id) return false;
  return lowerSet(sanitizeItemFilters(filters).featuredIdentifiers).has(id);
}

/**
 * True when an item is manually blocked: its identifier is in
 * blockIdentifiers, or any of its collections is in
 * blockCollections. Matching is case-insensitive (an admin typing
 * the wrong case still blocks the item). Featured items are NEVER
 * blocked — the allowlist wins, so featuring is also the way to
 * rescue an item caught by a blocked collection.
 */
export function isBlockedItem(filters, identifier, collections = []) {
  const clean = sanitizeItemFilters(filters);
  const id = String(identifier || '').trim().toLowerCase();
  if (id && lowerSet(clean.featuredIdentifiers).has(id)) return false;
  if (id && lowerSet(clean.blockIdentifiers).has(id)) return true;
  const blockedCollections = lowerSet(clean.blockCollections);
  if (!blockedCollections.size) return false;
  const cols = Array.isArray(collections) ? collections : [collections];
  return cols.some((c) => blockedCollections.has(String(c || '').trim().toLowerCase()));
}

/* ── zero-file guard (automatic) ────────────────────────────────────
 * Minimum plausible total size for a playable item. A real film or
 * audiobook file is megabytes; an item under 100 KB holds only
 * metadata stubs. Texts/images/software get NO floor: a short poem
 * epub or a small plate image is legitimately tiny.
 * Fail-open: a missing/zero item_size (unindexed) never drops a doc.
 */
export const MIN_ITEM_SIZE_BYTES = Object.freeze({
  movies: 100_000,
  audio: 100_000
});

/** True when a search doc looks like an empty (zero-file) stub. */
export function isLikelyZeroFile(doc) {
  const floor = MIN_ITEM_SIZE_BYTES[String(doc?.mediatype || '').toLowerCase()];
  if (!floor) return false;
  const size = Number(doc?.itemSize ?? doc?.item_size);
  return Number.isFinite(size) && size > 0 && size < floor;
}

/**
 * Apply the manual filters (+ zero-file guard) to normalized search
 * docs and pin featured docs first (stable: relative order inside
 * each group is preserved). Docs are the archiveApi normalizeDoc
 * shape ({ identifier, collections, downloads, mediatype, itemSize })
 * but raw archive.org docs ({ identifier, collection, downloads,
 * mediatype, item_size }) work too.
 *
 * options.minDownloads: threshold to enforce for THIS call (the
 * caller decides browse vs keyword search); 0/omitted = no threshold.
 * Featured docs survive every rule here.
 */
export function applyItemFilters(docs, filters, { minDownloads = 0 } = {}) {
  const clean = sanitizeItemFilters(filters);
  const featured = lowerSet(clean.featuredIdentifiers);
  const threshold = Number.isFinite(minDownloads) && minDownloads > 0
    ? Math.floor(minDownloads)
    : 0;
  const kept = [];
  for (const doc of Array.isArray(docs) ? docs : []) {
    if (!doc || typeof doc !== 'object') continue;
    const id = String(doc.identifier || '').trim();
    if (!id) continue;
    const isFeatured = featured.has(id.toLowerCase());
    if (!isFeatured) {
      if (isBlockedItem(clean, id, doc.collections ?? doc.collection ?? [])) continue;
      if (isLikelyZeroFile(doc)) continue;
      if (threshold && Number(doc.downloads || 0) < threshold) continue;
    }
    kept.push(doc);
  }
  if (!featured.size) return kept;
  const pinned = kept.filter((d) => featured.has(String(d.identifier).toLowerCase()));
  if (!pinned.length) return kept;
  const rest = kept.filter((d) => !featured.has(String(d.identifier).toLowerCase()));
  return [...pinned, ...rest];
}

/**
 * Short stable fingerprint of the filter state, for cache keys:
 * when an admin edits the lists, cached search pages must not keep
 * serving the old filtering. (Not cryptographic — collisions only
 * mean a stale page for the cache TTL.)
 */
export function itemFiltersFingerprint(filters) {
  const clean = sanitizeItemFilters(filters);
  const joined = [
    clean.blockIdentifiers.join(','),
    clean.blockCollections.join(','),
    clean.featuredIdentifiers.join(','),
    String(clean.minDownloads)
  ].join('|').toLowerCase();
  let hash = 0x811c9dc5;
  for (let i = 0; i < joined.length; i++) {
    hash = Math.imul(hash ^ joined.charCodeAt(i), 0x01000193) >>> 0;
  }
  return `${clean.blockIdentifiers.length}.${clean.blockCollections.length}.` +
    `${clean.featuredIdentifiers.length}.${clean.minDownloads}.` +
    hash.toString(16).padStart(8, '0');
}
