/**
 * LibraVault Pro page (/pro)
 * Free vs Pro comparison, monthly/yearly pricing from settings, and the
 * upgrade checkout. Payment + account upgrade go through the shared
 * data/payment services; in demo mode no real money moves.
 */
import { escapeHtml, icon } from '../utils/format.js?v=20261222c';
import { updatePageSeo } from '../utils/seo.js?v=20261222c';
import { showToast } from '../components/ui.js?v=20261222c';
import { authStore } from '../store/authStore.js?v=20261222c';
import { getSettings, updateUser, isDemoMode, computeCouponDiscount } from '../services/dataService.js?v=20261222c';
import * as dataService from '../services/dataService.js?v=20261222c';
import { pay } from '../services/paymentService.js?v=20261222c';
import { mountCouponField } from '../components/couponField.js?v=20261222c';
import { mountGiftPro, mountRedeemGift } from '../components/commerceWidgets.js?v=20261222c';

/* Analytics: fire-and-forget, NO PII — plan/price only, never email,
   name, or user id. The shared analytics service is lazy-loaded so a
   missing/blocked module can never break checkout. */
let analyticsPromise = null;
function trackEvent(name, params = {}) {
  try {
    const globalTrack = globalThis.LibraVaultAnalytics?.trackEvent || globalThis.trackEvent;
    if (typeof globalTrack === 'function') {
      Promise.resolve(globalTrack(name, params)).catch(() => {});
      return;
    }
    if (!analyticsPromise) {
      analyticsPromise = import('../services/analyticsService.js?v=20261222c')
        .catch(() => import('../services/analytics.js?v=20261222c'))
        .catch(() => null);
    }
    analyticsPromise.then((mod) => {
      try {
        const fn = mod?.trackEvent || mod?.default?.trackEvent;
        if (typeof fn === 'function') Promise.resolve(fn(name, params)).catch(() => {});
      } catch { /* analytics must never break checkout */ }
    });
  } catch { /* analytics must never break checkout */ }
}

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

function userIsPro(user) {
  if (!user) return false;
  try {
    if (typeof authStore.isPro === 'function') return !!authStore.isPro();
  } catch { /* fall through to role check */ }
  return user.role === 'pro' && (!user.proUntil || Number(user.proUntil) > Date.now());
}

/** Payment mode badge from settings (demo | test | live, default demo). */
function modeBadgeHtml() {
  const raw = String(settings().razorpayMode || 'demo').toLowerCase();
  const label = raw === 'live' ? 'Live' : raw === 'test' ? 'Test' : 'Demo';
  const note = label === 'Live' ? 'Real payments are on' : `${label} payments — no real money is charged`;
  return `<span class="pro-mode pro-mode-${label.toLowerCase()}" title="${escapeHtml(note)}">${icon('lock', 12)} ${label} mode</span>`;
}

const DEFAULT_PLAN_BENEFITS = [
  'Instant downloads — no countdown',
  'Ad-free download waiting page',
  'Gold Pro badge on your profile',
  'Priority support & early features'
];

/** Normalise a plan record from listPlans(); null when inactive/invalid. */
function normPlan(p) {
  if (!p || typeof p !== 'object') return null;
  if (p.active === false || p.isActive === false) return null;
  if (['inactive', 'disabled', 'draft', 'archived'].includes(String(p.status || '').toLowerCase())) return null;
  const price = Number(p.price ?? p.amount ?? p.priceRupees) || 0;
  const interval = String(p.interval || p.period || '').toLowerCase();
  let durationDays = Number(p.durationDays ?? p.days) || 0;
  if (!durationDays) {
    durationDays = interval === 'yearly' || interval === 'annual' ? 365
      : interval === 'weekly' ? 7 : interval === 'lifetime' ? 36500 : 30;
  }
  const benefits = (Array.isArray(p.benefits) ? p.benefits : [])
    .map((b) => (typeof b === 'string' ? b : String(b?.title || b?.name || b?.text || '')))
    .filter(Boolean);
  return {
    id: String(p.id || ''),
    name: String(p.name || p.title || 'Pro'),
    price,
    durationDays,
    interval,
    popular: !!(p.popular || p.recommended),
    badge: String(p.badge || ''),
    trialDays: Math.max(0, Number(p.trialDays) || 0),
    benefits: benefits.length ? benefits : DEFAULT_PLAN_BENEFITS
  };
}

const durationLabel = (plan) => {
  if (plan.interval === 'monthly' || plan.durationDays === 30) return '/ month';
  if (plan.interval === 'yearly' || plan.interval === 'annual' || plan.durationDays === 365) return '/ year';
  if (plan.interval === 'weekly' || plan.durationDays === 7) return '/ week';
  if (plan.interval === 'lifetime' || plan.durationDays >= 36500) return 'one-time';
  return `for ${plan.durationDays} days`;
};

const BENEFITS = [
  { icon: 'download', title: 'Instant downloads', desc: 'No 10-second countdown on the download waiting page — your file starts right away.' },
  { icon: 'check', title: 'Ad-free waiting', desc: 'The waiting page stays clean for Pro members. No ad slots, no clutter, ever.' },
  { icon: 'bookmarkFill', title: 'Pro badge', desc: 'A gold Pro badge on your profile and dashboard, so your support is visible.' },
  { icon: 'explore', title: 'Priority everything', desc: 'First in line for new features, early access builds and priority support replies.' }
];

// [feature, free, pro] — true = included, false = not included, string = label
const COMPARE = [
  ['Books, audiobooks, cinema & images', true, true],
  ['Reader, players & personal library', true, true],
  ['Download waiting time', '10s countdown', 'Instant'],
  ['Ads on the download page', 'Shown', 'Ad-free'],
  ['Pro badge on your profile', false, true],
  ['Priority support & early features', false, true]
];

const cell = (v, pro = false) => {
  if (v === true) return `<span class="pro-yes" aria-label="Included">${icon('check', 17)}</span>`;
  if (v === false) return '<span class="pro-no" aria-label="Not included">—</span>';
  return `<span class="${pro ? 'pro-val-pro' : 'pro-val-free'}">${escapeHtml(v)}</span>`;
};

export function renderProPage({ root }) {
  updatePageSeo({
    title: 'LibraVault Pro | LibraVault',
    description: 'Go Pro: instant downloads with no countdown, an ad-free waiting page, a gold Pro badge and priority support — while keeping the whole open archive free for everyone.'
  });

  const s = settings();
  const monthly = Number(s.proMonthly) > 0 ? Number(s.proMonthly) : 149;
  const yearly = Number(s.proYearly) > 0 ? Number(s.proYearly) : 999;
  const trialDays = Math.max(0, Number(s.trialDays) || 0);
  const savePct = monthly * 12 > yearly ? Math.round((1 - yearly / (monthly * 12)) * 100) : 0;
  const user = currentUser();
  const pro = userIsPro(user);
  let period = 'yearly';
  let busy = false;
  let plansMode = false;
  let settled = false; // checkout finished — don't swap the UI under the user

  const FREE_CARD = `
      <article class="pro-plan" aria-labelledby="pro-free-name">
        <h2 id="pro-free-name">Free</h2>
        <div class="pro-price"><span class="amt">₹0</span> <span class="per">forever</span></div>
        <p class="pro-price-sub">No card, no catch — the open archive.</p>
        <ul>
          <li><span class="ic">${icon('check', 16)}</span>Unlimited books, audiobooks &amp; cinema</li>
          <li><span class="ic">${icon('check', 16)}</span>Reader, players &amp; personal library</li>
          <li class="off"><span class="ic">${icon('clock', 16)}</span>10-second download countdown</li>
          <li class="off"><span class="ic">${icon('clock', 16)}</span>Ads on the download waiting page</li>
        </ul>
        <div class="spacer"></div>
        <a class="btn-glass pro-cta" href="/" data-nav>Start exploring free</a>
      </article>`;

  root.innerHTML = `
  <style>
    .pro-wrap{max-width:1080px;margin:0 auto;padding:8px 4px 34px}
    .pro-hero{text-align:center;padding:32px 16px 6px}
    .pro-hero .eyebrow{color:var(--brand-gold);letter-spacing:.18em;text-transform:uppercase;font-size:.72rem;font-weight:700}
    .pro-hero h1{font-size:clamp(1.8rem,5vw,2.7rem);margin:10px 0 8px;color:var(--text-primary)}
    .pro-hero h1 em{font-style:normal;color:var(--brand-gold)}
    .pro-hero p{color:var(--text-secondary);max-width:640px;margin:0 auto;line-height:1.65}
    .pro-demo{max-width:640px;margin:16px auto 0;padding:11px 15px;border-radius:14px;text-align:left;
      border:1px dashed var(--brand-gold-border);background:var(--brand-gold-soft);
      color:var(--text-secondary);font-size:.88rem;line-height:1.55}
    .pro-demo b{color:var(--brand-gold)}
    .pro-trial{display:inline-flex;align-items:center;gap:8px;margin-top:16px;padding:9px 16px;border-radius:999px;
      border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft);
      color:var(--text-secondary);font-size:.9rem;line-height:1.45}
    .pro-trial b{color:var(--brand-gold)}
    .pro-trial svg{color:var(--brand-gold);flex:0 0 auto}
    .pro-plans-many{grid-template-columns:repeat(auto-fit,minmax(min(258px,100%),1fr));margin-top:26px}
    .pro-zone-banner{margin:26px 0 -6px}
    .pro-toggle{display:flex;justify-content:center;margin:26px 0 20px}
    .pro-toggle-in{display:inline-flex;gap:4px;padding:4px;border-radius:999px;
      border:1px solid var(--card-border);background:linear-gradient(160deg,var(--card-top),var(--card-bottom))}
    .pro-toggle button{min-height:44px;padding:0 20px;border-radius:999px;font-weight:700;font-size:.92rem;
      color:var(--text-secondary);display:inline-flex;align-items:center;gap:7px;transition:all var(--transition-fast)}
    .pro-toggle button[aria-pressed="true"]{background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold),var(--brand-gold-deep));color:#0B0E16}
    .pro-save{font-size:.7rem;font-weight:800;letter-spacing:.04em;padding:2px 8px;border-radius:999px;
      background:var(--brand-gold-soft);color:var(--brand-gold);border:1px solid var(--brand-gold-border)}
    .pro-toggle button[aria-pressed="true"] .pro-save{background:rgba(11,14,22,.16);color:#0B0E16;border-color:transparent}
    .pro-plans{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:16px;align-items:stretch}
    .pro-plan{display:flex;flex-direction:column;padding:24px;border-radius:20px;border:1px solid var(--card-border);
      background:linear-gradient(160deg,var(--card-top),var(--card-bottom));box-shadow:var(--card-shadow)}
    .pro-plan.is-pro{border-color:var(--brand-gold-border);position:relative;overflow:hidden}
    .pro-plan.is-pro::before{content:"";position:absolute;inset:0 0 auto;height:3px;
      background:linear-gradient(90deg,transparent,var(--brand-gold),transparent)}
    .pro-plan h2{margin:0;font-size:1.05rem;color:var(--text-primary);display:flex;align-items:center;gap:9px;flex-wrap:wrap}
    .pro-plan .pro-tag{font-size:.66rem;font-weight:800;letter-spacing:.07em;text-transform:uppercase;
      color:var(--brand-gold);border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft);
      border-radius:999px;padding:2px 9px}
    .pro-price{margin:14px 0 2px;color:var(--text-primary)}
    .pro-price .amt{font-size:2.15rem;font-weight:800;line-height:1}
    .pro-price .per{color:var(--text-muted);font-size:.9rem;font-weight:600}
    .pro-price-sub{color:var(--text-muted);font-size:.86rem;min-height:1.3em;margin:0 0 6px}
    .pro-plan ul{list-style:none;margin:12px 0 20px;padding:0;display:grid;gap:10px}
    .pro-plan li{display:flex;gap:9px;align-items:flex-start;color:var(--text-secondary);font-size:.93rem;line-height:1.5}
    .pro-plan li .ic{flex:0 0 auto;margin-top:2px;color:var(--brand-emerald);display:inline-flex}
    .pro-plan li.off{color:var(--text-muted)}
    .pro-plan li.off .ic{color:var(--text-muted)}
    .pro-plan .spacer{flex:1}
    .pro-cta{width:100%}
    .pro-mode-row{display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin-top:13px;
      color:var(--text-muted);font-size:.84rem;line-height:1.5}
    .pro-mode{display:inline-flex;align-items:center;gap:5px;font-size:.72rem;font-weight:800;
      letter-spacing:.05em;text-transform:uppercase;border-radius:999px;padding:4px 11px;
      border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft);color:var(--brand-gold)}
    .pro-mode-live{border-color:var(--brand-emerald);color:var(--brand-emerald);background:transparent}
    .pro-cta:disabled{opacity:.65;cursor:wait;transform:none}
    .pro-status{display:flex;gap:12px;align-items:flex-start;padding:15px;border-radius:14px;
      border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft);
      color:var(--text-secondary);font-size:.92rem;line-height:1.55}
    .pro-status .ic{color:var(--brand-gold);flex:0 0 auto;margin-top:1px;display:inline-flex}
    .pro-status b{color:var(--text-primary)}
    .pro-error{display:none;margin-top:12px;padding:11px 14px;border-radius:12px;font-size:.88rem;line-height:1.55;
      border:1px solid var(--brand-crimson);color:var(--brand-crimson)}
    .pro-error.show{display:block}
    .pro-section{margin-top:38px}
    .pro-section>h2{display:flex;align-items:center;gap:10px;font-size:1.22rem;color:var(--text-primary);margin:0 0 4px}
    .pro-section>h2 .ic{color:var(--brand-gold);display:inline-flex}
    .pro-section>.sub{color:var(--text-muted);margin:0 0 18px;font-size:.92rem}
    .pro-benefits{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(240px,100%),1fr));gap:14px}
    .pro-benefit{padding:18px;border-radius:18px;border:1px solid var(--card-border);
      background:linear-gradient(160deg,var(--card-top),var(--card-bottom));box-shadow:var(--card-shadow)}
    .pro-benefit .bic{width:44px;height:44px;border-radius:13px;display:flex;align-items:center;justify-content:center;
      color:var(--brand-gold);background:var(--brand-gold-soft);border:1px solid var(--brand-gold-border);margin-bottom:12px}
    .pro-benefit h3{margin:0 0 6px;font-size:1rem;color:var(--text-primary)}
    .pro-benefit p{margin:0;color:var(--text-secondary);font-size:.9rem;line-height:1.6}
    .pro-compare{border:1px solid var(--card-border);border-radius:18px;overflow:hidden;
      background:linear-gradient(160deg,var(--card-top),var(--card-bottom));box-shadow:var(--card-shadow)}
    .pro-row{display:grid;grid-template-columns:minmax(0,1fr) 92px 92px;gap:10px;align-items:center;
      padding:13px 18px;border-top:1px solid var(--divider-subtle)}
    .pro-row:first-child{border-top:0}
    .pro-row.head{font-weight:800;color:var(--text-primary);font-size:.9rem}
    .pro-row.head .pro-col-pro{color:var(--brand-gold)}
    .pro-row .feat{color:var(--text-secondary);font-size:.93rem;line-height:1.45;min-width:0}
    .pro-row .pro-col{text-align:center}
    .pro-yes{color:var(--brand-emerald);display:inline-flex}
    .pro-no{color:var(--text-muted)}
    .pro-val-free{color:var(--text-muted);font-size:.88rem;font-weight:600}
    .pro-val-pro{color:var(--brand-gold);font-size:.88rem;font-weight:800}
    .pro-foot{text-align:center;color:var(--text-muted);margin:34px auto 6px;font-size:.92rem;line-height:1.7}
    .pro-foot a{color:var(--brand-gold);font-weight:700}
    @media (max-width:430px){
      .pro-plan{padding:19px}
      .pro-row{grid-template-columns:minmax(0,1fr) 66px 66px;padding:12px 13px;gap:7px}
      .pro-toggle button{padding:0 15px}
    }
  </style>
  <div class="pro-wrap" data-lv-page="pro">
    <section class="pro-hero fade-in-up">
      <div class="eyebrow">LibraVault Pro</div>
      <h1>The archive stays free.<br/>Pro makes it <em>faster</em>.</h1>
      <p>Every book, audiobook and film on LibraVault is open to everyone. Pro removes the download countdown and ads, adds your gold badge, and helps keep the vault running.</p>
      ${trialDays > 0 ? `<div class="pro-trial">${icon('clock', 15)} New members get a <b>${trialDays}-day free Pro trial</b> — no card needed to start.</div>` : ''}
      <div data-pro-demo></div>
    </section>

    <div data-pro-zone>
    <div class="pro-toggle" role="group" aria-label="Billing period">
      <div class="pro-toggle-in">
        <button type="button" data-period="monthly" aria-pressed="false">Monthly</button>
        <button type="button" data-period="yearly" aria-pressed="true">Yearly${savePct ? ` <span class="pro-save">Save ${savePct}%</span>` : ''}</button>
      </div>
    </div>

    <div class="pro-plans">
      ${FREE_CARD}

      <article class="pro-plan is-pro" aria-labelledby="pro-pro-name">
        <h2 id="pro-pro-name">Pro <span class="pro-tag">Recommended</span></h2>
        <div class="pro-price"><span class="amt" data-pro-amt>${inr(yearly)}</span> <span class="per" data-pro-per>/ year</span></div>
        <p class="pro-price-sub" data-pro-sub></p>
        <ul>
          <li><span class="ic">${icon('check', 16)}</span><span><b>Instant downloads</b> — no countdown</span></li>
          <li><span class="ic">${icon('check', 16)}</span><span><b>Ad-free</b> download waiting page</span></li>
          <li><span class="ic">${icon('check', 16)}</span>Gold Pro badge on your profile</li>
          <li><span class="ic">${icon('check', 16)}</span>Priority support &amp; early features</li>
        </ul>
        <div class="spacer"></div>
        <div data-pro-action></div>
      </article>
    </div>
    </div>
    <div data-pro-coupon style="max-width:560px;margin:4px auto 0"></div>
    <p data-pro-coupon-note style="display:none;max-width:560px;margin:8px auto 0;text-align:center;
      color:var(--text-muted);font-size:.85rem;line-height:1.55"></p>
    <div class="pro-mode-row">${modeBadgeHtml()}<span>Secure checkout — cancel any time, Pro stays active until the period ends.</span></div>
    <div class="pro-error" data-pro-error role="alert"></div>

    <section class="pro-section" aria-labelledby="pro-gift-h">
      <h2 id="pro-gift-h"><span class="ic">${icon('gift', 19)}</span> Gift Pro &amp; redeem</h2>
      <p class="sub">Buy Pro for a friend and share the gift code — or redeem a code you received.</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(340px,100%),1fr));gap:16px;align-items:start">
        <div data-pro-gift-slot></div>
        <div data-pro-redeem-slot></div>
      </div>
    </section>

    <section class="pro-section" aria-labelledby="pro-why">
      <h2 id="pro-why"><span class="ic">${icon('bookmarkFill', 19)}</span> Why go Pro?</h2>
      <p class="sub">Four small upgrades that make every visit smoother.</p>
      <div class="pro-benefits">
        ${BENEFITS.map((b) => `
        <article class="pro-benefit">
          <div class="bic">${icon(b.icon, 21)}</div>
          <h3>${escapeHtml(b.title)}</h3>
          <p>${escapeHtml(b.desc)}</p>
        </article>`).join('')}
      </div>
    </section>

    <section class="pro-section" aria-labelledby="pro-compare-h">
      <h2 id="pro-compare-h"><span class="ic">${icon('files', 19)}</span> Free vs Pro</h2>
      <p class="sub">The full comparison — nothing hidden.</p>
      <div class="pro-compare">
        <div class="pro-row head"><span class="feat">Feature</span><span class="pro-col">Free</span><span class="pro-col pro-col-pro">Pro</span></div>
        ${COMPARE.map(([feat, free, proVal]) => `
        <div class="pro-row"><span class="feat">${escapeHtml(feat)}</span><span class="pro-col">${cell(free)}</span><span class="pro-col">${cell(proVal, true)}</span></div>`).join('')}
      </div>
    </section>

    <p class="pro-foot">
      Not ready for Pro? You can still <a href="/donate" data-nav>support LibraVault with a donation</a>
      or browse the <a href="/products" data-nav>shop</a>.<br/>
      Questions first? See <a href="/features" data-nav>all features</a>.
    </p>
  </div>`;

  const alive = () => !!root.querySelector('[data-lv-page="pro"]');
  const amtEl = root.querySelector('[data-pro-amt]');
  const perEl = root.querySelector('[data-pro-per]');
  const subEl = root.querySelector('[data-pro-sub]');
  const actionEl = root.querySelector('[data-pro-action]');
  const errorEl = root.querySelector('[data-pro-error]');

  const priceFor = () => (period === 'yearly' ? yearly : monthly);

  // Coupon preview amount: toggle price, or the highlighted plan once
  // real plan cards load. The charge itself is computed per chosen
  // plan by paymentService from the original amount + coupon code.
  let previewAmount = priceFor();
  let couponField = null;
  const couponState = () => couponField?.state() || null;
  const discountedTotal = (amount) => {
    const state = couponState();
    return state ? computeCouponDiscount(state.coupon, amount).total : amount;
  };
  function updatePlanButtons() {
    root.querySelectorAll('[data-plan-buy]').forEach((btn) => {
      if (busy || settled) return;
      const planPrice = Number(btn.dataset.planPrice) || 0;
      btn.innerHTML = `${icon('lock', 16)} Go Pro — ${inr(discountedTotal(planPrice))}`;
    });
  }
  if (user && !pro) {
    couponField = mountCouponField(root.querySelector('[data-pro-coupon]'), {
      getAmount: () => previewAmount,
      onChange: () => { renderPrice(); updatePlanButtons(); }
    });
  }

  function renderPrice() {
    amtEl.textContent = inr(priceFor());
    perEl.textContent = period === 'yearly' ? '/ year' : '/ month';
    subEl.textContent = period === 'yearly'
      ? `That's about ${inr(Math.round(yearly / 12))} a month${savePct ? ` — ${savePct}% less than monthly` : ''}.`
      : 'Billed monthly. Switch to yearly any time and save.';
    root.querySelectorAll('[data-period]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.period === period));
    });
    const buyBtn = actionEl.querySelector('[data-pro-buy]');
    if (buyBtn && !busy) {
      const total = discountedTotal(priceFor());
      buyBtn.innerHTML = `${icon('lock', 16)} Go Pro — ${inr(total)}` +
        (total < priceFor() ? ` <s style="opacity:.65;font-weight:600">${inr(priceFor())}</s>` : '');
    }
  }

  function showError(message) {
    errorEl.textContent = message;
    errorEl.classList.add('show');
  }

  function renderAction(state, extra = {}) {
    if (state === 'login') {
      actionEl.innerHTML = `<a class="btn-gold pro-cta" href="/login?next=/pro" data-nav data-pro-login>${icon('login', 16)} Log in to go Pro</a>`;
      actionEl.querySelector('[data-pro-login]')?.addEventListener('click', () => {
        trackEvent('pro_click', { source: 'login_cta', period });
      });
    } else if (state === 'active') {
      const until = Number(extra.proUntil || user?.proUntil) || 0;
      const untilText = until > Date.now()
        ? ` Active until <b>${escapeHtml(new Date(until).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }))}</b>.`
        : '';
      actionEl.innerHTML = `
        <div class="pro-status"><span class="ic">${icon('bookmarkFill', 19)}</span>
          <span><b>You're Pro${user?.name ? `, ${escapeHtml(String(user.name).split(' ')[0])}` : ''}.</b>${untilText}
          Downloads are instant and ad-free — thank you for supporting LibraVault.</span>
        </div>
        <div style="display:flex;gap:9px;flex-wrap:wrap;margin-top:12px">
          <a class="btn-gold" href="/dashboard" data-nav style="flex:1 1 140px">My dashboard</a>
          <a class="btn-glass" href="/" data-nav style="flex:1 1 140px">Explore the archive</a>
        </div>`;
    } else if (state === 'success') {
      actionEl.innerHTML = statusHtml(extra);
    } else {
      actionEl.innerHTML = `<button type="button" class="btn-gold pro-cta" data-pro-buy></button>`;
      actionEl.querySelector('[data-pro-buy]').addEventListener('click', () => onBuy());
    }
    renderPrice();
  }

  const statusHtml = (extra = {}) => {
    const untilText = extra.proUntil
      ? ` Your Pro is active until <b>${escapeHtml(new Date(extra.proUntil).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }))}</b>.`
      : '';
    return `
      <div class="pro-status"><span class="ic">${icon('check', 19)}</span>
        <span><b>Welcome to Pro!</b>${untilText}
        ${extra.couponCode && extra.discount > 0 ? ` Coupon <b>${escapeHtml(extra.couponCode)}</b> saved you ${inr(extra.discount)}.` : ''}
        ${extra.mode === 'demo' ? ' This was a demo payment — no real money was charged.' : ''}
        ${extra.paymentId ? ` Payment ID: <b>${escapeHtml(extra.paymentId)}</b>.` : ''}</span>
      </div>
      <div style="display:flex;gap:9px;flex-wrap:wrap;margin-top:12px">
        <a class="btn-gold" href="/dashboard" data-nav style="flex:1 1 140px">My dashboard</a>
        <a class="btn-glass" href="/" data-nav style="flex:1 1 140px">Start downloading</a>
      </div>`;
  };

  /** plan: {amount, durationDays, label, planId?, planName?} — defaults to the toggle period. */
  async function onBuy(plan = null, btn = null) {
    if (busy) return;
    const me = currentUser();
    if (!me) {
      if (plansMode) { window.location.href = '/login?next=/pro'; }
      else renderAction('login');
      return;
    }
    const chosen = plan || {
      amount: priceFor(),
      durationDays: period === 'yearly' ? 365 : 30,
      label: period === 'yearly' ? '1 year' : '1 month',
      planId: period === 'yearly' ? 'plan_yearly' : 'plan_monthly',
      planName: period === 'yearly' ? 'Yearly' : 'Monthly'
    };
    // Click intent (before checkout opens); plan/price only, no PII.
    trackEvent('pro_click', {
      source: 'buy_button',
      plan_id: chosen.planId || '',
      plan_name: chosen.planName || chosen.label || '',
      period: plan ? '' : period,
      amount: Number(chosen.amount) || 0,
      duration_days: Number(chosen.durationDays) || 0
    });
    busy = true;
    errorEl.classList.remove('show');
    const activeBtn = btn || actionEl.querySelector('[data-pro-buy]');
    const originalLabel = activeBtn ? activeBtn.innerHTML : '';
    if (activeBtn) { activeBtn.disabled = true; activeBtn.textContent = 'Opening secure checkout…'; }
    try {
      const result = await pay({
        amountRupees: chosen.amount, // original; coupon discount applied inside pay()
        name: 'LibraVault Pro',
        description: `LibraVault Pro — ${chosen.label}`,
        email: me.email || '',
        type: 'pro',
        couponCode: couponField?.code() || ''
      });
      if (!result || result.ok === false) {
        throw new Error(result?.error || result?.message || 'Payment was not completed. You have not been charged — please try again.');
      }
      const startedAt = Date.now();
      const proUntil = startedAt + chosen.durationDays * 24 * 60 * 60 * 1000;
      await updateUser(me.id, { role: 'pro', proUntil });
      // Record the subscription too, when the service supports it.
      try {
        if (typeof dataService.saveSubscription === 'function') {
          await dataService.saveSubscription({
            userId: me.id, email: me.email || '',
            planId: chosen.planId || '', planName: chosen.planName || chosen.label,
            amount: result.amount ?? chosen.amount, currency: 'INR', status: 'active',
            ...(result.couponCode ? { couponCode: result.couponCode, discount: result.discount || 0, originalAmount: result.originalAmount ?? chosen.amount } : {}),
            mode: result.mode || '', paymentId: result.paymentId || '',
            startedAt, expiresAt: proUntil, createdAt: startedAt
          });
        }
      } catch { /* subscription record is best-effort; Pro is already active */ }
      if (!alive()) return;
      busy = false;
      settled = true;
      if (plansMode) {
        const zone = root.querySelector('[data-pro-zone]');
        zone.insertAdjacentHTML('afterbegin', `<div class="pro-zone-banner">${statusHtml({ proUntil, paymentId: result.paymentId, mode: result.mode, couponCode: result.couponCode, discount: result.discount })}</div>`);
        zone.querySelectorAll('[data-plan-buy]').forEach((b) => { b.disabled = true; b.textContent = "You're Pro"; });
      } else {
        renderAction('success', { proUntil, paymentId: result.paymentId, mode: result.mode, couponCode: result.couponCode, discount: result.discount });
      }
      const couponBox = root.querySelector('[data-pro-coupon]');
      if (couponBox) couponBox.style.display = 'none';
      const couponNote = root.querySelector('[data-pro-coupon-note]');
      if (couponNote) couponNote.style.display = 'none';
      showToast('Welcome to LibraVault Pro!');
    } catch (err) {
      busy = false;
      if (!alive()) return;
      if (plansMode) {
        if (activeBtn) { activeBtn.disabled = false; activeBtn.innerHTML = originalLabel; }
      } else {
        renderAction('buy');
      }
      showError(err?.message || 'Something went wrong during checkout. You have not been charged — please try again.');
    }
  }

  /** Replace the fallback toggle with real plan cards from listPlans(). */
  function renderPlans(plans) {
    plansMode = true;
    const zone = root.querySelector('[data-pro-zone]');
    const bestValue = plans.length > 1
      ? plans.reduce((best, pl) => (pl.price / pl.durationDays < best.price / best.durationDays ? pl : best), plans[0])
      : null;
    const planCard = (plan, i) => {
      const tag = plan.badge || (plan.popular ? 'Most popular' : (bestValue === plan ? 'Best value' : ''));
      const perMonth = plan.durationDays > 31 && plan.durationDays < 36500
        ? `That's about ${inr(Math.round(plan.price / (plan.durationDays / 30)))} a month.`
        : plan.durationDays === 30 ? 'Billed monthly. Cancel any time.' : '';
      const trial = plan.trialDays > 0 ? ` Includes a ${plan.trialDays}-day free trial.` : '';
      const action = !user
        ? `<a class="btn-gold pro-cta" href="/login?next=/pro" data-nav data-pro-login data-plan-id="${escapeHtml(plan.id)}" data-plan-name="${escapeHtml(plan.name)}">${icon('login', 16)} Log in to go Pro</a>`
        : pro
          ? `<div class="pro-status"><span class="ic">${icon('bookmarkFill', 18)}</span><span><b>You're Pro.</b> This plan is available when you renew.</span></div>`
          : `<button type="button" class="btn-gold pro-cta" data-plan-buy="${i}" data-plan-price="${plan.price}">${icon('lock', 16)} Go Pro — ${inr(discountedTotal(plan.price))}</button>`;
      return `
      <article class="pro-plan is-pro" aria-label="Pro ${escapeHtml(plan.name)} plan">
        <h2>${escapeHtml(plan.name)}${tag ? ` <span class="pro-tag">${escapeHtml(tag)}</span>` : ''}</h2>
        <div class="pro-price"><span class="amt">${inr(plan.price)}</span> <span class="per">${escapeHtml(durationLabel(plan))}</span></div>
        <p class="pro-price-sub">${escapeHtml(perMonth + trial)}</p>
        <ul>
          ${plan.benefits.map((b) => `<li><span class="ic">${icon('check', 16)}</span>${escapeHtml(b)}</li>`).join('')}
        </ul>
        <div class="spacer"></div>
        ${action}
      </article>`;
    };
    zone.innerHTML = `
      <div class="pro-plans pro-plans-many">
        ${FREE_CARD}
        ${plans.map(planCard).join('')}
      </div>`;
    // Coupon preview follows the highlighted plan; the discount itself
    // applies to whichever plan is chosen (button prices show it).
    const highlighted = plans.find((pl) => pl.popular) || bestValue || plans[0];
    if (highlighted) previewAmount = highlighted.price;
    const note = root.querySelector('[data-pro-coupon-note]');
    if (note && user && !pro) {
      note.textContent = 'Coupon preview is for the highlighted plan — the discount applies to whichever plan you choose.';
      note.style.display = '';
    }
    couponField?.refresh();
    updatePlanButtons();
    zone.querySelectorAll('[data-pro-login]').forEach((link) => {
      link.addEventListener('click', () => {
        trackEvent('pro_click', {
          source: 'login_cta',
          plan_id: link.dataset.planId || '',
          plan_name: link.dataset.planName || ''
        });
      });
    });
    zone.querySelectorAll('[data-plan-buy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const plan = plans[Number(btn.dataset.planBuy)];
        if (!plan) return;
        onBuy({
          amount: plan.price,
          durationDays: plan.durationDays,
          label: `${plan.name} (${plan.durationDays} days)`,
          planId: plan.id,
          planName: plan.name
        }, btn);
      });
    });
  }

  root.querySelectorAll('[data-period]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (busy) return;
      period = btn.dataset.period === 'monthly' ? 'monthly' : 'yearly';
      previewAmount = priceFor();
      renderPrice();
      couponField?.refresh();
    });
  });

  renderAction(!user ? 'login' : pro ? 'active' : 'buy');
  mountGiftPro(root.querySelector('[data-pro-gift-slot]'), { user });
  mountRedeemGift(root.querySelector('[data-pro-redeem-slot]'), { user });

  // Real plans from the data service when available; otherwise the
  // monthly/yearly settings toggle above stays as the fallback.
  (async () => {
    try {
      if (typeof dataService.listPlans !== 'function') return;
      const list = await dataService.listPlans();
      const plans = (Array.isArray(list) ? list : []).map(normPlan).filter(Boolean)
        .sort((a, b) => a.price - b.price);
      if (!plans.length || !alive() || busy || settled) return;
      renderPlans(plans);
    } catch { /* fallback toggle already rendered */ }
  })();

  // Demo-mode note (async check; page already usable without it)
  (async () => {
    try {
      if (!(await isDemoMode()) || !alive()) return;
      const slot = root.querySelector('[data-pro-demo]');
      if (slot) {
        slot.innerHTML = `<div class="pro-demo"><b>Demo mode:</b> payments are simulated right now — checkout works end to end, but no real money is charged and Pro is activated on this device only.</div>`;
      }
    } catch { /* note is optional */ }
  })();
}
