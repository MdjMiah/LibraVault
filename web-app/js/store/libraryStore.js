/**
 * Local-First Personal Library & Settings Store ($0 Database Cost)
 * Persists Bookmarks, Watch Later, Followed Creators, Likes/Dislikes,
 * History/Continue Strip, Audio Resume, Daily Reading Goal & Streak, and Theme
 * with instant JSON Export/Import Backup.
 */

import { isAdultMetadata } from '../services/adultContent.js?v=20261219p';

const STORAGE_KEY = 'libravault_web_store_v1';
const THEME_KEY = 'libravault_theme_mode';

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

const DEFAULT_STATE = {
  bookmarks: [],
  watchLater: [],
  followedCreators: [],
  history: [],
  recentSearches: [],
  likes: {},
  audioResume: {},
  downloadHistory: [], // [{ name, identifier, url, size, downloadedAt }] newest first
  readingPositions: {}, // identifier -> { title, creator, thumbnail, mode, scrollTop, scrollRatio, updatedAt }
  readingGoal: {
    dailyMinutesTarget: 20,
    todayDate: todayKey(),
    todayMinutes: 0,
    streakDays: 1,
    totalMinutes: 0
  },
  settings: {
    themeMode: localStorage.getItem(THEME_KEY) || 'dark',
    headerStyle: 'hide-on-scroll', // 'compact' | 'hide-on-scroll' | 'classic'
    autoPlayNext: true,
    sidebarCollapsed: false,
    visualizerEnabled: true,
    readerTheme: 'night', // 'paper' | 'sepia' | 'night'
    readerFontSize: 18, // px, clamped 14–28
    audioSpeed: 1 // playback rate, clamped 0.5–2 (persisted)
  }
};

// Declared before loadState() runs — sanitizeExtras reads them during init.
export const READER_THEMES = ['paper', 'sepia', 'night'];
export const READER_FONT_MIN = 14;
export const READER_FONT_MAX = 28;

let state = loadState();
const listeners = new Set();

/** Coerce reader prefs + v1.9.1 collections from old/corrupt saves. */
function sanitizeExtras(s) {
  if (!Array.isArray(s.downloadHistory)) s.downloadHistory = [];
  if (!s.readingPositions || typeof s.readingPositions !== 'object' || Array.isArray(s.readingPositions)) {
    s.readingPositions = {};
  }
  // Legacy ambiance name 'light' is now 'paper'.
  if (s.settings.readerTheme === 'light') s.settings.readerTheme = 'paper';
  if (!READER_THEMES.includes(s.settings.readerTheme)) s.settings.readerTheme = 'night';
  const spd = Number(s.settings.audioSpeed);
  s.settings.audioSpeed = Number.isFinite(spd) && spd > 0
    ? Math.max(0.5, Math.min(2, spd)) : 1;
  const fs = Number(s.settings.readerFontSize);
  s.settings.readerFontSize = Number.isFinite(fs)
    ? Math.max(READER_FONT_MIN, Math.min(READER_FONT_MAX, Math.round(fs)))
    : 18;
  return s;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    const merged = {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      readingGoal: { ...DEFAULT_STATE.readingGoal, ...(parsed.readingGoal || {}) },
      settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) }
    };
    // Rollover daily reading goal cleanly if date changed
    const today = todayKey();
    if (merged.readingGoal.todayDate !== today) {
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      const metYesterday = merged.readingGoal.todayDate === yesterday &&
        merged.readingGoal.todayMinutes >= merged.readingGoal.dailyMinutesTarget;
      merged.readingGoal.streakDays = metYesterday ? merged.readingGoal.streakDays + 1 : Math.max(1, merged.readingGoal.streakDays);
      merged.readingGoal.todayDate = today;
      merged.readingGoal.todayMinutes = 0;
    }
    return sanitizeExtras(merged);
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function saveAndEmit() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    localStorage.setItem(THEME_KEY, state.settings.themeMode);
  } catch {
    // Ignore private mode storage failure
  }
  listeners.forEach((fn) => {
    try { fn(state); } catch {}
  });
}

/** Persist without notifying — for high-frequency saves (reader scroll)
 *  that must not re-render the app shell on every tick. */
function persistOnly() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore private mode storage failure
  }
}

function compactItem(item) {
  return {
    identifier: item.identifier,
    title: item.title || item.identifier,
    creator: item.creator || 'Internet Archive',
    mediatype: (item.mediatype || 'texts').toLowerCase(),
    year: item.year || '',
    runtime: item.runtime || '',
    thumbnail: item.thumbnail || `https://archive.org/services/img/${encodeURIComponent(item.identifier)}`,
    // Keep the adult flag: subjects/description are dropped here, and
    // cards still need to blur/badge (or hide) this item later.
    adult: isAdultMetadata(item),
    updatedAt: Date.now()
  };
}

export const libraryStore = {
  getState: () => state,

  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  applyTheme(mode = state.settings.themeMode) {
    state.settings.themeMode = mode;
    const resolved = mode === 'system'
      ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
      : mode;
    document.documentElement.setAttribute('data-theme', resolved);
    const meta = document.getElementById('meta-theme-color');
    if (meta) meta.setAttribute('content', resolved === 'light' ? '#F5EFE3' : '#0A0D14');
    saveAndEmit();
  },

  toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'dark';
    this.applyTheme(current === 'dark' ? 'light' : 'dark');
  },

  updateSettings(patch) {
    state.settings = { ...state.settings, ...patch };
    if (patch.themeMode) {
      this.applyTheme(patch.themeMode);
      return;
    }
    saveAndEmit();
  },

  isBookmarked(id) {
    return state.bookmarks.some((b) => b.identifier === id);
  },

  toggleBookmark(item) {
    if (this.isBookmarked(item.identifier)) {
      state.bookmarks = state.bookmarks.filter((b) => b.identifier !== item.identifier);
      saveAndEmit();
      return false;
    }
    state.bookmarks = [compactItem(item), ...state.bookmarks].slice(0, 250);
    saveAndEmit();
    return true;
  },

  isWatchLater(id) {
    return state.watchLater.some((w) => w.identifier === id);
  },

  toggleWatchLater(item) {
    if (this.isWatchLater(item.identifier)) {
      state.watchLater = state.watchLater.filter((w) => w.identifier !== item.identifier);
      saveAndEmit();
      return false;
    }
    state.watchLater = [compactItem(item), ...state.watchLater].slice(0, 250);
    saveAndEmit();
    return true;
  },

  isFollowing(creatorName) {
    const key = String(creatorName || '').trim().toLowerCase();
    return state.followedCreators.some((c) => c.name.toLowerCase() === key);
  },

  toggleFollow(creatorName) {
    const name = String(creatorName || '').trim();
    if (!name) return false;
    const key = name.toLowerCase();
    if (this.isFollowing(name)) {
      state.followedCreators = state.followedCreators.filter((c) => c.name.toLowerCase() !== key);
      saveAndEmit();
      return false;
    }
    state.followedCreators = [{ name, followedAt: Date.now() }, ...state.followedCreators].slice(0, 200);
    saveAndEmit();
    return true;
  },

  getReaction(id) {
    return state.likes[id] || null;
  },

  setReaction(id, value) {
    if (state.likes[id] === value) {
      delete state.likes[id];
    } else {
      state.likes[id] = value;
    }
    saveAndEmit();
    return state.likes[id] || null;
  },

  recordHistory(item, progressNote = '') {
    if (!item || !item.identifier) return;
    const entry = { ...compactItem(item), progressNote };
    state.history = [entry, ...state.history.filter((h) => h.identifier !== item.identifier)].slice(0, 60);
    saveAndEmit();
  },

  clearHistory() {
    state.history = [];
    saveAndEmit();
  },

  addRecentSearch(query) {
    const q = String(query || '').trim();
    if (!q) return;
    state.recentSearches = [q, ...state.recentSearches.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 10);
    saveAndEmit();
  },

  saveAudioResume(identifier, trackIndex, timeSec) {
    if (!identifier) return;
    state.audioResume[identifier] = { trackIndex, timeSec, updatedAt: Date.now() };
    saveAndEmit();
  },

  getAudioResume(identifier) {
    return state.audioResume[identifier] || null;
  },

  /* ---------- Reading themes / font size (persisted in settings) ---------- */
  updateReaderPrefs(patch = {}) {
    const next = {};
    if (patch.readerTheme === 'light') patch = { ...patch, readerTheme: 'paper' };
    if (READER_THEMES.includes(patch.readerTheme)) next.readerTheme = patch.readerTheme;
    if (patch.readerFontSize != null) {
      const fs = Number(patch.readerFontSize);
      if (Number.isFinite(fs)) {
        next.readerFontSize = Math.max(READER_FONT_MIN, Math.min(READER_FONT_MAX, Math.round(fs)));
      }
    }
    if (Object.keys(next).length) this.updateSettings(next);
    return {
      readerTheme: state.settings.readerTheme,
      readerFontSize: state.settings.readerFontSize
    };
  },

  /* ---------- Download history (local only) ---------- */
  recordDownload({ name = '', identifier = '', url = '', size = 0 } = {}) {
    if (!url) return null;
    const entry = {
      name: String(name || 'file').slice(0, 180),
      identifier: String(identifier || ''),
      url: String(url),
      size: Math.max(0, Number(size) || 0),
      downloadedAt: Date.now()
    };
    // Re-downloading the same file moves it to the top instead of duplicating.
    state.downloadHistory = [
      entry,
      ...state.downloadHistory.filter((d) => d.url !== entry.url)
    ].slice(0, 100);
    saveAndEmit();
    return entry;
  },

  clearDownloadHistory() {
    state.downloadHistory = [];
    saveAndEmit();
  },

  removeDownload(url) {
    state.downloadHistory = state.downloadHistory.filter((d) => d.url !== url);
    saveAndEmit();
  },

  /* ---------- Resume reading (per-book position) ---------- */
  saveReadingPosition(identifier, patch = {}, { silent = false } = {}) {
    if (!identifier) return null;
    const prev = state.readingPositions[identifier] || {};
    const entry = {
      ...prev,
      ...patch,
      identifier,
      scrollTop: Math.max(0, Number(patch.scrollTop ?? prev.scrollTop) || 0),
      scrollRatio: Math.max(0, Math.min(1, Number(patch.scrollRatio ?? prev.scrollRatio) || 0)),
      updatedAt: Date.now()
    };
    state.readingPositions[identifier] = entry;
    // Keep the 100 most recently read books.
    const ids = Object.keys(state.readingPositions);
    if (ids.length > 100) {
      ids.sort((a, b) => (state.readingPositions[a].updatedAt || 0) - (state.readingPositions[b].updatedAt || 0));
      ids.slice(0, ids.length - 100).forEach((id) => delete state.readingPositions[id]);
    }
    if (silent) persistOnly(); else saveAndEmit();
    return entry;
  },

  getReadingPosition(identifier) {
    return state.readingPositions[identifier] || null;
  },

  removeReadingPosition(identifier) {
    delete state.readingPositions[identifier];
    saveAndEmit();
  },

  /** Most recently read books first, for "Continue reading" entries. */
  getContinueReading(limit = 8) {
    return Object.values(state.readingPositions)
      .filter((p) => p && p.identifier)
      .map((p, i) => [p, i])
      // Newest first; insertion order breaks same-millisecond ties.
      .sort((a, b) => ((b[0].updatedAt || 0) - (a[0].updatedAt || 0)) || (b[1] - a[1]))
      .slice(0, limit)
      .map(([p]) => p);
  },

  addReadingMinutes(mins = 1) {
    const today = todayKey();
    if (state.readingGoal.todayDate !== today) {
      state.readingGoal.todayDate = today;
      state.readingGoal.todayMinutes = 0;
    }
    state.readingGoal.todayMinutes = Math.round((state.readingGoal.todayMinutes + mins) * 10) / 10;
    state.readingGoal.totalMinutes = Math.round((state.readingGoal.totalMinutes + mins) * 10) / 10;
    saveAndEmit();
  },

  setReadingGoalTarget(minutes) {
    state.readingGoal.dailyMinutesTarget = Math.max(5, Math.min(240, Number(minutes) || 20));
    saveAndEmit();
  },

  exportJson() {
    return JSON.stringify({
      app: 'LibraVault',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: state
    }, null, 2);
  },

  importJson(rawText) {
    const parsed = JSON.parse(rawText);
    const payload = parsed?.data || parsed;
    if (!payload || typeof payload !== 'object') {
      throw new Error('Invalid LibraVault backup JSON file');
    }
    state = {
      ...structuredClone(DEFAULT_STATE),
      ...payload,
      readingGoal: { ...DEFAULT_STATE.readingGoal, ...(payload.readingGoal || {}) },
      settings: { ...DEFAULT_STATE.settings, ...(payload.settings || {}) }
    };
    sanitizeExtras(state);
    this.applyTheme(state.settings.themeMode);
  }
};
