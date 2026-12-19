/**
 * Admin Dashboard (/admin) — site mode, users, products, blog, donations,
 * settings. All persistence goes through js/services/dataService.js
 * (Firebase when configured, local demo data otherwise).
 *
 * Coordinator wiring: import { renderAdminPage } and route /admin here.
 * Guard: logged-out visitors get a login CTA; non-admins get access denied.
 */
import { escapeHtml, icon } from '../utils/format.js?v=20261219h';
import { updatePageSeo, SEO_PAGES, sanitizeSeoOverrides, setSeoOverrides,
  effectiveSeoTitle, SEO_TITLE_MAX, SEO_DESCRIPTION_MAX } from '../utils/seo.js?v=20261219h';
import { showToast } from '../components/ui.js?v=20261219h';
import { adminCommentsTabHtml, bindAdminCommentsTab } from '../components/commentSection.js?v=20261219h';
import { mountBackupPanel } from '../components/backupPanel.js?v=20261219h';
import { authStore } from '../store/authStore.js?v=20261219h';
import {
  isDemoMode, getSettings, saveSettings,
  listUsers, updateUser, deleteUser,
  listProducts, saveProduct, deleteProduct,
  listPosts, savePost, deletePost,
  listDonations, getStats, listDownloadEvents, clearDownloadEvents,
  listCoupons, saveCoupon, deleteCoupon, couponStatus, listReferrals
} from '../services/dataService.js?v=20261219h';
import { SAFE_MODE_DEFAULT } from '../config/siteMode.js?v=20261219h';
import {
  commerceStats, listSubscribers, removeSubscriber, listGifts, revokeGift,
  listPriceAlerts, removePriceAlert, listQuizResults
} from '../services/commerceService.js?v=20261219h';

const esc = escapeHtml;
const TABS = [
  ['overview', 'Overview', 'explore'],
  ['analytics', 'Analytics', 'wave'],
  ['mode', 'Site Mode', 'lock'],
  ['users', 'Users', 'users'],
  ['products', 'Products', 'bookmark'],
  ['blog', 'Blog', 'books'],
  ['donations', 'Donations', 'like'],
  ['payments', 'Payments', 'lock'],
  ['subscriptions', 'Subscriptions', 'bookmark'],
  ['coupons', 'Coupons', 'like'],
  ['engagement', 'Engagement', 'heart'],
  ['comments', 'Comments', 'quote'],
  ['seo', 'SEO', 'search'],
  ['backup', 'Backup', 'download'],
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
    amazonAffiliateTag: s.amazonAffiliateTag || '',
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
    referralBonusDays: s.referralBonusDays == null ? 7 : num(s.referralBonusDays, 0),
    proBenefits: { noCountdown: s.proBenefits?.noCountdown !== false,
      adFree: s.proBenefits?.adFree !== false },
    proPlansActive: { monthly: s.proPlansActive?.monthly !== false,
      yearly: s.proPlansActive?.yearly !== false },
    proMonthly: num(s.proMonthly, 149),
    proYearly: num(s.proYearly, 999),
    seoPages: sanitizeSeoOverrides(s.seoPages)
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
.adm-mini[hidden]{display:none}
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

.adm-charts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr));gap:14px}
.adm-chart{padding:16px;border-radius:16px;border:1px solid var(--card-border);background:var(--bg-surface-low);min-width:0}
.adm-chart-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px}
.adm-chart-head h3{margin:0;font-size:.98rem;color:var(--text-primary)}
.adm-chart-head b{color:var(--brand-gold);font-size:1.15rem;overflow-wrap:anywhere;text-align:right}
.adm-chart-sub{margin:2px 0 12px;color:var(--text-muted);font-size:.8rem}
.adm-bars{display:flex;align-items:flex-end;gap:4px;height:120px}
.adm-bar-col{flex:1 1 0;min-width:0;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:5px}
.adm-bar{width:100%;max-width:26px;border-radius:5px 5px 2px 2px;min-height:3px;
  background:linear-gradient(180deg,var(--brand-gold-highlight),var(--brand-gold));opacity:.55}
.adm-bar.has-real{opacity:1;box-shadow:0 0 0 1px var(--brand-gold-border)}
.adm-bar-col span{font-size:.62rem;color:var(--text-muted);line-height:1}
.adm-chart-foot{display:flex;justify-content:space-between;gap:8px;margin-top:8px;color:var(--text-muted);font-size:.72rem}
.adm-top{display:flex;flex-direction:column;gap:12px}
.adm-top-row{display:flex;align-items:center;gap:12px;min-width:0}
.adm-top-rank{flex:0 0 auto;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;
  font-size:.8rem;font-weight:800;color:var(--brand-gold);border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft)}
.adm-top-main{flex:1 1 auto;min-width:0}
.adm-top-main b{color:var(--text-primary);overflow-wrap:anywhere}
.adm-top-main a{text-decoration:none}
.adm-top-main a:hover b{color:var(--brand-gold)}
.adm-top-bar{height:7px;border-radius:99px;background:var(--pill-bg);overflow:hidden;margin-top:6px}
.adm-top-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,var(--brand-gold),var(--brand-gold-highlight))}
.adm-top-row .adm-pill{margin-top:0;flex:0 0 auto}
.adm-seo-chips{display:flex;gap:8px;overflow-x:auto;padding:4px 2px 12px;scrollbar-width:none;
  -webkit-overflow-scrolling:touch}
.adm-seo-chips::-webkit-scrollbar{display:none}
.adm-seo-chip{flex:0 0 auto;display:inline-flex;align-items:center;gap:7px;min-height:44px;padding:9px 15px;
  border-radius:999px;cursor:pointer;border:1px solid var(--card-border);background:var(--pill-bg);
  color:var(--text-secondary);font-size:.87rem;font-weight:700;white-space:nowrap}
.adm-seo-chip:hover{border-color:var(--card-border-hover);color:var(--text-primary)}
.adm-seo-chip[aria-pressed="true"]{border-color:transparent;color:var(--text-inverse);
  background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold))}
.adm-seo-dot{width:8px;height:8px;border-radius:50%;background:var(--brand-emerald);flex:0 0 auto}
.adm-seo-grid{display:grid;grid-template-columns:minmax(0,1.12fr) minmax(0,.88fr);gap:20px;align-items:start}
.adm-seo-labelrow{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:6px}
.adm-seo-labelrow label{margin-bottom:0}
.adm-seo-count{flex:0 0 auto;font-size:.76rem;font-weight:800;color:var(--text-muted);
  font-variant-numeric:tabular-nums;white-space:nowrap}
.adm-seo-count.ok{color:var(--brand-emerald)}
.adm-seo-count.warn{color:var(--brand-gold)}
.adm-seo-count.over{color:var(--brand-crimson)}
.adm-seo-snip{border:1px solid var(--card-border);border-radius:16px;padding:18px;
  background:var(--bg-surface-low);min-width:0}
.adm-seo-snip .site{display:flex;align-items:center;gap:10px;min-width:0}
.adm-seo-snip .fav{flex:0 0 auto;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;
  justify-content:center;font-weight:800;font-size:.85rem;color:var(--text-inverse);
  background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold))}
.adm-seo-snip .site b{display:block;color:var(--text-primary);font-size:.9rem;line-height:1.25}
.adm-seo-snip .site span{display:block;color:var(--text-muted);font-size:.78rem;overflow-wrap:anywhere}
.adm-seo-snip .t{margin-top:12px;font-size:1.18rem;line-height:1.35;color:#8ab4f8;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
html[data-theme="light"] .adm-seo-snip .t{color:#1a0dab}
.adm-seo-snip .d{margin-top:5px;color:var(--text-secondary);font-size:.9rem;line-height:1.55;
  display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.adm-seo-path{font-family:var(--font-mono);font-size:.8rem;color:var(--brand-gold);overflow-wrap:anywhere}
@media (max-width:900px){.adm-seo-grid{grid-template-columns:minmax(0,1fr)}}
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

export function renderAdminPage({ root, query }) {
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
    tab: TABS.some(([id]) => id === query?.get('tab')) ? query.get('tab') : 'overview',
    seoKey: 'home', seoSitemaps: null, seoSitemapLoading: false,
    loading: true, loadError: '', demo: true,
    settings: readSettings(), users: [], products: [], posts: [],
    donations: [], stats: null, userQuery: '', transactions: null,
    plans: null, subscriptions: null, editingPlanId: '',
    coupons: [], referrals: [], editingCouponId: '',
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
      const ds = await import('../services/dataService.js?v=20261219h');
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
      const [cpns, refs] = await Promise.allSettled([listCoupons(), listReferrals()]);
      if (cpns.status === 'fulfilled' && Array.isArray(cpns.value)) state.coupons = cpns.value;
      if (refs.status === 'fulfilled' && Array.isArray(refs.value)) state.referrals = refs.value;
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
        <button type="button" class="adm-btn" data-goto="analytics">${icon('wave', 15)} Analytics</button>
        <button type="button" class="adm-btn gold" data-goto="mode">${icon('lock', 15)} Site Mode</button>
        <button type="button" class="adm-btn" data-goto="users">${icon('users', 15)} Manage users</button>
        <button type="button" class="adm-btn" data-goto="products">${icon('bookmark', 15)} Add a product</button>
        <button type="button" class="adm-btn" data-goto="blog">${icon('books', 15)} Write a blog post</button>
        <button type="button" class="adm-btn" data-goto="coupons">${icon('like', 15)} Coupons &amp; referrals</button>
        <button type="button" class="adm-btn" data-goto="seo">${icon('search', 15)} SEO titles</button>
        <button type="button" class="adm-btn" data-goto="backup">${icon('download', 15)} Backup &amp; restore</button>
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
      <p class="sub" style="margin-top:14px">${SAFE_MODE_DEFAULT
        ? '<b>Safe Mode is forced ON site-wide by the deployed switch</b> '
          + '(<code>SAFE_MODE_DEFAULT</code> in <code>js/config/siteMode.js</code> + '
          + '<code>functions/_safeMode.js</code>). This toggle cannot turn it off — '
          + 'set both constants back to <code>false</code> and deploy to return to Full Mode.'
        : state.demo
          ? '<b>Scope of this toggle:</b> Firebase is not connected yet, so this switch is '
            + 'saved <b>only in this browser</b> — other visitors still see Full Mode. '
            + 'To turn Safe Mode on for <b>everyone</b> (e.g. for AdSense review), set '
            + '<code>SAFE_MODE_DEFAULT = true</code> in <code>js/config/siteMode.js</code> and '
            + '<code>SAFE_MODE_SERVER_DEFAULT = true</code> in <code>functions/_safeMode.js</code>, '
            + 'then deploy. Connecting Firebase also makes this toggle global.'
          : '<b>Scope of this toggle:</b> Firebase is connected, so this switch applies to '
            + 'all visitors. The download proxy and item sitemap follow it once the '
            + '<code>FIREBASE_PROJECT_ID</code> / <code>FIREBASE_API_KEY</code> env vars are set '
            + 'in Cloudflare Pages (see <code>functions/_safeMode.js</code>).'}</p>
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

  function viewCoupons() {
    const s = state.settings;
    const editing = state.coupons.find((c) => idOf(c) === state.editingCouponId) || {};
    const toDateInput = (ms) => {
      if (!ms) return '';
      const d = new Date(Number(ms));
      if (Number.isNaN(d.getTime())) return '';
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    const statusPill = (c) => {
      const st = couponStatus(c);
      return st === 'active' ? '<span class="adm-pill on">Active</span>'
        : st === 'expired' ? '<span class="adm-pill warn">Expired</span>'
        : st === 'exhausted' ? '<span class="adm-pill warn">Usage limit reached</span>'
        : '<span class="adm-pill off">Inactive</span>';
    };
    const discountLabel = (c) => c.type === 'flat' ? `${money(c.value)} off` : `${num(c.value)}% off`;
    const rows = state.coupons.length ? `<div class="adm-table-wrap"><table class="adm-table">
      <thead><tr><th>Code</th><th>Discount</th><th>Expiry</th><th>Usage</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody>${state.coupons.map((c) => `<tr>
        <td data-label="Code"><span class="cell"><b>${esc(c.code)}</b></span></td>
        <td data-label="Discount"><span class="cell">${esc(discountLabel(c))}</span></td>
        <td data-label="Expiry"><span class="cell">${c.expiresAt ? fmtDate(c.expiresAt) : 'No expiry'}</span></td>
        <td data-label="Usage"><span class="cell">${num(c.usedCount)} used${c.usageLimit ? ` / ${num(c.usageLimit)} limit` : ' • unlimited'}</span></td>
        <td data-label="Status"><span class="cell">${statusPill(c)}</span></td>
        <td data-label="Actions"><span class="cell">
          <button type="button" class="adm-switch sm" data-coupon-active="${esc(idOf(c))}" role="switch"
            aria-checked="${c.active !== false}" aria-label="Coupon ${esc(c.code)} active"></button>
          <button type="button" class="adm-mini" data-coupon-edit="${esc(idOf(c))}">Edit</button>
          <button type="button" class="adm-mini danger" data-coupon-del="${esc(idOf(c))}">Delete</button>
        </span></td></tr>`).join('')}</tbody></table></div>`
      : `<div class="adm-empty"><b>No coupons yet.</b><br/>Create your first coupon with the form above —
         it will work at Pro, product and donation checkout right away.</div>`;

    const userName = (id, email) =>
      state.users.find((u) => idOf(u) === String(id || ''))?.name || email || 'Reader';
    const bonusGranted = state.referrals.reduce(
      (sum, r) => sum + (r.status === 'rewarded' ? num(r.bonusDays) * 2 : 0), 0);
    const refRows = state.referrals.length ? `<div class="adm-table-wrap"><table class="adm-table">
      <thead><tr><th>Referrer</th><th>Invited</th><th>Code</th><th>Bonus</th><th>Date</th></tr></thead>
      <tbody>${state.referrals.map((r) => `<tr>
        <td data-label="Referrer"><span class="cell"><b>${esc(userName(r.referrerId, r.referrerEmail))}</b>
          ${r.referrerEmail ? `<br/>${esc(r.referrerEmail)}` : ''}</span></td>
        <td data-label="Invited"><span class="cell"><b>${esc(r.referredName || 'New reader')}</b>
          ${r.referredEmail ? `<br/>${esc(r.referredEmail)}` : ''}</span></td>
        <td data-label="Code"><span class="cell">${esc(r.code || '—')}</span></td>
        <td data-label="Bonus"><span class="cell">${r.status === 'rewarded'
          ? `+${num(r.bonusDays)} Pro days each` : 'Recorded (bonus off)'}</span></td>
        <td data-label="Date"><span class="cell">${fmtDate(r.createdAt)}</span></td>
      </tr>`).join('')}</tbody></table></div>`
      : `<div class="adm-empty"><b>No referrals yet.</b><br/>Every user has a referral link on their
         dashboard (<b>/signup?ref=CODE</b>) — signups through it will be listed here.</div>`;

    return `${demoBanner()}${errorBanner()}
    <section class="adm-card"><h2><span class="ic">${icon('like', 19)}</span>Coupon codes
      <span class="adm-pill on">${state.coupons.filter((c) => couponStatus(c) === 'active').length} active</span>
      <span class="adm-pill">${state.coupons.length} total</span></h2>
      <p class="sub">Discount codes for Pro, product and donation checkout. The discount is
      re-checked at payment time, shown in the checkout total, and recorded on the transaction.</p>
      <form class="adm-form" id="adm-coupon-form">
        <div class="adm-field"><label for="cp-code">Code *</label>
          <input id="cp-code" required maxlength="24" placeholder="e.g. WELCOME10"
            autocomplete="off" spellcheck="false" style="text-transform:uppercase"
            value="${esc(editing.code || '')}" />
          <div class="hint">3–24 letters, numbers or dashes. Case-insensitive at checkout.</div></div>
        <div class="adm-field"><label for="cp-type">Discount type</label>
          <select id="cp-type">
            <option value="percent" ${editing.type !== 'flat' ? 'selected' : ''}>Percent (%)</option>
            <option value="flat" ${editing.type === 'flat' ? 'selected' : ''}>Flat amount (${esc(s.currency)})</option>
          </select></div>
        <div class="adm-field"><label for="cp-value">Value *</label>
          <input id="cp-value" type="number" min="0" step="any" required placeholder="10"
            value="${esc(editing.value ?? '')}" />
          <div class="hint">Percent: 1–100. Flat: amount off, e.g. 50.</div></div>
        <div class="adm-field"><label for="cp-expiry">Expiry date (optional)</label>
          <input id="cp-expiry" type="date" value="${esc(toDateInput(editing.expiresAt))}" />
          <div class="hint">Blank = never expires. The code stops working after this date.</div></div>
        <div class="adm-field"><label for="cp-limit">Usage limit (optional)</label>
          <input id="cp-limit" type="number" min="1" step="1" placeholder="Unlimited"
            value="${esc(editing.usageLimit ?? '')}" />
          <div class="hint">Blank = unlimited redemptions.</div></div>
        <div class="adm-field"><label for="cp-active">Status</label>
          <select id="cp-active">
            <option value="1" ${editing.active !== false ? 'selected' : ''}>Active — usable at checkout</option>
            <option value="0" ${editing.active === false ? 'selected' : ''}>Inactive — hidden from checkout</option>
          </select></div>
        <div class="adm-form-actions full">
          <button type="submit" class="adm-btn gold">${state.editingCouponId ? 'Save coupon' : 'Add coupon'}</button>
          ${state.editingCouponId ? '<button type="button" class="adm-btn" id="cp-cancel">Cancel editing</button>' : ''}
        </div></form>
      ${rows}</section>
    <section class="adm-card"><h2><span class="ic">${icon('users', 19)}</span>Referrals
      <span class="adm-pill">${state.referrals.length} signups</span>
      <span class="adm-pill on">${bonusGranted} bonus Pro days granted</span></h2>
      <p class="sub">Every user shares <b>/signup?ref=CODE</b> from their dashboard. A signup through
      that link grants bonus Pro days to <b>both</b> the new user and the referrer.
      Self-referral is rejected automatically.</p>
      <form class="adm-form" id="adm-referral-form">
        <div class="adm-field"><label for="rf-days">Referral bonus (Pro days, each side)</label>
          <input id="rf-days" type="number" min="0" step="1" value="${esc(s.referralBonusDays)}" />
          <div class="hint">0 = referrals are recorded but no Pro bonus is granted.</div></div>
        <div class="adm-form-actions" style="align-items:flex-end">
          <button type="submit" class="adm-btn gold">Save referral bonus</button></div>
      </form>
      ${refRows}</section>`;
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
        <div class="adm-field full"><label for="sf-amazon-tag">Amazon affiliate tag</label>
          <input id="sf-amazon-tag" maxlength="64" placeholder="e.g. yourtag-21" autocomplete="off" spellcheck="false" value="${esc(s.amazonAffiliateTag)}" />
          <div class="hint">Your Amazon Associates tracking ID, added to the “Buy on Amazon” button on book/item pages.
          Leave empty to show a plain Amazon search link with no affiliate tag.</div></div>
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

  function analyticsSeries() {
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

  function viewAnalytics() {
    const { days, events } = analyticsSeries();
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


  /* ---------- SEO tab ---------- */
  const seoCountClass = (kind, len) => kind === 'title'
    ? (len >= 30 && len <= 60 ? 'ok' : len <= 70 ? 'warn' : 'over')
    : (len >= 120 && len <= 160 ? 'ok' : len <= 180 ? 'warn' : 'over');
  const seoPage = () => SEO_PAGES.find((x) => x.key === state.seoKey) || SEO_PAGES[0];
  const seoResolved = (page) => {
    const entry = state.settings.seoPages[page.key] || {};
    return { title: entry.title || page.title,
      description: entry.description || page.description,
      customized: Boolean(entry.title || entry.description) };
  };

  function viewSeo() {
    const page = seoPage();
    const cur = seoResolved(page);
    const customCount = Object.keys(state.settings.seoPages).length;
    const crumb = page.path === '/' ? 'ebookmela.co.in'
      : `ebookmela.co.in › ${page.path.slice(1)}`;
    const sm = state.seoSitemaps;
    const smRow = (id, name, href, note) => `
      <div class="adm-method"><div><b>${name}</b>
        <p id="adm-seo-${id}-note">${note}</p></div>
        <span style="display:inline-flex;gap:8px;align-items:center;flex-wrap:wrap">
          <span class="adm-pill" id="adm-seo-${id}-pill" style="margin-top:0">${sm ? '' : 'Checking…'}</span>
          <a class="adm-mini" id="adm-seo-${id}-link" href="${href}" target="_blank" rel="noopener"
            ${sm && !sm[id].ok ? 'hidden' : ''}>Open ${icon('external', 13)}</a>
        </span></div>`;
    return `${demoBanner()}${errorBanner()}
    <section class="adm-card"><h2><span class="ic">${icon('search', 19)}</span>Page titles &amp; descriptions
      <span class="adm-pill ${customCount ? 'on' : ''}" style="margin-top:0">${customCount} customised</span></h2>
      <p class="sub">Edit the Google title and description for each main page. Changes apply on the
      site immediately (browser tab, meta description and social-share tags) and search engines pick
      them up on their next crawl. Book, film and blog-post pages keep their own item titles.
      ${state.demo ? 'In demo mode edits are saved in this browser only — connect Firebase (Settings tab) to publish them for every visitor.'
        : 'Edits are saved in Firebase and apply for every visitor.'}
      A green dot marks pages you have customised.</p>
      <div class="adm-seo-chips" role="group" aria-label="Choose a page to edit">
        ${SEO_PAGES.map((x) => `<button type="button" class="adm-seo-chip" data-seo-key="${x.key}"
          aria-pressed="${x.key === page.key}" title="${esc(x.path)}">${state.settings.seoPages[x.key]
            ? '<span class="adm-seo-dot" aria-label="customised"></span>' : ''}${esc(x.label)}</button>`).join('')}
      </div>
      <div class="adm-seo-grid">
        <form id="adm-seo-form">
          <p style="margin:0 0 14px"><b style="color:var(--text-primary)">${esc(page.label)}</b>
            <span class="adm-seo-path">${esc(page.path)}</span>
            ${cur.customized ? '<span class="adm-pill on" style="margin:0 0 0 6px">Customised</span>'
              : '<span class="adm-pill" style="margin:0 0 0 6px">Default</span>'}</p>
          <div class="adm-field" style="margin-bottom:14px">
            <div class="adm-seo-labelrow"><label for="adm-seo-title">Title</label>
              <span class="adm-seo-count ${seoCountClass('title', effectiveSeoTitle(cur.title).length)}"
                id="adm-seo-title-count">${effectiveSeoTitle(cur.title).length} / 60 ideal</span></div>
            <input id="adm-seo-title" maxlength="${SEO_TITLE_MAX}" value="${esc(cur.title)}"
              autocomplete="off" />
            <div class="hint">Aim for 50–60 characters. “| LibraVault” is added automatically if you leave it out.</div>
          </div>
          <div class="adm-field" style="margin-bottom:16px">
            <div class="adm-seo-labelrow"><label for="adm-seo-desc">Description</label>
              <span class="adm-seo-count ${seoCountClass('desc', cur.description.length)}"
                id="adm-seo-desc-count">${cur.description.length} / 160 ideal</span></div>
            <textarea id="adm-seo-desc" maxlength="${SEO_DESCRIPTION_MAX}" rows="4">${esc(cur.description)}</textarea>
            <div class="hint">Aim for 150–160 characters — anything past 160 is cut off in the meta tag.</div>
          </div>
          <div class="adm-form-actions">
            <button type="submit" class="adm-btn gold">${icon('check', 15)} Save SEO for ${esc(page.label)}</button>
            ${cur.customized ? `<button type="button" class="adm-btn danger" id="adm-seo-reset">Reset to default</button>` : ''}
            <a class="adm-btn" href="${esc(page.path)}" target="_blank" rel="noopener">Open page ${icon('external', 14)}</a>
          </div>
        </form>
        <div>
          <p style="margin:0 0 10px;color:var(--text-muted);font-size:.82rem;font-weight:700;
            letter-spacing:.06em;text-transform:uppercase">Google preview</p>
          <div class="adm-seo-snip" aria-label="Search result preview">
            <div class="site"><span class="fav" aria-hidden="true">L</span>
              <div><b>LibraVault</b><span>${esc(crumb)}</span></div></div>
            <div class="t" id="adm-seo-prev-title">${esc(effectiveSeoTitle(cur.title))}</div>
            <div class="d" id="adm-seo-prev-desc">${esc(cur.description)}</div>
          </div>
          <p class="hint" style="margin-top:10px;color:var(--text-muted);font-size:.8rem;line-height:1.55">
            Preview only — Google may rewrite titles/descriptions to match a search.
            Default title: “${esc(page.title)}”</p>
          ${customCount ? `<div class="adm-form-actions" style="margin-top:12px">
            <button type="button" class="adm-btn danger" id="adm-seo-reset-all">
              Reset all ${customCount} customised page${customCount === 1 ? '' : 's'}</button></div>` : ''}
        </div>
      </div>
    </section>
    <section class="adm-card"><h2><span class="ic">${icon('files', 19)}</span>Sitemaps &amp; robots</h2>
      <p class="sub">The files search engines use to discover LibraVault. Submit both sitemaps in
      Google Search Console after publishing.</p>
      ${smRow('main', 'Main sitemap — /sitemap.xml', '/sitemap.xml',
        'Every main page (home, hubs, blog, shop, legal pages).')}
      ${smRow('items', 'Item sitemap — /sitemap-items.xml', '/sitemap-items.xml',
        'Individual book / film / audio item pages, so they can rank directly.')}
      ${smRow('robots', 'Robots rules — /robots.txt', '/robots.txt',
        'Crawler rules; it already points crawlers at both sitemaps above.')}
    </section>`;
  }


  /* Engagement: wishlist / price alerts / Gift Pro / newsletter / quiz.
     Demo/local-first records from commerceService (this device) until
     Firebase + a mail service are connected. */
  function viewEngagement() {
    const st = commerceStats();
    const subs = listSubscribers();
    const gifts = listGifts();
    const alerts = listPriceAlerts();
    const quiz = listQuizResults().slice(0, 20);
    const cards = [
      ['mail', st.subscribers, `Newsletter subscribers${st.unsubscribed ? ` (${st.unsubscribed} unsubscribed)` : ''}`],
      ['gift', st.activeGifts, `Active gift codes (${st.redeemedGifts} redeemed)`],
      ['bell', st.activeAlerts, `Watching price alerts (${st.triggeredAlerts} triggered)`],
      ['heart', st.wishlistItems, 'Wishlisted products (this device)'],
      ['trophy', st.quizPlays, 'Daily quiz plays (this device)']
    ];
    const table = (head, rows, empty) => rows.length
      ? `<div class="adm-table-wrap"><table class="adm-table">
          <thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
          <tbody>${rows.join('')}</tbody></table></div>`
      : `<div class="adm-empty">${empty}</div>`;
    return `${demoBanner()}${errorBanner()}
    <div class="adm-stats">${cards.map(([ic, n, l]) => `
      <div class="adm-stat"><div class="n">${esc(n)}</div>
      <div class="l"><span class="ic">${icon(ic, 15)}</span>${esc(l)}</div></div>`).join('')}</div>

    <section class="adm-card"><h2><span class="ic">${icon('mail', 19)}</span>Newsletter — The Vault Letter
      <span class="adm-pill on">${st.subscribers} active</span></h2>
      <p class="sub">Demo subscriber list stored on this device (footer, blog, donate, redeem signups).
        Export before connecting a mail service; sending itself needs that service.</p>
      ${subs.length ? `<div style="display:flex;gap:9px;flex-wrap:wrap;margin-bottom:6px">
        <button type="button" class="adm-btn" id="adm-eng-export">${icon('download', 15)} Export subscribers CSV</button>
        <a class="adm-btn" href="/blog" data-nav>View signup on blog</a></div>` : ''}
      ${table(['Email', 'Source', 'Status', 'Since', 'Action'], subs.map((x) => `<tr>
        <td data-label="Email"><span class="cell"><b>${esc(x.email)}</b></span></td>
        <td data-label="Source"><span class="cell">${esc(x.source || 'footer')}</span></td>
        <td data-label="Status"><span class="cell">${x.status === 'active' ? 'Active' : 'Unsubscribed'}</span></td>
        <td data-label="Since"><span class="cell">${fmtDate(x.createdAt)}</span></td>
        <td data-label="Action"><span class="cell">
          <button type="button" class="adm-btn danger" data-eng-remove-sub="${esc(x.id)}">Remove</button></span></td>
      </tr>`), '<b>No subscribers yet.</b><br/>Signups from the footer, blog and donate pages will appear here.')}
    </section>

    <section class="adm-card"><h2><span class="ic">${icon('gift', 19)}</span>Gift Pro codes
      <span class="adm-pill on">${st.activeGifts} active</span></h2>
      <p class="sub">Codes minted at gift checkout (/pro, /redeem). Redeeming adds the plan days to the
        recipient account. Revoke an active code to cancel it before use.</p>
      ${table(['Code', 'Recipient', 'Plan', 'Amount', 'Status', 'Action'], gifts.map((g) => `<tr>
        <td data-label="Code"><span class="cell"><b>${esc(g.code)}</b><br/>${fmtDate(g.createdAt)} · ${esc(g.mode || 'demo')}</span></td>
        <td data-label="Recipient"><span class="cell"><b>${esc(g.recipientName || '—')}</b><br/>${esc(g.recipientEmail)}</span></td>
        <td data-label="Plan"><span class="cell">${esc(g.planName)} · ${g.days} days</span></td>
        <td data-label="Amount"><span class="cell">${money(g.amount)}</span></td>
        <td data-label="Status"><span class="cell">${esc(g.status)}${g.redeemedAt ? `<br/>${fmtDate(g.redeemedAt)}` : ''}</span></td>
        <td data-label="Action"><span class="cell">${g.status === 'active'
          ? `<button type="button" class="adm-btn danger" data-eng-revoke-gift="${esc(g.id)}">Revoke</button>` : '—'}</span></td>
      </tr>`), '<b>No gifts yet.</b><br/>When someone gifts Pro, the code and recipient will be listed here.')}
    </section>

    <section class="adm-card"><h2><span class="ic">${icon('bell', 19)}</span>Price alerts
      <span class="adm-pill on">${st.activeAlerts} watching</span></h2>
      <p class="sub">Product price-drop signups. In demo mode a simulated drop triggers them;
        live alerts need a mail service to actually send.</p>
      ${table(['Product', 'Email', 'Target', 'Status', 'Action'], alerts.map((a) => `<tr>
        <td data-label="Product"><span class="cell"><b>${esc(a.productName)}</b></span></td>
        <td data-label="Email"><span class="cell">${esc(a.email)}</span></td>
        <td data-label="Target"><span class="cell">${money(a.targetPrice)}</span></td>
        <td data-label="Status"><span class="cell">${a.status === 'triggered'
          ? `Triggered at ${money(a.notifiedPrice)}` : 'Watching'}</span></td>
        <td data-label="Action"><span class="cell">
          <button type="button" class="adm-btn danger" data-eng-remove-alert="${esc(a.id)}">Remove</button></span></td>
      </tr>`), '<b>No price alerts yet.</b><br/>Alerts set on product pages will appear here.')}
    </section>

    <section class="adm-card"><h2><span class="ic">${icon('trophy', 19)}</span>Recent daily-quiz plays</h2>
      <p class="sub">Latest results on this device. Points feed the leaderboard as each reader’s best score of the day.</p>
      ${table(['Reader', 'Date', 'Score', 'Points'], quiz.map((q) => `<tr>
        <td data-label="Reader"><span class="cell"><b>${esc(q.name || q.userId)}</b></span></td>
        <td data-label="Date"><span class="cell">${esc(q.date)}</span></td>
        <td data-label="Score"><span class="cell">${q.correct}/${q.total} correct</span></td>
        <td data-label="Points"><span class="cell"><b>${q.points} pts</b></span></td>
      </tr>`), '<b>No quiz plays yet.</b><br/>Results from <a href="/quiz" data-nav style="color:var(--brand-gold);font-weight:700">/quiz</a> will appear here.')}
    </section>`;
  }

  /* Backup tab (component: js/components/backupPanel.js) — slot only;
     bindPanel mounts it so it can own its file/preview state. */
  function viewBackup() {
    return `${demoBanner()}${errorBanner()}<div id="adm-backup-slot" style="margin-top:18px"></div>`;
  }

  const VIEWS = { overview: viewOverview, analytics: viewAnalytics, mode: viewMode, users: viewUsers,
    products: viewProducts, blog: viewBlog, donations: viewDonations,
    payments: viewPayments, subscriptions: viewSubscriptions, coupons: viewCoupons,
    engagement: viewEngagement, comments: adminCommentsTabHtml,
    seo: viewSeo, backup: viewBackup, settings: viewSettings };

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


  /* SEO tab: live sitemap/robots status. Counts <url> entries; a host SPA
     fallback returning index.html for a missing file counts as not found,
     so the tab never links to a dead end. DOM is patched in place (no
     re-render) so unsaved SEO edits in the form are never wiped. */
  function paintSeoSitemaps() {
    const sm = state.seoSitemaps;
    if (!sm) return;
    const paint = (id, pillText, pillClass, note) => {
      const pill = panel.querySelector(`#adm-seo-${id}-pill`);
      if (!pill) return;
      pill.textContent = pillText;
      pill.className = `adm-pill ${pillClass}`;
      pill.style.marginTop = '0';
      const noteEl = panel.querySelector(`#adm-seo-${id}-note`);
      if (noteEl && note) noteEl.textContent = note;
      const link = panel.querySelector(`#adm-seo-${id}-link`);
      if (link) link.hidden = !sm[id].ok;
    };
    paint('main', sm.main.ok ? `${sm.main.count} URLs` : 'Not found',
      sm.main.ok ? 'on' : 'off',
      sm.main.ok ? `Live — ${sm.main.count} main-page URLs listed for search engines.`
        : 'sitemap.xml is missing — search engines have no page list. Regenerate and redeploy it.');
    paint('items', sm.items.ok ? `${sm.items.count} item URLs` : 'Not generated yet',
      sm.items.ok ? 'on' : 'warn',
      sm.items.ok ? `Live — ${sm.items.count} individual item URLs listed, so books/films can rank directly.`
        : 'sitemap-items.xml is not on the site yet, but robots.txt already references it — generate it before submitting to Search Console (or remove that robots line until it exists).');
    paint('robots', sm.robots.ok ? 'Live' : 'Not found',
      sm.robots.ok ? 'on' : 'off',
      sm.robots.ok ? 'Live — crawlers are pointed at the sitemaps above.'
        : 'robots.txt is missing — crawlers get no sitemap pointers. Restore it on deploy.');
  }
  async function loadSeoSitemaps() {
    if (state.seoSitemaps) { paintSeoSitemaps(); return; }
    if (state.seoSitemapLoading) return;
    state.seoSitemapLoading = true;
    const get = async (path) => {
      try {
        const r = await fetch(path, { cache: 'no-store' });
        if (!r.ok) return { ok: false, count: 0 };
        return { ok: true, text: await r.text() };
      } catch { return { ok: false, count: 0 }; }
    };
    const xml = (r) => {
      const isXml = r.ok && /<(urlset|sitemapindex)[\s>]/.test(r.text || '');
      return { ok: isXml,
        count: isXml ? ((r.text.match(/<url>/g) || []).length
          + (r.text.match(/<sitemap>/g) || []).length) : 0 };
    };
    const [main, items, robots] = await Promise.all([
      get('/sitemap.xml'), get('/sitemap-items.xml'), get('/robots.txt')]);
    state.seoSitemaps = {
      main: xml(main), items: xml(items),
      robots: { ok: Boolean(robots.ok && /user-agent/i.test(robots.text || '')), count: 0 }
    };
    state.seoSitemapLoading = false;
    if (alive() && state.tab === 'seo') paintSeoSitemaps();
  }

  function bindPanel() {
    panel.querySelector('[data-retry]')?.addEventListener('click', loadAll);
    /* Comments moderation tab (component: js/components/commentSection.js) */
    bindAdminCommentsTab(panel, { confirmBox, rerender: renderPanel });
    /* Backup tab (component: js/components/backupPanel.js) */
    const backupSlot = panel.querySelector('#adm-backup-slot');
    if (backupSlot) mountBackupPanel(backupSlot, { demo: state.demo, currentUser: me, confirm: confirmBox });

    /* Engagement tab actions */
    panel.querySelectorAll('[data-eng-remove-sub]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        if (!await confirmBox('Remove subscriber?', 'This deletes the signup record on this device.', 'Remove')) return;
        removeSubscriber(btn.dataset.engRemoveSub);
        showToast('Subscriber removed');
        if (alive()) renderPanel();
      }));
    panel.querySelectorAll('[data-eng-revoke-gift]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        if (!await confirmBox('Revoke gift code?', 'The recipient will no longer be able to redeem it.', 'Revoke')) return;
        revokeGift(btn.dataset.engRevokeGift);
        showToast('Gift code revoked');
        if (alive()) renderPanel();
      }));
    panel.querySelectorAll('[data-eng-remove-alert]').forEach((btn) =>
      btn.addEventListener('click', () => {
        removePriceAlert(btn.dataset.engRemoveAlert);
        showToast('Price alert removed');
        if (alive()) renderPanel();
      }));
    panel.querySelector('#adm-eng-export')?.addEventListener('click', () => {
      const rows = [['email', 'source', 'status', 'createdAt'],
        ...listSubscribers().map((x) => [x.email, x.source || '', x.status,
          new Date(x.createdAt || 0).toISOString()])];
      const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url; a.download = 'libravault-subscribers.csv'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      showToast('Subscribers CSV downloaded');
    });
    panel.querySelectorAll('[data-goto]').forEach((b) =>
      b.addEventListener('click', () => goto(b.dataset.goto)));
    panel.querySelector('#adm-analytics-clear')?.addEventListener('click', async () => {
      const ok = await confirmBox('Clear local download events?',
        'This forgets the real download events recorded on this browser. Demo chart data is not affected.',
        'Clear events');
      if (!ok) return;
      clearDownloadEvents();
      showToast('Local download events cleared');
      if (alive()) renderPanel();
    });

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

    /* Coupons & referrals */
    async function refreshCoupons() {
      const [cpns, refs] = await Promise.allSettled([listCoupons(), listReferrals()]);
      if (cpns.status === 'fulfilled' && Array.isArray(cpns.value)) state.coupons = cpns.value;
      if (refs.status === 'fulfilled' && Array.isArray(refs.value)) state.referrals = refs.value;
    }
    panel.querySelector('#adm-coupon-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = panel.querySelector('#cp-code').value.trim().toUpperCase();
      const type = panel.querySelector('#cp-type').value === 'flat' ? 'flat' : 'percent';
      const value = num(panel.querySelector('#cp-value').value, NaN);
      const expiryRaw = panel.querySelector('#cp-expiry').value;
      // End of the chosen day, local time — the code works through it.
      const expiresAt = expiryRaw ? new Date(`${expiryRaw}T23:59:59`).getTime() : null;
      const limitRaw = panel.querySelector('#cp-limit').value.trim();
      const usageLimit = limitRaw === '' ? null : num(limitRaw, NaN);
      const active = panel.querySelector('#cp-active').value === '1';
      if (!code) { showToast('Enter a coupon code, e.g. WELCOME10.'); return; }
      if (!Number.isFinite(value) || value <= 0) { showToast('Discount value must be greater than zero.'); return; }
      if (type === 'percent' && value > 100) { showToast('Percent discount cannot be more than 100%.'); return; }
      if (usageLimit !== null && (!Number.isFinite(usageLimit) || usageLimit < 1)) {
        showToast('Usage limit must be 1 or more, or blank for unlimited.'); return;
      }
      const btn = e.target.querySelector('[type="submit"]'); btn.disabled = true;
      try {
        const editing = state.coupons.find((c) => idOf(c) === state.editingCouponId);
        await saveCoupon({
          ...(state.editingCouponId ? { id: state.editingCouponId } : {}),
          code, type, value, expiresAt, usageLimit, active,
          usedCount: editing?.usedCount || 0
        });
        showToast(state.editingCouponId ? `Coupon ${code} updated` : `Coupon ${code} added — live at checkout`);
        state.editingCouponId = '';
        await refreshCoupons();
      } catch (err) { showToast(err?.message || 'Could not save this coupon.'); }
      if (alive()) renderPanel();
    });
    panel.querySelector('#cp-cancel')?.addEventListener('click', () => {
      state.editingCouponId = ''; renderPanel();
    });
    panel.querySelectorAll('[data-coupon-edit]').forEach((btn) =>
      btn.addEventListener('click', () => {
        state.editingCouponId = btn.dataset.couponEdit; renderPanel();
        panel.querySelector('#cp-code')?.focus();
        panel.scrollIntoView({ block: 'start' });
      }));
    panel.querySelectorAll('[data-coupon-active]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const coupon = state.coupons.find((c) => idOf(c) === btn.dataset.couponActive);
        if (!coupon) return;
        btn.disabled = true;
        try {
          await saveCoupon({ ...coupon, active: coupon.active === false });
          showToast(`Coupon ${coupon.code} ${coupon.active === false ? 'activated' : 'deactivated'}`);
          await refreshCoupons();
        } catch (err) { showToast(err?.message || 'Could not update this coupon.'); }
        if (alive()) renderPanel();
      }));
    panel.querySelectorAll('[data-coupon-del]').forEach((btn) =>
      btn.addEventListener('click', async () => {
        const coupon = state.coupons.find((c) => idOf(c) === btn.dataset.couponDel);
        if (!await confirmBox('Delete this coupon?',
          `“${coupon?.code || 'This coupon'}” will stop working at checkout immediately. Past transactions keep their record.`)) return;
        btn.disabled = true;
        try {
          await deleteCoupon(btn.dataset.couponDel);
          if (state.editingCouponId === btn.dataset.couponDel) state.editingCouponId = '';
          showToast('Coupon deleted');
          await refreshCoupons();
        } catch (err) { showToast(err?.message || 'Could not delete this coupon.'); }
        if (alive()) renderPanel();
      }));
    panel.querySelector('#adm-referral-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const days = Math.max(0, Math.floor(num(panel.querySelector('#rf-days').value, 0)));
      const ok = await persistSettings({ referralBonusDays: days },
        days ? `Referral bonus set to ${days} Pro days for both sides` : 'Referral bonus switched off');
      if (ok && alive()) renderPanel();
    });

    /* SEO */
    const seoTitleInput = panel.querySelector('#adm-seo-title');
    if (seoTitleInput) {
      const page = seoPage();
      const descInput = panel.querySelector('#adm-seo-desc');
      const paintSeoPreview = () => {
        const title = effectiveSeoTitle(seoTitleInput.value);
        const desc = descInput.value;
        panel.querySelector('#adm-seo-prev-title').textContent = title;
        panel.querySelector('#adm-seo-prev-desc').textContent = desc;
        const tc = panel.querySelector('#adm-seo-title-count');
        tc.textContent = `${title.length} / 60 ideal`;
        tc.className = `adm-seo-count ${seoCountClass('title', title.length)}`;
        const dc = panel.querySelector('#adm-seo-desc-count');
        dc.textContent = `${desc.length} / 160 ideal`;
        dc.className = `adm-seo-count ${seoCountClass('desc', desc.length)}`;
      };
      seoTitleInput.addEventListener('input', paintSeoPreview);
      descInput.addEventListener('input', paintSeoPreview);
      const seoDirty = () => {
        const cur = seoResolved(page);
        return seoTitleInput.value.trim() !== cur.title
          || descInput.value.trim() !== cur.description;
      };
      panel.querySelectorAll('[data-seo-key]').forEach((btn) =>
        btn.addEventListener('click', async () => {
          if (btn.dataset.seoKey === state.seoKey) return;
          if (seoDirty() && !await confirmBox('Discard unsaved SEO edits?',
            `Your changes for ${page.label} have not been saved yet. Switch pages and lose them?`,
            'Discard edits')) return;
          state.seoKey = btn.dataset.seoKey;
          if (alive()) renderPanel();
        }));
      panel.querySelector('#adm-seo-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const title = seoTitleInput.value.replace(/\s+/g, ' ').trim();
        const description = descInput.value.replace(/\s+/g, ' ').trim();
        if (!title) { showToast('Title cannot be empty — write one, or use Reset to default.'); seoTitleInput.focus(); return; }
        if (!description) { showToast('Description cannot be empty — write one, or use Reset to default.'); descInput.focus(); return; }
        const next = sanitizeSeoOverrides({
          ...state.settings.seoPages, [page.key]: { title, description } });
        const btn = e.target.querySelector('[type="submit"]'); btn.disabled = true;
        const ok = await persistSettings({ seoPages: next },
          next[page.key] ? `SEO saved for ${page.label} — live on the site now`
            : `${page.label} SEO matches the default — nothing customised`);
        if (ok) setSeoOverrides(next);
        if (alive()) renderPanel();
      });
      panel.querySelector('#adm-seo-reset')?.addEventListener('click', async (e) => {
        const resetBtn = e.currentTarget; // currentTarget is null after an await
        if (!await confirmBox(`Reset ${page.label} SEO to default?`,
          `The custom title/description for ${page.path} will be removed and the built-in default (“${page.title}”) will be used again.`,
          'Reset to default')) return;
        const next = { ...state.settings.seoPages };
        delete next[page.key];
        resetBtn.disabled = true;
        const ok = await persistSettings({ seoPages: next }, `${page.label} SEO reset to default`);
        if (ok) setSeoOverrides(next);
        if (alive()) renderPanel();
      });
      panel.querySelector('#adm-seo-reset-all')?.addEventListener('click', async (e) => {
        const resetAllBtn = e.currentTarget;
        if (!await confirmBox('Reset all customised SEO?',
          'Every page will go back to its built-in default title and description.',
          'Reset all')) return;
        resetAllBtn.disabled = true;
        const ok = await persistSettings({ seoPages: {} }, 'All SEO reset to defaults');
        if (ok) setSeoOverrides({});
        if (alive()) renderPanel();
      });
      loadSeoSitemaps();
    }

    /* Settings */
    panel.querySelector('#adm-settings-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const amounts = panel.querySelector('#sf-amounts').value
        .split(',').map((v) => num(v.trim(), NaN)).filter((v) => Number.isFinite(v) && v > 0);
      if (!amounts.length) { showToast('Enter at least one donation amount, e.g. 51, 101, 251.'); return; }
      const amazonTag = panel.querySelector('#sf-amazon-tag').value.trim();
      if (amazonTag && !/^[A-Za-z0-9._-]{1,64}$/.test(amazonTag)) {
        showToast('Amazon affiliate tag can only contain letters, numbers, dots, underscores and hyphens (e.g. yourtag-21).');
        return;
      }
      const ok = await persistSettings({
        siteName: panel.querySelector('#sf-name').value.trim() || 'LibraVault',
        amazonAffiliateTag: amazonTag,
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
