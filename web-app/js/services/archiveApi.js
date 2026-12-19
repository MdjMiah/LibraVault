/**
 * 100% Direct Browser -> Internet Archive API Client ($0 Server Cost)
 * Includes in-memory + sessionStorage 10-minute TTL caching,
 * Solr clause sanitization, and 4-tier related video discovery.
 */
import { normalizeField, normalizeArray, stripHtml } from '../utils/format.js?v=20261219g';
import { groupArchiveFiles, isBrowserPlayableVideo } from '../utils/fileGrouper.js?v=20261219g';
import { getSettings } from './dataService.js?v=20261219g';

const CACHE_TTL_MS = 10 * 60 * 1000;
const memCache = new Map();
const inflight = new Map(); // dedupe concurrent identical requests

const SEARCH_FIELDS = [
  'identifier', 'title', 'creator', 'mediatype', 'description',
  'date', 'year', 'downloads', 'avg_rating', 'num_reviews',
  'subject', 'collection', 'language', 'runtime', 'licenseurl'
];

/* ------------------------------------------------------------------ */
/* Safe Mode / adult filter (settings live in dataService.js)          */
/* ------------------------------------------------------------------ */

/**
 * Current settings, guarded: if dataService throws or returns junk,
 * fall back to Full mode (safeMode/adultFilter OFF) so the archive
 * keeps working exactly as before Safe Mode existed.
 */
export function getSafeSettings() {
  try {
    const s = getSettings() || {};
    return { ...s, safeMode: s.safeMode === true, adultFilter: s.adultFilter === true };
  } catch {
    return { safeMode: false, adultFilter: false };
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

/**
 * Adult-content terms for the adult filter. Single alphanumeric tokens
 * only (hard-coded, never user input), so they are safe to embed in a
 * Solr clause without escaping. Deliberately NOT included: ambiguous
 * words like "sex" (sex education / biology) or "nude" in art-history
 * contexts is kept because subject/title tagging of it is overwhelmingly
 * adult uploads on archive.org.
 */
export const ADULT_TERMS = [
  'porn', 'pornography', 'pornographic', 'erotica', 'erotic',
  'hentai', 'xxx', 'nudity', 'nude', 'adult', 'explicit',
  'fetish', 'bdsm', 'playboy', 'penthouse'
];

const ADULT_RE = new RegExp(`\\b(${ADULT_TERMS.join('|')})\\b`, 'i');

/** True when title/subjects look adult-tagged (client-side mirror of the Solr exclusion). */
export function isAdultMetadata(meta) {
  if (!meta || typeof meta !== 'object') return false;
  const haystack = [
    meta.title || '',
    ...(Array.isArray(meta.subjects) ? meta.subjects : []),
    ...(Array.isArray(meta.subject) ? meta.subject : [meta.subject || ''])
  ].join(' ');
  return ADULT_RE.test(haystack);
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
    thumbnail: getThumbnailUrl(identifier)
  };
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
  const clauses = [];
  if (query && query.trim()) {
    clauses.push(`(${query.trim()})`);
  }
  if (mediatype && mediatype !== 'all') {
    clauses.push(`mediatype:${mediatype}`);
  }
  if (language) {
    clauses.push(`language:("${sanitizeSolrClause(language)}")`);
  }
  const settings = getSafeSettings();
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
  // Empty browse (no user clause) keeps the default media types in every
  // mode; this also guarantees a positive clause, so an adult-filter-only
  // search is never a pure-negative Lucene query (which Solr rejects).
  const hasUserClause = Boolean(
    (query && query.trim()) || (mediatype && mediatype !== 'all') ||
    language || license || yearFrom || yearTo
  );
  if (!hasUserClause) {
    clauses.unshift('mediatype:(texts OR audio OR movies OR image OR software)');
  }

  const finalQ = clauses.join(' AND ');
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
  const cacheKey = `search_safe${settings.safeMode ? 1 : 0}_adult${settings.adultFilter ? 1 : 0}_${params.toString()}`;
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
  const cacheKey = `meta_v2_${cleanId}`;
  const cached = readCache(cacheKey);
  if (cached && Array.isArray(cached.groupedFiles) && Array.isArray(cached.videos)) return cached;
  if (inflight.has(cacheKey)) return inflight.get(cacheKey);
  const promise = (async () => {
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
  const groupedFiles = groupArchiveFiles(cleanId, json.files || []);
  const reviews = (json.reviews || []).map((r) => ({
    reviewer: normalizeField(r.reviewer, 'Archive Reader'),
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
    language: normalizeField(m.language, ''),
    rights: normalizeField(m.rights || m.possible_copyright_status, 'Open Archive'),
    licenseUrl: normalizeField(m.licenseurl, ''),
    runtime: normalizeField(m.runtime, ''),
    subjects: normalizeArray(m.subject),
    collections: normalizeArray(m.collection),
    thumbnail: getThumbnailUrl(cleanId),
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
  const targetType = mediatype || item.mediatype || 'texts';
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
