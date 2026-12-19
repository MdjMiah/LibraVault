/**
 * Admin tab: donations — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 */
import { esc, icon, money, num, fmtDate } from './shared.js';

export function view(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  const total = state.donations.reduce((a, d) => a + num(d.amount), 0);
  const list = state.donations.length ? `<div class="adm-table-wrap"><table class="adm-table">
    <thead><tr><th>Donor</th><th>Amount</th><th>Date</th><th>Status</th></tr></thead>
    <tbody>${state.donations.map((d) => `<tr>
      <td data-label="Donor"><span class="cell"><b>${esc(d.name || d.donorName || 'Anonymous')}</b>
        ${(d.email || d.donorEmail) ? `<br/>${esc(d.email || d.donorEmail)}` : ''}</span></td>
      <td data-label="Amount"><span class="cell"><b>${money(d.amount)}</b></span></td>
      <td data-label="Date"><span class="cell">${fmtDate(d.createdAt ?? d.date)}</span></td>
      <td data-label="Status"><span class="cell">${esc(d.status || d.method || 'Received')}</span></td>
    </tr>`).join('')}</tbody></table></div>`
    : `<div class="adm-empty"><b>No donations yet.</b><br/>When supporters donate, every contribution
       will be listed here. Set donation amounts in the Settings tab.</div>`;
  return `${demoBanner()}${errorBanner()}
  <section class="adm-card"><h2><span class="ic">${icon('like', 19)}</span>Donations
    <span class="adm-pill on">${money(total)} total • ${state.donations.length} donations</span></h2>
    <p class="sub">Every donation received through the site, newest data from your database.</p>
    ${list}</section>`;
}

export function bind() { /* no interactive controls on this tab */ }
