/**
 * Adult-content detection + mode resolution (pure helpers, no settings
 * import — callers pass the settings object they already read through
 * dataService.getSettings(), so this module stays safe to import from
 * anywhere, including the dependency-free libraryStore).
 *
 * Settings shape (Firestore settings/site, edited from the admin
 * Developer tab):
 *   adultMode: 'hide' | 'warning' | 'show'   (default 'warning')
 * Meaning in Full Mode:
 *   'hide'    adult-tagged items are excluded from search/browse and
 *             blocked on direct item routes (the old adultFilter ON).
 *   'warning' adult items appear in grids with a blurred cover + 18+
 *             badge; opening one shows an 18+ warning gate first.
 *             One confirmation per browser session (sessionStorage).
 *   'show'    no gate and no blur; the 18+ badge still shows on cards.
 * Safe Mode ALWAYS behaves as 'hide', whatever adultMode says.
 * The sitemap never lists adult items in any mode (server-side clause
 * in functions/_sitemapConfig.js — unchanged by this module).
 */

/**
 * Adult-content terms. Single alphanumeric tokens only (hard-coded,
 * never user input), so they are safe to embed in a Solr clause
 * without escaping. Deliberately NOT included: ambiguous words like
 * "sex" (sex education / biology). "nude" in art-history contexts is
 * kept because subject/title tagging of it is overwhelmingly adult
 * uploads on archive.org.
 */
export const ADULT_TERMS = [
  'porn', 'pornography', 'pornographic', 'erotica', 'erotic',
  'hentai', 'xxx', 'nudity', 'nude', 'adult', 'explicit',
  'fetish', 'bdsm', 'playboy', 'penthouse'
];

/* Word-boundary match: "adult" flags, "adultery"/"Scunthorpe"-style
   substrings do not. Case-insensitive. */
const ADULT_RE = new RegExp(`\\b(${ADULT_TERMS.join('|')})\\b`, 'i');

export const ADULT_MODES = ['hide', 'warning', 'show'];

/** Only the three known modes survive; anything else is the default. */
export function normalizeAdultMode(value) {
  return ADULT_MODES.includes(value) ? value : 'warning';
}

/**
 * Effective adult mode for a settings object. Safe Mode is a floor:
 * it always hides adult content, even if adultMode is 'show'.
 */
export function resolveAdultMode(settings) {
  if (settings?.safeMode === true) return 'hide';
  return normalizeAdultMode(settings?.adultMode);
}

/**
 * True when an item looks adult-tagged. Checks title, subjects and
 * description (search docs carry `subjects`/`description`, raw
 * metadata carries `subject`; a stored compact item may carry only
 * the precomputed `adult` flag). Client-side equivalent of the Solr
 * subject/title exclusion clause, extended to description so the
 * gate also catches items only tagged there.
 */
export function isAdultMetadata(meta) {
  if (!meta || typeof meta !== 'object') return false;
  if (meta.adult === true) return true;
  const haystack = [
    meta.title || '',
    ...(Array.isArray(meta.subjects) ? meta.subjects : []),
    ...(Array.isArray(meta.subject) ? meta.subject : [meta.subject || '']),
    typeof meta.description === 'string' ? meta.description : ''
  ].join(' ');
  return ADULT_RE.test(haystack);
}

/**
 * How a card should present this item under the current settings:
 *   { adult, mode, hidden, blur, badge }
 * hidden — do not render the card at all (hide mode / Safe Mode).
 * blur   — blur the cover (warning mode).
 * badge  — show the 18+ badge (warning and show modes).
 */
export function adultCardState(item, settings) {
  const mode = resolveAdultMode(settings);
  const adult = isAdultMetadata(item);
  return {
    adult,
    mode,
    hidden: adult && mode === 'hide',
    blur: adult && mode === 'warning',
    badge: adult && mode !== 'hide'
  };
}

/* ------------------------------------------------------------------ */
/* Session confirmation: confirm once, browse adult items freely for  */
/* the rest of the browser session; a new session asks again.         */
/* ------------------------------------------------------------------ */

export const ADULT_CONFIRM_KEY = 'lv_adult_confirmed_v1';

export function hasAdultConfirmation() {
  try {
    return sessionStorage.getItem(ADULT_CONFIRM_KEY) === '1';
  } catch {
    return false;
  }
}

export function confirmAdultSession() {
  try {
    sessionStorage.setItem(ADULT_CONFIRM_KEY, '1');
  } catch {
    /* storage unavailable: the gate will simply ask again next time */
  }
}
