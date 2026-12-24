/**
 * LibraVault data service — one API for every collection the site uses.
 *
 * Two backends, same API:
 *  - DEMO MODE (no config, or Firebase unreachable/not set up yet —
 *    see connectionState): everything lives in this
 *    browser's localStorage under `libravault_db_v1`, seeded on first
 *    use with demo users / products / blog posts / donations /
 *    transactions so the whole site (shop, blog, donate, admin, pro)
 *    can be explored immediately. Demo logins are shown on /login.
 *  - FIREBASE MODE (config in js/config/firebase.js, project
 *    ebookmela-91093): the
 *    Firebase compat SDK is lazy-loaded from Google's CDN and the same
 *    functions read/write Firestore collections:
 *    users / products / posts / donations / transactions / plans /
 *    subscriptions / coupons / referrals and the settings/site
 *    document. Auth then goes through Firebase Auth
 *    (see firebaseAuthSignup/Login/Logout below).
 *
 * If the SDK fails to load, Firestore is not created, rules deny the
 * probe, Auth providers are off, or the browser is offline, we fall
 * back to demo mode instead of breaking the site; isDemoMode() then
 * reports true and connectionState carries the reason + console action.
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
import { FIREBASE_CONFIG, isFirebaseConfigured } from '../config/firebase.js?v=20261224b';
import { SAFE_MODE_DEFAULT, resolveSafeMode } from '../config/siteMode.js?v=20261224b';
import { sanitizeItemFilters } from './itemFilters.js?v=20261224b';

const DB_KEY = 'libravault_db_v1';
const SETTINGS_CACHE_KEY = 'libravault_settings_cache_v1';
const USERS_CACHE_KEY = 'libravault_users_cache_v1';
const LEGACY_USERS_KEY = 'libravault_auth_users_v1'; // v1.8.7 local accounts
const FIREBASE_SDK_VERSION = '10.12.2';

/**
 * Leaderboard points per activity type, earned once per type per day
 * (see recordActivity). Reading is worth most; a plain visit least.
 */
// quiz has no fixed value: its points are the day's best quiz score,
// passed as `points` to recordActivity and stored as extraPoints.
export const ACTIVITY_POINTS = { visit: 2, read: 10, play: 8, download: 6, quiz: 0 };

// Owner's Amazon Associates tracking ID (Store ID = Tracking ID).
// Default for every "Buy on Amazon" link; admin can override it in
// Admin → Settings → Amazon affiliate tag. Clearing the field (or an
// invalid stored value) restores this default.
export const DEFAULT_AMAZON_AFFILIATE_TAG = '228309-21';

export const DEFAULT_SETTINGS = {
  siteName: 'LibraVault',
  safeMode: SAFE_MODE_DEFAULT, // deployed default — see js/config/siteMode.js (one-line site-wide switch)
  // Adult-content mode (Full Mode): 'hide' | 'warning' | 'show'.
  // Default 'warning' — adult-tagged items show blurred with an 18+
  // badge and open behind a warning gate. Safe Mode always hides
  // adult items whatever this says. Shape + rules:
  // js/services/adultContent.js. Edited from the admin Developer tab.
  adultMode: 'warning',
  // Legacy boolean kept in sync with adultMode ('hide' -> true) for
  // older admin UI; adultMode is the source of truth.
  adultFilter: false,
  // Useless-item filters (manual blocklist / featured allowlist).
  // Shape + rules: js/services/itemFilters.js. Stored as the
  // `filters` field of Firestore settings/site; edited from the
  // admin Developer tab. Empty lists + minDownloads 0 = no manual
  // filtering (the automatic mediatype/adult/zero-file guards in
  // archiveApi still apply).
  filters: { blockIdentifiers: [], blockCollections: [], featuredIdentifiers: [], minDownloads: 0 },
  announcement: '',
  amazonAffiliateTag: DEFAULT_AMAZON_AFFILIATE_TAG, // Amazon Associates tag for "Buy on Amazon" (admin-editable)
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
  referralBonusDays: 7, // bonus Pro days for BOTH referrer + referred signup (0 = off)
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
  // Item filters always leave here in the exact sanitized shape, so
  // getSettings().filters is safe to consume without re-checking.
  merged.filters = sanitizeItemFilters(merged.filters);
  merged.trialDays = Math.max(0, Number(merged.trialDays) || 0);
  merged.referralBonusDays = Math.max(0, Math.floor(Number(merged.referralBonusDays) || 0));
  if (!Array.isArray(merged.donationAmounts) || !merged.donationAmounts.length) {
    merged.donationAmounts = [...DEFAULT_SETTINGS.donationAmounts];
  }
  // Affiliate tag is interpolated into an Amazon URL — keep only the
  // characters a real Associates tag uses, anything else means "no tag".
  merged.amazonAffiliateTag = /^[A-Za-z0-9._-]{1,64}$/.test(String(merged.amazonAffiliateTag || '').trim())
    ? String(merged.amazonAffiliateTag).trim() : DEFAULT_AMAZON_AFFILIATE_TAG;
  if (!['demo', 'test', 'live'].includes(merged.razorpayMode)) merged.razorpayMode = 'demo';
  // Adult mode: only the three known values survive (default
  // 'warning'); the legacy boolean mirrors it.
  if (!['hide', 'warning', 'show'].includes(merged.adultMode)) merged.adultMode = 'warning';
  merged.adultFilter = merged.adultMode === 'hide';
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
      { createdAt: t - 180 * DAY, referralCode: 'LVADMIN' }),
    demoUser('u_pro', 'Pro Reader', 'pro@libravault.demo', 'pro', 'pro123',
      { proUntil: t + 30 * DAY, createdAt: t - 90 * DAY, referralCode: 'LVPRO' }),
    demoUser('u_user', 'Demo User', 'user@libravault.demo', 'user', 'user123',
      { createdAt: t - 60 * DAY, referralCode: 'LVREADER' }),
    demoUser('u_priya', 'Priya Sharma', 'priya@example.com', 'pro', 'priya123',
      { proUntil: t + 90 * DAY, createdAt: t - 45 * DAY, referralCode: 'LVPRIYA' }),
    demoUser('u_arjun', 'Arjun Mehta', 'arjun@example.com', 'user', 'arjun123',
      { createdAt: t - 20 * DAY, referralCode: 'LVARJUN', referredBy: 'u_priya', referredByCode: 'LVPRIYA' }),
    demoUser('u_sneha', 'Sneha Patel', 'sneha@example.com', 'user', 'sneha123',
      { proUntil: t - 10 * DAY, createdAt: t - 150 * DAY, referralCode: 'LVSNEHA',
        referredBy: 'u_user', referredByCode: 'LVREADER' }) // expired pro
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

  // Demo reading activity (streaks + leaderboard): one record per user
  // per local day. Seeded with believable streaks so /leaderboard and
  // the dashboard flame have something to show before real use; the
  // signed-in reader's own days are added by recordActivity() below.
  const dayKey = (ts) => {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const activity = [];
  const seedActivity = (userId, name, streak, { activeToday = true, olderDays = 4 } = {}) => {
    const combos = [
      ['visit', 'read'], ['visit', 'read', 'play'], ['visit', 'play'],
      ['visit', 'read', 'download'], ['visit', 'read', 'play', 'download']
    ];
    const startOffset = activeToday ? 0 : 1;
    // Current streak run, then a gap day, then some older active days
    // (so total points / longest streak differ from the current run).
    const offsets = [];
    for (let i = 0; i < streak; i++) offsets.push(startOffset + i);
    for (let i = 0; i < olderDays; i++) offsets.push(startOffset + streak + 1 + i * 2);
    offsets.forEach((offset, i) => {
      const types = combos[(i + userId.length) % combos.length];
      const date = dayKey(t - offset * DAY);
      activity.push({
        id: `act_${userId}_${date}`, userId, name, date, types,
        count: types.length,
        points: types.reduce((sum, type) => sum + (ACTIVITY_POINTS[type] || 0), 0),
        updatedAt: t - offset * DAY
      });
    });
  };
  seedActivity('u_priya', 'Priya Sharma', 12);
  seedActivity('u_pro', 'Pro Reader', 8);
  seedActivity('u_arjun', 'Arjun Mehta', 5);
  seedActivity('u_admin', 'LibraVault Admin', 4);
  seedActivity('u_sneha', 'Sneha Patel', 3, { activeToday: false });
  seedActivity('u_user', 'Demo User', 2);

  // Demo coupons (admin CRUD in Admin → Coupons). WELCOME10 is the one
  // hinted at checkout in demo mode; OLD5 is expired on purpose so the
  // expiry validation can be seen working.
  const coupons = [
    {
      id: 'cpn_welcome10', code: 'WELCOME10', type: 'percent', value: 10,
      active: true, expiresAt: t + 90 * DAY, usageLimit: 100, usedCount: 3,
      createdAt: t - 30 * DAY
    },
    {
      id: 'cpn_reader20', code: 'READER20', type: 'percent', value: 20,
      active: true, expiresAt: t + 60 * DAY, usageLimit: 50, usedCount: 1,
      createdAt: t - 14 * DAY
    },
    {
      id: 'cpn_flat50', code: 'FLAT50', type: 'flat', value: 50,
      active: true, expiresAt: null, usageLimit: null, usedCount: 0,
      createdAt: t - 7 * DAY
    },
    {
      id: 'cpn_old5', code: 'OLD5', type: 'percent', value: 5,
      active: true, expiresAt: t - 1 * DAY, usageLimit: null, usedCount: 12,
      createdAt: t - 120 * DAY
    }
  ];

  // Demo referrals matching the seeded users' referredBy fields, so the
  // demo user's dashboard referral list is not empty.
  const referrals = [
    {
      id: 'ref_seed_1', referrerId: 'u_priya', referrerEmail: 'priya@example.com',
      referredUserId: 'u_arjun', referredName: 'Arjun Mehta',
      referredEmail: 'arjun@example.com', code: 'LVPRIYA',
      bonusDays: 7, status: 'rewarded', createdAt: t - 20 * DAY
    },
    {
      id: 'ref_seed_2', referrerId: 'u_user', referrerEmail: 'user@libravault.demo',
      referredUserId: 'u_sneha', referredName: 'Sneha Patel',
      referredEmail: 'sneha@example.com', code: 'LVREADER',
      bonusDays: 7, status: 'rewarded', createdAt: t - 150 * DAY
    }
  ];

  return {
    version: 1,
    settings: clone(DEFAULT_SETTINGS),
    users, products, posts, donations, transactions, plans, subscriptions, activity,
    coupons, referrals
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
    subscriptions: Array.isArray(parsed.subscriptions) ? parsed.subscriptions : seed.subscriptions,
    // Pre-streak DBs have no activity key — seed it so the leaderboard
    // is populated on upgrade instead of starting empty.
    activity: Array.isArray(parsed.activity) ? parsed.activity : seed.activity,
    // v1.9.1: DBs seeded before coupons/referrals existed get the demo
    // seed; an admin who deletes every coupon keeps the empty list.
    coupons: Array.isArray(parsed.coupons) ? parsed.coupons : seed.coupons,
    referrals: Array.isArray(parsed.referrals) ? parsed.referrals : seed.referrals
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
  const settings = clone(settingsCache);
  // Deployed Safe Mode switch (js/config/siteMode.js) is a floor: when
  // SAFE_MODE_DEFAULT is true every visitor gets Safe Mode, whatever
  // safeMode value is stored in this browser / Firestore. The stored
  // value itself is left untouched, so flipping the constant back to
  // false + deploy restores the previous per-browser/Firebase choice.
  settings.safeMode = resolveSafeMode(settings.safeMode);
  return settings;
}

/**
 * Persist a settings patch. Cache updates immediately (so the UI reacts
 * at once); the returned Promise resolves with the full settings once
 * the write lands (localStorage in demo mode, Firestore otherwise).
 */
export async function saveSettings(patch) {
  const cleanPatch = { ...(patch || {}) };
  // While Safe Mode is forced by the deployed switch, ignore safeMode
  // writes: admin saves echo the floored getSettings() value back, and
  // persisting that echo would lose the pre-forced stored choice.
  if (SAFE_MODE_DEFAULT === true) delete cleanPatch.safeMode;
  // Adult mode <-> legacy adultFilter sync. Admin saves send the full
  // settings object, so compare against the cache to see which field
  // the admin actually changed: a changed adultMode (Developer tab)
  // wins and re-derives adultFilter; a changed adultFilter (older
  // Site Mode toggle) maps ON -> 'hide', OFF -> 'warning'.
  if (['hide', 'warning', 'show'].includes(cleanPatch.adultMode)
      && cleanPatch.adultMode !== settingsCache.adultMode) {
    cleanPatch.adultFilter = cleanPatch.adultMode === 'hide';
  } else if (typeof cleanPatch.adultFilter === 'boolean'
      && cleanPatch.adultFilter !== settingsCache.adultFilter) {
    cleanPatch.adultMode = cleanPatch.adultFilter ? 'hide' : 'warning';
  }
  const next = setSettingsCache({ ...settingsCache, ...cleanPatch });
  const fb = await ensureFirebase();
  if (fb) {
    try {
      await fb.db.collection('settings').doc('site').set(clone(next), { merge: true });
    } catch (err) {
      if (!isBackendUnavailable(err)) throw err; // e.g. non-admin: surface it
      markFirebaseFallback(err, 'firestore');
      const db = loadDemoDb();
      db.settings = clone(next);
      saveDemoDb();
    }
  } else {
    const db = loadDemoDb();
    db.settings = clone(next);
    saveDemoDb();
  }
  // markFirebaseFallback() reloads settingsCache from the demo DB,
  // which would clobber the patch just saved above (admin saves
  // appeared to revert until reload in demo/fallback mode). `next`
  // is the authoritative merged settings — re-apply it to the cache.
  setSettingsCache(next);
  return clone(next);
}

/* ───────────────────────── firebase (lazy) ───────────────────────── */

let firebaseState = null; // { app, auth, db } once loaded + probed OK
let firebasePromise = null;
let firebaseFailed = false;
let settingsRefreshed = false;

/**
 * Live connection status for the admin overview / diagnostics.
 * status: 'demo' (no config) | 'connecting' | 'connected' |
 *         'fallback' (config present but Firebase unusable — the site
 *         is running on local demo data instead of breaking).
 * `reason` says what went wrong in plain words; `action` (alias
 * `whatToEnable`) says exactly what to switch on in Firebase Console.
 * Read it via getConnectionState() (copy) or import { connectionState }
 * (live object, mutated in place as the state changes).
 */
export const connectionState = {
  status: isFirebaseConfigured() ? 'connecting' : 'demo',
  mode: isFirebaseConfigured() ? 'firebase' : 'demo',
  configured: isFirebaseConfigured(),
  connected: false,
  demo: !isFirebaseConfigured(),
  projectId: FIREBASE_CONFIG.projectId || '',
  reason: isFirebaseConfigured() ? 'Firebase config found — checking connection…' : 'No Firebase config — running on local demo data.',
  action: isFirebaseConfigured() ? '' : 'Add the Firebase web config in js/config/firebase.js.',
  whatToEnable: '',
  code: '',
  analytics: FIREBASE_CONFIG.measurementId ? 'pending' : 'off',
  checkedAt: null
};
connectionState.whatToEnable = connectionState.action;

export function getConnectionState() {
  return { ...connectionState };
}

function setConnectionState(patch) {
  Object.assign(connectionState, patch);
  connectionState.whatToEnable = connectionState.action || '';
  connectionState.demo = connectionState.status !== 'connected';
  connectionState.mode = connectionState.status === 'connected' ? 'firebase' : 'demo';
  return getConnectionState();
}

/** Plain-words reason + console action for a Firebase failure. */
function describeFirebaseError(err, stage = 'firestore') {
  const code = String(err?.code || '');
  const msg = String(err?.message || err || '');
  if (stage === 'sdk') {
    return { code: code || 'sdk-load-failed',
      reason: 'The Firebase SDK could not be loaded (offline or CDN blocked). The site is using local demo data instead.',
      action: 'Check the internet connection, then reload the page.' };
  }
  if (code === 'auth/operation-not-allowed' || code === 'auth/configuration-not-found') {
    return { code, reason: 'Firebase Authentication is not enabled yet (or the sign-in provider is off), so real accounts cannot be created. The site is using local demo accounts instead.',
      action: 'Firebase Console → Build → Authentication → Get started → Sign-in method → enable Email/Password AND Google.' };
  }
  if (code === 'auth/unauthorized-domain') {
    return { code, reason: 'This domain is not in Firebase Auth authorized domains, so Google sign-in is blocked. The site is using local demo accounts instead.',
      action: 'Firebase Console → Authentication → Settings → Authorized domains → add ebookmela.co.in, www.ebookmela.co.in and libravault.pages.dev.' };
  }
  if (code === 'permission-denied' || /PERMISSION_DENIED|Missing or insufficient permissions/i.test(msg)) {
    return { code: code || 'permission-denied', reason: 'Firestore refused the connection probe — the database may not be created yet, or its security rules do not allow the public settings read. The site is using local demo data instead.',
      action: 'Firebase Console → Build → Firestore Database → Create database (Production mode), then Firestore → Rules → paste the rules from js/config/firebase.js and Publish.' };
  }
  if (code === 'not-found' || code === 'failed-precondition' || /has not been used|not enabled|does not exist/i.test(msg)) {
    return { code: code || 'not-found', reason: 'The Firestore database does not exist yet for this project. The site is using local demo data instead.',
      action: 'Firebase Console → Build → Firestore Database → Create database (Production mode), then paste the rules from js/config/firebase.js.' };
  }
  if (code === 'unavailable' || code === 'deadline-exceeded' || code === 'auth/network-request-failed' || /network|offline|timed out|Failed to load/i.test(msg)) {
    return { code: code || 'unavailable', reason: stage === 'sdk'
        ? 'The Firebase SDK could not be loaded (offline or CDN blocked). The site is using local demo data instead.'
        : 'Firebase could not be reached (offline or service unavailable). The site is using local demo data instead.',
      action: 'Check the internet connection, then reload. If it persists, confirm Firestore + Authentication are enabled in Firebase Console.' };
  }
  return { code, reason: `Firebase is unavailable (${msg || 'unknown error'}). The site is using local demo data instead.`,
    action: 'Firebase Console → enable Authentication (Email/Password + Google), create Firestore, and publish the rules from js/config/firebase.js.' };
}

/** Errors that mean "backend unusable" (vs. a normal authz refusal). */
function isBackendUnavailable(err) {
  const code = String(err?.code || '');
  return ['unavailable', 'deadline-exceeded', 'not-found', 'failed-precondition',
    'auth/network-request-failed', 'auth/operation-not-allowed',
    'auth/configuration-not-found', 'auth/unauthorized-domain'].includes(code) ||
    /network|offline|timed out/i.test(String(err?.message || ''));
}

/**
 * Drop to local demo mode for the rest of this page session (a reload
 * retries Firebase). Never throws — the site must keep working.
 */
function markFirebaseFallback(err, stage = 'firestore') {
  const info = describeFirebaseError(err, stage);
  firebaseFailed = true;
  firebaseState = null;
  firebasePromise = null;
  setConnectionState({
    status: 'fallback', connected: false, code: info.code,
    reason: info.reason, action: info.action, checkedAt: now()
  });
  try { settingsCache = mergeSettings(loadDemoDb().settings); } catch {}
  try { usersCache = loadDemoDb().users.map(publicUser); } catch {}
  console.warn('[LibraVault] Firebase unavailable, using demo mode:', info.reason);
  return null;
}

export function isDemoMode() {
  return !isFirebaseConfigured() || firebaseFailed;
}

/** Probe (or re-check) the Firebase connection; resolves with the state. */
export async function probeFirebaseConnection() {
  await ensureFirebase();
  return getConnectionState();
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

function withTimeout(promise, ms, label) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => {
        const err = new Error(`${label} timed out`);
        err.code = 'deadline-exceeded';
        reject(err);
      }, ms);
    })
  ]).finally(() => clearTimeout(timer));
}

/**
 * Optional Analytics: only when a measurementId is configured AND the
 * browser supports it. Any failure is swallowed — Analytics must
 * never break Auth/Firestore or the page.
 */
async function initAnalyticsGuarded(fb, app, base) {
  if (!FIREBASE_CONFIG.measurementId) { setConnectionState({ analytics: 'off' }); return; }
  try {
    await loadScript(`${base}/firebase-analytics-compat.js`);
    const supported = typeof fb.analytics?.isSupported === 'function'
      ? await fb.analytics.isSupported().catch(() => false) : false;
    if (!supported) { setConnectionState({ analytics: 'unsupported' }); return; }
    fb.analytics(app);
    setConnectionState({ analytics: 'on' });
  } catch {
    setConnectionState({ analytics: 'unsupported' });
  }
}

/**
 * Returns { app, auth, db } when Firebase is configured, the compat
 * SDK (app + auth + firestore) loaded, and a Firestore probe read
 * succeeded — or null in demo mode / on any failure (demo fallback,
 * see connectionState for the reason). The probe reads settings/site,
 * which the published rules allow publicly; if Firestore is not
 * created yet or rules deny it, we fall back instead of crashing.
 */
async function ensureFirebase() {
  if (!isFirebaseConfigured() || firebaseFailed) return null;
  if (firebaseState) return firebaseState;
  if (!firebasePromise) {
    firebasePromise = (async () => {
      const base = `https://www.gstatic.com/firebasejs/${FIREBASE_SDK_VERSION}`;
      try {
        await loadScript(`${base}/firebase-app-compat.js`);
        // Auth + Firestore both only need the app namespace above,
        // so they download/parse in parallel, not one after another.
        await Promise.all([
          loadScript(`${base}/firebase-auth-compat.js`),
          loadScript(`${base}/firebase-firestore-compat.js`)
        ]);
      } catch (err) {
        return markFirebaseFallback(err, 'sdk');
      }
      const fb = globalThis.firebase;
      if (!fb?.initializeApp || !fb.auth || !fb.firestore) {
        return markFirebaseFallback(new Error('Firebase SDK did not initialise'), 'sdk');
      }
      const app = fb.apps?.length ? fb.app() : fb.initializeApp(FIREBASE_CONFIG);
      const state = { app, auth: fb.auth(), db: fb.firestore() };
      // Probe: proves Firestore exists + rules allow the public read.
      const snap = await withTimeout(
        state.db.collection('settings').doc('site').get(), 8000, 'Firestore probe');
      firebaseState = state;
      settingsRefreshed = true;
      if (snap?.exists) setSettingsCache({ ...settingsCache, ...snap.data() });
      setConnectionState({
        status: 'connected', connected: true, code: '', checkedAt: now(),
        reason: `Connected to Firebase project ${FIREBASE_CONFIG.projectId} (Auth + Firestore).`,
        action: ''
      });
      // GA4 owned by js/services/analytics.js (lazy gtag, DNT/consent/bot
      // guarded) — Firebase Analytics compat disabled to avoid double count.
      setConnectionState({ analytics: FIREBASE_CONFIG.measurementId ? 'on' : 'off' });
      return firebaseState;
    })().catch((err) => markFirebaseFallback(err, 'firestore'));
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
    try {
      await refreshSettingsFromFirestore(fb);
    } catch (err) {
      if (isBackendUnavailable(err) || err?.code === 'permission-denied') {
        markFirebaseFallback(err, 'firestore');
      }
    }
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

// Warm-up: probe Firebase so isDemoMode() and connectionState
// reflect reality (connected vs demo fallback) before the admin
// overview / auth pages need them — but NOT during first paint.
// The compat SDK (app+auth+firestore+analytics) is the heaviest,
// most legacy JS on the page and a guest reading the home page
// needs none of it, so the probe waits for browser idle or the
// first interaction, whichever comes first. Anything that truly
// needs Firebase sooner (login, admin, a collection read, a
// signed-in activity write) calls ensureFirebase() itself and
// starts the same single-flight load immediately. Fire-and-forget
// — ensureFirebase never rejects.
if (isFirebaseConfigured() && typeof window !== 'undefined') {
  let warmed = false;
  const warm = () => {
    if (warmed) return;
    warmed = true;
    ensureFirebase().catch(() => {});
  };
  window.addEventListener('pointerdown', warm, { once: true, passive: true });
  window.addEventListener('keydown', warm, { once: true });
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(warm, { timeout: 3500 });
  } else {
    setTimeout(warm, 2500);
  }
}

/* ───────────────────────── generic collection ops ───────────────────────── */

// Public collections (rules allow anyone to read): a permission-denied
// here means Firestore/rules are not set up yet → demo fallback.
// Private collections (users/donations/transactions/subscriptions/
// referrals): permission-denied is the rules working as intended for
// guests/non-admins → return empty, stay connected, never leak demo rows.
const PUBLIC_COLLECTIONS = new Set(['products', 'posts', 'plans', 'settings', 'coupons', 'activity']);

function demoList(name) { return clone(loadDemoDb()[name] || []); }
function demoGet(name, id) {
  return clone((loadDemoDb()[name] || []).find((x) => x.id === id) || null);
}

async function listCollection(name) {
  const fb = await ensureFirebase();
  if (fb) {
    try {
      const snap = await fb.db.collection(name).get();
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch (err) {
      if (isBackendUnavailable(err) ||
          (err?.code === 'permission-denied' && PUBLIC_COLLECTIONS.has(name))) {
        markFirebaseFallback(err, 'firestore');
        return demoList(name);
      }
      if (err?.code === 'permission-denied') return [];
      throw err;
    }
  }
  return demoList(name);
}

async function getDoc(name, id) {
  const fb = await ensureFirebase();
  if (fb) {
    try {
      const snap = await fb.db.collection(name).doc(id).get();
      return snap.exists ? { id: snap.id, ...snap.data() } : null;
    } catch (err) {
      if (isBackendUnavailable(err) ||
          (err?.code === 'permission-denied' && PUBLIC_COLLECTIONS.has(name))) {
        markFirebaseFallback(err, 'firestore');
        return demoGet(name, id);
      }
      if (err?.code === 'permission-denied') return null;
      throw err;
    }
  }
  return demoGet(name, id);
}

async function putDoc(name, item) {
  const fb = await ensureFirebase();
  if (fb) {
    const { id, ...data } = item;
    try {
      await fb.db.collection(name).doc(id).set(clone(data), { merge: true });
      return clone(item);
    } catch (err) {
      // Backend gone (offline / not created): keep working locally.
      // Permission-denied is a real authz refusal — surface it so the
      // admin UI can toast instead of faking a successful save.
      if (!isBackendUnavailable(err)) throw err;
      markFirebaseFallback(err, 'firestore');
    }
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
    try {
      await fb.db.collection(name).doc(id).delete();
      return true;
    } catch (err) {
      if (!isBackendUnavailable(err)) throw err;
      markFirebaseFallback(err, 'firestore');
    }
  }
  const db = loadDemoDb();
  db[name] = (db[name] || []).filter((x) => x.id !== id);
  saveDemoDb();
  return true;
}

/* ───────────────────────── users ───────────────────────── */

export async function listUsers() {
  const users = await listCollection('users');
  // Firebase + rules: only admins may list users. A denied list comes
  // back empty — keep the cached snapshot instead of wiping it (that
  // would log the current user out on refresh).
  if (!isDemoMode() && users.length === 0 && usersCache.length > 0) {
    return clone(usersCache);
  }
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
  // Every account gets a stable referral code from day one.
  if (!record.referralCode) record.referralCode = derivedReferralCode(record);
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
    try {
      const snap = await fb.db.collection('users').where('email', '==', target).limit(1).get();
      return snap.empty ? null : { id: snap.docs[0].id, ...snap.docs[0].data() };
    } catch (err) {
      if (isBackendUnavailable(err)) {
        markFirebaseFallback(err, 'firestore');
      } else if (err?.code !== 'permission-denied') throw err;
      else return null; // rules: guests cannot query users — expected
    }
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
    try {
      const snap = await fb.db.collection('posts').where('slug', '==', slug).limit(1).get();
      return snap.empty ? null : { id: snap.docs[0].id, ...snap.docs[0].data() };
    } catch (err) {
      if (!isBackendUnavailable(err) && err?.code !== 'permission-denied') throw err;
      markFirebaseFallback(err, 'firestore');
    }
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

/* ───────────────────────── coupons ───────────────────────── */
/**
 * Discount coupons, managed in Admin → Coupons and applied at Pro /
 * product / donation checkout. Shape:
 *   { id, code, type: 'percent'|'flat', value, active,
 *     expiresAt: ms|null, usageLimit: number|null, usedCount, createdAt }
 * paymentService re-validates the code at charge time (never trusts a
 * discount computed by the page), records couponCode / discount /
 * originalAmount on the transaction, and calls redeemCoupon() only
 * after a successful payment. NOTE: usedCount is a client-side counter
 * in both backends — a live store should enforce limits server-side
 * (Firestore transaction / Cloud Function) to close the race.
 */

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

/** Codes are case-insensitive; stored/compared upper-case, no spaces. */
export function normalizeCouponCode(code) {
  return String(code || '').trim().toUpperCase().replace(/\s+/g, '');
}

const COUPON_CODE_RE = /^[A-Z0-9][A-Z0-9-]{2,23}$/;

/**
 * Pure discount math. Percent is capped at 100, flat at the amount, so
 * the total never goes below zero (a 100%-off checkout is free and
 * paymentService records it without opening a gateway).
 */
export function computeCouponDiscount(coupon, amount) {
  const originalAmount = Math.max(0, round2(amount));
  const value = Math.max(0, Number(coupon?.value) || 0);
  let discount = 0;
  if (coupon?.type === 'percent') discount = originalAmount * Math.min(100, value) / 100;
  else if (coupon?.type === 'flat') discount = Math.min(value, originalAmount);
  discount = Math.min(originalAmount, round2(discount));
  return { originalAmount, discount, total: round2(originalAmount - discount) };
}

/** 'active' | 'inactive' | 'expired' | 'exhausted' for a coupon record. */
export function couponStatus(coupon, at = now()) {
  if (!coupon || coupon.active === false) return 'inactive';
  if (coupon.expiresAt && Number(coupon.expiresAt) <= at) return 'expired';
  if (coupon.usageLimit != null && Number(coupon.usageLimit) > 0 &&
      (Number(coupon.usedCount) || 0) >= Number(coupon.usageLimit)) return 'exhausted';
  return 'active';
}

export async function listCoupons() {
  const coupons = await listCollection('coupons');
  return coupons.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export async function getCouponByCode(code) {
  const target = normalizeCouponCode(code);
  if (!target) return null;
  const coupons = await listCoupons();
  return coupons.find((c) => normalizeCouponCode(c.code) === target) || null;
}

/**
 * Validate a code against an amount. Resolves (never throws for a bad
 * code) with { ok, code, coupon?, originalAmount, discount, total,
 * reason?, message? } — reason: 'invalid_code' | 'not_found' |
 * 'inactive' | 'expired' | 'limit_reached' | 'invalid_amount'.
 */
export async function validateCoupon(code, amount) {
  const clean = normalizeCouponCode(code);
  const originalAmount = Math.max(0, round2(amount));
  const fail = (reason, message) => ({
    ok: false, code: clean, originalAmount, discount: 0, total: originalAmount, reason, message
  });
  if (!COUPON_CODE_RE.test(clean)) {
    return fail('invalid_code', 'Enter a valid coupon code.');
  }
  if (!(originalAmount > 0)) {
    return fail('invalid_amount', 'Add an amount first, then apply the coupon.');
  }
  const coupon = await getCouponByCode(clean);
  if (!coupon) return fail('not_found', `Coupon “${clean}” was not found. Check the code and try again.`);
  const status = couponStatus(coupon);
  if (status === 'inactive') return fail('inactive', `Coupon “${clean}” is not active right now.`);
  if (status === 'expired') return fail('expired', `Coupon “${clean}” has expired.`);
  if (status === 'exhausted') return fail('limit_reached', `Coupon “${clean}” has reached its usage limit.`);
  const { discount, total } = computeCouponDiscount(coupon, originalAmount);
  if (!(discount > 0)) return fail('invalid_amount', `Coupon “${clean}” gives no discount on this amount.`);
  return { ok: true, code: clean, coupon, originalAmount, discount, total };
}

/** Insert when c.id is missing, otherwise update. Code must be unique. */
export async function saveCoupon(c) {
  const code = normalizeCouponCode(c?.code);
  if (!COUPON_CODE_RE.test(code)) {
    throw new Error('Coupon code must be 3–24 letters, numbers or dashes (e.g. WELCOME10).');
  }
  const type = c?.type === 'flat' ? 'flat' : 'percent';
  const value = round2(c?.value);
  if (!(value > 0)) throw new Error('Discount value must be greater than zero.');
  if (type === 'percent' && value > 100) throw new Error('Percent discount cannot be more than 100%.');
  const existing = c?.id ? await getDoc('coupons', c.id) : null;
  const clash = (await listCoupons()).find(
    (x) => normalizeCouponCode(x.code) === code && x.id !== (c?.id || ''));
  if (clash) throw new Error(`Coupon code “${code}” already exists. Edit that coupon instead.`);
  const expiresAt = c?.expiresAt ? Number(c.expiresAt) || null : null;
  const usageLimit = c?.usageLimit == null || c?.usageLimit === ''
    ? null : Math.max(1, Math.floor(Number(c.usageLimit) || 0)) || null;
  return putDoc('coupons', {
    ...(existing || {}),
    id: c?.id || uid('cpn'),
    code, type, value,
    active: c?.active !== false,
    expiresAt,
    usageLimit,
    usedCount: Math.max(0, Math.floor(Number(c?.usedCount ?? existing?.usedCount) || 0)),
    createdAt: existing?.createdAt || c?.createdAt || now()
  });
}

export async function deleteCoupon(id) {
  return removeDoc('coupons', id);
}

/**
 * Count one successful redemption. Re-checks status first; throws when
 * the coupon stopped being valid between apply and payment.
 */
export async function redeemCoupon(code) {
  const coupon = await getCouponByCode(code);
  if (!coupon) throw new Error(`Coupon “${normalizeCouponCode(code)}” was not found.`);
  const status = couponStatus(coupon);
  if (status !== 'active') {
    throw new Error(`Coupon “${coupon.code}” is ${status === 'exhausted' ? 'fully used' : status}.`);
  }
  return putDoc('coupons', {
    ...coupon, usedCount: (Number(coupon.usedCount) || 0) + 1
  });
}

/* ───────────────────────── referrals ───────────────────────── */
/**
 * Every user has a referral code; sharing /signup?ref=CODE and a new
 * account signing up through it grants BOTH sides
 * settings.referralBonusDays of Pro (extending any current Pro), and
 * records a row in the `referrals` collection:
 *   { id, referrerId, referrerEmail, referredUserId, referredName,
 *     referredEmail, code, bonusDays, status, createdAt }
 * Self-referral and a second referral for the same account are
 * rejected. NOTE: like coupons, granting is client-side in demo /
 * Firebase-ready mode — a live deployment should move applyReferral
 * behind a server/Cloud Function so bonuses cannot be forged.
 */

export function normalizeReferralCode(code) {
  return String(code || '').trim().toUpperCase().replace(/\s+/g, '');
}

const REFERRAL_CODE_RE = /^[A-Z0-9][A-Z0-9-]{2,23}$/;

/**
 * Stable code derived from the account id+email, so accounts created
 * before referrals existed (or in Firebase) still have a working code
 * before anything is persisted. Stored referralCode wins when present.
 */
export function derivedReferralCode(user) {
  const seed = `${user?.id || ''}:${String(user?.email || '').toLowerCase()}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 0x01000193) >>> 0;
  }
  return `LV${h.toString(36).toUpperCase().padStart(6, '0').slice(-6)}`;
}

/** The code to show/share for a user (stored, else derived). */
export function referralCodeForUser(user) {
  return normalizeReferralCode(user?.referralCode) || derivedReferralCode(user);
}

export function buildReferralLink(code, origin = '') {
  const base = String(origin || '').replace(/\/+$/, '');
  return `${base}/signup?ref=${encodeURIComponent(normalizeReferralCode(code))}`;
}

/**
 * Make sure the user's code is persisted (dashboard share box), fixing
 * the rare derived-code collision with a numeric suffix. Returns code.
 */
export async function ensureReferralCode(user) {
  if (!user?.id) return referralCodeForUser(user);
  if (normalizeReferralCode(user.referralCode)) return normalizeReferralCode(user.referralCode);
  let code = derivedReferralCode(user);
  try {
    const users = await listUsers();
    // The passed snapshot may predate the stored code — never overwrite it.
    const stored = normalizeReferralCode(users.find((u) => u.id === user.id)?.referralCode);
    if (stored) return stored;
    const taken = new Set(users.filter((u) => u.id !== user.id).map(referralCodeForUser));
    let n = 2;
    while (taken.has(code)) code = `${derivedReferralCode(user)}${n++}`;
    await updateUser(user.id, { referralCode: code });
  } catch { /* derived code still works for lookup; persist is best-effort */ }
  return code;
}

/** Find the account a referral code belongs to (stored or derived). */
export async function findReferrerByCode(code) {
  const target = normalizeReferralCode(code);
  if (!REFERRAL_CODE_RE.test(target)) return null;
  const fb = await ensureFirebase();
  if (fb) {
    try {
      const snap = await fb.db.collection('users')
        .where('referralCode', '==', target).limit(1).get();
      return snap.empty ? null : publicUser({ id: snap.docs[0].id, ...snap.docs[0].data() });
    } catch (err) {
      if (isBackendUnavailable(err)) markFirebaseFallback(err, 'firestore');
      else return null; // rules deny user queries for non-admins: no bonus, no crash
    }
  }
  const users = await listUsers();
  return users.find((u) => referralCodeForUser(u) === target) || null;
}

export async function listReferrals() {
  const referrals = await listCollection('referrals');
  return referrals.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export async function listReferralsForUser(userId) {
  const fb = await ensureFirebase();
  if (fb) {
    try {
      const snap = await fb.db.collection('referrals')
        .where('referrerId', '==', userId).get();
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    } catch (err) {
      if (isBackendUnavailable(err)) markFirebaseFallback(err, 'firestore');
      else if (err?.code === 'permission-denied') return [];
      else throw err;
    }
  }
  const referrals = await listReferrals();
  return referrals.filter((r) => String(r.referrerId) === String(userId));
}

/** Extend (or start) Pro by `days`; admins keep their admin role. */
async function grantProDays(user, days) {
  const base = Math.max(now(), Number(user?.proUntil) || 0);
  const proUntil = days > 0 ? base + days * DAY : (Number(user?.proUntil) || null);
  const role = user?.role === 'admin' ? 'admin' : (days > 0 ? 'pro' : (user?.role || 'user'));
  return updateUser(user.id, { role, proUntil });
}

/**
 * Apply a referral code to a just-created account. Resolves with
 * { ok, code, bonusDays, referrer?, referral?, newUserProUntil?,
 *   referrerProUntil?, reason?, message? } — reason: 'invalid_code' |
 * 'not_found' | 'self_referral' | 'already_referred'. A bad code never
 * blocks signup; the caller just shows the message.
 */
export async function applyReferral({ code, newUser } = {}) {
  const clean = normalizeReferralCode(code);
  const fail = (reason, message) => ({ ok: false, code: clean, bonusDays: 0, reason, message });
  if (!newUser?.id) return fail('invalid_code', 'Referral needs a new account first.');
  if (!REFERRAL_CODE_RE.test(clean)) return fail('invalid_code', 'That referral code does not look valid.');
  const referrer = await findReferrerByCode(clean);
  if (!referrer) return fail('not_found', `Referral code “${clean}” was not found — no bonus applied.`);
  if (String(referrer.id) === String(newUser.id) ||
      String(referrer.email || '').toLowerCase() === String(newUser.email || '').toLowerCase()) {
    return fail('self_referral', 'You cannot refer yourself — no bonus applied.');
  }
  const existing = await listReferrals();
  if (newUser.referredBy || existing.some((r) => String(r.referredUserId) === String(newUser.id))) {
    return fail('already_referred', 'This account already used a referral code.');
  }
  const bonusDays = Math.max(0, Math.floor(Number(getSettings().referralBonusDays) || 0));
  const referral = await putDoc('referrals', {
    id: uid('ref'),
    referrerId: referrer.id,
    referrerEmail: referrer.email || '',
    referredUserId: newUser.id,
    referredName: newUser.name || '',
    referredEmail: newUser.email || '',
    code: clean,
    bonusDays,
    status: bonusDays > 0 ? 'rewarded' : 'recorded',
    createdAt: now()
  });
  // Mark the new account first so a retry cannot double-grant, then
  // grant both sides (extending any trial/current Pro).
  const marked = await updateUser(newUser.id, {
    referredBy: referrer.id, referredByCode: clean
  });
  let newUserProUntil = marked.proUntil || null;
  let referrerProUntil = referrer.proUntil || null;
  if (bonusDays > 0) {
    const grantedNew = await grantProDays(marked, bonusDays);
    newUserProUntil = grantedNew.proUntil || null;
    const grantedReferrer = await grantProDays(referrer, bonusDays);
    referrerProUntil = grantedReferrer.proUntil || null;
  }
  return {
    ok: true, code: clean, bonusDays, referrer, referral,
    newUserProUntil, referrerProUntil
  };
}


/* ───────────────────────── reading activity ───────────────────────── */
/**
 * Daily activity for streaks + leaderboard. One record per user per
 * local day: { id, userId, name, date: 'YYYY-MM-DD', types, count,
 * points, updatedAt }. Points are recomputed from the day's type set,
 * so repeating an action the same day never farms extra points.
 * Demo mode: localStorage DB (seeded demo readers included).
 * Firebase mode: the Firestore `activity` collection, same shape.
 */

export async function listActivity() {
  const rows = await listCollection('activity');
  return rows.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}

/**
 * Record one activity type ('visit' | 'read' | 'play' | 'download')
 * for a user today (local date). Returns the day's record, or null
 * when userId/type are missing or unknown.
 */
export async function recordActivity({ userId, name, type, points = 0 } = {}) {
  if (!userId || !(type in ACTIVITY_POINTS)) return null;
  const d = new Date();
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const id = `act_${userId}_${date}`;
  const existing = await getDoc('activity', id);
  const types = [...new Set([...(existing?.types || []), type])];
  // Quiz bonus: keep only the day's BEST score (retries can improve it,
  // never stack it), capped at the quiz maximum of 75.
  const extraPoints = type === 'quiz'
    ? Math.max(Number(existing?.extraPoints) || 0,
        Math.min(75, Math.max(0, Math.floor(Number(points) || 0))))
    : (Number(existing?.extraPoints) || 0);
  return putDoc('activity', {
    id,
    userId,
    name: name || existing?.name || 'Reader',
    date,
    types,
    count: (existing?.count || 0) + 1,
    extraPoints,
    points: types.reduce((sum, t) => sum + (ACTIVITY_POINTS[t] || 0), 0) + extraPoints,
    updatedAt: now()
  });
}

/* ───────────────────────── stats ───────────────────────── */

export async function getStats() {
  const [users, products, posts, donations, plans, subscriptions, coupons, referrals] =
    await Promise.all([
      listUsers(), listProducts(), listPosts(), listDonations(), listPlans(),
      listSubscriptions(), listCoupons(), listReferrals()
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
      (s) => s.status === 'active' && (!s.expiresAt || s.expiresAt > t)).length,
    coupons: coupons.length,
    activeCoupons: coupons.filter((c) => couponStatus(c, t) === 'active').length,
    referrals: referrals.length
  };
}

/* ───────────────────────── download analytics (local) ───────────────────────── */
/**
 * Real download events from THIS browser, kept in their own
 * localStorage key so they work in both demo and Firebase mode and
 * survive demo-DB reseeds. The download waiting page records one
 * event when a download actually starts (auto-redirect, "Download
 * now", or the direct archive.org link) — never on a mere button
 * click that may still be cancelled during the countdown.
 * The Admin → Analytics tab merges these real events into its
 * (otherwise demo) charts. Capped at the newest 500 events.
 */
const ANALYTICS_KEY = 'libravault_analytics_v1';
const ANALYTICS_CAP = 500;

function loadDownloadEvents() {
  try {
    const parsed = JSON.parse(storageGet(ANALYTICS_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((e) => e && Number.isFinite(e.at)) : [];
  } catch { return []; }
}

/** Record one started download. Synchronous; never throws. */
export function recordDownloadEvent({ identifier = '', title = '', fileName = '', size = 0 } = {}) {
  try {
    const events = loadDownloadEvents();
    events.push({
      id: uid('dl'),
      identifier: String(identifier || '').slice(0, 200),
      title: String(title || fileName || identifier || 'Download').slice(0, 200),
      fileName: String(fileName || '').slice(0, 200),
      size: Number(size) || 0,
      at: now()
    });
    storageSet(ANALYTICS_KEY, JSON.stringify(events.slice(-ANALYTICS_CAP)));
    return true;
  } catch { return false; }
}

/** All locally recorded download events, newest first. Synchronous. */
export function listDownloadEvents() {
  return clone(loadDownloadEvents().sort((a, b) => b.at - a.at));
}

/** Forget this browser's recorded download events (Admin → Analytics). */
export function clearDownloadEvents() {
  try { localStorage.removeItem(ANALYTICS_KEY); } catch {}
  return true;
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
    'auth/network-request-failed': 'Network problem. Check your connection and try again.',
    'auth/popup-closed-by-user': 'Google sign-in was closed before finishing. Please try again.',
    'auth/popup-blocked': 'Your browser blocked the Google sign-in popup. Allow popups for this site and try again.',
    'auth/cancelled-popup-request': 'Google sign-in was interrupted. Please try again.',
    'auth/account-exists-with-different-credential': 'An account with this email already exists with a different sign-in method. Log in with your password instead.',
    'auth/operation-not-allowed': 'This sign-in method is not enabled yet. Enable Email/Password and Google in Firebase Console → Authentication → Sign-in method.',
    'auth/configuration-not-found': 'Firebase Authentication is not set up yet. Firebase Console → Authentication → Get started, then enable Email/Password and Google.',
    'auth/unauthorized-domain': 'This domain is not authorized for sign-in yet. Add it in Firebase Console → Authentication → Settings → Authorized domains.'
  };
  return new Error(map[code] || err?.message || 'Authentication failed. Please try again.');
}

/**
 * Seed the default catalogue once, when the first admin claims the
 * project, so a fresh Firestore does not leave shop/blog/pro empty.
 * Best-effort per collection — never blocks signup.
 */
async function seedDefaultsIfEmpty(fb) {
  const seed = seedDb();
  const jobs = [
    ['settings', 'site', clone(DEFAULT_SETTINGS)],
    ...seed.products.map((x) => ['products', x.id, x]),
    ...seed.posts.map((x) => ['posts', x.id, x]),
    ...seed.plans.map((x) => ['plans', x.id, x])
  ];
  const empty = {};
  for (const name of ['products', 'posts', 'plans']) {
    try {
      empty[name] = (await fb.db.collection(name).limit(1).get()).empty;
    } catch { empty[name] = false; }
  }
  await Promise.allSettled(jobs.map(async ([name, id, data]) => {
    if (name !== 'settings' && !empty[name]) return;
    const { id: _drop, ...rest } = data;
    const ref = fb.db.collection(name).doc(id);
    if (name === 'settings' && (await ref.get()).exists) return;
    await ref.set(clone(rest), { merge: true });
  }));
}

async function ensureProfile(fb, authUser, name, provider = 'password') {
  const ref = fb.db.collection('users').doc(authUser.uid);
  const snap = await ref.get();
  if (snap.exists) {
    const profile = { id: snap.id, ...snap.data() };
    const patch = { lastLoginAt: now(), provider };
    if (authUser.photoURL) patch.avatarUrl = authUser.photoURL;
    await ref.set(patch, { merge: true }).catch(() => {});
    return publicUser({ ...profile, ...patch });
  }
  // First real account becomes admin. The old "users collection empty?"
  // check cannot work under secure rules (only admins may list users,
  // so the query is denied and everyone stayed 'user'). Instead the
  // first account claims the public meta/bootstrap marker: creating it
  // succeeds exactly once (later writes are updates, admin-only), and
  // the users create rule only allows role 'admin' for that claimant.
  let role = 'user';
  let claimedBootstrap = false;
  try {
    const bootRef = fb.db.collection('meta').doc('bootstrap');
    const boot = await bootRef.get();
    if (!boot.exists) {
      // Legacy guard: if users are readable and already exist, this is
      // not the first account — seal the marker without granting admin.
      let legacyUsers = false;
      try {
        legacyUsers = !(await fb.db.collection('users').limit(1).get()).empty;
      } catch {}
      if (legacyUsers) {
        await bootRef.set({
          adminClaimed: true, adminUid: '', claimedAt: now(), legacy: true
        }).catch(() => {});
      } else {
        try {
          await bootRef.set({
            adminClaimed: true, adminUid: authUser.uid, claimedAt: now()
          });
          role = 'admin';
          claimedBootstrap = true;
        } catch { /* lost the race / rules not published: stay 'user' */ }
      }
    }
  } catch {}
  const profile = {
    id: authUser.uid,
    name: name || authUser.displayName || 'Reader',
    email: String(authUser.email || '').toLowerCase(),
    role, proUntil: null, createdAt: now(), lastLoginAt: now(),
    provider, avatarUrl: authUser.photoURL || ''
  };
  profile.referralCode = derivedReferralCode(profile);
  const { id, ...data } = profile;
  await ref.set(data, { merge: true });
  if (claimedBootstrap) seedDefaultsIfEmpty(fb).catch(() => {});
  return publicUser(profile);
}

/**
 * Auth/profile failures that mean "backend not set up / unreachable"
 * fall back to a local demo account (return null → authStore demo
 * path) instead of dead-ending the user. Real credential errors
 * (wrong password, email in use, …) still throw friendly messages.
 */
function authFallbackOrThrow(err) {
  const code = String(err?.code || '');
  if (isBackendUnavailable(err) || code === 'permission-denied' ||
      code === 'auth/internal-error' || code === 'auth/api-key-not-valid.-please-pass-a-valid-api-key.') {
    return markFirebaseFallback(err, code.startsWith('auth/') ? 'auth' : 'firestore');
  }
  throw friendlyAuthError(err);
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
  } catch (err) { return authFallbackOrThrow(err); }
}

export async function firebaseAuthLogin({ email, password }) {
  const fb = await ensureFirebase();
  if (!fb) return null;
  try {
    const cred = await fb.auth.signInWithEmailAndPassword(email, password);
    return await ensureProfile(fb, cred.user);
  } catch (err) { return authFallbackOrThrow(err); }
}

export async function firebaseAuthLogout() {
  const fb = await ensureFirebase();
  if (!fb) return false;
  await fb.auth.signOut().catch(() => {});
  return true;
}

/**
 * Google sign-in via Firebase Auth (GoogleAuthProvider popup).
 * Returns null in demo mode / SDK-load fallback (authStore then offers
 * the clearly-labelled demo Google account), the public profile on
 * success, and throws a friendly Error on real failures. Requires
 * Google enabled in Firebase Console → Authentication → Sign-in method.
 */
export async function firebaseAuthGoogle() {
  const fb = await ensureFirebase();
  if (!fb) return null;
  try {
    const provider = new globalThis.firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await fb.auth.signInWithPopup(provider);
    return await ensureProfile(fb, cred.user, cred.user.displayName, 'google');
  } catch (err) { return authFallbackOrThrow(err); }
}
