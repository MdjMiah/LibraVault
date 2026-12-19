/**
 * Admin tab: analytics — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 *
 * Layout polish for this tab only lives in the scoped <style> below
 * (.adm-an …) so the shared shell CSS in adminPage.js stays untouched.
 * Breakpoints are viewport-based; the panel is ~260px narrower than the
 * viewport above 860px (sidebar) and full-width below it.
 */
import { esc, icon, money, num } from './shared.js?v=20261219o';
import { showToast } from '../../components/ui.js?v=20261219o';
import { listDownloadEvents, clearDownloadEvents } from '../../services/dataService.js?v=20261219o';

const STYLE = `<style>
.adm-an>*:first-child{margin-top:0}
.adm-an .adm-banner{line-height:1.6}
/* Stat cards: fixed column counts per breakpoint — no orphan card
   (5 = 5 / 3+2 / 2+2+full), equal heights, one-line label + sub-note. */
.adm-an .adm-stats{grid-template-columns:repeat(5,minmax(0,1fr));gap:14px}
.adm-an .adm-stat{display:flex;flex-direction:column;justify-content:center;padding:16px 18px;min-width:0}
.adm-an .adm-stat .n{font-size:clamp(1.45rem,2.2vw,1.85rem);font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.adm-an .adm-stat .l{align-items:flex-start;line-height:1.4;overflow-wrap:anywhere}
.adm-an .adm-stat .l .ic{flex:0 0 auto;margin-top:2px}
.adm-an .adm-stat .s{margin-top:2px;color:var(--text-muted);font-size:.76rem;line-height:1.4;overflow-wrap:anywhere}
@media (max-width:1199px){.adm-an .adm-stats{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:480px){
  .adm-an .adm-stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  .adm-an .adm-stat{padding:14px}
  .adm-an .adm-stat:last-child{grid-column:1/-1}
}
/* Charts: a balanced 2x2 from tablet up (never 3+1 with dead space),
   one per row on phones. Bars sit on a baseline with faint gridlines;
   weekday labels live in their own row under the baseline. */
.adm-an .adm-charts{grid-template-columns:repeat(2,minmax(0,1fr))}
@media (max-width:699px){.adm-an .adm-charts{grid-template-columns:minmax(0,1fr)}}
.adm-an .adm-chart{display:flex;flex-direction:column;padding:18px}
.adm-an .adm-chart-head b{font-variant-numeric:tabular-nums;white-space:nowrap}
.adm-an .adm-bars{align-items:flex-end;height:128px;padding-top:6px;
  border-bottom:1px solid var(--divider-subtle);
  background:repeating-linear-gradient(180deg,transparent 0,transparent 31px,var(--divider-subtle) 31px,var(--divider-subtle) 32px)}
.adm-an .adm-bar-col{justify-content:flex-end}
.adm-an .adm-bar{max-width:30px;border-radius:6px 6px 0 0;opacity:.72}
.adm-an .adm-bar-col:hover .adm-bar{opacity:1}
.adm-an .adm-bar.has-real{opacity:1}
.adm-an .adm-bar-labels{display:flex;gap:4px;margin-top:6px}
.adm-an .adm-bar-labels span{flex:1 1 0;min-width:0;text-align:center;font-size:.64rem;line-height:1;color:var(--text-muted)}
.adm-an .adm-bar-labels span.today{color:var(--brand-gold);font-weight:800}
.adm-an .adm-chart-foot{margin-top:7px;font-variant-numeric:tabular-nums}
/* Top items: separated rows, title clamped to two lines so a long
   title can never push the count pill out of line. */
.adm-an .adm-top{gap:0}
.adm-an .adm-top-row{padding:11px 0;border-bottom:1px solid var(--divider-subtle)}
.adm-an .adm-top-row:first-child{padding-top:2px}
.adm-an .adm-top-row:last-child{padding-bottom:2px;border-bottom:0}
.adm-an .adm-top-main b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.4}
.adm-an .adm-top-bar{height:8px}
.adm-an .adm-top-bar i{min-width:10px}
.adm-an .adm-top-row .adm-pill{white-space:nowrap;font-variant-numeric:tabular-nums}
/* Recent downloads table: fixed columns, the date never wraps,
   long identifiers/filenames break inside their own cell. */
.adm-an .adm-card>h2 .adm-pill{margin-top:0}
.adm-an .adm-table{table-layout:fixed;min-width:0}
.adm-an .adm-table th,.adm-an .adm-table td{padding:11px 14px;vertical-align:top}
.adm-an .adm-table .c-file{width:34%}
.adm-an .adm-table .c-item{width:42%}
.adm-an .adm-table .c-when{width:24%}
.adm-an .adm-table td.when{white-space:nowrap;font-variant-numeric:tabular-nums}
.adm-an .adm-table .ident{font-family:var(--font-mono);font-size:.78rem;word-break:break-all}
.adm-an .adm-table td b{overflow-wrap:anywhere}
@media (max-width:719px){
  /* Shell turns the table into label/value cards here. */
  .adm-an .adm-table td{align-items:flex-start}
  .adm-an .adm-table td .cell{text-align:right;overflow-wrap:anywhere}
  .adm-an .adm-table td.when{white-space:normal}
}
@media (max-width:480px){.adm-an .adm-actions .adm-btn{width:100%}}
.adm-an .adm-btn:focus-visible,.adm-an a:focus-visible{outline:2px solid var(--brand-gold);outline-offset:2px}
</style>`;

/* ---------- Analytics (demo series + real local download events) ---------- */
// Deterministic demo value for a day+metric: stable across renders
// (same day always shows the same bar), weekend-boosted, no storage.
function demoValue(dayKey, metric, min, max, weekendBoost = 1.25) {
  let h = 2166136261;
  const str = `${dayKey}:${metric}`;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  const frac = ((h >>> 0) % 1000) / 1000;
  const dow = new Date(`${dayKey}T12:00:00`).getDay();
  const boost = (dow === 0 || dow === 6) ? weekendBoost : 1;
  return Math.round((min + frac * (max - min)) * boost);
}
const dayKeyOf = (ms) => {
  const d = new Date(ms);
  return Number.isNaN(d.getTime()) ? '' :
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function analyticsSeries(state) {
  const days = [];
  const today = new Date(); today.setHours(12, 0, 0, 0);
  for (let i = 13; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400000);
    days.push({
      key: dayKeyOf(d.getTime()),
      label: d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' }),
      short: d.toLocaleDateString(undefined, { weekday: 'narrow' }),
      downloads: 0, views: 0, users: 0, earnings: 0, realDownloads: 0
    });
  }
  const byKey = new Map(days.map((d) => [d.key, d]));
  for (const d of days) {
    d.views = demoValue(d.key, 'views', 850, 2300);
    d.downloads = demoValue(d.key, 'downloads', 55, 210);
    d.users = demoValue(d.key, 'users', 3, 26, 1.1);
    d.earnings = demoValue(d.key, 'earnings', 0, 650, 1.15);
  }
  // Real local download events merge on top of the demo downloads.
  let events = [];
  try { events = listDownloadEvents() || []; } catch { events = []; }
  for (const e of events) {
    const day = byKey.get(dayKeyOf(e.at));
    if (day) { day.downloads += 1; day.realDownloads += 1; }
  }
  // Real signups and real money (transactions, else donations).
  for (const u of state.users) {
    const day = byKey.get(dayKeyOf(u.createdAt));
    if (day) day.users += 1;
  }
  const moneyRows = state.transactions !== null
    ? state.transactions.filter((t) => !t.status || /success|paid|received/i.test(t.status))
    : state.donations;
  for (const t of moneyRows) {
    const day = byKey.get(dayKeyOf(t.date ?? t.createdAt));
    if (day) day.earnings += num(t.amount);
  }
  return { days, events };
}

function barChart(title, sub, days, field, fmt) {
  const max = Math.max(1, ...days.map((d) => d[field]));
  const total = days.reduce((a, d) => a + d[field], 0);
  return `<div class="adm-chart">
    <div class="adm-chart-head"><h3>${title}</h3><b>${esc(fmt(total))}</b></div>
    <p class="adm-chart-sub">${sub}</p>
    <div class="adm-bars" role="img" aria-label="${esc(title)}: ${esc(fmt(total))} in the last 14 days">
      ${days.map((d) => `<div class="adm-bar-col" title="${esc(d.label)} — ${esc(fmt(d[field]))}${field === 'downloads' && d.realDownloads ? ` (incl. ${d.realDownloads} real on this browser)` : ''}">
        <div class="adm-bar${field === 'downloads' && d.realDownloads ? ' has-real' : ''}"
          style="height:${Math.max(3, Math.round((d[field] / max) * 100))}%"></div></div>`).join('')}
    </div>
    <div class="adm-bar-labels" aria-hidden="true">${days.map((d, i) =>
      `<span${i === days.length - 1 ? ' class="today"' : ''}>${esc(d.short)}</span>`).join('')}</div>
    <div class="adm-chart-foot"><span>${esc(days[0].label)}</span><span>last 14 days</span><span>${esc(days[days.length - 1].label)}</span></div>
  </div>`;
}

export function view(ctx) {
  const { state, demoBanner, errorBanner } = ctx;
  const { days, events } = analyticsSeries(state);
  const sum = (f) => days.reduce((a, d) => a + d[f], 0);
  const real14 = days.reduce((a, d) => a + d.realDownloads, 0);
  const realToday = days[days.length - 1].realDownloads;
  // Top items: real local downloads first, demo rows pad the list.
  const topMap = new Map();
  for (const e of events) {
    const key = e.identifier || e.title || 'Download';
    const row = topMap.get(key) || { identifier: e.identifier || '', title: e.title || key, count: 0, real: true };
    row.count += 1;
    topMap.set(key, row);
  }
  const top = [...topMap.values()].sort((a, b) => b.count - a.count);
  const demoTop = [
    ['alice_in_wonderland_librivox', "Alice's Adventures in Wonderland (audio)", 412],
    ['amusementsinmath16713gut', 'Amusements in Mathematics (book)', 356],
    ['charlie_chaplin_film_fest', 'Charlie Chaplin Festival (film)', 298],
    ['pride_and_prejudice_librivox', 'Pride and Prejudice (audio)', 264],
    ['dracula_librivox', 'Dracula (audio)', 231]
  ].map(([identifier, title, count]) => ({ identifier, title, count, real: false }));
  const topRows = [...top, ...demoTop.filter((d) => !topMap.has(d.identifier))].slice(0, 8);
  const topMax = Math.max(1, ...topRows.map((r) => r.count));
  const recent = events.slice(0, 8);
  const whenFmt = (at) => new Date(at).toLocaleString(undefined,
    { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const stat = (ic, n, label, sub) => `
    <div class="adm-stat"><div class="n">${esc(n)}</div>
      <div class="l"><span class="ic">${icon(ic, 15)}</span>${label}</div>
      <div class="s">${sub}</div></div>`;
  return `${STYLE}<div class="adm-an">${demoBanner()}${errorBanner()}
  <div class="adm-banner"><b>How to read this:</b> views and the base of each chart are
  <b>demo data</b> (no analytics backend connected yet). <b>Real</b> numbers merged in:
  downloads started on <b>this browser</b> (${events.length} recorded, ${real14} in 14 days),
  actual user signups, and actual donation/payment amounts. Connect Firebase + an
  analytics service later to replace the demo base with site-wide truth.</div>
  <div class="adm-stats">
    ${stat('download', sum('downloads').toLocaleString('en-IN'), 'Downloads • 14d', `incl. ${real14} real here`)}
    ${stat('explore', sum('views').toLocaleString('en-IN'), 'Page views • 14d', 'demo data')}
    ${stat('users', sum('users').toLocaleString('en-IN'), 'New users • 14d', 'demo + real signups')}
    ${stat('like', money(sum('earnings')), 'Earnings • 14d', 'demo + real payments')}
    ${stat('check', realToday, 'Real downloads today', 'this browser')}
  </div>
  <section class="adm-card"><h2><span class="ic">${icon('wave', 19)}</span>Last 14 days</h2>
    <p class="sub">Daily bars — hover/tap a bar for the exact day. Gold-highlighted download
    bars include real downloads from this browser.</p>
    <div class="adm-charts">
      ${barChart('Downloads', 'Demo base + real local events', days, 'downloads', (n) => n.toLocaleString('en-IN'))}
      ${barChart('Page views', 'Demo until analytics is connected', days, 'views', (n) => n.toLocaleString('en-IN'))}
      ${barChart('New users', 'Demo base + real signups', days, 'users', (n) => n.toLocaleString('en-IN'))}
      ${barChart('Earnings', 'Demo base + real donations/payments', days, 'earnings', money)}
    </div></section>
  <section class="adm-card"><h2><span class="ic">${icon('bookmark', 19)}</span>Top downloaded items</h2>
    <p class="sub">Real downloads on this browser rank first; demo rows (marked) fill the list
    until enough real downloads accumulate.</p>
    <div class="adm-top">${topRows.map((r, i) => `
      <div class="adm-top-row">
        <span class="adm-top-rank">${i + 1}</span>
        <div class="adm-top-main">
          ${r.identifier
            ? `<a href="/item/${esc(encodeURIComponent(r.identifier))}" data-nav><b>${esc(r.title)}</b></a>`
            : `<b>${esc(r.title)}</b>`}
          <div class="adm-top-bar" aria-hidden="true"><i style="width:${Math.max(4, Math.round((r.count / topMax) * 100))}%"></i></div>
        </div>
        <span class="adm-pill ${r.real ? 'on' : 'warn'}">${r.real ? `${r.count} real` : `${r.count} demo`}</span>
      </div>`).join('')}</div></section>
  <section class="adm-card"><h2><span class="ic">${icon('download', 19)}</span>Recent real downloads
    <span class="adm-pill ${events.length ? 'on' : ''}">${events.length} on this browser</span></h2>
    <p class="sub">Recorded when a download actually starts on the waiting page
    (auto-start, “Download now”, Pro instant, or the direct file link).</p>
    ${recent.length ? `<div class="adm-table-wrap"><table class="adm-table">
      <colgroup><col class="c-file"/><col class="c-item"/><col class="c-when"/></colgroup>
      <thead><tr><th>File</th><th>Item</th><th>When</th></tr></thead>
      <tbody>${recent.map((e) => `<tr>
        <td data-label="File"><span class="cell"><b>${esc(e.fileName || e.title || 'Download')}</b></span></td>
        <td data-label="Item"><span class="cell ident">${e.identifier
          ? `<a href="/item/${esc(encodeURIComponent(e.identifier))}" data-nav>${esc(e.identifier)}</a>` : '—'}</span></td>
        <td data-label="When" class="when"><span class="cell">${esc(whenFmt(e.at))}</span></td>
      </tr>`).join('')}</tbody></table></div>
      <div class="adm-actions" style="margin-top:14px">
        <button type="button" class="adm-btn danger" id="adm-analytics-clear">Clear local download events</button>
      </div>`
    : `<div class="adm-empty"><b>No real downloads recorded on this browser yet.</b><br/>
       Download any book, audiobook or film and it will appear here and in the charts above.</div>`}
  </section></div>`;
}

export function bind(ctx) {
  const { panel, alive, renderPanel, confirmBox } = ctx;
  panel.querySelector('#adm-analytics-clear')?.addEventListener('click', async () => {
    const ok = await confirmBox('Clear local download events?',
      'This forgets the real download events recorded on this browser. Demo chart data is not affected.',
      'Clear events');
    if (!ok) return;
    clearDownloadEvents();
    showToast('Local download events cleared');
    if (alive()) renderPanel();
  });
}
