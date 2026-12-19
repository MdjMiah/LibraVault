/**
 * Admin tab: engagement — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 */
import { esc, icon, money, fmtDate } from './shared.js?v=20261219r';
import { showToast } from '../../components/ui.js?v=20261219r';
import { commerceStats, listSubscribers, removeSubscriber, listGifts, revokeGift, listPriceAlerts, removePriceAlert, listQuizResults } from '../../services/commerceService.js?v=20261219r';


/* Responsive fixes scoped to this tab (shell CSS lives in adminPage.js):
   stat cards were one-per-row below ~400px (the shell grid minimum is
   180px), making the tab thousands of pixels tall on phones — two per
   row with the fifth spanning full width instead. Heading pills also
   sat 10px low (the shell .adm-pill top margin) — zeroed inline below. */
const CSS = `<style>
.lv5-eng{min-width:0}
.lv5-eng .adm-stats{grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr))}
.lv5-eng .adm-stat{min-width:0}
.lv5-eng .adm-stat .l{align-items:flex-start}
.lv5-eng .adm-stat .l .ic{margin-top:2px;flex:0 0 auto}
.lv5-eng .adm-card>.sub{overflow-wrap:anywhere}
.lv5-eng .adm-table td .cell{overflow-wrap:anywhere}
.lv5-eng .adm-btn{max-width:100%;text-align:center}
@media (max-width:560px){
  .lv5-eng .adm-stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  .lv5-eng .adm-stat{padding:14px}
  .lv5-eng .adm-stat:last-child{grid-column:1/-1}
  .lv5-eng .adm-stat .n{font-size:1.5rem}
  .lv5-eng .adm-table td .adm-btn{padding:9px 14px}
  .lv5-eng .adm-empty{padding:20px 14px}
}
</style>`;

export function view(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  const st = commerceStats();
  const subs = listSubscribers();
  const gifts = listGifts();
  const alerts = listPriceAlerts();
  const quiz = listQuizResults().slice(0, 20);
  const cards = [
    ['mail', st.subscribers, `Newsletter subscribers${st.unsubscribed ? ` (${st.unsubscribed} unsubscribed)` : ''}`],
    ['gift', st.activeGifts, `Active gift codes (${st.redeemedGifts} redeemed)`],
    ['bell', st.activeAlerts, `Watching price alerts (${st.triggeredAlerts} triggered)`],
    ['heart', st.wishlistItems, 'Wishlisted products (this device)'],
    ['trophy', st.quizPlays, 'Daily quiz plays (this device)']
  ];
  const table = (head, rows, empty) => rows.length
    ? `<div class="adm-table-wrap"><table class="adm-table">
        <thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
        <tbody>${rows.join('')}</tbody></table></div>`
    : `<div class="adm-empty">${empty}</div>`;
  return `${CSS}<div class="lv5-eng">${demoBanner()}${errorBanner()}
  <div class="adm-stats">${cards.map(([ic, n, l]) => `
    <div class="adm-stat"><div class="n">${esc(n)}</div>
    <div class="l"><span class="ic">${icon(ic, 15)}</span>${esc(l)}</div></div>`).join('')}</div>

  <section class="adm-card"><h2><span class="ic">${icon('mail', 19)}</span>Newsletter — The Vault Letter
    <span class="adm-pill on" style="margin-top:0">${st.subscribers} active</span></h2>
    <p class="sub">Demo subscriber list stored on this device (footer, blog, donate, redeem signups).
      Export before connecting a mail service; sending itself needs that service.</p>
    ${subs.length ? `<div style="display:flex;gap:9px;flex-wrap:wrap;margin-bottom:6px">
      <button type="button" class="adm-btn" id="adm-eng-export">${icon('download', 15)} Export subscribers CSV</button>
      <a class="adm-btn" href="/blog" data-nav>View signup on blog</a></div>` : ''}
    ${table(['Email', 'Source', 'Status', 'Since', 'Action'], subs.map((x) => `<tr>
      <td data-label="Email"><span class="cell"><b>${esc(x.email)}</b></span></td>
      <td data-label="Source"><span class="cell">${esc(x.source || 'footer')}</span></td>
      <td data-label="Status"><span class="cell">${x.status === 'active' ? 'Active' : 'Unsubscribed'}</span></td>
      <td data-label="Since"><span class="cell">${fmtDate(x.createdAt)}</span></td>
      <td data-label="Action"><span class="cell">
        <button type="button" class="adm-btn danger" data-eng-remove-sub="${esc(x.id)}">Remove</button></span></td>
    </tr>`), '<b>No subscribers yet.</b><br/>Signups from the footer, blog and donate pages will appear here.')}
  </section>

  <section class="adm-card"><h2><span class="ic">${icon('gift', 19)}</span>Gift Pro codes
    <span class="adm-pill on" style="margin-top:0">${st.activeGifts} active</span></h2>
    <p class="sub">Codes minted at gift checkout (/pro, /redeem). Redeeming adds the plan days to the
      recipient account. Revoke an active code to cancel it before use.</p>
    ${table(['Code', 'Recipient', 'Plan', 'Amount', 'Status', 'Action'], gifts.map((g) => `<tr>
      <td data-label="Code"><span class="cell"><b>${esc(g.code)}</b><br/>${fmtDate(g.createdAt)} · ${esc(g.mode || 'demo')}</span></td>
      <td data-label="Recipient"><span class="cell"><b>${esc(g.recipientName || '—')}</b><br/>${esc(g.recipientEmail)}</span></td>
      <td data-label="Plan"><span class="cell">${esc(g.planName)} · ${esc(g.days)} days</span></td>
      <td data-label="Amount"><span class="cell">${money(g.amount)}</span></td>
      <td data-label="Status"><span class="cell">${esc(g.status)}${g.redeemedAt ? `<br/>${fmtDate(g.redeemedAt)}` : ''}</span></td>
      <td data-label="Action"><span class="cell">${g.status === 'active'
        ? `<button type="button" class="adm-btn danger" data-eng-revoke-gift="${esc(g.id)}">Revoke</button>` : '—'}</span></td>
    </tr>`), '<b>No gifts yet.</b><br/>When someone gifts Pro, the code and recipient will be listed here.')}
  </section>

  <section class="adm-card"><h2><span class="ic">${icon('bell', 19)}</span>Price alerts
    <span class="adm-pill on" style="margin-top:0">${st.activeAlerts} watching</span></h2>
    <p class="sub">Product price-drop signups. In demo mode a simulated drop triggers them;
      live alerts need a mail service to actually send.</p>
    ${table(['Product', 'Email', 'Target', 'Status', 'Action'], alerts.map((a) => `<tr>
      <td data-label="Product"><span class="cell"><b>${esc(a.productName)}</b></span></td>
      <td data-label="Email"><span class="cell">${esc(a.email)}</span></td>
      <td data-label="Target"><span class="cell">${money(a.targetPrice)}</span></td>
      <td data-label="Status"><span class="cell">${a.status === 'triggered'
        ? `Triggered at ${money(a.notifiedPrice)}` : 'Watching'}</span></td>
      <td data-label="Action"><span class="cell">
        <button type="button" class="adm-btn danger" data-eng-remove-alert="${esc(a.id)}">Remove</button></span></td>
    </tr>`), '<b>No price alerts yet.</b><br/>Alerts set on product pages will appear here.')}
  </section>

  <section class="adm-card"><h2><span class="ic">${icon('trophy', 19)}</span>Recent daily-quiz plays</h2>
    <p class="sub">Latest results on this device. Points feed the leaderboard as each reader’s best score of the day.</p>
    ${table(['Reader', 'Date', 'Score', 'Points'], quiz.map((q) => `<tr>
      <td data-label="Reader"><span class="cell"><b>${esc(q.name || q.userId)}</b></span></td>
      <td data-label="Date"><span class="cell">${esc(q.date)}</span></td>
      <td data-label="Score"><span class="cell">${esc(q.correct)}/${esc(q.total)} correct</span></td>
      <td data-label="Points"><span class="cell"><b>${esc(q.points)} pts</b></span></td>
    </tr>`), '<b>No quiz plays yet.</b><br/>Results from <a href="/quiz" data-nav style="color:var(--brand-gold);font-weight:700">/quiz</a> will appear here.')}
  </section></div>`;
}

export function bind(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  /* Engagement tab actions */
  panel.querySelectorAll('[data-eng-remove-sub]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      if (!await confirmBox('Remove subscriber?', 'This deletes the signup record on this device.', 'Remove')) { btn.disabled = false; return; }
      removeSubscriber(btn.dataset.engRemoveSub);
      showToast('Subscriber removed');
      if (alive()) renderPanel();
    }));
  panel.querySelectorAll('[data-eng-revoke-gift]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      if (!await confirmBox('Revoke gift code?', 'The recipient will no longer be able to redeem it.', 'Revoke')) { btn.disabled = false; return; }
      revokeGift(btn.dataset.engRevokeGift);
      showToast('Gift code revoked');
      if (alive()) renderPanel();
    }));
  panel.querySelectorAll('[data-eng-remove-alert]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      if (!await confirmBox('Remove price alert?', 'This deletes the price-drop signup on this device.', 'Remove')) { btn.disabled = false; return; }
      removePriceAlert(btn.dataset.engRemoveAlert);
      showToast('Price alert removed');
      if (alive()) renderPanel();
    }));
  panel.querySelector('#adm-eng-export')?.addEventListener('click', () => {
    const rows = [['email', 'source', 'status', 'createdAt'],
      ...listSubscribers().map((x) => {
        const d = new Date(x.createdAt || 0);
        return [x.email, x.source || '', x.status,
          Number.isNaN(d.getTime()) ? '' : d.toISOString()];
      })];
    /* Leading = + - @ would run as a formula when the CSV is opened in
       a spreadsheet — neutralise with a leading apostrophe. */
    const cell = (c) => `"${String(c ?? '').replace(/"/g, '""')
      .replace(/^[=+\-@\t\r]/, "'$&")}"`;
    const csv = rows.map((r) => r.map(cell).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'libravault-subscribers.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    showToast('Subscribers CSV downloaded');
  });
}
