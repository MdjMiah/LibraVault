/**
 * LibraVault comments — local/demo data layer (blog posts + archive items).
 *
 * Comments a reader writes are stored only in this browser
 * (localStorage `libravault_comments_v1`, keyed by thread key
 * `blog:<slug>` / `item:<identifier>`). Each thread also gets a small
 * set of SEEDED DEMO comments that are deterministic per thread (same
 * thread → same demo comments on every visit/device) and are always
 * labelled "Demo" in the UI — sample content, never real readers.
 *
 * Moderation (admin): hide / unhide / delete works on local comments
 * (status field on the record) and on seeded demo comments (override
 * map `libravault_comment_moderation_v1`), so a moderated demo comment
 * stays moderated on this device. Threads a reader has opened are
 * registered in `libravault_comment_threads_v1` so the admin tab can
 * list their demo comments too — a thread nobody opened on this device
 * has nothing to moderate here.
 *
 * Firebase-ready: when Firestore is connected, swap the localStorage
 * read/write below for a `comments` collection with the same record
 * shape { id, thread, type, targetId, name, userId, body, status,
 * createdAt } and drop the seeded demo set (or keep it labelled).
 */

const STORAGE_KEY = 'libravault_comments_v1';
const MODERATION_KEY = 'libravault_comment_moderation_v1';
const THREADS_KEY = 'libravault_comment_threads_v1';
export const COMMENT_MAX_BODY = 800;
export const COMMENT_MAX_NAME = 60;

const DEMO_NAMES = [
  'Priya S.', 'Arjun M.', 'Sneha P.', 'Rahul D.', 'Ananya R.',
  'Koushik B.', 'Meera N.', 'Tanvir H.', 'Ishita C.', 'Devika L.'
];
const DEMO_BODIES = {
  blog: [
    'Really helpful guide — the reading-list idea sent me straight to the shelves. Thank you!',
    'I had never thought of searching the archive this way. Tried it and found a gem in minutes.',
    'Lovely write-up. Would love a follow-up post with more Bengali titles.',
    'Bookmarked this for the weekend. The step-by-step part made it so easy to follow.'
  ],
  item: [
    'Found this through LibraVault and finished it in two sittings. What a find!',
    'The scan quality is lovely for such an old edition. Reading it felt like holding the original.',
    'Came here from a recommendation and stayed for the whole thing. Highly recommended.',
    'A quiet classic. I keep returning to my favourite passages — bookmarked for re-reading.'
  ]
};

/** FNV-1a hash → unsigned int. Deterministic across sessions/devices. */
function hashString(str) {
  let h = 0x811c9dc5;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Small deterministic PRNG (mulberry32) seeded from the thread key. */
function rngFrom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Thread key for a blog post slug or an archive identifier. */
export function commentThreadKey(type, targetId) {
  const t = type === 'blog' ? 'blog' : 'item';
  return `${t}:${String(targetId || '').trim()}`;
}

function loadJson(key, fallback) {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || 'null');
    return raw && typeof raw === 'object' ? raw : fallback;
  } catch { return fallback; }
}

function saveJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { return false; }
}

/**
 * Remember that this thread exists (title + link) so the admin
 * moderation tab can list it. Called whenever a comment section opens.
 */
export function registerCommentThread({ type, targetId, title = '', href = '' } = {}) {
  const thread = commentThreadKey(type, targetId);
  if (!String(targetId || '').trim()) return thread;
  const threads = loadJson(THREADS_KEY, {});
  const prev = threads[thread] || {};
  threads[thread] = {
    thread,
    type: type === 'blog' ? 'blog' : 'item',
    targetId: String(targetId).trim(),
    title: String(title || prev.title || '').slice(0, 160),
    href: String(href || prev.href || ''),
    lastSeenAt: Date.now()
  };
  /* Keep the registry bounded — most recently seen 200 threads. */
  const entries = Object.values(threads)
    .sort((a, b) => (b.lastSeenAt || 0) - (a.lastSeenAt || 0)).slice(0, 200);
  saveJson(THREADS_KEY, Object.fromEntries(entries.map((e) => [e.thread, e])));
  return thread;
}

export function listCommentThreads() {
  return Object.values(loadJson(THREADS_KEY, {}))
    .sort((a, b) => (b.lastSeenAt || 0) - (a.lastSeenAt || 0));
}

/**
 * Seeded demo comments for a thread: always the same 3 comments for the
 * same thread, dates spread over the past ~6 months. Moderation
 * overrides (hidden/deleted by an admin on this device) are applied.
 */
export function seededComments(thread) {
  const key = String(thread || '').trim();
  if (!key || key.endsWith(':')) return [];
  const type = key.startsWith('blog:') ? 'blog' : 'item';
  const bodies = DEMO_BODIES[type];
  const rand = rngFrom(hashString(`libravault-comments:${key}`));
  const pick = (arr) => arr[Math.floor(rand() * arr.length) % arr.length];
  const overrides = loadJson(MODERATION_KEY, {});
  const usedNames = new Set();
  const comments = [];
  for (let i = 0; i < 3; i++) {
    let name = pick(DEMO_NAMES);
    let guard = 0;
    while (usedNames.has(name) && guard++ < 10) name = pick(DEMO_NAMES);
    usedNames.add(name);
    const id = `demo-c-${hashString(key).toString(36)}-${i}`;
    comments.push({
      id,
      thread: key,
      type,
      targetId: key.slice(type.length + 1),
      name,
      userId: null,
      body: pick(bodies),
      status: overrides[id] === 'hidden' ? 'hidden' : 'visible',
      deleted: overrides[id] === 'deleted',
      createdAt: Date.now() - (3 + Math.floor(rand() * 170)) * 86400000,
      demo: true
    });
  }
  return comments.sort((a, b) => b.createdAt - a.createdAt);
}

/** Comments written on this device for a thread, newest first. */
export function listLocalComments(thread) {
  const rows = loadJson(STORAGE_KEY, {})[String(thread || '')];
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((c) => c && c.id && c.body)
    .map((c) => ({ ...c, status: c.status === 'hidden' ? 'hidden' : 'visible', demo: false }))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

/**
 * All comments for a thread: this device's first, then demo seed.
 * Hidden/deleted are excluded unless `includeModerated` (admin view).
 */
export function listComments(thread, { includeModerated = false } = {}) {
  const all = [...listLocalComments(thread), ...seededComments(thread)];
  return includeModerated
    ? all.filter((c) => !c.deleted)
    : all.filter((c) => !c.deleted && c.status !== 'hidden');
}

export function commentCount(thread) {
  return listComments(thread).length;
}

/** True when this device's reader may delete the comment themselves. */
export function isOwnComment(comment, user = null) {
  if (!comment || comment.demo) return false;
  /* Guest comments belong to this device; account comments to the account. */
  return !comment.userId || comment.userId === user?.id;
}

/**
 * Add a comment from this device. Throws a friendly Error on invalid
 * input. `user` = logged-in user (optional); guests pass `name`.
 */
export function addComment({ type, targetId, title = '', href = '', body = '', name = '', user = null } = {}) {
  const thread = registerCommentThread({ type, targetId, title, href });
  if (!String(targetId || '').trim()) {
    throw new Error('This page could not be identified — please reload and try again.');
  }
  const cleanBody = String(body || '').trim().slice(0, COMMENT_MAX_BODY);
  if (cleanBody.length < 2) throw new Error('Please write a few words first.');
  const cleanName = String(user?.name || name || '').trim().slice(0, COMMENT_MAX_NAME);
  if (cleanName.length < 2) throw new Error('Please add your name, or log in to comment as yourself.');
  const comment = {
    id: `cm_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
    thread,
    type: type === 'blog' ? 'blog' : 'item',
    targetId: String(targetId).trim(),
    name: cleanName,
    userId: user?.id || null,
    body: cleanBody,
    status: 'visible',
    createdAt: Date.now(),
    demo: false
  };
  const map = loadJson(STORAGE_KEY, {});
  map[thread] = [comment, ...(Array.isArray(map[thread]) ? map[thread] : [])].slice(0, 200);
  if (!saveJson(STORAGE_KEY, map)) {
    throw new Error('Could not save your comment — browser storage is full or blocked.');
  }
  return comment;
}

/** Delete one of this device's own comments. Demo seed is admin-only. */
export function deleteOwnComment(thread, commentId, user = null) {
  const map = loadJson(STORAGE_KEY, {});
  const rows = Array.isArray(map[thread]) ? map[thread] : [];
  const target = rows.find((c) => c.id === commentId);
  if (!target || !isOwnComment(target, user)) return false;
  map[thread] = rows.filter((c) => c.id !== commentId);
  if (!map[thread].length) delete map[thread];
  return saveJson(STORAGE_KEY, map);
}

/**
 * Admin moderation: action = 'hide' | 'unhide' | 'delete'.
 * Works on local comments and seeded demo comments (via override map).
 * Caller must check the admin role — this layer only persists.
 */
export function moderateComment(thread, commentId, action) {
  if (!['hide', 'unhide', 'delete'].includes(action)) return false;
  if (String(commentId).startsWith('demo-c-')) {
    const overrides = loadJson(MODERATION_KEY, {});
    if (action === 'unhide') delete overrides[commentId];
    else overrides[commentId] = action === 'hide' ? 'hidden' : 'deleted';
    return saveJson(MODERATION_KEY, overrides);
  }
  const map = loadJson(STORAGE_KEY, {});
  const rows = Array.isArray(map[thread]) ? map[thread] : [];
  if (!rows.some((c) => c.id === commentId)) return false;
  if (action === 'delete') {
    map[thread] = rows.filter((c) => c.id !== commentId);
    if (!map[thread].length) delete map[thread];
  } else {
    map[thread] = rows.map((c) => (c.id === commentId
      ? { ...c, status: action === 'hide' ? 'hidden' : 'visible' }
      : c));
  }
  return saveJson(STORAGE_KEY, map);
}

/**
 * Every comment an admin can moderate on this device: local comments
 * from all threads + demo comments of threads opened here, newest
 * first, each with its thread title/link for context.
 */
export function listAllCommentsForAdmin() {
  const threads = new Map(listCommentThreads().map((t) => [t.thread, t]));
  const local = loadJson(STORAGE_KEY, {});
  for (const thread of Object.keys(local)) {
    if (!threads.has(thread)) {
      const [type, ...rest] = thread.split(':');
      threads.set(thread, { thread, type, targetId: rest.join(':'), title: '', href: '' });
    }
  }
  const rows = [];
  for (const meta of threads.values()) {
    for (const c of listComments(meta.thread, { includeModerated: true })) {
      rows.push({ ...c, threadTitle: meta.title || '', threadHref: meta.href || '' });
    }
  }
  return rows.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}
