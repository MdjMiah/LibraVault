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
import { esc, icon, money, num } from './shared.js?v=20261224a';
import { showToast } from '../../components/ui.js?v=20261224a';
import { listDownloadEvents, clearDownloadEvents, getConnectionState } from '../../services/dataService.js?v=20261224a';
import { FIREBASE_CONFIG } from '../../config/firebase.js?v=20261224a';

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
/* GA4 + setup + local-events cards: three even columns on desktop,
   stacked (never 2+1) once the panel gets narrow. */
.adm-an .adm-ga-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
@media (max-width:1099px){.adm-an .adm-ga-grid{grid-template-columns:minmax(0,1fr)}}
.adm-an .adm-ga-card{display:flex;flex-direction:column;padding:16px;border-radius:16px;
  border:1px solid var(--card-border);background:var(--bg-surface-low);min-width:0}
.adm-an .adm-ga-card h3{margin:0 0 6px;font-size:.98rem;color:var(--text-primary);
  display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.adm-an .adm-ga-card h3 .ic{color:var(--brand-gold);display:inline-flex}
.adm-an .adm-ga-card p{margin:0 0 12px;color:var(--text-muted);font-size:.86rem;line-height:1.6;overflow-wrap:anywhere}
.adm-an .adm-ga-card .adm-pill{margin-top:0}
.adm-an .adm-ga-id{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px}
.adm-an .adm-ga-id code{font-family:var(--font-mono);font-size:.86rem;font-weight:700;
  color:var(--brand-gold);padding:6px 10px;border-radius:9px;overflow-wrap:anywhere;
  border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft)}
.adm-an .adm-ga-actions{display:flex;flex-wrap:wrap;gap:9px;margin-top:auto}
.adm-an .adm-ga-actions .adm-btn{flex:1 1 auto}
@media (max-width:480px){.adm-an .adm-ga-actions .adm-btn{width:100%}}
.adm-an .adm-setup{list-style:none;margin:0;padding:0}
.adm-an .adm-setup li{padding:9px 0;border-bottom:1px solid var(--divider-subtle)}
.adm-an .adm-setup li:first-child{padding-top:2px}
.adm-an .adm-setup li:last-child{padding-bottom:2px;border-bottom:0}
.adm-an .adm-setup .row{display:flex;align-items:center;justify-content:space-between;gap:12px}
.adm-an .adm-setup .row b{color:var(--text-primary);font-size:.87rem;line-height:1.4;min-width:0}
.adm-an .adm-setup .detail{display:block;margin-top:2px;color:var(--text-muted);font-size:.79rem;line-height:1.5;overflow-wrap:anywhere}
.adm-an .adm-setup .adm-pill{flex:0 0 auto;white-space:nowrap}
.adm-an .adm-local-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:12px}
.adm-an .adm-local-cell{padding:11px 12px;border-radius:12px;min-width:0;
  border:1px solid var(--divider-subtle);background:var(--pill-bg)}
.adm-an .adm-local-cell .n{font-size:1.3rem;font-weight:800;color:var(--brand-gold);
  line-height:1.15;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.adm-an .adm-local-cell .l{margin-top:2px;color:var(--text-muted);font-size:.76rem;line-height:1.4}
.adm-an .adm-local-latest{margin-top:auto;color:var(--text-muted);font-size:.82rem;line-height:1.6;overflow-wrap:anywhere}
.adm-an .adm-local-latest b{color:var(--text-primary);display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.adm-an .adm-local-latest code,.adm-an .adm-ga-card p code{font-family:var(--font-mono);font-size:.74rem;color:var(--brand-gold);overflow-wrap:anywhere}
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

/* ---------- GA4 link, setup status, local event summary ---------- */
// Site-wide truth lives in Google Analytics: Firebase Analytics is
// initialised by dataService (guarded) when a measurementId is set and
// Firebase connects. This tab cannot read GA4 back, so it links out and
// reports the setup state honestly. The only events recorded locally
// are download starts (localStorage, newest 500) — they are NOT sent
// to GA4; no custom logEvent calls exist in the site code yet.
function gaSection(state, events, real14, realToday, whenFmt) {
  const measurementId = String(FIREBASE_CONFIG.measurementId || '').trim();
  const projectId = String(FIREBASE_CONFIG.projectId || '').trim();
  let conn = {};
  try { conn = getConnectionState() || {}; } catch { conn = {}; }
  const sdk = conn.analytics || (measurementId ? 'pending' : 'off');
  const fbStatus = conn.status || (state.demo ? 'demo' : 'connecting');

  const overall = !measurementId
    ? ['off', 'GA4 not configured']
    : sdk === 'on' ? ['on', 'GA4 active']
    : sdk === 'unsupported' ? ['warn', 'GA4 blocked here']
    : ['warn', 'GA4 configured — waiting'];
  const fbRow = fbStatus === 'connected'
    ? ['on', 'Connected', projectId ? `Project ${projectId}` : 'Auth + Firestore reachable']
    : fbStatus === 'connecting'
      ? ['warn', 'Checking…', 'Firebase connection probe still running']
      : ['warn', state.demo ? 'Demo / fallback' : 'Not connected',
         'Analytics starts only after Firebase connects'];
  const sdkRow = !measurementId
    ? ['off', 'Off', 'No measurementId — nothing to initialise']
    : sdk === 'on'
      ? ['on', 'Active', 'Firebase Analytics initialised in this browser']
      : sdk === 'unsupported'
        ? ['off', 'Unsupported / blocked', 'This browser (or a blocker) refused Analytics']
        : ['warn', 'Pending', fbStatus === 'connected'
            ? 'Initialising now — reload if it stays pending'
            : 'Waiting for the Firebase connection above'];
  const setupRow = (label, detail, pill) => `
      <li><div class="row"><b>${label}</b>
        <span class="adm-pill ${pill[0]}">${esc(pill[1])}</span></div>
        <span class="detail">${esc(detail)}</span></li>`;

  const uniqueItems = new Set(events.map((e) => e.identifier || e.title || 'Download')).size;
  const latest = events[0] || null;
  const cell = (n, label) => `
        <div class="adm-local-cell"><div class="n">${esc(n)}</div><div class="l">${label}</div></div>`;

  return `<section class="adm-card"><h2><span class="ic">${icon('wave', 19)}</span>Google Analytics (GA4) &amp; local events
    <span class="adm-pill ${overall[0]}">${overall[1]}</span></h2>
    <p class="sub">Real site-wide visitors, page views and traffic sources live in GA4 —
    this tab links there and shows what is actually set up. The counters below are the
    events recorded in <b>this browser only</b>.</p>
    <div class="adm-ga-grid">
      <div class="adm-ga-card">
        <h3><span class="ic">${icon('explore', 17)}</span>Open Google Analytics</h3>
        <p>${measurementId
          ? 'Site-wide reports for this property (Realtime, Reports → Engagement, Acquisition). Sign in with the Google account that owns the property.'
          : 'No GA4 property is connected yet. Create one in Google Analytics, then put its Measurement ID in the Firebase config (js/config/firebase.js) and redeploy.'}</p>
        <div class="adm-ga-id"><span class="adm-pill ${measurementId ? 'on' : 'off'}">Measurement ID</span>
          <code>${esc(measurementId || 'not set')}</code>
          ${measurementId ? `<button type="button" class="adm-mini" id="adm-ga-copy"
            data-copy="${esc(measurementId)}">${icon('copy', 13)} Copy</button>` : ''}</div>
        <div class="adm-ga-actions">
          <a class="adm-btn gold" href="https://analytics.google.com/" target="_blank"
            rel="noopener noreferrer">${icon('external', 15)} analytics.google.com</a>
        </div>
      </div>
      <div class="adm-ga-card">
        <h3><span class="ic">${icon('check', 17)}</span>Setup status</h3>
        <ul class="adm-setup">
          ${setupRow('Measurement ID', measurementId || 'Missing in js/config/firebase.js',
            measurementId ? ['on', 'Set'] : ['off', 'Missing'])}
          ${setupRow('Firebase connection', fbRow[2], fbRow)}
          ${setupRow('Analytics in this browser', sdkRow[2], sdkRow)}
          ${setupRow('Custom events (downloads etc.)',
            'Not sent to GA4 yet — GA4 gets automatic events only; downloads stay local below',
            ['warn', 'Local only'])}
        </ul>
      </div>
      <div class="adm-ga-card">
        <h3><span class="ic">${icon('download', 17)}</span>Local event summary</h3>
        <p>Download starts recorded in this browser’s localStorage
          (<code>libravault_analytics_v1</code>, newest 500 kept).</p>
        <div class="adm-local-grid">
          ${cell(events.length.toLocaleString('en-IN'), 'Total recorded')}
          ${cell(realToday, 'Today')}
          ${cell(real14, 'Last 14 days')}
          ${cell(uniqueItems, 'Unique items')}
        </div>
        <div class="adm-local-latest">${latest
          ? `Latest: <b title="${esc(latest.fileName || latest.title || 'Download')}">${esc(latest.fileName || latest.title || 'Download')}</b>${esc(whenFmt(latest.at))}`
          : 'No local events yet — start any download and it will be counted here.'}</div>
      </div>
    </div></section>`;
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
  ${gaSection(state, events, real14, realToday, whenFmt)}
  <div class="adm-banner"><b>How to read the charts below:</b> views and the base of each
  chart are <b>demo data</b> — this tab cannot read GA4 back, so use the GA4 link above
  for real site-wide numbers. <b>Real</b> numbers merged into the charts: downloads
  started on <b>this browser</b> (${events.length} recorded, ${real14} in 14 days),
  actual user signups, and actual donation/payment amounts.</div>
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
      ${barChart('Page views', 'Demo here — real views are in GA4 above', days, 'views', (n) => n.toLocaleString('en-IN'))}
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
  panel.querySelector('#adm-ga-copy')?.addEventListener('click', async (e) => {
    const id = e.currentTarget.dataset.copy || '';
    try {
      await navigator.clipboard.writeText(id);
      showToast(`Measurement ID copied: ${id}`);
    } catch {
      showToast(`Measurement ID: ${id}`);
    }
  });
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
