/** Dashboard section: Notifications. */
import { icon } from '../../utils/format.js?v=20261222c';
import { notificationCardHtml, bindNotificationCard } from '../../components/notificationCard.js?v=20261222c';

/* Scoped responsive fixes (specialist audit 2026-12-19): the switch was a
   52x30 tap target and the test button 37px tall on phones; the disabled
   gold test button was near-white on pale gold in light theme; action
   buttons wrapped ragged. Visual switch size is unchanged — an invisible
   ::before extends its hit area to 44px tall. */
const STYLE = `<style>
#dash-notifications .lv-notif-card{padding:clamp(16px,4vw,20px)}
#dash-notifications .lv-notif-head>div{min-width:0}
#dash-notifications .lv-notif-title{overflow-wrap:anywhere}
#dash-notifications .lv-switch::before{content:'';position:absolute;inset:-7px -4px}
#dash-notifications .lv-notif-btn{min-height:44px;justify-content:center;text-align:center}
#dash-notifications .lv-notif-btn:disabled{opacity:.8;color:var(--text-secondary)}
#dash-notifications .lv-notif-btn.gold:disabled{background:var(--pill-bg);border:1px solid var(--card-border)}
@media (max-width:560px){
  #dash-notifications .lv-notif-actions{display:grid;grid-template-columns:1fr}
}
</style>`;

export function render() {
  return `
    ${STYLE}
    <section class="dash-section" id="dash-notifications">
      <h2><span class="ic">${icon('bell', 20)}</span>Notifications</h2>
      <p class="sub">Announcements and streak nudges as browser notifications on this device.</p>
      ${notificationCardHtml()}
    </section>`;
}
export function bind(root) { bindNotificationCard(root); }
