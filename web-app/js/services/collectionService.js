/**
 * LibraVault playlists / collections — local/demo data layer.
 *
 * A collection is a named, ordered shelf of archive items (books,
 * audiobooks, films, images mixed freely — a playlist). Stored only
 * in this browser (localStorage `libravault_collections_v1`).
 *
 * Sharing: a PUBLIC collection gets a share link
 * `/collection/:id?d=<encoded>` where `d` carries the whole shelf
 * (name, description, compact items) base64url-encoded, so the link
 * opens the same shelf on any device with no server. A PRIVATE
 * collection has no share link until it is switched public.
 *
 * Firebase-ready: swap the localStorage read/write for a
 * `collections` collection with the same record shape
 * { id, name, description, public, items[], createdAt, updatedAt }
 * and the share link can drop the `?d=` payload.
 */

const STORAGE_KEY = 'libravault_collections_v1';
export const COLLECTION_NAME_MAX = 80;
export const COLLECTION_DESC_MAX = 240;
export const COLLECTION_ITEMS_MAX = 200;

const clean = (v, max) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, max);

export function compactCollectionItem(item) {
  const id = String(item?.identifier || '').trim();
  if (!id) return null;
  return {
    identifier: id,
    title: clean(item.title, 200) || id,
    creator: clean(item.creator, 120) || 'Internet Archive',
    mediatype: String(item.mediatype || 'texts').toLowerCase(),
    year: clean(item.year, 12),
    thumbnail: String(item.thumbnail || `https://archive.org/services/img/${encodeURIComponent(id)}`),
    addedAt: Number(item.addedAt) || Date.now()
  };
}

function sanitizeCollection(raw) {
  if (!raw || typeof raw !== 'object' || !raw.id) return null;
  const seen = new Set();
  const items = (Array.isArray(raw.items) ? raw.items : [])
    .map(compactCollectionItem)
    .filter((it) => it && !seen.has(it.identifier) && seen.add(it.identifier))
    .slice(0, COLLECTION_ITEMS_MAX);
  return {
    id: String(raw.id),
    name: clean(raw.name, COLLECTION_NAME_MAX) || 'Untitled collection',
    description: clean(raw.description, COLLECTION_DESC_MAX),
    public: raw.public === true,
    items,
    createdAt: Number(raw.createdAt) || Date.now(),
    updatedAt: Number(raw.updatedAt) || Number(raw.createdAt) || Date.now()
  };
}

function loadAll() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return (Array.isArray(raw) ? raw : []).map(sanitizeCollection).filter(Boolean);
  } catch { return []; }
}

function saveAll(list) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); return true; }
  catch { return false; }
}

const newId = () => `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** All collections on this device, most recently updated first. */
export function listCollections() {
  return loadAll().sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getCollection(id) {
  return loadAll().find((c) => c.id === String(id || '')) || null;
}

export function createCollection({ name, description = '', isPublic = false } = {}) {
  const col = sanitizeCollection({
    id: newId(), name, description, public: isPublic, items: [],
    createdAt: Date.now(), updatedAt: Date.now()
  });
  if (!clean(name, COLLECTION_NAME_MAX)) throw new Error('Give your collection a name first.');
  saveAll([col, ...loadAll()]);
  return col;
}

function mutate(id, fn) {
  const list = loadAll();
  const idx = list.findIndex((c) => c.id === String(id || ''));
  if (idx < 0) return null;
  const next = fn({ ...list[idx], items: [...list[idx].items] });
  if (!next) return null;
  next.updatedAt = Date.now();
  list[idx] = sanitizeCollection(next);
  saveAll(list);
  return list[idx];
}

export function updateCollection(id, { name, description, isPublic } = {}) {
  return mutate(id, (col) => {
    if (name !== undefined) {
      if (!clean(name, COLLECTION_NAME_MAX)) throw new Error('Collection name cannot be empty.');
      col.name = name;
    }
    if (description !== undefined) col.description = description;
    if (isPublic !== undefined) col.public = isPublic === true;
    return col;
  });
}

export const setCollectionPublic = (id, isPublic) => updateCollection(id, { isPublic });

export function deleteCollection(id) {
  const list = loadAll();
  const next = list.filter((c) => c.id !== String(id || ''));
  if (next.length === list.length) return false;
  saveAll(next);
  return true;
}

/** Add an item; returns { collection, added } (added=false if already in). */
export function addItemToCollection(id, item) {
  const compact = compactCollectionItem(item);
  if (!compact) return { collection: null, added: false };
  let added = false;
  const collection = mutate(id, (col) => {
    if (!col.items.some((it) => it.identifier === compact.identifier)) {
      col.items = [compact, ...col.items].slice(0, COLLECTION_ITEMS_MAX);
      added = true;
    }
    return col;
  });
  return { collection, added };
}

export function removeItemFromCollection(id, identifier) {
  return mutate(id, (col) => {
    col.items = col.items.filter((it) => it.identifier !== String(identifier || ''));
    return col;
  });
}

export const isInCollection = (id, identifier) =>
  Boolean(getCollection(id)?.items.some((it) => it.identifier === String(identifier || '')));

/** Collections (on this device) that already contain an item. */
export function collectionsForItem(identifier) {
  const id = String(identifier || '');
  return listCollections().filter((c) => c.items.some((it) => it.identifier === id));
}

/* ---------- Share link (encoded shelf, no server needed) ---------- */

const toBase64Url = (text) => btoa(unescape(encodeURIComponent(text)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromBase64Url = (data) => decodeURIComponent(escape(
  atob(String(data).replace(/-/g, '+').replace(/_/g, '/'))));

/** Encode a collection into the `?d=` share payload. */
export function encodeCollectionShare(col) {
  return toBase64Url(JSON.stringify({
    v: 1, name: col.name, description: col.description,
    items: col.items.map(({ addedAt, ...it }) => it)
  }));
}

/** Decode a `?d=` payload back into a (read-only) collection, or null. */
export function decodeCollectionShare(data, id = '') {
  try {
    const parsed = JSON.parse(fromBase64Url(data));
    if (!parsed || typeof parsed !== 'object') return null;
    return sanitizeCollection({
      id: id || 'shared', name: parsed.name, description: parsed.description,
      public: true, items: parsed.items, createdAt: Date.now(), updatedAt: Date.now()
    });
  } catch { return null; }
}

/**
 * Shareable path for a collection, or null while it is private
 * (private shelves deliberately have no working share link).
 */
export function collectionSharePath(col) {
  if (!col || col.public !== true) return null;
  return `/collection/${encodeURIComponent(col.id)}?d=${encodeCollectionShare(col)}`;
}

export function collectionShareUrl(col, origin = window.location.origin) {
  const path = collectionSharePath(col);
  return path ? `${origin}${path}` : null;
}

/** Save a shared (decoded) shelf as your own copy on this device. */
export function importSharedCollection(shared) {
  if (!shared) return null;
  const col = createCollection({
    name: shared.name, description: shared.description, isPublic: false
  });
  return mutate(col.id, (c) => { c.items = [...shared.items]; return c; });
}
