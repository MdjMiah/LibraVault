/**
 * Admin tab: analytics — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 */
import { esc, icon, money, num } from './shared.js';
import { showToast } from '../../components/ui.js?v=20261219j';
import { listDownloadEvents, clearDownloadEvents } from '../../services/dataService.js?v=20261219j';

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
          style="height:${Math.max(3, Math.round((d[field] / max) * 100))}%"></div>
        <span>${esc(d.short)}</span></div>`).join('')}
    </div>
    <div class="adm-chart-foot"><span>${esc(days[0].label)}</span><span>last 14 days</span><span>${esc(days[days.length - 1].label)}</span></div>
  </div>`;
}

export function view(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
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
  return `${demoBanner()}${errorBanner()}
  <div class="adm-banner"><b>How to read this:</b> views and the base of each chart are
  <b>demo data</b> (no analytics backend connected yet). <b>Real</b> numbers merged in:
  downloads started on <b>this browser</b> (${events.length} recorded, ${real14} in 14 days),
  actual user signups, and actual donation/payment amounts. Connect Firebase + an
  analytics service later to replace the demo base with site-wide truth.</div>
  <div class="adm-stats">
    <div class="adm-stat"><div class="n">${esc(sum('downloads').toLocaleString('en-IN'))}</div>
      <div class="l"><span class="ic">${icon('download', 15)}</span>Downloads • 14d (incl. ${real14} real here)</div></div>
    <div class="adm-stat"><div class="n">${esc(sum('views').toLocaleString('en-IN'))}</div>
      <div class="l"><span class="ic">${icon('explore', 15)}</span>Page views • 14d (demo)</div></div>
    <div class="adm-stat"><div class="n">${esc(sum('users').toLocaleString('en-IN'))}</div>
      <div class="l"><span class="ic">${icon('users', 15)}</span>New users • 14d</div></div>
    <div class="adm-stat"><div class="n">${esc(money(sum('earnings')))}</div>
      <div class="l"><span class="ic">${icon('like', 15)}</span>Earnings • 14d</div></div>
    <div class="adm-stat"><div class="n">${esc(realToday)}</div>
      <div class="l"><span class="ic">${icon('check', 15)}</span>Real downloads today (this browser)</div></div>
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
          <div class="adm-top-bar"><i style="width:${Math.max(4, Math.round((r.count / topMax) * 100))}%"></i></div>
        </div>
        <span class="adm-pill ${r.real ? 'on' : 'warn'}">${r.real ? `${r.count} real` : `${r.count} demo`}</span>
      </div>`).join('')}</div></section>
  <section class="adm-card"><h2><span class="ic">${icon('download', 19)}</span>Recent real downloads
    <span class="adm-pill ${events.length ? 'on' : ''}">${events.length} on this browser</span></h2>
    <p class="sub">Recorded when a download actually starts on the waiting page
    (auto-start, “Download now”, Pro instant, or the direct file link).</p>
    ${recent.length ? `<div class="adm-table-wrap"><table class="adm-table">
      <thead><tr><th>File</th><th>Item</th><th>When</th></tr></thead>
      <tbody>${recent.map((e) => `<tr>
        <td data-label="File"><span class="cell"><b>${esc(e.fileName || e.title || 'Download')}</b></span></td>
        <td data-label="Item"><span class="cell">${e.identifier
          ? `<a href="/item/${esc(encodeURIComponent(e.identifier))}" data-nav>${esc(e.identifier)}</a>` : '—'}</span></td>
        <td data-label="When"><span class="cell">${esc(new Date(e.at).toLocaleString())}</span></td>
      </tr>`).join('')}</tbody></table></div>
      <div class="adm-actions" style="margin-top:14px">
        <button type="button" class="adm-btn danger" id="adm-analytics-clear">Clear local download events</button>
      </div>`
    : `<div class="adm-empty"><b>No real downloads recorded on this browser yet.</b><br/>
       Download any book, audiobook or film and it will appear here and in the charts above.</div>`}
  </section>`;
}

export function bind(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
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
