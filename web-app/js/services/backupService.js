/**
 * LibraVault admin backup service — export / restore the DEMO database.
 *
 * Scope (deliberate, and stated in the Admin → Backup UI):
 *  - The whole demo DB object stored by js/services/dataService.js under
 *    localStorage `libravault_db_v1`: settings + users, products, posts,
 *    donations, transactions, plans, subscriptions, activity, coupons,
 *    referrals (unknown future keys are preserved verbatim too).
 *  - NOT included: the personal library (bookmarks/history/settings in
 *    libraryStore — that has its own Tools → Backup export), offline
 *    books, reviews, commerce/engagement store, analytics, or the login
 *    session. Those are per-device reader data, not the site demo DB.
 *  - NOT a Firestore backup. When Firebase is connected the live data
 *    lives in Firestore; this service only ever reads/writes the local
 *    demo copy, and the panel disables itself in that mode.
 *
 * The JSON export contains user records WITH their salt + passwordHash
 * (that is what makes restored logins keep working). Treat the file as
 * private: anyone holding it can attack those password hashes offline.
 * CSV exports never include salt/passwordHash.
 *
 * Restore writes localStorage directly because dataService has no
 * replace-whole-DB API (and no delete for donations/transactions/
 * activity/referrals). dataService caches the DB in memory, so the
 * caller MUST reload the page after a restore — the panel does this.
 * The settings/users caches are rewritten to match the restored DB so
 * the first paint after reload is already consistent.
 *
 * Pure + storage-injectable (no imports, no DOM) so the round-trip can
 * be tested in node with a stub localStorage.
 */

export const BACKUP_FORMAT = 'libravault-admin-backup';
export const BACKUP_VERSION = 1;
export const DEMO_DB_KEY = 'libravault_db_v1';
export const SETTINGS_CACHE_KEY = 'libravault_settings_cache_v1';
export const USERS_CACHE_KEY = 'libravault_users_cache_v1';
export const MAX_BACKUP_BYTES = 25 * 1024 * 1024; // 25 MB import ceiling

/** Known array collections in the demo DB (order = display order). */
export const BACKUP_COLLECTIONS = [
  'users', 'products', 'posts', 'donations', 'transactions',
  'plans', 'subscriptions', 'activity', 'coupons', 'referrals'
];

const clone = (v) => (v == null ? v : JSON.parse(JSON.stringify(v)));
const isPlainObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

function resolveStorage(storage) {
  const store = storage || globalThis.localStorage;
  if (!store || typeof store.getItem !== 'function' || typeof store.setItem !== 'function') {
    throw new Error('Browser storage is unavailable, so the demo database cannot be accessed.');
  }
  return store;
}

/* ───────────────────────── reading / creating ───────────────────────── */

/** Parse the current demo DB from storage. Throws a friendly Error. */
export function readDemoDb(storage) {
  const store = resolveStorage(storage);
  let raw = null;
  try { raw = store.getItem(DEMO_DB_KEY); } catch { /* treated as missing */ }
  if (!raw) {
    throw new Error('No demo database found in this browser yet. '
      + 'Use the site once (it seeds automatically), then export again.');
  }
  let parsed;
  try { parsed = JSON.parse(raw); } catch {
    throw new Error('The demo database in this browser is corrupted (invalid JSON). '
      + 'Restore a known-good backup to repair it.');
  }
  return validateDb(parsed).db;
}

/**
 * Build the export envelope for the current demo DB.
 * { format, backupVersion, exportedAt, appVersion?, source, db }
 */
export function createBackup({ storage, appVersion = '', now = Date.now() } = {}) {
  const db = readDemoDb(storage);
  return {
    format: BACKUP_FORMAT,
    backupVersion: BACKUP_VERSION,
    exportedAt: new Date(now).toISOString(),
    ...(appVersion ? { appVersion: String(appVersion) } : {}),
    source: 'demo-localStorage',
    db: clone(db)
  };
}

/* ───────────────────────── validation ───────────────────────── */

/**
 * Validate a demo-DB object. Returns { db } (cloned, unknown keys kept).
 * Throws a friendly Error naming the first problem found — a restore
 * must never write a half-broken DB over a working one.
 */
export function validateDb(input) {
  if (!isPlainObject(input)) {
    throw new Error('Backup database is missing or is not an object.');
  }
  if (input.version != null && Number(input.version) > 1) {
    throw new Error(`This backup uses demo DB version ${input.version}, `
      + 'which is newer than this site understands. Update LibraVault first.');
  }
  if (input.settings != null && !isPlainObject(input.settings)) {
    throw new Error('Backup "settings" is not an object.');
  }
  let sawCollection = false;
  for (const name of BACKUP_COLLECTIONS) {
    const rows = input[name];
    if (rows == null) continue;
    sawCollection = true;
    if (!Array.isArray(rows)) {
      throw new Error(`Backup collection "${name}" is not a list.`);
    }
    const ids = new Set();
    rows.forEach((row, i) => {
      if (!isPlainObject(row)) {
        throw new Error(`Backup collection "${name}" row ${i + 1} is not an object.`);
      }
      if (row.id == null || row.id === '') {
        throw new Error(`Backup collection "${name}" row ${i + 1} has no id.`);
      }
      const id = String(row.id);
      if (ids.has(id)) {
        throw new Error(`Backup collection "${name}" contains duplicate id "${id}".`);
      }
      ids.add(id);
      if (name === 'users' && !String(row.email || '').includes('@')) {
        throw new Error(`Backup user "${id}" has no valid email, so that account could never log in.`);
      }
    });
  }
  if (!sawCollection && !isPlainObject(input.settings)) {
    throw new Error('This file does not look like a LibraVault demo database '
      + '(no settings and no known collections).');
  }
  const db = clone(input);
  if (db.version == null) db.version = 1;
  return { db };
}

/**
 * Validate an import payload: either our export envelope or a raw demo
 * DB object (e.g. copied straight out of localStorage). Returns
 * { db, exportedAt, appVersion, summary }.
 */
export function validateBackup(input) {
  if (!isPlainObject(input)) {
    throw new Error('Backup file is not a JSON object. Choose a LibraVault admin backup (.json).');
  }
  let dbInput = input;
  let exportedAt = '';
  let appVersion = '';
  if (input.format != null || isPlainObject(input.db)) {
    if (input.format !== BACKUP_FORMAT) {
      throw new Error('This JSON file is not a LibraVault admin backup '
        + `(format "${String(input.format || 'unknown')}"). `
        + 'Library backups from Tools cannot be restored here.');
    }
    if (Number(input.backupVersion) > BACKUP_VERSION) {
      throw new Error(`This backup was made by a newer LibraVault (backup version `
        + `${input.backupVersion}). Update the site before restoring it.`);
    }
    dbInput = input.db;
    exportedAt = typeof input.exportedAt === 'string' ? input.exportedAt : '';
    appVersion = typeof input.appVersion === 'string' ? input.appVersion : '';
  }
  const { db } = validateDb(dbInput);
  return { db, exportedAt, appVersion, summary: summarizeDb(db) };
}

/** Record counts per collection (+ settings presence, admin count). */
export function summarizeDb(db) {
  const counts = {};
  let total = 0;
  for (const name of BACKUP_COLLECTIONS) {
    counts[name] = Array.isArray(db?.[name]) ? db[name].length : 0;
    total += counts[name];
  }
  // Unknown array keys (future collections) still count toward the total.
  const extra = {};
  if (isPlainObject(db)) {
    for (const [key, value] of Object.entries(db)) {
      if (Array.isArray(value) && !(key in counts)) {
        extra[key] = value.length;
        total += value.length;
      }
    }
  }
  const users = Array.isArray(db?.users) ? db.users : [];
  return {
    counts,
    extra,
    totalRecords: total,
    hasSettings: isPlainObject(db?.settings),
    admins: users.filter((u) => u?.role === 'admin').length,
    userEmails: users.map((u) => String(u?.email || '').toLowerCase())
  };
}

/* ───────────────────────── restore ───────────────────────── */

/**
 * Replace the demo DB with a validated backup and refresh the
 * settings/users caches to match. Caller must reload the page after
 * this (dataService holds the old DB in memory). Returns the summary.
 */
export function restoreBackup(input, { storage } = {}) {
  const store = resolveStorage(storage);
  const { db, summary } = validateBackup(input);
  try {
    store.setItem(DEMO_DB_KEY, JSON.stringify(db));
    if (isPlainObject(db.settings)) {
      store.setItem(SETTINGS_CACHE_KEY, JSON.stringify(db.settings));
    }
    const publicUsers = (Array.isArray(db.users) ? db.users : []).map((u) => {
      const { salt, passwordHash, ...rest } = u || {};
      return rest;
    });
    store.setItem(USERS_CACHE_KEY, JSON.stringify(publicUsers));
  } catch (err) {
    throw new Error('Restore could not be written to browser storage '
      + `(${err?.message || 'storage full or blocked'}). Nothing was reloaded; `
      + 'export a fresh backup of the current data before retrying.');
  }
  return summary;
}

/* ───────────────────────── CSV export ───────────────────────── */

/**
 * One CSV cell. Quotes when needed and neutralises spreadsheet formula
 * injection (a donor named "=cmd|..." must stay text in Excel/Sheets).
 */
export function csvCell(value) {
  let s = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Rows (objects) + column defs [{key, label?, format?}] → CSV text. */
export function rowsToCsv(rows, columns) {
  const head = columns.map((c) => csvCell(c.label || c.key)).join(',');
  const lines = (rows || []).map((row) => columns
    .map((c) => csvCell(c.format ? c.format(row?.[c.key], row) : row?.[c.key]))
    .join(','));
  // BOM so Excel opens UTF-8 (Bengali names/messages) correctly.
  return `\uFEFF${[head, ...lines].join('\r\n')}\r\n`;
}

/** ms epoch / ISO string / Firestore {seconds} → ISO string (or ''). */
export function csvDate(value) {
  if (value == null || value === '') return '';
  const ms = typeof value === 'object' && value.seconds != null
    ? Number(value.seconds) * 1000
    : (typeof value === 'number' ? value : Date.parse(value));
  if (!Number.isFinite(ms)) return String(value);
  const d = new Date(ms);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

const dateCol = (key, label) => ({ key, label: label || key, format: csvDate });

/**
 * CSV column sets. Users deliberately exclude salt/passwordHash —
 * spreadsheets get shared; password material must not ride along.
 */
export const CSV_COLUMNS = {
  users: [
    { key: 'id' }, { key: 'name' }, { key: 'email' }, { key: 'role' },
    dateCol('proUntil'), dateCol('createdAt'), dateCol('lastLoginAt'),
    { key: 'referralCode' }, { key: 'referredBy' }, { key: 'provider' }
  ],
  donations: [
    { key: 'id' }, { key: 'name' }, { key: 'email' }, { key: 'amount' },
    { key: 'currency' }, dateCol('date'), { key: 'status' },
    { key: 'method' }, { key: 'paymentId' }, { key: 'message' }
  ],
  transactions: [
    { key: 'id' }, { key: 'type' }, { key: 'amount' }, { key: 'currency' },
    { key: 'status' }, { key: 'mode' }, { key: 'method' },
    { key: 'paymentId' }, { key: 'email' }, { key: 'couponCode' },
    { key: 'discount' }, { key: 'originalAmount' }, dateCol('date')
  ]
};

/** CSV text for one collection of a DB object ('users'|'donations'|'transactions'). */
export function collectionToCsv(db, name) {
  const columns = CSV_COLUMNS[name];
  if (!columns) throw new Error(`No CSV export is defined for "${name}".`);
  return rowsToCsv(Array.isArray(db?.[name]) ? db[name] : [], columns);
}

/** Download filename stamp, local time: 20261219-1950. */
export function backupStamp(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}`
    + `-${p(date.getHours())}${p(date.getMinutes())}`;
}
