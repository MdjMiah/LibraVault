/**
 * LibraVault — GA4 (gtag.js) lazy loader.
 *
 * Why this exists instead of an inline <script> in index.html:
 * gtag.js is ~90 KB of third-party JS. Loaded eagerly it competes
 * with first paint / LCP; loaded here it costs nothing until the
 * browser is idle or the reader first interacts, it injects no DOM
 * (zero CLS), and it is never fetched at all for bots, Lighthouse /
 * PageSpeed runs, Do-Not-Track / Global Privacy Control browsers,
 * or readers who have opted out.
 *
 * Measurement ID comes from the Firebase web config
 * (js/config/firebase.js → FIREBASE_CONFIG.measurementId) so there
 * is exactly one place to change it. No ID configured = module is
 * a no-op.
 *
 * ⚠ ONE OWNER ONLY: dataService.js also has initAnalyticsGuarded()
 * which loads firebase-analytics-compat for the same measurement
 * ID. Running both double-counts page views (and ships two
 * analytics stacks). This module guards against injecting a second
 * gtag.js if one is already on the page, but the clean setup is to
 * disable initAnalyticsGuarded in dataService and let this module
 * own GA4. See the handoff note in the release report.
 *
 * Privacy rules baked in (no caller can override them):
 *  - DNT (`navigator.doNotTrack === '1'`) or GPC
 *    (`navigator.globalPrivacyControl`) → never loads, queue dropped.
 *  - Stored opt-out (`libravault_analytics_consent_v1 = 'denied'`,
 *    via setAnalyticsConsent(false)) → never loads; opting out
 *    mid-session sets the `ga-disable-<ID>` kill switch.
 *  - Consent Mode v2: ad_storage / ad_user_data /
 *    ad_personalization are ALWAYS denied; only analytics_storage
 *    follows the reader's choice. Google Signals and ad
 *    personalisation signals are disabled in config.
 *  - No PII: page_location / page_path carry origin + pathname
 *    only (query string and hash are stripped — they can hold
 *    search terms or tokens), no user_id is ever set, and event
 *    params are scrubbed (PII-looking keys and values dropped,
 *    primitives only, length-capped).
 *
 * SPA usage (wired in js/app.js):
 *   import { initAnalytics, trackPageView, trackEvent }
 *     from './services/analytics.js?v=…';
 *   initAnalytics();                       // once, before router.start
 *   router.start((pathname) => { …; trackPageView(pathname); });
 *   trackEvent('download_click', { item_type: 'book' });
 *
 * Events fired before gtag.js arrives are queued (cap 50) and
 * flushed in order once it loads. If it never loads (opt-out, bot,
 * ad-blocker, offline) the queue is simply discarded — analytics
 * must never break or block the page.
 */
import { FIREBASE_CONFIG } from '../config/firebase.js?v=20261224a';

const CONSENT_KEY = 'libravault_analytics_consent_v1';
const QUEUE_CAP = 50;
const PAGE_VIEW_DEBOUNCE_MS = 250;

/* Crawlers, auditors and headless browsers: no gtag fetch, no hits.
   Includes Lighthouse / PageSpeed so lab audits never pay for (or
   get polluted by) analytics. Real-browser UAs don't match these. */
const BOT_UA = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|pingdom|phantom|prerender|facebookexternalhit|whatsapp|telegram|discord|slackbot|bingpreview|yandex|baidu|duckduck|applebot|semrush|ahrefs|mj12|dotbot|petalbot|bytespider|gptbot|claudebot|ccbot/i;

/* Event-param keys that must never leave the device. Substring
   match on the lower-cased key, so `user_email`, `contactPhone`
   (→ contactphone) etc. are all caught. Search terms are included:
   what someone searches a library for is theirs. */
const PII_KEY = /e-?mail|phone|mobile|password|passwd|token|secret|auth|address|user_?id|uid|full_?name|first_?name|last_?name|display_?name|query|search|keyword|otp|pin|card|upi|account|(^|_)(q|name)(_|$)/;
/* Exact keys that look PII-adjacent but carry no personal data:
   a search's LENGTH (never its text) and a subscription plan's
   display name. Checked before PII_KEY. */
const SAFE_KEYS = new Set(['query_length', 'search_length', 'plan_name']);
const EMAIL_VALUE = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const LONG_DIGITS = /\d[\d\s-]{8,}\d/; // phone / card / account-like

let state = 'idle'; // idle|scheduled|loading|ready|disabled|failed|off
let disabledReason = '';
let measurementId = '';
let queue = []; // [{kind:'page_view'|'event', name?, path?, params?}]
let pendingPageView = null; // coalesced until debounce fires
let pageViewTimer = 0;
let lastPageView = { path: '', at: 0 };
let triggersArmed = false;
let idleArmed = false;
let idleTimeoutMs = 3500;

const hasWindow = () => typeof window !== 'undefined' && typeof document !== 'undefined';

function storedConsent() {
  try { return localStorage.getItem(CONSENT_KEY); } catch { return null; }
}

/** Hard opt-outs that no in-page choice can override. */
function hardOptOut() {
  const nav = navigator;
  const dnt = nav.doNotTrack ?? window.doNotTrack ?? nav.msDoNotTrack;
  if (dnt === '1' || dnt === 'yes' || dnt === true) return 'do-not-track';
  if (nav.globalPrivacyControl === true) return 'global-privacy-control';
  return '';
}

function isBot() {
  if (navigator.webdriver) return true;
  if (document.prerendering) return true;
  return BOT_UA.test(navigator.userAgent || '');
}

/** Strip query + hash; keep a clean same-origin pathname. */
function cleanPath(path) {
  let p = String(path || '/');
  try {
    // Accept full URLs and bare paths alike; always reduce to pathname.
    p = new URL(p, window.location.origin).pathname;
  } catch {
    p = p.split(/[?#]/)[0] || '/';
  }
  if (!p.startsWith('/')) p = `/${p}`;
  // Never send an email-bearing path (e.g. /uploader/<email>) to GA:
  // redact any segment containing '@' (raw or %40-encoded).
  p = p.split('/').map((seg) => (/@|%40/i.test(seg) ? '[email]' : seg)).join('/');
  return p.slice(0, 300);
}

function cleanTitle(path = '') {
  // Search/download titles embed the query/filename — never send those.
  if (/^\/(search|download)(\/|$)/.test(path || window.location.pathname)) return 'LibraVault';
  const title = String(document.title || '').trim().slice(0, 150);
  return EMAIL_VALUE.test(title) ? 'LibraVault' : title;
}

/** Primitives only, PII keys/values dropped, everything capped. */
function scrubParams(params) {
  const out = {};
  if (!params || typeof params !== 'object') return out;
  let kept = 0;
  for (const [rawKey, value] of Object.entries(params)) {
    if (kept >= 20) break;
    const key = String(rawKey).toLowerCase().replace(/[^a-z0-9_]/g, '_').slice(0, 40);
    if (!key || (!SAFE_KEYS.has(key) && PII_KEY.test(key))) continue;
    if (typeof value === 'number' && Number.isFinite(value)) {
      out[key] = value; kept += 1;
    } else if (typeof value === 'boolean') {
      out[key] = value; kept += 1;
    } else if (typeof value === 'string') {
      const v = value.trim().slice(0, 100);
      if (!v || EMAIL_VALUE.test(v) || LONG_DIGITS.test(v)) continue;
      out[key] = v; kept += 1;
    }
    // objects / arrays / functions / null: dropped, never stringified
  }
  return out;
}

function gtag(...args) {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(args);
}

/** True if some other code (e.g. Firebase Analytics) already put
    gtag.js / a config for this ID on the page — adopt, don't duplicate. */
function existingGtag() {
  const script = document.querySelector(
    'script[src*="googletagmanager.com/gtag/js"]'
  );
  const configured = (window.dataLayer || []).some(
    (entry) => entry && entry[0] === 'config' && entry[1] === measurementId
  );
  return { script: Boolean(script), configured };
}

function flushQueue() {
  const items = queue;
  queue = [];
  for (const item of items) dispatch(item);
}

function dispatch(item) {
  if (item.kind === 'page_view') {
    gtag('event', 'page_view', {
      page_path: item.path,
      page_location: `${window.location.origin}${item.path}`,
      // Read the title at send time when this is still the current
      // route: item pages set their real title after the route
      // handler resolves, well after onRouteChange fired.
      page_title: item.path === cleanPath(window.location.pathname)
        ? cleanTitle()
        : item.title,
      send_to: measurementId
    });
  } else {
    gtag('event', item.name, { ...item.params, send_to: measurementId });
  }
}

function enqueue(item) {
  if (state === 'ready') { dispatch(item); return; }
  if (state === 'disabled' || state === 'failed' || state === 'off') return;
  if (queue.length >= QUEUE_CAP) queue.shift(); // oldest first out
  queue.push(item);
}

function loadGtag() {
  if (state !== 'scheduled' && state !== 'idle') return;
  state = 'loading';
  disarmTriggers();

  const existing = existingGtag();
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtagShim() { window.dataLayer.push(arguments); };
  }
  if (!existing.configured) {
    // Consent defaults must be pushed before config. Ads: always off.
    // (Skipped when adopting a foreign config: a late 'default'
    // after their config is ignored by gtag and only adds noise.)
    gtag('consent', 'default', {
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      analytics_storage: 'granted',
      wait_for_update: 500
    });
    gtag('js', new Date());
  }

  const onReady = () => {
    if (state !== 'loading') return;
    state = 'ready';
    flushQueue();
  };

  if (existing.configured) {
    // Another loader already configured this ID (its config may
    // have sent the initial page_view). Don't re-config — that is
    // exactly how double page_views happen. Just start sending our
    // queued SPA events through the shared dataLayer. Their config
    // already sent the initial page_view, so drop our first queued
    // one instead of counting the landing page twice.
    const firstPv = queue.findIndex((i) => i.kind === 'page_view');
    if (firstPv >= 0) queue.splice(firstPv, 1);
    onReady();
    return;
  }

  gtag('config', measurementId, {
    send_page_view: false, // SPA: trackPageView() owns page views
    anonymize_ip: true,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_flags: 'SameSite=Lax;Secure'
  });

  if (existing.script) { onReady(); return; } // script in flight elsewhere

  const script = document.createElement('script');
  script.async = true;
  script.fetchPriority = 'low'; // never compete with content
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  script.onload = onReady;
  script.onerror = () => {
    // Ad-blocker / offline / CSP: give up quietly, drop the queue,
    // no retry loop. The page must never notice.
    if (state === 'loading') state = 'failed';
    queue = [];
  };
  document.head.appendChild(script);
}

function armTriggers() {
  if (triggersArmed) return;
  triggersArmed = true;
  const opts = { once: true, passive: true };
  window.addEventListener('pointerdown', loadGtag, opts);
  window.addEventListener('touchstart', loadGtag, opts);
  window.addEventListener('keydown', loadGtag, { once: true });
  // NOTE: no scroll trigger — the router's programmatic scrollTo()
  // fires scroll events, which would load gtag on first paint.

  // Idle path: only after window load (post-LCP in practice), and
  // never on Data Saver — those readers get interaction-only loading.
  const saveData = navigator.connection?.saveData === true;
  if (saveData || idleArmed) return;
  idleArmed = true;
  const armIdle = () => {
    if (state !== 'scheduled') return;
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(loadGtag, { timeout: idleTimeoutMs });
    } else {
      setTimeout(loadGtag, Math.min(idleTimeoutMs, 3000));
    }
  };
  if (document.readyState === 'complete') armIdle();
  else window.addEventListener('load', armIdle, { once: true });

  // A queued page_view from a reader who leaves before idle is
  // lost by design (fetching gtag during unload would hurt the
  // next navigation); once ready, GA4 uses sendBeacon itself.
}

function disarmTriggers() {
  if (!triggersArmed) return;
  triggersArmed = false;
  window.removeEventListener('pointerdown', loadGtag);
  window.removeEventListener('touchstart', loadGtag);
  window.removeEventListener('keydown', loadGtag);
}

function disable(reason) {
  state = 'disabled';
  disabledReason = reason;
  queue = [];
  pendingPageView = null;
  if (pageViewTimer) { clearTimeout(pageViewTimer); pageViewTimer = 0; }
  if (hasWindow()) disarmTriggers();
}

/**
 * Arm the lazy loader. Idempotent; safe to call before the router
 * starts. Options: { measurementId } overrides the Firebase config
 * (tests / a future dedicated GA property); { idleTimeout } caps
 * how long after window load the idle arm may wait (default 3500).
 */
export function initAnalytics(options = {}) {
  if (!hasWindow()) { state = 'off'; return getAnalyticsState(); }
  if (state === 'scheduled' || state === 'loading' || state === 'ready') {
    return getAnalyticsState();
  }
  if (Number.isFinite(options.idleTimeout)) {
    idleTimeoutMs = Math.max(1000, Math.min(10000, options.idleTimeout));
  }
  measurementId = String(
    options.measurementId || FIREBASE_CONFIG.measurementId || ''
  ).trim();
  if (!/^G-[A-Z0-9]+$/i.test(measurementId)) {
    state = 'off';
    disabledReason = 'no-measurement-id';
    return getAnalyticsState();
  }
  const optOut = hardOptOut();
  if (optOut) { disable(optOut); return getAnalyticsState(); }
  if (storedConsent() === 'denied') { disable('consent-denied'); return getAnalyticsState(); }
  if (isBot()) { disable('bot'); return getAnalyticsState(); }

  disabledReason = '';
  state = 'scheduled';
  armTriggers();
  return getAnalyticsState();
}

/**
 * SPA page view. Call on every route change (including the first).
 * Rapid successive navigations coalesce to the final route, and a
 * repeat of the same path inside 1s (double router callback) is
 * de-duplicated; a genuine later revisit still counts.
 */
export function trackPageView(path, options = {}) {
  if (!hasWindow() || state === 'off' || state === 'disabled' || state === 'failed') return;
  if (state === 'idle') initAnalytics();
  if (state === 'off' || state === 'disabled') return;

  const clean = cleanPath(path ?? window.location.pathname);
  const now = Date.now();
  if (clean === lastPageView.path && now - lastPageView.at < 1000) return;
  lastPageView = { path: clean, at: now };

  // Immediate mode (app.js replaying routes queued before this
  // module arrived): enqueue as-is instead of coalescing, so the
  // landing page view is never swallowed by a later navigation.
  if (options.immediate) {
    enqueue({ kind: 'page_view', path: clean, title: cleanTitle() });
    return;
  }
  pendingPageView = { kind: 'page_view', path: clean, title: cleanTitle() };
  if (pageViewTimer) clearTimeout(pageViewTimer);
  pageViewTimer = setTimeout(() => {
    pageViewTimer = 0;
    if (pendingPageView) { enqueue(pendingPageView); pendingPageView = null; }
  }, PAGE_VIEW_DEBOUNCE_MS);
}

/**
 * Custom event, queued until gtag.js loads. Name: snake_case,
 * ≤40 chars (GA4 rules). Params are scrubbed — see header.
 */
export function trackEvent(name, params) {
  if (!hasWindow() || state === 'off' || state === 'disabled' || state === 'failed') return;
  const eventName = String(name || '').trim().toLowerCase();
  if (!/^[a-z][a-z0-9_]{0,39}$/.test(eventName)) return;
  if (state === 'idle') initAnalytics();
  if (state === 'off' || state === 'disabled') return;
  enqueue({ kind: 'event', name: eventName, params: scrubParams(params) });
}

/** Alias matching the gtag-style call name. */
export { trackEvent as event };

/**
 * Record the reader's analytics choice (consent banner / settings
 * toggle). Denying stops everything immediately, including a
 * gtag.js that already loaded; granting after a denial re-arms
 * the lazy loader. DNT/GPC still win over a grant.
 */
export function setAnalyticsConsent(granted) {
  if (!hasWindow()) return getAnalyticsState();
  try {
    localStorage.setItem(CONSENT_KEY, granted ? 'granted' : 'denied');
  } catch { /* private mode: choice applies to this session only */ }

  if (!measurementId) {
    measurementId = String(FIREBASE_CONFIG.measurementId || '').trim();
  }
  if (!granted) {
    if (measurementId) window[`ga-disable-${measurementId}`] = true;
    if (state === 'ready') {
      gtag('consent', 'update', { analytics_storage: 'denied' });
    }
    disable('consent-denied');
    return getAnalyticsState();
  }
  if (measurementId) delete window[`ga-disable-${measurementId}`];
  if (state === 'ready') {
    gtag('consent', 'update', { analytics_storage: 'granted' });
    return getAnalyticsState();
  }
  state = 'idle'; // allow initAnalytics to re-check DNT/GPC/bot
  return initAnalytics({ measurementId });
}

/** Snapshot for diagnostics / admin display. Never throws. */
export function getAnalyticsState() {
  return {
    state,
    reason: disabledReason,
    measurementId: measurementId || FIREBASE_CONFIG.measurementId || '',
    queued: queue.length + (pendingPageView ? 1 : 0),
    consent: hasWindow() ? storedConsent() : null
  };
}

/* Interop surface: sibling modules (authPages, proPage, i18n) call
   globalThis.LibraVaultAnalytics?.trackEvent before/without
   importing this file, and some dynamic-import it expecting a
   default export. Exposing the API object costs nothing and does
   NOT arm the loader — gtag.js still waits for initAnalytics()
   plus idle/interaction. */
const analyticsApi = {
  initAnalytics, trackPageView, trackEvent, event: trackEvent,
  setAnalyticsConsent, getAnalyticsState
};
export default analyticsApi;
if (hasWindow() && !window.LibraVaultAnalytics) {
  window.LibraVaultAnalytics = analyticsApi;
}
