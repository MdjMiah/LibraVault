/**
 * LibraVault author follow + new-book alerts — local/demo data layer.
 *
 * The follow list itself is the existing libraryStore `followedCreators`
 * (single source of truth, shared with creator/watch pages and backup
 * export). This service adds per-author alert preferences and the
 * new-book check on top:
 *  - alert prefs + seen-item baseline + alert history live in
 *    localStorage `libravault_follow_alerts_v1` on this device,
 *  - `checkNewBooksForFollows()` asks archive.org for each followed
 *    author's most recently added works (`publicdate desc`); the first
 *    check only records a baseline (no alert spam), later checks turn
 *    genuinely new identifiers into alert records and, when the reader
 *    opted in, a local browser notification (notificationService —
 *    no server push exists yet, so checks run while LibraVault is open),
 *  - `simulateDemoAlert()` proves the alert → notification path with a
 *    clearly-labelled Demo alert, without waiting for a real upload.
 *
 * Firebase-ready: a `follows` collection + scheduled archive.org check
 * (or FCM push) can replace the local check with the same shapes:
 * { name, followedAt, alerts } and { id, author, title, identifier,
 * href, createdAt, demo }.
 */
import { libraryStore } from '../store/libraryStore.js?v=20261224a';
import { searchArchive, sanitizeSolrClause } from './archiveApi.js?v=20261224a';
import { sendLocalNotification } from './notificationService.js?v=20261224a';
import { taxonomySlug } from './slug.js?v=20261224a';

const STORAGE_KEY = 'libravault_follow_alerts_v1';
const MAX_ALERTS = 50;
const MAX_SEEN = 40;

const keyOf = (name) => String(name || '').trim().toLowerCase();

function loadState() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    return {
      prefs: raw?.prefs && typeof raw.prefs === 'object' ? raw.prefs : {},
      alerts: Array.isArray(raw?.alerts) ? raw.alerts : []
    };
  } catch { return { prefs: {}, alerts: [] }; }
}

function saveState(state) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); return true; }
  catch { return false; }
}

export function isFollowingAuthor(name) {
  return libraryStore.isFollowing(name);
}

/**
 * Followed authors, newest first, enriched with alert preference and
 * last-checked time: [{ name, followedAt, alerts, lastCheckedAt }].
 * Authors followed before this feature default to alerts ON.
 */
export function listFollows() {
  const { prefs } = loadState();
  return (libraryStore.getState().followedCreators || [])
    .filter((c) => c?.name)
    .map((c) => {
      const p = prefs[keyOf(c.name)] || {};
      return {
        name: c.name,
        followedAt: c.followedAt || null,
        alerts: p.alerts !== false,
        lastCheckedAt: p.lastCheckedAt || null
      };
    });
}

/** Toggle follow. Returns the new following state (true = following). */
export function toggleFollowAuthor(name) {
  const clean = String(name || '').trim();
  if (!clean) return false;
  const nowFollowing = libraryStore.toggleFollow(clean);
  if (nowFollowing) {
    const state = loadState();
    const k = keyOf(clean);
    if (!state.prefs[k]) state.prefs[k] = { alerts: true, seenIds: [], lastCheckedAt: null };
    saveState(state);
  }
  return nowFollowing;
}

/** Turn new-book alerts on/off for a followed author. Returns the value. */
export function setFollowAlerts(name, alerts) {
  const state = loadState();
  const k = keyOf(name);
  state.prefs[k] = { ...(state.prefs[k] || {}), alerts: Boolean(alerts) };
  saveState(state);
  return Boolean(alerts);
}

export function followAlertsOn(name) {
  return loadState().prefs[keyOf(name)]?.alerts !== false;
}

/** Alert history on this device, newest first (demo alerts labelled). */
export function listFollowAlerts() {
  return [...loadState().alerts]
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    .slice(0, MAX_ALERTS);
}

export function clearFollowAlerts() {
  const state = loadState();
  state.alerts = [];
  return saveState(state);
}

function recordAlerts(newAlerts) {
  if (!newAlerts.length) return;
  const state = loadState();
  state.alerts = [...newAlerts, ...state.alerts].slice(0, MAX_ALERTS);
  saveState(state);
}

async function notify(alert) {
  /* No-op unless the reader opted in + granted permission (see
     notificationService); the in-app alert list always records it. */
  try {
    await sendLocalNotification(
      `New from ${alert.author} 📚`,
      alert.title,
      { tag: `libravault-follow-${alert.identifier || alert.id}`, url: alert.href || '/dashboard' }
    );
  } catch { /* notification is best-effort */ }
}

/**
 * Check followed authors (alerts on) for newly added archive.org works.
 * First check per author records a baseline silently. Returns
 * { checked, baselined, newAlerts: [...] } — never throws; a failed
 * author lookup is skipped so one bad name cannot block the rest.
 */
export async function checkNewBooksForFollows() {
  const follows = listFollows().filter((f) => f.alerts);
  const result = { checked: 0, baselined: 0, newAlerts: [] };
  for (const follow of follows) {
    try {
      const safe = sanitizeSolrClause(follow.name);
      if (!safe) continue;
      const res = await searchArchive({
        query: `creator:("${safe}")`,
        sort: 'publicdate desc',
        rows: 5,
        page: 1
      });
      const docs = (res.docs || []).filter((d) => d.identifier);
      const state = loadState();
      const k = keyOf(follow.name);
      const pref = state.prefs[k] || { alerts: true, seenIds: [], lastCheckedAt: null };
      const seen = new Set(Array.isArray(pref.seenIds) ? pref.seenIds : []);
      const isBaseline = !pref.lastCheckedAt && seen.size === 0;
      const fresh = isBaseline ? [] : docs.filter((d) => !seen.has(d.identifier));
      pref.seenIds = [...new Set([...docs.map((d) => d.identifier), ...seen])].slice(0, MAX_SEEN);
      pref.lastCheckedAt = Date.now();
      state.prefs[k] = pref;
      saveState(state);
      result.checked += 1;
      if (isBaseline) result.baselined += 1;
      for (const doc of fresh.slice(0, 3)) {
        result.newAlerts.push({
          id: `fa_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
          author: follow.name,
          title: doc.title || doc.identifier,
          identifier: doc.identifier,
          href: `/item/${encodeURIComponent(doc.identifier)}`,
          createdAt: Date.now(),
          demo: false
        });
      }
    } catch { /* skip this author, keep checking the rest */ }
  }
  recordAlerts(result.newAlerts);
  for (const alert of result.newAlerts) await notify(alert);
  return result;
}

/**
 * Demo check: create a clearly-labelled demo new-book alert for an
 * author (followed or not) and try the local notification path, so the
 * reader/admin can verify alerts end-to-end on this device.
 */
export async function simulateDemoAlert(name) {
  const author = String(name || '').trim() || 'a followed author';
  const alert = {
    id: `fa_demo_${Date.now().toString(36)}`,
    author,
    title: `Demo alert — a new book by ${author} would appear here`,
    identifier: '',
    href: `/creator/${taxonomySlug('creator', author)}`,
    createdAt: Date.now(),
    demo: true
  };
  recordAlerts([alert]);
  await notify(alert);
  return alert;
}
