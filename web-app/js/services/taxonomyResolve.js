/**
 * LibraVault — reverse lookup: clean taxonomy slug → real
 * archive.org catalogue value + a Solr query that finds its items.
 *
 * Companion to slug.js (taxonomySlug builds the slug; this module
 * resolves an incoming slug back). Wiring (coordinator): import
 * { resolveTaxonomyName } from '../services/taxonomyResolve.js'
 * (add the usual ?v= stamp when wiring; slug.js is imported
 * unstamped here so node tests can load this file directly).
 *
 * Why this is not just "humanise the slug": the slug is lossy
 * (punctuation, diacritics, creator name order, collection-id
 * case), and archive.org field queries are tokenised, so the
 * reliable route per kind was verified live against
 * advancedsearch.php on 2026-12-22:
 *
 *  • Facets are NOT exposed: facet=true&facet.field=creator,
 *    facet[]=creator and every aggregations=… value tried
 *    (true/creator/subject/mediatype/…) return HTTP 400. Exact
 *    name recovery therefore reads the field back from returned
 *    docs (fl[]=creator/subject/publisher) and picks the value
 *    whose taxonomySlug() equals the incoming slug.
 *  • Phrase queries are token phrases, not exact values:
 *    subject:("Science Fiction") also matches "Science fiction
 *    television programs"; publisher:("Macmillan and Co.,
 *    Limited") matches "London, Macmillan and Co., Limited".
 *    Hyphens tokenise like spaces (subject:("science-fiction")
 *    ≡ subject:("Science Fiction"), 71,809), diacritics fold
 *    (publisher token "trubner" matches "Trübner"), apostrophes
 *    join (creator:(obrien) = 903), and "and" / single letters
 *    are real tokens (publisher:(k AND paul …) works).
 *  • Creator slugs reorder "Last, First", so creator uses token
 *    AND (matches both orders: creator:("trismosin" AND
 *    "salomon") = 14, incl. "Salomon Trismosin"). Tag/publisher
 *    slugs keep order, so phrase first, token-AND fallback when
 *    the phrase finds nothing — subject:("hinduism purana") = 0
 *    (semicolon-stuffed subjects have no phrase adjacency) while
 *    subject:(hinduism AND purana) = 430.
 *  • A slug token may not exist at all ("Trismosin, Salomone" →
 *    salomone-trismosin; creator:("salomone" AND "trismosin")
 *    = 0 — the catalogue spelling is "Salomon"). Fallback:
 *    search the longest token alone, score returned values, and
 *    accept a near match (slug edit distance ≤ 2 or token
 *    Jaccard ≥ 0.5) with exact:false + canonicalSlug set, so the
 *    caller can 301 to the canonical slug instead of dead-ending.
 *  • Uploader values are never returned in docs (fl[]=uploader
 *    is silently dropped — privacy), and email uploaders do not
 *    tokenise by slug parts: uploader:(info AND librivox AND
 *    org) = 0 but uploader:("info@librivox.org") = 22,043, while
 *    uploader:("info") = 10.4M (single-token checks are
 *    meaningless). So: an email/username slug (slug.js keeps it
 *    canonical, lowercased) is queried verbatim and verified by
 *    numFound; a generic hyphen slug tries reconstructed
 *    candidates (slug, slug_with_underscores, slug.with.dots,
 *    joined, local@domain forms) in order, first hit wins.
 *  • Collection ids are exact keywords, case-sensitive, never
 *    tokenised: collection:feature_films = 30,768 but
 *    collection:("feature-films") = collection:(feature AND
 *    films) = 0, and collection:archiveit-collection-3375 = 0
 *    vs collection:ArchiveIt-Collection-3375 = 26. Recovery
 *    goes through identifier: search, which IS case-insensitive
 *    and returns the canonical-case id + title + mediatype
 *    (identifier:archiveit-collection-3375 → ArchiveIt-
 *    Collection-3375, mediatype collection, "Joss Whedon").
 *  • Item identifiers: hyphen and underscore are DISTINCT ids,
 *    no aliasing — metadata/anthem-librivox and
 *    metadata/skanda_puran_gita_press return HTTP 200 {} (empty)
 *    while the underscore/hyphen originals resolve; metadata is
 *    also case-sensitive (metadata/Anthem_Librivox = {}).
 *    identifier: search is case-insensitive and returns the
 *    canonical case, so item resolution tries the exact segment
 *    first (a real hyphenated id always wins), then the
 *    hyphens→underscores reverse map — the itemSlugAlias()
 *    order from slug.js. Never emit the alias as canonical.
 *  • Language values mix codes and names as separate values:
 *    language:(ben) = 54,089 and language:(bengali) = 7,568,
 *    language:(ben OR bengali) = 61,654. A language slug (code
 *    or name) therefore resolves locally to code + display name
 *    and an OR query covering both spellings. Year slugs are
 *    likewise local (year:[1900 TO 1950]).
 *  • Pure non-Latin values slug to a native-script hyphen slug
 *    (slug.js fallback: 'রবীন্দ্রনাথ ঠাকুর' →
 *    encodeURIComponent('রবীন্দ্রনাথ-ঠাকুর')). That form is lossy
 *    like any hyphen slug — spaces/punctuation and creator
 *    'Last, First' order are gone — so it resolves exactly like a
 *    Latin slug: decode the segment, hyphens are token
 *    separators, token search (creator AND / tag+publisher
 *    phrase-then-AND) plus candidate verification (a returned
 *    field value whose taxonomySlug() reproduces the canonical
 *    slug is the exact name; otherwise the heading is the
 *    humanised native words, never the percent-encoded segment
 *    or the hyphen-joined form). The old percent-encoded form
 *    with %20 spaces (encodeURIComponent('রবীন্দ্রনাথ ঠাকুর')),
 *    the decoded native hyphen form a router hands back
 *    ('রবীন্দ্রনাথ-ঠাকুর') and the decoded space form all
 *    normalise to the one canonical encoded hyphen slug, which
 *    is returned as canonicalSlug so the caller can redirect
 *    the old form to it. slugTokens() keeps \p{M} marks, so
 *    Bengali vowel signs survive tokenising intact.
 *
 * Return shape (null only for an empty slug / unknown kind /
 * a collection slug that resolves to a non-collection item):
 *   { kind, slug, name, query, exact, canonicalSlug,
 *     matchedValue, numFound, code?, identifier? }
 *   name          display heading (real catalogue value when
 *                 recovered, else humanised slug)
 *   query         Solr clause for searchArchive({ query })
 *   exact         true when matchedValue slugifies back to slug
 *   canonicalSlug taxonomySlug(kind, name/matchedValue); when it
 *                 differs from slug the caller should redirect
 *   matchedValue  the catalogue value found, or null
 *   numFound      archive.org count for query, or null when no
 *                 fetch was needed / the fetch failed (this
 *                 module never throws: on network failure it
 *                 returns the best-effort slug-derived query
 *                 with exact:false so the page still renders).
 *
 * fetchFn is injectable for tests: (url) => Promise<Response-like
 * with .json()>. Defaults to globalThis.fetch. At most 2 search
 * calls for creator/tag/publisher; candidate verification for
 * uploader/collection/item stops at the first hit.
 */
import { taxonomySlug, humanizeSlug, slugTokens } from './slug.js';

const SEARCH_URL = 'https://archive.org/advancedsearch.php';

/* Kind aliases mirror slug.js (its normaliser is not exported). */
const KIND_ALIASES = {
  author: 'creator', authors: 'creator', creators: 'creator',
  subject: 'tag', subjects: 'tag', tags: 'tag', topic: 'tag',
  topics: 'tag', languages: 'language', publishers: 'publisher',
  uploaders: 'uploader', 'archive-collection': 'collection',
  collections: 'collection', years: 'year',
  items: 'item', books: 'book', ebook: 'book', ebooks: 'book',
  text: 'book', texts: 'book', film: 'watch', films: 'watch',
  movie: 'watch', movies: 'watch', video: 'watch', videos: 'watch',
  audiobook: 'audio', audiobooks: 'audio', images: 'image'
};
const KNOWN_KINDS = new Set([
  'creator', 'tag', 'language', 'publisher', 'uploader',
  'collection', 'year', 'item', 'book', 'watch', 'audio',
  'image', 'software'
]);
const ITEM_KINDS = new Set(['item', 'book', 'watch', 'audio', 'image', 'software']);

/* Solr field per doc-recoverable kind. */
const FIELD = { creator: 'creator', tag: 'subject', publisher: 'publisher' };

/**
 * Language code → display name (mirrors languagePage.js
 * LANGUAGE_NAMES, plus bibliographic aliases fre/ger/per/chi).
 * Preferred code per name wins the reverse map (fas over per,
 * zho over chi, fra over fre).
 */
const LANGUAGE_NAMES = {
  ben: 'Bengali', hin: 'Hindi', eng: 'English', urd: 'Urdu',
  ara: 'Arabic', spa: 'Spanish', fra: 'French', fre: 'French',
  deu: 'German', ger: 'German', por: 'Portuguese', rus: 'Russian',
  tam: 'Tamil', tel: 'Telugu', mar: 'Marathi', guj: 'Gujarati',
  pan: 'Punjabi', kan: 'Kannada', mal: 'Malayalam', ori: 'Odia',
  asm: 'Assamese', san: 'Sanskrit', fas: 'Persian', per: 'Persian',
  tur: 'Turkish', ind: 'Indonesian', ita: 'Italian', jpn: 'Japanese',
  kor: 'Korean', zho: 'Chinese', chi: 'Chinese', nld: 'Dutch',
  dut: 'Dutch'
};
const LANGUAGE_CODE_BY_NAME = {};
for (const [code, name] of Object.entries(LANGUAGE_NAMES)) {
  const key = name.toLowerCase();
  if (!LANGUAGE_CODE_BY_NAME[key]) LANGUAGE_CODE_BY_NAME[key] = code;
}
/* ISO 639-1 → the 3-letter code archive.org values use. */
const LANGUAGE_ISO1 = {
  bn: 'ben', hi: 'hin', en: 'eng', ur: 'urd', ar: 'ara', es: 'spa',
  fr: 'fra', de: 'deu', pt: 'por', ru: 'rus', ta: 'tam', te: 'tel',
  mr: 'mar', gu: 'guj', pa: 'pan', kn: 'kan', ml: 'mal', or: 'ori',
  as: 'asm', sa: 'san', fa: 'fas', tr: 'tur', id: 'ind', it: 'ita',
  ja: 'jpn', ko: 'kor', zh: 'zho', nl: 'nld'
};

/* Strip Solr syntax from a recovered value before quoting it. */
const sanitize = (v) => String(v || '')
  .replace(/["'():[\]{}\\*?^~!&|]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const tokenAndQuery = (field, tokens) =>
  `${field}:(${tokens.map((t) => `"${sanitize(t)}"`).join(' AND ')})`;
const phraseQuery = (field, tokens) =>
  `${field}:("${tokens.map(sanitize).filter(Boolean).join(' ')}")`;

/** One advancedsearch call → { numFound, docs } (never throws). */
async function search(fetchFn, q, fields, rows) {
  const params = new URLSearchParams();
  params.set('q', q);
  fields.forEach((f) => params.append('fl[]', f));
  if (rows > 0) params.append('sort[]', 'downloads desc');
  params.set('rows', String(rows));
  params.set('page', '1');
  params.set('output', 'json');
  const res = await fetchFn(`${SEARCH_URL}?${params.toString()}`);
  const json = res && typeof res.json === 'function' ? await res.json() : res;
  const response = (json && json.response) || {};
  return {
    numFound: Number(response.numFound) || 0,
    docs: Array.isArray(response.docs) ? response.docs : []
  };
}

/**
 * Distinct field values from docs, with frequency. Multi-value
 * fields arrive as arrays; semicolon-stuffed single strings
 * ("Trismosin, Salomon, pseud.?; K., J", "London, Macmillan…;
 * New York, …") also contribute their pieces, since a slug may
 * have been built from one piece (cleanSubjectTags splits tags
 * the same way).
 */
function collectValues(docs, field) {
  const counts = new Map();
  const add = (v) => {
    const value = String(v || '').trim();
    if (value) counts.set(value, (counts.get(value) || 0) + 1);
  };
  for (const doc of docs) {
    const raw = doc ? doc[field] : null;
    (Array.isArray(raw) ? raw : [raw]).forEach((v) => {
      add(v);
      if (typeof v === 'string' && v.includes(';')) v.split(';').forEach(add);
    });
  }
  return [...counts.entries()].map(([value, count]) => ({ value, count }));
}

/* Prefer frequent, then mixed-case (not ALL-CAPS), then short. */
function pickBest(candidates) {
  return candidates.slice().sort((a, b) =>
    b.count - a.count ||
    (a.value === a.value.toUpperCase()) - (b.value === b.value.toUpperCase()) ||
    a.value.length - b.value.length)[0] || null;
}

function levenshtein(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1, dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return dp[a.length][b.length];
}

/**
 * Score recovered values against the slug:
 *  exact       taxonomySlug(kind, value) === slug
 *  containment value slug contains the slug's token sequence
 *              ("london-macmillan-and-co-limited" ⊃ slug) —
 *              the query works, the heading stays humanised
 *  near        edit distance ≤ 2 or token Jaccard ≥ 0.5 —
 *              a spelling variant worth redirecting to (for
 *              percent-encoded native slugs the edit distance
 *              is inflated by %XX triplets, so the token
 *              Jaccard is what carries native near matches)
 */
function matchValues(kind, slug, values) {
  const slugToks = slugTokens(slug);
  const exact = [];
  const containment = [];
  let near = null;
  for (const { value, count } of values) {
    const valueSlug = taxonomySlug(kind, value);
    if (!valueSlug) continue;
    if (valueSlug === slug) { exact.push({ value, count }); continue; }
    const valueToks = slugTokens(valueSlug);
    const contains = slugToks.length > 0 && valueToks.length > slugToks.length &&
      valueToks.some((_, i) => slugToks.every((t, j) => valueToks[i + j] === t));
    if (contains) { containment.push({ value, count }); continue; }
    const dist = levenshtein(slug, valueSlug);
    const inter = slugToks.filter((t) => valueToks.includes(t)).length;
    const union = new Set([...slugToks, ...valueToks]).size || 1;
    const jaccard = inter / union;
    if (dist <= 2 || jaccard >= 0.5) {
      const score = (1 - dist / Math.max(slug.length, valueSlug.length)) + jaccard;
      if (!near || score > near.score ||
          (score === near.score && count > near.count)) {
        near = { value, count, valueSlug, score };
      }
    }
  }
  return {
    exact: pickBest(exact),
    containment: pickBest(containment),
    near
  };
}

const base = (kind, slug) => ({
  kind, slug, name: humanizeSlug(slug, kind), query: '',
  exact: false, canonicalSlug: slug, matchedValue: null, numFound: null
});

/* creator / tag / publisher: doc-field exact-name recovery. */
async function resolveFieldKind(kind, slug, fetchFn) {
  const field = FIELD[kind];
  const tokens = slugTokens(slug);
  const out = base(kind, slug);
  if (!tokens.length) return out;
  /* Creator order is slug-reordered → AND; tag/publisher keep
     order → phrase, with AND as the zero-result fallback. */
  let query = kind === 'creator'
    ? tokenAndQuery(field, tokens)
    : phraseQuery(field, tokens);
  out.query = query;
  try {
    let { numFound, docs } = await search(fetchFn, query, ['identifier', field], 50);
    if (numFound === 0 && kind !== 'creator') {
      query = tokenAndQuery(field, tokens);
      ({ numFound, docs } = await search(fetchFn, query, ['identifier', field], 50));
      out.query = query;
    }
    if (numFound === 0 && tokens.length > 1) {
      /* A token may be misspelt in the slug (salomone): search
         the longest token alone and look for a near value. */
      const longest = tokens.slice().sort((a, b) => b.length - a.length)[0];
      const relaxed = await search(
        fetchFn, tokenAndQuery(field, [longest]), ['identifier', field], 50);
      const { near } = matchValues(kind, slug, collectValues(relaxed.docs, field));
      if (near) {
        out.name = near.value;
        out.matchedValue = near.value;
        out.canonicalSlug = near.valueSlug;
        out.query = tokenAndQuery(field, slugTokens(near.valueSlug));
        out.numFound = null; /* count belongs to the canonical query */
        return out;
      }
      out.numFound = 0;
      return out;
    }
    out.numFound = numFound;
    const { exact, containment } =
      matchValues(kind, slug, collectValues(docs, field));
    if (exact) {
      out.name = exact.value;
      out.matchedValue = exact.value;
      out.exact = true;
    } else if (containment) {
      out.matchedValue = containment.value;
    }
    /* No near-redirect here: when the slug query itself finds
       items (e.g. a semicolon-stuffed tag via token AND), the
       slug is a real page — near values are only for the
       zero-result spelling fallback above. */
    return out;
  } catch {
    return out; /* best-effort query, numFound null */
  }
}

/* uploader: verbatim id slug, else reconstructed candidates. */
async function resolveUploader(slug, fetchFn) {
  const out = base('uploader', slug);
  out.name = slug; /* display layer masks emails (uploaderDisplayName) */
  const candidates = [];
  const push = (c) => { if (c && !candidates.includes(c)) candidates.push(c); };
  push(slug);
  if (!slug.includes('@') && slug.includes('-')) {
    const tokens = slug.split('-').filter(Boolean);
    push(tokens.join('_'));
    push(tokens.join('.'));
    push(tokens.join(''));
    if (tokens.length >= 3) {
      const domain = tokens.slice(-2).join('.');
      const local = tokens.slice(0, -2);
      ['.', '-', '_', ''].forEach((sep) => push(`${local.join(sep)}@${domain}`));
    }
  }
  out.query = `uploader:("${sanitize(candidates[0])}")`;
  /* Single-token usernames cannot be verified (uploader:("info")
     matches 10.4M items) — trust the canonical slug as-is. */
  if (candidates.length === 1 && !slug.includes('@') && !/[-_.]/.test(slug)) {
    out.exact = true;
    out.matchedValue = slug;
    return out;
  }
  try {
    for (const candidate of candidates.slice(0, 8)) {
      const query = `uploader:("${sanitize(candidate)}")`;
      const { numFound } = await search(fetchFn, query, ['identifier'], 0);
      if (numFound > 0) {
        out.query = query;
        out.numFound = numFound;
        out.matchedValue = candidate;
        out.name = candidate;
        out.exact = candidate === slug;
        out.canonicalSlug = taxonomySlug('uploader', candidate);
        return out;
      }
    }
    out.numFound = 0;
    return out;
  } catch {
    return out;
  }
}

/* collection / item: identifier: search recovers canonical case. */
async function resolveIdentifierKind(kind, slug, fetchFn) {
  const out = base(kind, slug);
  const candidates = [slug];
  if (slug.includes('-')) candidates.push(slug.replace(/-/g, '_'));
  if (kind === 'collection' && slug.includes('-')) {
    candidates.push(slug.replace(/-/g, ''));
  }
  out.query = kind === 'collection'
    ? `collection:${slug}`
    : `identifier:${slug}`;
  try {
    for (const candidate of candidates) {
      const { docs } = await search(
        fetchFn, `identifier:${candidate}`,
        ['identifier', 'title', 'mediatype'], 1);
      const doc = docs[0];
      if (!doc || !doc.identifier) continue;
      if (kind === 'collection' &&
          String(doc.mediatype || '').toLowerCase() !== 'collection') {
        return null; /* a real item, but not a collection */
      }
      out.identifier = doc.identifier;
      out.matchedValue = doc.identifier;
      out.exact = candidate === slug && doc.identifier === slug;
      out.canonicalSlug = kind === 'collection'
        ? taxonomySlug('collection', doc.identifier)
        : doc.identifier;
      out.name = kind === 'collection'
        ? (String(doc.title || '').trim() || humanizeSlug(doc.identifier, kind))
        : (String(doc.title || '').trim() || doc.identifier);
      out.query = kind === 'collection'
        ? `collection:${doc.identifier}`
        : `identifier:${doc.identifier}`;
      out.numFound = 1;
      return out;
    }
    out.numFound = 0;
    return out;
  } catch {
    return out;
  }
}

/* language: local name↔code map, OR query over both spellings. */
function resolveLanguage(slug) {
  const out = base('language', slug);
  const code = LANGUAGE_NAMES[slug]
    ? slug
    : (LANGUAGE_CODE_BY_NAME[slug] || LANGUAGE_ISO1[slug] || '');
  if (code) {
    const name = LANGUAGE_NAMES[code];
    out.code = code;
    out.name = name;
    out.matchedValue = code;
    out.exact = true;
    out.canonicalSlug = code;
    out.query = `language:(${code} OR ${name.toLowerCase()})`;
    return out;
  }
  /* Unknown code (2–3 letters) passes through; an unknown name
     phrase-searches the language field as-is. */
  out.query = /^[a-z]{2,3}$/.test(slug)
    ? `language:(${slug})`
    : phraseQuery('language', slugTokens(slug));
  if (/^[a-z]{2,3}$/.test(slug)) {
    out.code = slug;
    out.name = slug.toUpperCase();
    out.matchedValue = slug;
    out.exact = true;
  }
  return out;
}

/* year: 1915 → year:[1915 TO 1915]; 1900-1950 → range. */
function resolveYear(slug) {
  const out = base('year', slug);
  const m = /^(\d{3,4})(?:-(\d{3,4}))?$/.exec(slug);
  if (m) {
    out.name = slug;
    out.matchedValue = slug;
    out.exact = true;
    out.query = `year:[${m[1]} TO ${m[2] || m[1]}]`;
  } else {
    out.query = phraseQuery('year', slugTokens(slug));
  }
  return out;
}

/**
 * Pure non-Latin slug in any inbound form — canonical encoded
 * hyphen segment, old %20-spaces segment, or the decoded native
 * form (hyphen- or space-joined) a router hands back — →
 * { decoded, canonicalSlug, display }, or null when the slug is
 * not pure non-Latin (any [A-Za-z0-9] present: Latin/mixed slugs
 * and exact ids keep their existing routes) or is malformed.
 * canonicalSlug is taxonomySlug(kind, decoded): the encoded
 * native hyphen slug, creator comma order already reordered.
 * display is the humanised native words ('রবীন্দ্রনাথ ঠাকুর').
 */
function nativeSlugInfo(kind, slug) {
  let decoded;
  try { decoded = decodeURIComponent(slug); } catch { return null; }
  decoded = decoded.trim();
  if (!decoded || /[A-Za-z0-9]/.test(decoded) ||
      !/[\p{L}\p{N}]/u.test(decoded)) return null;
  const canonicalSlug = taxonomySlug(kind, decoded);
  if (!canonicalSlug) return null;
  return {
    decoded,
    canonicalSlug,
    display: humanizeSlug(canonicalSlug, kind) || decoded.replace(/-+/g, ' ')
  };
}

/* Native-script uploader slug: no id to reconstruct, so the
   humanised native name is the search value, verified by count
   (uploader values are never returned in docs). exact stays
   false — hyphens→spaces cannot recover original punctuation. */
async function resolveNativeUploader(slug, native, fetchFn) {
  const out = base('uploader', slug);
  out.name = native.display;
  out.canonicalSlug = native.canonicalSlug;
  out.query = `uploader:("${sanitize(native.display)}")`;
  try {
    const { numFound } = await search(fetchFn, out.query, ['identifier'], 0);
    out.numFound = numFound;
    if (numFound > 0) out.matchedValue = native.display;
  } catch { /* best-effort query, numFound null */ }
  return out;
}

/* Native-script collection slug: it came from a collection
   TITLE (ids are ASCII), so recover the id by title search +
   candidate verification (title slugifies back to the canonical
   native slug, mediatype collection). The canonical slug then
   becomes the exact archive id, for the caller to redirect to.
   Unverified: humanised heading + best-effort clause, no throw. */
async function resolveNativeCollection(slug, native, fetchFn) {
  const out = base('collection', slug);
  out.name = native.display;
  out.canonicalSlug = native.canonicalSlug;
  out.query = `collection:("${sanitize(native.display)}")`;
  try {
    const { docs } = await search(
      fetchFn,
      `title:("${sanitize(native.display)}") AND mediatype:(collection)`,
      ['identifier', 'title', 'mediatype'], 50);
    const hit = docs.find((d) => d && d.identifier &&
      String(d.mediatype || '').toLowerCase() === 'collection' &&
      taxonomySlug('collection', String(d.title || '')) === native.canonicalSlug);
    if (hit) {
      out.identifier = hit.identifier;
      out.matchedValue = hit.identifier;
      out.name = String(hit.title || '').trim() || native.display;
      out.exact = true;
      out.canonicalSlug = taxonomySlug('collection', hit.identifier);
      out.query = `collection:${hit.identifier}`;
      out.numFound = 1;
    }
  } catch { /* best-effort clause, numFound null */ }
  return out;
}

/**
 * Resolve a clean taxonomy slug back to its catalogue value.
 * See the header for the return shape and per-kind evidence.
 */
export async function resolveTaxonomyName(kind, slug, fetchFn) {
  const k = KIND_ALIASES[String(kind || '').trim().toLowerCase()] ||
    String(kind || '').trim().toLowerCase();
  const s = String(slug || '').trim();
  if (!s || !KNOWN_KINDS.has(k)) return null;
  const doFetch = typeof fetchFn === 'function'
    ? fetchFn
    : (...args) => globalThis.fetch(...args);

  /* Pure non-Latin slug (native hyphen canonical, old %20 form,
     or decoded native form): normalise to the canonical encoded
     hyphen slug first, then resolve that — token search +
     candidate verification for creator/tag/publisher, so the
     heading is the exact catalogue value when one verifies and
     the humanised native words otherwise. out.slug keeps the
     inbound form, so canonicalSlug !== slug tells the caller to
     redirect the old/decoded form to the canonical segment. */
  const native = nativeSlugInfo(k, s);
  if (native) {
    if (FIELD[k]) {
      const out = await resolveFieldKind(k, native.canonicalSlug, doFetch);
      out.slug = s;
      return out;
    }
    if (k === 'uploader') return resolveNativeUploader(s, native, doFetch);
    if (k === 'collection') return resolveNativeCollection(s, native, doFetch);
    /* language/year/item: resolve the canonical segment
       (display humanises from it, never gibberish). */
    const out = ITEM_KINDS.has(k)
      ? await resolveIdentifierKind(k, native.canonicalSlug, doFetch)
      : k === 'language'
        ? resolveLanguage(native.canonicalSlug.toLowerCase())
        : resolveYear(native.canonicalSlug);
    if (out) out.slug = s;
    return out;
  }

  /* Percent-encoded Latin/mixed legacy value: the decoded form
     IS the exact search value; canonicalSlug is its clean slug,
     so an old encoded URL still redirects to the canonical. */
  if (/%[0-9A-Fa-f]{2}/.test(s) && FIELD[k]) {
    try {
      const name = decodeURIComponent(s);
      const out = base(k, s);
      out.name = name;
      out.matchedValue = name;
      out.exact = true;
      out.canonicalSlug = taxonomySlug(k, name) || s;
      out.query = `${FIELD[k]}:("${sanitize(name)}")`;
      return out;
    } catch { /* fall through to token search */ }
  }

  if (FIELD[k]) return resolveFieldKind(k, s, doFetch);
  if (k === 'uploader') return resolveUploader(s, doFetch);
  if (k === 'collection' || ITEM_KINDS.has(k)) {
    return resolveIdentifierKind(k, s, doFetch);
  }
  if (k === 'language') return resolveLanguage(s.toLowerCase());
  return resolveYear(s);
}
