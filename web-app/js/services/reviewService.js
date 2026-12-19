/**
 * LibraVault reader reviews — local/demo data layer.
 *
 * Reviews a reader writes are stored only in this browser
 * (localStorage `libravault_reviews_v1`, keyed by archive identifier).
 * Each item also gets a small set of SEEDED DEMO reviews that are
 * deterministic per identifier (same item → same demo reviews on every
 * visit/device) and are always labelled "Demo" in the UI — they are
 * sample content for the demo build, never presented as real readers.
 *
 * Firebase-ready: when Firestore is connected, swap the localStorage
 * read/write below for a `reviews` collection with the same record
 * shape { id, identifier, name, userId, rating, title, body, createdAt }
 * and drop the seeded demo set (or keep it clearly labelled).
 */

const STORAGE_KEY = 'libravault_reviews_v1';
export const REVIEW_MAX_BODY = 1200;
export const REVIEW_MAX_TITLE = 90;
export const REVIEW_MAX_NAME = 60;

const DEMO_NAMES = [
  'Priya S.', 'Arjun M.', 'Sneha P.', 'Rahul D.', 'Ananya R.',
  'Koushik B.', 'Meera N.', 'Tanvir H.', 'Ishita C.', 'Devika L.'
];
const DEMO_TITLES = [
  'A quiet classic', 'Worth your evening', 'Beautifully preserved',
  'Slow start, strong finish', 'Re-reading it already',
  'Clear scan, lovely edition', 'A shelf essential'
];
const DEMO_BODIES = [
  'The opening chapters pull you in gently, and by the middle I could not put it down. A wonderful find in the archive.',
  'Read it over two evenings. The language is of its time, but the ideas still feel fresh and human.',
  'A calm, thoughtful work. I bookmarked several passages to return to — perfect for slow reading.',
  'Not the fastest-paced book, yet every chapter earns its place. The ending stayed with me for days.',
  'I came for curiosity and stayed for the writing. New readers may want the plain-text view for easy searching.',
  'Charming and surprisingly modern in places. A great pick if you enjoy classic literature in small sittings.'
];

/** FNV-1a hash → unsigned int. Deterministic across sessions/devices. */
export function hashString(str) {
  let h = 0x811c9dc5;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Small deterministic PRNG (mulberry32) seeded from the identifier. */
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

/**
 * Seeded demo reviews for an item: always the same 3 reviews for the
 * same identifier, ratings weighted 3–5 stars, dates spread over the
 * past ~10 months (relative to a fixed epoch offset so they are stable).
 */
export function seededReviews(identifier) {
  const id = String(identifier || '').trim();
  if (!id) return [];
  const rand = rngFrom(hashString(`libravault-reviews:${id}`));
  const pick = (arr) => arr[Math.floor(rand() * arr.length) % arr.length];
  const usedNames = new Set();
  const reviews = [];
  for (let i = 0; i < 3; i++) {
    let name = pick(DEMO_NAMES);
    let guard = 0;
    while (usedNames.has(name) && guard++ < 10) name = pick(DEMO_NAMES);
    usedNames.add(name);
    const rating = [5, 5, 4, 4, 4, 3][Math.floor(rand() * 6) % 6];
    reviews.push({
      id: `demo-${hashString(id).toString(36)}-${i}`,
      identifier: id,
      name,
      userId: null,
      rating,
      title: pick(DEMO_TITLES),
      body: pick(DEMO_BODIES),
      // Fixed offsets (days ago) — stable, never "in the future".
      createdAt: Date.now() - (14 + Math.floor(rand() * 280)) * 86400000,
      demo: true
    });
  }
  return reviews.sort((a, b) => b.createdAt - a.createdAt);
}

function loadLocal() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch { return {}; }
}

function saveLocal(map) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(map)); return true; }
  catch { return false; }
}

/** Reviews written on this device for an item, newest first. */
export function listLocalReviews(identifier) {
  const rows = loadLocal()[String(identifier || '')];
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((r) => r && r.id && Number(r.rating) >= 1)
    .map((r) => ({ ...r, rating: Math.min(5, Math.max(1, Math.round(Number(r.rating)))), demo: false }))
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

/** All reviews shown for an item: this device's first, then demo seed. */
export function listReviews(identifier) {
  return [...listLocalReviews(identifier), ...seededReviews(identifier)];
}

/** { count, average (1 decimal), distribution: {5:n,…,1:n} } */
export function reviewSummary(reviews) {
  const rows = Array.isArray(reviews) ? reviews : [];
  const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let total = 0;
  for (const r of rows) {
    const rating = Math.min(5, Math.max(1, Math.round(Number(r.rating) || 0)));
    if (!rating) continue;
    distribution[rating] += 1;
    total += rating;
  }
  const count = Object.values(distribution).reduce((a, b) => a + b, 0);
  return {
    count,
    average: count ? Math.round((total / count) * 10) / 10 : 0,
    distribution
  };
}

/**
 * Add a review from this device. Throws a friendly Error on invalid
 * input. `user` = logged-in user (optional); guests pass `name`.
 */
export function addReview({ identifier, rating, title = '', body = '', name = '', user = null } = {}) {
  const id = String(identifier || '').trim();
  if (!id) throw new Error('This work could not be identified — please reload the page.');
  const stars = Math.round(Number(rating));
  if (!(stars >= 1 && stars <= 5)) throw new Error('Please choose a star rating (1–5).');
  const cleanBody = String(body || '').trim().slice(0, REVIEW_MAX_BODY);
  if (cleanBody.length < 3) throw new Error('Please write a few words about this work.');
  const cleanName = String(user?.name || name || '').trim().slice(0, REVIEW_MAX_NAME);
  if (cleanName.length < 2) throw new Error('Please add your name, or log in to review as yourself.');
  const review = {
    id: `rv_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
    identifier: id,
    name: cleanName,
    userId: user?.id || null,
    rating: stars,
    title: String(title || '').trim().slice(0, REVIEW_MAX_TITLE),
    body: cleanBody,
    createdAt: Date.now(),
    demo: false
  };
  const map = loadLocal();
  map[id] = [review, ...(Array.isArray(map[id]) ? map[id] : [])].slice(0, 100);
  if (!saveLocal(map)) {
    throw new Error('Could not save your review — browser storage is full or blocked.');
  }
  return review;
}

/** Delete one of this device's own reviews. Demo seed cannot be deleted. */
export function deleteLocalReview(identifier, reviewId) {
  const id = String(identifier || '');
  const map = loadLocal();
  if (!Array.isArray(map[id])) return false;
  const before = map[id].length;
  map[id] = map[id].filter((r) => r.id !== reviewId);
  const removed = map[id].length !== before;
  if (!map[id].length) delete map[id];
  return removed && saveLocal(map);
}
