/**
 * LibraVault payments — Razorpay checkout with full admin control.
 *
 * Admin settings (dataService.getSettings(), editable in Admin):
 *   razorpayMode:      'demo' | 'test' | 'live'
 *   razorpayTestKeyId: rzp_test_…   (used when mode = 'test')
 *   razorpayLiveKeyId: rzp_live_…   (used when mode = 'live')
 *   razorpayKeyId:     legacy single key, honoured as a fallback
 *   paymentMethods:    { upi, card, netbanking, wallet, emi } booleans
 *   currency:          'INR' (default)
 *
 * Behaviour:
 *  - mode test/live WITH the matching key → real Razorpay Checkout
 *    (https://checkout.razorpay.com/v1/checkout.js), restricted to the
 *    enabled payment methods, amount in minor units (paise for INR).
 *  - mode demo, or test/live WITHOUT a key → professional demo checkout
 *    modal (mock UPI/card/netbanking/wallet/EMI fields, processing
 *    spinner, success state). No real money moves; the modal and the
 *    Razorpay sheet both carry a DEMO / TEST / LIVE badge so the mode
 *    is never ambiguous.
 *  - Every attempt is recorded in the transactions ledger via
 *    dataService.addTransaction (status attempt → success / dismissed /
 *    failed) with type, amount, currency, mode, paymentId and email.
 *
 * ⚠ SECURITY: only Razorpay Key IDs belong in frontend/settings. The
 * Razorpay SECRET key must NEVER be placed in frontend code. Live
 * payments require a server that creates the order and verifies the
 * payment signature (razorpay_payment_id + razorpay_order_id +
 * razorpay_signature) before granting Pro / marking an order paid —
 * the browser callback alone is not proof of payment. Until that
 * server exists, treat 'live' mode as checkout-only.
 *
 * pay({ amountRupees, name, description, email, type, couponCode })
 * resolves (never rejects for user actions) with:
 *   { ok: true,  paymentId, mode: 'demo'|'test'|'live',
 *     gateway: 'demo'|'razorpay'|'coupon', transactionId, amount,
 *     originalAmount, discount, couponCode, currency, type }
 *   { ok: false, reason: 'dismissed'|'invalid_amount'|'no_methods'|
 *     'coupon_invalid'|'load_failed'|'failed', error?, mode, gateway,
 *     transactionId, … }
 * `amountRupees` is the ORIGINAL (pre-coupon) amount: when couponCode
 * is given it is re-validated here via dataService.validateCoupon and
 * the charged/recorded `amount` is the discounted total — a page can
 * never invent its own discount. The transaction record carries
 * couponCode / discount / originalAmount, and the coupon's usedCount
 * is incremented only after a successful payment. A coupon covering
 * the full amount completes as a free checkout (gateway 'coupon')
 * without opening Razorpay/demo payment fields.
 * `type` is 'pro' | 'donation' | 'product' | 'payment' (default).
 * `name` is the payer's name (Razorpay prefill); the checkout sheet
 * itself is branded LibraVault.
 */
import {
  getSettings,
  addTransaction,
  updateTransaction,
  validateCoupon,
  redeemCoupon,
  normalizeCouponCode
} from './dataService.js?v=20261219j';

const RAZORPAY_SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';
const METHOD_LABELS = {
  upi: 'UPI', card: 'Card', netbanking: 'Netbanking', wallet: 'Wallet', emi: 'EMI'
};
const CURRENCY_SYMBOLS = { INR: '₹', USD: '$', EUR: '€', GBP: '£' };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

export function formatMoney(amount, currency = 'INR') {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency', currency, maximumFractionDigits: 2
    }).format(Number(amount) || 0);
  } catch {
    return `${CURRENCY_SYMBOLS[currency] || `${currency} `}${Number(amount) || 0}`;
  }
}

/** Effective payment mode + active key from current settings. */
export function paymentConfig() {
  const s = getSettings();
  const mode = ['demo', 'test', 'live'].includes(s.razorpayMode) ? s.razorpayMode : 'demo';
  const keyId = mode === 'test'
    ? (s.razorpayTestKeyId || s.razorpayKeyId || '')
    : mode === 'live'
      ? (s.razorpayLiveKeyId || s.razorpayKeyId || '')
      : '';
  const methods = { upi: true, card: true, netbanking: true, wallet: true, emi: false, ...(s.paymentMethods || {}) };
  return {
    mode,
    keyId: String(keyId || '').trim(),
    methods,
    enabledMethods: Object.keys(METHOD_LABELS).filter((m) => methods[m]),
    currency: s.currency || 'INR',
    siteName: s.siteName || 'LibraVault',
    live: mode !== 'demo' && Boolean(String(keyId || '').trim())
  };
}

/** True when a real Razorpay checkout will open (test/live + key set). */
export function isRazorpayConfigured() {
  return paymentConfig().live;
}

function loadRazorpay() {
  return new Promise((resolve, reject) => {
    if (globalThis.Razorpay) { resolve(globalThis.Razorpay); return; }
    if (typeof document === 'undefined') { reject(new Error('No DOM')); return; }
    const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT}"]`);
    const timer = setTimeout(() => reject(new Error('Razorpay checkout timed out')), 20000);
    const done = (fn, arg) => { clearTimeout(timer); fn(arg); };
    const script = existing || document.createElement('script');
    script.addEventListener('load', () => done(resolve, globalThis.Razorpay), { once: true });
    script.addEventListener('error', () => done(reject, new Error('Could not load Razorpay checkout')), { once: true });
    if (!existing) {
      script.src = RAZORPAY_SCRIPT;
      script.async = true;
      document.head.appendChild(script);
    }
  });
}

async function recordAttempt(txn) {
  try { return await addTransaction(txn); } catch { return txn; }
}
async function recordOutcome(id, patch) {
  if (!id) return;
  try { await updateTransaction(id, patch); } catch {}
}

export async function pay({ amountRupees, name = '', description = '', email = '', type = 'payment', couponCode = '' } = {}) {
  const cfg = paymentConfig();
  const originalAmount = Math.round((Number(amountRupees) || 0) * 100) / 100;
  const txnType = ['pro', 'donation', 'product', 'payment'].includes(type) ? type : 'payment';
  const cleanCoupon = normalizeCouponCode(couponCode);
  let amount = originalAmount;
  let discount = 0;
  const base = () => ({
    mode: cfg.mode,
    gateway: cfg.live ? 'razorpay' : 'demo',
    amount,
    originalAmount,
    discount,
    couponCode: cleanCoupon,
    currency: cfg.currency,
    type: txnType
  });
  const couponFields = () => (cleanCoupon
    ? { couponCode: cleanCoupon, discount, originalAmount } : {});

  if (!(originalAmount > 0)) {
    return { ok: false, reason: 'invalid_amount', error: 'Amount must be greater than zero.', ...base(), transactionId: '' };
  }

  // Re-validate the coupon here — the page's preview discount is never
  // trusted, and an expired/exhausted code stops the charge cleanly.
  if (cleanCoupon) {
    let check;
    try { check = await validateCoupon(cleanCoupon, originalAmount); }
    catch { check = { ok: false, message: 'Could not check that coupon. Please try again.' }; }
    if (!check.ok) {
      const txn = await recordAttempt({
        type: txnType, amount: originalAmount, currency: cfg.currency, mode: cfg.mode,
        status: 'failed', email, paymentId: '', couponCode: cleanCoupon,
        discount: 0, originalAmount
      });
      return {
        ok: false, reason: 'coupon_invalid',
        error: check.message || 'That coupon is not valid.',
        ...base(), transactionId: txn.id || ''
      };
    }
    discount = check.discount;
    amount = check.total;
  }

  // Coupon covers everything: free checkout, no gateway, still ledgered.
  if (cleanCoupon && amount === 0) {
    const paymentId = `coupon_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    const txn = await recordAttempt({
      type: txnType, amount: 0, currency: cfg.currency, mode: cfg.mode,
      status: 'success', email, paymentId, ...couponFields()
    });
    try { await redeemCoupon(cleanCoupon); } catch { /* payment already free */ }
    return { ok: true, paymentId, ...base(), gateway: 'coupon', transactionId: txn.id || '' };
  }

  if (!cfg.enabledMethods.length) {
    const txn = await recordAttempt({
      type: txnType, amount, currency: cfg.currency, mode: cfg.mode,
      status: 'failed', email, paymentId: '', ...couponFields()
    });
    return {
      ok: false, reason: 'no_methods',
      error: 'No payment methods are enabled. Please contact the admin.',
      ...base(), transactionId: txn.id || ''
    };
  }

  const txn = await recordAttempt({
    type: txnType, amount, currency: cfg.currency, mode: cfg.mode,
    status: 'attempt', email, paymentId: '', ...couponFields()
  });
  const transactionId = txn.id || '';

  const finish = async (result) => {
    await recordOutcome(transactionId, {
      status: result.ok ? 'success' : (result.reason === 'dismissed' ? 'dismissed' : 'failed'),
      paymentId: result.paymentId || ''
    });
    // Count the redemption only once the money actually moved.
    if (result.ok && cleanCoupon) {
      try { await redeemCoupon(cleanCoupon); } catch { /* already paid */ }
    }
    return { ...result, ...base(), transactionId };
  };

  if (cfg.live) {
    let Razorpay;
    try {
      Razorpay = await loadRazorpay();
      if (!Razorpay) throw new Error('Razorpay checkout unavailable');
    } catch (err) {
      // Never silently fake a payment when a real key is configured.
      return finish({ ok: false, reason: 'load_failed', error: err?.message || 'Could not load checkout. Check your connection and try again.' });
    }
    return new Promise((resolve) => {
      let settled = false;
      const settle = (r) => { if (!settled) { settled = true; finish(r).then(resolve); } };
      const badge = cfg.mode.toUpperCase();
      const options = {
        key: cfg.keyId,
        amount: Math.round(amount * 100), // minor units (paise for INR)
        currency: cfg.currency,
        name: cfg.mode === 'live' ? cfg.siteName : `${cfg.siteName} [${badge}]`,
        description: `[${badge}] ${description || 'LibraVault payment'}${cleanCoupon ? ` (coupon ${cleanCoupon}, −${discount})` : ''}`,
        prefill: { name: name || '', email: email || '' },
        theme: { color: '#c9a227' },
        // Restrict the sheet to the admin-enabled payment methods.
        config: {
          display: {
            blocks: {
              methods: {
                name: 'Pay using',
                instruments: cfg.enabledMethods.map((m) => ({ method: m }))
              }
            },
            sequence: ['block.methods'],
            preferences: { show_default_blocks: false }
          }
        },
        handler(response) {
          settle({ ok: true, paymentId: response?.razorpay_payment_id || '' });
        },
        modal: {
          escape: true,
          ondismiss() { settle({ ok: false, reason: 'dismissed' }); }
        }
      };
      try {
        const rzp = new Razorpay(options);
        rzp.on?.('payment.failed', (resp) => {
          recordOutcome(transactionId, {
            status: 'failed',
            paymentId: resp?.error?.metadata?.payment_id || ''
          });
        });
        rzp.open();
      } catch (err) {
        settle({ ok: false, reason: 'failed', error: err?.message || 'Checkout failed to open.' });
      }
    });
  }

  const demoResult = await demoCheckout({
    amount, name, description, email, cfg,
    couponLabel: cleanCoupon
      ? `${cleanCoupon} applied — you save ${formatMoney(discount, cfg.currency)} (was ${formatMoney(originalAmount, cfg.currency)})`
      : ''
  });
  return finish(demoResult);
}

/* ───────────────────────── demo checkout modal ───────────────────────── */

const DEMO_CSS = `
.lv-pay-backdrop{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;
  padding:16px;background:rgba(8,6,3,.62);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
  animation:lvPayFade .18s ease both}
@keyframes lvPayFade{from{opacity:0}to{opacity:1}}
@keyframes lvPayUp{from{opacity:0;transform:translateY(14px) scale(.985)}to{opacity:1;transform:none}}
@keyframes lvPaySpin{to{transform:rotate(360deg)}}
@keyframes lvPayPop{0%{transform:scale(.6);opacity:0}70%{transform:scale(1.08)}100%{transform:scale(1);opacity:1}}
.lv-pay-card{width:min(430px,100%);max-height:calc(100dvh - 32px);overflow:auto;border-radius:20px;
  background:var(--bg-surface,#fffaf0);color:var(--text-primary,#221a0d);
  border:1px solid var(--brand-gold-border,rgba(201,162,39,.35));
  box-shadow:0 24px 70px rgba(0,0,0,.45);animation:lvPayUp .22s ease both;
  font-family:inherit}
.lv-pay-head{display:flex;align-items:flex-start;gap:12px;padding:20px 22px 0}
.lv-pay-mark{flex:0 0 auto;width:42px;height:42px;border-radius:12px;display:grid;place-items:center;
  font-weight:800;font-size:1.15rem;color:#241a05;
  background:linear-gradient(135deg,var(--brand-gold-highlight,#f3d27a),var(--brand-gold,#c9a227),var(--brand-gold-deep,#9a7b1c))}
.lv-pay-head h2{margin:0;font-size:1.08rem;line-height:1.25}
.lv-pay-head p{margin:3px 0 0;font-size:.84rem;color:var(--text-secondary,#6b5d43)}
.lv-pay-badge{margin-left:auto;flex:0 0 auto;font-size:.66rem;font-weight:800;letter-spacing:.12em;
  padding:5px 9px;border-radius:999px;border:1px solid var(--brand-gold-border,rgba(201,162,39,.45));
  color:var(--brand-gold,#9a7b1c);background:var(--brand-gold-soft,rgba(201,162,39,.12))}
.lv-pay-badge.live{color:#0c7a4d;border-color:rgba(12,122,77,.4);background:rgba(12,122,77,.1)}
.lv-pay-amount{display:flex;align-items:baseline;justify-content:space-between;gap:12px;
  margin:16px 22px 0;padding:14px 16px;border-radius:14px;
  background:var(--bg-surface-low,rgba(127,127,127,.08));
  border:1px solid var(--card-border,rgba(127,127,127,.18))}
.lv-pay-amount .lbl{font-size:.78rem;color:var(--text-muted,#8a7a5c);text-transform:uppercase;letter-spacing:.08em}
.lv-pay-amount .val{font-size:1.45rem;font-weight:800}
.lv-pay-tabs{display:flex;gap:6px;flex-wrap:wrap;padding:16px 22px 0}
.lv-pay-tab{flex:1 1 auto;min-width:64px;padding:9px 6px;border-radius:10px;cursor:pointer;
  font:inherit;font-size:.82rem;font-weight:700;text-align:center;
  color:var(--text-secondary,#6b5d43);background:transparent;
  border:1px solid var(--card-border,rgba(127,127,127,.25));transition:all .15s ease}
.lv-pay-tab[aria-selected="true"]{color:var(--brand-gold,#9a7b1c);
  border-color:var(--brand-gold,#c9a227);background:var(--brand-gold-soft,rgba(201,162,39,.12))}
.lv-pay-body{padding:16px 22px 4px}
.lv-pay-field{margin-bottom:12px}
.lv-pay-field label{display:block;font-size:.78rem;font-weight:700;margin-bottom:6px;
  color:var(--text-secondary,#6b5d43)}
.lv-pay-field input,.lv-pay-field select{width:100%;box-sizing:border-box;padding:12px 13px;
  border-radius:11px;font:inherit;font-size:.95rem;color:var(--text-primary,#221a0d);
  background:var(--bg-canvas,rgba(127,127,127,.06));
  border:1px solid var(--card-border,rgba(127,127,127,.3));outline:none}
.lv-pay-field input:focus,.lv-pay-field select:focus{border-color:var(--brand-gold,#c9a227);
  box-shadow:0 0 0 3px var(--brand-gold-soft,rgba(201,162,39,.18))}
.lv-pay-row{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.lv-pay-error{display:none;margin:2px 22px 0;padding:10px 13px;border-radius:11px;font-size:.84rem;
  color:#b3261e;background:rgba(179,38,30,.09);border:1px solid rgba(179,38,30,.3)}
.lv-pay-error.show{display:block}
.lv-pay-foot{padding:16px 22px 20px}
.lv-pay-btn{width:100%;padding:14px;border:0;border-radius:13px;cursor:pointer;font:inherit;
  font-size:1rem;font-weight:800;color:#241a05;display:flex;align-items:center;justify-content:center;gap:10px;
  background:linear-gradient(135deg,var(--brand-gold-highlight,#f3d27a),var(--brand-gold,#c9a227),var(--brand-gold-deep,#9a7b1c));
  box-shadow:0 10px 24px rgba(201,162,39,.32);transition:transform .12s ease,opacity .12s ease}
.lv-pay-btn:hover:not(:disabled){transform:translateY(-1px)}
.lv-pay-btn:disabled{opacity:.65;cursor:wait}
.lv-pay-cancel{width:100%;margin-top:9px;padding:10px;border:0;background:transparent;cursor:pointer;
  font:inherit;font-size:.88rem;font-weight:600;color:var(--text-muted,#8a7a5c)}
.lv-pay-note{margin:10px 2px 0;text-align:center;font-size:.76rem;line-height:1.5;
  color:var(--text-muted,#8a7a5c)}
.lv-pay-spinner{width:18px;height:18px;border-radius:50%;flex:0 0 auto;
  border:2.5px solid rgba(36,26,5,.25);border-top-color:#241a05;animation:lvPaySpin .7s linear infinite}
.lv-pay-state{padding:34px 26px 28px;text-align:center}
.lv-pay-state .ring{width:72px;height:72px;margin:0 auto 16px;border-radius:50%;display:grid;place-items:center;
  animation:lvPayPop .35s ease both}
.lv-pay-state .ring.ok{color:#0c7a4d;background:rgba(12,122,77,.12);border:1.5px solid rgba(12,122,77,.4)}
.lv-pay-state h3{margin:0 0 6px;font-size:1.15rem}
.lv-pay-state p{margin:0;font-size:.88rem;color:var(--text-secondary,#6b5d43);line-height:1.55}
@media (max-width:480px){.lv-pay-backdrop{padding:10px;align-items:flex-end}
  .lv-pay-card{border-radius:20px 20px 14px 14px}.lv-pay-row{grid-template-columns:1fr 1fr}}
`;

function methodFields(method, amountLabel) {
  switch (method) {
    case 'upi':
      return `<div class="lv-pay-field"><label for="lv-pay-upi">UPI ID</label>
        <input id="lv-pay-upi" data-field="upi" type="text" inputmode="email" autocomplete="off"
          placeholder="yourname@okbank" /></div>
        <p class="lv-pay-note" style="text-align:left;margin-top:0">A collect request would be sent to your UPI app for ${esc(amountLabel)}.</p>`;
    case 'netbanking':
      return `<div class="lv-pay-field"><label for="lv-pay-bank">Select bank</label>
        <select id="lv-pay-bank" data-field="bank">
          <option value="">Choose your bank…</option>
          <option>State Bank of India</option><option>HDFC Bank</option>
          <option>ICICI Bank</option><option>Axis Bank</option>
          <option>Punjab National Bank</option><option>Bank of Baroda</option>
        </select></div>`;
    case 'wallet':
      return `<div class="lv-pay-field"><label for="lv-pay-wallet">Select wallet</label>
        <select id="lv-pay-wallet" data-field="wallet">
          <option value="">Choose a wallet…</option>
          <option>Paytm</option><option>PhonePe</option><option>Mobikwik</option>
          <option>Freecharge</option><option>Amazon Pay</option>
        </select></div>`;
    case 'emi':
      return `<div class="lv-pay-field"><label for="lv-pay-emi">EMI plan</label>
        <select id="lv-pay-emi" data-field="emi">
          <option value="">Choose a plan…</option>
          <option>3 months</option><option>6 months</option>
          <option>9 months</option><option>12 months</option>
        </select></div>
        <div class="lv-pay-field"><label for="lv-pay-card">Card number</label>
        <input id="lv-pay-card" data-field="card" type="text" inputmode="numeric" autocomplete="cc-number"
          placeholder="4242 4242 4242 4242" maxlength="23" /></div>`;
    case 'card':
    default:
      return `<div class="lv-pay-field"><label for="lv-pay-card">Card number</label>
        <input id="lv-pay-card" data-field="card" type="text" inputmode="numeric" autocomplete="cc-number"
          placeholder="4242 4242 4242 4242" maxlength="23" /></div>
        <div class="lv-pay-row">
          <div class="lv-pay-field"><label for="lv-pay-exp">Expiry</label>
            <input id="lv-pay-exp" data-field="exp" type="text" inputmode="numeric" autocomplete="cc-exp"
              placeholder="MM/YY" maxlength="5" /></div>
          <div class="lv-pay-field"><label for="lv-pay-cvv">CVV</label>
            <input id="lv-pay-cvv" data-field="cvv" type="password" inputmode="numeric" autocomplete="cc-csc"
              placeholder="•••" maxlength="4" /></div>
        </div>
        <div class="lv-pay-field"><label for="lv-pay-cname">Name on card</label>
          <input id="lv-pay-cname" data-field="cname" type="text" autocomplete="cc-name"
            placeholder="Full name" /></div>`;
  }
}

function validateDemo(method, root) {
  const val = (f) => root.querySelector(`[data-field="${f}"]`)?.value?.trim() || '';
  if (method === 'upi') {
    return /^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(val('upi'))
      ? '' : 'Enter a valid UPI ID (e.g. yourname@okbank).';
  }
  if (method === 'netbanking') return val('bank') ? '' : 'Please select your bank.';
  if (method === 'wallet') return val('wallet') ? '' : 'Please select a wallet.';
  if (method === 'emi') {
    if (!val('emi')) return 'Please choose an EMI plan.';
    return val('card').replace(/\D/g, '').length >= 12 ? '' : 'Enter a valid card number.';
  }
  // card
  if (val('card').replace(/\D/g, '').length < 12) return 'Enter a valid card number (try 4242 4242 4242 4242).';
  const exp = val('exp').match(/^(\d{2})\/(\d{2})$/);
  if (!exp || Number(exp[1]) < 1 || Number(exp[1]) > 12) return 'Enter expiry as MM/YY.';
  if (val('cvv').length < 3) return 'Enter the 3-digit CVV.';
  return '';
}

function demoCheckout({ amount, name, description, email, cfg, couponLabel = '' }) {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve({ ok: false, reason: 'failed', error: 'Checkout unavailable.' });
      return;
    }
    const amountLabel = formatMoney(amount, cfg.currency);
    const badge = cfg.mode.toUpperCase();
    const missingKeyNote = cfg.mode !== 'demo'
      ? `${badge} mode is on but no Razorpay ${cfg.mode} Key ID is set in Admin → Settings, so this is a demo checkout.`
      : 'Demo checkout — no real money moves. Add a Razorpay Key ID in Admin → Settings to go live.';
    let method = cfg.enabledMethods.includes('upi') ? 'upi' : cfg.enabledMethods[0];
    let busy = false;
    let settled = false;

    const backdrop = document.createElement('div');
    backdrop.className = 'lv-pay-backdrop';
    backdrop.innerHTML = `
      <style>${DEMO_CSS}</style>
      <div class="lv-pay-card" role="dialog" aria-modal="true" aria-label="LibraVault checkout">
        <div class="lv-pay-main">
          <div class="lv-pay-head">
            <span class="lv-pay-mark" aria-hidden="true">L</span>
            <div>
              <h2>${esc(cfg.siteName)} checkout</h2>
              <p>${esc(description || 'LibraVault payment')}${email ? ` · ${esc(email)}` : ''}</p>
            </div>
            <span class="lv-pay-badge${cfg.mode === 'live' ? ' live' : ''}">${badge}</span>
          </div>
          <div class="lv-pay-amount">
            <span class="lbl">Amount payable</span>
            <span class="val">${esc(amountLabel)}</span>
          </div>
          ${couponLabel ? `<p class="lv-pay-note" style="margin:8px 22px 0;text-align:left;color:var(--brand-emerald,#0c7a4d);font-weight:700">🎟 ${esc(couponLabel)}</p>` : ''}
          <div class="lv-pay-tabs" role="tablist" aria-label="Payment method">
            ${cfg.enabledMethods.map((m) => `
              <button type="button" class="lv-pay-tab" role="tab" data-method="${m}"
                aria-selected="${m === method}">${METHOD_LABELS[m]}</button>`).join('')}
          </div>
          <div class="lv-pay-body" id="lv-pay-fields">${methodFields(method, amountLabel)}</div>
          <div class="lv-pay-error" id="lv-pay-error" role="alert"></div>
          <div class="lv-pay-foot">
            <button type="button" class="lv-pay-btn" id="lv-pay-submit">Pay ${esc(amountLabel)}</button>
            <button type="button" class="lv-pay-cancel" id="lv-pay-cancel">Cancel payment</button>
            <p class="lv-pay-note">🔒 ${esc(missingKeyNote)}</p>
          </div>
        </div>
      </div>`;

    const previouslyFocused = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.body.appendChild(backdrop);

    const card = backdrop.querySelector('.lv-pay-card');
    const fieldsBox = backdrop.querySelector('#lv-pay-fields');
    const errorBox = backdrop.querySelector('#lv-pay-error');
    const submitBtn = backdrop.querySelector('#lv-pay-submit');
    const cancelBtn = backdrop.querySelector('#lv-pay-cancel');

    const cleanup = () => {
      document.removeEventListener('keydown', onKey, true);
      document.body.style.overflow = prevOverflow;
      backdrop.remove();
      previouslyFocused?.focus?.({ preventScroll: true });
    };
    const settle = (result) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };
    const onKey = (e) => {
      if (e.key === 'Escape' && !busy) settle({ ok: false, reason: 'dismissed' });
      if (e.key === 'Tab') {
        const focusables = [...card.querySelectorAll('button,input,select,[tabindex]')]
          .filter((el) => !el.disabled && el.offsetParent !== null);
        if (!focusables.length) return;
        const first = focusables[0]; const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      if (e.key === 'Enter' && !busy && /INPUT|SELECT/.test(document.activeElement?.tagName || '')) {
        e.preventDefault();
        submitBtn.click();
      }
    };
    document.addEventListener('keydown', onKey, true);

    const bindFieldFormatting = () => {
      const cardInput = fieldsBox.querySelector('[data-field="card"]');
      cardInput?.addEventListener('input', () => {
        cardInput.value = cardInput.value.replace(/\D/g, '').slice(0, 19)
          .replace(/(.{4})/g, '$1 ').trim();
      });
      const expInput = fieldsBox.querySelector('[data-field="exp"]');
      expInput?.addEventListener('input', () => {
        const digits = expInput.value.replace(/\D/g, '').slice(0, 4);
        expInput.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
      });
      const cvvInput = fieldsBox.querySelector('[data-field="cvv"]');
      cvvInput?.addEventListener('input', () => {
        cvvInput.value = cvvInput.value.replace(/\D/g, '').slice(0, 4);
      });
      const nameInput = fieldsBox.querySelector('[data-field="cname"]');
      if (nameInput && name) nameInput.value = name;
    };
    bindFieldFormatting();
    fieldsBox.querySelector('input,select')?.focus({ preventScroll: true });

    backdrop.querySelectorAll('.lv-pay-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        if (busy) return;
        method = tab.dataset.method;
        backdrop.querySelectorAll('.lv-pay-tab').forEach((t) =>
          t.setAttribute('aria-selected', String(t === tab)));
        fieldsBox.innerHTML = methodFields(method, amountLabel);
        errorBox.classList.remove('show');
        bindFieldFormatting();
        fieldsBox.querySelector('input,select')?.focus({ preventScroll: true });
      });
    });

    cancelBtn.addEventListener('click', () => {
      if (!busy) settle({ ok: false, reason: 'dismissed' });
    });
    backdrop.addEventListener('mousedown', (e) => {
      if (e.target === backdrop && !busy) settle({ ok: false, reason: 'dismissed' });
    });

    submitBtn.addEventListener('click', () => {
      if (busy) return;
      const problem = validateDemo(method, fieldsBox);
      if (problem) {
        errorBox.textContent = problem;
        errorBox.classList.add('show');
        return;
      }
      busy = true;
      errorBox.classList.remove('show');
      submitBtn.disabled = true;
      cancelBtn.disabled = true;
      submitBtn.innerHTML = '<span class="lv-pay-spinner" aria-hidden="true"></span> Processing payment…';
      const paymentId = `demo_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
      setTimeout(() => {
        card.innerHTML = `
          <div class="lv-pay-state">
            <div class="ring ok" aria-hidden="true">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"/></svg>
            </div>
            <h3>Payment successful</h3>
            <p>${esc(amountLabel)} paid via ${esc(METHOD_LABELS[method])} (${badge} mode).<br/>
            Payment ID: <b>${esc(paymentId)}</b></p>
          </div>`;
        setTimeout(() => settle({ ok: true, paymentId }), 1100);
      }, 1400);
    });
  });
}
