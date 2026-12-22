/**
 * 100% Direct Browser -> Internet Archive API Client ($0 Server Cost)
 * Includes in-memory + sessionStorage 10-minute TTL caching,
 * Solr clause sanitization, and 4-tier related video discovery.
 */
import { normalizeField, normalizeArray, stripHtml } from '../utils/format.js?v=20261222b';
import { getSettings } from './dataService.js?v=20261222b';
import {
  sanitizeItemFilters, applyItemFilters, itemFiltersFingerprint
} from './itemFilters.js?v=20261222b';
import {
  ADULT_TERMS, isAdultMetadata, resolveAdultMode
} from './adultContent.js?v=20261222b';

// Re-exported for existing importers; the definitions live in
// adultContent.js (detection + mode rules in one place).
export { ADULT_TERMS, isAdultMetadata };

const CACHE_TTL_MS = 10 * 60 * 1000;
const memCache = new Map();
const inflight = new Map(); // dedupe concurrent identical requests

const SEARCH_FIELDS = [
  'identifier', 'title', 'creator', 'mediatype', 'description',
  'date', 'year', 'downloads', 'avg_rating', 'num_reviews',
  'subject', 'collection', 'language', 'runtime', 'licenseurl',
  // item_size powers the zero-file guard (itemFilters.js): a film /
  // audiobook item totalling a few KB holds only metadata stubs.
  'item_size'
];

/**
 * The only mediatypes LibraVault surfaces in discovery (search, hubs,
 * shelves, related). web / data / collection / etree / account items
 * are archive.org infrastructure, not works a visitor can read,
 * watch or hear — before this allowlist, the default /search landing
 * (q=*:*, type=all, downloads sort) was topped by the `web` and
 * `webwidecrawl` collection items themselves, and keyword searches
 * interleaved collection pages with real works. Direct /item/<id>
 * links are unaffected: getItemMetadata() never filters.
 */
export const ALLOWED_MEDIATYPES = ['texts', 'audio', 'movies', 'image', 'software'];
const MEDIATYPE_CLAUSE = `mediatype:(${ALLOWED_MEDIATYPES.join(' OR ')})`;

/* ------------------------------------------------------------------ */
/* Safe Mode / adult filter (settings live in dataService.js)          */
/* ------------------------------------------------------------------ */

/**
 * Current settings, guarded: if dataService throws or returns junk,
 * fall back to Full mode with the default adult mode ('warning').
 * `adultMode` here is the EFFECTIVE mode: Safe Mode always resolves
 * to 'hide' (adultContent.resolveAdultMode), and the legacy
 * `adultFilter` boolean is derived from it ('hide' -> true) so the
 * search exclusion below only runs when adult items must be hidden.
 * In 'warning'/'show' modes adult items stay in results and the
 * card/gate layer handles blur + 18+ warning.
 */
export function getSafeSettings() {
  try {
    const s = getSettings() || {};
    const adultMode = resolveAdultMode(s);
    return {
      ...s,
      safeMode: s.safeMode === true,
      adultMode,
      adultFilter: adultMode === 'hide',
      // Manual useless-item filters, always in the sanitized shape
      // (dataService already sanitizes; this guards a junk settings
      // object from ever reaching the filter engine).
      filters: sanitizeItemFilters(s.filters)
    };
  } catch {
    return { safeMode: false, adultMode: 'warning', adultFilter: false, filters: sanitizeItemFilters(null) };
  }
}

export function isSafeModeOn() {
  return getSafeSettings().safeMode;
}

export function isAdultFilterOn() {
  return getSafeSettings().adultFilter;
}

/**
 * Licensed = the item carries an explicit Creative Commons or
 * public-domain license URL. Accepts a raw license URL string, a
 * search doc (licenseurl), or normalized metadata (licenseUrl).
 * Anything else — missing, empty, or a non-CC rights statement —
 * counts as UNLICENSED in Safe Mode (fail closed).
 */
export function isLicensedMetadata(meta) {
  const raw = typeof meta === 'string'
    ? meta
    : (meta?.licenseUrl ?? meta?.licenseurl ?? meta?.license_url ?? '');
  const urls = (Array.isArray(raw) ? raw : [raw])
    .map((u) => String(u || '').toLowerCase());
  return urls.some((u) => u.includes('creativecommons') || u.includes('publicdomain'));
}

/** Solr clause excluding adult-tagged items by subject or title. */
function adultExclusionClause() {
  const terms = ADULT_TERMS.map(sanitizeSolrClause).filter(Boolean).join(' OR ');
  return `NOT (subject:(${terms}) OR title:(${terms}))`;
}

/** Solr clause restricting to CC / public-domain licensed items. */
const SAFE_LICENSE_CLAUSE = '(licenseurl:(*creativecommons*) OR licenseurl:(*publicdomain*))';

export function sanitizeSolrClause(input) {
  return String(input || '')
    .replace(/["'():\[\]{}\\*?^~!&|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getThumbnailUrl(identifier) {
  return `https://archive.org/services/img/${encodeURIComponent(identifier)}`;
}

export function getBookEmbedUrl(identifier) {
  return `https://archive.org/embed/${encodeURIComponent(identifier)}`;
}

export function getArchiveDetailsUrl(identifier) {
  return `https://archive.org/details/${encodeURIComponent(identifier)}`;
}

function readCache(key) {
  const now = Date.now();
  const mem = memCache.get(key);
  if (mem && mem.expires > now) return mem.data;

  try {
    const raw = sessionStorage.getItem(`lv_cache_${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.expires > now) {
      memCache.set(key, parsed);
      return parsed.data;
    }
    sessionStorage.removeItem(`lv_cache_${key}`);
  } catch {
    // Ignore storage quota errors
  }
  return null;
}

function writeCache(key, data) {
  const entry = { expires: Date.now() + CACHE_TTL_MS, data };
  memCache.set(key, entry);
  try {
    sessionStorage.setItem(`lv_cache_${key}`, JSON.stringify(entry));
  } catch {
    // Keep in-memory cache even if sessionStorage is full
  }
}

export function clearApiCache() {
  memCache.clear();
  try {
    Object.keys(sessionStorage).forEach((k) => {
      if (k.startsWith('lv_cache_')) sessionStorage.removeItem(k);
    });
  } catch {}
}

export function normalizeDoc(doc) {
  const identifier = normalizeField(doc.identifier);
  return {
    identifier,
    title: normalizeField(doc.title, identifier),
    creator: normalizeField(doc.creator, 'Internet Archive'),
    mediatype: normalizeField(doc.mediatype, 'texts').toLowerCase(),
    description: stripHtml(doc.description),
    year: normalizeField(doc.year || (doc.date ? String(doc.date).slice(0, 4) : ''), ''),
    downloads: Number(doc.downloads || 0),
    avgRating: Number(doc.avg_rating || 0),
    numReviews: Number(doc.num_reviews || 0),
    subjects: normalizeArray(doc.subject),
    collections: normalizeArray(doc.collection),
    language: normalizeField(doc.language, ''),
    runtime: normalizeField(doc.runtime, ''),
    licenseUrl: normalizeField(doc.licenseurl, ''),
    // Total item size in bytes (0 = unknown/unindexed → fail-open).
    itemSize: Number(doc.item_size || 0),
    thumbnail: getThumbnailUrl(identifier),
    // Adult-tagged? (title/subject/description) — cards blur + badge
    // it in warning mode; the item gate re-checks full metadata.
    adult: isAdultMetadata({
      title: normalizeField(doc.title, identifier),
      subjects: normalizeArray(doc.subject),
      description: stripHtml(doc.description)
    })
  };
}

/**
 * Build the archive.org advancedsearch query for one searchArchive
 * call (exported for tests). Returns { q, browse, restrictMediaTypes }:
 *   • browse — empty / *:* / collection:… queries (shelves, hubs,
 *     search landing). Only browse surfaces get the admin
 *     minDownloads threshold; keyword/creator/subject searches are
 *     explicit visitor intent and are never threshold-filtered.
 *   • restrictMediaTypes — no explicit mediatype was requested, so
 *     the ALLOWED_MEDIATYPES allowlist clause was added and returned
 *     docs are re-checked client-side. An explicit mediatype param,
 *     or a mediatype: clause the caller put in the query text itself
 *     (e.g. bengaliPage's narrower texts/audio/movies clause), is
 *     respected as-is — the allowlist never fights the caller.
 * The allowlist clause also guarantees a positive clause, so an
 * adult-filter-only search is never a pure-negative Lucene query
 * (which Solr rejects).
 */
export function buildArchiveSearchQuery({
  query = '',
  mediatype = '',
  language = '',
  license = '',
  yearFrom = '',
  yearTo = ''
} = {}, settings = getSafeSettings()) {
  const clauses = [];
  if (query && query.trim()) {
    clauses.push(`(${query.trim()})`);
  }
  const explicitMediatype = Boolean(mediatype && mediatype !== 'all');
  if (explicitMediatype) {
    clauses.push(`mediatype:${mediatype}`);
  }
  if (language) {
    clauses.push(`language:("${sanitizeSolrClause(language)}")`);
  }
  if (license === 'cc') {
    // Explicit CC filter is already narrower than Safe Mode — keep as-is.
    clauses.push('licenseurl:(*creativecommons*)');
  } else if (license === 'pd') {
    // Explicit public-domain filter is already narrower — keep as-is.
    clauses.push('licenseurl:(*publicdomain*)');
  } else if (settings.safeMode) {
    // Safe Mode: only items with a CC or public-domain license URL.
    clauses.push(SAFE_LICENSE_CLAUSE);
  }
  if (settings.adultFilter) {
    clauses.push(adultExclusionClause());
  }
  if (yearFrom || yearTo) {
    const from = yearFrom || '1500';
    const to = yearTo || String(new Date().getFullYear());
    clauses.push(`year:[${from} TO ${to}]`);
  }
  // Mediatype allowlist: unless the caller explicitly asked for a
  // mediatype (param or query text), default discovery NEVER returns
  // web / data / collection / etree items — keyword search included,
  // not just empty browse.
  const queryHasMediatype = /(^|[\s(])mediatype\s*:/i.test(String(query || ''));
  const restrictMediaTypes = !explicitMediatype && !queryHasMediatype;
  if (restrictMediaTypes) {
    clauses.unshift(MEDIATYPE_CLAUSE);
  }
  const trimmedQuery = String(query || '').trim();
  const browse = !trimmedQuery || trimmedQuery === '*:*' ||
    /^\(?\s*collection\s*:/i.test(trimmedQuery);
  return { q: clauses.join(' AND '), browse, restrictMediaTypes };
}

export async function searchArchive({
  query = '',
  mediatype = '',
  sort = 'downloads desc',
  rows = 20,
  page = 1,
  language = '',
  license = '',
  yearFrom = '',
  yearTo = ''
} = {}) {
  const settings = getSafeSettings();
  const { q: finalQ, browse, restrictMediaTypes } = buildArchiveSearchQuery(
    { query, mediatype, language, license, yearFrom, yearTo }, settings);
  const params = new URLSearchParams();
  params.set('q', finalQ);
  SEARCH_FIELDS.forEach((f) => params.append('fl[]', f));
  if (sort) params.append('sort[]', sort);
  params.set('rows', String(rows));
  params.set('page', String(page));
  params.set('output', 'json');

  const url = `https://archive.org/advancedsearch.php?${params.toString()}`;
  // Mode is part of the cache key: a Full-mode result page must never be
  // served after Safe Mode / adult filter is switched on (or vice versa),
  // even when the Solr query text happens to be identical (license=cc).
  // The item-filter fingerprint does the same for admin blocklist /
  // featured / minDownloads edits.
  const cacheKey = `search_safe${settings.safeMode ? 1 : 0}_adult${settings.adultMode || 'warning'}` +
    `_flt${itemFiltersFingerprint(settings.filters)}_${params.toString()}`;
  const cached = readCache(cacheKey);
  if (cached) return cached;
  if (inflight.has(cacheKey)) return inflight.get(cacheKey);
  const promise = (async () => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Archive search failed (${res.status})`);
  const json = await res.json();
  let docs = (json?.response?.docs || []).map(normalizeDoc);
  // Defence in depth: re-check every returned doc client-side so a
  // Solr wildcard quirk can never leak an unlicensed / adult-tagged
  // item into Safe Mode results. (numFound stays the server count.)
  if (settings.safeMode) docs = docs.filter((d) => isLicensedMetadata(d));
  if (settings.adultFilter) docs = docs.filter((d) => !isAdultMetadata(d));
  // Useless-item filters, applied in this ONE place so every surface
  // built on searchArchive (search, hubs, home shelves, creator,
  // Bengali, related) inherits them: junk mediatypes re-checked
  // client-side, manual blocklist removed, zero-file movie/audio
  // stubs removed, featured pinned first. minDownloads only on
  // browse surfaces — never on a visitor's keyword search.
  // (numFound stays the server count, as with Safe/adult filtering.)
  if (restrictMediaTypes) {
    docs = docs.filter((d) => ALLOWED_MEDIATYPES.includes(d.mediatype));
  }
  docs = applyItemFilters(docs, settings.filters, {
    minDownloads: browse ? settings.filters.minDownloads : 0
  });
  const result = {
    docs,
    numFound: Number(json?.response?.numFound || docs.length),
    page
  };
  writeCache(cacheKey, result);
  return result;
  })().finally(() => inflight.delete(cacheKey));
  inflight.set(cacheKey, promise);
  return promise;
}

export async function getItemMetadata(identifier) {
  const cleanId = String(identifier || '').trim();
  if (!cleanId) throw new Error('Missing Archive identifier');

  // Cache key is versioned and the cached shape validated: a sessionStorage
  // entry written by an older deploy (missing groupedFiles/videos) must
  // never be served to a newer watch page — that shape mismatch is one
  // route to the "lone card, no watch UI" fallback on playable films.
  const cacheKey = `meta_v3_${cleanId}`;
  const cached = readCache(cacheKey);
  if (cached && Array.isArray(cached.groupedFiles) && Array.isArray(cached.videos) && 'uploader' in cached
    && Array.isArray(cached.reviews) && cached.reviews.every((r) => r && 'reviewerItemname' in r)) return cached;
  if (inflight.has(cacheKey)) return inflight.get(cacheKey);
  const promise = (async () => {
  // fileGrouper is only needed for item metadata (never on home/hub
  // first paint), so it lazy-loads in parallel with the fetch below
  // instead of shipping in the initial graph.
  const fileGrouperReady = import('../utils/fileGrouper.js?v=20261222b');
  fileGrouperReady.catch(() => {}); // awaited below; avoid unhandled if fetch throws first
  const fetchMeta = async (opts) => {
    const res = await fetch(`https://archive.org/metadata/${encodeURIComponent(cleanId)}`, opts);
    if (!res.ok) throw new Error(`Could not load item metadata (${res.status})`);
    return res.json();
  };
  let json = await fetchMeta();
  if (!json || !json.metadata) {
    throw new Error('Archive item not found or unavailable');
  }
  // archive.org occasionally returns metadata with an empty/missing files
  // list for items that do have streams; one cache-busting retry before
  // declaring the item unplayable. Truly file-less items (e.g.
  // HisNewJobCharlesChaplin-1915: only *_meta.xml + thumb) still fall
  // through to the embed fallback after the retry confirms it.
  if (!Array.isArray(json.files) || json.files.length === 0) {
    try {
      const retry = await fetchMeta({ cache: 'no-store' });
      if (retry?.metadata && Array.isArray(retry.files) && retry.files.length) json = retry;
    } catch { /* keep first response */ }
  }

  const m = json.metadata;
  const { groupArchiveFiles, isBrowserPlayableVideo } = await fileGrouperReady;
  const groupedFiles = groupArchiveFiles(cleanId, json.files || []);
  const reviews = (json.reviews || []).map((r) => ({
    reviewer: normalizeField(r.reviewer, 'Archive Reader'),
    // "@username" on newer reviews — the authoritative handle for
    // the reviewer's archive.org profile picture (older reviews
    // carry only the reviewer screen name).
    reviewerItemname: normalizeField(r.reviewer_itemname, ''),
    title: normalizeField(r.reviewtitle, ''),
    body: stripHtml(r.reviewbody || ''),
    stars: Number(r.stars || 0),
    date: normalizeField(r.reviewdate || r.createdate, '')
  }));

  const data = {
    identifier: cleanId,
    title: normalizeField(m.title, cleanId),
    creator: normalizeField(m.creator, 'Internet Archive'),
    mediatype: normalizeField(m.mediatype, 'texts').toLowerCase(),
    description: stripHtml(m.description),
    year: normalizeField(m.year || (m.date ? String(m.date).slice(0, 4) : ''), ''),
    date: normalizeField(m.date, ''),
    publisher: normalizeField(m.publisher, ''),
    language: normalizeField(m.language, ''),
    // Real identifiers/dates for JSON-LD only when metadata carries
    // them (never fabricated): ISBN + page count for Book editions,
    // addeddate = archive.org upload date for VideoObject.
    isbn: normalizeField(m.isbn, ''),
    pages: Number(m.imagecount || m.pages || 0) || 0,
    addedDate: normalizeField(m.addeddate || m.publicdate, ''),
    rights: normalizeField(m.rights || m.possible_copyright_status, 'Open Archive'),
    licenseUrl: normalizeField(m.licenseurl, ''),
    runtime: normalizeField(m.runtime, ''),
    // Download count when the metadata payload carries it (often it
    // does not — details page then fills it from advancedsearch).
    downloads: Number(m.downloads || 0),
    subjects: normalizeArray(m.subject),
    collections: normalizeArray(m.collection),
    // Archive account that uploaded the item (often an email) — the
    // details page shows it masked; only a username uploader links
    // to /uploader/:name (an email href would expose the address).
    uploader: normalizeField(m.uploader, ''),
    thumbnail: getThumbnailUrl(cleanId),
    // Adult-tagged? (title/subject/description) — the 18+ gate and
    // card blur key off this; see services/adultContent.js.
    adult: isAdultMetadata({
      title: normalizeField(m.title, cleanId),
      subjects: normalizeArray(m.subject),
      description: stripHtml(m.description)
    }),
    groupedFiles,
    videos: groupedFiles.filter((g) => g.category === 'VIDEO'),
    // True only when at least one variant can actually stream in THIS
    // browser (capability-aware, see isBrowserPlayableVideo). The watch
    // page's embed fallback should key off this, not off file presence.
    hasPlayableVideo: groupedFiles.some(
      (g) => g.category === 'VIDEO' && g.variants.some(isBrowserPlayableVideo)
    ),
    audios: groupedFiles.filter((g) => g.category === 'AUDIO'),
    documents: groupedFiles.filter((g) => g.category === 'DOCUMENTS'),
    images: groupedFiles.filter((g) => g.category === 'IMAGES'),
    reviews,
    reviewsSummary: {
      count: reviews.length,
      avg: reviews.length
        ? reviews.reduce((acc, r) => acc + (r.stars || 0), 0) / reviews.filter((r) => r.stars > 0).length || 0
        : 0
    }
  };

  writeCache(cacheKey, data);
  return data;
  })().finally(() => inflight.delete(cacheKey));
  inflight.set(cacheKey, promise);
  return promise;
}

/**
 * 4-Tier Cascading Related Discovery (same creator -> same subject -> same collection -> popular)
 */
export async function getRelatedItems(item, { mediatype = '', limit = 12 } = {}) {
  // A directly-opened web/data/collection item still gets a useful
  // related rail (books) instead of more infrastructure items.
  const requestedType = mediatype || item.mediatype || 'texts';
  const targetType = ALLOWED_MEDIATYPES.includes(requestedType) ? requestedType : 'texts';
  const collected = new Map();

  const tryQuery = async (q) => {
    if (collected.size >= limit) return;
    try {
      const res = await searchArchive({ query: q, mediatype: targetType, rows: limit + 4, sort: 'downloads desc' });
      for (const doc of res.docs) {
        if (doc.identifier !== item.identifier && !collected.has(doc.identifier)) {
          collected.set(doc.identifier, doc);
          if (collected.size >= limit) break;
        }
      }
    } catch {
      // Fall through cleanly to next tier
    }
  };

  const creator = sanitizeSolrClause(item.creator);
  if (creator && creator.toLowerCase() !== 'internet archive' && creator.toLowerCase() !== 'unknown') {
    await tryQuery(`creator:("${creator}")`);
  }
  const JUNK_SUBJECTS = new Set(['book','books','pdf','ebook','e-book','epub','text','texts','archive','internet archive','opensource','community','download','free']);
  const firstSubject = (item.subjects || []).map(sanitizeSolrClause).find((s) => s.length >= 3 && !JUNK_SUBJECTS.has(s.toLowerCase()));
  if (firstSubject) {
    await tryQuery(`subject:("${firstSubject}")`);
  }
  const firstCollection = (item.collections || [])
    .filter((c) => !['fav-', 'opensource', 'community'].some((skip) => c.toLowerCase().startsWith(skip)))
    .map(sanitizeSolrClause)
    .find((c) => c.length >= 3);
  if (firstCollection) {
    await tryQuery(`collection:("${firstCollection}")`);
  }
  // Title keywords (e.g. "Atomic Habits" -> habit/self-help neighbours) before any popular fill
  if (collected.size < limit) {
    const words = String(item.title || '').replace(/\([^)]*\)/g, ' ').split(/[^A-Za-z]+/)
      .filter((w) => w.length >= 4 && !['the','and','with','from','book','pdfdrive'].includes(w.toLowerCase()))
      .slice(0, 2).map(sanitizeSolrClause).filter(Boolean);
    if (words.length) await tryQuery(`title:(${words.map((w) => `"${w}"`).join(' OR ')})`);
  }
  if (collected.size < 4) {
    await tryQuery(item.language ? `language:("${sanitizeSolrClause(item.language)}")` : '*:*');
  }

  return Array.from(collected.values()).slice(0, limit);
}
