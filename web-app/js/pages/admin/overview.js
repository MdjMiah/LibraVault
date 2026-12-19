/**
 * Admin tab: overview — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 */
import { esc, icon, money, num, isProUser, activeRazorpayKey } from './shared.js';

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

const demoBanner = () => state.demo ? `
  <div class="adm-banner"><b>Demo mode:</b> Firebase is not connected yet, so everything here
  (users, products, posts, donations, settings) is saved only in this browser for testing.
  Connect Firebase to make it live for everyone — see the Settings tab.</div>` : '';
const errorBanner = () => state.loadError ? `
  <div class="adm-banner err"><b>Some data failed to load.</b> ${esc(state.loadError)}
  <br/><button type="button" class="adm-btn" data-retry>Retry loading</button></div>` : '';

/* ---------- tab views ---------- */
export function view(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  return `${demoBanner()}${errorBanner()}${statCards(state)}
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
    </div></section>`;
}

export function bind(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  panel.querySelectorAll('[data-goto]').forEach((b) =>
    b.addEventListener('click', () => goto(b.dataset.goto)));
}
