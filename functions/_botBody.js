/**
 * LibraVault — server-rendered body content for bot responses.
 *
 * Why: the SPA shell (web-app/index.html) has an empty
 * <main id="page-root">, so a crawler that does not execute JS saw
 * only "Skip to content" plus head meta/OG/JSON-LD. functions/
 * [[path]].js now injects real, visible body content (h1,
 * description, internal links, popular-item lists) into that <main>
 * for bot user-agents only. Human visitors still get the untouched
 * SPA via next(); a JS-rendering bot (Googlebot's second wave) has
 * the injected content replaced by the app's own render of the same
 * page, so nothing shows twice.
 *
 * Rules honoured here:
 *  - Every archive.org metadata value is HTML-escaped before it
 *    enters the page (titles/subjects are uploader-controlled).
 *  - Adult-tagged items never contribute description/cover/tag text
 *    to a bot body, and facet item lists always exclude adult items
 *    (same terms/clause as the sitemap — functions/_sitemapConfig.js
 *    ADULT_TERMS and web-app/js/services/adultContent.js).
 *  - In Safe Mode facet lists are restricted to CC/public-domain
 *    licensed items (SAFE_LICENSE_CLAUSE, re-checked per doc).
 *  - No Firebase/Firestore request is made anywhere in this file:
 *    bot bodies derive only from the URL and archive.org.
 *  - archive.org fetches are edge-cached (cf cacheTtl) and time out
 *    fast; on any failure callers still render an h1 + links body —
 *    a bot never receives an empty body or a dead end.
 *
 * Files in functions/ starting with "_" are helpers, not routes.
 */

import { SAFE_LICENSE_CLAUSE, isLicensedLicense } from './_safeMode.js';
import { taxonomySlug, humanizeSlug, isCleanSlug } from './_slug.js';

/* ── clean taxonomy slugs ────────────────────────────────────────
 * Canonical taxonomy segment = taxonomySlug(kind, value), inserted
 * into URLs AS-IS (the non-Latin fallback is already percent-
 * encoded; re-encoding would double-encode). Canonical is not
 * always isCleanSlug()-clean: collection/uploader ids keep their
 * underscores/'@' and non-Latin slugs stay percent-encoded, by
 * _slug.js design — those forms are still the one canonical URL.
 */
export const TAXONOMY_KINDS = [
  'creator', 'tag', 'language', 'year', 'publisher', 'uploader',
  'archive-collection'
];

/** Canonical slug segment for a taxonomy value, or '' if none. */
export function cleanTaxonomySlug(kind, value) {
  let slug = '';
  try { slug = taxonomySlug(kind, value) || ''; } catch { slug = ''; }
  slug = String(slug).trim();
  // A slug is one ready-to-insert path segment: never a slash,
  // query, fragment or raw space (percent-encoded fallback is fine).
  return /^[A-Za-z0-9._%+@-]+$/.test(slug) ? slug : '';
}

/** Human display form of a canonical slug (Salomone Trismosin). */
export function humanizeTaxonomySlug(kind, slug) {
  let display = '';
  try { display = humanizeSlug(slug, kind) || ''; } catch { display = ''; }
  display = String(display).replace(/\s+/g, ' ').trim();
  if (display) return display;
  try { return decodeURIComponent(String(slug || '')).trim(); }
  catch { return String(slug || '').trim(); }
}

/**
 * Resolve one raw URL segment to its canonical taxonomy slug.
 * Returns { kind, slug, decoded, display, isClean } or null when
 * the segment is malformed / slugs to nothing (caller serves the
 * generic bot body or the human shell — never a dead end, and
 * never a redirect that could loop: the slug must reproduce
 * itself from its decoded form).
 */
export function taxonomySlugTarget(kind, rawSegment) {
  const raw = String(rawSegment || '');
  if (!raw || raw.length > 512) return null;
  let decoded;
  try { decoded = decodeURIComponent(raw).replace(/\s+/g, ' ').trim(); }
  catch { return null; }
  if (!decoded || decoded.length > 255) return null;
  const slug = cleanTaxonomySlug(kind, decoded);
  if (!slug || slug.length > 255) return null;
  let slugDecoded = slug;
  try { slugDecoded = decodeURIComponent(slug); } catch { /* keep slug */ }
  if (cleanTaxonomySlug(kind, slugDecoded) !== slug && raw !== slug) {
    return null;
  }
  return {
    kind, slug, decoded,
    display: humanizeTaxonomySlug(kind, slug),
    isClean: isCleanSlug(slug)
  };
}

/**
 * True when an uploader value carries an email address (plain
 * "name@host" or "Name <name@host>"). Email uploader pages stay
 * reachable by direct URL, but no internal link may expose the
 * address in an /uploader/<email> href — render the masked name
 * as plain text instead. Username uploaders keep their link.
 */
export function isEmailUploader(value) {
  return String(value || '').includes('@');
}

/**
 * Clean internal href for a taxonomy value ('' value -> hub-safe).
 * Returns '' for an email uploader: callers render plain text.
 */
export function taxonomyHref(kind, value) {
  if (kind === 'uploader' && isEmailUploader(value)) return '';
  const slug = cleanTaxonomySlug(kind, value);
  return slug ? `/${kind}/${slug}` : `/${kind}/${encodeURIComponent(String(value || ''))}`;
}

/**
 * Rewrite any taxonomy href (old encoded form included) to its
 * clean canonical form, dropping its query. Non-taxonomy hrefs
 * pass through untouched. Applied centrally in linkList() so no
 * bot body can emit an encoded/non-canonical taxonomy link.
 */
export function cleanTaxonomyHref(href) {
  const m = /^\/(creator|tag|language|year|publisher|uploader|archive-collection)\/([^/?#]+)\/?(?:[?#].*)?$/i
    .exec(String(href || ''));
  if (!m) return href;
  const kind = m[1].toLowerCase();
  if (kind === 'uploader') {
    // Never emit an /uploader/<email> href (raw or %40-encoded):
    // '' tells linkList() to render the label as plain text.
    let segment = m[2];
    try { segment = decodeURIComponent(segment); } catch { /* keep raw */ }
    if (isEmailUploader(segment)) return '';
  }
  const target = taxonomySlugTarget(kind, m[2]);
  return target ? `/${kind}/${target.slug}` : href;
}

/** Display label for a taxonomy value: humanized, email-safe. */
export function taxonomyDisplay(kind, value) {
  if (kind === 'uploader' && isEmailUploader(value)) {
    // Never headline a raw email (mirrors client uploaderDisplayName):
    // "Name <mail@…>" -> "Name"; "john.doe@…" -> "John Doe". Checked
    // on the raw value, not the slug, so the named form cannot leak
    // the domain through a slugified label either.
    const raw = String(value || '').trim();
    const named = /^(.+?)\s*<[^<>@\s]+@[^<>\s]+>$/.exec(raw);
    if (named && named[1].trim().length >= 2) return named[1].trim().slice(0, 48);
    const local = (raw.split('@')[0] || '')
      .replace(/[<>\s]+/g, ' ')
      .replace(/[._+-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return local.length >= 2 && /\p{L}/u.test(local)
      ? humanizeTaxonomySlug(kind, local.replace(/\s+/g, '-'))
      : 'Archive contributor';
  }
  const slug = cleanTaxonomySlug(kind, value);
  if (!slug) return String(value || '').trim();
  return humanizeTaxonomySlug(kind, slug);
}


/* Same list as _sitemapConfig.js ADULT_TERMS / adultContent.js. */
export const BOT_ADULT_TERMS = [
  'porn', 'pornography', 'pornographic', 'erotica', 'erotic',
  'hentai', 'xxx', 'nudity', 'nude', 'adult', 'explicit',
  'fetish', 'bdsm', 'playboy', 'penthouse'
];
const ADULT_RE = new RegExp(`\\b(${BOT_ADULT_TERMS.join('|')})\\b`, 'i');
const ADULT_CLAUSE =
  `NOT (subject:(${BOT_ADULT_TERMS.join(' OR ')}) OR ` +
  `title:(${[...BOT_ADULT_TERMS, 'sex', 'nudist'].join(' OR ')}))`;
const MEDIATYPE_CLAUSE = 'mediatype:(texts OR audio OR movies OR image OR software)';

/** Creator/publisher placeholders that never get a facet link. */
export const BOT_PLACEHOLDERS = new Set(
  ['unknown', 'unknown author', 'internet archive', 'anonymous']);
/** Subject tags too generic to be useful facet links. */
const JUNK_SUBJECTS = new Set(['book', 'books', 'pdf', 'ebook', 'e-book',
  'epub', 'text', 'texts', 'archive', 'internet archive', 'opensource',
  'community', 'download', 'free', 'read online']);

/* ── escaping / plain text ─────────────────────────────────────── */

export function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function decodeEntities(str) {
  return String(str)
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&nbsp;/gi, ' ')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&');
}

/** Archive metadata (may carry HTML/entities) → clean plain text. */
export function plainText(raw, max = 1200) {
  const text = decodeEntities(
    (Array.isArray(raw) ? raw.join(' ') : String(raw ?? ''))
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<\/p>/gi, ' ')
      .replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

/** Metadata field → trimmed string list (arrays, or ";"-joined). */
export function toList(raw, { splitSemicolon = true } = {}) {
  const parts = Array.isArray(raw)
    ? raw.flatMap((v) => (splitSemicolon ? String(v ?? '').split(';') : [String(v ?? '')]))
    : (splitSemicolon ? String(raw ?? '').split(';') : [String(raw ?? '')]);
  const seen = new Set();
  const out = [];
  for (const part of parts) {
    const value = plainText(part, 200);
    const key = value.toLowerCase();
    if (!value || seen.has(key)) continue;
    seen.add(key);
    out.push(value);
  }
  return out;
}

export function firstValue(raw) {
  return toList(raw, { splitSemicolon: false })[0] || '';
}

/** True when title/subjects/description look adult-tagged. */
export function isAdultMeta(meta) {
  if (!meta || typeof meta !== 'object') return false;
  if (meta.adult === true) return true;
  const haystack = [
    firstValue(meta.title),
    ...toList(meta.subject ?? meta.subjects),
    typeof meta.description === 'string' ? meta.description : ''
  ].join(' ');
  return ADULT_RE.test(haystack);
}

/* ── routes ────────────────────────────────────────────────────── */

/** mediatype → typed canonical route segment (mirrors [[path]].js). */
export function primaryRoute(mediatype) {
  const mt = String(Array.isArray(mediatype) ? (mediatype[0] || '') : (mediatype || ''))
    .toLowerCase();
  return (mt === 'movies' || mt === 'video') ? 'watch'
    : (mt === 'audio' || mt === 'etree') ? 'audio'
    : mt === 'image' ? 'image'
    : mt === 'software' ? 'software'
    : mt === 'texts' ? 'book'
    : 'item';
}

const TYPE_LABEL = {
  book: 'Book', watch: 'Film / Video', audio: 'Audio',
  image: 'Image', software: 'Software', item: 'Archive Item'
};
const TYPE_HUB = {
  book: ['/books', 'Books'], watch: ['/video', 'Cinema & Video'],
  audio: ['/audio', 'Audiobooks & Audio'], image: ['/images', 'Images'],
  software: ['/software', 'Software'], item: ['/books', 'Browse Books']
};
const TYPE_ACTION = {
  book: 'Read this book online', watch: 'Watch this film',
  audio: 'Listen to this audio', image: 'View this image',
  software: 'Open this software', item: 'Open item details & files'
};

/** Main section links every bot body carries (never a dead end). */
export const SECTION_LINKS = [
  ['/', 'LibraVault Home'], ['/books', 'Books'], ['/audio', 'Audiobooks'],
  ['/video', 'Cinema & Films'], ['/images', 'Images'],
  ['/software', 'Software'], ['/bengali', 'বাংলা সংগ্রহ · Bengali Collection'],
  ['/collections', 'Collections'], ['/search', 'Search the Archive'],
  ['/about', 'About LibraVault']
];

function linkList(links) {
  // A falsy href (or one cleanTaxonomyHref suppresses, e.g. an
  // /uploader/<email> link) renders the label as plain text —
  // visible, but exposing no URL.
  return `<ul>${links.map(([href, label]) => {
    const clean = href ? cleanTaxonomyHref(href) : '';
    return clean
      ? `<li><a href="${escHtml(clean)}">${escHtml(label)}</a></li>`
      : `<li>${escHtml(label)}</li>`;
  }).join('')}</ul>`;
}

function sectionNav() {
  return `<nav aria-label="LibraVault sections"><h2>Browse LibraVault</h2>${linkList(SECTION_LINKS)}</nav>`;
}

/**
 * Inject body HTML into the SPA shell's <main id="page-root">.
 * The client app replaces page-root content on render, so a
 * JS-executing visitor/bot never sees this twice. Falls back to
 * inserting right after <body> if the shell shape ever changes.
 */
export function injectBotBody(html, bodyHtml) {
  const article = `<article class="bot-seo-content" data-bot-body="1">${bodyHtml}</article>`;
  if (/<main id="page-root"[^>]*>[\s\S]*?<\/main>/i.test(html)) {
    return html.replace(/<main id="page-root"([^>]*)>[\s\S]*?<\/main>/i,
      `<main id="page-root"$1>${article}</main>`);
  }
  if (/<body[^>]*>/i.test(html)) {
    return html.replace(/<body[^>]*>/i, (m) => `${m}${article}`);
  }
  return `${html}${article}`;
}

/* ── archive.org fetching (timeout + edge cache, fail-soft) ────── */

/**
 * GET JSON with a hard timeout. Resolves { ok, status, json } or
 * null on network/timeout — never throws. cf options are ignored
 * outside Cloudflare (node tests inject fetchImpl via global fetch).
 */
export async function fetchJsonTimeout(url, {
  timeoutMs = 2500, cacheTtl = 86400, fetchImpl = fetch
} = {}) {
  const controller = typeof AbortController !== 'undefined'
    ? new AbortController() : null;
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
      cf: { cacheTtl, cacheEverything: true }
    });
    if (!res) return null;
    let json = null;
    try { json = await res.json(); } catch { json = null; }
    return { ok: Boolean(res.ok), status: res.status, json };
  })();
  attempt.catch(() => {}); // timeout winner: swallow late abort
  try {
    return await Promise.race([attempt, timeout]);
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Mirror of sanitizeSolrClause in web-app/js/services/archiveApi.js. */
export function sanitizeSolrClause(input) {
  return String(input || '')
    .replace(/["'():\[\]{}\\*?^~!&|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Token-AND clause: order-free, so a humanized slug display
 *  ('Salomone Trismosin') still matches the catalogue form
 *  ('Trismosin, Salomone'). Exact comma forms keep phrase search. */
function phraseOrTokenClause(field, value) {
  const clean = sanitizeSolrClause(value);
  if (!clean) return '';
  if (String(value).includes(',')) return `${field}:("${clean}")`;
  const tokens = [...new Set(clean.toLowerCase()
    .split(/[^\p{L}\p{N}\p{M}]+/u).filter(Boolean)
    .filter((t) => !['and', 'or', 'not'].includes(t)))];
  if (tokens.length <= 1) return `${field}:("${clean}")`;
  return `${field}:(${tokens.join(' AND ')})`;
}

/** Solr clause for one facet page, or '' when not queryable.
 *  Callers pass the humanized display for creator/tag/publisher
 *  and the canonical slug/id/code for the exact kinds. */
export function facetQueryFor(kind, value) {
  const clean = sanitizeSolrClause(value);
  switch (kind) {
    case 'creator': return phraseOrTokenClause('creator', value);
    case 'tag': return phraseOrTokenClause('subject', value);
    case 'uploader': return clean ? `uploader:("${clean}")` : '';
    case 'publisher': return phraseOrTokenClause('publisher', value);
    case 'language': return clean ? `language:("${clean}")` : '';
    case 'bengali': return 'language:("ben")';
    case 'archive-collection': {
      const id = String(value || '').trim();
      if (/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id)) {
        // A hyphenated slug may be the display form of an
        // underscore collection id (feature-films/feature_films).
        return id.includes('-')
          ? `collection:(${id} OR ${id.replace(/-/g, '_')})`
          : `collection:${id}`;
      }
      return clean ? `collection:("${clean}")` : '';
    }
    case 'year': {
      const text = String(value).trim();
      const decade = /^(\d{3,4})s$/i.exec(text);
      if (decade) {
        const start = Math.floor(Number(decade[1]) / 10) * 10;
        return `year:[${start} TO ${start + 9}]`;
      }
      const range = /^(\d{3,4})-(\d{3,4})$/.exec(text);
      if (range) return `year:[${range[1]} TO ${range[2]}]`;
      return /^\d{3,4}$/.test(text) ? `year:${text}` : '';
    }
    default: return '';
  }
}

const SEARCH_FIELDS = ['identifier', 'title', 'creator', 'mediatype',
  'year', 'downloads', 'avg_rating', 'num_reviews', 'subject',
  'language', 'licenseurl'];

/**
 * Popular items for a facet page: one advancedsearch request
 * (rows=20, downloads desc), adult items always excluded, Safe
 * Mode restricted to licensed items in the query AND re-checked
 * per doc. Resolves { numFound, docs } — empty on any failure.
 */
export async function fetchFacetItems(clause, {
  safeMode = false, rows = 20, timeoutMs = 2500, fetchImpl = fetch
} = {}) {
  if (!clause) return { numFound: null, docs: [] };
  const parts = [`(${clause})`, MEDIATYPE_CLAUSE, ADULT_CLAUSE];
  if (safeMode) parts.push(SAFE_LICENSE_CLAUSE);
  const params = new URLSearchParams();
  params.set('q', parts.join(' AND '));
  SEARCH_FIELDS.forEach((f) => params.append('fl[]', f));
  params.append('sort[]', 'downloads desc');
  params.set('rows', String(rows));
  params.set('page', '1');
  params.set('output', 'json');
  const res = await fetchJsonTimeout(
    `https://archive.org/advancedsearch.php?${params.toString()}`,
    { timeoutMs, cacheTtl: 3600, fetchImpl });
  const docs = res?.json?.response?.docs;
  if (!res?.ok || !Array.isArray(docs)) return { numFound: null, docs: [] };
  const numFound = Number(res.json.response.numFound);
  const clean = docs.filter((d) => {
    if (!d || !String(d.identifier || '').trim()) return false;
    if (isAdultMeta(d)) return false;
    if (safeMode && !isLicensedLicense(d)) return false;
    return true;
  });
  return { numFound: Number.isFinite(numFound) ? numFound : null, docs: clean };
}

/** Downloads/rating for one item (metadata endpoint lacks them). */
export async function fetchItemStats(identifier, { fetchImpl = fetch } = {}) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(identifier)) return null;
  const params = new URLSearchParams();
  params.set('q', `identifier:${identifier}`);
  ['identifier', 'downloads', 'avg_rating', 'num_reviews']
    .forEach((f) => params.append('fl[]', f));
  params.set('rows', '1');
  params.set('output', 'json');
  const res = await fetchJsonTimeout(
    `https://archive.org/advancedsearch.php?${params.toString()}`,
    { timeoutMs: 2000, cacheTtl: 3600, fetchImpl });
  const doc = res?.json?.response?.docs?.[0];
  return res?.ok && doc ? doc : null;
}

/* ── shared fragments ──────────────────────────────────────────── */

export function formatCount(n) {
  const num = Number(n);
  return Number.isFinite(num) ? num.toLocaleString('en-US') : '';
}

function itemListHtml(docs) {
  if (!docs.length) return '';
  const items = docs.map((d) => {
    const id = String(d.identifier).trim();
    const route = primaryRoute(d.mediatype);
    const title = plainText(firstValue(d.title) || id, 160);
    const creator = firstValue(d.creator);
    const year = /^\d{3,4}$/.test(String(d.year || '').trim())
      ? String(d.year).trim() : '';
    const meta = [creator, year].filter(Boolean).join(' · ');
    return `<li><a href="/${route}/${encodeURIComponent(id)}">${escHtml(title)}</a>` +
      (meta ? ` — ${escHtml(meta)}` : '') + '</li>';
  }).join('');
  return `<h2>Popular works</h2><ul>${items}</ul>`;
}

/** Related facet links derived from the listed docs themselves. */
function relatedLinksHtml(docs, ownKind, ownValue) {
  const tally = (values) => {
    const map = new Map();
    for (const v of values) {
      const key = v.toLowerCase();
      if (!map.has(key)) map.set(key, { value: v, count: 0 });
      map.get(key).count++;
    }
    return [...map.values()].sort((a, b) => b.count - a.count);
  };
  const own = String(ownValue || '').toLowerCase();
  const ownSlug = cleanTaxonomySlug(ownKind, ownValue);
  const groups = [];
  const creators = tally(docs.flatMap((d) => toList(d.creator)))
    .filter(({ value }) => value.length <= 120 && !value.includes('/')
      && !BOT_PLACEHOLDERS.has(value.toLowerCase())
      && !(ownKind === 'creator'
        && (value.toLowerCase() === own
          || cleanTaxonomySlug('creator', value) === ownSlug)))
    .slice(0, 6)
    .map(({ value }) => [taxonomyHref('creator', value),
      taxonomyDisplay('creator', value)]);
  if (creators.length) groups.push(['Creators', creators]);
  const tags = tally(docs.flatMap((d) => toList(d.subject)))
    .filter(({ value }) => value.length >= 2 && value.length <= 80
      && !value.includes('/') && !JUNK_SUBJECTS.has(value.toLowerCase())
      && !ADULT_RE.test(value)
      && !(ownKind === 'tag'
        && (value.toLowerCase() === own
          || cleanTaxonomySlug('tag', value) === ownSlug)))
    .slice(0, 8)
    .map(({ value }) => [taxonomyHref('tag', value),
      taxonomyDisplay('tag', value)]);
  if (tags.length) groups.push(['Related tags', tags]);
  const languages = tally(docs.flatMap((d) =>
    toList(d.language).map((v) => v.toLowerCase())))
    .filter(({ value }) => /^[a-z]{2,3}$/.test(value)
      && !(ownKind === 'language' && value === own)
      && !(ownKind === 'bengali' && value === 'ben'))
    .slice(0, 6)
    .map(({ value }) => value === 'ben'
      ? ['/bengali', 'Bengali (বাংলা)']
      : [taxonomyHref('language', value), value]);
  if (languages.length) groups.push(['Languages', languages]);
  const years = tally(docs.map((d) => String(d.year || '').trim())
    .filter((y) => /^\d{3,4}$/.test(y)))
    .filter(({ value }) => !(ownKind === 'year' && value === own))
    .slice(0, 6)
    .map(({ value }) => [taxonomyHref('year', value), value]);
  if (years.length) groups.push(['Years', years]);
  if (!groups.length) return '';
  return groups.map(([label, links]) =>
    `<h2>${escHtml(label)}</h2>${linkList(links)}`).join('');
}

/* ── item page body ────────────────────────────────────────────── */

const LANGUAGE_NAME_TO_CODE = {
  bengali: 'ben', hindi: 'hin', english: 'eng', urdu: 'urd',
  arabic: 'ara', spanish: 'spa', french: 'fra', german: 'deu',
  portuguese: 'por', russian: 'rus', tamil: 'tam', telugu: 'tel',
  marathi: 'mar', gujarati: 'guj', punjabi: 'pan', kannada: 'kan',
  malayalam: 'mal', odia: 'ori', assamese: 'asm', sanskrit: 'san',
  persian: 'per', turkish: 'tur', indonesian: 'ind', italian: 'ita',
  japanese: 'jpn', korean: 'kor', chinese: 'chi'
};

function languageLinks(raw) {
  const links = [];
  for (const value of toList(raw)) {
    const lower = value.toLowerCase();
    const code = /^[a-z]{2,3}$/.test(lower) ? lower
      : LANGUAGE_NAME_TO_CODE[lower];
    if (!code) continue;
    links.push(code === 'ben'
      ? ['/bengali', 'Bengali (বাংলা)']
      : [taxonomyHref('language', code), value]);
  }
  return links.slice(0, 4);
}

function extractYear(meta) {
  for (const raw of [meta?.year, meta?.date]) {
    const m = /\b(\d{3,4})\b/.exec(String(Array.isArray(raw) ? raw[0] : (raw ?? '')));
    if (m) {
      const year = Number(m[1]);
      if (year >= 100 && year <= new Date().getFullYear() + 1) return String(year);
    }
  }
  return '';
}

/**
 * Visible body for a typed item page. `metadata` is the raw
 * archive.org metadata object; `stats` an optional advancedsearch
 * doc (downloads/avg_rating/num_reviews). Adult items get a
 * generic 18+ notice only — no description, cover or tag text.
 */
export function buildItemBody({ identifier, metadata, stats = null, faqs = [], reviews = [] }) {
  const m = metadata || {};
  const route = primaryRoute(m.mediatype);
  const title = plainText(firstValue(m.title) || identifier, 300);
  const typedPath = `/${route}/${encodeURIComponent(identifier)}`;
  const [hubPath, hubLabel] = TYPE_HUB[route];
  const crumbs = `<nav aria-label="Breadcrumb"><a href="/">LibraVault</a> › ` +
    `<a href="${hubPath}">${escHtml(hubLabel)}</a> › ${escHtml(title)}</nav>`;

  if (isAdultMeta(m)) {
    return `${crumbs}<h1>${escHtml(title)}</h1>` +
      '<p>This Internet Archive item is tagged for adult audiences (18+) ' +
      'and is presented on LibraVault behind an age-warning gate. ' +
      'Open the item page to continue.</p>' +
      linkList([[typedPath, TYPE_ACTION[route]], [hubPath, `Browse ${hubLabel}`]]) +
      sectionNav();
  }

  const creators = toList(m.creator)
    .filter((c) => c.length <= 120 && !c.includes('/')
      && !BOT_PLACEHOLDERS.has(c.toLowerCase()))
    .slice(0, 3);
  const year = extractYear(m);
  const downloads = Number(stats?.downloads ?? m.downloads);
  const rating = Number(stats?.avg_rating ?? m.avg_rating);
  const reviewCountNum = Number(stats?.num_reviews ?? m.num_reviews);
  const metaBits = [TYPE_LABEL[route]];
  if (creators.length) metaBits.push(`by ${creators.join(', ')}`);
  if (year) metaBits.push(year);
  if (Number.isFinite(downloads) && downloads > 0) {
    metaBits.push(`${formatCount(downloads)} downloads`);
  }
  if (Number.isFinite(rating) && rating > 0) {
    metaBits.push(`rated ${rating.toFixed(1)}/5` +
      (Number.isFinite(reviewCountNum) && reviewCountNum > 0
        ? ` (${formatCount(reviewCountNum)} reviews)` : ''));
  }

  const description = plainText(m.description, 1200);
  const cover = `https://archive.org/services/img/${encodeURIComponent(identifier)}`;
  const coverAlt = creators.length ? `${title} by ${creators.join(', ')}` : title;

  const facetGroups = [];
  if (creators.length) {
    facetGroups.push(['Creator', creators.map((c) =>
      [taxonomyHref('creator', c), taxonomyDisplay('creator', c)])]);
  }
  const tags = toList(m.subject)
    .filter((t) => t.length >= 2 && t.length <= 80 && !t.includes('/')
      && !JUNK_SUBJECTS.has(t.toLowerCase()) && !ADULT_RE.test(t))
    .slice(0, 10);
  if (tags.length) {
    facetGroups.push(['Tags', tags.map((t) =>
      [taxonomyHref('tag', t), taxonomyDisplay('tag', t)])]);
  }
  const langs = languageLinks(m.language);
  if (langs.length) facetGroups.push(['Language', langs]);
  if (year) facetGroups.push(['Year', [[taxonomyHref('year', year), year]]]);
  const publishers = toList(m.publisher)
    .filter((p) => p.length >= 2 && p.length <= 120 && !p.includes('/')
      && !BOT_PLACEHOLDERS.has(p.toLowerCase()))
    .slice(0, 2);
  if (publishers.length) {
    facetGroups.push(['Publisher', publishers.map((p) =>
      [taxonomyHref('publisher', p), taxonomyDisplay('publisher', p)])]);
  }
  const collections = toList(m.collection)
    .filter((c) => /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(c))
    .slice(0, 5);
  if (collections.length) {
    facetGroups.push(['Archive collections', collections.map((c) =>
      [taxonomyHref('archive-collection', c),
        taxonomyDisplay('archive-collection', c)])]);
  }
  const uploader = firstValue(m.uploader);
  if (uploader.length >= 3 && uploader.length <= 120 && !uploader.includes('/')) {
    // Email uploader: masked name as plain text, no href — an
    // /uploader/<email> link would publish the address to crawlers.
    // Username uploader: keep the internal link. The raw metadata
    // value is checked too: firstValue() strips "<mail@…>" as a
    // tag, so the named form would otherwise look like a username.
    const rawUploader = Array.isArray(m.uploader)
      ? String(m.uploader[0] ?? '') : String(m.uploader ?? '');
    facetGroups.push(['Uploaded by',
      [[isEmailUploader(uploader) || isEmailUploader(rawUploader)
        ? null : taxonomyHref('uploader', uploader),
        taxonomyDisplay('uploader', uploader)]]]);
  }

  const actions = [[typedPath, TYPE_ACTION[route]]];
  if (route === 'book') actions.push([`/read/${encodeURIComponent(identifier)}`, 'Read in the LibraVault reader']);
  if (route !== 'item') actions.push([`/item/${encodeURIComponent(identifier)}`, 'Item details & all files']);
  actions.push([hubPath, `Browse more ${hubLabel}`]);

  return `${crumbs}<h1>${escHtml(title)}</h1>` +
    `<p>${escHtml(metaBits.join(' · '))}</p>` +
    // width/height reserve the cover box (services/img thumbs are
    // ~180px wide, ~3:4) so a rendering crawler gets no layout
    // shift when the lazy cover lands; max-width keeps it in-column.
    `<p><img src="${escHtml(cover)}" alt="${escHtml(coverAlt)}" width="180" height="240" loading="lazy" style="max-width:100%;height:auto" /></p>` +
    (description ? `<p>${escHtml(description)}</p>` : '') +
    `<h2>Open this ${TYPE_LABEL[route].toLowerCase()}</h2>${linkList(actions)}` +
    facetGroups.map(([label, links]) =>
      `<h2>${escHtml(label)}</h2>${linkList(links)}`).join('') +
    reviewsHtml(reviews) +
    faqHtml(faqs) +
    sectionNav();
}

/** Fallback item body when metadata cannot be fetched. */
export function buildItemFallbackBody({ identifier, routeKind = 'item' }) {
  const route = ['book', 'watch', 'audio', 'image', 'software', 'item']
    .includes(routeKind) ? routeKind : 'item';
  const humanTitle = plainText(identifier.replace(/[-_]+/g, ' '), 200) || identifier;
  const [hubPath, hubLabel] = TYPE_HUB[route];
  return `<nav aria-label="Breadcrumb"><a href="/">LibraVault</a> › ` +
    `<a href="${hubPath}">${escHtml(hubLabel)}</a></nav>` +
    `<h1>${escHtml(humanTitle)}</h1>` +
    '<p>An open-archive work preserved in the Internet Archive and ' +
    'available free on LibraVault — read, listen, watch and download ' +
    'public-domain and openly licensed books, audiobooks, films, ' +
    'images and software.</p>' +
    linkList([
      [`/${route}/${encodeURIComponent(identifier)}`, TYPE_ACTION[route]],
      [`/item/${encodeURIComponent(identifier)}`, 'Item details & all files'],
      [hubPath, `Browse ${hubLabel}`]
    ]) + sectionNav();
}

/**
 * Generic body for pages whose real content must not be exposed to
 * bots (Safe Mode unlicensed item, placeholder facet, malformed
 * URL): an h1 and working browse links, nothing item-specific.
 */
export function buildGenericBody({ heading, intro }) {
  return `<h1>${escHtml(heading)}</h1><p>${escHtml(intro)}</p>` + sectionNav();
}

/* ── facet / taxonomy page body ────────────────────────────────── */

/**
 * Visible body for creator/tag/collection/uploader/language/year/
 * publisher/bengali pages: h1, descriptive intro, item count when
 * known, popular-item typed links and related facet links.
 */
export function buildFacetBody({
  kind, value, heading, intro, numFound = null, docs = [],
  extraLinks = []
}) {
  const count = Number.isFinite(Number(numFound)) && numFound !== null
    ? `<p>${formatCount(numFound)} archived works on LibraVault.</p>` : '';
  return `<nav aria-label="Breadcrumb"><a href="/">LibraVault</a> › ${escHtml(heading)}</nav>` +
    `<h1>${escHtml(heading)}</h1><p>${escHtml(intro)}</p>${count}` +
    (extraLinks.length ? linkList(extraLinks) : '') +
    itemListHtml(docs) +
    relatedLinksHtml(docs, kind, value) +
    sectionNav();
}

/* ── hub / static page body ────────────────────────────────────── */

export function buildHubBody({ heading, intro, links = [], docs = [] }) {
  return `<h1>${escHtml(heading)}</h1><p>${escHtml(intro)}</p>` +
    (links.length ? `<h2>Explore</h2>${linkList(links)}` : '') +
    itemListHtml(docs) + sectionNav();
}

/* ── structured data (JSON-LD) + FAQ ─────────────────────────────
 * Honest-schema rules: a property is emitted only when the
 * archive.org metadata/files/reviews actually carry it. No fake
 * ratings (aggregateRating/review come solely from real
 * reviews[] entries, which are also rendered visibly in the body
 * so markup matches page content), no invented ISBN/pages/
 * duration, and offers only for SoftwareApplication — Google's
 * software-app rich result requires offers.price and the download
 * genuinely is free (price 0); books/films are not sold here, so
 * they get no Offer. FAQ answers are built from the same metadata
 * and rendered visibly (faqHtml) to match the FAQPage markup.
 */

const LANG_CODE_BCP47 = {
  ben: 'bn', hin: 'hi', eng: 'en', urd: 'ur', ara: 'ar', spa: 'es',
  fra: 'fr', fre: 'fr', deu: 'de', ger: 'de', por: 'pt', rus: 'ru',
  tam: 'ta', tel: 'te', mar: 'mr', guj: 'gu', pan: 'pa', kan: 'kn',
  mal: 'ml', ori: 'or', asm: 'as', san: 'sa', per: 'fa', fas: 'fa',
  tur: 'tr', ind: 'id', ita: 'it', jpn: 'ja', kor: 'ko', chi: 'zh',
  zho: 'zh'
};

export function languageCodes(raw) {
  const codes = [];
  for (const value of toList(raw)) {
    const lower = value.toLowerCase();
    const code = LANG_CODE_BCP47[lower]
      || (/^[a-z]{2,3}$/.test(lower) ? lower
        : LANG_CODE_BCP47[Object.keys(LANGUAGE_NAME_TO_CODE)
            .find((k) => k === lower) ? LANGUAGE_NAME_TO_CODE[lower] : '']);
    if (code && !codes.includes(code)) codes.push(code);
  }
  return codes.slice(0, 4);
}

function datePublishedOf(meta) {
  const raw = firstValue(meta?.date);
  const full = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  if (full) {
    const [, y, mo, d] = full;
    if (Number(mo) >= 1 && Number(mo) <= 12 && Number(d) >= 1 && Number(d) <= 31) {
      return `${y}-${mo}-${d}`;
    }
  }
  const year = extractYear(meta);
  return year || '';
}

/** Seconds / "h:mm:ss" / "83 min" → ISO 8601 duration, or ''. */
export function isoDuration(raw) {
  let seconds = NaN;
  const text = String(raw ?? '').trim();
  const hms = /^(?:(\d+):)?([0-5]?\d):([0-5]\d)(?:\.\d+)?$/.exec(text);
  if (hms) {
    seconds = Number(hms[1] || 0) * 3600 + Number(hms[2]) * 60 + Number(hms[3]);
  } else if (/^\d+(?:\.\d+)?$/.test(text)) {
    seconds = Math.round(Number(text));
  } else {
    const mins = /^(\d+(?:\.\d+)?)\s*(?:min|mins|minutes?)$/i.exec(text);
    if (mins) seconds = Math.round(Number(mins[1]) * 60);
  }
  if (!Number.isFinite(seconds) || seconds <= 0) return '';
  const h = Math.floor(seconds / 3600);
  const min = Math.floor((seconds % 3600) / 60);
  const sec = seconds % 60;
  return `PT${h ? `${h}H` : ''}${min ? `${min}M` : ''}${sec || (!h && !min) ? `${sec}S` : ''}`;
}

function durationOf(meta, files) {
  const fromMeta = isoDuration(firstValue(meta?.runtime));
  if (fromMeta) return fromMeta;
  let best = 0;
  for (const f of Array.isArray(files) ? files : []) {
    const d = isoDuration(f?.length);
    if (!d) continue;
    const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(d);
    const secs = Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
    if (secs > best) best = secs;
  }
  return best ? isoDuration(best) : '';
}

const JUNK_FORMATS = new Set(['metadata', 'item tile', 'archive bittorrent',
  'json', 'xml', 'checksums', 'scandata', 'archive item metadata']);
export function fileFormats(files) {
  const seen = new Set();
  const out = [];
  for (const f of Array.isArray(files) ? files : []) {
    const format = plainText(f?.format, 60);
    const key = format.toLowerCase();
    if (!format || seen.has(key) || JUNK_FORMATS.has(key)) continue;
    seen.add(key);
    out.push(format);
  }
  return out.slice(0, 12);
}

function isbnOf(meta) {
  for (const raw of toList(meta?.isbn, { splitSemicolon: false })) {
    const cleaned = raw.replace(/[^0-9Xx]/g, '').toUpperCase();
    if (cleaned.length === 10 || cleaned.length === 13) return cleaned;
  }
  return '';
}

function pagesOf(meta) {
  const n = Number(firstValue(meta?.imagecount) || firstValue(meta?.pages));
  return Number.isInteger(n) && n > 0 && n < 100000 ? n : 0;
}

/**
 * Normalise archive.org reviews[]: only entries with a real star
 * rating (1–5) count toward the aggregate; author/body/date are
 * carried when present. Returns { list, aggregate|null }.
 */
export function normaliseReviews(reviews) {
  const list = [];
  for (const r of Array.isArray(reviews) ? reviews : []) {
    const stars = Number(r?.stars ?? r?.rating);
    if (!Number.isFinite(stars) || stars < 1 || stars > 5) continue;
    const author = plainText(r?.reviewer || r?.screenname || r?.username || '', 90);
    const body = plainText(r?.reviewbody || r?.body || '', 500);
    const title = plainText(r?.reviewtitle || r?.title || '', 140);
    const dateRaw = String(r?.reviewdate || r?.date || '').trim();
    const date = /^\d{4}-\d{2}-\d{2}/.test(dateRaw) ? dateRaw.slice(0, 10) : '';
    list.push({ author, body, title, date, stars });
  }
  if (!list.length) return { list, aggregate: null };
  const avg = list.reduce((a, r) => a + r.stars, 0) / list.length;
  return {
    list,
    aggregate: {
      '@type': 'AggregateRating',
      ratingValue: Math.round(avg * 10) / 10,
      reviewCount: list.length,
      bestRating: 5,
      worstRating: 1
    }
  };
}

function reviewsHtml(reviews) {
  const { list, aggregate } = normaliseReviews(reviews);
  if (!list.length) return '';
  const shown = list.slice(0, 3).map((r) =>
    `<li>${escHtml(r.author || 'Archive reader')} rated it ${r.stars}/5` +
    (r.title ? ` — ${escHtml(r.title)}` : '') +
    (r.body ? `: ${escHtml(r.body)}` : '') + '</li>').join('');
  return `<h2>Reader reviews</h2><p>Average rating ` +
    `${aggregate.ratingValue}/5 from ${aggregate.reviewCount} ` +
    `Internet Archive review${aggregate.reviewCount === 1 ? '' : 's'}.</p><ul>${shown}</ul>`;
}

function faqHtml(faqs) {
  if (!faqs.length) return '';
  return '<h2>Frequently asked questions</h2>' + faqs.map((f) =>
    `<h3>${escHtml(f.q)}</h3><p>${escHtml(f.a)}</p>`).join('');
}

/**
 * Genuine Q&A built only from this item's metadata/files/license.
 * Every answer is true for this item; questions with no factual
 * answer are simply not asked.
 */
export function buildItemFaqs({ identifier, metadata, files = [] }) {
  const m = metadata || {};
  if (isAdultMeta(m)) return [];
  const route = primaryRoute(m.mediatype);
  const title = plainText(firstValue(m.title) || identifier, 200);
  const creators = toList(m.creator)
    .filter((c) => !BOT_PLACEHOLDERS.has(c.toLowerCase())).slice(0, 3);
  const year = extractYear(m);
  const formats = fileFormats(files);
  const faqs = [];
  const verb = { book: 'read', watch: 'watch', audio: 'listen to',
    image: 'view', software: 'download', item: 'open' }[route];
  faqs.push({
    q: `How can I ${verb} “${title}” on LibraVault?`,
    a: `Open this item's LibraVault page (/${route}/${identifier}) to ` +
      `${verb} it in your browser and see every available file for ` +
      'download. LibraVault streams the work directly from the ' +
      'Internet Archive; no account is needed.'
  });
  if (formats.length) {
    faqs.push({
      q: `What formats is “${title}” available in?`,
      a: `The Internet Archive copy of this item includes: ${formats.join(', ')}.`
    });
  }
  if (creators.length) {
    faqs.push({
      q: `Who created “${title}”?`,
      a: `${title} is by ${creators.join(', ')}${year ? `, published in ${year}` : ''}.`
    });
  } else if (year) {
    faqs.push({
      q: `When was “${title}” published?`,
      a: `${title} was published in ${year} and is preserved in the Internet Archive.`
    });
  }
  const langs = toList(m.language);
  if (langs.length) {
    faqs.push({
      q: `What language is “${title}” in?`,
      a: `This archive copy is catalogued in: ${langs.join(', ')}.`
    });
  }
  if (isLicensedLicense(m)) {
    faqs.push({
      q: `Is “${title}” free to download?`,
      a: 'Yes. This item carries a Creative Commons or public-domain ' +
        'licence in the Internet Archive, so it can be downloaded ' +
        'free from its LibraVault page.'
    });
  }
  return faqs.slice(0, 5);
}

export function breadcrumbJsonLd(crumbs) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(([name, url], i) => ({
      '@type': 'ListItem', position: i + 1, name, item: url
    }))
  };
}

const MUSIC_RE = /\b(music|jazz|classical|concert|album|song|songs|blues|rock|opera|symphony)\b/i;

/**
 * Full item JSON-LD @graph: typed item (Book / Movie / Audiobook /
 * MusicRecording / SoftwareApplication / ImageObject /
 * CreativeWork) + BreadcrumbList + FAQPage (when genuine Q&A
 * exists). Adult items get only a minimal CreativeWork +
 * breadcrumb — no description/image/rating/FAQ.
 */
export function buildItemJsonLd({
  identifier, metadata, reviews = [], files = [], canonicalUrl, origin
}) {
  const m = metadata || {};
  const route = primaryRoute(m.mediatype);
  const title = plainText(firstValue(m.title) || identifier, 300);
  const [hubPath, hubLabel] = TYPE_HUB[route];
  const breadcrumb = breadcrumbJsonLd([
    ['LibraVault', `${origin}/`],
    [hubLabel, `${origin}${hubPath}`],
    [title, canonicalUrl]
  ]);
  if (isAdultMeta(m)) {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'CreativeWork', name: title, url: canonicalUrl },
        breadcrumb
      ]
    };
  }
  const creators = toList(m.creator)
    .filter((c) => c.length <= 120 && !BOT_PLACEHOLDERS.has(c.toLowerCase()))
    .slice(0, 5);
  const people = creators.map((name) => ({ '@type': 'Person', name }));
  const subjects = toList(m.subject)
    .filter((t) => t.length >= 2 && t.length <= 80
      && !JUNK_SUBJECTS.has(t.toLowerCase()) && !ADULT_RE.test(t))
    .slice(0, 8);
  const collections = toList(m.collection);
  const isMusic = route === 'audio' && (
    String(Array.isArray(m.mediatype) ? m.mediatype[0] : m.mediatype)
      .toLowerCase() === 'etree'
    || subjects.some((t) => MUSIC_RE.test(t))
    || collections.some((c) => /music|audio.*concert/i.test(c)));
  const type = route === 'book' ? 'Book'
    : route === 'watch' ? 'Movie'
    : route === 'audio' ? (isMusic ? 'MusicRecording' : 'Audiobook')
    : route === 'software' ? 'SoftwareApplication'
    : route === 'image' ? 'ImageObject'
    : 'CreativeWork';
  const description = plainText(m.description, 500);
  const cover = `https://archive.org/services/img/${encodeURIComponent(identifier)}`;
  const datePublished = datePublishedOf(m);
  const langs = languageCodes(m.language);
  const duration = (route === 'watch' || route === 'audio')
    ? durationOf(m, files) : '';
  const { list: reviewList, aggregate } = normaliseReviews(reviews);

  const item = { '@type': type, name: title, url: canonicalUrl, image: cover };
  if (description) item.description = description;
  if (datePublished) item.datePublished = datePublished;
  if (langs.length) item.inLanguage = langs.length === 1 ? langs[0] : langs;
  if (subjects.length) item.genre = subjects;
  if (isLicensedLicense(m)) {
    const lic = firstValue(m.licenseurl);
    if (/^https?:\/\//i.test(lic)) item.license = lic;
  }
  if (type === 'Book' || type === 'Audiobook') {
    if (people.length) item.author = people.length === 1 ? people[0] : people;
  } else if (type === 'MusicRecording') {
    if (people.length) item.byArtist = people.length === 1 ? people[0] : people;
  } else if (people.length) {
    item.creator = people.length === 1 ? people[0] : people;
  }
  const publishers = toList(m.publisher)
    .filter((x) => x.length >= 2 && x.length <= 120
      && !BOT_PLACEHOLDERS.has(x.toLowerCase())).slice(0, 2);
  if (publishers.length && (type === 'Book' || type === 'Audiobook' || type === 'Movie')) {
    const orgs = publishers.map((name) => ({ '@type': 'Organization', name }));
    item.publisher = orgs.length === 1 ? orgs[0] : orgs;
  }
  if (type === 'Book' || type === 'Audiobook') {
    item['@id'] = `${canonicalUrl}#item`;
    const isbn = isbnOf(m);
    if (isbn) item.isbn = isbn;
    if (type === 'Audiobook') {
      item.bookFormat = 'https://schema.org/AudiobookFormat';
      item.potentialAction = {
        '@type': 'ListenAction',
        target: { '@type': 'EntryPoint', urlTemplate: canonicalUrl }
      };
    } else {
      const pages = pagesOf(m);
      if (pages) item.numberOfPages = pages;
      if (fileFormats(files).some((f) => /epub|pdf|kindle|daisy/i.test(f))) {
        item.bookFormat = 'https://schema.org/EBook';
      }
      // Google Book-actions edition (workExample) only when a real
      // ISBN exists — its required fields are isbn + bookFormat +
      // inLanguage + potentialAction; without an ISBN the flat Book
      // still carries the review snippet, and nothing is invented.
      if (isbn) {
        item.workExample = {
          '@type': 'Book',
          '@id': `${canonicalUrl}#edition`,
          isbn,
          bookFormat: 'https://schema.org/EBook',
          ...(langs.length ? { inLanguage: langs[0] } : {}),
          ...(datePublished ? { datePublished } : {}),
          potentialAction: {
            '@type': 'ReadAction',
            target: {
              '@type': 'EntryPoint',
              urlTemplate: `${origin}/read/${encodeURIComponent(identifier)}`
            }
          }
        };
      }
    }
  }
  if (duration) item.duration = duration;
  if (type === 'ImageObject') {
    item.contentUrl = cover;
    item.thumbnailUrl = cover;
    item.caption = title;
    // Google image-metadata rich result fields, real data only.
    if (creators.length) item.creditText = creators[0];
    if (item.license) item.acquireLicensePage = canonicalUrl;
  }
  if (type === 'SoftwareApplication') {
    const os = subjects.find((t) => /ms-dos|windows|macintosh|apple|commodore|amiga|linux|android/i.test(t))
      || collections.find((c) => /msdos|apple|commodore|amiga/i.test(c));
    if (os) item.operatingSystem = os;
    // applicationCategory must be a schema.org category value —
    // only when the subjects actually support one, never a guess.
    if (subjects.some((t) => /\bgames?\b/i.test(t))
        || collections.some((c) => /game/i.test(c))) {
      item.applicationCategory = 'GameApplication';
    } else if (subjects.some((t) => /education|educational/i.test(t))) {
      item.applicationCategory = 'EducationalApplication';
    }
    // Google's software-app rich result requires offers.price;
    // the download is genuinely free, so price 0 is truthful.
    item.offers = {
      '@type': 'Offer', price: 0, priceCurrency: 'USD',
      availability: 'https://schema.org/InStock', url: canonicalUrl
    };
  }
  if (aggregate) {
    item.aggregateRating = aggregate;
    const shown = reviewList.slice(0, 3).map((r) => ({
      '@type': 'Review',
      author: { '@type': 'Person', name: r.author || 'Archive reader' },
      reviewRating: {
        '@type': 'Rating', ratingValue: r.stars, bestRating: 5, worstRating: 1
      },
      ...(r.title ? { name: r.title } : {}),
      ...(r.body ? { reviewBody: r.body } : {}),
      ...(r.date ? { datePublished: r.date } : {})
    }));
    if (shown.length) item.review = shown;
  }
  const faqs = buildItemFaqs({ identifier, metadata: m, files });
  const graph = [item];
  if (type === 'Movie') {
    // VideoObject is Google's detectable video rich result (name,
    // description, thumbnailUrl, uploadDate required); the Movie
    // node above carries director/datePublished/real reviews for
    // the review snippet. uploadDate = real archive.org addeddate
    // when present, else metadata date/year — never invented.
    const added = firstValue(m.addeddate || m.publicdate).slice(0, 10);
    const videoFile = (Array.isArray(files) ? files : []).find((f) =>
      /\.(mp4|m4v|webm|ogv)$/i.test(String(f?.name || '')));
    graph.push({
      '@type': 'VideoObject',
      name: title,
      description: description
        || `Watch ${title} on LibraVault, streamed from the Internet Archive.`,
      thumbnailUrl: cover,
      uploadDate: /^\d{4}-\d{2}-\d{2}$/.test(added) ? added
        : (datePublished || undefined),
      ...(duration ? { duration } : {}),
      ...(videoFile?.name ? {
        contentUrl: `https://archive.org/download/${encodeURIComponent(identifier)}/${encodeURIComponent(videoFile.name).replace(/%2F/g, '/')}`
      } : {}),
      embedUrl: `https://archive.org/embed/${encodeURIComponent(identifier)}`,
      url: canonicalUrl
    });
  }
  graph.push(breadcrumb);
  if (faqs.length >= 2) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: faqs.map((f) => ({
        '@type': 'Question', name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a }
      }))
    });
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

/**
 * Taxonomy/facet JSON-LD @graph: CollectionPage whose mainEntity
 * is an ItemList of the popular works shown in the body, plus a
 * BreadcrumbList. `about` carries the facet entity when known.
 */
export function buildCollectionJsonLd({
  name, description, canonicalUrl, origin, docs = [], about = null,
  inLanguage = '', image = '', temporalCoverage = ''
}) {
  const page = {
    '@type': 'CollectionPage', name, description, url: canonicalUrl,
    isPartOf: { '@type': 'WebSite', name: 'LibraVault', url: origin }
  };
  if (about) page.about = about;
  if (inLanguage) page.inLanguage = inLanguage;
  if (temporalCoverage) page.temporalCoverage = temporalCoverage;
  if (image) page.image = image;
  if (docs.length) {
    page.mainEntity = {
      '@type': 'ItemList',
      numberOfItems: docs.length,
      itemListElement: docs.map((d, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: plainText(firstValue(d.title) || String(d.identifier), 200),
        url: `${origin}/${primaryRoute(d.mediatype)}/${encodeURIComponent(String(d.identifier).trim())}`
      }))
    };
  }
  return {
    '@context': 'https://schema.org',
    '@graph': [page, breadcrumbJsonLd([
      ['LibraVault', `${origin}/`], [name, canonicalUrl]
    ])]
  };
}

/**
 * Home-page graph: WebSite (with SearchAction) + Organization.
 * Sitelinks search box was retired by Google (2024) and
 * Organization is a knowledge-panel signal, so neither is a
 * guaranteed Rich Results Test item — they are correct, honest
 * markup regardless. Every other page carries a BreadcrumbList,
 * which is detectable.
 */
export function buildSiteJsonLd({ origin, description = '' }) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${origin}/#website`,
        name: 'LibraVault',
        url: `${origin}/`,
        ...(description ? { description } : {}),
        publisher: { '@id': `${origin}/#organization` },
        potentialAction: {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: `${origin}/search?q={search_term_string}`
          },
          'query-input': 'required name=search_term_string'
        }
      },
      {
        '@type': 'Organization',
        '@id': `${origin}/#organization`,
        name: 'LibraVault',
        url: `${origin}/`,
        logo: `${origin}/icons/icon-512.png`
      }
    ]
  };
}
