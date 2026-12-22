/**
 * Admin tab: payments — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 *
 * Tab-scoped CSS (.lvp …) lives here so this tab stays polished at every
 * width without touching the shell stylesheet in adminPage.js. It is
 * removed with the panel markup when another tab opens.
 */
import { esc, icon, money, num, idOf, fmtDate, activeRazorpayKey, PAY_METHODS } from './shared.js?v=20261222c';
import { showToast } from '../../components/ui.js?v=20261222c';

const CSS = `<style>
.lvp>.adm-banner:first-child{margin-top:0}
.lvp h2 .adm-pill,.lvp .adm-table .adm-pill{margin-top:0;white-space:nowrap}
.lvp .adm-field input,.lvp .adm-field select{font-size:16px;min-height:48px}
.lvp .key-input{font-family:var(--font-mono);letter-spacing:-.02em}
.lvp .adm-seg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}
.lvp .adm-seg button{min-width:0;padding:10px 8px}
.lvp .adm-seg button small{overflow-wrap:anywhere}
.lvp .adm-form-actions.full{grid-column:1/-1}
.lvp .lvp-methods{display:grid;gap:0}
.lvp .adm-method{flex-wrap:nowrap}
.lvp .adm-method>div{min-width:0}
.lvp .adm-method p{overflow-wrap:anywhere}
.lvp .mstate{margin-left:auto;font-size:.72rem;font-weight:800;letter-spacing:.07em;text-transform:uppercase;
  color:var(--text-muted);white-space:nowrap}
.lvp .mstate.on{color:var(--brand-emerald)}
.lvp .adm-switch.sm{width:64px;height:40px}
.lvp .adm-switch.sm::after{width:30px;height:30px}
.lvp .adm-switch.sm[aria-checked="true"]::after{transform:translateX(26px)}
.lvp .adm-table{min-width:720px}
.lvp .adm-table th,.lvp .adm-table td{overflow-wrap:normal}
.lvp .adm-table .nowrap{white-space:nowrap}
.lvp .adm-table .num{text-align:right;font-variant-numeric:tabular-nums}
.lvp .adm-table .num b{white-space:nowrap}
.lvp .cellsub{display:block;margin-top:2px;color:var(--text-muted);font-size:.82rem;
  line-height:1.5;overflow-wrap:anywhere}
.lvp .mono{font-family:var(--font-mono);font-size:.78rem}
.lvp button:focus-visible,.lvp a:focus-visible{outline:2px solid var(--brand-gold);outline-offset:2px}
@media (min-width:900px){
  .lvp .lvp-methods{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:4px}
  .lvp .adm-method{padding:14px 16px;border:1px solid var(--card-border);
    border-radius:14px;background:var(--bg-surface-low)}
  .lvp .adm-method:last-child{padding-bottom:14px}
}
@media (max-width:1100px){
  .lvp .adm-table-wrap{overflow:visible;border:0;border-radius:0}
  .lvp .adm-table{min-width:0;background:none}
  .lvp .adm-table thead{display:none}
  .lvp .adm-table,.lvp .adm-table tbody,.lvp .adm-table tr,.lvp .adm-table td{display:block;width:100%}
  .lvp .adm-table tr{margin-bottom:12px;padding:8px 14px;border-radius:16px;
    border:1px solid var(--card-border);
    background:linear-gradient(160deg,var(--card-top),var(--card-bottom))}
  .lvp .adm-table td{display:flex;align-items:center;justify-content:space-between;gap:14px;
    padding:9px 0;border-bottom:1px solid var(--divider-subtle);text-align:right}
  .lvp .adm-table td:last-child{border-bottom:0}
  .lvp .adm-table td::before{content:attr(data-label);flex:0 0 auto;text-align:left;
    color:var(--text-muted);font-size:.7rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
  .lvp .adm-table td .cell{min-width:0;overflow-wrap:anywhere}
  .lvp .adm-table td:first-child{display:block;text-align:left;padding:12px 0 10px}
  .lvp .adm-table td:first-child::before{display:none}
  .lvp .adm-table td:first-child b{font-size:1rem}
}
@media (max-width:719px){
  .lvp #adm-pay-prices-form{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
  .lvp .adm-form-actions .adm-btn{flex:1 1 150px}
  .lvp .adm-seg button{font-size:.88rem}
  .lvp .adm-seg button small{font-size:.7rem}
}
</style>`;

const statusPill = (status) => {
  const s = String(status || '—');
  const k = s.toLowerCase();
  const cls = /paid|received|completed|success|captured/.test(k) ? 'on'
    : /pending|processing|created|initiated/.test(k) ? 'warn'
    : /failed|refunded|cancel|void|expired/.test(k) ? 'off' : '';
  return `<span class="adm-pill ${cls}">${esc(s)}</span>`;
};

export function view(ctx) {
  const { state, demoBanner, errorBanner } = ctx;
  const s = state.settings;
  const modeBadge = s.razorpayMode === 'live'
    ? '<span class="adm-pill on">Live — real money</span>'
    : s.razorpayMode === 'test'
      ? '<span class="adm-pill warn">Test — no real money</span>'
      : '<span class="adm-pill warn">Demo — simulated checkout</span>';
  const derived = state.transactions === null;
  const txs = derived
    ? state.donations.map((d) => ({ id: idOf(d), type: 'Donation',
        name: d.name || d.donorName || 'Anonymous', email: d.email || d.donorEmail || '',
        amount: d.amount, status: d.status || 'Received',
        method: d.method || '—', createdAt: d.createdAt ?? d.date }))
    : state.transactions;
  const paidTotal = txs
    .filter((t) => /paid|received|completed|success|captured/i.test(String(t.status || '')))
    .reduce((a, t) => a + num(t.amount), 0);
  const failedCount = txs.filter((t) => /failed/i.test(String(t.status || ''))).length;
  const txList = txs.length ? `<div class="adm-table-wrap"><table class="adm-table">
    <thead><tr><th scope="col">Transaction</th><th scope="col">Type</th>
      <th scope="col" class="num">Amount</th><th scope="col">Method</th>
      <th scope="col">Date</th><th scope="col">Status</th></tr></thead>
    <tbody>${txs.map((t) => `<tr>
      <td data-label="Transaction"><span class="cell"><b>${esc(t.name || t.donorName || t.email || 'Customer')}</b>
        ${t.email ? `<span class="cellsub">${esc(t.email).replace('@', '@<wbr>')}</span>` : ''}
        ${idOf(t) ? `<span class="cellsub mono">${esc(idOf(t))}</span>` : ''}</span></td>
      <td data-label="Type" class="nowrap"><span class="cell">${esc(t.type || t.kind || 'Payment')}</span></td>
      <td data-label="Amount" class="num"><span class="cell"><b>${money(t.amount)}</b>
        ${t.couponCode ? `<span class="cellsub">Coupon ${esc(t.couponCode)} −${money(t.discount)}${t.originalAmount ? ` (was ${money(t.originalAmount)})` : ''}</span>` : ''}</span></td>
      <td data-label="Method" class="nowrap"><span class="cell">${esc(t.method || t.paymentMethod || '—')}</span></td>
      <td data-label="Date" class="nowrap"><span class="cell">${fmtDate(t.createdAt ?? t.date)}</span></td>
      <td data-label="Status"><span class="cell">${statusPill(t.status)}</span></td>
    </tr>`).join('')}</tbody></table></div>`
    : `<div class="adm-empty"><b>No transactions yet.</b><br/>Donations, Pro purchases and product
       orders will appear here once payments start coming in.
       <br/><button type="button" class="adm-btn" data-goto="donations">Open Donations</button></div>`;
  const yearlySaving = s.proMonthly > 0 && s.proYearly > 0 && s.proYearly < s.proMonthly * 12
    ? Math.round((1 - s.proYearly / (s.proMonthly * 12)) * 100) : 0;
  return `${CSS}<div class="lvp">${demoBanner()}${errorBanner()}
  <section class="adm-card adm-mode-hero">
    <div class="adm-switch-row"><div class="txt">
      <h2><span class="ic">${icon('lock', 22)}</span>Razorpay payments ${modeBadge}</h2>
      <p>Control how donations, Pro membership and product checkout are paid.
      <b>Demo</b> simulates checkout with no gateway. <b>Test</b> uses Razorpay test keys
      (fake money, full checkout flow). <b>Live</b> charges real money with your live keys.</p>
    </div></div>
    <div class="adm-seg" style="margin-top:16px" role="group" aria-label="Razorpay mode">
      ${[['demo', 'Demo', 'No gateway'], ['test', 'Test', 'rzp_test_ keys'],
         ['live', 'Live', 'rzp_live_ keys']].map(([m, label, sub]) => `
        <button type="button" data-pay-mode="${m}" aria-pressed="${s.razorpayMode === m}">${label}<small>${sub}</small></button>`).join('')}
    </div>
    <div class="adm-banner" style="margin-top:16px"><b>Secret key safety:</b> only the Razorpay
    <b>Key ID</b> belongs here. The Key <b>Secret</b> must <b>never</b> be put in website/frontend code —
    anyone could steal it. Live payments also need server-side signature verification
    (a small backend / serverless function) before you trust a payment as truly paid.
    Keys saved here are stored ${state.demo ? 'locally in this browser (demo)' : 'in your settings'}.</div>
  </section>
  <section class="adm-card"><h2><span class="ic">${icon('lock', 19)}</span>Razorpay keys</h2>
    <p class="sub">Get keys from Razorpay Dashboard → Settings → API Keys.
    Test and live keys are different — save both, switch modes anytime.</p>
    <form class="adm-form" id="adm-pay-keys-form">
      <div class="adm-field"><label for="pk-test">Test Key ID</label>
        <input id="pk-test" class="key-input" maxlength="60" placeholder="rzp_test_…" autocomplete="off" spellcheck="false"
          aria-describedby="pk-test-hint" value="${esc(s.razorpayTestKeyId)}" />
        <div class="hint" id="pk-test-hint">${s.razorpayMode === 'test' ? '<b>Active now.</b>' : 'Used in Test mode.'}</div></div>
      <div class="adm-field"><label for="pk-live">Live Key ID</label>
        <input id="pk-live" class="key-input" maxlength="60" placeholder="rzp_live_…" autocomplete="off" spellcheck="false"
          aria-describedby="pk-live-hint" value="${esc(s.razorpayLiveKeyId)}" />
        <div class="hint" id="pk-live-hint">${s.razorpayMode === 'live' ? '<b>Active now — real money.</b>' : 'Used in Live mode.'}</div></div>
      <div class="adm-field"><label for="pk-currency">Currency</label>
        <select id="pk-currency" aria-describedby="pk-currency-hint">
          ${['INR', 'USD', 'EUR', 'GBP', 'AED'].map((c) =>
            `<option value="${c}" ${s.currency === c ? 'selected' : ''}>${c}${c === 'INR' ? ' (₹)' : ''}</option>`).join('')}
        </select>
        <div class="hint" id="pk-currency-hint">INR is recommended for Razorpay India.
        Prices below are charged in this currency.</div></div>
      <div class="adm-form-actions full">
        <button type="submit" class="adm-btn gold">Save keys &amp; currency</button></div>
    </form></section>
  <section class="adm-card"><h2><span class="ic">${icon('check', 19)}</span>Payment methods</h2>
    <p class="sub">Methods offered at checkout. Changes save immediately.
    (Razorpay must also have the method enabled on your account.)</p>
    <div class="lvp-methods">
    ${PAY_METHODS.map(([key, label, sub]) => `
      <div class="adm-method"><div><b>${label}</b><p>${sub}</p></div>
        <span class="mstate ${s.paymentMethods[key] ? 'on' : ''}">${s.paymentMethods[key] ? 'On' : 'Off'}</span>
        <button type="button" class="adm-switch sm" data-pay-method="${key}" role="switch"
          aria-checked="${!!s.paymentMethods[key]}" aria-label="${label} payments"></button></div>`).join('')}
    </div>
  </section>
  <section class="adm-card"><h2><span class="ic">${icon('bookmark', 19)}</span>Prices</h2>
    <p class="sub">Donation amounts and Pro pricing. Product prices are edited per product in the Products tab.</p>
    <form class="adm-form" id="adm-pay-prices-form">
      <div class="adm-field full"><label for="pp-amounts">Donation amounts (${esc(s.currency)}, comma list)</label>
        <input id="pp-amounts" placeholder="51, 101, 251, 501" autocomplete="off"
          aria-describedby="pp-amounts-hint" value="${esc(s.donationAmounts.join(', '))}" />
        <div class="hint" id="pp-amounts-hint">Quick-pick amounts shown on the donate page.</div></div>
      <div class="adm-field"><label for="pp-monthly">Pro — monthly</label>
        <input id="pp-monthly" type="number" min="0" step="1" inputmode="numeric" value="${esc(s.proMonthly)}" />
        <div class="hint">${esc(s.currency)}, charged every month.</div></div>
      <div class="adm-field"><label for="pp-yearly">Pro — yearly</label>
        <input id="pp-yearly" type="number" min="0" step="1" inputmode="numeric" value="${esc(s.proYearly)}" />
        <div class="hint">${yearlySaving
          ? `${esc(s.currency)} — saves about ${yearlySaving}% versus monthly.`
          : `${esc(s.currency)}, charged once a year.`}</div></div>
      <div class="adm-form-actions full">
        <button type="submit" class="adm-btn gold">Save prices</button>
        <button type="button" class="adm-btn" data-goto="products">Edit product prices</button>
      </div></form></section>
  <section class="adm-card"><h2><span class="ic">${icon('files', 19)}</span>Transactions
    <span class="adm-pill">${txs.length}</span> ${modeBadge}
    ${txs.length ? `<span class="adm-pill on">${money(paidTotal)} received</span>` : ''}
    ${failedCount ? `<span class="adm-pill off">${failedCount} failed</span>` : ''}</h2>
    <p class="sub">${derived
      ? 'Showing donation records — a dedicated transactions feed is not connected yet, so Pro/product payments are not listed here.'
      : 'All payments recorded by the site (donations, Pro, products).'}</p>
    ${txList}</section></div>`;
}

export function bind(ctx) {
  const { state, panel, alive, renderPanel, goto, confirmBox, persistSettings } = ctx;
  /* Cross-tab buttons (Edit product prices / Open Donations) */
  panel.querySelectorAll('[data-goto]').forEach((btn) =>
    btn.addEventListener('click', () => goto(btn.dataset.goto)));
  /* Payments */
  panel.querySelectorAll('[data-pay-mode]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const mode = btn.dataset.payMode;
      if (mode === state.settings.razorpayMode) return;
      if (mode === 'live' && !await confirmBox('Switch to LIVE payments?',
        'Real money will be charged using your live Key ID. Make sure live keys are saved and server-side verification is in place.', 'Go live')) return;
      const next = { ...state.settings, razorpayMode: mode };
      const ok = await persistSettings(
        { razorpayMode: mode, razorpayKeyId: activeRazorpayKey(next) },
        mode === 'demo' ? 'Payments: Demo mode (simulated)'
          : mode === 'test' ? 'Payments: Test mode' : 'Payments: LIVE mode');
      if (ok && mode !== 'demo' && !activeRazorpayKey(next))
        showToast(`Add your ${mode} Key ID below to enable ${mode} checkout.`);
      if (alive()) renderPanel();
    }));
  panel.querySelectorAll('[data-pay-method]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const key = btn.dataset.payMethod;
      const next = !state.settings.paymentMethods[key];
      btn.disabled = true;
      await persistSettings(
        { paymentMethods: { ...state.settings.paymentMethods, [key]: next } },
        `${key.toUpperCase()} payments ${next ? 'ON' : 'OFF'}`);
      if (alive()) renderPanel();
    }));
  panel.querySelector('#adm-pay-keys-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const test = panel.querySelector('#pk-test').value.trim();
    const live = panel.querySelector('#pk-live').value.trim();
    if (test && !/^rzp_test_/.test(test)) { showToast('Test Key ID should start with rzp_test_'); return; }
    if (live && !/^rzp_live_/.test(live)) { showToast('Live Key ID should start with rzp_live_'); return; }
    const next = { ...state.settings, razorpayTestKeyId: test, razorpayLiveKeyId: live,
      currency: panel.querySelector('#pk-currency').value };
    const ok = await persistSettings(
      { razorpayTestKeyId: test, razorpayLiveKeyId: live,
        currency: next.currency, razorpayKeyId: activeRazorpayKey(next) },
      'Razorpay keys & currency saved');
    if (ok && alive()) renderPanel();
  });
  panel.querySelector('#adm-pay-prices-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const amounts = panel.querySelector('#pp-amounts').value
      .split(',').map((v) => num(v.trim(), NaN)).filter((v) => Number.isFinite(v) && v > 0);
    if (!amounts.length) { showToast('Enter at least one donation amount, e.g. 51, 101, 251.'); return; }
    const ok = await persistSettings({
      donationAmounts: amounts,
      proMonthly: Math.max(0, num(panel.querySelector('#pp-monthly').value, 0)),
      proYearly: Math.max(0, num(panel.querySelector('#pp-yearly').value, 0))
    }, 'Prices saved');
    if (ok && alive()) renderPanel();
  });
}
