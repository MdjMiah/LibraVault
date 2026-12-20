/**
 * LibraVault — useless-item filters (server side helper).
 *
 * Manual blocklist / featured allowlist for discovery surfaces,
 * stored as the `filters` field of the Firestore `settings/site`
 * document — the same document / REST pattern functions/_safeMode.js
 * and functions/_sitemapSettings.js already use:
 *
 *   settings/site.filters = {
 *     blockIdentifiers:    ['some-junk-id', ...],
 *     blockCollections:    ['spam_collection', ...],
 *     featuredIdentifiers: ['great-film-id', ...],  // allowlist
 *     minDownloads: 0   // 0 = off
 *   }
 *
 * The admin edits this from the Developer tab (web app); the client
 * engine is web-app/js/services/itemFilters.js and this file is its
 * server mirror — the shape and sanitize/match rules MUST stay in
 * sync. Featured is an allowlist: a featured item is never blocked
 * and never dropped by minDownloads or the zero-file guard.
 *
 * Honest-default contract — filtering must NEVER break or shrink a
 * sitemap because of this helper:
 *   • Firebase env vars absent (FIREBASE_PROJECT_ID /
 *     FIREBASE_API_KEY, same names as _safeMode.js) → empty filters
 *     → nothing blocked, exactly the pre-filter behaviour.
 *   • Doc missing, `filters` field missing/malformed, HTTP error,
 *     network error, timeout → empty filters.
 *   • Invalid list entries are dropped one by one; the rest applies.
 *   • Nothing here throws. fetchItemFilters() always resolves to a
 *     usable (possibly empty) filters object.
 *
 * Firestore rules (firestore.rules.txt): `match /settings/{id}` is
 * `allow read: if true; allow write: if isAdmin();` with no field
 * allowlist — so the public REST read below works unauthenticated
 * (API key only), and an admin client may write the nested `filters`
 * map. No rules change is needed for this field.
 *
 * Caching: a successful read (including "doc exists, no filters
 * field") is cached ~60s per isolate and edge-cached 60s via `cf`;
 * a failed read is negative-cached ~15s. Concurrent callers in one
 * isolate share a single in-flight read. The read times out after
 * ITEM_FILTERS_TIMEOUT_MS — a slow Firestore must never hold up a
 * crawler.
 *
 * Files in functions/ starting with "_" are helpers, not routes.
 *
 * ── WIRING (coordinator / sitemap partition owner) ────────────────
 * In functions/sitemap-items.xml.js, after fetching docs and before
 * docsToEntries(), drop blocked + zero-file docs, and append the
 * threshold clauses to each query:
 *
 *   import {
 *     fetchItemFilters, filterBlockedDocs,
 *     downloadsClause, itemSizeClause
 *   } from './_itemFilters.js';
 *
 *   const filters = await fetchItemFilters(context.env);
 *   // per type query (type.mediatype from _sitemapConfig.js):
 *   const extra = [downloadsClause(filters), itemSizeClause(type.mediatype)]
 *     .filter(Boolean).join(' AND ');
 *   const q = extra ? `${type.query} AND ${extra}` : type.query;
 *   // after fetchDocs():
 *   const entries = docsToEntries(filterBlockedDocs(docs, filters), route, safeMode);
 *
 * IMPORTANT: blockCollections can only match when the sitemap fetch
 * asks archive.org for the collection field — searchUrl() must add
 *   params.append('fl[]', 'collection');
 * (blockIdentifiers works without it.) The curated-default
 * BASE_QUERIES have no type object; pass their mediatype literally
 * ('texts' / 'audio' / 'movies') to itemSizeClause().
 * Note the curated FALLBACK list in sitemap-items.xml.js still
 * contains HisNewJobCharlesChaplin-1915, a zero-file stub — remove
 * it or run the fallback through filterBlockedDocs() too.
 */
import { decodeFirestoreValue } from './_sitemapSettings.js';

/** How long a successful settings read is reused (per isolate). */
export const ITEM_FILTERS_CACHE_TTL_MS = 60_000;
/** How long a failed settings read is remembered before retrying. */
export const ITEM_FILTERS_FAILURE_TTL_MS = 15_000;
/** Hard cap on waiting for Firestore; past this, empty filters win. */
export const ITEM_FILTERS_TIMEOUT_MS = 2_000;
/** Max entries kept per list (mirror of the client engine). */
export const ITEM_FILTER_LIST_MAX = 500;
/** Sanity ceiling for minDownloads. */
export const ITEM_FILTER_MAX_MIN_DOWNLOADS = 100_000_000;

/** The empty filters object: nothing blocked, no threshold. */
export const EMPTY_ITEM_FILTERS = Object.freeze({
  blockIdentifiers: Object.freeze([]),
  blockCollections: Object.freeze([]),
  featuredIdentifiers: Object.freeze([]),
  minDownloads: 0
});

/*
 * archive.org identifiers / collection ids: start alphanumeric, then
 * letters, digits, dot, underscore, hyphen. Anything else is dropped
 * during sanitize so a stored value can never break a Solr query.
 */
const IDENTIFIER_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/;

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function emptyFilters() {
  return {
    blockIdentifiers: [],
    blockCollections: [],
    featuredIdentifiers: [],
    minDownloads: 0
  };
}

/**
 * Clean one identifier list. Accepts an array, or a string split on
 * commas / whitespace / newlines. Trims, drops invalid entries,
 * dedupes case-insensitively keeping first-seen casing, caps the
 * length. Never throws. (Mirror of the client sanitizeIdentifierList.)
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
 * Any stored value → the exact filters shape. Missing / malformed
 * input yields empty filters (nothing blocked), never an exception.
 */
export function sanitizeItemFilters(raw) {
  if (!isPlainObject(raw)) return emptyFilters();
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
export function isFeatured(filters, identifier) {
  const id = String(identifier || '').trim().toLowerCase();
  if (!id) return false;
  return lowerSet(sanitizeItemFilters(filters).featuredIdentifiers).has(id);
}

/**
 * True when an item is manually blocked: identifier in
 * blockIdentifiers, or any of its collections in blockCollections.
 * Case-insensitive. Featured items are NEVER blocked (allowlist
 * wins — featuring rescues an item caught by a blocked collection).
 */
export function isBlocked(filters, identifier, collections = []) {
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
 * A movies/audio item whose total item_size is a few KB holds only
 * *_meta.xml stubs — nothing to play (verified 2026-12-19:
 * HisNewJobCharlesChaplin-1915 = 20,829 bytes / 4.5M downloads, no
 * film file; only 31 of 30,717 feature_films under 100 KB, sampled
 * ones all empty stubs). item_size IS a queryable Solr field, so
 * the sitemap can exclude stubs in the query itself. Texts/images/
 * software get no floor (a short poem epub is legitimately tiny).
 */
export const MIN_ITEM_SIZE_BYTES = Object.freeze({
  movies: 100_000,
  audio: 100_000
});

/** Solr clause excluding zero-file stubs for a mediatype, or ''. */
export function itemSizeClause(mediatype) {
  const floor = MIN_ITEM_SIZE_BYTES[String(mediatype || '').toLowerCase()];
  return floor ? `item_size:[${floor} TO *]` : '';
}

/** True when a doc looks like an empty (zero-file) stub. Fail-open. */
export function isLikelyZeroFile(doc) {
  const floor = MIN_ITEM_SIZE_BYTES[String(doc?.mediatype || '').toLowerCase()];
  if (!floor) return false;
  const size = Number(doc?.item_size ?? doc?.itemSize);
  return Number.isFinite(size) && size > 0 && size < floor;
}

/**
 * Solr clause for the admin downloads threshold, or '' when off.
 * Verified syntax 2026-12-19: downloads:[1000 TO *] works on
 * advancedsearch. NOTE: a threshold cannot catch popular zero-file
 * stubs (HisNewJob… has 4.5M downloads) — that is itemSizeClause's
 * job; the threshold only trims the long tail of a sitemap/browse
 * surface. Keyword search is never threshold-filtered client-side.
 */
export function downloadsClause(filters) {
  const { minDownloads } = sanitizeItemFilters(filters);
  return minDownloads > 0 ? `downloads:[${minDownloads} TO *]` : '';
}

/**
 * Drop blocked + zero-file docs from an archive.org docs array
 * (raw Solr docs: { identifier, collection, mediatype, item_size }).
 * Featured docs survive every rule. Docs without a usable
 * identifier are dropped (they can never become a valid URL).
 * Zero-file check needs mediatype + item_size fields on the doc;
 * without them it fail-opens (itemSizeClause in the query is the
 * primary sitemap defence, this is the belt-and-braces re-check).
 */
export function filterBlockedDocs(docs, filters) {
  // Perf (quota audit 2026-12-20): sanitize + build the lookup sets
  // ONCE. The previous version called isBlocked() per doc, which
  // re-sanitized all three lists (<=500 entries each) and rebuilt
  // Sets for every one of up to 10,000 partition docs — measured
  // 3.3s CPU for 10k docs with full lists, ~20ms even with empty
  // lists. This version is O(docs + lists).
  const clean = sanitizeItemFilters(filters);
  const featured = lowerSet(clean.featuredIdentifiers);
  const blockedIds = lowerSet(clean.blockIdentifiers);
  const blockedCollections = lowerSet(clean.blockCollections);
  const out = [];
  for (const doc of Array.isArray(docs) ? docs : []) {
    const id = String(doc?.identifier || '').trim();
    if (!id) continue;
    const key = id.toLowerCase();
    if (!featured.has(key)) {
      if (blockedIds.has(key)) continue;
      if (blockedCollections.size) {
        const cols = doc.collection ?? doc.collections ?? [];
        const list = Array.isArray(cols) ? cols : [cols];
        if (list.some((c) => blockedCollections.has(
          String(c || '').trim().toLowerCase()))) continue;
      }
      if (isLikelyZeroFile(doc)) continue;
    }
    out.push(doc);
  }
  return out;
}

/* ── reading settings/site.filters from Firestore REST ──────────────
 * Same pattern as functions/_sitemapSettings.js, including reusing
 * its generic Firestore value decoder (imported at the top).
 */

let filtersCache = { projectId: null, value: null, expires: 0 };
let inFlight = null; // { projectId, promise } — one read per isolate

/** Test hook: forget the cached settings read. */
export function _resetItemFiltersCache() {
  filtersCache = { projectId: null, value: null, expires: 0 };
  inFlight = null;
}

/**
 * Decode the raw Firestore `filters` field. decodeFirestoreValue()
 * caps arrays at 64 entries (sized for sitemap types); a blocklist
 * may legitimately hold more, so the three lists are decoded here
 * without that cap (sanitizeItemFilters still caps at
 * ITEM_FILTER_LIST_MAX) and scalars reuse the shared decoder.
 */
function decodeFiltersField(field) {
  const fields = field?.mapValue?.fields;
  if (!isPlainObject(fields)) return undefined;
  const out = {};
  for (const key of ['blockIdentifiers', 'blockCollections', 'featuredIdentifiers']) {
    const values = fields[key]?.arrayValue?.values;
    if (Array.isArray(values)) {
      out[key] = values
        .slice(0, ITEM_FILTER_LIST_MAX)
        .map((v) => decodeFirestoreValue(v))
        .filter((v) => v !== undefined);
    }
  }
  if (fields.minDownloads !== undefined) {
    out.minDownloads = decodeFirestoreValue(fields.minDownloads);
  }
  return out;
}

async function readItemFilters(projectId, apiKey, fetchImpl, timeoutMs) {
  const url = 'https://firestore.googleapis.com/v1/projects/'
    + `${encodeURIComponent(projectId)}/databases/(default)/documents/settings/site`
    + `?key=${encodeURIComponent(apiKey)}`;
  const controller = typeof AbortController !== 'undefined'
    ? new AbortController()
    : null;
  let timer = null;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => {
      try { controller?.abort(); } catch { /* already settled */ }
      resolve(null);
    }, timeoutMs);
  });
  const attempt = (async () => {
    const res = await fetchImpl(url, {
      headers: { accept: 'application/json' },
      ...(controller ? { signal: controller.signal } : {}),
      // Edge-cache the (public-read) settings doc briefly; ignored
      // outside Cloudflare.
      cf: { cacheTtl: 60, cacheEverything: true }
    });
    if (!res || !res.ok) return { ok: false, value: emptyFilters() };
    const json = await res.json();
    const raw = decodeFiltersField(json?.fields?.filters);
    // A readable doc with no/invalid filters field is a SUCCESSFUL
    // read of "no manual filtering" — cache it for the full TTL.
    return { ok: true, value: sanitizeItemFilters(raw) };
  })();
  // If the timeout wins, the attempt may still reject later (abort);
  // swallow it so it can never surface as an unhandled rejection.
  attempt.catch(() => {});
  try {
    const result = await Promise.race([attempt, timeout]);
    return result && typeof result === 'object'
      ? result
      : { ok: false, value: emptyFilters() }; // timed out
  } catch {
    return { ok: false, value: emptyFilters() };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * settings/site.filters from Firestore REST, sanitised to
 * { blockIdentifiers, blockCollections, featuredIdentifiers,
 * minDownloads }. Empty filters when Firebase is not configured /
 * unreachable / slow / the field is absent or unusable. Never
 * throws — empty always means "block nothing".
 * Tests may inject (env, fetchImpl, { timeoutMs }).
 */
export async function fetchItemFilters(env, fetchImpl = fetch, options = {}) {
  try {
    const projectId = env?.FIREBASE_PROJECT_ID;
    const apiKey = env?.FIREBASE_API_KEY;
    if (!projectId || !apiKey) return emptyFilters();
    const now = Date.now();
    if (filtersCache.projectId === projectId && filtersCache.expires > now) {
      return filtersCache.value;
    }
    if (inFlight?.projectId === projectId) return await inFlight.promise;
    const timeoutMs = Number.isFinite(options?.timeoutMs) && options.timeoutMs > 0
      ? options.timeoutMs
      : ITEM_FILTERS_TIMEOUT_MS;
    const promise = (async () => {
      const { ok, value } = await readItemFilters(
        projectId, apiKey, fetchImpl, timeoutMs);
      filtersCache = {
        projectId,
        value,
        expires: Date.now() + (ok
          ? ITEM_FILTERS_CACHE_TTL_MS
          : ITEM_FILTERS_FAILURE_TTL_MS)
      };
      return value;
    })();
    inFlight = { projectId, promise };
    try {
      return await promise;
    } finally {
      if (inFlight?.promise === promise) inFlight = null;
    }
  } catch {
    return emptyFilters();
  }
}
