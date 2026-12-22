/**
 * Admin tab: backup — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 */
import { mountBackupPanel } from '../../components/backupPanel.js?v=20261222a';
import { esc, icon } from './shared.js?v=20261222a';

/* Responsive fixes scoped to this tab: the panel component
   (js/components/backupPanel.js) owns its own CSS, so these rules only
   even out its action buttons (full, tappable rows on narrow screens
   instead of ragged wrap) and let long chip/file names wrap. */
const CSS = `<style>
.lv5-backup{min-width:0}
.lv5-backup .lvbk-actions .lvbk-btn{flex:1 1 170px;min-width:0;text-align:center}
.lv5-backup .lvbk-chip,.lv5-backup .lvbk-card h2{overflow-wrap:anywhere}
@media (max-width:560px){
  .lv5-backup .lvbk-actions .lvbk-btn{flex-basis:140px}
  .lv5-backup .lvbk-drop{padding:18px 12px}
}
</style>`;

/* Backup tab (component: js/components/backupPanel.js) — slot only;
   bindPanel mounts it so it can own its file/preview state. */
export function view(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  return `${CSS}<div class="lv5-backup">${demoBanner()}${errorBanner()}
  <div id="adm-backup-slot" role="region" aria-label="Backup and restore"
    style="margin-top:18px;min-width:0"></div></div>`;
}

export function bind(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  const backupSlot = panel.querySelector('#adm-backup-slot');
  if (!backupSlot) return;
  try {
    mountBackupPanel(backupSlot, { demo: state.demo, currentUser: me, confirm: confirmBox });
  } catch (err) {
    /* Never leave a dead end: explain and offer a way forward. */
    console.error('[LibraVault] Backup panel failed to load:', err);
    backupSlot.innerHTML = `<section class="adm-card" style="margin-top:0">
      <h2><span class="ic">${icon('download', 19)}</span>Backup could not load</h2>
      <p class="sub">The backup panel hit an error (${esc(err?.message || 'unknown error')}).
      Your data is untouched. Reload the admin to try again, or check the
      browser console if it keeps happening.</p>
      <button type="button" class="adm-btn gold" id="adm-backup-reload">Reload admin</button>
      <button type="button" class="adm-btn" id="adm-backup-retry">Try again</button>
    </section>`;
    backupSlot.querySelector('#adm-backup-reload')
      ?.addEventListener('click', () => location.reload());
    backupSlot.querySelector('#adm-backup-retry')
      ?.addEventListener('click', () => { if (alive()) renderPanel(); });
  }
}
