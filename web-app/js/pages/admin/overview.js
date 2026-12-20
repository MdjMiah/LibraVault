/**
 * Admin tab: overview — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 *
 * Layout polish for this tab only lives in the scoped <style> below
 * (.adm-ov …) so the shared shell CSS in adminPage.js stays untouched.
 * Breakpoints are viewport-based; the panel is ~260px narrower than the
 * viewport above 860px (sidebar) and full-width below it.
 */
import { esc, icon, money, num, isProUser, activeRazorpayKey } from './shared.js?v=20261220b';

const STYLE = `<style>
.adm-ov>*:first-child{margin-top:0}
.adm-ov .adm-banner{line-height:1.6}
/* Stat cards: fixed column counts per breakpoint — no orphan card
   (5 = 5 / 3+2 / 2+2+full) and equal heights in every row. */
.adm-ov .adm-stats{grid-template-columns:repeat(5,minmax(0,1fr));gap:14px}
.adm-ov .adm-stat{display:flex;flex-direction:column;justify-content:center;padding:16px 18px;min-width:0}
.adm-ov .adm-stat .n{font-size:clamp(1.45rem,2.2vw,1.85rem);font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.adm-ov .adm-stat .l{align-items:flex-start;line-height:1.4;overflow-wrap:anywhere}
.adm-ov .adm-stat .l .ic{flex:0 0 auto;margin-top:2px}
@media (max-width:1199px){.adm-ov .adm-stats{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media (max-width:480px){
  .adm-ov .adm-stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  .adm-ov .adm-stat{padding:14px}
  .adm-ov .adm-stat:last-child{grid-column:1/-1}
}
/* Connection cards: three even columns (never 2+1), status pill pinned
   to the card foot so all three pills share one baseline. */
.adm-ov .adm-status{grid-template-columns:repeat(3,minmax(0,1fr))}
.adm-ov .adm-conn{display:flex;flex-direction:column}
.adm-ov .adm-conn p{margin-bottom:14px}
.adm-ov .adm-conn .adm-pill{align-self:flex-start;margin-top:auto}
@media (max-width:699px){.adm-ov .adm-status{grid-template-columns:minmax(0,1fr)}}
/* Quick actions: an even button grid instead of ragged pill rows. */
.adm-ov .adm-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.adm-ov .adm-actions .adm-btn{width:100%;height:100%;white-space:normal;line-height:1.35;text-align:center}
@media (max-width:639px){.adm-ov .adm-actions{grid-template-columns:repeat(2,minmax(0,1fr))}
  .adm-ov .adm-actions .adm-btn:last-child{grid-column:1/-1}}
@media (max-width:480px){
  .adm-ov .adm-actions{gap:8px}
  .adm-ov .adm-actions .adm-btn{padding:9px 10px;font-size:.84rem}
}
.adm-ov .adm-btn:focus-visible{outline:2px solid var(--brand-gold);outline-offset:2px}
</style>`;

function statCards(state) {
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

function connectionCards(state) {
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

/* ---------- tab views ---------- */
export function view(ctx) {
  const { state, demoBanner, errorBanner } = ctx;
  return `${STYLE}<div class="adm-ov">${demoBanner()}${errorBanner()}${statCards(state)}
  <section class="adm-card"><h2><span class="ic">${icon('check', 19)}</span>Connection status</h2>
    <p class="sub">What is live right now, and what still needs connecting.</p>${connectionCards(state)}</section>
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
    </div></section></div>`;
}

export function bind(ctx) {
  const { panel, goto } = ctx;
  panel.querySelectorAll('[data-goto]').forEach((b) =>
    b.addEventListener('click', () => goto(b.dataset.goto)));
}
