/**
 * LibraVault — taxonomy slug logic (server side helper, pure).
 *
 * ONE canonical slug rule for every taxonomy route, so links built
 * in the browser, bot/SEO pages and sitemaps all agree:
 *
 *   creator / tag (subject) / language / publisher / uploader /
 *   collection (archive-collection) / year
 *   + item kinds: item / book / watch / audio / image / software
 *
 * web-app/js/services/slug.js is the client-side mirror of this
 * file (no build step, so the logic is duplicated) — the two MUST
 * stay in sync; tests/slug-test.mjs asserts behavioural parity
 * over a shared corpus. This module imports nothing and touches
 * no Worker API, so node tests exercise it directly. Files in
 * functions/ starting with "_" are helpers, not routes.
 *
 * Wiring (coordinator): import { taxonomySlug } from './_slug.js';
 *
 * ── Rules ────────────────────────────────────────────────────────
 * Generic slug (creator/tag/language/publisher/year, and any
 * unknown kind): NFKD-normalise, strip diacritic marks, expand the
 * Latin letters NFKD cannot decompose (ß→ss, æ→ae, œ→oe, ø→o,
 * đ/ð→d, ł→l, þ→th), lowercase, '&' → 'and', apostrophes removed
 * (O'Brien → obrien, don't → dont), every other run of
 * non-[a-z0-9] becomes one hyphen, hyphens trimmed at both ends.
 *
 * Creator only: a 'Last, First' catalogue form is reordered to
 * first-last ('Trismosin, Salomone' → 'salomone-trismosin'), so it
 * collides (intentionally) with the natural-order spelling.
 * Guards: no reorder when the value contains '&' / ' and '
 * (multi-author or corporate), when the part after the comma
 * starts with a digit (dates only, 'Smith, 1900-1980'), or when
 * the part before the comma is longer than 4 words (likely an
 * institution, not a surname). Extra comma parts stay in order
 * ('King, Martin Luther, Jr.' → 'martin-luther-jr-king').
 *
 * Collection / uploader: these are exact archive.org identifiers,
 * not phrases — slugifying them would break lookup. An id-like
 * value is therefore kept canonical byte-for-byte (collection ids
 * are case-sensitive: 'ElectricSheep' stays; only uploader emails
 * lowercase: 'Foo@Bar.COM' → 'foo@bar.com'). A non-id-like value (spaces, punctuation) falls
 * back to the generic slug. Canonical ≠ clean: isCleanSlug()
 * returns false for underscores/'@', by design.
 *
 * Item kinds (item/book/watch/audio/image/software): the archive
 * identifier IS the canonical slug and is returned byte-for-byte
 * (case and underscores preserved — changing either can break
 * lookup). Only a non-id-like value gets the generic slug, and
 * that form is display-only, never a lookup key. See
 * itemSlugAlias() for the safe underscore→hyphen alias.
 *
 * Year / language: mostly unchanged, just lowercased by the
 * generic rule ('1915' → '1915', '[1915]' → '1915',
 * '1900–1950' → '1900-1950', 'ENG' → 'eng', 'pt-BR' → 'pt-br').
 *
 * Non-Latin scripts: transliteration is impossible without a
 * dictionary, and a hash fallback ('item-<hash>') could never be
 * resolved back to a search value. So when a value has letters or
 * digits but NO [a-z0-9] survives slugifying, it gets a
 * native-script hyphen slug: lowercase the value, remove
 * apostrophes, replace every run of characters that are not a
 * Unicode letter/number/mark (\p{L}\p{N}\p{M} — marks MUST
 * survive, they are Bengali vowel signs) with one hyphen, trim
 * hyphens — then percent-encode the whole thing
 * (encodeURIComponent). E.g. 'রবীন্দ্রনাথ ঠাকুর' →
 * encodeURIComponent('রবীন্দ্রনাথ-ঠাকুর'); Arabic names hyphenate
 * the same way. decodeURIComponent(slug) is that native hyphen
 * form (the original spaces/punctuation are NOT recoverable —
 * resolve by token search, like any hyphen slug). Callers must
 * insert this slug into a URL AS-IS (sitemap <loc> included);
 * running encodeURIComponent on it again double-encodes (%25…).
 * Plain ASCII slugs are unaffected either way, but treat every
 * returned slug as a ready URL path segment. isCleanSlug()
 * counts the native hyphen slug — percent-encoded as returned,
 * or decoded — as clean / sitemap-eligible; the old
 * percent-encoded-with-%20-spaces form is NOT clean.
 * Mixed values keep only their Latin part ('রবীন্দ্রনাথ Tagore' →
 * 'tagore') — lossy, collisions possible, resolvable by token
 * search. A value with no letters/digits at all ('!!!', emoji)
 * slugs to '' — callers must treat '' as "no page", never link it.
 */

/** Taxonomy kinds taxonomySlug() understands (aliases normalised). */
export const TAXONOMY_KINDS = Object.freeze([
  'creator', 'tag', 'language', 'publisher', 'uploader',
  'collection', 'year'
]);

/** Item kinds whose canonical slug is the archive identifier. */
export const ITEM_KINDS = Object.freeze([
  'item', 'book', 'watch', 'audio', 'image', 'software'
]);

const KIND_ALIASES = {
  author: 'creator', authors: 'creator', creators: 'creator',
  subject: 'tag', subjects: 'tag', tags: 'tag', topic: 'tag',
  topics: 'tag',
  languages: 'language', publishers: 'publisher',
  uploaders: 'uploader',
  'archive-collection': 'collection', collections: 'collection',
  years: 'year',
  items: 'item', books: 'book', ebook: 'book', ebooks: 'book',
  text: 'book', texts: 'book',
  film: 'watch', films: 'watch', movie: 'watch', movies: 'watch',
  video: 'watch', videos: 'watch',
  audiobook: 'audio', audiobooks: 'audio',
  images: 'image'
};

/** Normalise a kind name; '' when unknown/absent. */
function normalizeKind(kind) {
  const k = String(kind || '').trim().toLowerCase();
  if (TAXONOMY_KINDS.includes(k) || ITEM_KINDS.includes(k)) return k;
  return KIND_ALIASES[k] || '';
}

/* Latin letters with no NFKD decomposition to ASCII. */
const SPECIAL_LETTERS = {
  'ß': 'ss', 'æ': 'ae', 'œ': 'oe', 'ø': 'o', 'đ': 'd', 'ð': 'd',
  'ł': 'l', 'þ': 'th', 'ŋ': 'n', 'ħ': 'h', 'ŧ': 't'
};

/* Apostrophe-like characters: removed, joining the word. */
const APOSTROPHES = /['\u2018\u2019\u02BC\u02BB\u0060\u00B4\u2032]/g;

/*
 * Combining diacritic ranges (Latin/Greek/Cyrillic accents) only.
 * Stripping ALL \p{M} would destroy Indic scripts, whose vowel
 * signs are marks (রবীন্দ্রনাথ must survive tokenising intact).
 */
const DIACRITICS = /[\u0300-\u036F\u1AB0-\u1AFF\u1DC0-\u1DFF\u20D0-\u20FF\uFE20-\uFE2F]/g;

/** The generic slug rule described in the header. '' if nothing survives. */
function slugifyText(value) {
  let s = String(value).replace(APOSTROPHES, '');
  s = s.normalize('NFKD').replace(DIACRITICS, '');
  s = s.replace(/[ßæœøđðłþŋħŧ]/gi,
    (ch) => SPECIAL_LETTERS[ch.toLowerCase()] || ch);
  s = s.toLowerCase().replace(/&/g, ' and ');
  return s.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/**
 * Non-Latin fallback: native-script hyphen slug, percent-encoded
 * ready to insert into a URL as-is (see header). Lowercase,
 * apostrophes removed, every run of non-\p{L}\p{N}\p{M} becomes
 * one hyphen (marks survive: Bengali vowel signs), hyphens
 * trimmed. '' when the value has no letter/digit.
 */
function fallbackSlug(value) {
  const v = String(value).toLowerCase().replace(APOSTROPHES, '');
  if (!/[\p{L}\p{N}]/u.test(v)) return '';
  const native = v.replace(/[^\p{L}\p{N}\p{M}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  if (!native) return '';
  try { return encodeURIComponent(native); } catch { return ''; }
}

/** archive.org identifier shape (collection ids, item ids). */
function isArchiveId(value) {
  return /^[A-Za-z0-9](?:[A-Za-z0-9._-]*[A-Za-z0-9])?$/.test(value);
}

/** Uploader identity shape: an email address or a username id. */
function isUploaderId(value) {
  return /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(value) ||
    /^[A-Za-z0-9][A-Za-z0-9._+-]*$/.test(value);
}

/** Creator 'Last, First' → 'First Last', with the header's guards. */
function reorderCreator(value) {
  if (/&/.test(value) || /\band\b/i.test(value)) return value;
  const i = value.indexOf(',');
  if (i < 0) return value;
  const last = value.slice(0, i).trim();
  const rest = value.slice(i + 1).trim();
  if (!last || !rest || /^\d/.test(rest)) return value;
  if (last.split(/\s+/).length > 4) return value;
  return `${rest} ${last}`;
}

/**
 * Canonical slug for a taxonomy (or item) value.
 *
 * taxonomySlug('creator', 'Trismosin, Salomone') → 'salomone-trismosin'
 * taxonomySlug('tag', 'Science & Nature')        → 'science-and-nature'
 * taxonomySlug('collection', 'feature_films')    → 'feature_films'
 * taxonomySlug('book', 'Foo_Bar-1')              → 'Foo_Bar-1' (canonical id)
 * taxonomySlug('creator', 'রবীন্দ্রনাথ ঠাকুর')
 *   → encodeURIComponent('রবীন্দ্রনাথ-ঠাকুর') (native-script slug)
 *
 * null/undefined/blank → ''. Unknown kind → generic slug rule.
 * Insert the result into a URL as-is (see the non-Latin note).
 */
export function taxonomySlug(kind, value) {
  if (value === null || value === undefined) return '';
  const raw = String(value).trim().replace(/\s+/g, ' ');
  if (!raw) return '';
  const k = normalizeKind(kind);
  if (ITEM_KINDS.includes(k)) {
    return isArchiveId(raw) ? raw : (slugifyText(raw) || fallbackSlug(raw));
  }
  if (k === 'collection' && isArchiveId(raw)) return raw; // case-sensitive id
  if (k === 'uploader' && isUploaderId(raw)) return raw.includes('@') ? raw.toLowerCase() : raw;
  if (k === 'language') {
    const names = { ben:'bengali', bn:'bengali', hin:'hindi', hi:'hindi',
      eng:'english', en:'english', urd:'urdu', ur:'urdu', ara:'arabic',
      ar:'arabic', spa:'spanish', es:'spanish', fra:'french', fre:'french',
      fr:'french', deu:'german', ger:'german', de:'german', por:'portuguese',
      pt:'portuguese', rus:'russian', ru:'russian', tam:'tamil', ta:'tamil',
      tel:'telugu', te:'telugu', mar:'marathi', mr:'marathi', guj:'gujarati',
      gu:'gujarati', pan:'punjabi', pa:'punjabi', kan:'kannada', kn:'kannada',
      mal:'malayalam', ml:'malayalam', ori:'odia', ory:'odia', or:'odia',
      asm:'assamese', as:'assamese', san:'sanskrit', sa:'sanskrit',
      fas:'persian', per:'persian', fa:'persian', tur:'turkish', tr:'turkish',
      ind:'indonesian', id:'indonesian', ita:'italian', it:'italian',
      jpn:'japanese', ja:'japanese', kor:'korean', ko:'korean',
      zho:'chinese', chi:'chinese', zh:'chinese' };
    const named = names[raw.toLowerCase()];
    if (named) return named;
  }
  const prepared = k === 'creator' ? reorderCreator(raw) : raw;
  return slugifyText(prepared) || fallbackSlug(prepared);
}

/**
 * True for a clean hyphen slug: plain lowercase ASCII
 * ('salomone-trismosin', '1915') OR a native-script hyphen slug
 * (see header) in either form callers actually hold — the
 * percent-encoded segment taxonomySlug() returns
 * (encodeURIComponent('রবীন্দ্রনাথ-ঠাকুর'), sitemap-eligible
 * as-is) or its decoded native form ('রবীন্দ্রনাথ-ঠাকুর', as
 * routers hand back an incoming segment). The percent-encoded
 * form must be exactly encodeURIComponent(decoded): the old
 * %20-spaces fallback, double-encoding and encoded ASCII
 * ('%68ello') are NOT clean. False also for '', uppercase,
 * underscores, spaces, '@' and non-strings. Canonical
 * collection/uploader/item ids are often NOT clean — clean is a
 * URL-shape check, not a validity check.
 */
export function isCleanSlug(slug) {
  if (typeof slug !== 'string' || !slug) return false;
  if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return true;
  let decoded = slug;
  if (slug.includes('%')) {
    try {
      decoded = decodeURIComponent(slug);
      if (encodeURIComponent(decoded) !== slug) return false;
    } catch { return false; }
  }
  return decoded === decoded.toLowerCase() &&
    /[\p{L}\p{N}]/u.test(decoded) &&
    /^[\p{L}\p{N}\p{M}]+(?:-[\p{L}\p{N}\p{M}]+)*$/u.test(decoded);
}

const SMALL_WORDS = new Set([
  'a', 'an', 'and', 'as', 'at', 'by', 'for', 'in', 'of', 'on',
  'or', 'the', 'to', 'vs'
]);

function titleWord(word, isFirst) {
  if (!word) return word;
  const lower = word.toLowerCase();
  if (!isFirst && SMALL_WORDS.has(lower)) return lower;
  if (/^mc[a-z]/.test(lower)) {
    return 'Mc' + lower.charAt(2).toUpperCase() + lower.slice(3);
  }
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/**
 * Display form of a slug: 'salomone-trismosin' → 'Salomone
 * Trismosin', 'fish-and-chips' → 'Fish and Chips',
 * 'feature_films' → 'Feature Films', native-script slug → the
 * decoded native words ('রবীন্দ্রনাথ-ঠাকুর' → 'রবীন্দ্রনাথ ঠাকুর'). Optional kind refines two cases:
 * humanizeSlug('eng', 'language') → 'ENG'; a year slug is returned
 * unchanged ('1900-1950'). An uploader email is returned as-is.
 * Lossy by nature: acronyms ('usa' → 'Usa'), apostrophes and
 * diacritics cannot be recovered from a slug — prefer the real
 * catalogue value for headings when it is available.
 */
export function humanizeSlug(slug, kind) {
  if (slug === null || slug === undefined) return '';
  let s = String(slug).trim();
  if (!s) return '';
  if (/%[0-9A-Fa-f]{2}/.test(s)) {
    try { s = decodeURIComponent(s).trim(); } catch { /* keep raw */ }
  }
  const k = normalizeKind(kind);
  if (k === 'year') return s;
  if (k === 'language' && /^[a-z]{2,3}$/.test(s)) return s.toUpperCase();
  if (s.includes('@')) return s;
  return s.split(/[-_\s]+/).filter(Boolean)
    .map((w, i) => titleWord(w, i === 0)).join(' ');
}

/**
 * Search/matching tokens, lowercased, de-duplicated, order kept.
 * slugTokens('salomone-trismosin') → ['salomone', 'trismosin'].
 * Pass the kind when the input is a raw catalogue value so the
 * same normalisation as taxonomySlug applies first:
 * slugTokens('Trismosin, Salomone', 'creator') →
 * ['salomone', 'trismosin']; slugTokens('feature_films',
 * 'collection') → ['feature', 'films']. Native-script slugs
 * decode back to their original-script tokens.
 */
export function slugTokens(input, kind) {
  if (input === null || input === undefined) return [];
  let s = String(input).trim();
  if (!s) return [];
  if (normalizeKind(kind)) s = taxonomySlug(kind, s);
  if (/%[0-9A-Fa-f]{2}/.test(s)) {
    try { s = decodeURIComponent(s); } catch { /* keep raw */ }
  }
  s = s.replace(APOSTROPHES, '')
    .normalize('NFKD').replace(DIACRITICS, '')
    .replace(/[ßæœøđðłþŋħŧ]/gi,
      (ch) => SPECIAL_LETTERS[ch.toLowerCase()] || ch)
    .toLowerCase().replace(/&/g, ' and ');
  const seen = new Set();
  const tokens = [];
  for (const token of s.split(/[^\p{L}\p{N}\p{M}]+/u)) {
    if (token && /[\p{L}\p{N}]/u.test(token) && !seen.has(token)) { seen.add(token); tokens.push(token); }
  }
  return tokens;
}

/**
 * Safe underscore→hyphen ALIAS for an archive item identifier:
 * itemSlugAlias('book', 'foo_bar') → 'foo-bar';
 * itemSlugAlias('foo_bar_baz') → 'foo-bar-baz' (kind optional).
 *
 * The canonical slug stays the original identifier — this alias
 * is only an extra inbound URL form. It is safe ONLY under this
 * resolution order: (1) exact identifier lookup of the incoming
 * segment first (a real hyphenated id always wins), (2) reverse
 * map hyphens→underscores and look that up, (3) on a unique hit,
 * 301-redirect to the canonical typed URL. Never store the alias
 * as an identifier and never emit it as the canonical/linked URL:
 * 'foo-bar' and 'foo_bar' can be two different archive items.
 * Case is preserved so the reverse map is exact.
 *
 * Returns null when no safe alias exists: no underscore (alias
 * would equal the canonical id), non-id characters, ambiguous
 * underscore placement ('__', '_-', '-_', '_.', '._'), a trailing
 * web extension ('.html'/'.php'/'.json'/'.xml', which legacy
 * routing strips), or a non-item kind.
 */
export function itemSlugAlias(kindOrId, maybeId) {
  let id;
  if (maybeId === undefined) {
    id = kindOrId;
  } else {
    if (!ITEM_KINDS.includes(normalizeKind(kindOrId))) return null;
    id = maybeId;
  }
  if (id === null || id === undefined) return null;
  id = String(id).trim();
  if (!id.includes('_') || !isArchiveId(id)) return null;
  if (/__|_[-.]|[-.]_/.test(id)) return null;
  if (/\.(?:html?|php|json|xml)$/i.test(id)) return null;
  return id.replace(/_/g, '-');
}
