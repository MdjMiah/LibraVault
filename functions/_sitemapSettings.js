/**
 * LibraVault — Sitemap settings override (server side, optional).
 *
 * The sitemap Functions ship with a vast built-in default config.
 * This helper lets an admin optionally narrow that default WITHOUT a
 * deploy, via a `sitemap` field on the Firestore `settings/site`
 * document — the same document / REST pattern functions/_safeMode.js
 * already uses for `settings/site.safeMode`.
 *
 * Override shape stored in Firestore (settings/site.sitemap):
 *
 *   {
 *     types: {
 *       books: { enabled: true,  partitions: 4 },
 *       audio: { enabled: false },
 *       video: { partitions: 2 }
 *     }
 *   }
 *
 * `partitions` caps how many of a type's downloads-range partitions
 * (functions/_sitemapConfig.js) are listed, highest-downloads first.
 * The legacy field name `pages` (and a bare number per type) is
 * still accepted as an alias for the same cap, so overrides saved
 * by the old admin tab keep working.
 *
 * Honest-default contract — the sitemap must NEVER break or shrink
 * because of this helper:
 *   • Firebase env vars absent (FIREBASE_PROJECT_ID /
 *     FIREBASE_API_KEY, same names as _safeMode.js) → override is
 *     null → the caller's default config is used untouched.
 *   • Doc missing, `sitemap` field missing/malformed, HTTP error,
 *     network error, timeout → null → default config.
 *   • Only types that already exist in the default config can be
 *     overridden; unknown type keys in Firestore are ignored (this
 *     helper never invents a route/query the code doesn't know).
 *   • Invalid values (non-boolean enabled, non-numeric partitions)
 *     are dropped field-by-field; the rest of the override applies.
 *   • `partitions` is floored and clamped to
 *     1..SITEMAP_MAX_PARTITIONS_PER_TYPE, except partitions <= 0,
 *     which explicitly removes the type (same as enabled: false).
 *     A cap above the type's real partition count is harmless: the
 *     merge slices the partition list, it never invents partitions.
 *   • Nothing here throws. resolveSitemapConfig() always resolves to
 *     a usable config: merged override, or a clone of the default.
 *
 * Firestore rules (firestore.rules.txt): `match /settings/{id}` is
 * `allow read: if true; allow write: if isAdmin();` with no field
 * allowlist — so the public REST read below works unauthenticated
 * (API key only), and an admin client may write the nested `sitemap`
 * map. No rules change is needed for this field.
 *
 * Caching: a successful read (including "doc exists, no sitemap
 * field") is cached ~60s per isolate and edge-cached 60s via `cf`;
 * a failed read is negative-cached ~15s so a Firebase outage adds
 * neither latency nor a fetch storm to sitemap requests, while
 * recovery is still picked up quickly. Concurrent callers in one
 * isolate share a single in-flight read. The read itself times out
 * after SITEMAP_SETTINGS_TIMEOUT_MS — a slow Firestore must never
 * hold up a crawler.
 *
 * Files in functions/ starting with "_" are helpers, not routes.
 * Wired into both sitemap Functions (index + items):
 *
 *   import { SITEMAP_TYPES } from './_sitemapConfig.js';
 *   import { resolveSitemapConfig } from './_sitemapSettings.js';
 *   const types = await resolveSitemapConfig(SITEMAP_TYPES,
 *     { env: context.env });
 */

/** How long a successful settings read is reused (per isolate). */
export const SITEMAP_SETTINGS_CACHE_TTL_MS = 60_000;
/** How long a failed settings read is remembered before retrying. */
export const SITEMAP_SETTINGS_FAILURE_TTL_MS = 15_000;
/** Hard cap on waiting for Firestore; past this, defaults win. */
export const SITEMAP_SETTINGS_TIMEOUT_MS = 2_000;
/** Sanity ceiling for a per-type `partitions` override. */
export const SITEMAP_MAX_PARTITIONS_PER_TYPE = 100;
/** @deprecated alias (partitions replaced pages). */
export const SITEMAP_MAX_PAGES_PER_TYPE = SITEMAP_MAX_PARTITIONS_PER_TYPE;

const MAX_TYPES = 32;
const TYPE_KEY_RE = /^[a-z][a-z0-9_-]{0,31}$/i;
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/* ── Firestore REST value decoding ─────────────────────────────────
 * REST returns typed wrappers, e.g.
 *   fields.sitemap.mapValue.fields.types.mapValue.fields.books
 *     .mapValue.fields.partitions.integerValue === "4"  (string!)
 * Decode generically (depth/size guarded) into plain JS values.
 */
export function decodeFirestoreValue(value, depth = 0) {
  if (!isPlainObject(value) || depth > 8) return undefined;
  if ('booleanValue' in value) return value.booleanValue === true;
  if ('integerValue' in value) {
    const n = Number(value.integerValue);
    return Number.isFinite(n) ? n : undefined;
  }
  if ('doubleValue' in value) {
    const n = Number(value.doubleValue);
    return Number.isFinite(n) ? n : undefined;
  }
  if ('stringValue' in value) return String(value.stringValue ?? '');
  if ('nullValue' in value) return null;
  if ('mapValue' in value) {
    const fields = value.mapValue?.fields;
    if (!isPlainObject(fields)) return {};
    const out = {};
    for (const [key, field] of Object.entries(fields).slice(0, 64)) {
      if (DANGEROUS_KEYS.has(key)) continue;
      const decoded = decodeFirestoreValue(field, depth + 1);
      if (decoded !== undefined) out[key] = decoded;
    }
    return out;
  }
  if ('arrayValue' in value) {
    const values = value.arrayValue?.values;
    if (!Array.isArray(values)) return [];
    return values.slice(0, 64)
      .map((v) => decodeFirestoreValue(v, depth + 1))
      .filter((v) => v !== undefined);
  }
  return undefined;
}

/* ── override sanitising ───────────────────────────────────────────
 * Accepts the documented shape, plus harmless shorthands per type
 * (false = disabled, true = enabled, a number = partitions cap;
 * legacy `pages` = partitions). Returns
 * { types: { <key>: { enabled?, partitions?, pages? } } } (pages
 * mirrors partitions for older readers) or null when nothing usable
 * remains. Never throws.
 */
function sanitizeTypeOverride(raw) {
  if (raw === false) return { enabled: false };
  if (raw === true) return { enabled: true };
  if (typeof raw === 'number') raw = { partitions: raw };
  if (!isPlainObject(raw)) return null;
  const out = {};
  if (typeof raw.enabled === 'boolean') out.enabled = raw.enabled;
  else if (raw.enabled === 'true') out.enabled = true;
  else if (raw.enabled === 'false') out.enabled = false;
  const rawCap = raw.partitions !== undefined ? raw.partitions : raw.pages;
  const cap = typeof rawCap === 'string' && rawCap.trim() !== ''
    ? Number(rawCap)
    : rawCap;
  if (typeof cap === 'number' && Number.isFinite(cap)) {
    out.partitions = cap <= 0
      ? 0
      : Math.min(SITEMAP_MAX_PARTITIONS_PER_TYPE, Math.max(1, Math.floor(cap)));
    out.pages = out.partitions;
  }
  return Object.keys(out).length ? out : null;
}

export function sanitizeSitemapOverride(raw) {
  if (!isPlainObject(raw) || !isPlainObject(raw.types)) return null;
  const types = {};
  for (const [key, value] of Object.entries(raw.types).slice(0, MAX_TYPES)) {
    if (DANGEROUS_KEYS.has(key) || !TYPE_KEY_RE.test(key)) continue;
    const clean = sanitizeTypeOverride(value);
    if (clean) types[key] = clean;
  }
  return Object.keys(types).length ? { types } : null;
}

/* ── merging an override over the default config ───────────────────
 * Supports the partition-shaped default and legacy shapes:
 *   [ { key: 'books', partitions: [...], ... }, ... ] ← SITEMAP_TYPES
 *     (functions/_sitemapConfig.js; frozen entries are cloned)
 *   { types: [ { key: 'books', partitions: [...], ... }, ... ], ... }
 *   { types: { books: { pages: 50, ... }, ... }, ...otherFields }
 * (array entries are keyed by key || type || id || name; a numeric
 * object entry like `books: 50` is read as a partitions cap). The
 * result keeps the same shape as the default that was passed in.
 *
 * Rules: disabled types (enabled:false, or partitions <= 0) are
 * REMOVED from the result; an override may also re-enable a type
 * the default had disabled; a partitions cap SLICES the type's
 * partition list (highest-downloads first) and re-derives
 * files/pages/estimatedCount from the slice — it can only narrow
 * the catalogue, never invent partitions. For a legacy entry with
 * no partitions array the cap sets `pages` as before. Every other
 * field is preserved, unknown override types are ignored, the
 * default is never mutated, and a null/invalid override returns a
 * clone of the default. Never throws.
 */
function typeEntryKey(entry) {
  if (!isPlainObject(entry)) return null;
  const key = entry.key ?? entry.type ?? entry.id ?? entry.name;
  return typeof key === 'string' && key ? key : null;
}

/** Apply one type override; returns the merged entry or null = drop. */
function mergeTypeEntry(defaultEntry, override) {
  let entry;
  if (typeof defaultEntry === 'number') entry = { pages: defaultEntry };
  else if (isPlainObject(defaultEntry)) entry = { ...defaultEntry };
  else entry = {};
  const cap = typeof override?.partitions === 'number'
    ? override.partitions
    : override?.pages;
  if (override) {
    if (typeof override.enabled === 'boolean') entry.enabled = override.enabled;
    if (typeof cap === 'number') {
      if (Array.isArray(entry.partitions)) {
        entry.partitions = cap <= 0 ? [] : entry.partitions.slice(0, cap);
        entry.files = entry.partitions.length;
        entry.pages = entry.partitions.length;
        entry.estimatedCount = entry.partitions.reduce(
          (sum, p) => sum + (Math.max(0, Number(p?.estimatedCount)) || 0), 0);
      } else {
        entry.pages = cap;
      }
    }
  }
  if (entry.enabled === false) return null;
  if (Array.isArray(entry.partitions) && entry.partitions.length === 0) return null;
  if (typeof entry.pages === 'number' && entry.pages <= 0) return null;
  return entry;
}

export function mergeSitemapConfig(defaultConfig, override) {
  const clean = sanitizeSitemapOverride(override);
  if (Array.isArray(defaultConfig)) {
    const result = [];
    for (const entry of defaultConfig) {
      const key = typeEntryKey(entry);
      const merged = mergeTypeEntry(entry, key ? clean?.types?.[key] : undefined);
      if (merged) result.push(merged);
    }
    return result;
  }
  if (!isPlainObject(defaultConfig)) return defaultConfig;
  const result = { ...defaultConfig };
  if (Array.isArray(defaultConfig.types)) {
    result.types = [];
    for (const entry of defaultConfig.types) {
      const key = typeEntryKey(entry);
      const merged = mergeTypeEntry(entry, key ? clean?.types?.[key] : undefined);
      if (merged) result.types.push(merged);
    }
  } else if (isPlainObject(defaultConfig.types)) {
    result.types = {};
    for (const [key, entry] of Object.entries(defaultConfig.types)) {
      if (DANGEROUS_KEYS.has(key)) continue;
      const merged = mergeTypeEntry(entry, clean?.types?.[key]);
      if (merged) result.types[key] = merged;
    }
  }
  // No recognisable `types` in the default → return the clone as-is;
  // the caller's own fallback handling stays in charge.
  return result;
}

/* ── reading settings/site.sitemap from Firestore REST ───────────── */

let settingsCache = { projectId: null, value: null, expires: 0 };
let inFlight = null; // { projectId, promise } — one read per isolate

/** Test hook: forget the cached settings read. */
export function _resetSitemapSettingsCache() {
  settingsCache = { projectId: null, value: null, expires: 0 };
  inFlight = null;
}

async function readSitemapOverride(projectId, apiKey, fetchImpl, timeoutMs) {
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
    if (!res || !res.ok) return { ok: false, value: null };
    const json = await res.json();
    const raw = decodeFirestoreValue(json?.fields?.sitemap);
    // A readable doc with no/invalid sitemap field is a SUCCESSFUL
    // read of "no override" — cache it for the full TTL.
    return { ok: true, value: sanitizeSitemapOverride(raw) };
  })();
  // If the timeout wins, the attempt may still reject later (abort);
  // swallow it so it can never surface as an unhandled rejection.
  attempt.catch(() => {});
  try {
    const result = await Promise.race([attempt, timeout]);
    return result && typeof result === 'object'
      ? result
      : { ok: false, value: null }; // timed out
  } catch {
    return { ok: false, value: null };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * settings/site.sitemap override from Firestore REST, sanitised to
 * { types: { <key>: { enabled?, partitions?, pages? } } }, or null
 * when Firebase
 * is not configured / unreachable / slow / the field is absent or
 * unusable. Never throws — null always means "use the default".
 */
export async function fetchSitemapSettingsOverride(env, fetchImpl = fetch, options = {}) {
  try {
    const projectId = env?.FIREBASE_PROJECT_ID;
    const apiKey = env?.FIREBASE_API_KEY;
    if (!projectId || !apiKey) return null;
    const now = Date.now();
    if (settingsCache.projectId === projectId && settingsCache.expires > now) {
      return settingsCache.value;
    }
    if (inFlight?.projectId === projectId) return await inFlight.promise;
    const timeoutMs = Number.isFinite(options?.timeoutMs) && options.timeoutMs > 0
      ? options.timeoutMs
      : SITEMAP_SETTINGS_TIMEOUT_MS;
    const promise = (async () => {
      const { ok, value } = await readSitemapOverride(
        projectId, apiKey, fetchImpl, timeoutMs);
      settingsCache = {
        projectId,
        value,
        expires: Date.now() + (ok
          ? SITEMAP_SETTINGS_CACHE_TTL_MS
          : SITEMAP_SETTINGS_FAILURE_TTL_MS)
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
    return null;
  }
}

/**
 * The one call a sitemap Function needs: fetch the override (if
 * Firebase is configured) and merge it over the vast default.
 * Resolves to the merged config, or a clone of the default on ANY
 * failure. Never throws.
 *
 *   const config = await resolveSitemapConfig(DEFAULT, { env });
 *   // tests may inject { env, fetchImpl, timeoutMs }
 */
export async function resolveSitemapConfig(defaultConfig, { env, fetchImpl = fetch, timeoutMs } = {}) {
  try {
    const override = await fetchSitemapSettingsOverride(env, fetchImpl, { timeoutMs });
    return mergeSitemapConfig(defaultConfig, override);
  } catch {
    return mergeSitemapConfig(defaultConfig, null);
  }
}
