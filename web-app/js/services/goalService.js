/**
 * LibraVault yearly reading goal — local/demo data layer.
 *
 * "Read N books in <year>": the target plus every book marked
 * finished, stored only in this browser
 * (localStorage `libravault_reading_goal_v1`). Finished books keep
 * their finish date, so each year's progress counts only that
 * year's finishes and past years stay on record.
 *
 * This is separate from libraryStore's daily-minutes goal; the
 * dashboard shows both (minutes today + books this year).
 *
 * Firebase-ready: same record shape
 * { targets: { [year]: number }, finished: [compactItem + finishedAt] }.
 */

const STORAGE_KEY = 'libravault_reading_goal_v1';
export const GOAL_MIN = 1;
export const GOAL_MAX = 1000;
export const GOAL_PRESETS = [6, 12, 24, 52];

const clean = (v, max) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, max);
export const currentYear = () => new Date().getFullYear();

function sanitize(raw) {
  const targets = {};
  if (raw?.targets && typeof raw.targets === 'object') {
    for (const [year, n] of Object.entries(raw.targets)) {
      const v = Math.round(Number(n));
      if (/^\d{4}$/.test(year) && v >= GOAL_MIN && v <= GOAL_MAX) targets[year] = v;
    }
  }
  const seen = new Set();
  const finished = (Array.isArray(raw?.finished) ? raw.finished : [])
    .filter((it) => it && it.identifier && !seen.has(it.identifier) && seen.add(it.identifier))
    .map((it) => ({
      identifier: String(it.identifier),
      title: clean(it.title, 200) || String(it.identifier),
      creator: clean(it.creator, 120) || 'Internet Archive',
      mediatype: String(it.mediatype || 'texts').toLowerCase(),
      year: clean(it.year, 12),
      thumbnail: String(it.thumbnail ||
        `https://archive.org/services/img/${encodeURIComponent(it.identifier)}`),
      finishedAt: Number(it.finishedAt) || Date.now()
    }))
    .sort((a, b) => b.finishedAt - a.finishedAt);
  return { targets, finished };
}

function load() {
  try { return sanitize(JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')); }
  catch { return sanitize(null); }
}

function save(data) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); return true; }
  catch { return false; }
}

/** Yearly target for a year (0 = no goal set yet). */
export function getYearlyGoal(year = currentYear()) {
  return load().targets[String(year)] || 0;
}

export function setYearlyGoal(target, year = currentYear()) {
  const n = Math.round(Number(target));
  if (!Number.isFinite(n) || n < GOAL_MIN || n > GOAL_MAX) {
    throw new Error(`Pick a goal between ${GOAL_MIN} and ${GOAL_MAX} books.`);
  }
  const data = load();
  data.targets[String(year)] = n;
  save(data);
  return n;
}

export function clearYearlyGoal(year = currentYear()) {
  const data = load();
  delete data.targets[String(year)];
  save(data);
}

/** Books marked finished in a year, newest first. */
export function listFinished(year = currentYear()) {
  return load().finished.filter(
    (it) => new Date(it.finishedAt).getFullYear() === Number(year));
}

export const isFinished = (identifier) =>
  load().finished.some((it) => it.identifier === String(identifier || ''));

/** Mark a book finished (idempotent). Returns the finished record. */
export function markFinished(item) {
  const id = String(item?.identifier || '').trim();
  if (!id) return null;
  const data = load();
  const existing = data.finished.find((it) => it.identifier === id);
  if (existing) return existing;
  const record = {
    identifier: id,
    title: clean(item.title, 200) || id,
    creator: clean(item.creator, 120) || 'Internet Archive',
    mediatype: String(item.mediatype || 'texts').toLowerCase(),
    year: clean(item.year, 12),
    thumbnail: String(item.thumbnail ||
      `https://archive.org/services/img/${encodeURIComponent(id)}`),
    finishedAt: Date.now()
  };
  data.finished = [record, ...data.finished];
  save(data);
  return record;
}

export function unmarkFinished(identifier) {
  const data = load();
  const next = data.finished.filter((it) => it.identifier !== String(identifier || ''));
  if (next.length === data.finished.length) return false;
  data.finished = next;
  save(data);
  return true;
}

/** Toggle finished state; returns true when now finished. */
export function toggleFinished(item) {
  if (isFinished(item?.identifier)) { unmarkFinished(item.identifier); return false; }
  return Boolean(markFinished(item));
}

/**
 * Progress snapshot for the dashboard ring:
 * { year, target, done, pct (0–100, ring-capped), remaining, finished[] }
 */
export function goalProgress(year = currentYear()) {
  const target = getYearlyGoal(year);
  const finished = listFinished(year);
  const done = finished.length;
  return {
    year: Number(year),
    target,
    done,
    pct: target > 0 ? Math.min(100, Math.round((done / target) * 100)) : 0,
    remaining: Math.max(0, target - done),
    finished
  };
}
