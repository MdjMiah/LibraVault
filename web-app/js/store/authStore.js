/**
 * LibraVault LOCAL account store — there is NO backend/server.
 *
 * Honesty model (also stated in the UI):
 * - Accounts exist only in THIS browser's localStorage. Nothing is sent
 *   anywhere; there is no server account, no email verification, no
 *   password recovery, and no cross-device sync.
 * - Passwords are never stored in plain text: each account gets a random
 *   salt and we store SHA-256(salt + password) via crypto.subtle.
 *   This only keeps casual eyes off the password — anyone with access to
 *   this browser profile can still read/modify local data, so users must
 *   NOT reuse an important password here.
 * - Admin: the FIRST account created on this browser becomes admin.
 *   An admin can promote/demote/delete other local accounts from /admin.
 *   This is a local convenience flag, not server-enforced security.
 */

const USERS_KEY = 'libravault_auth_users_v1';
const SESSION_KEY = 'libravault_auth_session_v1';
const SESSION_DAYS = 30;

const listeners = new Set();

function loadUsers() {
  try {
    const parsed = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}

function saveUsers(users) {
  try { localStorage.setItem(USERS_KEY, JSON.stringify(users)); } catch {}
}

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

function emit() {
  const user = authStore.currentUser();
  listeners.forEach((fn) => { try { fn(user); } catch {} });
  try { window.dispatchEvent(new CustomEvent('libravault-auth', { detail: { user } })); } catch {}
}

function randomHex(bytes = 16) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return [...arr].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashPassword(salt, password) {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  if (crypto?.subtle?.digest) {
    const digest = await crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Non-secure-context fallback (crypto.subtle needs HTTPS/localhost):
  // FNV-1a stretched — obfuscation only, still never plain text.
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

const publicUser = (u) => u ? {
  id: u.id, name: u.name, email: u.email, role: u.role,
  createdAt: u.createdAt, lastLoginAt: u.lastLoginAt || null
} : null;

export const authStore = {
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },

  /** All local accounts (public fields only — never hashes/salts). */
  listUsers() { return loadUsers().map(publicUser); },

  hasAnyUser() { return loadUsers().length > 0; },

  currentUser() {
    const session = loadSession();
    if (!session) return null;
    return publicUser(loadUsers().find((u) => u.id === session.userId) || null);
  },

  isAdmin() { return this.currentUser()?.role === 'admin'; },

  async signup({ name, email, password }) {
    name = String(name || '').trim();
    email = String(email || '').trim().toLowerCase();
    password = String(password || '');
    if (name.length < 2) throw new Error('Please enter your name (at least 2 characters).');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Please enter a valid email address.');
    if (password.length < 6) throw new Error('Password must be at least 6 characters. Do not reuse an important password — this is a local-only account.');

    const users = loadUsers();
    if (users.some((u) => u.email === email)) {
      throw new Error('An account with this email already exists in this browser. Try logging in.');
    }
    const salt = randomHex(16);
    const user = {
      id: `u_${randomHex(8)}`,
      name, email, salt,
      passwordHash: await hashPassword(salt, password),
      role: users.length === 0 ? 'admin' : 'user', // first local account = admin
      createdAt: Date.now(),
      lastLoginAt: Date.now()
    };
    users.push(user);
    saveUsers(users);
    saveSession({ userId: user.id, token: randomHex(24), expiresAt: Date.now() + SESSION_DAYS * 86400000 });
    emit();
    return publicUser(user);
  },

  async login({ email, password }) {
    email = String(email || '').trim().toLowerCase();
    const users = loadUsers();
    const user = users.find((u) => u.email === email);
    if (!user) throw new Error('No account with this email in this browser. Create one first — accounts do not sync between devices.');
    const hash = await hashPassword(user.salt, String(password || ''));
    if (hash !== user.passwordHash) throw new Error('Wrong password for this local account.');
    user.lastLoginAt = Date.now();
    saveUsers(users);
    saveSession({ userId: user.id, token: randomHex(24), expiresAt: Date.now() + SESSION_DAYS * 86400000 });
    emit();
    return publicUser(user);
  },

  logout() {
    saveSession(null);
    emit();
  },

  /** Admin-only local user management. Returns updated public list. */
  setRole(userId, role) {
    if (!this.isAdmin()) throw new Error('Only a local admin can change roles.');
    const users = loadUsers();
    const target = users.find((u) => u.id === userId);
    if (!target) throw new Error('User not found.');
    if (role !== 'admin' && target.role === 'admin' &&
        users.filter((u) => u.role === 'admin').length <= 1) {
      throw new Error('Cannot demote the only admin. Promote someone else first.');
    }
    target.role = role === 'admin' ? 'admin' : 'user';
    saveUsers(users);
    emit();
    return this.listUsers();
  },

  deleteUser(userId) {
    if (!this.isAdmin()) throw new Error('Only a local admin can delete accounts.');
    const me = this.currentUser();
    if (me?.id === userId) throw new Error('You cannot delete your own account while logged in.');
    const users = loadUsers();
    const target = users.find((u) => u.id === userId);
    if (target?.role === 'admin' && users.filter((u) => u.role === 'admin').length <= 1) {
      throw new Error('Cannot delete the only admin account.');
    }
    saveUsers(users.filter((u) => u.id !== userId));
    emit();
    return this.listUsers();
  }
};
