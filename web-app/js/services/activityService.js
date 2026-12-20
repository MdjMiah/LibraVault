/**
 * Reading streak + leaderboard service.
 *
 * Daily activity (visit / read / play / download) is recorded once per
 * type per local day:
 *  - signed-in readers → dataService `activity` collection
 *    (demo: localStorage DB with seeded demo readers;
 *     Firebase: Firestore `activity`, same record shape)
 *  - guests → a small localStorage list on this device only, merged
 *    into the leaderboard as "You (Guest)" so the flame still works
 *    before signup. Guest days are not carried into a later account.
 *
 * A ping guard in localStorage stops repeat route changes from
 * rewriting the same day/type over and over. Points themselves are
 * capped per type per day inside dataService.recordActivity().
 *
 * A tiny streak cache lets the sidebar / user menu show the flame
 * synchronously at render time; it is refreshed after every record
 * and leaderboard/streak fetch.
 */
import { authStore } from '../store/authStore.js?v=20261220b';
import {
  ACTIVITY_POINTS, isDemoMode, getCachedUsers, listActivity, recordActivity
} from './dataService.js?v=20261220b';

export { ACTIVITY_POINTS };

const GUEST_KEY = 'libravault_guest_activity_v1';
const PING_KEY = 'libravault_activity_ping_v1';
const STREAK_CACHE_KEY = 'libravault_streak_cache_v1';
const GUEST_ID = 'guest';

/* ───────────────────────── date helpers (local days) ───────────────────────── */

export function localDayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function shiftDayKey(key, deltaDays) {
  const [y, m, d] = String(key).split('-').map(Number);
  return localDayKey(new Date(y, m - 1, d + deltaDays));
}

/* ───────────────────────── identity ───────────────────────── */

/** { id, name, isGuest } for whoever is using this browser right now. */
export function currentReader() {
  const user = authStore.currentUser();
  if (user) return { id: user.id, name: user.name || 'Reader', isGuest: false };
  return { id: GUEST_ID, name: 'You (Guest)', isGuest: true };
}

/* ───────────────────────── guest store ───────────────────────── */

function loadGuestActivity() {
  try {
    const rows = JSON.parse(localStorage.getItem(GUEST_KEY) || '[]');
    return Array.isArray(rows) ? rows : [];
  } catch { return []; }
}

function recordGuestActivity(type, points = 0) {
  const date = localDayKey();
  const rows = loadGuestActivity();
  let row = rows.find((r) => r.date === date);
  if (!row) {
    row = { id: `act_${GUEST_ID}_${date}`, userId: GUEST_ID, name: 'You (Guest)', date, types: [], count: 0, points: 0, updatedAt: Date.now() };
    rows.push(row);
  }
  row.types = [...new Set([...(row.types || []), type])];
  row.count = (row.count || 0) + 1;
  // Quiz bonus mirrors dataService: day's best score only, cap 75.
  row.extraPoints = type === 'quiz'
    ? Math.max(Number(row.extraPoints) || 0,
        Math.min(75, Math.max(0, Math.floor(Number(points) || 0))))
    : (Number(row.extraPoints) || 0);
  row.points = row.types.reduce((sum, t) => sum + (ACTIVITY_POINTS[t] || 0), 0) +
    row.extraPoints;
  row.updatedAt = Date.now();
  try { localStorage.setItem(GUEST_KEY, JSON.stringify(rows.slice(-120))); } catch {}
  return row;
}

/* ───────────────────────── ping guard ───────────────────────── */

function alreadyPinged(readerId, type) {
  try {
    const map = JSON.parse(localStorage.getItem(PING_KEY) || '{}');
    return Array.isArray(map[`${readerId}|${localDayKey()}`]) &&
      map[`${readerId}|${localDayKey()}`].includes(type);
  } catch { return false; }
}

function markPinged(readerId, type) {
  try {
    const map = JSON.parse(localStorage.getItem(PING_KEY) || '{}');
    const key = `${readerId}|${localDayKey()}`;
    map[key] = [...new Set([...(map[key] || []), type])];
    // Keep only the last few days so the guard never grows unbounded.
    const keepFrom = shiftDayKey(localDayKey(), -3);
    for (const k of Object.keys(map)) {
      if (k.split('|')[1] < keepFrom) delete map[k];
    }
    localStorage.setItem(PING_KEY, JSON.stringify(map));
  } catch {}
}

/* ───────────────────────── streak maths ───────────────────────── */

/**
 * Streak summary from one reader's day records.
 * Current streak = consecutive active days ending today, or ending
 * yesterday (still alive until today ends without activity).
 */
export function summariseStreak(records = []) {
  const byDate = new Map();
  for (const r of records) {
    if (!r?.date) continue;
    const prev = byDate.get(r.date);
    byDate.set(r.date, {
      date: r.date,
      points: (prev?.points || 0) + (Number(r.points) || 0),
      types: [...new Set([...(prev?.types || []), ...(r.types || [])])]
    });
  }
  const today = localDayKey();
  const yesterday = shiftDayKey(today, -1);

  let current = 0;
  let cursor = byDate.has(today) ? today : (byDate.has(yesterday) ? yesterday : null);
  while (cursor && byDate.has(cursor)) {
    current += 1;
    cursor = shiftDayKey(cursor, -1);
  }

  let longest = 0;
  let run = 0;
  let prevDate = null;
  for (const date of [...byDate.keys()].sort()) {
    run = prevDate && shiftDayKey(prevDate, 1) === date ? run + 1 : 1;
    longest = Math.max(longest, run);
    prevDate = date;
  }

  const weekStart = shiftDayKey(today, -6);
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const date = shiftDayKey(weekStart, i);
    const [y, m, d] = date.split('-').map(Number);
    return {
      date,
      label: new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'narrow' }),
      active: byDate.has(date),
      points: byDate.get(date)?.points || 0,
      isToday: date === today
    };
  });

  return {
    current,
    longest,
    activeToday: byDate.has(today),
    todayPoints: byDate.get(today)?.points || 0,
    todayTypes: byDate.get(today)?.types || [],
    totalPoints: [...byDate.values()].reduce((sum, r) => sum + r.points, 0),
    weekPoints: last7.reduce((sum, d) => sum + d.points, 0),
    activeDays: byDate.size,
    last7
  };
}

/* ───────────────────────── streak cache (sync UI) ───────────────────────── */

function cacheStreak(readerId, summary) {
  try {
    localStorage.setItem(STREAK_CACHE_KEY, JSON.stringify({
      readerId, current: summary.current, totalPoints: summary.totalPoints,
      activeToday: summary.activeToday, date: localDayKey()
    }));
  } catch {}
}

/**
 * Synchronous flame count for header/sidebar/menu rendering.
 * Returns 0 when there is no cache for the current reader, or the
 * cached streak has lapsed (last active day before yesterday).
 */
export function getCachedStreak() {
  try {
    const cached = JSON.parse(localStorage.getItem(STREAK_CACHE_KEY) || 'null');
    if (!cached || cached.readerId !== currentReader().id) return 0;
    if (cached.date < shiftDayKey(localDayKey(), -1)) return 0;
    return Number(cached.current) || 0;
  } catch { return 0; }
}

/* ───────────────────────── recording ───────────────────────── */

/**
 * Record one activity type for the current reader (guest included).
 * No-ops when that type was already recorded today. Never throws —
 * activity tracking must not break navigation.
 */
export async function recordReaderActivity(type, { points = 0, force = false } = {}) {
  if (!(type in ACTIVITY_POINTS)) return null;
  const reader = currentReader();
  // force (quiz retries) re-records so a better score can replace the
  // day's bonus; recordActivity keeps the max, so it cannot stack.
  if (!force && alreadyPinged(reader.id, type)) return null;
  markPinged(reader.id, type); // mark first: a slow write must not double-fire
  try {
    const row = reader.isGuest
      ? recordGuestActivity(type, points)
      : await recordActivity({ userId: reader.id, name: reader.name, type, points });
    const summary = await getMyStreak().catch(() => null);
    try {
      window.dispatchEvent(new CustomEvent('libravault-activity', {
        detail: { type, streak: summary?.current ?? getCachedStreak() }
      }));
    } catch {}
    return row;
  } catch {
    return null;
  }
}

/**
 * App-level hook: call on every route change. Any page counts as the
 * daily visit; reader/player routes also count as read/play.
 */
export function recordRouteActivity(pathname = '') {
  const path = String(pathname).split('?')[0];
  recordReaderActivity('visit');
  if (path.startsWith('/read/')) recordReaderActivity('read');
  else if (path.startsWith('/watch/') || /^\/audio\/.+/.test(path)) recordReaderActivity('play');
}

/* ───────────────────────── reads ───────────────────────── */

async function allRecords() {
  const rows = await listActivity().catch(() => []);
  return [...rows, ...loadGuestActivity()];
}

/** Current reader's streak summary (also refreshes the flame cache). */
export async function getMyStreak() {
  const reader = currentReader();
  const records = reader.isGuest
    ? loadGuestActivity()
    : (await listActivity().catch(() => [])).filter((r) => r.userId === reader.id);
  const summary = summariseStreak(records);
  cacheStreak(reader.id, summary);
  return { reader, ...summary };
}

/**
 * Ranked leaderboard rows: every reader with activity, plus the
 * current reader even at 0 points, plus known accounts (demo readers)
 * so the board is never empty. Sorted by all-time points; each row
 * also carries weekPoints so the page can re-sort for "last 7 days".
 */
export async function getLeaderboard() {
  const reader = currentReader();
  const records = await allRecords();
  const byUser = new Map();
  for (const r of records) {
    if (!r?.userId) continue;
    if (!byUser.has(r.userId)) byUser.set(r.userId, []);
    byUser.get(r.userId).push(r);
  }
  // Known accounts with no activity yet still get a row (0 points).
  for (const u of getCachedUsers()) {
    if (u?.id && !byUser.has(u.id)) byUser.set(u.id, []);
  }
  if (!byUser.has(reader.id)) byUser.set(reader.id, []);

  const names = new Map(getCachedUsers().map((u) => [u.id, u.name]));
  const roles = new Map(getCachedUsers().map((u) => [u.id, u.role]));
  const rows = [...byUser.entries()].map(([userId, userRecords]) => {
    const summary = summariseStreak(userRecords);
    return {
      userId,
      name: userId === reader.id
        ? (reader.isGuest ? 'You (Guest)' : reader.name)
        : (names.get(userId) || userRecords[0]?.name || 'Reader'),
      role: roles.get(userId) || '',
      isCurrent: userId === reader.id,
      isGuest: userId === GUEST_ID,
      streak: summary.current,
      longestStreak: summary.longest,
      activeToday: summary.activeToday,
      points: summary.totalPoints,
      weekPoints: summary.weekPoints,
      activeDays: summary.activeDays
    };
  }).sort((a, b) =>
    b.points - a.points || b.streak - a.streak || a.name.localeCompare(b.name));

  rows.forEach((row, i) => { row.rank = i + 1; });
  const me = rows.find((r) => r.isCurrent) || null;
  if (me) {
    cacheStreak(reader.id, {
      current: me.streak, totalPoints: me.points, activeToday: me.activeToday
    });
  }
  return { rows, me, reader, demoMode: isDemoMode() };
}
