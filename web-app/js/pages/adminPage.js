/**
 * Admin Dashboard (/admin) — SHELL ONLY.
 *
 * This file owns the full-screen dashboard frame (sidebar nav, topbar,
 * guard pages), the shared admin state and data loading. Every admin
 * menu/tab lives in its own module under js/pages/admin/<tab>.js
 * (overview, analytics, mode, users, products, blog, donations, payments,
 * subscriptions, coupons, engagement, comments, seo, developer, backup,
 * settings)
 * and is loaded on demand via dynamic import when its tab is opened.
 * Shared helpers: js/pages/admin/shared.js.
 *
 * Tab module contract: export view(ctx) -> panel HTML string and
 * export bind(ctx) to wire that tab's controls. ctx carries
 * { state, me, panel, root, alive, confirmBox, persistSettings, loadAll,
 *    renderPanel, goto, refreshList, demoBanner, errorBanner, dsExtra }.
 *
 * All persistence goes through js/services/dataService.js (Firebase when
 * configured, local demo data otherwise). Guard: logged-out visitors get
 * a login CTA; non-admins get access denied.
 */
import { icon } from '../utils/format.js?v=20261219q';
import { updatePageSeo } from '../utils/seo.js?v=20261219q';
import { showToast } from '../components/ui.js?v=20261219q';
import { authStore } from '../store/authStore.js?v=20261219q';
import { avatarHtml, avatarCss } from '../components/avatar.js?v=20261219q';
import {
  isDemoMode, probeFirebaseConnection, saveSettings,
  listUsers, listProducts, listPosts, listDonations, getStats,
  listCoupons, listReferrals
} from '../services/dataService.js?v=20261219q';
import { esc, readSettings, demoBanner, errorBanner } from './admin/shared.js?v=20261219q';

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
  ['developer', 'Developer', 'software'],
  ['backup', 'Backup', 'download'],
  ['settings', 'Settings', 'settings']
];

/* One lazy loader per tab — the tab's code downloads only when opened. */
const TAB_LOADERS = {
    overview: () => import('./admin/overview.js?v=20261219q'),
    analytics: () => import('./admin/analytics.js?v=20261219q'),
    mode: () => import('./admin/mode.js?v=20261219q'),
    users: () => import('./admin/users.js?v=20261219q'),
    products: () => import('./admin/products.js?v=20261219q'),
    blog: () => import('./admin/blog.js?v=20261219q'),
    donations: () => import('./admin/donations.js?v=20261219q'),
    payments: () => import('./admin/payments.js?v=20261219q'),
    subscriptions: () => import('./admin/subscriptions.js?v=20261219q'),
    coupons: () => import('./admin/coupons.js?v=20261219q'),
    engagement: () => import('./admin/engagement.js?v=20261219q'),
    comments: () => import('./admin/comments.js?v=20261219q'),
    seo: () => import('./admin/seo.js?v=20261219q'),
    developer: () => import('./admin/developer.js?v=20261219q'),
    backup: () => import('./admin/backup.js?v=20261219q'),
    settings: () => import('./admin/settings.js?v=20261219q')
};

async function resolveDemoMode() {
  // Probe first: isDemoMode() is sync-false until the Firebase probe
  // settles, so reading it early can label demo data as LIVE.
  try { await probeFirebaseConnection(); } catch { /* fall through */ }
  try { return !!isDemoMode(); } catch { return true; }
}

const CSS = `
/* Dashboard shell sub-elements (shell/side/nav/main/topbar/content layout
   itself comes from the shared dash-* classes in css/layout.css). */
.adm-logo{display:flex;align-items:center;gap:11px;text-decoration:none;min-width:0}
.adm-logo-mark{flex:0 0 auto;width:34px;height:34px;border-radius:10px;display:flex;align-items:center;
  justify-content:center;font-weight:900;font-size:1rem;color:var(--text-inverse);
  background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold))}
.adm-logo-text{display:flex;flex-direction:column;line-height:1.15;min-width:0}
.adm-logo-text strong{color:var(--text-primary);letter-spacing:.14em;font-size:.92rem}
.adm-logo-text small{color:var(--brand-gold);font-size:.66rem;font-weight:800;
  letter-spacing:.22em;text-transform:uppercase}
/* Sidebar is menu-only; profile actions live in the topbar avatar
   dropdown (shared .dash-profile-* styles in css/layout.css). */
.lv-avatar-img{overflow:hidden;padding:0!important}.lv-avatar-img img{width:100%;height:100%;object-fit:cover;display:block;border-radius:50%}
.adm-top-avatar{width:38px;height:38px}.adm-avatar{flex:0 0 auto;width:36px;height:36px;border-radius:50%;display:flex;align-items:center;
  justify-content:center;font-weight:900;font-size:.9rem;color:var(--text-inverse);white-space:nowrap;overflow:hidden;
  background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold))}
.adm-top-title{min-width:0}
.adm-top-title h1{margin:0;font-size:clamp(1.25rem,3vw,1.7rem);color:var(--text-primary);
  display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.adm-top-title p{margin:3px 0 0;color:var(--text-muted);font-size:.87rem;overflow-wrap:anywhere}
.adm-top-actions{display:flex;flex-wrap:wrap;gap:9px;align-items:center}
.adm-top-actions .adm-pill{margin-top:0}
.adm-icon-btn{padding:9px 13px}
.dash-shell.dash-shell--guard{grid-template-columns:minmax(0,1fr)}
.adm-guard-wrap{display:flex;align-items:center;justify-content:center;min-height:70dvh;width:100%}
.adm-guard-wrap .adm-guard{margin:0;width:min(560px,100%)}
.adm-role{flex:0 0 auto;padding:1px 7px;border-radius:999px;font-size:.6rem;font-weight:800;letter-spacing:.07em;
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
.adm-panel{min-width:0}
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
  .adm-top-actions,.adm-top-actions .adm-btn{width:100%}
  .adm-top-actions .adm-icon-btn{width:auto}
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


export function renderAdminPage({ root, query, navigate }) {
  updatePageSeo({
    title: 'Admin Dashboard | LibraVault',
    description: 'LibraVault admin — site mode, users, products, blog, donations and settings.'
  });
  root.classList?.add('full-bleed'); // router clears this on the next route
  const me = authStore.currentUser();
  const guardShell = (kind) => `<style>${CSS}</style>
    <div class="dash-shell dash-shell--guard">
      <div class="dash-content adm-guard-wrap">${guardHtml(kind, me)}</div>
    </div>`;
  if (!me) { root.innerHTML = guardShell('login'); return; }
  if (me.role !== 'admin') { root.innerHTML = guardShell('denied'); return; }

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

  const initial = esc((me.name || me.email || 'A').trim().charAt(0).toUpperCase() || 'A');
  const tabLabel = (id) => TABS.find(([t]) => t === id)?.[1] || 'Admin';
  const themeIcon = () => icon(
    (document.documentElement.getAttribute('data-theme') || 'dark') === 'dark' ? 'sun' : 'moon', 16);

  root.innerHTML = `<style>${CSS}</style>
  <div class="dash-shell fade-in-up">
    <aside class="dash-side">
      <a class="dash-brand adm-logo" href="/" data-nav aria-label="LibraVault home">
        <span class="adm-logo-mark" aria-hidden="true">L</span>
        <span class="adm-logo-text"><strong>LIBRAVAULT</strong><small>Admin</small></span>
      </a>
      <nav class="dash-nav" role="tablist" aria-label="Admin sections">
        ${TABS.map(([id, label, ic]) => `<button type="button" role="tab" class="dash-nav-link${id === state.tab ? ' active' : ''}"
          id="adm-tab-${id}" data-tab="${id}" aria-controls="adm-panel"
          aria-selected="${id === state.tab}">${icon(ic, 16)}<span>${label}</span></button>`).join('')}
      </nav>
    </aside>
    <div class="dash-main">
      <header class="dash-topbar">
        <div class="adm-top-title">
          <h1 id="adm-tab-title">${esc(tabLabel(state.tab))}</h1>
          <p id="adm-mode-line">loading site status…</p>
        </div>
        <div class="adm-top-actions">
          <span class="adm-pill warn" id="adm-status-pill">Loading…</span>
          <div class="dash-profile-wrap">
            <button type="button" class="dash-profile-btn" id="adm-profile-btn"
              aria-haspopup="menu" aria-expanded="false" aria-label="Profile menu" title="Profile">
              ${avatarHtml(me, 'adm-avatar adm-top-avatar')}</button>
            <div class="dash-profile-menu" id="adm-profile-menu" role="menu" hidden>
              <div class="dash-profile-head">
                ${avatarHtml(me, 'adm-avatar')}
                <span class="dash-profile-meta"><b><span class="dash-profile-name">${esc(me.name || 'Admin')}</span><span class="adm-role">Admin</span></b>
                  <small>${esc(me.email || '')}</small></span>
              </div>
              <a class="dash-profile-item" role="menuitem" href="/dashboard" data-nav>${icon('explore', 16)}<span>My Dashboard</span></a>
              <a class="dash-profile-item" role="menuitem" href="/" data-nav>${icon('back', 16)}<span>Back to Site</span></a>
              <button type="button" class="dash-profile-item danger" role="menuitem" id="adm-logout">${icon('logout', 16)}<span>Log out</span></button>
            </div>
          </div>
          <button type="button" class="adm-btn" id="adm-refresh">${icon('loop', 15)} Refresh</button>
          <a class="adm-btn gold" href="/" data-nav>${icon('external', 15)} View site</a>
          <button type="button" class="adm-btn adm-icon-btn" id="adm-theme"
            aria-label="Toggle theme" title="Toggle theme">${themeIcon()}</button>
        </div>
      </header>
      <div class="dash-content">
        <div class="adm-panel" id="adm-panel" role="tabpanel" aria-labelledby="adm-tab-${state.tab}"></div>
      </div>
    </div>
  </div>`;

  let dsExtra = {};
  const panel = root.querySelector('#adm-panel');
  const alive = () => root.isConnected && panel.isConnected;

  /* Context handed to every tab module (js/pages/admin/<tab>.js). */
  const ctx = {
    state, me, panel, root, alive, confirmBox, persistSettings, loadAll,
    renderPanel, goto, refreshList,
    demoBanner: () => demoBanner(state),
    errorBanner: () => errorBanner(state),
    get dsExtra() { return dsExtra; }
  };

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
    const pill = root.querySelector('#adm-status-pill');
    if (pill) {
      pill.textContent = state.demo ? 'Demo mode' : 'Live • Firebase';
      pill.className = `adm-pill ${state.demo ? 'warn' : 'on'}`;
    }
  }

  async function loadAll() {
    state.loading = true; state.loadError = '';
    renderPanel();
    const [demo, users, products, posts, donations, stats] = await Promise.allSettled([
      resolveDemoMode(), listUsers(), listProducts(), listPosts(), listDonations(), getStats()
    ]);
    if (!alive()) return;
    state.demo = demo.status === 'fulfilled' ? demo.value : true;
    // Re-read after the data loads settle: a fallback discovered while
    // loading must flip the pill to DEMO, never leave it saying LIVE.
    state.demo = await resolveDemoMode();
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
      const ds = await import('../services/dataService.js?v=20261219q');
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

  /* ---------- tab rendering (dynamic import per tab) ---------- */
  const tabModules = {}; // loaded tab modules, cached for instant re-renders
  let renderSeq = 0;

  function paintTab(mod) {
    panel.innerHTML = mod.view(ctx);
    panel.querySelector('[data-retry]')?.addEventListener('click', loadAll);
    mod.bind?.(ctx);
  }

  function renderPanel() {
    if (!alive()) return;
    root.querySelectorAll('.dash-nav-link[data-tab]').forEach((b) => {
      const on = b.dataset.tab === state.tab;
      b.setAttribute('aria-selected', String(on));
      b.classList.toggle('active', on);
    });
    const title = root.querySelector('#adm-tab-title');
    if (title) title.textContent = tabLabel(state.tab);
    panel.setAttribute('aria-labelledby', `adm-tab-${state.tab}`);
    if (state.loading) {
      panel.innerHTML = `<div class="adm-loading">Loading admin data…</div>`;
      return;
    }
    const tab = state.tab;
    const cached = tabModules[tab];
    if (cached) { paintTab(cached); return; } // sync: keeps input focus logic intact
    panel.innerHTML = `<div class="adm-loading">Loading ${esc(tabLabel(tab))}…</div>`;
    const seq = ++renderSeq;
    TAB_LOADERS[tab]().then((mod) => {
      tabModules[tab] = mod;
      if (alive() && seq === renderSeq && state.tab === tab && !state.loading) paintTab(mod);
    }).catch((err) => {
      if (!alive() || seq !== renderSeq || state.tab !== tab) return;
      panel.innerHTML = `<div class="adm-banner err"><b>Could not load the ${esc(tabLabel(tab))} tab.</b>
        ${esc(err?.message || 'Check your connection, then retry.')}
        <br/><button type="button" class="adm-btn" data-retry>Retry loading</button></div>`;
      panel.querySelector('[data-retry]')?.addEventListener('click', () => renderPanel());
    });
  }
  function goto(tab) {
    state.tab = tab; renderPanel();
    root.querySelector('.dash-content')?.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function refreshList(key, loader) {
    try { const v = await loader(); if (Array.isArray(v)) state[key] = v; } catch { /* keep current */ }
  }

  const navLinks = [...root.querySelectorAll('.dash-nav-link[data-tab]')];
  navLinks.forEach((b) =>
    b.addEventListener('click', () => { state.tab = b.dataset.tab; renderPanel(); }));
  root.querySelector('.dash-nav')?.addEventListener('keydown', (e) => {
    const i = navLinks.indexOf(document.activeElement);
    if (i < 0) return;
    const next = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1,
      Home: 0, End: navLinks.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const btn = navLinks[(next + navLinks.length) % navLinks.length];
    btn.focus(); state.tab = btn.dataset.tab; renderPanel();
  });
  root.querySelector('#adm-refresh')?.addEventListener('click', loadAll);
  root.querySelector('#adm-theme')?.addEventListener('click', (e) => {
    const globalToggle = document.getElementById('theme-toggle-btn');
    if (globalToggle) globalToggle.click(); // keeps app shell theme state in sync
    else {
      const now = (document.documentElement.getAttribute('data-theme') || 'dark') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', now);
      try { localStorage.setItem('libravault_theme_mode', now); } catch { /* private mode */ }
    }
    e.currentTarget.innerHTML = themeIcon();
  });
  const profileBtn = root.querySelector('#adm-profile-btn');
  const profileMenu = root.querySelector('#adm-profile-menu');
  const setProfileOpen = (open) => {
    if (!profileMenu || !profileBtn) return;
    profileMenu.hidden = !open;
    profileBtn.setAttribute('aria-expanded', String(open));
  };
  profileBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    setProfileOpen(profileMenu.hidden);
  });
  profileMenu?.addEventListener('click', (e) => e.stopPropagation());
  document.addEventListener('click', () => setProfileOpen(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && profileMenu && !profileMenu.hidden) {
      setProfileOpen(false); profileBtn?.focus();
    }
  });
  root.querySelector('#adm-logout')?.addEventListener('click', () => {
    authStore.logout();
    showToast('Logged out of your admin account');
    if (navigate) navigate('/'); else window.location.assign('/');
  });

  loadAll();
}
