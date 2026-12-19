/**
 * Admin Dashboard (/admin) — site mode, users, products, blog, donations,
 * settings. All persistence goes through js/services/dataService.js
 * (Firebase when configured, local demo data otherwise).
 *
 * Coordinator wiring: import { renderAdminPage } and route /admin here.
 * Guard: logged-out visitors get a login CTA; non-admins get access denied.
 */
import { escapeHtml, icon } from '../utils/format.js?v=20261219e';
import { updatePageSeo } from '../utils/seo.js?v=20261219e';
import { showToast } from '../components/ui.js?v=20261219e';
import { authStore } from '../store/authStore.js?v=20261219e';
import {
  isDemoMode, getSettings, saveSettings,
  listUsers, updateUser, deleteUser,
  listProducts, saveProduct, deleteProduct,
  listPosts, savePost, deletePost,
  listDonations, getStats
} from '../services/dataService.js?v=20261219e';

const esc = escapeHtml;
const TABS = [
  ['overview', 'Overview', 'explore'],
  ['mode', 'Site Mode', 'lock'],
  ['users', 'Users', 'users'],
  ['products', 'Products', 'bookmark'],
  ['blog', 'Blog', 'books'],
  ['donations', 'Donations', 'like'],
  ['payments', 'Payments', 'lock'],
  ['subscriptions', 'Subscriptions', 'bookmark'],
  ['settings', 'Settings', 'settings']
];

const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const num = (v, fallback = 0) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : fallback);
const idOf = (r) => String(r?.id ?? r?.uid ?? r?._id ?? '');
const isProUser = (u) => u?.role === 'pro' || u?.isPro === true || u?.pro === true;

function fmtDate(v) {
  if (!v) return '—';
  const ms = typeof v === 'object' && v.seconds ? v.seconds * 1000 : v;
  const d = new Date(ms);
  return Number.isNaN(d.getTime()) ? '—'
    : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}
const slugify = (s) => String(s || '').toLowerCase().trim()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

async function resolveDemoMode() {
  try { return !!(typeof isDemoMode === 'function' ? await isDemoMode() : isDemoMode); }
  catch { return true; }
}
function readSettings() {
  let s = {};
  try { s = getSettings() || {}; } catch { s = {}; }
  return {
    siteName: s.siteName || 'LibraVault',
    safeMode: s.safeMode === true,
    adultFilter: s.adultFilter !== false,
    announcement: s.announcement || '',
    donationAmounts: Array.isArray(s.donationAmounts) && s.donationAmounts.length
      ? s.donationAmounts : [51, 101, 251, 501],
    razorpayKeyId: s.razorpayKeyId || '',
    razorpayMode: ['demo', 'test', 'live'].includes(s.razorpayMode) ? s.razorpayMode : 'demo',
    razorpayTestKeyId: s.razorpayTestKeyId || '',
    razorpayLiveKeyId: s.razorpayLiveKeyId || '',
    paymentMethods: {
      upi: s.paymentMethods?.upi !== false, card: s.paymentMethods?.card !== false,
      netbanking: s.paymentMethods?.netbanking !== false,
      wallet: s.paymentMethods?.wallet !== false, emi: s.paymentMethods?.emi === true
    },
    currency: s.currency || 'INR',
    trialDays: num(s.trialDays, 0),
    proBenefits: { noCountdown: s.proBenefits?.noCountdown !== false,
      adFree: s.proBenefits?.adFree !== false },
    proPlansActive: { monthly: s.proPlansActive?.monthly !== false,
      yearly: s.proPlansActive?.yearly !== false },
    proMonthly: num(s.proMonthly, 149),
    proYearly: num(s.proYearly, 999)
  };
}

const activeRazorpayKey = (s) => s.razorpayMode === 'live' ? (s.razorpayLiveKeyId || '')
  : s.razorpayMode === 'test' ? (s.razorpayTestKeyId || '') : '';
const PAY_METHODS = [['upi', 'UPI', 'GPay, PhonePe, Paytm & any UPI app'],
  ['card', 'Card', 'Credit & debit cards'], ['netbanking', 'NetBanking', 'All major banks'],
  ['wallet', 'Wallet', 'Paytm, Mobikwik & other wallets'], ['emi', 'EMI', 'Card EMI instalments']];

const CSS = `
.adm{max-width:1180px;margin:0 auto;padding:8px 4px 40px;min-width:0}
.adm-head{display:flex;flex-wrap:wrap;gap:14px;align-items:center;justify-content:space-between;padding:24px 0 6px}
.adm-head h1{margin:0;font-size:clamp(1.45rem,4vw,2.1rem);color:var(--text-primary);display:flex;align-items:center;gap:11px;flex-wrap:wrap}
.adm-head h1 .ic{color:var(--brand-gold);display:inline-flex}
.adm-head p{margin:4px 0 0;color:var(--text-muted);font-size:.9rem;overflow-wrap:anywhere}
.adm-role{padding:2px 10px;border-radius:999px;font-size:.66rem;font-weight:800;letter-spacing:.07em;
  text-transform:uppercase;color:var(--brand-gold);border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft)}
.adm-actions{display:flex;flex-wrap:wrap;gap:9px}
.adm-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:44px;padding:9px 17px;
  border-radius:999px;cursor:pointer;border:1px solid var(--card-border);background:var(--pill-bg);
  color:var(--text-primary);font-size:.88rem;font-weight:700;text-decoration:none}
.adm-btn:hover{border-color:var(--card-border-hover)}
.adm-btn.gold{border:0;color:var(--text-inverse);background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold))}
.adm-btn.danger{color:var(--brand-crimson)}
.adm-btn:disabled{opacity:.55;cursor:wait}
.adm-banner{margin-top:18px;padding:14px 17px;border-radius:16px;line-height:1.65;font-size:.92rem;
  border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft);color:var(--text-secondary)}
.adm-banner b{color:var(--brand-gold)}
.adm-banner.err{border-color:color-mix(in srgb,var(--brand-crimson) 55%,transparent);
  background:color-mix(in srgb,var(--brand-crimson) 10%,transparent)}
.adm-banner.err b{color:var(--brand-crimson)}
.adm-banner .adm-btn{margin-top:10px}
.adm-tabs{display:flex;gap:8px;margin-top:20px;overflow-x:auto;padding:4px 2px 10px;scrollbar-width:none;
  -webkit-overflow-scrolling:touch}
.adm-tabs::-webkit-scrollbar{display:none}
.adm-tab{flex:0 0 auto;display:inline-flex;align-items:center;gap:7px;min-height:44px;padding:9px 16px;
  border-radius:999px;cursor:pointer;border:1px solid var(--card-border);background:var(--pill-bg);
  color:var(--text-secondary);font-size:.88rem;font-weight:700;white-space:nowrap}
.adm-tab:hover{border-color:var(--card-border-hover);color:var(--text-primary)}
.adm-tab[aria-selected="true"]{border-color:transparent;color:var(--text-inverse);
  background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold))}
.adm-panel{margin-top:8px;min-width:0}
.adm-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(180px,100%),1fr));gap:14px;margin-top:14px}
.adm-stat{padding:18px;border-radius:18px;border:1px solid var(--card-border);
  background:linear-gradient(160deg,var(--card-top),var(--card-bottom));box-shadow:var(--card-shadow)}
.adm-stat .n{font-size:1.85rem;font-weight:800;color:var(--brand-gold);line-height:1.1;overflow-wrap:anywhere}
.adm-stat .l{margin-top:6px;color:var(--text-secondary);font-size:.86rem;display:flex;gap:7px;align-items:center}
.adm-stat .l .ic{color:var(--brand-gold);display:inline-flex}
.adm-card{margin-top:18px;padding:20px;border-radius:18px;border:1px solid var(--card-border);
  background:linear-gradient(160deg,var(--card-top),var(--card-bottom));box-shadow:var(--card-shadow);min-width:0}
.adm-card>h2{margin:0 0 4px;font-size:1.12rem;color:var(--text-primary);display:flex;align-items:center;gap:9px;flex-wrap:wrap}
.adm-card>h2 .ic{color:var(--brand-gold);display:inline-flex}
.adm-card>.sub{margin:0 0 16px;color:var(--text-muted);font-size:.9rem;line-height:1.6}
.adm-status{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:14px}
.adm-conn{padding:16px;border-radius:16px;border:1px solid var(--card-border);background:var(--bg-surface-low);min-width:0}
.adm-conn h3{margin:0 0 6px;font-size:.98rem;color:var(--text-primary)}
.adm-conn p{margin:0;color:var(--text-muted);font-size:.86rem;line-height:1.6;overflow-wrap:anywhere}
.adm-pill{display:inline-block;margin-top:10px;padding:3px 11px;border-radius:999px;font-size:.72rem;font-weight:800;
  letter-spacing:.05em;text-transform:uppercase;border:1px solid var(--card-border);color:var(--text-muted)}
.adm-pill.on{color:var(--brand-emerald);border-color:color-mix(in srgb,var(--brand-emerald) 55%,transparent);
  background:color-mix(in srgb,var(--brand-emerald) 12%,transparent)}
.adm-pill.warn{color:var(--brand-gold);border-color:var(--brand-gold-border);background:var(--brand-gold-soft)}
.adm-pill.off{color:var(--brand-crimson);border-color:color-mix(in srgb,var(--brand-crimson) 55%,transparent);
  background:color-mix(in srgb,var(--brand-crimson) 10%,transparent)}
.adm-mode-hero{border-color:var(--brand-gold-border)}
.adm-switch-row{display:flex;gap:16px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap}
.adm-switch-row .txt{flex:1 1 260px;min-width:0}
.adm-switch-row h2{margin:0;font-size:clamp(1.15rem,3.4vw,1.45rem);color:var(--text-primary);
  display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.adm-switch-row h2 .ic{color:var(--brand-gold);display:inline-flex}
.adm-switch-row p{margin:8px 0 0;color:var(--text-secondary);line-height:1.65;font-size:.93rem}
.adm-switch{position:relative;flex:0 0 auto;width:76px;height:44px;border-radius:999px;cursor:pointer;
  border:1px solid var(--card-border);background:var(--bg-surface-high);transition:background .2s,border-color .2s}
.adm-switch::after{content:"";position:absolute;top:4px;left:4px;width:34px;height:34px;border-radius:50%;
  background:var(--text-muted);transition:transform .2s,background .2s}
.adm-switch[aria-checked="true"]{background:var(--brand-gold-soft);border-color:var(--brand-gold-border)}
.adm-switch[aria-checked="true"]::after{transform:translateX(32px);
  background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold))}
.adm-switch.sm{width:58px;height:34px}
.adm-switch.sm::after{width:24px;height:24px}
.adm-switch.sm[aria-checked="true"]::after{transform:translateX(24px)}
.adm-switch:disabled{opacity:.55;cursor:wait}
.adm-mode-state{font-size:.78rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase}
.adm-compare{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(250px,100%),1fr));gap:14px;margin-top:18px}
.adm-compare .box{padding:16px;border-radius:16px;border:1px solid var(--card-border);background:var(--bg-surface-low)}
.adm-compare .box.active{border-color:var(--brand-gold-border);background:var(--brand-gold-soft)}
.adm-compare h3{margin:0 0 8px;font-size:.95rem;color:var(--text-primary)}
.adm-compare ul{margin:0;padding-left:18px;color:var(--text-secondary);font-size:.88rem;line-height:1.75}
.adm-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.adm-field{min-width:0}
.adm-field.full{grid-column:1/-1}
.adm-field label{display:block;font-size:.82rem;font-weight:700;color:var(--text-secondary);margin-bottom:6px}
.adm-field input,.adm-field select,.adm-field textarea{width:100%;box-sizing:border-box;padding:11px 13px;
  border-radius:12px;border:1px solid var(--card-border);background:var(--input-bg);
  color:var(--text-primary);outline:none;font-size:.95rem}
.adm-field textarea{min-height:96px;resize:vertical;line-height:1.6}
.adm-field input:focus,.adm-field select:focus,.adm-field textarea:focus{
  border-color:var(--brand-gold-border);box-shadow:0 0 0 3px var(--brand-gold-soft)}
.adm-field .hint{margin-top:6px;color:var(--text-muted);font-size:.8rem;line-height:1.55;overflow-wrap:anywhere}
.adm-field .hint code{font-family:var(--font-mono);font-size:.78rem;color:var(--brand-gold);overflow-wrap:anywhere}
.adm-form-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:4px}
.adm-search{margin:0 0 14px}
.adm-table-wrap{overflow-x:auto;border-radius:16px;border:1px solid var(--card-border);margin-top:14px}
.adm-table{width:100%;border-collapse:collapse;min-width:640px;
  background:linear-gradient(160deg,var(--card-top),var(--card-bottom))}
.adm-table th,.adm-table td{padding:12px 14px;text-align:left;font-size:.9rem;color:var(--text-secondary);
  border-bottom:1px solid var(--divider-subtle);vertical-align:middle;overflow-wrap:anywhere}
.adm-table th{color:var(--text-muted);font-size:.7rem;letter-spacing:.09em;text-transform:uppercase;white-space:nowrap}
.adm-table td b{color:var(--text-primary)}
.adm-table tr:last-child td{border-bottom:0}
.adm-table select{padding:8px 10px;min-height:40px;border-radius:10px;border:1px solid var(--card-border);
  background:var(--input-bg);color:var(--text-primary);font-size:.88rem;max-width:100%}
.adm-mini{display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:7px 14px;
  border-radius:999px;cursor:pointer;font-size:.82rem;font-weight:700;border:1px solid var(--card-border);
  background:var(--pill-bg);color:var(--text-primary);margin:2px 6px 2px 0;text-decoration:none}
.adm-mini:hover{border-color:var(--card-border-hover)}
.adm-mini.danger{color:var(--brand-crimson)}
.adm-mini:disabled{opacity:.5;cursor:not-allowed}
.adm-empty{margin-top:14px;padding:26px 20px;border-radius:16px;border:1px dashed var(--card-border);
  color:var(--text-muted);text-align:center;line-height:1.65}
.adm-empty b{color:var(--text-primary)}
.adm-empty .adm-btn{margin-top:12px}
.adm-loading{margin-top:18px;padding:34px 20px;border-radius:18px;border:1px solid var(--card-border);
  background:linear-gradient(160deg,var(--card-top),var(--card-bottom));color:var(--text-muted);text-align:center}
.adm-guard{max-width:560px;margin:44px auto 20px;padding:34px 26px;text-align:center;border-radius:22px;
  border:1px solid var(--card-border);background:linear-gradient(160deg,var(--card-top),var(--card-bottom));
  box-shadow:var(--card-shadow)}
.adm-guard .ic{color:var(--brand-gold);display:flex;justify-content:center;margin-bottom:14px}
.adm-guard h1{margin:0 0 10px;font-size:clamp(1.35rem,4vw,1.8rem);color:var(--text-primary)}
.adm-guard p{margin:0 auto;color:var(--text-secondary);line-height:1.7;max-width:44ch;overflow-wrap:anywhere}
.adm-guard .row{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:22px}
.adm-confirm{position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;
  padding:18px;background:var(--scrim-dark)}
.adm-confirm-box{width:min(430px,100%);padding:24px;border-radius:20px;border:1px solid var(--card-border);
  background:linear-gradient(160deg,var(--card-top),var(--card-bottom));box-shadow:var(--card-shadow)}
.adm-confirm-box h2{margin:0 0 8px;font-size:1.1rem;color:var(--text-primary)}
.adm-confirm-box p{margin:0;color:var(--text-secondary);line-height:1.65;font-size:.92rem;overflow-wrap:anywhere}
.adm-confirm-box .row{display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end;margin-top:20px}
.adm-confirm-box .adm-btn.danger-solid{border:0;color:var(--text-inverse);background:var(--brand-crimson)}
.adm-seg{display:flex;flex-wrap:wrap;gap:8px}
.adm-seg button{flex:1 1 130px;min-height:52px;padding:10px 14px;border-radius:14px;cursor:pointer;
  border:1px solid var(--card-border);background:var(--bg-surface-low);color:var(--text-secondary);
  font-weight:800;font-size:.92rem}
.adm-seg button small{display:block;margin-top:2px;font-weight:600;font-size:.76rem;color:var(--text-muted)}
.adm-seg button[aria-pressed="true"]{border-color:var(--brand-gold-border);color:var(--brand-gold);
  background:var(--brand-gold-soft)}
.adm-method{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;
  padding:13px 0;border-bottom:1px solid var(--divider-subtle)}
.adm-method:last-child{border-bottom:0;padding-bottom:0}
.adm-method b{color:var(--text-primary)}
.adm-table tr.adm-expired td{opacity:.62}
.adm-method p{margin:2px 0 0;color:var(--text-muted);font-size:.85rem}
@media (max-width:719px){
  .adm-form{grid-template-columns:minmax(0,1fr)}
  .adm-card{padding:16px}
  .adm-table-wrap{overflow:visible;border:0;border-radius:0}
  .adm-table{min-width:0;background:none}
  .adm-table thead{display:none}
  .adm-table,.adm-table tbody,.adm-table tr,.adm-table td{display:block;width:100%}
  .adm-table tr{margin-bottom:12px;padding:8px 14px;border-radius:16px;border:1px solid var(--card-border);
    background:linear-gradient(160deg,var(--card-top),var(--card-bottom))}
  .adm-table td{display:flex;align-items:center;justify-content:space-between;gap:14px;
    padding:9px 0;border-bottom:1px solid var(--divider-subtle);text-align:right}
  .adm-table td:last-child{border-bottom:0}
  .adm-table td::before{content:attr(data-label);flex:0 0 auto;text-align:left;color:var(--text-muted);
    font-size:.7rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
  .adm-table td .cell{min-width:0}
  .adm-switch-row{flex-direction:row}
}
@media (max-width:380px){
  .adm-head .adm-actions,.adm-head .adm-actions .adm-btn{width:100%}
  .adm-confirm-box .row .adm-btn{flex:1}
}
`;

function guardHtml(kind, user) {
  if (kind === 'login') return `
    <div class="adm-guard fade-in-up">
      <span class="ic">${icon('lock', 40)}</span>
      <h1>Admin login required</h1>
      <p>The Admin Dashboard is only for the site admin. Log in with your admin
      account to manage site mode, users, products, blog posts and donations.</p>
      <div class="row">
        <a class="adm-btn gold" href="/login?next=/admin" data-nav>${icon('login', 16)} Log in as admin</a>
        <a class="adm-btn" href="/" data-nav>Back to home</a>
      </div>
    </div>`;
  return `
    <div class="adm-guard fade-in-up">
      <span class="ic">${icon('lock', 40)}</span>
      <h1>Access denied</h1>
      <p>Your account (<b>${esc(user?.email || '')}</b>) is not an admin, so the
      Admin Dashboard is not available. If you should have access, ask an existing
      admin to promote your account from their Users tab.</p>
      <div class="row">
        <a class="adm-btn gold" href="/dashboard" data-nav>Go to my dashboard</a>
        <a class="adm-btn" href="/" data-nav>Back to home</a>
      </div>
    </div>`;
}

export function renderAdminPage({ root }) {
  updatePageSeo({
    title: 'Admin Dashboard | LibraVault',
    description: 'LibraVault admin — site mode, users, products, blog, donations and settings.'
  });
  const me = authStore.currentUser();
  if (!me) { root.innerHTML = `<style>${CSS}</style><div class="adm">${guardHtml('login')}</div>`; return; }
  if (me.role !== 'admin') {
    root.innerHTML = `<style>${CSS}</style><div class="adm">${guardHtml('denied', me)}</div>`;
    return;
  }

  const state = {
    tab: 'overview', loading: true, loadError: '', demo: true,
    settings: readSettings(), users: [], products: [], posts: [],
    donations: [], stats: null, userQuery: '', transactions: null,
    plans: null, subscriptions: null, editingPlanId: '',
    editingProductId: '', editingPostId: '', busy: false
  };

  root.innerHTML = `<style>${CSS}</style>
  <div class="adm fade-in-up">
    <div class="adm-head">
      <div>
        <h1><span class="ic">${icon('settings', 26)}</span>Admin Dashboard <span class="adm-role">Admin</span></h1>
        <p>${esc(me.name || '')} • ${esc(me.email || '')} • <span id="adm-mode-line">loading site status…</span></p>
      </div>
      <div class="adm-actions">
        <button type="button" class="adm-btn" id="adm-refresh">${icon('loop', 15)} Refresh</button>
        <a class="adm-btn" href="/dashboard" data-nav>My Dashboard</a>
        <a class="adm-btn gold" href="/" data-nav>View site</a>
      </div>
    </div>
    <nav class="adm-tabs" role="tablist" aria-label="Admin sections">
      ${TABS.map(([id, label, ic]) => `<button type="button" role="tab" class="adm-tab"
        data-tab="${id}" aria-selected="${id === state.tab}">${icon(ic, 15)}${label}</button>`).join('')}
    </nav>
    <div class="adm-panel" id="adm-panel" role="tabpanel"></div>
  </div>`;

  let dsExtra = {};
  const panel = root.querySelector('#adm-panel');
  const alive = () => root.isConnected && panel.isConnected;

  /* ---------- shared helpers ---------- */
  function confirmBox(title, body, confirmLabel = 'Delete') {
    return new Promise((resolve) => {
      const wrap = document.createElement('div');
      wrap.className = 'adm-confirm';
      wrap.innerHTML = `<div class="adm-confirm-box" role="alertdialog" aria-modal="true" aria-label="${esc(title)}">
        <h2>${esc(title)}</h2><p>${esc(body)}</p>
        <div class="row">
          <button type="button" class="adm-btn" data-no>Cancel</button>
          <button type="button" class="adm-btn danger-solid" data-yes>${esc(confirmLabel)}</button>
        </div></div>`;
      const done = (v) => { wrap.remove(); resolve(v); };
      wrap.querySelector('[data-no]').addEventListener('click', () => done(false));
      wrap.querySelector('[data-yes]').addEventListener('click', () => done(true));
      wrap.addEventListener('click', (e) => { if (e.target === wrap) done(false); });
      root.appendChild(wrap);
      wrap.querySelector('[data-no]').focus();
    });
  }

  async function persistSettings(patch, toastMsg) {
    const prev = state.settings;
    state.settings = { ...state.settings, ...patch };
    try {
      await saveSettings({ ...state.settings });
      if (toastMsg) showToast(toastMsg);
      paintModeLine();
      return true;
    } catch (err) {
      state.settings = prev;
      showToast(err?.message || 'Could not save settings. Please try again.');
      return false;
    }
  }
  function paintModeLine() {
    const el = root.querySelector('#adm-mode-line');
    if (el) el.textContent = `${state.settings.safeMode ? 'Safe Mode ON' : 'Full Mode'} • ${state.demo ? 'Demo data' : 'Firebase connected'}`;
  }

  async function loadAll() {
    state.loading = true; state.loadError = '';
    renderPanel();
    const [demo, users, products, posts, donations, stats] = await Promise.allSettled([
      resolveDemoMode(), listUsers(), listProducts(), listPosts(), listDonations(), getStats()
    ]);
    if (!alive()) return;
    state.demo = demo.status === 'fulfilled' ? demo.value : true;
    state.settings = readSettings();
    const failed = [];
    const take = (res, key, label) => {
      if (res.status === 'fulfilled') state[key] = Array.isArray(res.value) ? res.value : [];
      else failed.push(label);
    };
    take(users, 'users', 'users'); take(products, 'products', 'products');
    take(posts, 'posts', 'blog posts'); take(donations, 'donations', 'donations');
    state.stats = stats.status === 'fulfilled' ? stats.value : null;
    state.transactions = null; state.plans = null; state.subscriptions = null;
    try {
      const ds = await import('../services/dataService.js?v=20261219e');
      dsExtra = ds;
      if (typeof ds.listTransactions === 'function') {
        const tx = await ds.listTransactions();
        if (Array.isArray(tx)) state.transactions = tx;
      }
      if (typeof ds.listPlans === 'function') {
        const pl = await ds.listPlans();
        if (Array.isArray(pl)) state.plans = pl;
      }
      if (typeof ds.listSubscriptions === 'function') {
        const sb = await ds.listSubscriptions();
        if (Array.isArray(sb)) state.subscriptions = sb;
      }
    } catch { /* optional exports unavailable — fallbacks render instead */ }
    if (!alive()) return;
    if (failed.length) state.loadError = `Could not load: ${failed.join(', ')}. Check your connection, then retry.`;
    state.loading = false;
    paintModeLine();
    renderPanel();
  }

  function statCards() {
    const s = state.stats || {};
    const donationTotal = state.donations.reduce((a, d) => a + num(d.amount), 0);
    const cards = [
      ['users', num(s.users ?? s.totalUsers, state.users.length), 'Total users'],
      ['bookmark', num(s.proUsers ?? s.pro ?? s.proCount,
        state.users.filter(isProUser).length), 'Pro members'],
      ['like', money(num(s.donationsTotal ?? s.donationTotal ?? s.donations, donationTotal)), 'Donations received'],
      ['files', num(s.products ?? s.totalProducts, state.products.length), 'Products'],
      ['books', num(s.posts ?? s.totalPosts, state.posts.length), 'Blog posts']
    ];
    return `<div class="adm-stats">${cards.map(([ic, n, l]) => `
      <div class="adm-stat"><div class="n">${esc(n)}</div>
      <div class="l"><span class="ic">${icon(ic, 15)}</span>${l}</div></div>`).join('')}</div>`;
  }

  function connectionCards() {
    const s = state.settings;
    return `<div class="adm-status">
      <div class="adm-conn"><h3>Firebase (database &amp; accounts)</h3>
        <p>${state.demo
          ? 'Not connected yet — the site is running on local demo data in this browser. Add your Firebase web config to go live for real users.'
          : 'Connected — users, products, posts, donations and settings are stored in Firebase.'}</p>
        <span class="adm-pill ${state.demo ? 'warn' : 'on'}">${state.demo ? 'Demo mode' : 'Connected'}</span></div>
      <div class="adm-conn"><h3>Razorpay (payments)</h3>
        <p>${s.razorpayMode === 'demo'
          ? 'Demo mode — checkout is simulated, no real money moves. Configure test/live keys in the Payments tab.'
          : `${s.razorpayMode === 'live' ? 'Live' : 'Test'} mode${activeRazorpayKey(s)
              ? ` with Key ID ${esc(activeRazorpayKey(s).slice(0, 14))}…`
              : ' — but no Key ID saved yet for this mode (Payments tab).'}`}</p>
        <span class="adm-pill ${s.razorpayMode === 'live' && activeRazorpayKey(s) ? 'on' : 'warn'}">
          ${s.razorpayMode === 'demo' ? 'Demo payments' : s.razorpayMode === 'live' ? 'Live payments' : 'Test payments'}</span></div>
      <div class="adm-conn"><h3>Site mode</h3>
        <p>${s.safeMode
          ? 'Safe Mode is ON — only public-domain / Creative Commons content is shown (copyright-safe).'
          : 'Full Mode — the complete catalogue is shown. Switch in the Site Mode tab.'}</p>
        <span class="adm-pill ${s.safeMode ? 'on' : 'off'}">${s.safeMode ? 'Safe Mode ON' : 'Full Mode'}</span></div>
    </div>`;
  }

  const demoBanner = () => state.demo ? `
    <div class="adm-banner"><b>Demo mode:</b> Firebase is not connected yet, so everything here
    (users, products, posts, donations, settings) is saved only in this browser for testing.
    Connect Firebase to make it live for everyone — see the Settings tab.</div>` : '';
  const errorBanner = () => state.loadError ? `
    <div class="adm-banner err"><b>Some data failed to load.</b> ${esc(state.loadError)}
    <br/><button type="button" class="adm-btn" data-retry>Retry loading</button></div>` : '';

  /* ---------- tab views ---------- */
  function viewOverview() {
    return `${demoBanner()}${errorBanner()}${statCards()}
    <section class="adm-card"><h2><span class="ic">${icon('check', 19)}</span>Connection status</h2>
      <p class="sub">What is live right now, and what still needs connecting.</p>${connectionCards()}</section>
    <section class="adm-card"><h2><span class="ic">${icon('explore', 19)}</span>Quick actions</h2>
      <p class="sub">Jump straight to the most common admin jobs.</p>
      <div class="adm-actions">
        <button type="button" class="adm-btn gold" data-goto="mode">${icon('lock', 15)} Site Mode</button>
        <button type="button" class="adm-btn" data-goto="users">${icon('users', 15)} Manage users</button>
        <button type="button" class="adm-btn" data-goto="products">${icon('bookmark', 15)} Add a product</button>
        <button type="button" class="adm-btn" data-goto="blog">${icon('books', 15)} Write a blog post</button>
        <button type="button" class="adm-btn" data-goto="settings">${icon('settings', 15)} Settings</button>
      </div></section>`;
  }

  function viewMode() {
    const s = state.settings;
    return `${demoBanner()}
    <section class="adm-card adm-mode-hero">
      <div class="adm-switch-row">
        <div class="txt">
          <h2><span class="ic">${icon('lock', 22)}</span>Safe Mode
            <span class="adm-mode-state" style="color:${s.safeMode ? 'var(--brand-emerald)' : 'var(--brand-crimson)'}">
            ${s.safeMode ? 'ON — copyright-safe' : 'OFF — Full Mode'}</span></h2>
          <p><b>Safe Mode ON</b> shows only public-domain and Creative Commons (CC / CC0) content —
          the copyright-safe catalogue, safe for ads, payments and public sharing.
          <b>Safe Mode OFF (Full Mode)</b> shows the complete catalogue, including items whose
          licence is unknown or restricted. Turn it off only if you accept that risk.</p>
        </div>
        <button type="button" class="adm-switch" id="adm-safe" role="switch"
          aria-checked="${s.safeMode}" aria-label="Safe Mode"></button>
      </div>
      <div class="adm-compare">
        <div class="box ${s.safeMode ? 'active' : ''}"><h3>Safe Mode ON ${s.safeMode ? '• current' : ''}</h3>
          <ul><li>Public domain + CC/CC0 items only</li><li>Copyright-safe for AdSense &amp; Razorpay</li>
          <li>Smaller, fully licensed catalogue</li></ul></div>
        <div class="box ${s.safeMode ? '' : 'active'}"><h3>Full Mode (OFF) ${s.safeMode ? '' : '• current'}</h3>
          <ul><li>Entire catalogue, every licence</li><li>More content, more discovery</li>
          <li>Copyright / takedown risk is yours</li></ul></div>
      </div>
    </section>
    <section class="adm-card">
      <div class="adm-switch-row">
        <div class="txt"><h2 style="font-size:1.1rem"><span class="ic">${icon('filter', 19)}</span>Adult content filter
          <span class="adm-mode-state" style="color:${s.adultFilter ? 'var(--brand-emerald)' : 'var(--text-muted)'}">${s.adultFilter ? 'ON' : 'OFF'}</span></h2>
          <p>Hides adult / explicit items from browse, search and recommendations for all visitors.
          Recommended ON for a public, family-friendly site.</p></div>
        <button type="button" class="adm-switch" id="adm-adult" role="switch"
          aria-checked="${s.adultFilter}" aria-label="Adult content filter"></button>
      </div>
    </section>
    <section class="adm-card"><h2><span class="ic">${icon('quote', 19)}</span>Announcement bar</h2>
      <p class="sub">Short message shown at the top of the site (new feature, maintenance, offer).
      Leave empty to hide the bar.</p>
      <form class="adm-form" id="adm-announce-form">
        <div class="adm-field full"><label for="adm-announce">Announcement text</label>
          <input id="adm-announce" maxlength="180" placeholder="e.g. New: 500+ public-domain audiobooks added this week!"
            value="${esc(s.announcement)}" />
          <div class="hint">${s.announcement ? 'Currently live on the site.' : 'No announcement is showing right now.'}</div></div>
        <div class="adm-form-actions full">
          <button type="submit" class="adm-btn gold">Save announcement</button>
          ${s.announcement ? '<button type="button" class="adm-btn" id="adm-announce-clear">Clear bar</button>' : ''}
        </div>
      </form></section>`;
  }

  function viewUsers() {
    const q = state.userQuery.trim().toLowerCase();
    const rows = state.users.filter((u) => !q ||
      `${u.name || ''} ${u.email || ''}`.toLowerCase().includes(q));
    const body = rows.length ? `<div class="adm-table-wrap"><table class="adm-table">
      <thead><tr><th>User</th><th>Role</th><th>Pro</th><th>Joined</th><th>Actions</th></tr></thead>
      <tbody>${rows.map((u) => {
        const id = idOf(u); const self = id === String(me.id);
        const role = ['admin', 'user', 'pro'].includes(u.role) ? u.role : 'user';
        return `<tr>
          <td data-label="User"><span class="cell"><b>${esc(u.name || 'Unnamed')}</b>${self ? ' (you)' : ''}
            <br/>${esc(u.email || '—')}</span></td>
          <td data-label="Role"><span class="cell"><select data-user-role="${esc(id)}" aria-label="Role for ${esc(u.email || u.name || 'user')}">
            ${['user', 'pro', 'admin'].map((r) =>
              `<option value="${r}" ${r === role ? 'selected' : ''}>${r[0].toUpperCase() + r.slice(1)}</option>`).join('')}
          </select></span></td>
          <td data-label="Pro"><span class="cell"><button type="button" class="adm-switch sm"
            data-user-pro="${esc(id)}" role="switch" aria-checked="${isProUser(u)}"
            aria-label="Pro membership for ${esc(u.email || u.name || 'user')}"></button></span></td>
          <td data-label="Joined"><span class="cell">${fmtDate(u.createdAt)}</span></td>
          <td data-label="Actions"><span class="cell">
            <button type="button" class="adm-mini danger" data-user-del="${esc(id)}" ${self ? 'disabled title="You cannot delete your own account"' : ''}>Delete</button>
          </span></td></tr>`;
      }).join('')}</tbody></table></div>`
      : `<div class="adm-empty"><b>${q ? 'No users match your search.' : 'No users yet.'}</b><br/>
         ${q ? 'Try a different name or email.' : 'When people create accounts, they will appear here for role and Pro management.'}</div>`;
    return `${demoBanner()}${errorBanner()}
    <section class="adm-card"><h2><span class="ic">${icon('users', 19)}</span>Users
      <span class="adm-pill">${state.users.length} total • ${state.users.filter(isProUser).length} Pro</span></h2>
      <p class="sub">Change a role (User / Pro / Admin), switch Pro membership on or off, or delete an account.
      Changes save immediately.</p>
      <div class="adm-field adm-search"><label for="adm-user-q">Search users</label>
        <input id="adm-user-q" type="search" placeholder="Name or email…" value="${esc(state.userQuery)}" /></div>
      ${body}</section>`;
  }

  function productForm(p = {}) {
    const editing = !!state.editingProductId;
    return `<form class="adm-form" id="adm-product-form">
      <div class="adm-field"><label for="pf-title">Title *</label>
        <input id="pf-title" required maxlength="140" placeholder="e.g. LibraVault Pro — Lifetime"
          value="${esc(p.title || '')}" /></div>
      <div class="adm-field"><label for="pf-cat">Category</label>
        <input id="pf-cat" maxlength="60" placeholder="e.g. Membership, E-book, Course"
          value="${esc(p.category || '')}" /></div>
      <div class="adm-field full"><label for="pf-desc">Description</label>
        <textarea id="pf-desc" maxlength="1200" placeholder="What the buyer gets…">${esc(p.desc ?? p.description ?? '')}</textarea></div>
      <div class="adm-field"><label for="pf-price">Price (₹) *</label>
        <input id="pf-price" type="number" min="0" step="1" required placeholder="499" value="${esc(p.price ?? '')}" /></div>
      <div class="adm-field"><label for="pf-mrp">MRP / strike price (₹)</label>
        <input id="pf-mrp" type="number" min="0" step="1" placeholder="999" value="${esc(p.mrp ?? '')}" />
        <div class="hint">Optional — shown crossed out next to the price.</div></div>
      <div class="adm-form-actions full">
        <button type="submit" class="adm-btn gold">${editing ? 'Save changes' : 'Add product'}</button>
        ${editing ? '<button type="button" class="adm-btn" id="pf-cancel">Cancel editing</button>' : ''}
      </div></form>`;
  }

  function viewProducts() {
    const editing = state.products.find((p) => idOf(p) === state.editingProductId) || {};
    const list = state.products.length ? `<div class="adm-table-wrap"><table class="adm-table">
      <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Actions</th></tr></thead>
      <tbody>${state.products.map((p) => `<tr>
        <td data-label="Product"><span class="cell"><b>${esc(p.title || 'Untitled')}</b>
          ${(p.desc ?? p.description) ? `<br/>${esc(String(p.desc ?? p.description).slice(0, 110))}` : ''}</span></td>
        <td data-label="Category"><span class="cell">${esc(p.category || '—')}</span></td>
        <td data-label="Price"><span class="cell"><b>${money(p.price)}</b>
          ${num(p.mrp) > num(p.price) ? `<br/><s>${money(p.mrp)}</s>` : ''}</span></td>
        <td data-label="Actions"><span class="cell">
          <button type="button" class="adm-mini" data-product-edit="${esc(idOf(p))}">Edit</button>
          <button type="button" class="adm-mini danger" data-product-del="${esc(idOf(p))}">Delete</button>
        </span></td></tr>`).join('')}</tbody></table></div>`
      : `<div class="adm-empty"><b>No products yet.</b><br/>Add your first product with the form above —
         it will appear in the shop for visitors.</div>`;
    return `${demoBanner()}${errorBanner()}
    <section class="adm-card"><h2><span class="ic">${icon('bookmark', 19)}</span>
      ${state.editingProductId ? 'Edit product' : 'Add a product'}</h2>
      <p class="sub">Products you sell on the site (memberships, e-books, courses…).</p>
      ${productForm(editing)}</section>
    <section class="adm-card"><h2><span class="ic">${icon('files', 19)}</span>All products
      <span class="adm-pill">${state.products.length}</span></h2>${list}</section>`;
  }

  function postForm(p = {}) {
    const editing = !!state.editingPostId;
    return `<form class="adm-form" id="adm-post-form">
      <div class="adm-field"><label for="bf-title">Title *</label>
        <input id="bf-title" required maxlength="160" placeholder="e.g. 10 public-domain classics to read free"
          value="${esc(p.title || '')}" /></div>
      <div class="adm-field"><label for="bf-slug">Slug (URL)</label>
        <input id="bf-slug" maxlength="90" placeholder="auto from title if left empty" value="${esc(p.slug || '')}" /></div>
      <div class="adm-field"><label for="bf-tag">Tag / category</label>
        <input id="bf-tag" maxlength="50" placeholder="e.g. Guides, News, Reading list" value="${esc(p.tag || '')}" /></div>
      <div class="adm-field"><label for="bf-excerpt">Excerpt</label>
        <input id="bf-excerpt" maxlength="240" placeholder="One-line summary for cards &amp; search"
          value="${esc(p.excerpt || '')}" /></div>
      <div class="adm-field full"><label for="bf-body">Body</label>
        <textarea id="bf-body" style="min-height:170px" placeholder="Write the post… blank line = new paragraph.">${esc(p.body ?? p.content ?? '')}</textarea></div>
      <div class="adm-form-actions full">
        <button type="submit" class="adm-btn gold">${editing ? 'Save changes' : 'Publish post'}</button>
        ${editing ? '<button type="button" class="adm-btn" id="bf-cancel">Cancel editing</button>' : ''}
      </div></form>`;
  }

  function viewBlog() {
    const editing = state.posts.find((p) => idOf(p) === state.editingPostId) || {};
    const list = state.posts.length ? `<div class="adm-table-wrap"><table class="adm-table">
      <thead><tr><th>Post</th><th>Tag</th><th>Date</th><th>Actions</th></tr></thead>
      <tbody>${state.posts.map((p) => `<tr>
        <td data-label="Post"><span class="cell"><b>${esc(p.title || 'Untitled')}</b>
          <br/>/${esc(p.slug || slugify(p.title))}${p.excerpt ? `<br/>${esc(String(p.excerpt).slice(0, 110))}` : ''}</span></td>
        <td data-label="Tag"><span class="cell">${esc(p.tag || '—')}</span></td>
        <td data-label="Date"><span class="cell">${fmtDate(p.createdAt ?? p.date)}</span></td>
        <td data-label="Actions"><span class="cell">
          <button type="button" class="adm-mini" data-post-edit="${esc(idOf(p))}">Edit</button>
          <button type="button" class="adm-mini danger" data-post-del="${esc(idOf(p))}">Delete</button>
        </span></td></tr>`).join('')}</tbody></table></div>`
      : `<div class="adm-empty"><b>No blog posts yet.</b><br/>Write your first post with the form above —
         good posts bring search traffic to the library.</div>`;
    return `${demoBanner()}${errorBanner()}
    <section class="adm-card"><h2><span class="ic">${icon('books', 19)}</span>
      ${state.editingPostId ? 'Edit blog post' : 'Write a blog post'}</h2>
      <p class="sub">Posts appear on the public blog. Slug becomes the post URL.</p>
      ${postForm(editing)}</section>
    <section class="adm-card"><h2><span class="ic">${icon('files', 19)}</span>All posts
      <span class="adm-pill">${state.posts.length}</span></h2>${list}</section>`;
  }

  function viewDonations() {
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


  function viewPayments() {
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
        <td data-label="Amount"><span class="cell"><b>${money(t.amount)}</b></span></td>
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


  const planBenefits = (pl) => Array.isArray(pl?.benefits) ? pl.benefits
    : String(pl?.benefits || '').split('\n').map((x) => x.trim()).filter(Boolean);
  function currentPlans() {
    if (state.plans !== null) return state.plans;
    const s = state.settings;
    const ben = [s.proBenefits.noCountdown && 'No download countdown',
      s.proBenefits.adFree && 'Ad-free experience'].filter(Boolean);
    return [
      { id: 'monthly', name: 'Pro Monthly', price: s.proMonthly, durationDays: 30,
        benefits: ben, active: s.proPlansActive.monthly, fallback: true },
      { id: 'yearly', name: 'Pro Yearly', price: s.proYearly, durationDays: 365,
        benefits: ben, active: s.proPlansActive.yearly, fallback: true }
    ];
  }
  const subEnd = (x) => x?.endAt ?? x?.proUntil ?? x?.expiresAt ?? null;
  const subStart = (x) => x?.startedAt ?? x?.startAt ?? x?.proSince ?? x?.createdAt ?? null;
  function subStatus(x) {
    if (String(x?.status || '').toLowerCase() === 'cancelled') return 'cancelled';
    const end = subEnd(x);
    const ms = end && typeof end === 'object' && end.seconds ? end.seconds * 1000 : end;
    if (ms && new Date(ms).getTime() < Date.now()) return 'expired';
    return 'active';
  }
  function currentSubscribers() {
    if (state.subscriptions !== null) return state.subscriptions.map((x) => {
      const u = state.users.find((y) => idOf(y) === String(x.userId ?? ''));
      return { ...x, userId: String(x.userId ?? idOf(u)), name: x.name || u?.name || 'User',
        email: x.email || u?.email || '', planName: x.planName || x.plan || 'Pro' };
    });
    return state.users.filter((u) => isProUser(u) || u.proUntil).map((u) => ({
      id: idOf(u), userId: idOf(u), name: u.name, email: u.email,
      planName: u.proPlan || 'Pro', startAt: u.proSince ?? u.createdAt,
      endAt: u.proUntil ?? null, status: u.subscriptionStatus || '' }));
  }

  function viewSubscriptions() {
    const s = state.settings;
    const plans = currentPlans();
    const plansFallback = state.plans === null;
    const subs = currentSubscribers();
    const editing = plans.find((pl) => idOf(pl) === state.editingPlanId) || {};
    const statusPill = (st) => st === 'active'
      ? '<span class="adm-pill on">Active</span>'
      : st === 'cancelled' ? '<span class="adm-pill off">Cancelled — reverted to Free</span>'
      : '<span class="adm-pill warn">Expired — reverted to Free</span>';
    const planRows = plans.length ? `<div class="adm-table-wrap"><table class="adm-table">
      <thead><tr><th>Plan</th><th>Price</th><th>Duration</th><th>Active</th><th>Actions</th></tr></thead>
      <tbody>${plans.map((pl) => `<tr>
        <td data-label="Plan"><span class="cell"><b>${esc(pl.name || 'Untitled plan')}</b>
          ${planBenefits(pl).length ? `<br/>${planBenefits(pl).map(esc).join(' • ')}` : ''}</span></td>
        <td data-label="Price"><span class="cell"><b>${money(pl.price)}</b></span></td>
        <td data-label="Duration"><span class="cell">${esc(pl.durationDays ?? '—')} days</span></td>
        <td data-label="Active"><span class="cell"><button type="button" class="adm-switch sm"
          data-plan-active="${esc(idOf(pl))}" role="switch" aria-checked="${pl.active !== false}"
          aria-label="Plan ${esc(pl.name || '')} active"></button></span></td>
        <td data-label="Actions"><span class="cell">
          <button type="button" class="adm-mini" data-plan-edit="${esc(idOf(pl))}">Edit</button>
          <button type="button" class="adm-mini danger" data-plan-del="${esc(idOf(pl))}"
            ${pl.fallback ? 'disabled title="Built-in plan — switch it inactive instead"' : ''}>Delete</button>
        </span></td></tr>`).join('')}</tbody></table></div>`
      : `<div class="adm-empty"><b>No plans yet.</b><br/>Create your first subscription plan with the form above.</div>`;
    const subRows = subs.length ? `<div class="adm-table-wrap"><table class="adm-table">
      <thead><tr><th>Subscriber</th><th>Plan</th><th>Start</th><th>End</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody>${subs.map((x) => { const st = subStatus(x); return `<tr class="${st === 'active' ? '' : 'adm-expired'}">
        <td data-label="Subscriber"><span class="cell"><b>${esc(x.name || 'User')}</b>
          ${x.email ? `<br/>${esc(x.email)}` : ''}</span></td>
        <td data-label="Plan"><span class="cell">${esc(x.planName || 'Pro')}</span></td>
        <td data-label="Start"><span class="cell">${fmtDate(subStart(x))}</span></td>
        <td data-label="End"><span class="cell">${subEnd(x) ? fmtDate(subEnd(x)) : 'No expiry set'}</span></td>
        <td data-label="Status"><span class="cell">${statusPill(st)}</span></td>
        <td data-label="Actions"><span class="cell">
          <button type="button" class="adm-mini" data-sub-extend="${esc(x.userId)}">Extend +30d</button>
          ${st === 'active' ? `<button type="button" class="adm-mini danger" data-sub-cancel="${esc(x.userId)}">Cancel Pro</button>` : ''}
        </span></td></tr>`; }).join('')}</tbody></table></div>`
      : `<div class="adm-empty"><b>No subscribers yet.</b><br/>Grant Pro manually with the form above,
         or subscribers will appear here when users buy a plan.</div>`;
    return `${demoBanner()}${errorBanner()}
    <section class="adm-card"><h2><span class="ic">${icon('bookmark', 19)}</span>Subscription plans
      <span class="adm-pill">${plans.filter((pl) => pl.active !== false).length} active</span></h2>
      <p class="sub">${plansFallback
        ? 'Showing the two built-in plans from Settings (Pro Monthly / Pro Yearly) — a plans database is not connected yet, so custom plans cannot be added. Price and active state still save.'
        : 'Plans users can buy. Inactive plans stay hidden from checkout.'}</p>
      <form class="adm-form" id="adm-plan-form">
        <div class="adm-field"><label for="pl-name">Plan name *</label>
          <input id="pl-name" required maxlength="80" placeholder="e.g. Pro Monthly" value="${esc(editing.name || '')}"
            ${editing.fallback ? 'readonly' : ''} /></div>
        <div class="adm-field"><label for="pl-price">Price (${esc(s.currency)}) *</label>
          <input id="pl-price" type="number" min="0" step="1" required placeholder="99" value="${esc(editing.price ?? '')}" /></div>
        <div class="adm-field"><label for="pl-days">Duration (days) *</label>
          <input id="pl-days" type="number" min="1" step="1" required placeholder="30" value="${esc(editing.durationDays ?? '')}"
            ${editing.fallback ? 'readonly' : ''} /></div>
        <div class="adm-field"><label for="pl-active">Status</label>
          <select id="pl-active">
            <option value="1" ${editing.active !== false ? 'selected' : ''}>Active — shown at checkout</option>
            <option value="0" ${editing.active === false ? 'selected' : ''}>Inactive — hidden</option>
          </select></div>
        <div class="adm-field full"><label for="pl-benefits">Benefits (one per line)</label>
          <textarea id="pl-benefits" placeholder="No download countdown&#10;Ad-free experience&#10;Priority support">${esc(planBenefits(editing).join('\n'))}</textarea>
          ${editing.fallback ? '<div class="hint">Built-in plan: name/duration are fixed; price, status and benefits save to Settings.</div>' : ''}</div>
        <div class="adm-form-actions full">
          <button type="submit" class="adm-btn gold">${state.editingPlanId ? 'Save plan' : 'Add plan'}</button>
          ${state.editingPlanId ? '<button type="button" class="adm-btn" id="pl-cancel">Cancel editing</button>' : ''}
        </div></form>
      ${planRows}</section>
    <section class="adm-card"><h2><span class="ic">${icon('users', 19)}</span>Subscribers
      <span class="adm-pill on">${subs.filter((x) => subStatus(x) === 'active').length} active</span>
      <span class="adm-pill warn">${subs.filter((x) => subStatus(x) !== 'active').length} expired/cancelled</span></h2>
      <p class="sub">${state.subscriptions === null
        ? 'Derived from users with Pro / a Pro expiry date — a subscriptions database is not connected yet.'
        : 'Every subscription on record.'}
      When a subscription expires or is cancelled, the user is shown reverted to Free and Pro benefits stop.</p>
      <form class="adm-form" id="adm-grant-form">
        <div class="adm-field"><label for="gr-user">User</label>
          <select id="gr-user" required>
            <option value="">Choose a user…</option>
            ${state.users.map((u) => `<option value="${esc(idOf(u))}">${esc(u.name || 'Unnamed')} — ${esc(u.email || '')}${isProUser(u) ? ' (Pro)' : ''}</option>`).join('')}
          </select></div>
        <div class="adm-field"><label for="gr-plan">Plan</label>
          <select id="gr-plan">${plans.map((pl) =>
            `<option value="${esc(idOf(pl))}" data-days="${esc(pl.durationDays ?? 30)}" data-name="${esc(pl.name || 'Pro')}">${esc(pl.name || 'Pro')} — ${money(pl.price)} / ${esc(pl.durationDays ?? 30)}d</option>`).join('')}
            <option value="custom" data-days="30" data-name="Pro (manual)">Custom days…</option></select></div>
        <div class="adm-field"><label for="gr-days">Days to grant / extend</label>
          <input id="gr-days" type="number" min="1" step="1" value="${esc(plans[0]?.durationDays ?? 30)}" required />
          <div class="hint">Extends from the current expiry if still active, otherwise from today.</div></div>
        <div class="adm-form-actions" style="align-items:flex-end">
          <button type="submit" class="adm-btn gold">Grant / extend Pro</button></div>
      </form>
      ${subRows}</section>
    <section class="adm-card"><h2><span class="ic">${icon('settings', 19)}</span>Trial &amp; Pro benefits</h2>
      <p class="sub">Free-trial length for new Pro users, and what Pro actually unlocks.</p>
      <form class="adm-form" id="adm-trial-form">
        <div class="adm-field"><label for="tr-days">Trial days</label>
          <input id="tr-days" type="number" min="0" step="1" value="${esc(s.trialDays)}" />
          <div class="hint">0 = no free trial.</div></div>
        <div class="adm-form-actions" style="align-items:flex-end">
          <button type="submit" class="adm-btn gold">Save trial days</button></div>
      </form>
      <div class="adm-method"><div><b>No download countdown</b>
        <p>Pro users skip the download waiting-page countdown.</p></div>
        <button type="button" class="adm-switch sm" data-benefit="noCountdown" role="switch"
          aria-checked="${s.proBenefits.noCountdown}" aria-label="No download countdown benefit"></button></div>
      <div class="adm-method"><div><b>Ad-free</b>
        <p>Pro users see no ads / ad placeholders anywhere.</p></div>
        <button type="button" class="adm-switch sm" data-benefit="adFree" role="switch"
          aria-checked="${s.proBenefits.adFree}" aria-label="Ad-free benefit"></button></div>
    </section>`;
  }

  function viewSettings() {
    const s = state.settings;
    return `${demoBanner()}
    <section class="adm-card"><h2><span class="ic">${icon('settings', 19)}</span>Site settings</h2>
      <p class="sub">Name, donation amounts and Pro pricing shown to visitors.</p>
      <form class="adm-form" id="adm-settings-form">
        <div class="adm-field"><label for="sf-name">Site name</label>
          <input id="sf-name" maxlength="60" value="${esc(s.siteName)}" /></div>
        <div class="adm-field"><label for="sf-amounts">Donation amounts (₹, comma list)</label>
          <input id="sf-amounts" placeholder="51, 101, 251, 501" value="${esc(s.donationAmounts.join(', '))}" />
          <div class="hint">Buttons shown on the donate page, e.g. <code>51, 101, 251, 501</code>.</div></div>
        <div class="adm-field"><label for="sf-monthly">Pro price — monthly (₹)</label>
          <input id="sf-monthly" type="number" min="0" step="1" value="${esc(s.proMonthly)}" /></div>
        <div class="adm-field"><label for="sf-yearly">Pro price — yearly (₹)</label>
          <input id="sf-yearly" type="number" min="0" step="1" value="${esc(s.proYearly)}" /></div>
        <div class="adm-form-actions full"><button type="submit" class="adm-btn gold">Save settings</button></div>
      </form></section>
    <section class="adm-card"><h2><span class="ic">${icon('lock', 19)}</span>Payments — Razorpay</h2>
      <p class="sub">Mode: <b>${esc(s.razorpayMode)}</b> • Currency: <b>${esc(s.currency)}</b> •
      Active Key ID: <b>${activeRazorpayKey(s) ? esc(activeRazorpayKey(s).slice(0, 14)) + '…' : 'none (demo)'}</b>.
      Full control — demo/test/live, keys, methods, prices, transactions — is in the Payments tab.</p>
      <button type="button" class="adm-btn gold" data-goto="payments">Open Payments</button></section>
    <section class="adm-card"><h2><span class="ic">${icon('check', 19)}</span>Database — Firebase</h2>
      <p class="sub">${state.demo
        ? 'Firebase is <b>not connected</b> — the site is in demo mode with local browser data.'
        : 'Firebase is <b>connected</b> — live data is stored in your Firebase project.'}</p>
      <div class="adm-field"><div class="hint" style="font-size:.88rem">To connect (or change project), paste your
        Firebase web config into <code>js/config/firebase.js</code> in the site code and redeploy.
        Get the config from Firebase Console → Project settings → Your apps → Web app.
        Until then, everything in this dashboard is demo data saved only in this browser.</div></div>
      <span class="adm-pill ${state.demo ? 'warn' : 'on'}">${state.demo ? 'Demo mode — local data' : 'Firebase connected'}</span>
    </section>`;
  }

  const VIEWS = { overview: viewOverview, mode: viewMode, users: viewUsers,
    products: viewProducts, blog: viewBlog, donations: viewDonations,
    payments: viewPayments, subscriptions: viewSubscriptions, settings: viewSettings };

  function renderPanel() {
    if (!alive()) return;
    root.querySelectorAll('.adm-tab').forEach((b) =>
      b.setAttribute('aria-selected', String(b.dataset.tab === state.tab)));
    panel.innerHTML = state.loading
      ? `<div class="adm-loading">Loading admin data…</div>`
      : VIEWS[state.tab]();
    bindPanel();
  }
  function goto(tab) { state.tab = tab; renderPanel(); panel.scrollIntoView({ block: 'start' }); }

  /* ---------- actions ---------- */
  async function refreshList(key, loader) {
    try { const v = await loader(); if (Array.isArray(v)) state[key] = v; } catch { /* keep current */ }
  }

  function bindPanel() {
    panel.querySelector('[data-retry]')?.addEventListener('click', loadAll);
    panel.querySelectorAll('[data-goto]').forEach((b) =>
      b.addEventListener('click', () => goto(b.dataset.goto)));

    /* Site Mode */
    panel.querySelector('#adm-safe')?.addEventListener('click', async (e) => {
      const next = !state.settings.safeMode;
      e.currentTarget.disabled = true;
      const ok = await persistSettings({ safeMode: next },
        next ? 'Safe Mode ON — copyright-safe catalogue only' : 'Full Mode — complete catalogue shown');
      if (alive()) renderPanel();
      if (!ok) showToast('Safe Mode was not changed.');
    });
    panel.querySelector('#adm-adult')?.addEventListener('click', async (e) => {
      const next = !state.settings.adultFilter;
      e.currentTarget.disabled = true;
      await persistSettings({ adultFilter: next },
        next ? 'Adult content filter ON' : 'Adult content filter OFF');
      if (alive()) renderPanel();
    });
    panel.querySelector('#adm-announce-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = panel.querySelector('#adm-announce').value.trim();
      if (await persistSettings({ announcement: text },
        text ? 'Announcement bar updated' : 'Announcement bar hidden')) renderPanel();
    });
    panel.querySelector('#adm-announce-clear')?.addEventListener('click', async () => {
      if (await persistSettings({ announcement: '' }, 'Announcement bar hidden')) renderPanel();
    });

    /* Users */
    const q = panel.querySelector('#adm-user-q');
    q?.addEventListener('input', () => {
      state.userQuery = q.value;
      const pos = q.selectionStart;
      renderPanel();
      const nq = panel.querySelector('#adm-user-q');
      if (nq) { nq.focus(); nq.setSelectionRange(pos, pos); }
    });
    panel.querySelectorAll('[data-user-role]').forEach((sel) =>
      sel.addEventListener('change', async () => {
        const id = sel.dataset.userRole; const role = sel.value;
        sel.disabled = true;
        try {
          await updateUser(id, { role, isPro: role === 'pro' });
          showToast(`Role updated to ${role}`);
          await refreshList('users', listUsers);
        } catch (err) { showToast(err?.message || 'Could not update this user.'); }
        if (alive()) renderPanel();
      }));
    panel.querySelectorAll('[data-user-pro]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const id = btn.dataset.userPro;
        const user = state.users.find((u) => idOf(u) === id);
        const next = !isProUser(user);
        btn.disabled = true;
        try {
          await updateUser(id, {
            isPro: next,
            role: next ? (user?.role === 'admin' ? 'admin' : 'pro')
                       : (user?.role === 'pro' ? 'user' : (user?.role || 'user'))
          });
          showToast(next ? 'Pro membership switched ON' : 'Pro membership switched OFF');
          await refreshList('users', listUsers);
        } catch (err) { showToast(err?.message || 'Could not update Pro status.'); }
        if (alive()) renderPanel();
      }));
    panel.querySelectorAll('[data-user-del]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const id = btn.dataset.userDel;
        const user = state.users.find((u) => idOf(u) === id);
        if (!await confirmBox('Delete this user?',
          `${user?.name || 'This user'} (${user?.email || 'no email'}) will lose their account. This cannot be undone.`)) return;
        btn.disabled = true;
        try {
          await deleteUser(id);
          showToast('User deleted');
          await refreshList('users', listUsers);
        } catch (err) { showToast(err?.message || 'Could not delete this user.'); }
        if (alive()) renderPanel();
      }));

    /* Products */
    panel.querySelector('#adm-product-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = panel.querySelector('#pf-title').value.trim();
      const desc = panel.querySelector('#pf-desc').value.trim();
      const price = num(panel.querySelector('#pf-price').value, NaN);
      const mrp = num(panel.querySelector('#pf-mrp').value, 0);
      if (!title) { showToast('Product title is required.'); return; }
      if (!Number.isFinite(price) || price < 0) { showToast('Enter a valid price (₹0 or more).'); return; }
      const btn = e.target.querySelector('[type="submit"]'); btn.disabled = true;
      try {
        await saveProduct({
          ...(state.editingProductId ? { id: state.editingProductId } : {}),
          title, desc, description: desc, price, mrp,
          category: panel.querySelector('#pf-cat').value.trim()
        });
        showToast(state.editingProductId ? 'Product updated' : 'Product added');
        state.editingProductId = '';
        await refreshList('products', listProducts);
      } catch (err) { showToast(err?.message || 'Could not save this product.'); }
      if (alive()) renderPanel();
    });
    panel.querySelector('#pf-cancel')?.addEventListener('click', () => {
      state.editingProductId = ''; renderPanel();
    });
    panel.querySelectorAll('[data-product-edit]').forEach((btn) =>
      btn.addEventListener('click', () => {
        state.editingProductId = btn.dataset.productEdit; renderPanel();
        panel.querySelector('#pf-title')?.focus();
        panel.scrollIntoView({ block: 'start' });
      }));
    panel.querySelectorAll('[data-product-del]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const id = btn.dataset.productDel;
        const p = state.products.find((x) => idOf(x) === id);
        if (!await confirmBox('Delete this product?',
          `“${p?.title || 'This product'}” will be removed from the shop. This cannot be undone.`)) return;
        btn.disabled = true;
        try {
          await deleteProduct(id);
          if (state.editingProductId === id) state.editingProductId = '';
          showToast('Product deleted');
          await refreshList('products', listProducts);
        } catch (err) { showToast(err?.message || 'Could not delete this product.'); }
        if (alive()) renderPanel();
      }));

    /* Blog */
    panel.querySelector('#adm-post-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = panel.querySelector('#bf-title').value.trim();
      if (!title) { showToast('Post title is required.'); return; }
      const slug = slugify(panel.querySelector('#bf-slug').value) || slugify(title);
      const body = panel.querySelector('#bf-body').value.trim();
      const btn = e.target.querySelector('[type="submit"]'); btn.disabled = true;
      try {
        await savePost({
          ...(state.editingPostId ? { id: state.editingPostId } : {}),
          title, slug, body, content: body,
          tag: panel.querySelector('#bf-tag').value.trim(),
          excerpt: panel.querySelector('#bf-excerpt').value.trim()
        });
        showToast(state.editingPostId ? 'Blog post updated' : 'Blog post published');
        state.editingPostId = '';
        await refreshList('posts', listPosts);
      } catch (err) { showToast(err?.message || 'Could not save this post.'); }
      if (alive()) renderPanel();
    });
    panel.querySelector('#bf-cancel')?.addEventListener('click', () => {
      state.editingPostId = ''; renderPanel();
    });
    panel.querySelectorAll('[data-post-edit]').forEach((btn) =>
      btn.addEventListener('click', () => {
        state.editingPostId = btn.dataset.postEdit; renderPanel();
        panel.querySelector('#bf-title')?.focus();
        panel.scrollIntoView({ block: 'start' });
      }));
    panel.querySelectorAll('[data-post-del]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const id = btn.dataset.postDel;
        const p = state.posts.find((x) => idOf(x) === id);
        if (!await confirmBox('Delete this blog post?',
          `“${p?.title || 'This post'}” will be removed from the blog. This cannot be undone.`)) return;
        btn.disabled = true;
        try {
          await deletePost(id);
          if (state.editingPostId === id) state.editingPostId = '';
          showToast('Blog post deleted');
          await refreshList('posts', listPosts);
        } catch (err) { showToast(err?.message || 'Could not delete this post.'); }
        if (alive()) renderPanel();
      }));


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


    /* Subscriptions */
    async function refreshSubs() {
      await refreshList('users', listUsers);
      try {
        if (typeof dsExtra.listPlans === 'function') {
          const pl = await dsExtra.listPlans(); if (Array.isArray(pl)) state.plans = pl;
        }
        if (typeof dsExtra.listSubscriptions === 'function') {
          const sb = await dsExtra.listSubscriptions();
          if (Array.isArray(sb)) state.subscriptions = sb;
        }
      } catch { /* keep current */ }
    }
    async function grantPro(userId, days, planName, planId = '', amount = 0) {
      const user = state.users.find((u) => idOf(u) === userId);
      if (!user) throw new Error('Choose a user first.');
      const curEnd = user.proUntil ? new Date(
        typeof user.proUntil === 'object' && user.proUntil.seconds
          ? user.proUntil.seconds * 1000 : user.proUntil).getTime() : 0;
      const startAt = Date.now();
      const endAt = Math.max(startAt, curEnd || 0) + days * 86400000;
      await updateUser(userId, {
        role: user.role === 'admin' ? 'admin' : 'pro', isPro: true,
        proUntil: endAt, proSince: user.proSince || startAt,
        proPlan: planName, subscriptionStatus: 'active'
      });
      if (typeof dsExtra.saveSubscription === 'function') {
        const existing = (state.subscriptions || []).find((x) => String(x.userId) === userId);
        await dsExtra.saveSubscription({
          ...(existing && idOf(existing) ? { id: idOf(existing) } : {}),
          userId, name: user.name || '', email: user.email || '',
          planId, planName, amount, currency: state.settings.currency,
          mode: state.settings.razorpayMode,
          startedAt: startAt, expiresAt: endAt, status: 'active'
        });
      }
      return endAt;
    }
    panel.querySelector('#adm-plan-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = panel.querySelector('#pl-name').value.trim();
      const price = num(panel.querySelector('#pl-price').value, NaN);
      const durationDays = num(panel.querySelector('#pl-days').value, NaN);
      const active = panel.querySelector('#pl-active').value === '1';
      const benefits = panel.querySelector('#pl-benefits').value
        .split('\n').map((x) => x.trim()).filter(Boolean);
      if (!name || !Number.isFinite(price) || price < 0 ||
          !Number.isFinite(durationDays) || durationDays < 1) {
        showToast('Plan needs a name, a valid price and duration of 1+ days.'); return;
      }
      const btn = e.target.querySelector('[type="submit"]'); btn.disabled = true;
      try {
        if (state.plans === null) {
          if (!['monthly', 'yearly'].includes(state.editingPlanId)) {
            showToast('Custom plans need the plans database — edit Pro Monthly/Yearly, or connect Firebase first.');
            btn.disabled = false; return;
          }
          const key = state.editingPlanId;
          const ok = await persistSettings({
            [key === 'monthly' ? 'proMonthly' : 'proYearly']: price,
            proPlansActive: { ...state.settings.proPlansActive, [key]: active },
            proBenefits: {
              noCountdown: benefits.some((b) => /countdown/i.test(b)),
              adFree: benefits.some((b) => /ad[- ]?free/i.test(b))
            }
          }, 'Plan saved to Settings');
          if (!ok) { btn.disabled = false; return; }
        } else {
          if (typeof dsExtra.savePlan !== 'function') throw new Error('savePlan is not available in dataService yet.');
          await dsExtra.savePlan({
            ...(state.editingPlanId ? { id: state.editingPlanId } : {}),
            name, price, durationDays, benefits, active
          });
          showToast(state.editingPlanId ? 'Plan updated' : 'Plan added');
          await refreshSubs();
        }
        state.editingPlanId = '';
      } catch (err) { showToast(err?.message || 'Could not save this plan.'); }
      if (alive()) renderPanel();
    });
    panel.querySelector('#pl-cancel')?.addEventListener('click', () => {
      state.editingPlanId = ''; renderPanel();
    });
    panel.querySelectorAll('[data-plan-edit]').forEach((btn) =>
      btn.addEventListener('click', () => {
        state.editingPlanId = btn.dataset.planEdit; renderPanel();
        panel.querySelector('#pl-name')?.focus();
        panel.scrollIntoView({ block: 'start' });
      }));
    panel.querySelectorAll('[data-plan-active]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const id = btn.dataset.planActive;
        const plan = currentPlans().find((pl) => idOf(pl) === id);
        if (!plan) return;
        btn.disabled = true;
        try {
          if (state.plans === null) {
            await persistSettings({
              proPlansActive: { ...state.settings.proPlansActive, [id]: plan.active === false }
            }, `Plan ${plan.active === false ? 'activated' : 'deactivated'}`);
          } else {
            if (typeof dsExtra.savePlan !== 'function') throw new Error('savePlan is not available in dataService yet.');
            await dsExtra.savePlan({ ...plan, active: plan.active === false });
            showToast(`Plan ${plan.active === false ? 'activated' : 'deactivated'}`);
            await refreshSubs();
          }
        } catch (err) { showToast(err?.message || 'Could not update this plan.'); }
        if (alive()) renderPanel();
      }));
    panel.querySelectorAll('[data-plan-del]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const id = btn.dataset.planDel;
        const plan = currentPlans().find((pl) => idOf(pl) === id);
        if (!await confirmBox('Delete this plan?',
          `“${plan?.name || 'This plan'}” will no longer be offered. Existing subscribers keep Pro until their expiry.`)) return;
        btn.disabled = true;
        try {
          if (typeof dsExtra.deletePlan !== 'function') throw new Error('deletePlan is not available in dataService yet.');
          await dsExtra.deletePlan(id);
          if (state.editingPlanId === id) state.editingPlanId = '';
          showToast('Plan deleted');
          await refreshSubs();
        } catch (err) { showToast(err?.message || 'Could not delete this plan.'); }
        if (alive()) renderPanel();
      }));
    const grPlan = panel.querySelector('#gr-plan');
    grPlan?.addEventListener('change', () => {
      const opt = grPlan.selectedOptions[0];
      const daysEl = panel.querySelector('#gr-days');
      if (opt && daysEl) daysEl.value = opt.dataset.days || 30;
    });
    panel.querySelector('#adm-grant-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const userId = panel.querySelector('#gr-user').value;
      const days = num(panel.querySelector('#gr-days').value, NaN);
      const planOpt = grPlan?.selectedOptions[0];
      const planName = planOpt?.dataset.name || 'Pro';
      const planObj = currentPlans().find((pl) => idOf(pl) === grPlan?.value);
      if (!userId) { showToast('Choose a user to grant Pro.'); return; }
      if (!Number.isFinite(days) || days < 1) { showToast('Enter days (1 or more).'); return; }
      const btn = e.target.querySelector('[type="submit"]'); btn.disabled = true;
      try {
        const endAt = await grantPro(userId, days, planName, planObj ? idOf(planObj) : '', planObj?.price || 0);
        showToast(`Pro granted until ${fmtDate(endAt)}`);
        await refreshSubs();
      } catch (err) { showToast(err?.message || 'Could not grant Pro.'); }
      if (alive()) renderPanel();
    });
    panel.querySelectorAll('[data-sub-extend]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        try {
          const sub = currentSubscribers().find((x) => x.userId === btn.dataset.subExtend);
          const endAt = await grantPro(btn.dataset.subExtend, 30, sub?.planName || 'Pro', sub?.planId || '', sub?.amount || 0);
          showToast(`Pro extended until ${fmtDate(endAt)}`);
          await refreshSubs();
        } catch (err) { showToast(err?.message || 'Could not extend Pro.'); }
        if (alive()) renderPanel();
      }));
    panel.querySelectorAll('[data-sub-cancel]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const userId = btn.dataset.subCancel;
        const user = state.users.find((u) => idOf(u) === userId);
        if (!await confirmBox('Cancel Pro for this user?',
          `${user?.name || 'This user'} (${user?.email || ''}) will immediately revert to Free and lose Pro benefits.`, 'Cancel Pro')) return;
        btn.disabled = true;
        try {
          await updateUser(userId, {
            role: user?.role === 'admin' ? 'admin' : 'user', isPro: false,
            proUntil: Date.now(), subscriptionStatus: 'cancelled'
          });
          if (typeof dsExtra.saveSubscription === 'function') {
            const existing = (state.subscriptions || []).find((x) => String(x.userId) === userId);
            await dsExtra.saveSubscription({
              ...(existing && idOf(existing) ? { id: idOf(existing) } : {}),
              userId, name: user?.name || '', email: user?.email || '',
              planId: existing?.planId || '', planName: existing?.planName || user?.proPlan || 'Pro',
              amount: existing?.amount || 0, currency: state.settings.currency,
              startedAt: existing ? subStart(existing) : (user?.proSince ?? Date.now()),
              expiresAt: Date.now(), status: 'cancelled'
            });
          }
          showToast('Pro cancelled — user reverted to Free');
          await refreshSubs();
        } catch (err) { showToast(err?.message || 'Could not cancel Pro.'); }
        if (alive()) renderPanel();
      }));
    panel.querySelector('#adm-trial-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const days = Math.max(0, num(panel.querySelector('#tr-days').value, 0));
      const ok = await persistSettings({ trialDays: days },
        days ? `Free trial set to ${days} days` : 'Free trial switched off');
      if (ok && alive()) renderPanel();
    });
    panel.querySelectorAll('[data-benefit]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const key = btn.dataset.benefit;
        const next = !state.settings.proBenefits[key];
        btn.disabled = true;
        await persistSettings(
          { proBenefits: { ...state.settings.proBenefits, [key]: next } },
          `${key === 'noCountdown' ? 'No-countdown' : 'Ad-free'} benefit ${next ? 'ON' : 'OFF'}`);
        if (alive()) renderPanel();
      }));

    /* Settings */
    panel.querySelector('#adm-settings-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const amounts = panel.querySelector('#sf-amounts').value
        .split(',').map((v) => num(v.trim(), NaN)).filter((v) => Number.isFinite(v) && v > 0);
      if (!amounts.length) { showToast('Enter at least one donation amount, e.g. 51, 101, 251.'); return; }
      const ok = await persistSettings({
        siteName: panel.querySelector('#sf-name').value.trim() || 'LibraVault',
        donationAmounts: amounts,
        proMonthly: Math.max(0, num(panel.querySelector('#sf-monthly').value, 0)),
        proYearly: Math.max(0, num(panel.querySelector('#sf-yearly').value, 0))
      }, 'Settings saved');
      if (ok && alive()) renderPanel();
    });
  }

  root.querySelectorAll('.adm-tab').forEach((b) =>
    b.addEventListener('click', () => { state.tab = b.dataset.tab; renderPanel(); }));
  root.querySelector('#adm-refresh')?.addEventListener('click', loadAll);

  loadAll();
}
