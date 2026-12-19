/**
 * LibraVault offline reading — save a book's plain text on this device.
 *
 * Storage: IndexedDB (`libravault-offline-v1`, store `books`, key =
 * archive identifier) so whole books fit comfortably; if IndexedDB is
 * unavailable/blocked (private mode, old browser) it falls back to
 * localStorage (`libravault_offline_books_v1`) with the same record
 * shape. Everything stays on this device — nothing is uploaded.
 *
 * Record: { identifier, title, creator, thumbnail, text, truncated,
 *           sizeBytes, savedAt, sourceUrl }
 * Text is capped at MAX_TEXT_CHARS so one huge scan cannot exhaust
 * device storage; `truncated` tells the UI to say so honestly.
 */

export const OFFLINE_MAX_TEXT_CHARS = 1500000; // ~1.5M chars ≈ a long novel
const DB_NAME = 'libravault-offline-v1';
const STORE = 'books';
const LS_KEY = 'libravault_offline_books_v1';

export function textSizeBytes(text) {
  const s = String(text || '');
  try { return new TextEncoder().encode(s).length; }
  catch { return s.length * 2; }
}

/** Normalise + cap a record before saving. Pure — unit-testable. */
export function prepareOfflineRecord({ identifier, title, creator, thumbnail, text, sourceUrl } = {}) {
  const id = String(identifier || '').trim();
  if (!id) throw new Error('This book could not be identified — please reload the page.');
  const full = String(text || '');
  if (full.trim().length < 20) {
    throw new Error('No readable text was found for this book, so it cannot be saved offline.');
  }
  const truncated = full.length > OFFLINE_MAX_TEXT_CHARS;
  const kept = truncated ? full.slice(0, OFFLINE_MAX_TEXT_CHARS) : full;
  return {
    identifier: id,
    title: String(title || id).slice(0, 300),
    creator: String(creator || 'Internet Archive').slice(0, 200),
    thumbnail: String(thumbnail || ''),
    text: kept,
    truncated,
    sizeBytes: textSizeBytes(kept),
    savedAt: Date.now(),
    sourceUrl: String(sourceUrl || '')
  };
}

/* ───────────────────────── IndexedDB (preferred) ───────────────────────── */

let dbPromise = null;
function openDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      let req;
      try { req = indexedDB.open(DB_NAME, 1); } catch { resolve(null); return; }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: 'identifier' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    });
  }
  return dbPromise;
}

function idbRequest(makeRequest) {
  return openDb().then((db) => {
    if (!db) return { ok: false, value: null };
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE, 'readwrite');
        const req = makeRequest(tx.objectStore(STORE));
        req.onsuccess = () => resolve({ ok: true, value: req.result });
        req.onerror = () => resolve({ ok: false, value: null });
        tx.onerror = () => resolve({ ok: false, value: null });
      } catch { resolve({ ok: false, value: null }); }
    });
  });
}

/* ───────────────────────── localStorage fallback ───────────────────────── */

function lsLoad() {
  try {
    const raw = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch { return {}; }
}
function lsSave(map) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(map)); return true; }
  catch { return false; }
}

/* ───────────────────────── public API (all async) ───────────────────────── */

/** Save (or refresh) a book's text offline. Returns the stored record. */
export async function saveOfflineBook(input) {
  const record = prepareOfflineRecord(input);
  const put = await idbRequest((store) => store.put(record));
  if (put.ok) return record;
  const map = lsLoad();
  map[record.identifier] = record;
  if (!lsSave(map)) {
    throw new Error('Could not save offline — device storage is full or blocked. Delete an offline book in My Library and try again.');
  }
  return record;
}

/** One saved book (with text), or null. */
export async function getOfflineBook(identifier) {
  const id = String(identifier || '');
  const got = await idbRequest((store) => store.get(id));
  if (got.ok && got.value) return got.value;
  return lsLoad()[id] || null;
}

export async function isSavedOffline(identifier) {
  return Boolean(await getOfflineBook(identifier));
}

/**
 * Saved books, newest first, WITHOUT the full text (list views):
 * { identifier, title, creator, thumbnail, truncated, sizeBytes, savedAt }
 */
export async function listOfflineBooks() {
  const all = await idbRequest((store) => store.getAll());
  // Merge both backends (a book saved via the fallback must still list).
  const byId = new Map(Object.values(lsLoad()).map((r) => [r?.identifier, r]));
  if (all.ok && Array.isArray(all.value)) {
    for (const r of all.value) if (r?.identifier) byId.set(r.identifier, r);
  }
  const rows = [...byId.values()];
  return rows
    .filter((r) => r && r.identifier)
    .map(({ text, sourceUrl, ...meta }) => ({
      ...meta,
      sizeBytes: Number(meta.sizeBytes) || textSizeBytes(text)
    }))
    .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
}

/** Total bytes used by offline books on this device. */
export async function offlineStorageBytes() {
  const rows = await listOfflineBooks();
  return rows.reduce((sum, r) => sum + (Number(r.sizeBytes) || 0), 0);
}

export async function deleteOfflineBook(identifier) {
  const id = String(identifier || '');
  const del = await idbRequest((store) => store.delete(id));
  const map = lsLoad();
  const hadLocal = Boolean(map[id]);
  if (hadLocal) { delete map[id]; lsSave(map); }
  return del.ok || hadLocal;
}
