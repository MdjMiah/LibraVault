/**
 * Admin tab: payments — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 */
import { esc, icon, money, num, idOf, fmtDate, activeRazorpayKey, PAY_METHODS } from './shared.js';
import { showToast } from '../../components/ui.js?v=20261219j';

export function view(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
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
  const txList = txs.length ? `<div class="adm-table-wrap"><table class="adm-table">
    <thead><tr><th>Transaction</th><th>Type</th><th>Amount</th><th>Method</th><th>Date</th><th>Status</th></tr></thead>
    <tbody>${txs.map((t) => `<tr>
      <td data-label="Transaction"><span class="cell"><b>${esc(t.name || t.donorName || t.email || 'Customer')}</b>
        ${t.email ? `<br/>${esc(t.email)}` : ''}${idOf(t) ? `<br/>${esc(idOf(t))}` : ''}</span></td>
      <td data-label="Type"><span class="cell">${esc(t.type || t.kind || 'Payment')}</span></td>
      <td data-label="Amount"><span class="cell"><b>${money(t.amount)}</b>
        ${t.couponCode ? `<br/>🎟 ${esc(t.couponCode)} −${money(t.discount)}${t.originalAmount ? ` (was ${money(t.originalAmount)})` : ''}` : ''}</span></td>
      <td data-label="Method"><span class="cell">${esc(t.method || t.paymentMethod || '—')}</span></td>
      <td data-label="Date"><span class="cell">${fmtDate(t.createdAt ?? t.date)}</span></td>
      <td data-label="Status"><span class="cell">${esc(t.status || '—')}</span></td>
    </tr>`).join('')}</tbody></table></div>`
    : `<div class="adm-empty"><b>No transactions yet.</b><br/>Donations, Pro purchases and product
       orders will appear here once payments start coming in.</div>`;
  return `${demoBanner()}${errorBanner()}
  <section class="adm-card adm-mode-hero">
    <div class="adm-switch-row"><div class="txt">
      <h2><span class="ic">${icon('lock', 22)}</span>Razorpay payments ${modeBadge}</h2>
      <p>Control how donations, Pro membership and product checkout are paid.
      <b>Demo</b> simulates checkout with no gateway. <b>Test</b> uses Razorpay test keys
      (fake money, full checkout flow). <b>Live</b> charges real money with your live keys.</p>
    </div></div>
    <div class="adm-seg" style="margin-top:16px" role="group" aria-label="Razorpay mode">
      ${[['demo', 'Demo', 'Simulated, no gateway'], ['test', 'Test', 'rzp_test_ keys, fake money'],
         ['live', 'Live', 'rzp_live_ keys, real money']].map(([m, label, sub]) => `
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
        <input id="pk-test" maxlength="60" placeholder="rzp_test_…" autocomplete="off" spellcheck="false"
          value="${esc(s.razorpayTestKeyId)}" />
        <div class="hint">${s.razorpayMode === 'test' ? '<b>Active now.</b>' : 'Used in Test mode.'}</div></div>
      <div class="adm-field"><label for="pk-live">Live Key ID</label>
        <input id="pk-live" maxlength="60" placeholder="rzp_live_…" autocomplete="off" spellcheck="false"
          value="${esc(s.razorpayLiveKeyId)}" />
        <div class="hint">${s.razorpayMode === 'live' ? '<b>Active now — real money.</b>' : 'Used in Live mode.'}</div></div>
      <div class="adm-field"><label for="pk-currency">Currency</label>
        <select id="pk-currency">
          ${['INR', 'USD', 'EUR', 'GBP', 'AED'].map((c) =>
            `<option value="${c}" ${s.currency === c ? 'selected' : ''}>${c}${c === 'INR' ? ' (₹ — recommended for Razorpay India)' : ''}</option>`).join('')}
        </select>
        <div class="hint">Prices below are charged in this currency.</div></div>
      <div class="adm-form-actions" style="align-items:flex-end">
        <button type="submit" class="adm-btn gold">Save keys &amp; currency</button></div>
    </form></section>
  <section class="adm-card"><h2><span class="ic">${icon('check', 19)}</span>Payment methods</h2>
    <p class="sub">Methods offered at checkout. Changes save immediately.
    (Razorpay must also have the method enabled on your account.)</p>
    ${PAY_METHODS.map(([key, label, sub]) => `
      <div class="adm-method"><div><b>${label}</b><p>${sub}</p></div>
        <button type="button" class="adm-switch sm" data-pay-method="${key}" role="switch"
          aria-checked="${!!s.paymentMethods[key]}" aria-label="${label} payments"></button></div>`).join('')}
  </section>
  <section class="adm-card"><h2><span class="ic">${icon('bookmark', 19)}</span>Prices</h2>
    <p class="sub">Donation amounts and Pro pricing. Product prices are edited per product in the Products tab.</p>
    <form class="adm-form" id="adm-pay-prices-form">
      <div class="adm-field full"><label for="pp-amounts">Donation amounts (${esc(s.currency)}, comma list)</label>
        <input id="pp-amounts" placeholder="51, 101, 251, 501" value="${esc(s.donationAmounts.join(', '))}" /></div>
      <div class="adm-field"><label for="pp-monthly">Pro — monthly (${esc(s.currency)})</label>
        <input id="pp-monthly" type="number" min="0" step="1" value="${esc(s.proMonthly)}" /></div>
      <div class="adm-field"><label for="pp-yearly">Pro — yearly (${esc(s.currency)})</label>
        <input id="pp-yearly" type="number" min="0" step="1" value="${esc(s.proYearly)}" /></div>
      <div class="adm-form-actions full">
        <button type="submit" class="adm-btn gold">Save prices</button>
        <button type="button" class="adm-btn" data-goto="products">Edit product prices</button>
      </div></form></section>
  <section class="adm-card"><h2><span class="ic">${icon('files', 19)}</span>Transactions
    <span class="adm-pill">${txs.length}</span> ${modeBadge}</h2>
    <p class="sub">${derived
      ? 'Showing donation records — a dedicated transactions feed is not connected yet, so Pro/product payments are not listed here.'
      : 'All payments recorded by the site (donations, Pro, products).'}</p>
    ${txList}</section>`;
}

export function bind(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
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
