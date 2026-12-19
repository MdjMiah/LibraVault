/**
 * LibraVault commerce + engagement store (specialist C).
 *
 * Wishlist, price alerts, Gift Pro codes, newsletter subscribers and
 * daily-quiz results. Demo/local-first like the rest of the app: one
 * localStorage key on this device, no backend yet. When Firebase is
 * configured these collections should move to Firestore (wishlist /
 * priceAlerts / gifts / subscribers / quizResults) with the same record
 * shapes — gift redemption and newsletter sending MUST then be
 * server-side (a client-only gift code is only as trustworthy as the
 * browser holding it; that is fine for demo, not for live money).
 *
 * Pure helpers (email validation, quiz seed/scoring, gift-code format)
 * are exported for node logic tests; storage is read through
 * globalThis.localStorage each call so tests can stub it.
 */

export const COMMERCE_KEY = 'libravault_commerce_v1';
const DAY = 86400000;

const clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));
const now = () => Date.now();

function uid(prefix) {
  try {
    const arr = new Uint8Array(8);
    crypto.getRandomValues(arr);
    return `${prefix}_${[...arr].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
  } catch {
    return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  }
}

function emptyDb() {
  return {
    wishlist: [],       // {id(productId), userId, name, price, mrp, category, image, emoji, addedAt}
    priceAlerts: [],    // {id, productId, productName, email, targetPrice, basePrice, status, createdAt, notifiedAt, notifiedPrice}
    demoPrices: {},     // productId -> {price, at} simulated price drop (demo only)
    gifts: [],          // {id, code, recipientName, recipientEmail, buyerName, buyerEmail, planId, planName, days, amount, paymentId, mode, status, createdAt, expiresAt, redeemedAt, redeemedBy}
    subscribers: [],    // {id, email, source, status:'active'|'unsubscribed', createdAt, updatedAt}
    quizResults: []     // {id, userId, name, date, seed, correct, total, points, secondsUsed, at}
  };
}

export function loadCommerce() {
  try {
    const raw = globalThis.localStorage?.getItem(COMMERCE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (!parsed || typeof parsed !== 'object') return emptyDb();
    const db = emptyDb();
    for (const k of Object.keys(db)) {
      if (Array.isArray(db[k])) db[k] = Array.isArray(parsed[k]) ? parsed[k] : [];
      else db[k] = parsed[k] && typeof parsed[k] === 'object' ? parsed[k] : {};
    }
    return db;
  } catch { return emptyDb(); }
}

function saveCommerce(db) {
  try { globalThis.localStorage?.setItem(COMMERCE_KEY, JSON.stringify(db)); } catch {}
  try {
    globalThis.dispatchEvent?.(new CustomEvent('libravault-commerce', { detail: {} }));
  } catch {}
  return db;
}

/* ───────────────────────── email ───────────────────────── */

export const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

export function isValidEmail(email) {
  const e = normalizeEmail(email);
  return e.length >= 5 && e.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && !e.includes('..');
}

/* ───────────────────────── wishlist ───────────────────────── */

const wishKey = (userId) => String(userId || 'guest');

export function listWishlist(userId = 'guest') {
  const owner = wishKey(userId);
  return clone(loadCommerce().wishlist
    .filter((w) => wishKey(w.userId) === owner)
    .sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0)));
}

export function isWishlisted(productId, userId = 'guest') {
  const owner = wishKey(userId);
  return loadCommerce().wishlist
    .some((w) => String(w.id) === String(productId) && wishKey(w.userId) === owner);
}

/** Toggle a product in the wishlist. Returns {added, count}. */
export function toggleWishlist(product, userId = 'guest') {
  const id = String(product?.id || '');
  if (!id) return { added: false, count: listWishlist(userId).length };
  const owner = wishKey(userId);
  const db = loadCommerce();
  const idx = db.wishlist.findIndex(
    (w) => String(w.id) === id && wishKey(w.userId) === owner);
  let added;
  if (idx >= 0) {
    db.wishlist.splice(idx, 1);
    added = false;
  } else {
    db.wishlist.push({
      id,
      userId: owner,
      name: String(product.name || product.title || 'Untitled product').slice(0, 160),
      price: Number(product.price) || 0,
      mrp: Number(product.mrp) || 0,
      category: String(product.category || 'Shop').slice(0, 60),
      image: String(product.image || ''),
      emoji: String(product.emoji || ''),
      addedAt: now()
    });
    added = true;
  }
  saveCommerce(db);
  return { added, count: db.wishlist.filter((w) => wishKey(w.userId) === owner).length };
}

export function removeFromWishlist(productId, userId = 'guest') {
  const owner = wishKey(userId);
  const db = loadCommerce();
  const before = db.wishlist.length;
  db.wishlist = db.wishlist.filter(
    (w) => !(String(w.id) === String(productId) && wishKey(w.userId) === owner));
  saveCommerce(db);
  return db.wishlist.length !== before;
}

/** Refresh snapshot prices from the live catalogue (keeps addedAt). */
export function refreshWishlistPrices(products = []) {
  const byId = new Map((products || []).map((p) => [String(p.id), p]));
  const db = loadCommerce();
  let changed = false;
  for (const w of db.wishlist) {
    const p = byId.get(String(w.id));
    if (!p) continue;
    const price = Number(p.price ?? p.amount) || 0;
    if (price && price !== w.price) { w.price = price; changed = true; }
    if (p.name && p.name !== w.name) { w.name = String(p.name).slice(0, 160); changed = true; }
  }
  if (changed) saveCommerce(db);
  return changed;
}

/* ───────────────────────── price alerts ───────────────────────── */

export function listPriceAlerts(email = '') {
  const e = normalizeEmail(email);
  return clone(loadCommerce().priceAlerts
    .filter((a) => !e || normalizeEmail(a.email) === e)
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
}

/**
 * Sign up for a price-drop alert. targetPrice defaults to 10% below the
 * current price. Re-subscribing the same email+product updates the target
 * and re-arms a triggered alert. Returns {ok, alert?, error?}.
 */
export function subscribePriceAlert({ product, email, targetPrice } = {}) {
  const e = normalizeEmail(email);
  if (!isValidEmail(e)) return { ok: false, error: 'Please enter a valid email address.' };
  const productId = String(product?.id || '');
  if (!productId) return { ok: false, error: 'Product not found.' };
  const basePrice = Number(product.price) || 0;
  let target = Number(targetPrice);
  if (!Number.isFinite(target) || target <= 0) {
    target = basePrice > 0 ? Math.max(1, Math.round(basePrice * 0.9)) : 0;
  }
  if (basePrice > 0 && target >= basePrice) {
    return { ok: false, error: `Target must be below the current price (₹${basePrice.toLocaleString('en-IN')}).` };
  }
  const db = loadCommerce();
  let alert = db.priceAlerts.find(
    (a) => String(a.productId) === productId && normalizeEmail(a.email) === e);
  if (alert) {
    alert.targetPrice = target;
    alert.basePrice = basePrice;
    alert.productName = String(product.name || alert.productName || '').slice(0, 160);
    alert.status = 'active';
    alert.notifiedAt = null;
    alert.notifiedPrice = null;
  } else {
    alert = {
      id: uid('alert'),
      productId,
      productName: String(product.name || 'Product').slice(0, 160),
      email: e,
      targetPrice: target,
      basePrice,
      status: 'active',
      createdAt: now(),
      notifiedAt: null,
      notifiedPrice: null
    };
    db.priceAlerts.push(alert);
  }
  saveCommerce(db);
  return { ok: true, alert: clone(alert) };
}

export function removePriceAlert(id) {
  const db = loadCommerce();
  const before = db.priceAlerts.length;
  db.priceAlerts = db.priceAlerts.filter((a) => a.id !== id);
  saveCommerce(db);
  return db.priceAlerts.length !== before;
}

/** Demo-simulated current price for a product, or null. */
export function demoPriceFor(productId) {
  const rec = loadCommerce().demoPrices[String(productId)];
  return rec && Number(rec.price) > 0 ? Number(rec.price) : null;
}

/**
 * DEMO ONLY: simulate a price drop so the alert flow can be seen end to
 * end without a backend. Stores a demo price override (the real shop
 * price is untouched) and triggers every active alert whose target the
 * new price meets. Returns {ok, newPrice, triggered:[alerts]}.
 */
export function simulatePriceDrop(product, pct = 15) {
  const productId = String(product?.id || '');
  const base = Number(product?.price) || 0;
  if (!productId || base <= 0) return { ok: false, error: 'Product has no price to drop.' };
  const drop = Math.min(90, Math.max(1, Number(pct) || 15));
  const newPrice = Math.max(1, Math.round(base * (1 - drop / 100)));
  const db = loadCommerce();
  db.demoPrices[productId] = { price: newPrice, at: now(), pct: drop };
  const triggered = [];
  for (const a of db.priceAlerts) {
    if (String(a.productId) === productId && a.status === 'active' &&
        newPrice <= Number(a.targetPrice)) {
      a.status = 'triggered';
      a.notifiedAt = now();
      a.notifiedPrice = newPrice;
      triggered.push(clone(a));
    }
  }
  saveCommerce(db);
  return { ok: true, newPrice, pct: drop, triggered };
}

export function clearDemoPrice(productId) {
  const db = loadCommerce();
  delete db.demoPrices[String(productId)];
  saveCommerce(db);
  return true;
}

/* ───────────────────────── Gift Pro ───────────────────────── */

const GIFT_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O/1/I/L

export function generateGiftCode(random = Math.random) {
  const pick = () => GIFT_ALPHABET[Math.floor(random() * GIFT_ALPHABET.length) % GIFT_ALPHABET.length];
  const block = () => Array.from({ length: 4 }, pick).join('');
  return `LV-GIFT-${block()}-${block()}`;
}

export const normalizeGiftCode = (code) =>
  String(code || '').trim().toUpperCase().replace(/\s+/g, '');

export const isGiftCodeFormat = (code) =>
  /^LV-GIFT-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(normalizeGiftCode(code));

export function listGifts() {
  return clone(loadCommerce().gifts
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
}

export function getGiftByCode(code) {
  const c = normalizeGiftCode(code);
  return clone(loadCommerce().gifts.find((g) => g.code === c) || null);
}

/** Record a paid gift and mint its code. Caller runs checkout first. */
export function createGift({
  recipientName = '', recipientEmail = '', buyerName = '', buyerEmail = '',
  planId = '', planName = 'Pro', days = 30, amount = 0,
  paymentId = '', mode = 'demo', message = ''
} = {}) {
  const email = normalizeEmail(recipientEmail);
  if (!isValidEmail(email)) return { ok: false, error: 'Please enter a valid recipient email.' };
  const giftDays = Math.max(1, Math.floor(Number(days) || 0));
  if (!giftDays) return { ok: false, error: 'Please choose a plan.' };
  const db = loadCommerce();
  let code = generateGiftCode();
  while (db.gifts.some((g) => g.code === code)) code = generateGiftCode();
  const gift = {
    id: uid('gift'),
    code,
    recipientName: String(recipientName || '').trim().slice(0, 80),
    recipientEmail: email,
    buyerName: String(buyerName || '').trim().slice(0, 80),
    buyerEmail: normalizeEmail(buyerEmail),
    message: String(message || '').trim().slice(0, 240),
    planId: String(planId || ''),
    planName: String(planName || 'Pro').slice(0, 80),
    days: giftDays,
    amount: Number(amount) || 0,
    paymentId: String(paymentId || ''),
    mode: String(mode || 'demo'),
    status: 'active', // active | redeemed | revoked
    createdAt: now(),
    expiresAt: now() + 365 * DAY,
    redeemedAt: null,
    redeemedBy: ''
  };
  db.gifts.push(gift);
  saveCommerce(db);
  return { ok: true, gift: clone(gift) };
}

export function revokeGift(id) {
  const db = loadCommerce();
  const gift = db.gifts.find((g) => g.id === id);
  if (!gift || gift.status !== 'active') return false;
  gift.status = 'revoked';
  saveCommerce(db);
  return true;
}

/**
 * Validate + consume a gift code for a signed-in user. Does NOT grant
 * Pro itself — returns {ok, days, proUntil} computed from the user's
 * current proUntil (extends an active Pro, starts fresh otherwise);
 * the caller applies it via authStore.setPro. The code is marked
 * redeemed here so it can never be spent twice, even if the caller
 * then fails — caller should apply Pro immediately on ok.
 */
export function redeemGift(code, user, at = now()) {
  if (!user?.id) return { ok: false, error: 'Log in first, then redeem your gift code.' };
  const c = normalizeGiftCode(code);
  if (!isGiftCodeFormat(c)) {
    return { ok: false, error: 'That code does not look right — gift codes look like LV-GIFT-XXXX-XXXX.' };
  }
  const db = loadCommerce();
  const gift = db.gifts.find((g) => g.code === c);
  if (!gift) return { ok: false, error: 'We could not find that gift code on this device. Check the code and try again.' };
  if (gift.status === 'redeemed') return { ok: false, error: 'This gift code has already been redeemed.' };
  if (gift.status === 'revoked') return { ok: false, error: 'This gift code was cancelled by the admin.' };
  if (gift.expiresAt && gift.expiresAt <= at) return { ok: false, error: 'This gift code has expired.' };
  if (gift.recipientEmail && normalizeEmail(user.email) !== gift.recipientEmail) {
    return {
      ok: false,
      error: `This gift was sent to ${gift.recipientEmail}. Log in with that email to redeem it.`
    };
  }
  gift.status = 'redeemed';
  gift.redeemedAt = at;
  gift.redeemedBy = String(user.id);
  saveCommerce(db);
  const currentUntil = Number(user.proUntil) || 0;
  const base = currentUntil > at ? currentUntil : at;
  return {
    ok: true,
    gift: clone(gift),
    days: gift.days,
    proUntil: base + gift.days * DAY,
    extended: currentUntil > at
  };
}

/* ───────────────────────── newsletter ───────────────────────── */

export function listSubscribers() {
  return clone(loadCommerce().subscribers
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
}

export function subscriberStatus(email) {
  const e = normalizeEmail(email);
  const rec = loadCommerce().subscribers.find((s) => normalizeEmail(s.email) === e);
  return rec ? rec.status : null;
}

/** Subscribe (or re-subscribe). Returns {ok, already?, error?}. */
export function subscribeNewsletter(email, source = 'footer') {
  const e = normalizeEmail(email);
  if (!isValidEmail(e)) return { ok: false, error: 'Please enter a valid email address.' };
  const db = loadCommerce();
  let rec = db.subscribers.find((s) => normalizeEmail(s.email) === e);
  if (rec && rec.status === 'active') return { ok: true, already: true, subscriber: clone(rec) };
  if (rec) {
    rec.status = 'active';
    rec.source = String(source || rec.source || 'footer').slice(0, 40);
    rec.updatedAt = now();
  } else {
    rec = {
      id: uid('sub'), email: e,
      source: String(source || 'footer').slice(0, 40),
      status: 'active', createdAt: now(), updatedAt: now()
    };
    db.subscribers.push(rec);
  }
  saveCommerce(db);
  return { ok: true, already: false, subscriber: clone(rec) };
}

export function unsubscribeNewsletter(email) {
  const e = normalizeEmail(email);
  if (!isValidEmail(e)) return { ok: false, error: 'Please enter a valid email address.' };
  const db = loadCommerce();
  const rec = db.subscribers.find((s) => normalizeEmail(s.email) === e);
  if (!rec) return { ok: false, error: 'That email is not subscribed on this device.' };
  if (rec.status === 'unsubscribed') return { ok: true, already: true };
  rec.status = 'unsubscribed';
  rec.updatedAt = now();
  saveCommerce(db);
  return { ok: true, already: false };
}

export function removeSubscriber(id) {
  const db = loadCommerce();
  const before = db.subscribers.length;
  db.subscribers = db.subscribers.filter((s) => s.id !== id);
  saveCommerce(db);
  return db.subscribers.length !== before;
}

/* ───────────────────────── daily quiz ───────────────────────── */

/**
 * Question bank — Bengali + English mix, books & general knowledge.
 * answer = index into options. Daily set is seeded by local date so
 * everyone on the device gets the same 5 questions that day.
 */
export const QUIZ_BANK = [
  { id: 'q01', lang: 'bn', topic: 'সাহিত্য', q: '‘গীতাঞ্জলি’ কাব্যগ্রন্থের জন্য নোবেল পুরস্কার পেয়েছিলেন কে?', options: ['কাজী নজরুল ইসলাম', 'রবীন্দ্রনাথ ঠাকুর', 'জীবনানন্দ দাশ', 'সুকুমার রায়'], answer: 1, explain: 'রবীন্দ্রনাথ ঠাকুর ১৯১৩ সালে গীতাঞ্জলির জন্য সাহিত্যে নোবেল পান।' },
  { id: 'q02', lang: 'en', topic: 'Books', q: 'Who wrote “Pride and Prejudice”?', options: ['Charlotte Brontë', 'Jane Austen', 'Charles Dickens', 'Mary Shelley'], answer: 1, explain: 'Jane Austen published Pride and Prejudice in 1813.' },
  { id: 'q03', lang: 'bn', topic: 'বিজ্ঞান', q: 'পানির রাসায়নিক সংকেত কোনটি?', options: ['CO₂', 'O₂', 'H₂O', 'NaCl'], answer: 2, explain: 'পানি = H₂O — দুটি হাইড্রোজেন ও একটি অক্সিজেন পরমাণু।' },
  { id: 'q04', lang: 'en', topic: 'Geography', q: 'Which is the longest river in the world?', options: ['Amazon', 'Yangtze', 'Mississippi', 'Nile'], answer: 3, explain: 'The Nile, about 6,650 km, is generally counted the longest.' },
  { id: 'q05', lang: 'bn', topic: 'সাহিত্য', q: '‘পথের পাঁচালী’ উপন্যাসের লেখক কে?', options: ['বিভূতিভূষণ বন্দ্যোপাধ্যায়', 'মানিক বন্দ্যোপাধ্যায়', 'তারাশঙ্কর বন্দ্যোপাধ্যায়', 'শরৎচন্দ্র চট্টোপাধ্যায়'], answer: 0, explain: 'বিভূতিভূষণ বন্দ্যোপাধ্যায়ের পথের পাঁচালী (১৯২৯)।' },
  { id: 'q06', lang: 'en', topic: 'Books', q: '“Sherlock Holmes” was created by which author?', options: ['Agatha Christie', 'Arthur Conan Doyle', 'Edgar Allan Poe', 'G. K. Chesterton'], answer: 1, explain: 'Arthur Conan Doyle introduced Holmes in 1887.' },
  { id: 'q07', lang: 'bn', topic: 'ইতিহাস', q: 'বাংলাদেশের স্বাধীনতা দিবস কোন তারিখে পালিত হয়?', options: ['২১ ফেব্রুয়ারি', '১৬ ডিসেম্বর', '২৬ মার্চ', '১৪ এপ্রিল'], answer: 2, explain: '২৬ মার্চ স্বাধীনতা দিবস; ১৬ ডিসেম্বর বিজয় দিবস।' },
  { id: 'q08', lang: 'en', topic: 'Science', q: 'Which planet is known as the Red Planet?', options: ['Venus', 'Mars', 'Jupiter', 'Mercury'], answer: 1, explain: 'Mars looks red because of iron oxide dust.' },
  { id: 'q09', lang: 'bn', topic: 'সাহিত্য', q: '‘বিদ্রোহী’ কবিতাটি কার লেখা?', options: ['রবীন্দ্রনাথ ঠাকুর', 'কাজী নজরুল ইসলাম', 'আল মাহমুদ', 'শামসুর রাহমান'], answer: 1, explain: 'কাজী নজরুল ইসলামের ‘বিদ্রোহী’ (১৯২২)।' },
  { id: 'q10', lang: 'en', topic: 'Books', q: 'Which library burned in ancient Egypt, losing countless scrolls?', options: ['Library of Pergamum', 'Library of Alexandria', 'Library of Ashurbanipal', 'Vatican Library'], answer: 1, explain: 'The Great Library of Alexandria was the ancient world’s largest.' },
  { id: 'q11', lang: 'bn', topic: 'ভূগোল', q: 'বিশ্বের সবচেয়ে বড় ম্যানগ্রোভ বন কোনটি?', options: ['আমাজন', 'সুন্দরবন', 'কঙ্গো অববাহিকা', 'তাইগা'], answer: 1, explain: 'সুন্দরবন বিশ্বের বৃহত্তম ম্যানগ্রোভ বন।' },
  { id: 'q12', lang: 'en', topic: 'General', q: 'How many sides does a hexagon have?', options: ['Five', 'Six', 'Seven', 'Eight'], answer: 1, explain: 'Hexa = six in Greek.' },
  { id: 'q13', lang: 'bn', topic: 'বিজ্ঞান', q: 'সূর্যের আলো পৃথিবীতে পৌঁছাতে প্রায় কত সময় লাগে?', options: ['৮ সেকেন্ড', '৮ মিনিট', '১ ঘণ্টা', '১ দিন'], answer: 1, explain: 'আলো প্রায় ৮ মিনিট ২০ সেকেন্ডে পৌঁছায়।' },
  { id: 'q14', lang: 'en', topic: 'Books', q: '“Alice’s Adventures in Wonderland” was written by…', options: ['Lewis Carroll', 'J. M. Barrie', 'A. A. Milne', 'Roald Dahl'], answer: 0, explain: 'Lewis Carroll (Charles Dodgson), 1865.' },
  { id: 'q15', lang: 'bn', topic: 'সাহিত্য', q: '‘হাজার বছর ধরে’ উপন্যাসের লেখক কে?', options: ['হুমায়ূন আহমেদ', 'জহির রায়হান', 'শওকত ওসমান', 'আখতারুজ্জামান ইলিয়াস'], answer: 1, explain: 'জহির রায়হানের কালজয়ী উপন্যাস ‘হাজার বছর ধরে’।' },
  { id: 'q16', lang: 'en', topic: 'History', q: 'The printing press with movable type was developed by…', options: ['Leonardo da Vinci', 'Johannes Gutenberg', 'Isaac Newton', 'Galileo Galilei'], answer: 1, explain: 'Gutenberg’s press (c. 1440) made books mass-producible.' },
  { id: 'q17', lang: 'bn', topic: 'সাধারণ জ্ঞান', q: 'বাংলা বর্ণমালায় স্বরবর্ণ কয়টি?', options: ['১০টি', '১১টি', '১২টি', '১৩টি'], answer: 1, explain: 'বাংলায় স্বরবর্ণ ১১টি।' },
  { id: 'q18', lang: 'en', topic: 'Science', q: 'What gas do plants absorb for photosynthesis?', options: ['Oxygen', 'Nitrogen', 'Carbon dioxide', 'Hydrogen'], answer: 2, explain: 'Plants take in CO₂ and release oxygen.' },
  { id: 'q19', lang: 'bn', topic: 'ইতিহাস', q: 'ভাষা আন্দোলন কোন সালে হয়েছিল?', options: ['১৯৪৭', '১৯৫২', '১৯৬৯', '১৯৭১'], answer: 1, explain: '১৯৫২ সালের ২১ ফেব্রুয়ারি ভাষা আন্দোলন।' },
  { id: 'q20', lang: 'en', topic: 'Books', q: 'Which author wrote the “Harry Potter” series?', options: ['J. R. R. Tolkien', 'C. S. Lewis', 'J. K. Rowling', 'Philip Pullman'], answer: 2, explain: 'J. K. Rowling, first published in 1997.' },
  { id: 'q21', lang: 'bn', topic: 'ভূগোল', q: 'পদ্মা ও যমুনা নদী মিলিত হয়েছে কোন জেলার কাছে?', options: ['রাজবাড়ী', 'মানিকগঞ্জ', 'মুন্সীগঞ্জ', 'চাঁদপুর'], answer: 0, explain: 'গোয়ালন্দ, রাজবাড়ীর কাছে পদ্মা-যমুনা মিলেছে।' },
  { id: 'q22', lang: 'en', topic: 'General', q: 'What is the smallest prime number?', options: ['0', '1', '2', '3'], answer: 2, explain: '2 is the smallest — and only even — prime.' },
  { id: 'q23', lang: 'bn', topic: 'সাহিত্য', q: '‘সোনার তরী’ কবিতাটি কোন কবির?', options: ['জীবনানন্দ দাশ', 'রবীন্দ্রনাথ ঠাকুর', 'কাজী নজরুল ইসলাম', 'সুকান্ত ভট্টাচার্য'], answer: 1, explain: 'রবীন্দ্রনাথের ‘সোনার তরী’ (১৮৯৪)।' },
  { id: 'q24', lang: 'en', topic: 'Geography', q: 'Mount Everest sits on the border of Nepal and…', options: ['India', 'Bhutan', 'China (Tibet)', 'Pakistan'], answer: 2, explain: 'Everest straddles Nepal and the Tibet Autonomous Region.' }
];

export const QUIZ_PER_DAY = 5;
export const QUIZ_SECONDS_PER_QUESTION = 20;

/** Local day key, same shape as activityService.localDayKey. */
export function quizDayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic PRNG (mulberry32) for the daily shuffle. */
function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The day's questions: same set all day (seed = date), reshuffled order
 * and option order per attempt seed so retries are not identical.
 */
export function dailyQuizQuestions(date = new Date(), attempt = 0) {
  const day = typeof date === 'string' ? date : quizDayKey(date);
  const rand = seededRandom(hashSeed(`libravault-quiz-${day}`));
  const shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  // Stratified pick so every day mixes Bengali + English (3/2 split,
  // majority language alternates with the seed).
  const bn = shuffle(QUIZ_BANK.filter((q) => q.lang === 'bn'));
  const en = shuffle(QUIZ_BANK.filter((q) => q.lang === 'en'));
  const bnFirst = rand() < 0.5;
  const picked = bnFirst
    ? [...bn.slice(0, 3), ...en.slice(0, 2)]
    : [...bn.slice(0, 2), ...en.slice(0, 3)];
  // Attempt reshuffle: question + option order only, same 5 questions.
  const rand2 = seededRandom(hashSeed(`libravault-quiz-${day}-try-${attempt}`));
  const questions = picked.map((q) => {
    const order = q.options.map((text, idx) => ({ text, correct: idx === q.answer }));
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rand2() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return {
      id: q.id, lang: q.lang, topic: q.topic, q: q.q, explain: q.explain,
      options: order.map((o) => o.text),
      answer: order.findIndex((o) => o.correct)
    };
  });
  for (let i = questions.length - 1; i > 0; i--) {
    const j = Math.floor(rand2() * (i + 1));
    [questions[i], questions[j]] = [questions[j], questions[i]];
  }
  return { day, seed: `quiz-${day}`, questions };
}

/**
 * Score an attempt. answers[i] = {selected, secondsLeft} aligned with
 * questions; selected -1/null = skipped or timed out.
 * Points: 10 per correct + speed bonus up to 5 (secondsLeft/20*5).
 * Max per day = 5 × 15 = 75.
 */
export function scoreQuiz(questions, answers) {
  let correct = 0;
  let points = 0;
  const review = questions.map((q, i) => {
    const a = answers?.[i] || {};
    const selected = Number.isInteger(a.selected) ? a.selected : -1;
    const isCorrect = selected === q.answer;
    const left = Math.max(0, Math.min(QUIZ_SECONDS_PER_QUESTION, Number(a.secondsLeft) || 0));
    const earned = isCorrect
      ? 10 + Math.round((left / QUIZ_SECONDS_PER_QUESTION) * 5)
      : 0;
    if (isCorrect) correct += 1;
    points += earned;
    return { id: q.id, selected, answer: q.answer, correct: isCorrect, earned };
  });
  return { correct, total: questions.length, points, maxPoints: questions.length * 15, review };
}

export function listQuizResults(userId = '') {
  return clone(loadCommerce().quizResults
    .filter((r) => !userId || String(r.userId) === String(userId))
    .sort((a, b) => (b.at || 0) - (a.at || 0)));
}

/** Best result this reader already banked today (for “already played”). */
export function bestQuizToday(userId, date = new Date()) {
  const day = typeof date === 'string' ? date : quizDayKey(date);
  const rows = listQuizResults(userId).filter((r) => r.date === day);
  return rows.sort((a, b) => b.points - a.points)[0] || null;
}

export function recordQuizResult({ userId = 'guest', name = '', day, correct, total, points, secondsUsed = 0 } = {}) {
  const db = loadCommerce();
  const row = {
    id: uid('quiz'),
    userId: String(userId || 'guest'),
    name: String(name || '').slice(0, 80),
    date: day || quizDayKey(),
    seed: `quiz-${day || quizDayKey()}`,
    correct: Math.max(0, Math.floor(Number(correct) || 0)),
    total: Math.max(0, Math.floor(Number(total) || 0)),
    points: Math.max(0, Math.floor(Number(points) || 0)),
    secondsUsed: Math.max(0, Math.round(Number(secondsUsed) || 0)),
    at: now()
  };
  db.quizResults.push(row);
  db.quizResults = db.quizResults.slice(-200);
  saveCommerce(db);
  return clone(row);
}

/** Counts for the admin Engagement tab. */
export function commerceStats() {
  const db = loadCommerce();
  return {
    wishlistItems: db.wishlist.length,
    priceAlerts: db.priceAlerts.length,
    activeAlerts: db.priceAlerts.filter((a) => a.status === 'active').length,
    triggeredAlerts: db.priceAlerts.filter((a) => a.status === 'triggered').length,
    gifts: db.gifts.length,
    activeGifts: db.gifts.filter((g) => g.status === 'active').length,
    redeemedGifts: db.gifts.filter((g) => g.status === 'redeemed').length,
    subscribers: db.subscribers.filter((s) => s.status === 'active').length,
    unsubscribed: db.subscribers.filter((s) => s.status === 'unsubscribed').length,
    quizPlays: db.quizResults.length
  };
}
