/**
 * Local-First Personal Library & Settings Store ($0 Database Cost)
 * Persists Bookmarks, Watch Later, Followed Creators, Likes/Dislikes,
 * History/Continue Strip, Audio Resume, Daily Reading Goal & Streak, and Theme
 * with instant JSON Export/Import Backup.
 */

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
    visualizerEnabled: true
  }
};

let state = loadState();
const listeners = new Set();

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
    return merged;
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

function compactItem(item) {
  return {
    identifier: item.identifier,
    title: item.title || item.identifier,
    creator: item.creator || 'Internet Archive',
    mediatype: (item.mediatype || 'texts').toLowerCase(),
    year: item.year || '',
    runtime: item.runtime || '',
    thumbnail: item.thumbnail || `https://archive.org/services/img/${encodeURIComponent(item.identifier)}`,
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
    this.applyTheme(state.settings.themeMode);
  }
};
