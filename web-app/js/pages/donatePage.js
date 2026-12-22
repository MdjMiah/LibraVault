/**
 * Donate page (/donate)
 * Amount chips from settings + custom amount, optional name/message,
 * checkout via the payment service, thank-you state and a donor wall.
 * In demo mode no real money moves.
 */
import { escapeHtml, icon, getInitials } from '../utils/format.js?v=20261222a';
import { updatePageSeo } from '../utils/seo.js?v=20261222a';
import { showToast } from '../components/ui.js?v=20261222a';
import { authStore } from '../store/authStore.js?v=20261222a';
import { getSettings, addDonation, listDonations, isDemoMode, computeCouponDiscount } from '../services/dataService.js?v=20261222a';
import { pay } from '../services/paymentService.js?v=20261222a';
import { mountCouponField } from '../components/couponField.js?v=20261222a';
import { mountNewsletter } from '../components/commerceWidgets.js?v=20261222a';

const inr = (n) => {
  const v = Number(n) || 0;
  return '₹' + v.toLocaleString('en-IN', { maximumFractionDigits: v % 1 ? 2 : 0 });
};

function settings() {
  try { return getSettings() || {}; } catch { return {}; }
}

function currentUser() {
  try { return authStore.currentUser(); } catch { return null; }
}

/** Payment mode badge from settings (demo | test | live, default demo). */
function modeBadgeHtml() {
  const raw = String(settings().razorpayMode || 'demo').toLowerCase();
  const label = raw === 'live' ? 'Live' : raw === 'test' ? 'Test' : 'Demo';
  const note = label === 'Live' ? 'Real payments are on' : `${label} payments — no real money is charged`;
  return `<span class="don-mode don-mode-${label.toLowerCase()}" title="${escapeHtml(note)}">${icon('lock', 12)} ${label} mode</span>`;
}

function donationDate(d) {
  const raw = d?.createdAt ?? d?.at ?? d?.date ?? d?.ts ?? d?.time;
  const n = Number(raw);
  const date = Number.isFinite(n) && n > 0 ? new Date(n) : (raw ? new Date(raw) : null);
  if (!date || Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

const donationAmount = (d) => Number(d?.amount ?? d?.amountRupees ?? d?.value) || 0;

export function renderDonatePage({ root }) {
  updatePageSeo({
    title: 'Donate | LibraVault',
    description: 'Support LibraVault with a donation of any size. Your contribution keeps the open library of books, audiobooks and cinema free for every reader.'
  });

  const s = settings();
  const rawAmounts = Array.isArray(s.donationAmounts) ? s.donationAmounts : [];
  const amounts = [...new Set(rawAmounts.map(Number).filter((n) => n > 0))].sort((a, b) => a - b);
  const chips = amounts.length ? amounts : [51, 101, 251, 501, 1001];
  const user = currentUser();
  let selected = chips.includes(251) ? 251 : chips[Math.min(1, chips.length - 1)];
  let busy = false;

  root.innerHTML = `
  <style>
    .don-wrap{max-width:1080px;margin:0 auto;padding:8px 4px 34px}
    .don-hero{text-align:center;padding:32px 16px 6px}
    .don-hero .eyebrow{color:var(--brand-gold);letter-spacing:.18em;text-transform:uppercase;font-size:.72rem;font-weight:700}
    .don-hero h1{font-size:clamp(1.8rem,5vw,2.7rem);margin:10px 0 8px;color:var(--text-primary)}
    .don-hero h1 em{font-style:normal;color:var(--brand-gold)}
    .don-hero p{color:var(--text-secondary);max-width:640px;margin:0 auto;line-height:1.65}
    .don-demo{max-width:640px;margin:16px auto 0;padding:11px 15px;border-radius:14px;text-align:left;
      border:1px dashed var(--brand-gold-border);background:var(--brand-gold-soft);
      color:var(--text-secondary);font-size:.88rem;line-height:1.55}
    .don-demo b{color:var(--brand-gold)}
    .don-grid{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);gap:18px;margin-top:28px;align-items:start}
    .don-card{padding:24px;border-radius:20px;border:1px solid var(--card-border);
      background:linear-gradient(160deg,var(--card-top),var(--card-bottom));box-shadow:var(--card-shadow)}
    .don-card h2{display:flex;align-items:center;gap:10px;margin:0 0 4px;font-size:1.18rem;color:var(--text-primary)}
    .don-card h2 .ic{color:var(--brand-gold);display:inline-flex}
    .don-card .sub{color:var(--text-muted);margin:0 0 18px;font-size:.9rem;line-height:1.55}
    .don-label{display:block;font-size:.82rem;font-weight:700;color:var(--text-secondary);margin:0 0 9px}
    .don-chips{display:flex;flex-wrap:wrap;gap:9px;margin-bottom:16px}
    .don-chip{min-height:48px;padding:0 18px;border-radius:999px;font-weight:800;font-size:.98rem;
      color:var(--text-secondary);border:1px solid var(--card-border);background:var(--pill-bg);
      transition:all var(--transition-fast)}
    .don-chip:hover{border-color:var(--card-border-hover);color:var(--text-primary)}
    .don-chip[aria-pressed="true"]{background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold),var(--brand-gold-deep));
      color:#0B0E16;border-color:transparent}
    .don-field{margin-bottom:15px}
    .don-field label{display:block;font-size:.82rem;font-weight:700;color:var(--text-secondary);margin-bottom:6px}
    .don-field label .opt{color:var(--text-muted);font-weight:600}
    .don-amount{position:relative}
    .don-amount .rs{position:absolute;left:15px;top:50%;transform:translateY(-50%);color:var(--brand-gold);font-weight:800;pointer-events:none}
    .don-field input,.don-field textarea{width:100%;box-sizing:border-box;padding:13px 14px;border-radius:12px;
      font-size:16px;color:var(--text-primary);background:var(--input-bg);border:1px solid var(--card-border);
      outline:none;transition:border-color var(--transition-fast),box-shadow var(--transition-fast)}
    .don-amount input{padding-left:34px}
    .don-field textarea{min-height:76px;resize:vertical;line-height:1.55}
    .don-field input:focus,.don-field textarea:focus{border-color:var(--brand-gold-border);box-shadow:0 0 0 3px var(--brand-gold-soft)}
    .don-error{display:none;margin-bottom:14px;padding:11px 14px;border-radius:12px;font-size:.88rem;line-height:1.55;
      border:1px solid var(--brand-crimson);color:var(--brand-crimson)}
    .don-error.show{display:block}
    .don-submit{width:100%}
    .don-mode-row{display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin-top:13px}
    .don-mode{display:inline-flex;align-items:center;gap:5px;font-size:.72rem;font-weight:800;
      letter-spacing:.05em;text-transform:uppercase;border-radius:999px;padding:4px 11px;
      border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft);color:var(--brand-gold)}
    .don-mode-live{border-color:var(--brand-emerald);color:var(--brand-emerald);background:transparent}
    .don-submit:disabled{opacity:.65;cursor:wait;transform:none}
    .don-secure{display:flex;gap:8px;align-items:flex-start;margin:14px 0 0;color:var(--text-muted);
      font-size:.84rem;line-height:1.55}
    .don-secure .ic{flex:0 0 auto;margin-top:1px;display:inline-flex;color:var(--brand-emerald)}
    .don-thanks{text-align:center;padding:10px 4px 4px}
    .don-thanks .tick{width:62px;height:62px;margin:0 auto 14px;border-radius:50%;display:flex;align-items:center;
      justify-content:center;color:var(--brand-gold);background:var(--brand-gold-soft);border:1px solid var(--brand-gold-border)}
    .don-thanks h2{justify-content:center}
    .don-thanks p{color:var(--text-secondary);line-height:1.65;margin:0 auto 8px;max-width:420px}
    .don-thanks .pid{color:var(--text-muted);font-size:.86rem}
    .don-thanks .row{display:flex;gap:9px;flex-wrap:wrap;justify-content:center;margin-top:18px}
    .don-wall-total{display:flex;flex-wrap:wrap;gap:8px 18px;margin:0 0 16px;color:var(--text-secondary);font-size:.92rem}
    .don-wall-total b{color:var(--brand-gold)}
    .don-list{display:grid;gap:11px;max-height:560px;overflow-y:auto;padding-right:2px}
    .don-item{display:flex;gap:12px;padding:14px;border-radius:15px;border:1px solid var(--card-border);
      background:var(--pill-bg)}
    .don-ava{flex:0 0 42px;width:42px;height:42px;border-radius:50%;display:flex;align-items:center;justify-content:center;
      font-weight:800;font-size:.85rem;color:var(--brand-gold);background:var(--brand-gold-soft);
      border:1px solid var(--brand-gold-border)}
    .don-item-body{min-width:0;flex:1}
    .don-item-top{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline;justify-content:space-between}
    .don-item-name{font-weight:700;color:var(--text-primary);overflow-wrap:anywhere}
    .don-item-amt{font-weight:800;color:var(--brand-gold);white-space:nowrap}
    .don-item-msg{margin:3px 0 0;color:var(--text-secondary);font-size:.9rem;line-height:1.55;overflow-wrap:anywhere}
    .don-item-date{margin-top:4px;color:var(--text-muted);font-size:.79rem}
    .don-empty{padding:24px 18px;border-radius:15px;border:1px dashed var(--card-border);
      color:var(--text-muted);text-align:center;line-height:1.65;font-size:.92rem}
    .don-empty a{color:var(--brand-gold);font-weight:700}
    .don-skel{height:72px;border-radius:15px}
    .don-foot{text-align:center;color:var(--text-muted);margin:32px auto 6px;font-size:.92rem;line-height:1.7}
    .don-foot a{color:var(--brand-gold);font-weight:700}
    @media (max-width:820px){.don-grid{grid-template-columns:minmax(0,1fr)}}
    @media (max-width:430px){.don-card{padding:19px}.don-chip{padding:0 15px;flex:1 1 30%}}
  </style>
  <div class="don-wrap" data-lv-page="donate">
    <section class="don-hero fade-in-up">
      <div class="eyebrow">Support LibraVault</div>
      <h1>Keep the vault <em>open for everyone</em></h1>
      <p>LibraVault is free because readers like you chip in. Any amount helps cover hosting and keeps books, audiobooks and cinema within everyone's reach.</p>
      <div data-don-demo></div>
    </section>

    <div class="don-grid">
      <section class="don-card" aria-labelledby="don-give-h" data-don-form-card>
        <h2 id="don-give-h"><span class="ic">${icon('like', 19)}</span> Make a donation</h2>
        <p class="sub">Pick an amount or enter your own. Name and message are optional — they appear on the donor wall.</p>
        <form data-don-form novalidate>
          <span class="don-label" id="don-amt-label">Choose an amount</span>
          <div class="don-chips" role="group" aria-labelledby="don-amt-label">
            ${chips.map((amt) => `<button type="button" class="don-chip" data-amt="${amt}" aria-pressed="${amt === selected}">${inr(amt)}</button>`).join('')}
          </div>
          <div class="don-field">
            <label for="don-custom">Or enter a custom amount</label>
            <div class="don-amount"><span class="rs">₹</span>
              <input id="don-custom" data-don-custom type="number" inputmode="numeric" min="1" max="1000000" step="1"
                placeholder="e.g. 750" autocomplete="off" />
            </div>
          </div>
          <div class="don-field">
            <label for="don-name">Your name <span class="opt">(optional)</span></label>
            <input id="don-name" data-don-name type="text" maxlength="60" placeholder="Anonymous"
              value="${escapeHtml(user?.name || '')}" autocomplete="name" />
          </div>
          <div class="don-field">
            <label for="don-msg">Message <span class="opt">(optional)</span></label>
            <textarea id="don-msg" data-don-msg maxlength="240" placeholder="A few words for the vault…"></textarea>
          </div>
          <div data-don-coupon></div>
          <div class="don-error" data-don-error role="alert"></div>
          <button type="submit" class="btn-gold don-submit" data-don-submit></button>
          <div class="don-mode-row">${modeBadgeHtml()}</div>
          <p class="don-secure"><span class="ic">${icon('lock', 15)}</span>
            <span>Checkout is handled securely by our payment provider. Prefer ongoing support? <a href="/pro" data-nav style="color:var(--brand-gold);font-weight:700">LibraVault Pro</a> adds instant, ad-free downloads.</span></p>
        </form>
      </section>

      <section class="don-card" aria-labelledby="don-wall-h">
        <h2 id="don-wall-h"><span class="ic">${icon('users', 19)}</span> Donor wall</h2>
        <p class="sub">Thank you to everyone who keeps the shelves open.</p>
        <div data-don-wall>
          <div class="don-list" aria-hidden="true">
            <div class="skeleton don-skel"></div><div class="skeleton don-skel"></div><div class="skeleton don-skel"></div>
          </div>
          <p class="sr-only" role="status">Loading donations…</p>
        </div>
      </section>
    </div>

    <div data-don-newsletter style="max-width:720px;margin:28px auto 0"></div>

    <p class="don-foot">
      Every contribution matters — thank you.<br/>
      <a href="/" data-nav>Explore the archive</a> · <a href="/pro" data-nav>Go Pro</a> · <a href="/products" data-nav>Visit the shop</a>
    </p>
  </div>`;

  const alive = () => !!root.querySelector('[data-lv-page="donate"]');
  const form = root.querySelector('[data-don-form]');
  const customInput = root.querySelector('[data-don-custom]');
  const nameInput = root.querySelector('[data-don-name]');
  const msgInput = root.querySelector('[data-don-msg]');
  const errorEl = root.querySelector('[data-don-error]');
  const submitBtn = root.querySelector('[data-don-submit]');
  const wallEl = root.querySelector('[data-don-wall]');
  mountNewsletter(root.querySelector('[data-don-newsletter]'),
    { source: 'donate', user: currentUser() });

  const currentAmount = () => {
    const custom = Number(customInput.value);
    return customInput.value.trim() && Number.isFinite(custom) && custom > 0 ? Math.round(custom) : selected;
  };

  const couponField = mountCouponField(root.querySelector('[data-don-coupon]'), {
    getAmount: () => currentAmount(),
    onChange: () => renderSubmit()
  });
  const discountedTotal = (amount) => {
    const state = couponField?.state();
    return state ? computeCouponDiscount(state.coupon, amount).total : amount;
  };

  function renderSubmit() {
    if (!busy) {
      const amount = currentAmount();
      const total = discountedTotal(amount);
      submitBtn.innerHTML = `${icon('lock', 16)} Donate ${inr(total)}` +
        (total < amount ? ` <s style="opacity:.65;font-weight:600">${inr(amount)}</s>` : '');
    }
  }

  function renderChips() {
    const customActive = !!customInput.value.trim();
    root.querySelectorAll('[data-amt]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(!customActive && Number(btn.dataset.amt) === selected));
    });
    renderSubmit();
  }

  root.querySelectorAll('[data-amt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selected = Number(btn.dataset.amt) || selected;
      customInput.value = '';
      errorEl.classList.remove('show');
      renderChips();
      couponField.refresh();
    });
  });
  customInput.addEventListener('input', () => {
    errorEl.classList.remove('show'); renderChips(); couponField.refresh();
  });
  renderChips();

  async function loadWall() {
    try {
      const list = await listDonations();
      if (!alive()) return;
      const donations = (Array.isArray(list) ? list : [])
        .filter((d) => d && donationAmount(d) > 0)
        .sort((a, b) => (Number(b.createdAt ?? b.date ?? b.at ?? b.ts) || 0) - (Number(a.createdAt ?? a.date ?? a.at ?? a.ts) || 0));
      if (!donations.length) {
        wallEl.innerHTML = `<div class="don-empty">No donations yet — be the first name on the wall.<br/>
          Your gift keeps the archive free for the next reader.</div>`;
        return;
      }
      const total = donations.reduce((sum, d) => sum + donationAmount(d), 0);
      wallEl.innerHTML = `
        <p class="don-wall-total"><span><b>${inr(total)}</b> raised</span>
          <span><b>${donations.length}</b> ${donations.length === 1 ? 'donation' : 'donations'}</span></p>
        <div class="don-list">
          ${donations.slice(0, 50).map((d) => {
            const name = String(d.name || '').trim() || 'Anonymous';
            const date = donationDate(d);
            return `
            <article class="don-item">
              <div class="don-ava" aria-hidden="true">${escapeHtml(getInitials(name))}</div>
              <div class="don-item-body">
                <div class="don-item-top">
                  <span class="don-item-name">${escapeHtml(name)}</span>
                  <span class="don-item-amt">${inr(donationAmount(d))}</span>
                </div>
                ${d.message ? `<p class="don-item-msg">${escapeHtml(d.message)}</p>` : ''}
                ${date ? `<div class="don-item-date">${escapeHtml(date)}</div>` : ''}
              </div>
            </article>`;
          }).join('')}
        </div>`;
    } catch {
      if (!alive()) return;
      wallEl.innerHTML = `<div class="don-empty">The donor wall couldn't load just now.<br/>
        <button type="button" class="btn-glass" data-don-retry style="margin-top:12px">Try again</button></div>`;
      wallEl.querySelector('[data-don-retry]')?.addEventListener('click', () => {
        wallEl.innerHTML = '<div class="don-list" aria-hidden="true"><div class="skeleton don-skel"></div><div class="skeleton don-skel"></div></div>';
        loadWall();
      });
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    const amount = currentAmount();
    if (!Number.isFinite(amount) || amount < 1) {
      errorEl.textContent = 'Please choose or enter an amount of at least ₹1.';
      errorEl.classList.add('show');
      customInput.focus();
      return;
    }
    if (amount > 1000000) {
      errorEl.textContent = 'That amount is above the ₹10,00,000 online limit. Please enter a smaller amount.';
      errorEl.classList.add('show');
      customInput.focus();
      return;
    }
    const name = nameInput.value.trim().slice(0, 60);
    const message = msgInput.value.trim().slice(0, 240);
    busy = true;
    errorEl.classList.remove('show');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Opening secure checkout…';
    try {
      const result = await pay({
        amountRupees: amount, // original; coupon discount applied inside pay()
        name: 'Donation to LibraVault',
        description: message ? `Donation — ${message.slice(0, 80)}` : 'Donation to LibraVault',
        email: user?.email || '',
        type: 'donation',
        couponCode: couponField.code()
      });
      if (!result || result.ok === false) {
        throw new Error(result?.error || result?.message || 'Payment was not completed. You have not been charged — please try again.');
      }
      const paidAmount = result.amount ?? amount;
      await addDonation({
        name,
        amount: paidAmount,
        amountRupees: paidAmount,
        ...(result.couponCode ? {
          couponCode: result.couponCode, discount: result.discount || 0,
          originalAmount: result.originalAmount ?? amount
        } : {}),
        message,
        paymentId: result.paymentId || '',
        mode: result.mode || '',
        email: user?.email || '',
        userId: user?.id || '',
        date: Date.now(),
        createdAt: Date.now()
      });
      if (!alive()) return;
      busy = false;
      const card = root.querySelector('[data-don-form-card]');
      card.innerHTML = `
        <div class="don-thanks">
          <div class="tick">${icon('check', 30)}</div>
          <h2>Thank you${name ? `, ${escapeHtml(name.split(' ')[0])}` : ''}!</h2>
          <p>Your <b>${inr(paidAmount)}</b> donation${result.couponCode && result.discount > 0 ? ` (coupon <b>${escapeHtml(result.couponCode)}</b> saved you ${inr(result.discount)})` : ''} keeps LibraVault free and open for every reader.
          ${result.mode === 'demo' ? 'This was a demo payment — no real money was charged.' : ''}</p>
          ${result.paymentId ? `<p class="pid">Payment ID: ${escapeHtml(result.paymentId)}</p>` : ''}
          <div class="row">
            <a class="btn-gold" href="/" data-nav>Explore the archive</a>
            <button type="button" class="btn-glass" data-don-again>Donate again</button>
          </div>
        </div>`;
      card.querySelector('[data-don-again]')?.addEventListener('click', () => renderDonatePage({ root }));
      showToast(`Thank you for donating ${inr(paidAmount)}!`);
      loadWall();
    } catch (err) {
      busy = false;
      if (!alive()) return;
      submitBtn.disabled = false;
      renderSubmit();
      errorEl.textContent = err?.message || 'Something went wrong during checkout. You have not been charged — please try again.';
      errorEl.classList.add('show');
    }
  });

  loadWall();

  (async () => {
    try {
      if (!(await isDemoMode()) || !alive()) return;
      const slot = root.querySelector('[data-don-demo]');
      if (slot) {
        slot.innerHTML = `<div class="don-demo"><b>Demo mode:</b> payments are simulated right now — checkout and the donor wall work end to end, but no real money is charged.</div>`;
      }
    } catch { /* note is optional */ }
  })();
}
