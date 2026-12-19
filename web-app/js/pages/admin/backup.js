/**
 * Admin tab: backup — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 */
import { mountBackupPanel } from '../../components/backupPanel.js?v=20261219k';

/* Backup tab (component: js/components/backupPanel.js) — slot only;
   bindPanel mounts it so it can own its file/preview state. */
export function view(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  return `${demoBanner()}${errorBanner()}<div id="adm-backup-slot" style="margin-top:18px"></div>`;
}

export function bind(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  const backupSlot = panel.querySelector('#adm-backup-slot');
  if (backupSlot) mountBackupPanel(backupSlot, { demo: state.demo, currentUser: me, confirm: confirmBox });
}
