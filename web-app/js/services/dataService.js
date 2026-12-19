/**
 * LibraVault data service — one API for every collection the site uses.
 *
 * Two backends, same API:
 *  - DEMO MODE (default, no Firebase config): everything lives in this
 *    browser's localStorage under `libravault_db_v1`, seeded on first
 *    use with demo users / products / blog posts / donations /
 *    transactions so the whole site (shop, blog, donate, admin, pro)
 *    can be explored immediately. Demo logins are shown on /login.
 *  - FIREBASE MODE (config pasted in js/config/firebase.js): the
 *    Firebase compat SDK is lazy-loaded from Google's CDN and the same
 *    functions read/write Firestore collections:
 *    users / products / posts / donations / transactions and the
 *    settings/site document. Auth then goes through Firebase Auth
 *    (see firebaseAuthSignup/Login/Logout below).
 *
 * If the Firebase SDK fails to load, we fall back to demo mode instead
 * of breaking the site; isDemoMode() then reports true.
 *
 * All functions except getSettings()/isDemoMode() return Promises.
 * getSettings() is synchronous (cached) because headers/footers need it
 * during render; saveSettings() updates the cache immediately and
 * persists async.
 *
 * SECURITY NOTE (payments): only Razorpay *Key IDs* (rzp_test_… /
 * rzp_live_…) ever belong in settings/frontend code. The Razorpay
 * *secret* key must NEVER be put in frontend code or settings — live
 * payments need a server that creates the order and verifies the
 * payment signature; the browser checkout alone is not proof of payment.
 */
import { FIREBASE_CONFIG, isFirebaseConfigured } from '../config/firebase.js?v=20261219e';

const DB_KEY = 'libravault_db_v1';
const SETTINGS_CACHE_KEY = 'libravault_settings_cache_v1';
const USERS_CACHE_KEY = 'libravault_users_cache_v1';
const LEGACY_USERS_KEY = 'libravault_auth_users_v1'; // v1.8.7 local accounts
const FIREBASE_SDK_VERSION = '10.12.2';

export const DEFAULT_SETTINGS = {
  siteName: 'LibraVault',
  safeMode: false,
  adultFilter: true,
  announcement: '',
  donationAmounts: [51, 101, 251, 501],
  razorpayKeyId: '', // legacy single key — still honoured as fallback
  razorpayMode: 'demo', // 'demo' | 'test' | 'live'
  razorpayTestKeyId: '',
  razorpayLiveKeyId: '',
  paymentMethods: { upi: true, card: true, netbanking: true, wallet: true, emi: false },
  currency: 'INR',
  proMonthly: 149,
  proYearly: 999,
  trialDays: 0, // free Pro trial days granted on signup (0 = no trial)
  proBenefits: { noCountdown: true, adFree: true }
};

/* ───────────────────────── small helpers ───────────────────────── */

const clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));
const now = () => Date.now();
const DAY = 86400000;

function uid(prefix) {
  try {
    const arr = new Uint8Array(8);
    crypto.getRandomValues(arr);
    return `${prefix}_${[...arr].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
  } catch {
    return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  }
}

function storageGet(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function storageSet(key, value) {
  try { localStorage.setItem(key, value); } catch {}
}

/**
 * Synchronous demo-password hash (FNV-1a stretched). Used ONLY to seed
 * demo accounts and verify them; real signups use salted SHA-256 in
 * authStore. Demo passwords are public by design (shown on /login).
 */
export function demoPasswordHash(salt, password) {
  let h1 = 0x811c9dc5; let h2 = 0x01000193;
  const str = `${salt}:${password}`;
  for (let round = 0; round < 1000; round++) {
    for (let i = 0; i < str.length; i++) {
      h1 = Math.imul(h1 ^ str.charCodeAt(i), 0x01000193) >>> 0;
      h2 = Math.imul(h2 + str.charCodeAt(i) + round, 0x85ebca6b) >>> 0;
    }
  }
  return `fnv:${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

/** Strip password material before a user record leaves this module. */
function publicUser(u) {
  if (!u) return null;
  const { salt, passwordHash, ...rest } = u;
  return clone(rest);
}

function mergeSettings(patch) {
  const merged = { ...clone(DEFAULT_SETTINGS), ...(patch || {}) };
  merged.paymentMethods = {
    ...DEFAULT_SETTINGS.paymentMethods,
    ...((patch && patch.paymentMethods) || {})
  };
  merged.proBenefits = {
    ...DEFAULT_SETTINGS.proBenefits,
    ...((patch && patch.proBenefits) || {})
  };
  merged.trialDays = Math.max(0, Number(merged.trialDays) || 0);
  if (!Array.isArray(merged.donationAmounts) || !merged.donationAmounts.length) {
    merged.donationAmounts = [...DEFAULT_SETTINGS.donationAmounts];
  }
  if (!['demo', 'test', 'live'].includes(merged.razorpayMode)) merged.razorpayMode = 'demo';
  if (!merged.currency) merged.currency = 'INR';
  return merged;
}

/* ───────────────────────── demo seed ───────────────────────── */

function seedDb() {
  const t = now();
  const demoUser = (id, name, email, role, password, extra = {}) => {
    const salt = `lv-seed-${id}`;
    return {
      id, name, email, role,
      proUntil: null,
      createdAt: t - 120 * DAY,
      lastLoginAt: null,
      salt,
      passwordHash: demoPasswordHash(salt, password),
      ...extra
    };
  };

  const users = [
    demoUser('u_admin', 'LibraVault Admin', 'admin@libravault.demo', 'admin', 'admin123',
      { createdAt: t - 180 * DAY }),
    demoUser('u_pro', 'Pro Reader', 'pro@libravault.demo', 'pro', 'pro123',
      { proUntil: t + 30 * DAY, createdAt: t - 90 * DAY }),
    demoUser('u_user', 'Demo User', 'user@libravault.demo', 'user', 'user123',
      { createdAt: t - 60 * DAY }),
    demoUser('u_priya', 'Priya Sharma', 'priya@example.com', 'pro', 'priya123',
      { proUntil: t + 90 * DAY, createdAt: t - 45 * DAY }),
    demoUser('u_arjun', 'Arjun Mehta', 'arjun@example.com', 'user', 'arjun123',
      { createdAt: t - 20 * DAY }),
    demoUser('u_sneha', 'Sneha Patel', 'sneha@example.com', 'user', 'sneha123',
      { proUntil: t - 10 * DAY, createdAt: t - 150 * DAY }) // expired pro
  ];

  // Carry over accounts created with the old local-only auth (v1.8.7)
  // so nobody loses their login when the demo DB is first seeded.
  try {
    const legacy = JSON.parse(storageGet(LEGACY_USERS_KEY) || '[]');
    if (Array.isArray(legacy)) {
      for (const u of legacy) {
        if (u && u.email && !users.some((x) => x.email === String(u.email).toLowerCase())) {
          users.push({
            id: u.id || uid('u'),
            name: u.name || 'Reader',
            email: String(u.email).toLowerCase(),
            role: u.role === 'admin' ? 'admin' : 'user',
            proUntil: null,
            createdAt: u.createdAt || t,
            lastLoginAt: u.lastLoginAt || null,
            salt: u.salt || '',
            passwordHash: u.passwordHash || ''
          });
        }
      }
    }
  } catch {}

  const products = [
    {
      id: 'p_philosophy_course', title: 'Class 12 Philosophy — Complete Course',
      desc: 'Every chapter explained in simple Bengali with truth tables, examples and exam-ready notes. Lifetime access with all future updates.',
      price: 499, mrp: 999, category: 'course',
      gradient: 'linear-gradient(135deg,#f59e0b,#ef4444)',
      features: ['40+ video lessons', 'Chapter-wise PDF notes', 'Previous-year questions solved', 'Lifetime access']
    },
    {
      id: 'p_exam_ebook', title: 'West Bengal Exam Guide 2026 (eBook)',
      desc: 'A practical, no-fluff guide to Madhyamik and HS preparation — study plans, answer-writing technique and revision checklists.',
      price: 199, mrp: 399, category: 'ebook',
      gradient: 'linear-gradient(135deg,#6366f1,#06b6d4)',
      features: ['220 pages, PDF + EPUB', '30-day revision plan', 'Answer-writing templates']
    },
    {
      id: 'p_logic_notes', title: 'Logic & Truth Functions — Handwritten Notes',
      desc: 'Dot, Vel, Horseshoe, Triplebar and Negation — symbol-by-symbol notes with worked truth tables for fast revision.',
      price: 99, mrp: 249, category: 'notes',
      gradient: 'linear-gradient(135deg,#10b981,#84cc16)',
      features: ['60 pages of notes', '50 practice questions', 'One-page symbol chart']
    },
    {
      id: 'p_science_course', title: 'Top 100 Science Questions — Video Course',
      desc: 'Why is the sky blue? Why are leaves green? One hundred everyday science questions answered in short, visual lessons.',
      price: 399, mrp: 799, category: 'course',
      gradient: 'linear-gradient(135deg,#ec4899,#8b5cf6)',
      features: ['100 short lessons', 'Bengali narration', 'Quiz after every lesson', 'Certificate on completion']
    },
    {
      id: 'p_story_ebook', title: 'Selected Bengali Stories — Collector eBook',
      desc: 'A hand-picked shelf of classic Bengali short stories, carefully typeset for comfortable reading on any device.',
      price: 149, mrp: 299, category: 'ebook',
      gradient: 'linear-gradient(135deg,#f97316,#eab308)',
      features: ['35 classic stories', 'Large-print friendly layout', 'Works offline']
    },
    {
      id: 'p_history_notes', title: 'Indian History Timeline — Revision Notes',
      desc: 'From Harappa to independence: maps, timelines and one-line facts that make history revision fast and sticky.',
      price: 129, mrp: 299, category: 'notes',
      gradient: 'linear-gradient(135deg,#0ea5e9,#2563eb)',
      features: ['Visual timelines', 'Map-based revision', 'MCQ practice set']
    }
  ];

  const posts = [
    {
      id: 'post_welcome', slug: 'welcome-to-libravault',
      title: 'Welcome to LibraVault — your library, beautifully kept',
      excerpt: 'Books, audiobooks, cinema and visual archives from the open web, gathered into one quiet personal shelf.',
      body: 'LibraVault began with a simple frustration: the Internet Archive holds millions of wonderful books, films and recordings, but finding and keeping track of them felt like work.\n\nSo we built a calmer front door — organised shelves, a glass player, bookmarks and history that remember where you left off, and a reading goal that keeps your streak alive.\n\nEverything here is free to explore. Create an account to sync your shelf, or go Pro to support the project and unlock member perks.',
      date: t - 30 * DAY, tag: 'Announcement',
      gradient: 'linear-gradient(135deg,#f59e0b,#ef4444)'
    },
    {
      id: 'post_archive_tips', slug: 'getting-the-most-from-the-internet-archive',
      title: 'Getting the most from the Internet Archive',
      excerpt: 'Licence filters, organised search and the download waiting room — small features that save real time.',
      body: 'The Internet Archive is a treasure house, but its own interface can feel like a warehouse. LibraVault organises it into shelves you can actually browse.\n\nUse the licence filter when you need material you can legally reuse — CC and CC0 items are marked right on the card. Organised search groups results by type, so a book never hides behind a film with the same name.\n\nAnd when you download, the waiting page prepares a direct link you can copy and share.',
      date: t - 24 * DAY, tag: 'Guide',
      gradient: 'linear-gradient(135deg,#6366f1,#06b6d4)'
    },
    {
      id: 'post_reading_habit', slug: 'build-a-daily-reading-habit',
      title: 'Build a daily reading habit that actually sticks',
      excerpt: 'Ten minutes a day beats a heroic Sunday. Here is the gentle system behind the LibraVault reading goal.',
      body: 'Most reading resolutions fail because they aim too high. Ten honest minutes a day is more than sixty hours a year — several full books.\n\nSet a small daily target, keep your current book one tap away, and let the streak do the motivating. Missing a day is fine; missing twice is how habits die.\n\nYour dashboard tracks minutes and streak automatically as you read and listen.',
      date: t - 18 * DAY, tag: 'Reading',
      gradient: 'linear-gradient(135deg,#10b981,#84cc16)'
    },
    {
      id: 'post_pro', slug: 'introducing-libravault-pro',
      title: 'Introducing LibraVault Pro',
      excerpt: 'Pro keeps LibraVault free for everyone — and gives members an ad-light, priority experience.',
      body: 'LibraVault is free, and it will stay free. Pro exists for readers who want to support the project and enjoy a smoother shelf: priority downloads, an ad-light experience and early access to new shelves.\n\nPro is ₹149 a month or ₹999 a year — less than one paperback. Every rupee goes into hosting, development and keeping the vault open.\n\nThank you for reading with us.',
      date: t - 12 * DAY, tag: 'Pro',
      gradient: 'linear-gradient(135deg,#ec4899,#8b5cf6)'
    },
    {
      id: 'post_classic_cinema', slug: 'classic-cinema-free-and-legal',
      title: 'Classic cinema, free and legal',
      excerpt: 'Chaplin, early Hitchcock and a century of public-domain film — where to start in the Cinema shelf.',
      body: 'A surprising amount of film history is in the public domain: Chaplin shorts, Buster Keaton features, early Hitchcock and thousands of newsreels and cartoons.\n\nThe Cinema shelf gathers them with a proper player, autoplay and licence badges so you always know what you can share.\n\nStart with the featured rail, then wander — that is what a vault is for.',
      date: t - 7 * DAY, tag: 'Cinema',
      gradient: 'linear-gradient(135deg,#0ea5e9,#2563eb)'
    },
    {
      id: 'post_community', slug: 'thank-you-to-our-supporters',
      title: 'Thank you to our supporters',
      excerpt: 'Donations keep the shelves open. A note of thanks — and where the money goes.',
      body: 'Every donation, from ₹51 upwards, goes directly to hosting, domain and development time. There are no investors and no data selling — readers keep this place alive.\n\nIf LibraVault has helped you find a book, finish a course or rediscover a film, consider a small donation or a Pro membership.\n\nWith gratitude, the LibraVault team.',
      date: t - 3 * DAY, tag: 'Community',
      gradient: 'linear-gradient(135deg,#f97316,#eab308)'
    }
  ];

  const donations = [
    { id: 'd_1', name: 'Priya Sharma', amount: 501, date: t - 2 * DAY, message: 'For keeping classic books free for everyone.' },
    { id: 'd_2', name: 'Arjun Mehta', amount: 101, date: t - 4 * DAY, message: 'Love the cinema shelf!' },
    { id: 'd_3', name: 'Anonymous', amount: 251, date: t - 6 * DAY, message: '' },
    { id: 'd_4', name: 'Sneha Patel', amount: 51, date: t - 9 * DAY, message: 'Small thanks for the exam notes.' },
    { id: 'd_5', name: 'Rahul Das', amount: 101, date: t - 13 * DAY, message: 'Keep going!' },
    { id: 'd_6', name: 'Anonymous', amount: 501, date: t - 17 * DAY, message: 'In memory of my grandfather, a librarian.' },
    { id: 'd_7', name: 'Kavita Roy', amount: 251, date: t - 21 * DAY, message: 'The audiobooks got me through my commute.' },
    { id: 'd_8', name: 'Imran Sheikh', amount: 51, date: t - 26 * DAY, message: '' }
  ];

  const transactions = [
    { id: 'txn_seed_1', type: 'pro', amount: 999, currency: 'INR', mode: 'demo', status: 'success', paymentId: 'demo_seedpro1', email: 'pro@libravault.demo', date: t - 30 * DAY },
    { id: 'txn_seed_2', type: 'pro', amount: 149, currency: 'INR', mode: 'demo', status: 'success', paymentId: 'demo_seedpro2', email: 'priya@example.com', date: t - 12 * DAY },
    { id: 'txn_seed_3', type: 'donation', amount: 501, currency: 'INR', mode: 'demo', status: 'success', paymentId: 'demo_seeddon1', email: 'priya@example.com', date: t - 2 * DAY },
    { id: 'txn_seed_4', type: 'product', amount: 499, currency: 'INR', mode: 'demo', status: 'success', paymentId: 'demo_seedprd1', email: 'arjun@example.com', date: t - 5 * DAY },
    { id: 'txn_seed_5', type: 'donation', amount: 101, currency: 'INR', mode: 'demo', status: 'success', paymentId: 'demo_seeddon2', email: 'arjun@example.com', date: t - 4 * DAY },
    { id: 'txn_seed_6', type: 'product', amount: 99, currency: 'INR', mode: 'demo', status: 'dismissed', paymentId: '', email: 'sneha@example.com', date: t - 8 * DAY }
  ];

  const plans = [
    {
      id: 'plan_monthly', name: 'Monthly', price: 149, currency: 'INR',
      durationDays: 30, interval: 'monthly', active: true, popular: false,
      benefits: ['No download countdown', 'Ad-free experience', 'Priority downloads', 'Pro badge on your profile']
    },
    {
      id: 'plan_yearly', name: 'Yearly', price: 999, currency: 'INR',
      durationDays: 365, interval: 'yearly', active: true, popular: true,
      benefits: ['No download countdown', 'Ad-free experience', 'Priority downloads', 'Pro badge on your profile', 'Best value — save 44% vs monthly']
    }
  ];

  // Seeded from the demo Pro users above (incl. one expired, Sneha).
  const subscriptions = [
    {
      id: 'sub_pro', userId: 'u_pro', email: 'pro@libravault.demo',
      planId: 'plan_monthly', planName: 'Monthly', amount: 149, currency: 'INR',
      status: 'active', mode: 'demo', paymentId: 'demo_seedpro1',
      startedAt: t - 30 * DAY, expiresAt: t + 30 * DAY, createdAt: t - 30 * DAY
    },
    {
      id: 'sub_priya', userId: 'u_priya', email: 'priya@example.com',
      planId: 'plan_yearly', planName: 'Yearly', amount: 999, currency: 'INR',
      status: 'active', mode: 'demo', paymentId: 'demo_seedpro2',
      startedAt: t - 275 * DAY, expiresAt: t + 90 * DAY, createdAt: t - 275 * DAY
    },
    {
      id: 'sub_sneha', userId: 'u_sneha', email: 'sneha@example.com',
      planId: 'plan_monthly', planName: 'Monthly', amount: 149, currency: 'INR',
      status: 'expired', mode: 'demo', paymentId: 'demo_seedpro3',
      startedAt: t - 40 * DAY, expiresAt: t - 10 * DAY, createdAt: t - 40 * DAY
    }
  ];

  return {
    version: 1,
    settings: clone(DEFAULT_SETTINGS),
    users, products, posts, donations, transactions, plans, subscriptions
  };
}

/* ───────────────────────── demo store ───────────────────────── */

let demoDb = null;

function loadDemoDb() {
  if (demoDb) return demoDb;
  let parsed = null;
  try { parsed = JSON.parse(storageGet(DB_KEY) || 'null'); } catch {}
  if (!parsed || typeof parsed !== 'object') {
    demoDb = seedDb();
    saveDemoDb();
    return demoDb;
  }
  const seed = seedDb();
  demoDb = {
    version: 1,
    settings: mergeSettings(parsed.settings),
    users: Array.isArray(parsed.users) ? parsed.users : seed.users,
    products: Array.isArray(parsed.products) ? parsed.products : seed.products,
    posts: Array.isArray(parsed.posts) ? parsed.posts : seed.posts,
    donations: Array.isArray(parsed.donations) ? parsed.donations : seed.donations,
    transactions: Array.isArray(parsed.transactions) ? parsed.transactions : seed.transactions,
    plans: Array.isArray(parsed.plans) ? parsed.plans : seed.plans,
    subscriptions: Array.isArray(parsed.subscriptions) ? parsed.subscriptions : seed.subscriptions
  };
  return demoDb;
}

function saveDemoDb() {
  if (demoDb) storageSet(DB_KEY, JSON.stringify(demoDb));
}

/* ───────────────────────── settings cache ───────────────────────── */

let settingsCache = (() => {
  if (!isFirebaseConfigured()) return mergeSettings(loadDemoDb().settings);
  try { return mergeSettings(JSON.parse(storageGet(SETTINGS_CACHE_KEY) || 'null')); }
  catch { return mergeSettings(null); }
})();

function setSettingsCache(settings) {
  settingsCache = mergeSettings(settings);
  storageSet(SETTINGS_CACHE_KEY, JSON.stringify(settingsCache));
  return clone(settingsCache);
}

/** Synchronous settings for render-time use. Always returns a copy. */
export function getSettings() {
  return clone(settingsCache);
}

/**
 * Persist a settings patch. Cache updates immediately (so the UI reacts
 * at once); the returned Promise resolves with the full settings once
 * the write lands (localStorage in demo mode, Firestore otherwise).
 */
export async function saveSettings(patch) {
  const next = setSettingsCache({ ...settingsCache, ...(patch || {}) });
  const fb = await ensureFirebase();
  if (fb) {
    await fb.db.collection('settings').doc('site').set(clone(next), { merge: true });
  } else {
    const db = loadDemoDb();
    db.settings = clone(next);
    saveDemoDb();
  }
  return clone(next);
}

/* ───────────────────────── firebase (lazy) ───────────────────────── */

let firebaseState = null; // { app, auth, db } once loaded
let firebasePromise = null;
let firebaseFailed = false;
let settingsRefreshed = false;

export function isDemoMode() {
  return !isFirebaseConfigured() || firebaseFailed;
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined') { reject(new Error('No DOM')); return; }
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded) { resolve(); return; }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => { script.dataset.loaded = '1'; resolve(); };
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(script);
  });
}

/**
 * Returns { app, auth, db } when Firebase is configured and loaded,
 * or null in demo mode / after a load failure (demo fallback).
 */
async function ensureFirebase() {
  if (!isFirebaseConfigured() || firebaseFailed) return null;
  if (firebaseState) return firebaseState;
  if (!firebasePromise) {
    firebasePromise = (async () => {
      const base = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}`;
      await loadScript(`${base}/firebase-app-compat.js`);
      await loadScript(`${base}/firebase-auth-compat.js`);
      await loadScript(`${base}/firebase-firestore-compat.js`);
      const fb = globalThis.firebase;
      if (!fb?.initializeApp) throw new Error('Firebase SDK did not initialise');
      const app = fb.apps?.length ? fb.app() : fb.initializeApp(FIREBASE_CONFIG);
      firebaseState = { app, auth: fb.auth(), db: fb.firestore() };
      refreshSettingsFromFirestore(firebaseState).catch(() => {});
      return firebaseState;
    })().catch((err) => {
      // Robust fallback: a blocked CDN / bad config must not break the
      // site — drop to demo mode and say so in the console.
      console.warn('[LibraVault] Firebase unavailable, using demo mode:', err?.message || err);
      firebaseFailed = true;
      firebasePromise = null;
      settingsCache = mergeSettings(loadDemoDb().settings);
      return null;
    });
  }
  return firebasePromise;
}

async function refreshSettingsFromFirestore(fb) {
  if (settingsRefreshed) return;
  settingsRefreshed = true;
  const snap = await fb.db.collection('settings').doc('site').get();
  if (snap.exists) setSettingsCache({ ...settingsCache, ...snap.data() });
}

/** Force a settings re-read (Firestore in live mode). Returns settings. */
export async function refreshSettings() {
  const fb = await ensureFirebase();
  if (fb) {
    settingsRefreshed = false;
    await refreshSettingsFromFirestore(fb);
  } else {
    settingsCache = mergeSettings(loadDemoDb().settings);
  }
  return getSettings();
}

/* ───────────────────────── users cache (sync UI) ───────────────────────── */

let usersCache = (() => {
  if (!isFirebaseConfigured()) return loadDemoDb().users.map(publicUser);
  try {
    const cached = JSON.parse(storageGet(USERS_CACHE_KEY) || '[]');
    return Array.isArray(cached) ? cached : [];
  } catch { return []; }
})();

function setUsersCache(users) {
  usersCache = (users || []).map(publicUser);
  storageSet(USERS_CACHE_KEY, JSON.stringify(usersCache));
  return clone(usersCache);
}

/** Synchronous snapshot of known users (public fields) for render code. */
export function getCachedUsers() {
  return clone(usersCache);
}

/* ───────────────────────── generic collection ops ───────────────────────── */

async function listCollection(name) {
  const fb = await ensureFirebase();
  if (fb) {
    const snap = await fb.db.collection(name).get();
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }
  return clone(loadDemoDb()[name] || []);
}

async function getDoc(name, id) {
  const fb = await ensureFirebase();
  if (fb) {
    const snap = await fb.db.collection(name).doc(id).get();
    return snap.exists ? { id: snap.id, ...snap.data() } : null;
  }
  return clone((loadDemoDb()[name] || []).find((x) => x.id === id) || null);
}

async function putDoc(name, item) {
  const fb = await ensureFirebase();
  if (fb) {
    const { id, ...data } = item;
    await fb.db.collection(name).doc(id).set(clone(data), { merge: true });
    return clone(item);
  }
  const db = loadDemoDb();
  const list = db[name] || (db[name] = []);
  const idx = list.findIndex((x) => x.id === item.id);
  if (idx >= 0) list[idx] = { ...list[idx], ...clone(item) };
  else list.push(clone(item));
  saveDemoDb();
  return clone(list.find((x) => x.id === item.id));
}

async function removeDoc(name, id) {
  const fb = await ensureFirebase();
  if (fb) {
    await fb.db.collection(name).doc(id).delete();
    return true;
  }
  const db = loadDemoDb();
  db[name] = (db[name] || []).filter((x) => x.id !== id);
  saveDemoDb();
  return true;
}

/* ───────────────────────── users ───────────────────────── */

export async function listUsers() {
  const users = await listCollection('users');
  const sorted = users.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  setUsersCache(sorted);
  return sorted.map(publicUser);
}

/** Insert a new user record (authStore signup). Returns public user. */
export async function createUser(user) {
  const record = {
    role: 'user', proUntil: null, createdAt: now(), lastLoginAt: null,
    ...clone(user || {}),
    id: user?.id || uid('u'),
    email: String(user?.email || '').trim().toLowerCase()
  };
  const saved = await putDoc('users', record);
  setUsersCache([...usersCache.filter((u) => u.id !== saved.id), saved]);
  return publicUser(saved);
}

/** Patch a user (upserts when the id is new). Returns public user. */
export async function updateUser(id, patch) {
  if (!id) throw new Error('updateUser: id is required');
  const existing = await getDoc('users', id);
  const saved = await putDoc('users', { ...(existing || { id }), ...clone(patch || {}), id });
  setUsersCache([...usersCache.filter((u) => u.id !== id), saved]);
  return publicUser(saved);
}

export async function deleteUser(id) {
  const ok = await removeDoc('users', id);
  setUsersCache(usersCache.filter((u) => u.id !== id));
  return ok;
}

/**
 * INTERNAL (authStore only): raw user incl. demo password hash, looked
 * up by email. Never render this — use listUsers() for UI.
 */
export async function getUserAuthByEmail(email) {
  const target = String(email || '').trim().toLowerCase();
  const fb = await ensureFirebase();
  if (fb) {
    const snap = await fb.db.collection('users').where('email', '==', target).limit(1).get();
    return snap.empty ? null : { id: snap.docs[0].id, ...snap.docs[0].data() };
  }
  return clone(loadDemoDb().users.find((u) => u.email === target) || null);
}

/* ───────────────────────── products ───────────────────────── */

export async function listProducts() {
  return listCollection('products');
}

export async function getProduct(id) {
  return getDoc('products', id);
}

/** Insert when p.id is missing, otherwise update. Returns the product. */
export async function saveProduct(p) {
  const product = { ...(clone(p) || {}), id: p?.id || uid('p') };
  return putDoc('products', product);
}

export async function deleteProduct(id) {
  return removeDoc('products', id);
}

/* ───────────────────────── blog posts ───────────────────────── */

export async function listPosts() {
  const posts = await listCollection('posts');
  return posts.sort((a, b) => (b.date || 0) - (a.date || 0));
}

export async function getPostBySlug(slug) {
  const fb = await ensureFirebase();
  if (fb) {
    const snap = await fb.db.collection('posts').where('slug', '==', slug).limit(1).get();
    return snap.empty ? null : { id: snap.docs[0].id, ...snap.docs[0].data() };
  }
  return clone(loadDemoDb().posts.find((p) => p.slug === slug) || null);
}

/** Insert when p.id is missing, otherwise update. Returns the post. */
export async function savePost(p) {
  const post = { date: now(), ...(clone(p) || {}), id: p?.id || uid('post') };
  if (!post.slug && post.title) {
    post.slug = String(post.title).toLowerCase().trim()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  return putDoc('posts', post);
}

export async function deletePost(id) {
  return removeDoc('posts', id);
}

/* ───────────────────────── donations ───────────────────────── */

export async function listDonations() {
  const donations = await listCollection('donations');
  return donations.sort((a, b) => (b.date || 0) - (a.date || 0));
}

export async function addDonation(d) {
  const donation = { date: now(), message: '', ...(clone(d) || {}), id: d?.id || uid('d') };
  donation.amount = Number(donation.amount) || 0;
  return putDoc('donations', donation);
}

/* ───────────────────────── transactions ───────────────────────── */
/**
 * Payment ledger. Every checkout attempt is recorded by paymentService
 * (status 'attempt' → 'success' | 'dismissed' | 'failed').
 * NOTE: a client-written ledger is a convenience record, not proof of
 * payment — live Razorpay payments must be verified server-side
 * (order creation + signature check with the secret key, which never
 * belongs in frontend code).
 */

export async function listTransactions() {
  const txns = await listCollection('transactions');
  return txns.sort((a, b) => (b.date || 0) - (a.date || 0));
}

export async function addTransaction(t) {
  const txn = {
    type: 'payment', currency: 'INR', mode: 'demo', status: 'attempt',
    paymentId: '', email: '', date: now(),
    ...(clone(t) || {}),
    id: t?.id || uid('txn')
  };
  txn.amount = Number(txn.amount) || 0;
  return putDoc('transactions', txn);
}

export async function updateTransaction(id, patch) {
  if (!id) throw new Error('updateTransaction: id is required');
  const existing = await getDoc('transactions', id);
  if (!existing) return null;
  return putDoc('transactions', { ...existing, ...clone(patch || {}), id });
}

/* ───────────────────────── plans & subscriptions ───────────────────────── */

export async function listPlans() {
  const plans = await listCollection('plans');
  return plans.sort((a, b) => (a.price || 0) - (b.price || 0));
}

/** Insert when p.id is missing, otherwise update. Returns the plan. */
export async function savePlan(p) {
  const plan = {
    currency: 'INR', durationDays: 30, benefits: [], active: true,
    ...(clone(p) || {}), id: p?.id || uid('plan')
  };
  plan.price = Number(plan.price) || 0;
  plan.durationDays = Number(plan.durationDays) || 30;
  if (!Array.isArray(plan.benefits)) plan.benefits = [];
  return putDoc('plans', plan);
}

export async function deletePlan(id) {
  return removeDoc('plans', id);
}

export async function listSubscriptions() {
  const subs = await listCollection('subscriptions');
  return subs.sort((a, b) => (b.createdAt || b.startedAt || 0) - (a.createdAt || a.startedAt || 0));
}

/** Insert when s.id is missing, otherwise update. Returns the subscription. */
export async function saveSubscription(s) {
  const sub = {
    status: 'active', currency: 'INR', mode: 'demo', paymentId: '',
    startedAt: now(), createdAt: now(),
    ...(clone(s) || {}), id: s?.id || uid('sub')
  };
  sub.amount = Number(sub.amount) || 0;
  return putDoc('subscriptions', sub);
}

export async function deleteSubscription(id) {
  return removeDoc('subscriptions', id);
}

/* ───────────────────────── stats ───────────────────────── */

export async function getStats() {
  const [users, products, posts, donations, plans, subscriptions] = await Promise.all([
    listUsers(), listProducts(), listPosts(), listDonations(), listPlans(), listSubscriptions()
  ]);
  const t = now();
  return {
    users: users.length,
    proUsers: users.filter((u) => u.role === 'pro' || (u.proUntil && u.proUntil > t)).length,
    donationsTotal: donations.reduce((sum, d) => sum + (Number(d.amount) || 0), 0),
    donationsCount: donations.length,
    products: products.length,
    posts: posts.length,
    plans: plans.length,
    subscriptions: subscriptions.length,
    activeSubscriptions: subscriptions.filter(
      (s) => s.status === 'active' && (!s.expiresAt || s.expiresAt > t)).length
  };
}

/* ───────────────────────── Firebase Auth bridge ───────────────────────── */
/**
 * These return null in demo mode (authStore then uses demo users), the
 * public user profile on success, and throw a friendly Error on real
 * auth failures (wrong password, email in use, …).
 */

function friendlyAuthError(err) {
  const code = err?.code || '';
  const map = {
    'auth/email-already-in-use': 'An account with this email already exists. Try logging in.',
    'auth/invalid-email': 'Please enter a valid email address.',
    'auth/weak-password': 'Password must be at least 6 characters.',
    'auth/user-not-found': 'No account with this email. Create one first.',
    'auth/wrong-password': 'Wrong password. Please try again.',
    'auth/invalid-credential': 'Wrong email or password. Please try again.',
    'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
    'auth/network-request-failed': 'Network problem. Check your connection and try again.'
  };
  return new Error(map[code] || err?.message || 'Authentication failed. Please try again.');
}

async function ensureProfile(fb, authUser, name) {
  const ref = fb.db.collection('users').doc(authUser.uid);
  const snap = await ref.get();
  if (snap.exists) {
    const profile = { id: snap.id, ...snap.data() };
    await ref.set({ lastLoginAt: now() }, { merge: true }).catch(() => {});
    return publicUser({ ...profile, lastLoginAt: now() });
  }
  // First account while the users collection is empty becomes admin.
  let role = 'user';
  try {
    const any = await fb.db.collection('users').limit(1).get();
    if (any.empty) role = 'admin';
  } catch {}
  const profile = {
    id: authUser.uid,
    name: name || authUser.displayName || 'Reader',
    email: String(authUser.email || '').toLowerCase(),
    role, proUntil: null, createdAt: now(), lastLoginAt: now()
  };
  const { id, ...data } = profile;
  await ref.set(data, { merge: true });
  return publicUser(profile);
}

export async function firebaseAuthSignup({ name, email, password }) {
  const fb = await ensureFirebase();
  if (!fb) return null;
  try {
    const cred = await fb.auth.createUserWithEmailAndPassword(email, password);
    if (name && cred.user.updateProfile) {
      await cred.user.updateProfile({ displayName: name }).catch(() => {});
    }
    return await ensureProfile(fb, cred.user, name);
  } catch (err) { throw friendlyAuthError(err); }
}

export async function firebaseAuthLogin({ email, password }) {
  const fb = await ensureFirebase();
  if (!fb) return null;
  try {
    const cred = await fb.auth.signInWithEmailAndPassword(email, password);
    return await ensureProfile(fb, cred.user);
  } catch (err) { throw friendlyAuthError(err); }
}

export async function firebaseAuthLogout() {
  const fb = await ensureFirebase();
  if (!fb) return false;
  await fb.auth.signOut().catch(() => {});
  return true;
}
