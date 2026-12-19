/**
 * LibraVault account store — backed by js/services/dataService.js.
 *
 * Modes:
 *  - DEMO MODE (no Firebase config): accounts live in this browser's
 *    localStorage demo DB (libravault_db_v1), seeded with demo logins
 *    shown on /login:
 *      admin@libravault.demo / admin123   (role admin)
 *      pro@libravault.demo   / pro123     (role pro)
 *      user@libravault.demo  / user123    (role user)
 *    Passwords are never stored in plain text: salted SHA-256 via
 *    crypto.subtle (FNV fallback on non-secure contexts / seed data).
 *    Demo accounts are public by design — do not reuse a real password.
 *  - FIREBASE MODE (config in js/config/firebase.js): signup/login go
 *    through Firebase Auth; the profile (role, proUntil, …) lives in
 *    the Firestore `users` collection via dataService. If the SDK fails
 *    to load, dataService falls back to demo mode automatically.
 *
 * Roles: 'admin' | 'pro' | 'user'. Pro access (isPro) = role 'pro' with
 * no expiry, or proUntil in the future. An expired proUntil means NOT
 * pro, and a 'pro' role whose proUntil has passed reverts to 'user' on
 * read/login (persisted via dataService).
 *
 * Public API is backward compatible with v1.8.7: subscribe, listUsers
 * (sync), hasAnyUser, currentUser (sync), isAdmin, signup, login,
 * logout, setRole, deleteUser — plus isPro, setPro, refresh, isDemoMode.
 * Sync reads use an in-memory cache refreshed from dataService; the
 * session (with a public-user snapshot) persists in localStorage so
 * currentUser() works immediately on page load, before any fetch.
 */
import {
  isDemoMode as dataIsDemoMode,
  getSettings,
  getCachedUsers,
  listUsers as dataListUsers,
  createUser,
  updateUser,
  deleteUser as dataDeleteUser,
  getUserAuthByEmail,
  saveSubscription,
  demoPasswordHash,
  firebaseAuthSignup,
  firebaseAuthLogin,
  firebaseAuthLogout,
  firebaseAuthGoogle
} from '../services/dataService.js?v=20261219s';

const SESSION_KEY = 'libravault_auth_session_v1';
const SESSION_DAYS = 30;
const ROLES = ['admin', 'pro', 'user'];

const listeners = new Set();
let usersCache = getCachedUsers();
const reverting = new Set(); // userIds with an expiry-revert write in flight

/* ───────────────────────── session ───────────────────────── */

function loadSession() {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    if (!s || !s.userId || !s.expiresAt || Date.now() > s.expiresAt) return null;
    return s;
  } catch { return null; }
}

function saveSession(session) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  } catch {}
}

function startSession(user) {
  saveSession({
    userId: user.id,
    token: randomHex(24),
    expiresAt: Date.now() + SESSION_DAYS * 86400000,
    user: publicUser(user)
  });
}

/* ───────────────────────── helpers ───────────────────────── */

function randomHex(bytes = 16) {
  try {
    const arr = new Uint8Array(bytes);
    crypto.getRandomValues(arr);
    return [...arr].map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return Array.from({ length: bytes * 2 }, () =>
      Math.floor(Math.random() * 16).toString(16)).join('');
  }
}

async function hashPassword(salt, password) {
  const str = `${salt}:${password}`;
  if (globalThis.crypto?.subtle?.digest) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return demoPasswordHash(salt, password);
}

async function verifyPassword(user, password) {
  if (!user?.passwordHash) return false;
  if (String(user.passwordHash).startsWith('fnv:')) {
    return demoPasswordHash(user.salt || '', password) === user.passwordHash;
  }
  return (await hashPassword(user.salt || '', password)) === user.passwordHash;
}

const publicUser = (u) => (u ? {
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  proUntil: u.proUntil || null,
  createdAt: u.createdAt,
  lastLoginAt: u.lastLoginAt || null,
  referralCode: u.referralCode || null,
  referredBy: u.referredBy || null,
  provider: u.provider || 'password',
  avatarUrl: u.avatarUrl || u.photoURL || ''
} : null);

/** Expired Pro: proUntil set and in the past. */
const proExpired = (u) => Boolean(u?.proUntil && u.proUntil <= Date.now());

/**
 * Normalise a user for reading: an expired 'pro' role reverts to 'user'
 * (in cache/session immediately, persisted async once per user).
 */
function normaliseUser(u) {
  if (!u) return null;
  const user = publicUser(u);
  if (user.role === 'pro' && proExpired(user)) {
    user.role = 'user';
    if (!reverting.has(user.id)) {
      reverting.add(user.id);
      updateUser(user.id, { role: 'user' })
        .catch(() => {})
        .finally(() => reverting.delete(user.id));
    }
    patchCache(user);
  }
  return user;
}

function patchCache(user) {
  const pub = publicUser(user);
  const idx = usersCache.findIndex((u) => u.id === pub.id);
  if (idx >= 0) usersCache[idx] = { ...usersCache[idx], ...pub };
  else usersCache.push(pub);
  const session = loadSession();
  if (session?.userId === pub.id) {
    saveSession({ ...session, user: { ...(session.user || {}), ...pub } });
  }
  return pub;
}

function emit() {
  const user = authStore.currentUser();
  listeners.forEach((fn) => { try { fn(user); } catch {} });
  try {
    window.dispatchEvent(new CustomEvent('libravault-auth', { detail: { user } }));
  } catch {}
}

function validateCredentials({ name, email, password }, { requireName = false } = {}) {
  const clean = {
    name: String(name || '').trim(),
    email: String(email || '').trim().toLowerCase(),
    password: String(password || '')
  };
  if (requireName && clean.name.length < 2) {
    throw new Error('Please enter your name (at least 2 characters).');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email)) {
    throw new Error('Please enter a valid email address.');
  }
  if (clean.password.length < 6) {
    throw new Error(dataIsDemoMode()
      ? 'Password must be at least 6 characters. Do not reuse an important password — this is a demo account.'
      : 'Password must be at least 6 characters.');
  }
  return clean;
}

/* ───────────────────────── store ───────────────────────── */

export const authStore = {
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },

  /** True when running on the local demo DB (no Firebase backend). */
  isDemoMode() { return dataIsDemoMode(); },

  /** All known accounts (public fields only, sync from cache). */
  listUsers() { return usersCache.map((u) => normaliseUser(u)); },

  hasAnyUser() { return usersCache.length > 0; },

  currentUser() {
    const session = loadSession();
    if (!session) return null;
    const fromCache = usersCache.find((u) => u.id === session.userId);
    return normaliseUser(fromCache || session.user || null);
  },

  isAdmin() { return this.currentUser()?.role === 'admin'; },

  /**
   * Pro check for the current user (or a given user object):
   * role 'pro' (with no expiry or a future proUntil), or any role with
   * proUntil in the future. Expired proUntil ⇒ not pro.
   */
  isPro(user) {
    const u = user ? normaliseUser(user) : this.currentUser();
    if (!u) return false;
    if (u.proUntil) return u.proUntil > Date.now();
    return u.role === 'pro';
  },

  /** Re-read users from dataService and sync cache/session. */
  async refresh() {
    const before = JSON.stringify(this.currentUser());
    const users = await dataListUsers();
    usersCache = users;
    const session = loadSession();
    if (session) {
      const me = users.find((u) => u.id === session.userId);
      if (me) patchCache(normaliseUser(me));
      else if (!dataIsDemoMode() || users.length) {
        // Account deleted elsewhere — end the local session.
        saveSession(null);
      }
    }
    if (JSON.stringify(this.currentUser()) !== before) emit();
    return this.currentUser();
  },

  async signup({ name, email, password } = {}) {
    const clean = validateCredentials({ name, email, password }, { requireName: true });

    // Firebase mode (returns null in demo mode / SDK-load fallback).
    const fbUser = await firebaseAuthSignup(clean);
    if (fbUser) {
      const user = patchCache(normaliseUser(fbUser));
      startSession(user);
      emit();
      return user;
    }

    const existing = await getUserAuthByEmail(clean.email);
    if (existing) {
      throw new Error('An account with this email already exists. Try logging in.');
    }
    const all = await dataListUsers();
    usersCache = all;
    const salt = randomHex(16);
    const trialDays = Number(getSettings().trialDays) || 0;
    const user = await createUser({
      id: `u_${randomHex(8)}`,
      name: clean.name,
      email: clean.email,
      salt,
      passwordHash: await hashPassword(salt, clean.password),
      // First account on an empty DB becomes admin; demo DB is seeded
      // with an admin, so normal signups are 'user' (trial via proUntil).
      role: all.length === 0 ? 'admin' : 'user',
      proUntil: trialDays > 0 ? Date.now() + trialDays * 86400000 : null,
      createdAt: Date.now(),
      lastLoginAt: Date.now()
    });
    if (trialDays > 0 && user.role !== 'admin') {
      saveSubscription({
        userId: user.id, email: user.email, planId: 'trial', planName: 'Free trial',
        amount: 0, currency: getSettings().currency || 'INR', status: 'trial',
        mode: 'demo', startedAt: Date.now(), expiresAt: user.proUntil
      }).catch(() => {});
    }
    patchCache(user);
    startSession(user);
    emit();
    return normaliseUser(user);
  },

  async login({ email, password } = {}) {
    const clean = validateCredentials({ email, password });

    const fbUser = await firebaseAuthLogin(clean);
    if (fbUser) {
      const user = patchCache(normaliseUser(fbUser)); // expiry revert on login
      startSession(user);
      emit();
      return user;
    }

    const record = await getUserAuthByEmail(clean.email);
    if (!record) {
      throw new Error(dataIsDemoMode()
        ? 'No account with this email. Create one first, or use a demo account below.'
        : 'No account with this email. Create one first.');
    }
    if (!(await verifyPassword(record, clean.password))) {
      throw new Error('Wrong password. Please try again.');
    }
    let user = normaliseUser(record); // expired pro reverts on login
    user = await updateUser(record.id, { lastLoginAt: Date.now(), role: user.role })
      .catch(() => user);
    patchCache(user);
    startSession(user);
    emit();
    return normaliseUser(user);
  },

  /**
   * Continue with Google.
   *  - Firebase configured: real Google sign-in (popup) via dataService.
   *  - Demo mode: signs in a clearly-labelled DEMO Google account
   *    (created once in the local demo DB, reused after). It is NOT a
   *    real Google account and nothing leaves this browser — the UI
   *    says so. Returns { user, demo } so callers can word the toast.
   */
  async loginWithGoogle() {
    const fbUser = await firebaseAuthGoogle();
    if (fbUser) {
      const user = patchCache(normaliseUser(fbUser));
      startSession(user);
      emit();
      return { user, demo: false };
    }
    const email = 'google.reader@libravault.demo';
    const existing = await getUserAuthByEmail(email);
    let record = existing;
    if (!record) {
      record = await createUser({
        id: `u_${randomHex(8)}`,
        name: 'Demo Google Reader',
        email,
        salt: '',
        passwordHash: '', // no password login for the demo Google account
        role: 'user',
        proUntil: null,
        provider: 'demo-google',
        avatarUrl: '',
        createdAt: Date.now(),
        lastLoginAt: Date.now()
      });
    } else {
      record = await updateUser(record.id, {
        lastLoginAt: Date.now(), provider: 'demo-google'
      }).catch(() => record);
    }
    const user = patchCache(normaliseUser(record));
    startSession(user);
    emit();
    return { user, demo: true };
  },

  /** Set/clear own profile photo (dataURL or URL). Saves avatarUrl + photoURL. */
  async setAvatar(url) {
    const me = this.currentUser();
    if (!me) throw new Error('Not logged in');
    const saved = await updateUser(me.id, { avatarUrl: url || '', photoURL: url || '' });
    patchCache(saved); emit();
    return normaliseUser(saved);
  },

  logout() {
    saveSession(null);
    firebaseAuthLogout().catch(() => {});
    emit();
  },

  /**
   * Grant/extend/revoke Pro. `until` = epoch ms (future = pro until
   * then; null/past = revoke). Admins keep their admin role and gain
   * proUntil. Optionally records a subscription:
   * setPro(id, until, { planId, planName, amount, paymentId, mode, status })
   * Returns the updated public user.
   */
  async setPro(userId, until, opts = {}) {
    if (!userId) throw new Error('setPro: userId is required');
    let target = usersCache.find((u) => u.id === userId);
    if (!target) {
      usersCache = await dataListUsers();
      target = usersCache.find((u) => u.id === userId);
    }
    if (!target) throw new Error('User not found.');
    const proUntil = until ? Number(until) : null;
    const active = Boolean(proUntil && proUntil > Date.now());
    const role = target.role === 'admin'
      ? 'admin'
      : (active ? 'pro' : (target.role === 'pro' ? 'user' : target.role));
    const optimistic = patchCache({ ...target, role, proUntil });
    emit();
    const saved = await updateUser(userId, { role, proUntil });
    patchCache(saved);
    if (opts && (opts.planId || opts.planName || opts.paymentId || opts.recordSubscription)) {
      await saveSubscription({
        userId,
        email: saved.email,
        planId: opts.planId || '',
        planName: opts.planName || '',
        amount: Number(opts.amount) || 0,
        currency: opts.currency || getSettings().currency || 'INR',
        status: opts.status || (active ? 'active' : 'expired'),
        mode: opts.mode || (dataIsDemoMode() ? 'demo' : 'live'),
        paymentId: opts.paymentId || '',
        startedAt: opts.startedAt || Date.now(),
        expiresAt: proUntil
      }).catch(() => {});
    }
    emit();
    return normaliseUser(saved) || optimistic;
  },

  /** Admin-only role change (admin/pro/user). Sync; returns user list. */
  setRole(userId, role) {
    if (!this.isAdmin()) throw new Error('Only an admin can change roles.');
    if (!ROLES.includes(role)) throw new Error(`Unknown role: ${role}`);
    const target = usersCache.find((u) => u.id === userId);
    if (!target) throw new Error('User not found.');
    if (role !== 'admin' && target.role === 'admin' &&
        usersCache.filter((u) => u.role === 'admin').length <= 1) {
      throw new Error('Cannot demote the only admin. Promote someone else first.');
    }
    patchCache({ ...target, role });
    updateUser(userId, { role }).catch(() => this.refresh().catch(() => {}));
    emit();
    return this.listUsers();
  },

  /** Admin-only account deletion. Sync; returns user list. */
  deleteUser(userId) {
    if (!this.isAdmin()) throw new Error('Only an admin can delete accounts.');
    const me = this.currentUser();
    if (me?.id === userId) throw new Error('You cannot delete your own account while logged in.');
    const target = usersCache.find((u) => u.id === userId);
    if (target?.role === 'admin' &&
        usersCache.filter((u) => u.role === 'admin').length <= 1) {
      throw new Error('Cannot delete the only admin account.');
    }
    usersCache = usersCache.filter((u) => u.id !== userId);
    dataDeleteUser(userId).catch(() => this.refresh().catch(() => {}));
    emit();
    return this.listUsers();
  }
};

// Warm the cache from the backend (demo: instant; Firebase: async).
// Only re-renders subscribers if the current user actually changed.
authStore.refresh().catch(() => {});
