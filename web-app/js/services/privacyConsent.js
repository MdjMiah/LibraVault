/**
 * LibraVault — privacy / consent state (DNT, GPC, bots, opt-out).
 *
 * Audited state (2026-12-20): Google Analytics 4 IS enabled
 * (FIREBASE_CONFIG.measurementId) via js/services/analytics.js, which
 * already refuses to load for bots, Do-Not-Track / Global Privacy
 * Control browsers, and readers with a stored opt-out. There is no
 * consent banner or in-site opt-out toggle yet — this module is the
 * shared consent-state reader/writer that banner/settings UI should
 * use, so there is exactly ONE consent record on the site:
 *
 *   localStorage 'libravault_analytics_consent_v1' = 'granted'|'denied'
 *
 * (same key + plain-string format analytics.js reads/writes via
 * setAnalyticsConsent(); do not invent a second key.)
 *
 * Model in force today is OPT-OUT: analytics may run unless the
 * visitor is a bot, sends DNT/GPC, or has stored 'denied'. Note for
 * the owner: EEA/UK ePrivacy rules generally require opt-IN consent
 * before analytics cookies (_ga) are set — a banner that asks first
 * (shouldShowConsentBanner) and only then grants is the compliant
 * shape there; flipping analytics.js to default-denied is a product
 * decision outside this module. Until then, do not describe the
 * current setup as "opt-in" anywhere.
 */

export const CONSENT_KEY = 'libravault_analytics_consent_v1';

/** Bot / crawler / preview / automation user-agents (aligned with
 *  analytics.js + reviewSection.isBotUserAgent families). */
const BOT_UA = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|pingdom|phantom|prerender|facebookexternalhit|whatsapp|telegram|discord|slackbot|bingpreview|yandex|baidu|duckduck|applebot|semrush|ahrefs|mj12|dotbot|petalbot|bytespider|gptbot|claudebot|ccbot|embedly|quora link preview|pinterest|vkshare|selenium|puppeteer|playwright|python-requests|curl\/|wget\//i;

export function isBotUserAgent(ua = '') {
  return BOT_UA.test(String(ua || ''));
}

function navOf(deps = {}) {
  if (deps.navigator) return deps.navigator;
  return typeof navigator !== 'undefined' ? navigator : {};
}

function storageOf(deps = {}) {
  if (deps.storage) return deps.storage;
  try { return typeof localStorage !== 'undefined' ? localStorage : null; }
  catch { return null; }
}

/** True when the browser is a bot/automation, incl. webdriver flag. */
export function isBot(deps = {}) {
  const nav = navOf(deps);
  if (nav.webdriver === true) return true;
  return isBotUserAgent(nav.userAgent || '');
}

/** Do Not Track: standard + legacy vendor spellings, '1'/'yes' only. */
export function hasDoNotTrack(deps = {}) {
  const nav = navOf(deps);
  const win = deps.window || (typeof window !== 'undefined' ? window : {});
  const raw = nav.doNotTrack ?? win.doNotTrack ?? nav.msDoNotTrack;
  return raw === '1' || raw === 1 || String(raw).toLowerCase() === 'yes';
}

/** Global Privacy Control opt-out signal. */
export function hasGlobalPrivacyControl(deps = {}) {
  return navOf(deps).globalPrivacyControl === true;
}

/** Any browser-level opt-out signal (DNT or GPC). */
export function hasOptOutSignal(deps = {}) {
  return hasDoNotTrack(deps) || hasGlobalPrivacyControl(deps);
}

/** Stored choice: 'granted' | 'denied' | null (not chosen yet). */
export function getConsent(deps = {}) {
  const store = storageOf(deps);
  if (!store) return null;
  try {
    const raw = store.getItem(CONSENT_KEY);
    return raw === 'granted' || raw === 'denied' ? raw : null;
  } catch { return null; }
}

/**
 * Persist an explicit choice in the shared format. Prefer
 * analytics.setAnalyticsConsent() in live UI — it also flips the
 * ga-disable kill switch mid-session; this writer is for contexts
 * that must not import the analytics loader.
 */
export function setConsent(choice, deps = {}) {
  if (choice !== 'granted' && choice !== 'denied') return null;
  const store = storageOf(deps);
  if (!store) return null;
  try { store.setItem(CONSENT_KEY, choice); } catch { return null; }
  return choice;
}

/** Forget the stored choice (visitor is asked / defaults again). */
export function clearConsent(deps = {}) {
  const store = storageOf(deps);
  try { store?.removeItem(CONSENT_KEY); } catch { /* already gone */ }
}

/**
 * May analytics run for this visitor right now? Mirrors analytics.js:
 * bots, DNT/GPC and a stored 'denied' always block; a DNT/GPC signal
 * overrides even a stored 'granted'.
 */
export function analyticsAllowed(deps = {}) {
  if (isBot(deps)) return false;
  if (hasOptOutSignal(deps)) return false;
  return getConsent(deps) !== 'denied';
}

/**
 * Show a consent/notice banner only when there is a real choice to
 * record: a human visitor, no DNT/GPC signal (that already answers
 * "no"), and no stored choice yet.
 */
export function shouldShowConsentBanner(deps = {}) {
  if (isBot(deps)) return false;
  if (hasOptOutSignal(deps)) return false;
  return getConsent(deps) === null;
}
