/**
 * Admin tab: donations — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 *
 * Tab-scoped CSS (.lvd …) lives here so this tab stays polished at every
 * width without touching the shell stylesheet in adminPage.js. It is
 * removed with the panel markup when another tab opens.
 */
import { esc, icon, money, num, fmtDate } from './shared.js?v=20261222b';

const CSS = `<style>
.lvd>.adm-banner:first-child{margin-top:0}
.lvd h2 .adm-pill,.lvd .adm-table .adm-pill{margin-top:0;white-space:nowrap}
.lvd .adm-stats{margin-top:18px}
.lvd .adm-table{min-width:680px}
.lvd .adm-table th,.lvd .adm-table td{overflow-wrap:normal}
.lvd .adm-table .nowrap{white-space:nowrap}
.lvd .adm-table .num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.lvd .cellsub{display:block;margin-top:2px;color:var(--text-muted);font-size:.82rem;
  line-height:1.5;overflow-wrap:anywhere}
.lvd button:focus-visible,.lvd a:focus-visible{outline:2px solid var(--brand-gold);outline-offset:2px}
@media (max-width:1100px){
  .lvd .adm-table-wrap{overflow:visible;border:0;border-radius:0}
  .lvd .adm-table{min-width:0;background:none}
  .lvd .adm-table thead{display:none}
  .lvd .adm-table,.lvd .adm-table tbody,.lvd .adm-table tr,.lvd .adm-table td{display:block;width:100%}
  .lvd .adm-table tr{margin-bottom:12px;padding:8px 14px;border-radius:16px;
    border:1px solid var(--card-border);
    background:linear-gradient(160deg,var(--card-top),var(--card-bottom))}
  .lvd .adm-table td{display:flex;align-items:center;justify-content:space-between;gap:14px;
    padding:9px 0;border-bottom:1px solid var(--divider-subtle);text-align:right}
  .lvd .adm-table td:last-child{border-bottom:0}
  .lvd .adm-table td::before{content:attr(data-label);flex:0 0 auto;text-align:left;
    color:var(--text-muted);font-size:.7rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
  .lvd .adm-table td .cell{min-width:0;overflow-wrap:anywhere}
  .lvd .adm-table td:first-child{display:block;text-align:left;padding:12px 0 10px}
  .lvd .adm-table td:first-child::before{display:none}
  .lvd .adm-table td:first-child b{font-size:1rem}
}
@media (max-width:719px){
  .lvd .adm-stats{grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
  .lvd .adm-stat{padding:14px 12px}
  .lvd .adm-stat .n{font-size:1.2rem}
  .lvd .adm-stat .l{font-size:.76rem}
  .lvd .adm-stat .l .ic{display:none}
  .lvd .adm-empty .adm-btn{width:100%}
}
</style>`;

const statusPill = (status) => {
  const s = String(status || 'Received');
  const k = s.toLowerCase();
  const cls = /received|paid|completed|success|captured/.test(k) ? 'on'
    : /pending|processing|created|initiated/.test(k) ? 'warn'
    : /failed|refunded|cancel|void/.test(k) ? 'off' : '';
  return `<span class="adm-pill ${cls}">${esc(s)}</span>`;
};
const isCounted = (d) => !/failed|refunded|cancel|void/i.test(String(d.status || ''));

export function view(ctx) {
  const { state, demoBanner, errorBanner } = ctx;
  const counted = state.donations.filter(isCounted);
  const total = counted.reduce((a, d) => a + num(d.amount), 0);
  const refunded = state.donations
    .filter((d) => /refunded/i.test(String(d.status || '')))
    .reduce((a, d) => a + num(d.amount), 0);
  const average = counted.length ? total / counted.length : 0;
  const list = state.donations.length ? `<div class="adm-table-wrap"><table class="adm-table">
    <thead><tr><th scope="col">Donor</th><th scope="col" class="num">Amount</th>
      <th scope="col">Method</th><th scope="col">Date</th><th scope="col">Status</th></tr></thead>
    <tbody>${state.donations.map((d) => `<tr>
      <td data-label="Donor"><span class="cell"><b>${esc(d.name || d.donorName || 'Anonymous')}</b>
        ${(d.email || d.donorEmail) ? `<span class="cellsub">${esc(d.email || d.donorEmail).replace('@', '@<wbr>')}</span>` : ''}</span></td>
      <td data-label="Amount" class="num"><span class="cell"><b>${money(d.amount)}</b></span></td>
      <td data-label="Method" class="nowrap"><span class="cell">${esc(d.method || '—')}</span></td>
      <td data-label="Date" class="nowrap"><span class="cell">${fmtDate(d.createdAt ?? d.date)}</span></td>
      <td data-label="Status"><span class="cell">${statusPill(d.status)}</span></td>
    </tr>`).join('')}</tbody></table></div>`
    : `<div class="adm-empty"><b>No donations yet.</b><br/>When supporters donate, every contribution
       will be listed here. Donation amounts are set in the Payments tab.
       <br/><button type="button" class="adm-btn gold" data-goto="payments">Set donation amounts</button></div>`;
  return `${CSS}<div class="lvd">${demoBanner()}${errorBanner()}
  <div class="adm-stats">
    <div class="adm-stat"><div class="n">${money(total)}</div>
      <div class="l"><span class="ic">${icon('like', 15)}</span>Received total${refunded ? ` (${money(refunded)} refunded)` : ''}</div></div>
    <div class="adm-stat"><div class="n">${state.donations.length}</div>
      <div class="l"><span class="ic">${icon('users', 15)}</span>Donations</div></div>
    <div class="adm-stat"><div class="n">${money(Math.round(average))}</div>
      <div class="l"><span class="ic">${icon('wave', 15)}</span>Average donation</div></div>
  </div>
  <section class="adm-card"><h2><span class="ic">${icon('like', 19)}</span>Donations
    <span class="adm-pill on">${money(total)} received</span>
    <span class="adm-pill">${state.donations.length} donations</span></h2>
    <p class="sub">Every donation received through the site, from your database.
    Refunded or failed donations are listed but not counted in the total.</p>
    ${list}</section></div>`;
}

export function bind(ctx) {
  const { panel, goto } = ctx;
  panel.querySelectorAll('[data-goto]').forEach((btn) =>
    btn.addEventListener('click', () => goto(btn.dataset.goto)));
}
