/**
 * Admin → Backup tab: export the whole demo DB as JSON, export
 * users/donations/transactions as CSV, and restore a JSON backup
 * (preview + confirm first). All data work lives in
 * js/services/backupService.js; this file is only the UI.
 *
 * Mounted by js/pages/adminPage.js into the Backup tab slot:
 *   mountBackupPanel(slot, { demo, currentUser, confirm })
 * `confirm(title, body, label)` should resolve true/false (adminPage
 * passes its styled confirmBox; window.confirm is the fallback).
 *
 * After a restore the page reloads: dataService caches the demo DB in
 * memory, so without a reload the old data would keep being served
 * (and the next save would overwrite the restored DB).
 */
import { escapeHtml, icon } from '../utils/format.js?v=20261224b';
import { showToast } from './ui.js?v=20261224b';
import { APP_VERSION } from '../config/version.js?v=20261224b';
import {
  BACKUP_COLLECTIONS, MAX_BACKUP_BYTES, backupStamp, collectionToCsv,
  createBackup, readDemoDb, restoreBackup, summarizeDb, validateBackup
} from '../services/backupService.js?v=20261224b';

const esc = escapeHtml;
const LABELS = {
  users: 'Users', products: 'Products', posts: 'Blog posts',
  donations: 'Donations', transactions: 'Transactions', plans: 'Plans',
  subscriptions: 'Subscriptions', activity: 'Activity days',
  coupons: 'Coupons', referrals: 'Referrals'
};

const CSS = `
.lvbk{display:grid;gap:18px;min-width:0}
.lvbk-card{padding:20px;border-radius:18px;border:1px solid var(--card-border);
  background:linear-gradient(160deg,var(--card-top),var(--card-bottom));box-shadow:var(--card-shadow);min-width:0}
.lvbk-card h2{margin:0 0 4px;font-size:1.12rem;color:var(--text-primary);display:flex;align-items:center;gap:9px;flex-wrap:wrap}
.lvbk-card h2 .ic{color:var(--brand-gold);display:inline-flex}
.lvbk-sub{margin:0 0 16px;color:var(--text-muted);font-size:.9rem;line-height:1.65;overflow-wrap:anywhere}
.lvbk-sub b{color:var(--text-secondary)}
.lvbk-counts{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 16px}
.lvbk-chip{padding:5px 12px;border-radius:999px;font-size:.8rem;font-weight:700;
  border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-secondary)}
.lvbk-chip b{color:var(--brand-gold)}
.lvbk-actions{display:flex;flex-wrap:wrap;gap:10px}
.lvbk-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:44px;
  padding:9px 17px;border-radius:999px;cursor:pointer;border:1px solid var(--card-border);
  background:var(--pill-bg);color:var(--text-primary);font-size:.88rem;font-weight:700}
.lvbk-btn:hover{border-color:var(--card-border-hover)}
.lvbk-btn.gold{border:0;color:var(--text-inverse);
  background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold))}
.lvbk-btn.danger{color:var(--brand-crimson)}
.lvbk-btn:disabled{opacity:.5;cursor:not-allowed}
.lvbk-warn{margin-top:14px;padding:12px 15px;border-radius:14px;font-size:.88rem;line-height:1.65;
  border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft);color:var(--text-secondary)}
.lvbk-warn b{color:var(--brand-gold)}
.lvbk-drop{border:1.5px dashed var(--card-border);border-radius:16px;padding:22px 18px;text-align:center;
  color:var(--text-muted);line-height:1.65;font-size:.92rem;background:var(--bg-surface-low)}
.lvbk-drop.over{border-color:var(--brand-gold-border);background:var(--brand-gold-soft);color:var(--text-secondary)}
.lvbk-drop .lvbk-btn{margin-top:12px}
.lvbk-status{margin-top:14px;padding:12px 15px;border-radius:14px;font-size:.9rem;line-height:1.65;overflow-wrap:anywhere}
.lvbk-status.err{border:1px solid color-mix(in srgb,var(--brand-crimson) 55%,transparent);
  background:color-mix(in srgb,var(--brand-crimson) 10%,transparent);color:var(--text-secondary)}
.lvbk-status.err b{color:var(--brand-crimson)}
.lvbk-status.ok{border:1px solid color-mix(in srgb,var(--brand-emerald) 55%,transparent);
  background:color-mix(in srgb,var(--brand-emerald) 10%,transparent);color:var(--text-secondary)}
.lvbk-status.ok b{color:var(--brand-emerald)}
.lvbk-preview{margin-top:14px;padding:16px;border-radius:16px;border:1px solid var(--card-border);
  background:var(--bg-surface-low);min-width:0}
.lvbk-preview h3{margin:0 0 4px;font-size:1rem;color:var(--text-primary);overflow-wrap:anywhere}
.lvbk-preview p{margin:0 0 12px;color:var(--text-muted);font-size:.88rem;line-height:1.6;overflow-wrap:anywhere}
.lvbk-preview .lvbk-counts{margin-bottom:12px}
@media (max-width:719px){.lvbk-card{padding:16px}.lvbk-actions .lvbk-btn{flex:1 1 150px}}
`;

function downloadFile(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const countsHtml = (summary) => `<div class="lvbk-counts">
  ${BACKUP_COLLECTIONS.map((name) =>
    `<span class="lvbk-chip">${LABELS[name]} <b>${summary.counts[name]}</b></span>`).join('')}
  ${Object.entries(summary.extra).map(([name, n]) =>
    `<span class="lvbk-chip">${esc(name)} <b>${n}</b></span>`).join('')}
  <span class="lvbk-chip">Settings <b>${summary.hasSettings ? 'included' : 'missing'}</b></span>
</div>`;

export function mountBackupPanel(container, { demo = true, currentUser = null, confirm = null } = {}) {
  if (!container) return;
  let pending = null; // { fileName, parsed, summary, exportedAt, appVersion, warnings[] }
  let status = null; // { kind: 'err'|'ok', html }
  let restored = false;
  let busy = false;

  const askConfirm = confirm || ((title, body) => Promise.resolve(window.confirm(`${title}\n\n${body}`)));

  function currentSummary() {
    try { return { summary: summarizeDb(readDemoDb()), error: '' }; }
    catch (err) { return { summary: null, error: err?.message || 'Demo database unavailable.' }; }
  }

  function render() {
    const { summary, error } = demo ? currentSummary() : { summary: null, error: '' };
    const disabled = !demo || busy || restored;
    container.innerHTML = `<style>${CSS}</style><div class="lvbk">
      ${!demo ? `<section class="lvbk-card">
        <h2><span class="ic">${icon('lock', 19)}</span>Backup is for demo mode</h2>
        <p class="lvbk-sub">Firebase is connected, so live users, donations and settings are in
        <b>Firestore</b>, not in this browser. Exporting or restoring the local demo copy here
        would not touch live data and could mislead, so both are disabled.
        For a live backup use <b>Firebase Console → Firestore → Import/Export</b>
        (or <code>gcloud firestore export</code>), and keep a copy outside Google Cloud.</p>
      </section>` : `
      <section class="lvbk-card">
        <h2><span class="ic">${icon('download', 19)}</span>Export backup</h2>
        <p class="lvbk-sub">Download the <b>entire demo database</b> from this browser — settings,
        users, products, blog posts, donations, transactions, plans, subscriptions, activity,
        coupons and referrals — as one JSON file you can restore below or on another device.
        CSV files are for spreadsheets (users CSV never contains password data).</p>
        ${summary ? countsHtml(summary) : ''}
        ${error ? `<div class="lvbk-status err" role="alert"><b>Export unavailable.</b> ${esc(error)}</div>` : ''}
        <div class="lvbk-actions">
          <button type="button" class="lvbk-btn gold" data-lvbk="export-json" ${disabled || error ? 'disabled' : ''}>
            ${icon('download', 15)} Full backup (JSON)</button>
          <button type="button" class="lvbk-btn" data-lvbk="csv-users" ${disabled || error ? 'disabled' : ''}>
            ${icon('users', 15)} Users CSV</button>
          <button type="button" class="lvbk-btn" data-lvbk="csv-donations" ${disabled || error ? 'disabled' : ''}>
            ${icon('like', 15)} Donations CSV</button>
          <button type="button" class="lvbk-btn" data-lvbk="csv-transactions" ${disabled || error ? 'disabled' : ''}>
            ${icon('files', 15)} Transactions CSV</button>
        </div>
        <div class="lvbk-warn"><b>Keep the JSON private.</b> It contains user password hashes
        (that is what makes restored logins work), donation messages and payment records.
        Store it like a password file — never share it publicly or commit it to a repo.
        Not included: personal library/bookmarks, offline books, reviews, engagement data
        or your login session (reader library backup lives in Tools → Backup).</div>
      </section>

      <section class="lvbk-card">
        <h2><span class="ic">${icon('loop', 19)}</span>Restore backup</h2>
        <p class="lvbk-sub">Choose a LibraVault admin backup JSON. You will see exactly what is
        inside first, and nothing changes until you confirm. Restoring <b>replaces</b> the whole
        demo database in this browser, then reloads the page. Export a fresh backup first if
        the current data matters.</p>
        <div class="lvbk-drop" data-lvbk-drop>
          Drag &amp; drop a backup <b>.json</b> file here, or
          <br/><button type="button" class="lvbk-btn" data-lvbk="choose" ${disabled ? 'disabled' : ''}>
            ${icon('files', 15)} Choose backup file</button>
          <input type="file" accept=".json,application/json" data-lvbk-file hidden
            aria-label="Choose a LibraVault admin backup JSON file" />
        </div>
        ${pending ? `<div class="lvbk-preview">
          <h3 tabindex="-1" data-lvbk-preview-title>Ready to restore: ${esc(pending.fileName)}</h3>
          <p>${pending.exportedAt
            ? `Exported ${esc(new Date(pending.exportedAt).toLocaleString())}`
              + `${pending.appVersion ? ` from LibraVault v${esc(pending.appVersion)}` : ''}.`
            : 'Raw demo database file (no export date inside).'}
            ${pending.summary.totalRecords} records will replace the current
            ${summary ? summary.totalRecords : 0}.</p>
          ${countsHtml(pending.summary)}
          ${pending.warnings.map((w) => `<div class="lvbk-warn"><b>Warning:</b> ${esc(w)}</div>`).join('')}
          <div class="lvbk-actions" style="margin-top:14px">
            <button type="button" class="lvbk-btn gold" data-lvbk="restore" ${disabled ? 'disabled' : ''}>
              ${icon('loop', 15)} Restore this backup…</button>
            <button type="button" class="lvbk-btn" data-lvbk="clear" ${disabled ? 'disabled' : ''}>Choose a different file</button>
          </div>
        </div>` : ''}
        ${status ? `<div class="lvbk-status ${status.kind}" role="${status.kind === 'err' ? 'alert' : 'status'}">${status.html}</div>` : ''}
        ${restored ? `<div class="lvbk-actions" style="margin-top:14px">
          <button type="button" class="lvbk-btn gold" data-lvbk="reload">${icon('loop', 15)} Reload admin now</button>
        </div>` : ''}
      </section>`}
    </div>`;
    bind();
  }

  function fail(message) {
    status = { kind: 'err', html: `<b>Backup problem.</b> ${esc(message)}` };
    render();
  }

  async function handleFile(file) {
    if (!file || busy || restored) return;
    pending = null;
    status = null;
    if (file.size > MAX_BACKUP_BYTES) {
      fail(`"${file.name}" is ${(file.size / 1048576).toFixed(1)} MB — larger than the `
        + `${MAX_BACKUP_BYTES / 1048576} MB safety limit for a demo backup. `
        + 'Check that you picked the right file.');
      return;
    }
    busy = true;
    render();
    try {
      const text = await file.text();
      let parsed;
      try { parsed = JSON.parse(text); } catch {
        throw new Error(`"${file.name}" is not valid JSON. Choose the .json file `
          + 'downloaded from Admin → Backup → Full backup.');
      }
      const checked = validateBackup(parsed);
      const warnings = [];
      if (!checked.summary.admins) {
        warnings.push('This backup has NO admin account. After restoring and logging out, '
          + 'nobody could open the Admin Dashboard from this browser.');
      }
      const myEmail = String(currentUser?.email || '').toLowerCase();
      if (myEmail && !checked.summary.userEmails.includes(myEmail)) {
        warnings.push(`Your current account (${currentUser.email}) is not in this backup, `
          + 'so you will need a login that exists in the restored data.');
      }
      if (!checked.summary.hasSettings) {
        warnings.push('This backup has no site settings; current settings will be replaced '
          + 'by defaults on reload.');
      }
      pending = {
        fileName: file.name, parsed, summary: checked.summary,
        exportedAt: checked.exportedAt, appVersion: checked.appVersion, warnings
      };
      status = null;
    } catch (err) {
      pending = null;
      status = { kind: 'err', html: `<b>Cannot restore that file.</b> ${esc(err?.message || 'Unknown error.')}` };
    } finally {
      busy = false;
      render();
      container.querySelector('[data-lvbk-preview-title]')?.focus();
    }
  }

  async function doRestore() {
    if (!pending || busy || restored) return;
    const { summary } = currentSummary();
    const ok = await askConfirm(
      'Replace the demo database?',
      `Restore "${pending.fileName}" (${pending.summary.totalRecords} records: `
      + `${pending.summary.counts.users} users, ${pending.summary.counts.donations} donations, `
      + `${pending.summary.counts.transactions} transactions) over the current demo data`
      + `${summary ? ` (${summary.totalRecords} records)` : ''} in this browser? `
      + 'This cannot be undone unless you exported a backup first. '
      + 'The page will reload so every screen uses the restored data.'
      + (pending.warnings.length ? ` Warnings: ${pending.warnings.join(' ')}` : ''),
      'Restore backup');
    if (!ok) return;
    busy = true;
    render();
    try {
      const done = restoreBackup(pending.parsed);
      restored = true;
      pending = null;
      status = {
        kind: 'ok',
        html: `<b>Backup restored.</b> ${done.totalRecords} records written `
          + `(${done.counts.users} users, ${done.counts.donations} donations, `
          + `${done.counts.transactions} transactions). Reloading the admin in a few `
          + 'seconds so it reads the restored database — or reload now.'
      };
      showToast('Backup restored — reloading');
      setTimeout(() => { if (container.isConnected) window.location.reload(); }, 3500);
    } catch (err) {
      status = { kind: 'err', html: `<b>Restore failed.</b> ${esc(err?.message || 'Unknown error.')}` };
    } finally {
      busy = false;
      render();
    }
  }

  function bind() {
    container.querySelectorAll('[data-lvbk]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const action = btn.dataset.lvbk;
        try {
          if (action === 'export-json') {
            const backup = createBackup({ appVersion: APP_VERSION });
            downloadFile(`libravault-admin-backup-${backupStamp()}.json`,
              JSON.stringify(backup, null, 2), 'application/json');
            showToast('Full backup JSON downloaded — keep it private');
          } else if (action.startsWith('csv-')) {
            const name = action.slice(4);
            downloadFile(`libravault-${name}-${backupStamp()}.csv`,
              collectionToCsv(readDemoDb(), name), 'text/csv;charset=utf-8');
            showToast(`${LABELS[name]} CSV downloaded`);
          } else if (action === 'choose') {
            container.querySelector('[data-lvbk-file]')?.click();
          } else if (action === 'clear') {
            pending = null; status = null; render();
          } else if (action === 'restore') {
            await doRestore();
          } else if (action === 'reload') {
            window.location.reload();
          }
        } catch (err) {
          fail(err?.message || 'Something went wrong. Please try again.');
        }
      });
    });
    const input = container.querySelector('[data-lvbk-file]');
    input?.addEventListener('change', () => {
      handleFile(input.files?.[0]);
      input.value = ''; // same file can be re-chosen after an error
    });
    const drop = container.querySelector('[data-lvbk-drop]');
    if (drop) {
      ['dragenter', 'dragover'].forEach((type) => drop.addEventListener(type, (e) => {
        e.preventDefault();
        drop.classList.add('over');
      }));
      ['dragleave', 'drop'].forEach((type) => drop.addEventListener(type, (e) => {
        e.preventDefault();
        drop.classList.remove('over');
      }));
      drop.addEventListener('drop', (e) => handleFile(e.dataTransfer?.files?.[0]));
    }
  }

  render();
}
