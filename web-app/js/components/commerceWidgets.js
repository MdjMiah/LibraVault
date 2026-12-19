/**
 * Commerce + engagement widgets (specialist C): wishlist heart,
 * price-alert form, newsletter signup, Gift Pro + redeem sections.
 * Mounted by products / pro / blog / donate / footer / dashboard.
 * All persistence via commerceService (demo/local-first); checkout via
 * paymentService.pay (demo modal or Razorpay test/live per settings).
 */
import { escapeHtml, icon } from '../utils/format.js?v=20261219g';
import { showToast } from './ui.js?v=20261219g';
import { authStore } from '../store/authStore.js?v=20261219g';
import { getSettings } from '../services/dataService.js?v=20261219g';
import { pay } from '../services/paymentService.js?v=20261219g';
import {
  isWishlisted, toggleWishlist,
  subscribePriceAlert, listPriceAlerts, removePriceAlert,
  simulatePriceDrop, clearDemoPrice, demoPriceFor,
  createGift, redeemGift,
  subscribeNewsletter, unsubscribeNewsletter, subscriberStatus,
  isValidEmail, normalizeEmail
} from '../services/commerceService.js?v=20261219g';

const esc = escapeHtml;
const inr = (n) => '₹' + (Number(n) || 0).toLocaleString('en-IN',
  { maximumFractionDigits: (Number(n) || 0) % 1 ? 2 : 0 });
let mountSeq = 0;
const uid = (p) => `${p}-${++mountSeq}`;

export const COMMERCE_CSS = `
.lvx-card{padding:22px;border-radius:20px;border:1px solid var(--card-border);
  background:linear-gradient(160deg,var(--card-top),var(--card-bottom));box-shadow:var(--card-shadow)}
.lvx-card h2,.lvx-card h3{margin:0 0 6px;color:var(--text-primary);display:flex;align-items:center;gap:9px}
.lvx-card h2{font-size:1.22rem}.lvx-card h3{font-size:1.05rem}
.lvx-card .ic{color:var(--brand-gold);display:inline-flex;flex:0 0 auto}
.lvx-sub{color:var(--text-muted);margin:0 0 16px;font-size:.92rem;line-height:1.6}
.lvx-field{margin-bottom:13px}
.lvx-field label{display:block;font-size:.85rem;font-weight:700;color:var(--text-secondary);margin-bottom:6px}
.lvx-field label .opt{color:var(--text-muted);font-weight:600}
.lvx-field input,.lvx-field select,.lvx-field textarea{width:100%;box-sizing:border-box;min-height:46px;
  padding:10px 14px;border-radius:12px;border:1px solid var(--card-border);background:var(--pill-bg);
  color:var(--text-primary);font:inherit;font-size:.95rem}
.lvx-field textarea{min-height:74px;resize:vertical}
.lvx-field input:focus,.lvx-field select:focus,.lvx-field textarea:focus{
  outline:2px solid var(--brand-gold-border);outline-offset:1px;border-color:var(--brand-gold)}
.lvx-row{display:flex;gap:10px;flex-wrap:wrap;align-items:stretch}
.lvx-row>*{flex:1 1 160px}
.lvx-error{display:none;margin:12px 0;padding:11px 14px;border-radius:12px;font-size:.88rem;line-height:1.55;
  border:1px solid var(--brand-crimson);color:var(--brand-crimson)}
.lvx-error.show{display:block}
.lvx-ok{margin:12px 0;padding:13px 15px;border-radius:14px;font-size:.92rem;line-height:1.6;
  border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft);color:var(--text-secondary)}
.lvx-ok b{color:var(--text-primary)}
.lvx-demo-note{font-size:.82rem;color:var(--text-muted);line-height:1.55;margin-top:10px}
.lvx-demo-note b{color:var(--brand-gold)}
.lvx-code{font-family:var(--font-mono,monospace);font-size:clamp(1.05rem,4vw,1.4rem);font-weight:800;
  letter-spacing:.06em;color:var(--brand-gold);text-align:center;padding:14px;border-radius:14px;
  border:1px dashed var(--brand-gold-border);background:var(--brand-gold-soft);margin:12px 0;word-break:break-all}
.lvx-heart{position:absolute;top:52px;right:11px;z-index:3;width:42px;height:42px;border-radius:50%;
  display:flex;align-items:center;justify-content:center;cursor:pointer;
  border:1px solid var(--card-border);background:color-mix(in srgb,var(--card-bottom) 82%,transparent);
  color:var(--text-secondary);backdrop-filter:blur(6px);transition:all var(--transition-fast)}
.lvx-heart:hover{color:var(--brand-crimson,#e05260);border-color:var(--brand-crimson,#e05260);transform:scale(1.06)}
.lvx-heart[aria-pressed="true"]{color:#fff;background:var(--brand-crimson,#d93a4b);border-color:transparent}
.lvx-heart-inline{position:static;width:auto;height:auto;min-height:46px;border-radius:999px;padding:0 18px;
  gap:8px;font-weight:700;font-size:.92rem;background:var(--pill-bg)}
.lvx-heart-inline[aria-pressed="true"]{background:var(--brand-crimson,#d93a4b);color:#fff}
.lvx-alert-list{list-style:none;margin:14px 0 0;padding:0;display:grid;gap:8px}
.lvx-alert-list li{display:flex;gap:9px;align-items:center;flex-wrap:wrap;padding:10px 13px;border-radius:12px;
  border:1px solid var(--card-border);color:var(--text-secondary);font-size:.88rem;line-height:1.5}
.lvx-alert-list .grow{flex:1 1 180px;min-width:0}
.lvx-pill{display:inline-flex;align-items:center;gap:5px;font-size:.7rem;font-weight:800;letter-spacing:.05em;
  text-transform:uppercase;border-radius:999px;padding:3px 10px;border:1px solid var(--brand-gold-border);
  background:var(--brand-gold-soft);color:var(--brand-gold)}
.lvx-pill.hit{border-color:var(--brand-emerald);color:var(--brand-emerald);background:transparent}
.lvx-mini-btn{min-height:38px;padding:0 14px;border-radius:999px;font-weight:700;font-size:.85rem;cursor:pointer;
  border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-primary)}
.lvx-mini-btn:hover{border-color:var(--card-border-hover)}
.lvx-mini-btn.danger{color:var(--brand-crimson)}
.lvx-news{display:flex;gap:9px;flex-wrap:wrap}
.lvx-news input{flex:1 1 210px;min-height:46px;padding:10px 14px;border-radius:999px;box-sizing:border-box;
  border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-primary);font:inherit}
.lvx-news input:focus{outline:2px solid var(--brand-gold-border);border-color:var(--brand-gold)}
.lvx-news-msg{font-size:.86rem;line-height:1.55;margin-top:10px;color:var(--text-secondary)}
.lvx-news-msg.err{color:var(--brand-crimson)}
.lvx-link-btn{background:none;border:0;padding:0;color:var(--brand-gold);font:inherit;font-weight:700;cursor:pointer}
@media (max-width:430px){.lvx-card{padding:18px}.lvx-news .btn-gold{flex:1 1 100%}}
`;

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch { return false; }
  }
}

const currentUser = () => { try { return authStore.currentUser(); } catch { return null; } };
const ownerId = (user) => user?.id || 'guest';

/* ───────────────────────── wishlist heart ───────────────────────── */

/** Heart toggle button HTML. Bind with bindWishlistHearts(). */
export function heartButtonHtml(product, user = currentUser(), { inline = false } = {}) {
  const active = isWishlisted(product.id, ownerId(user));
  const label = active ? 'Remove from wishlist' : 'Add to wishlist';
  return `<button type="button" class="lvx-heart${inline ? ' lvx-heart-inline' : ''}"
    data-lvx-heart="${esc(product.id)}" aria-pressed="${active}"
    aria-label="${label}: ${esc(product.name || '')}" title="${label}">
    ${icon(active ? 'heartFill' : 'heart', inline ? 17 : 19)}${inline ? `<span>${active ? 'Wishlisted' : 'Wishlist'}</span>` : ''}
  </button>`;
}

/**
 * Wire every [data-lvx-heart] in scope. getProduct(id) must return the
 * product snapshot {id,name,price,mrp,category,image,emoji}.
 */
export function bindWishlistHearts(scope, getProduct, { user = currentUser(), onChange = null } = {}) {
  scope?.querySelectorAll('[data-lvx-heart]:not([data-lvx-bound])').forEach((btn) => {
    btn.dataset.lvxBound = '1';
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const product = getProduct(btn.dataset.lvxHeart);
      if (!product) return;
      const { added, count } = toggleWishlist(product, ownerId(user));
      const inline = btn.classList.contains('lvx-heart-inline');
      btn.setAttribute('aria-pressed', String(added));
      btn.setAttribute('aria-label',
        `${added ? 'Remove from wishlist' : 'Add to wishlist'}: ${product.name || ''}`);
      btn.title = added ? 'Remove from wishlist' : 'Add to wishlist';
      btn.innerHTML = `${icon(added ? 'heartFill' : 'heart', inline ? 17 : 19)}` +
        (inline ? `<span>${added ? 'Wishlisted' : 'Wishlist'}</span>` : '');
      showToast(added
        ? `Added to wishlist (${count}) — see it under My Library`
        : 'Removed from wishlist');
      if (onChange) onChange({ added, count, product });
    });
  });
}

/* ───────────────────────── price alert ───────────────────────── */

/** Price-alert signup + demo price-drop simulation for one product. */
export function mountPriceAlert(el, product, { user = currentUser() } = {}) {
  if (!el || !product?.id) return;
  const id = uid('lvx-alert');
  const defaultTarget = Math.max(1, Math.round((Number(product.price) || 0) * 0.9));

  const paint = () => {
    const email = normalizeEmail(user?.email || el.querySelector(`#${id}-email`)?.value || '');
    const mine = email
      ? listPriceAlerts(email).filter((a) => String(a.productId) === String(product.id))
      : [];
    const demo = demoPriceFor(product.id);
    el.innerHTML = `
    <style>${COMMERCE_CSS}</style>
    <section class="lvx-card" aria-labelledby="${id}-h" style="margin-top:18px">
      <h3 id="${id}-h"><span class="ic">${icon('bell', 19)}</span> Price-drop alert</h3>
      <p class="lvx-sub">We will note your email here and flag it the moment
        <b>${esc(product.name)}</b> drops to your target.
        ${demo ? `<br/><span class="lvx-pill hit">Demo price now ${inr(demo)}</span>
          <span style="color:var(--text-muted)">(simulated — shop price is still ${inr(product.price)})</span>` : ''}</p>
      <form data-lvx-alert-form novalidate>
        <div class="lvx-row">
          <div class="lvx-field" style="margin:0">
            <label for="${id}-email">Email</label>
            <input id="${id}-email" type="email" inputmode="email" autocomplete="email"
              placeholder="you@example.com" value="${esc(email)}" required />
          </div>
          <div class="lvx-field" style="margin:0">
            <label for="${id}-target">Alert me at or below (₹)</label>
            <input id="${id}-target" type="number" inputmode="numeric" min="1"
              max="${Math.max(1, (Number(product.price) || 1) - 1)}" value="${mine[0]?.targetPrice || defaultTarget}" />
          </div>
        </div>
        <div class="lvx-error" data-lvx-alert-error role="alert"></div>
        <div class="lvx-row" style="margin-top:13px">
          <button type="submit" class="btn-gold">${icon('bell', 16)} ${mine.length ? 'Update alert' : 'Set price alert'}</button>
          <button type="button" class="btn-glass" data-lvx-simulate
            title="Demo only: pretend the price just dropped 15%">
            Simulate 15% price drop (demo)</button>
          ${demo ? '<button type="button" class="btn-glass" data-lvx-sim-clear>Reset demo price</button>' : ''}
        </div>
        <p class="lvx-demo-note"><b>Demo:</b> alerts are stored on this device and shown in
          Admin → Engagement. The simulate button pretends a drop so you can see an alert trigger —
          no real email is sent until a mail service is connected.</p>
      </form>
      ${mine.length ? `<ul class="lvx-alert-list">${mine.map((a) => `
        <li><span class="grow"><b>${esc(a.email)}</b> · target ${inr(a.targetPrice)}
          ${a.status === 'triggered'
            ? `· <span class="lvx-pill hit">Triggered at ${inr(a.notifiedPrice)}</span>`
            : '· <span class="lvx-pill">Watching</span>'}</span>
          <button type="button" class="lvx-mini-btn danger" data-lvx-alert-remove="${esc(a.id)}">Remove</button>
        </li>`).join('')}</ul>` : ''}
    </section>`;

    const errorEl = el.querySelector('[data-lvx-alert-error]');
    const showError = (msg) => { errorEl.textContent = msg; errorEl.classList.add('show'); };

    el.querySelector('[data-lvx-alert-form]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const res = subscribePriceAlert({
        product,
        email: el.querySelector(`#${id}-email`).value,
        targetPrice: el.querySelector(`#${id}-target`).value
      });
      if (!res.ok) { showError(res.error); return; }
      showToast(`Price alert set — we will flag ${res.alert.email} at ${inr(res.alert.targetPrice)} or below`);
      paint();
    });
    el.querySelector('[data-lvx-simulate]')?.addEventListener('click', () => {
      const res = simulatePriceDrop(product, 15);
      if (!res.ok) { showError(res.error); return; }
      showToast(res.triggered.length
        ? `Demo drop to ${inr(res.newPrice)} — ${res.triggered.length} alert(s) triggered!`
        : `Demo drop to ${inr(res.newPrice)} — no alert target met yet`);
      paint();
    });
    el.querySelector('[data-lvx-sim-clear]')?.addEventListener('click', () => {
      clearDemoPrice(product.id);
      showToast('Demo price reset');
      paint();
    });
    el.querySelectorAll('[data-lvx-alert-remove]').forEach((btn) => {
      btn.addEventListener('click', () => {
        removePriceAlert(btn.dataset.lvxAlertRemove);
        showToast('Price alert removed');
        paint();
      });
    });
  };
  paint();
}

/* ───────────────────────── newsletter ───────────────────────── */

/**
 * Newsletter signup. variant: 'card' (blog/donate) | 'footer' (compact).
 * Includes an unsubscribe mode so the demo list can be left again.
 */
export function mountNewsletter(el, { source = 'footer', variant = 'card', user = currentUser() } = {}) {
  if (!el) return;
  const id = uid('lvx-news');
  let mode = 'subscribe'; // | 'unsubscribe'

  const paint = (message = '', isError = false) => {
    const prefill = normalizeEmail(user?.email || '');
    const already = prefill && subscriberStatus(prefill) === 'active';
    const form = `
      <form class="lvx-news" data-lvx-news-form novalidate>
        <label class="sr-only" for="${id}-email">Email address</label>
        <input id="${id}-email" type="email" inputmode="email" autocomplete="email"
          placeholder="you@example.com" value="${esc(prefill)}" required />
        <button type="submit" class="btn-gold">${icon('mail', 16)}
          ${mode === 'subscribe' ? 'Subscribe' : 'Unsubscribe'}</button>
      </form>
      <div class="lvx-news-msg${isError ? ' err' : ''}" role="${isError ? 'alert' : 'status'}">
        ${message ? esc(message) : (already && mode === 'subscribe'
          ? 'You are already subscribed with this email on this device.'
          : 'One thoughtful email a week — new books, reading lists and LibraVault news. No spam.')}
        <button type="button" class="lvx-link-btn" data-lvx-news-toggle>
          ${mode === 'subscribe' ? 'Unsubscribe instead' : 'Back to subscribe'}</button>
      </div>
      <p class="lvx-demo-note"><b>Demo list:</b> signups are stored on this device
        (Admin → Engagement) until a mail service is connected.</p>`;

    el.innerHTML = variant === 'footer'
      ? `<style>${COMMERCE_CSS}</style>
         <div class="lvx-news-footer">
           <h4 style="margin:0 0 8px;color:var(--text-primary)">The Vault Letter</h4>
           ${form}
         </div>`
      : `<style>${COMMERCE_CSS}</style>
         <section class="lvx-card" aria-labelledby="${id}-h">
           <h3 id="${id}-h"><span class="ic">${icon('mail', 19)}</span> The Vault Letter</h3>
           <p class="lvx-sub">New public-domain finds, reading lists and product news —
             straight to your inbox, once a week.</p>
           ${form}
         </section>`;

    el.querySelector('[data-lvx-news-toggle]')?.addEventListener('click', () => {
      mode = mode === 'subscribe' ? 'unsubscribe' : 'subscribe';
      paint();
      el.querySelector(`#${id}-email`)?.focus();
    });
    el.querySelector('[data-lvx-news-form]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = el.querySelector(`#${id}-email`).value;
      if (!isValidEmail(email)) { paint('Please enter a valid email address.', true); return; }
      if (mode === 'subscribe') {
        const res = subscribeNewsletter(email, source);
        if (!res.ok) { paint(res.error, true); return; }
        showToast(res.already ? 'Already subscribed — welcome back!' : 'Subscribed to The Vault Letter');
        paint(res.already
          ? `${normalizeEmail(email)} is already on the list.`
          : `Welcome aboard! ${normalizeEmail(email)} is subscribed (demo list on this device).`);
      } else {
        const res = unsubscribeNewsletter(email);
        if (!res.ok) { paint(res.error, true); return; }
        showToast('Unsubscribed from The Vault Letter');
        paint(res.already
          ? `${normalizeEmail(email)} was already unsubscribed.`
          : `${normalizeEmail(email)} has been unsubscribed. You can rejoin any time.`);
      }
    });
  };
  paint();
}

/* ───────────────────────── Gift Pro + redeem ───────────────────────── */

function giftPlans() {
  let s = {};
  try { s = getSettings() || {}; } catch { s = {}; }
  return [
    { id: 'gift_monthly', name: 'Pro Monthly', days: 30, price: Number(s.proMonthly) > 0 ? Number(s.proMonthly) : 149 },
    { id: 'gift_yearly', name: 'Pro Yearly', days: 365, price: Number(s.proYearly) > 0 ? Number(s.proYearly) : 999 }
  ];
}

/** “Gift Pro to a friend” checkout card for /pro (and /gift). */
export function mountGiftPro(el, { user = currentUser() } = {}) {
  if (!el) return;
  const id = uid('lvx-gift');
  const plans = giftPlans();
  let busy = false;

  el.innerHTML = `
  <style>${COMMERCE_CSS}</style>
  <section class="lvx-card" aria-labelledby="${id}-h">
    <h2 id="${id}-h"><span class="ic">${icon('gift', 21)}</span> Gift Pro to a friend</h2>
    <p class="lvx-sub">Buy Pro for someone else — they get a gift code to redeem
      for instant, ad-free downloads. The code is shown here after checkout;
      share it with them however you like.</p>
    <form data-lvx-gift-form novalidate>
      <div class="lvx-row">
        <div class="lvx-field">
          <label for="${id}-name">Recipient name <span class="opt">(optional)</span></label>
          <input id="${id}-name" type="text" maxlength="80" placeholder="e.g. Rina" autocomplete="off" />
        </div>
        <div class="lvx-field">
          <label for="${id}-email">Recipient email</label>
          <input id="${id}-email" type="email" inputmode="email" placeholder="friend@example.com" required />
        </div>
      </div>
      <div class="lvx-field">
        <label for="${id}-plan">Plan</label>
        <select id="${id}-plan">
          ${plans.map((p, i) => `<option value="${i}" ${i === 1 ? 'selected' : ''}>
            ${esc(p.name)} — ${p.days} days · ${inr(p.price)}</option>`).join('')}
        </select>
      </div>
      <div class="lvx-field">
        <label for="${id}-msg">Gift message <span class="opt">(optional)</span></label>
        <textarea id="${id}-msg" maxlength="240" placeholder="Happy reading!"></textarea>
      </div>
      <div class="lvx-error" data-lvx-gift-error role="alert"></div>
      <div data-lvx-gift-result></div>
      <button type="submit" class="btn-gold" data-lvx-gift-buy style="width:100%">
        ${icon('gift', 17)} Buy gift</button>
      <p class="lvx-demo-note"><b>Demo/Razorpay-ready:</b> checkout follows the site payment
        mode — in demo mode no real money moves and the code works on this device.
        The recipient redeems it below or at <a href="/redeem" data-nav style="color:var(--brand-gold);font-weight:700">/redeem</a>
        after logging in with the gifted email.</p>
    </form>
  </section>`;

  const errorEl = el.querySelector('[data-lvx-gift-error]');
  const resultEl = el.querySelector('[data-lvx-gift-result]');
  const buyBtn = el.querySelector('[data-lvx-gift-buy]');
  const showError = (msg) => { errorEl.textContent = msg; errorEl.classList.add('show'); };

  el.querySelector('[data-lvx-gift-form]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    errorEl.classList.remove('show');
    const recipientName = el.querySelector(`#${id}-name`).value.trim();
    const recipientEmail = normalizeEmail(el.querySelector(`#${id}-email`).value);
    const plan = plans[Number(el.querySelector(`#${id}-plan`).value)] || plans[0];
    const message = el.querySelector(`#${id}-msg`).value.trim();
    if (!isValidEmail(recipientEmail)) { showError('Please enter a valid recipient email.'); return; }
    if (user && normalizeEmail(user.email) === recipientEmail) {
      showError('That is your own email — use “Go Pro” above for yourself, or gift a friend instead.');
      return;
    }
    busy = true;
    buyBtn.disabled = true;
    buyBtn.textContent = 'Opening secure checkout…';
    try {
      const result = await pay({
        amountRupees: plan.price,
        name: 'LibraVault Pro Gift',
        description: `Gift: ${plan.name} (${plan.days} days) for ${recipientEmail}`,
        email: user?.email || recipientEmail,
        type: 'pro'
      });
      if (!result || result.ok === false) {
        throw new Error(result?.error || 'Payment was not completed. You have not been charged — please try again.');
      }
      const created = createGift({
        recipientName, recipientEmail,
        buyerName: user?.name || '', buyerEmail: user?.email || '',
        planId: plan.id, planName: plan.name, days: plan.days,
        amount: result.amount ?? plan.price,
        paymentId: result.paymentId || '', mode: result.mode || 'demo', message
      });
      if (!created.ok) throw new Error(created.error);
      const gift = created.gift;
      resultEl.innerHTML = `
        <div class="lvx-ok" role="status">
          <b>Gift ready${recipientName ? ` for ${esc(recipientName)}` : ''}!</b>
          ${esc(plan.name)} (${plan.days} days) for <b>${esc(recipientEmail)}</b>.
          ${result.mode === 'demo' ? 'Demo payment — no real money was charged.' : ''}
          Share this code with them; they redeem it after logging in with that email.
        </div>
        <div class="lvx-code" aria-label="Gift code">${esc(gift.code)}</div>
        <div class="lvx-row" style="margin-bottom:13px">
          <button type="button" class="btn-glass" data-lvx-gift-copy>${icon('copy', 16)} Copy code</button>
          <a class="btn-glass" href="/redeem" data-nav>Redeem page</a>
        </div>`;
      resultEl.querySelector('[data-lvx-gift-copy]')?.addEventListener('click', async () => {
        showToast(await copyText(gift.code) ? 'Gift code copied' : `Gift code: ${gift.code}`);
      });
      showToast('Gift Pro code created');
      buyBtn.innerHTML = `${icon('gift', 17)} Buy another gift`;
    } catch (err) {
      showError(err?.message || 'Something went wrong during checkout. You have not been charged.');
      buyBtn.innerHTML = `${icon('gift', 17)} Buy gift`;
    } finally {
      busy = false;
      buyBtn.disabled = false;
    }
  });
}

/** Redeem-a-gift-code card. Applies Pro days to the signed-in account. */
export function mountRedeemGift(el, { user = currentUser(), prefill = '' } = {}) {
  if (!el) return;
  const id = uid('lvx-redeem');
  let busy = false;

  el.innerHTML = `
  <style>${COMMERCE_CSS}</style>
  <section class="lvx-card" aria-labelledby="${id}-h">
    <h2 id="${id}-h"><span class="ic">${icon('gift', 21)}</span> Redeem a gift code</h2>
    <p class="lvx-sub">${user
      ? `Signed in as <b>${esc(user.email || user.name || '')}</b>. Gift days are added to your account — on top of any Pro time you already have.`
      : 'Log in with the email the gift was sent to, then enter the code here.'}</p>
    ${user ? `
    <form data-lvx-redeem-form novalidate>
      <div class="lvx-field">
        <label for="${id}-code">Gift code</label>
        <input id="${id}-code" type="text" autocomplete="off" autocapitalize="characters"
          spellcheck="false" placeholder="LV-GIFT-XXXX-XXXX" value="${esc(prefill)}" required
          style="text-transform:uppercase;letter-spacing:.05em" />
      </div>
      <div class="lvx-error" data-lvx-redeem-error role="alert"></div>
      <div data-lvx-redeem-result></div>
      <button type="submit" class="btn-gold" data-lvx-redeem-btn style="width:100%">
        ${icon('check', 17)} Redeem gift</button>
    </form>` : `
    <div class="lvx-row">
      <a class="btn-gold" href="/login?next=/redeem" data-nav>${icon('login', 16)} Log in to redeem</a>
      <a class="btn-glass" href="/signup?next=/redeem" data-nav>Create free account</a>
    </div>`}
  </section>`;

  if (!user) return;
  const errorEl = el.querySelector('[data-lvx-redeem-error]');
  const resultEl = el.querySelector('[data-lvx-redeem-result]');
  const btn = el.querySelector('[data-lvx-redeem-btn]');
  const showError = (msg) => { errorEl.textContent = msg; errorEl.classList.add('show'); };

  el.querySelector('[data-lvx-redeem-form]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    errorEl.classList.remove('show');
    const me = currentUser() || user;
    const res = redeemGift(el.querySelector(`#${id}-code`).value, me);
    if (!res.ok) { showError(res.error); return; }
    busy = true;
    btn.disabled = true;
    btn.textContent = 'Applying your gift…';
    try {
      await authStore.setPro(me.id, res.proUntil, {
        planId: res.gift.planId || 'gift',
        planName: `Gift: ${res.gift.planName}`,
        amount: 0,
        paymentId: res.gift.paymentId || '',
        mode: res.gift.mode || 'demo',
        recordSubscription: true
      });
      const until = new Date(res.proUntil).toLocaleDateString('en-IN',
        { day: 'numeric', month: 'long', year: 'numeric' });
      resultEl.innerHTML = `<div class="lvx-ok" role="status">
        <b>Gift redeemed — welcome to Pro!</b> ${res.days} days added
        ${res.extended ? 'on top of your current Pro time' : 'to your account'}.
        Pro is active until <b>${esc(until)}</b>.</div>
        <div class="lvx-row" style="margin-bottom:13px">
          <a class="btn-gold" href="/dashboard" data-nav>My dashboard</a>
          <a class="btn-glass" href="/" data-nav>Explore the archive</a>
        </div>`;
      showToast(`Gift redeemed — ${res.days} Pro days added`);
      btn.textContent = 'Gift redeemed';
    } catch (err) {
      // Code is already consumed in the store; surface honestly + support path.
      showError(`Your code was accepted but Pro could not be applied (${err?.message || 'unknown error'}). ` +
        'Please contact support with your gift code so we can fix it.');
      btn.disabled = false;
      btn.innerHTML = `${icon('check', 17)} Redeem gift`;
    } finally {
      busy = false;
    }
  });
}
