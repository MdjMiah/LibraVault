/**
 * LibraVault — Safe Mode switch (SINGLE PLACE, server side).
 *
 * Mirror of web-app/js/config/siteMode.js for the Cloudflare Pages
 * Functions (the /dl/ download proxy and /sitemap-items.xml), which
 * cannot read the browser's localStorage settings.
 *
 * ════════════════════════════════════════════════════════════════════
 *  TO TURN SAFE MODE ON FOR EVERY VISITOR (e.g. AdSense review):
 *    1. Set SAFE_MODE_SERVER_DEFAULT below to `true`.
 *    2. Set SAFE_MODE_DEFAULT in web-app/js/config/siteMode.js to
 *       `true` as well (client-side catalogue / page guards).
 *    3. Deploy (push). Until Firebase is connected, toggling Safe
 *       Mode site-wide needs this deploy — the admin Site Mode toggle
 *       alone only affects the admin's own browser.
 *  Set both back to `false` + deploy to return to Full Mode.
 *
 *  Optional deploy-free overrides (either one turning Safe Mode ON
 *  is enough; neither can turn it off while the constant is `true`,
 *  mirroring the client-side floor semantics):
 *    • Cloudflare Pages env var  SAFE_MODE=true
 *      (Pages project → Settings → Environment variables).
 *    • Firebase: if env vars FIREBASE_PROJECT_ID and
 *      FIREBASE_API_KEY are set, settings/site.safeMode is read from
 *      Firestore over REST (cached ~60s per isolate), so the admin
 *      toggle becomes global once Firebase is connected. Any error
 *      (not configured, network, missing doc) falls back to the
 *      constant above — never to an exception.
 * ════════════════════════════════════════════════════════════════════
 *
 * Files in functions/ starting with "_" are helpers, not routes.
 */

/** false = Full Mode (default) · true = Safe Mode forced site-wide. */
export const SAFE_MODE_SERVER_DEFAULT = false;

/** Solr clause restricting to CC / public-domain licensed items. */
export const SAFE_LICENSE_CLAUSE =
  '(licenseurl:(*creativecommons*) OR licenseurl:(*publicdomain*))';

/**
 * Licensed = explicit Creative Commons or public-domain license URL.
 * Same rule as isLicensedMetadata() in web-app/js/services/archiveApi.js:
 * anything missing/empty/other counts as UNLICENSED (fail closed).
 * Accepts a raw URL string, an array of URLs, or an object carrying
 * licenseurl / licenseUrl / license_url.
 */
export function isLicensedLicense(meta) {
  const raw = (typeof meta === 'string' || Array.isArray(meta))
    ? meta
    : (meta?.licenseUrl ?? meta?.licenseurl ?? meta?.license_url ?? '');
  const urls = (Array.isArray(raw) ? raw : [raw])
    .map((u) => String(u || '').toLowerCase());
  return urls.some((u) => u.includes('creativecommons') || u.includes('publicdomain'));
}

/**
 * Verify one item's license from its archive.org metadata.
 * Resolves true/false; REJECTS when metadata cannot be fetched or is
 * malformed, so callers can fail closed (block + offer retry) instead
 * of guessing. fetchImpl is injectable for node tests.
 */
export async function fetchItemLicensed(identifier, fetchImpl = fetch) {
  const res = await fetchImpl(
    `https://archive.org/metadata/${encodeURIComponent(identifier)}`,
    {
      headers: { accept: 'application/json' },
      // Edge-cache metadata for 1h: license rarely changes, and this
      // keeps /dl/ fast. (Ignored outside Cloudflare.)
      cf: { cacheTtl: 3600, cacheEverything: true }
    }
  );
  if (!res || !res.ok) {
    throw new Error(`archive.org metadata ${res ? res.status : 'no response'}`);
  }
  const json = await res.json();
  if (!json || typeof json !== 'object' || !json.metadata) {
    throw new Error('archive.org metadata: item not found');
  }
  return isLicensedLicense(json.metadata);
}

/* ── optional Firebase settings read (REST, fail to constant) ────── */

let firebaseCache = { value: null, expires: 0 };

/**
 * settings/site.safeMode from Firestore REST, or null when Firebase
 * is not configured / unreachable / the doc has no boolean safeMode.
 * Never throws.
 */
export async function fetchFirebaseSafeMode(env, fetchImpl = fetch) {
  const projectId = env?.FIREBASE_PROJECT_ID;
  const apiKey = env?.FIREBASE_API_KEY;
  if (!projectId || !apiKey) return null;
  if (firebaseCache.expires > Date.now()) return firebaseCache.value;
  // Quota/perf (2026-12-20): this read sits on the sitemap + /dl/
  // path. It previously had NO timeout (a hung Firestore held the
  // crawler request), NO edge cache, and failures were not cached
  // (every request retried a down Firestore). Mirror the other
  // settings readers: 2s abort, cf edge-cache 60s, success cached
  // 60s/isolate, failure negative-cached 15s.
  const controller = typeof AbortController !== 'undefined'
    ? new AbortController() : null;
  const timer = controller
    ? setTimeout(() => { try { controller.abort(); } catch { /* settled */ } }, 2000)
    : null;
  try {
    const url = 'https://firestore.googleapis.com/v1/projects/'
      + `${encodeURIComponent(projectId)}/databases/(default)/documents/settings/site`
      + `?key=${encodeURIComponent(apiKey)}`;
    const res = await fetchImpl(url, {
      headers: { accept: 'application/json' },
      ...(controller ? { signal: controller.signal } : {}),
      cf: { cacheTtl: 60, cacheEverything: true }
    });
    if (!res || !res.ok) {
      firebaseCache = { value: null, expires: Date.now() + 15_000 };
      return null;
    }
    const json = await res.json();
    const value = json?.fields?.safeMode?.booleanValue;
    const result = typeof value === 'boolean' ? value : null;
    firebaseCache = { value: result, expires: Date.now() + 60_000 };
    return result;
  } catch {
    firebaseCache = { value: null, expires: Date.now() + 15_000 };
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Test hook: forget the cached Firebase settings read. */
export function _resetSafeModeCache() {
  firebaseCache = { value: null, expires: 0 };
}

/**
 * Effective server Safe Mode: deployed constant OR env SAFE_MODE=true
 * OR Firestore settings/site.safeMode=true (when configured).
 * `overrides` lets tests/callers inject { env, fetchImpl, constant }.
 */
export async function isServerSafeModeOn({ env, fetchImpl = fetch, constant } = {}) {
  const base = constant !== undefined ? constant === true : SAFE_MODE_SERVER_DEFAULT === true;
  if (base) return true;
  if (String(env?.SAFE_MODE || '').toLowerCase() === 'true') return true;
  return (await fetchFirebaseSafeMode(env, fetchImpl)) === true;
}
