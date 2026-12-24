/**
 * Admin tab: settings — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 */
import { esc, icon, num, activeRazorpayKey } from './shared.js?v=20261224a';
import { showToast } from '../../components/ui.js?v=20261224a';
import { photoUploadHtml, bindPhotoUpload } from '../../components/avatar.js?v=20261224a';

/* Responsive fixes scoped to this tab (shell CSS lives in adminPage.js).
   The photo "Remove" button comes from avatar.js with class dash-btn,
   which is only styled on the user dashboard — in admin it rendered as
   bare small text, so style it here to match the other admin buttons. */
const CSS = `<style>
.lv5-settings{min-width:0}
.lv5-settings .adm-card>.sub,.lv5-settings code{overflow-wrap:anywhere}
.lv5-settings .lv-photo-row>div:not(.lv-photo-preview){min-width:0;flex:1 1 190px}
.lv5-settings .lv-photo-row label:focus-within{outline:2px solid var(--brand-gold);outline-offset:2px}
.lv5-settings [data-photo-remove]{display:inline-flex;align-items:center;justify-content:center;
  min-height:44px;padding:9px 17px;margin-left:8px;border-radius:999px;cursor:pointer;
  border:1px solid var(--card-border);background:var(--pill-bg);color:var(--brand-crimson);
  font-size:.88rem;font-weight:700;font-family:inherit}
.lv5-settings [data-photo-remove]:hover{border-color:var(--card-border-hover)}
.lv5-settings .adm-btn{max-width:100%}
@media (max-width:560px){
  .lv5-settings .lv-photo-preview{width:72px;height:72px}
  .lv5-settings .adm-form-actions .adm-btn,.lv5-settings .adm-card>.adm-btn{flex:1 1 150px}
}
</style>`;

export function view(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  const s = state.settings;
  return `${CSS}<div class="lv5-settings">${demoBanner()}
  <section class="adm-card"><h2>Profile photo</h2><p class="sub">Your admin avatar — shown in the sidebar, topbar and user menu.</p>${photoUploadHtml(me, 'adm-btn gold')}</section>
  <section class="adm-card"><h2><span class="ic">${icon('settings', 19)}</span>Site settings</h2>
    <p class="sub">Name, donation amounts and Pro pricing shown to visitors.</p>
    <form class="adm-form" id="adm-settings-form">
      <div class="adm-field"><label for="sf-name">Site name</label>
        <input id="sf-name" maxlength="60" autocomplete="off" value="${esc(s.siteName)}" /></div>
      <div class="adm-field"><label for="sf-amounts">Donation amounts (₹, comma list)</label>
        <input id="sf-amounts" inputmode="numeric" autocomplete="off" placeholder="51, 101, 251, 501" value="${esc(s.donationAmounts.join(', '))}" />
        <div class="hint">Buttons shown on the donate page, e.g. <code>51, 101, 251, 501</code>.</div></div>
      <div class="adm-field"><label for="sf-monthly">Pro price — monthly (₹)</label>
        <input id="sf-monthly" type="number" inputmode="numeric" min="0" step="1" value="${esc(s.proMonthly)}" /></div>
      <div class="adm-field"><label for="sf-yearly">Pro price — yearly (₹)</label>
        <input id="sf-yearly" type="number" inputmode="numeric" min="0" step="1" value="${esc(s.proYearly)}" /></div>
      <div class="adm-field full"><label for="sf-amazon-tag">Amazon affiliate tag</label>
        <input id="sf-amazon-tag" maxlength="64" placeholder="e.g. 228309-21" autocomplete="off" spellcheck="false" value="${esc(s.amazonAffiliateTag)}" />
        <div class="hint">Your Amazon Associates tracking ID, added to the “Buy on Amazon” button on book/item pages.
        Default is <code>228309-21</code>; clear the field and save to restore the default.</div></div>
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
  </section></div>`;
}

export function bind(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  bindPhotoUpload(panel, () => location.reload());
  /* Settings */
  panel.querySelector('#adm-settings-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const amounts = [...new Set(panel.querySelector('#sf-amounts').value
      .split(',').map((v) => num(v.trim(), NaN)).filter((v) => Number.isFinite(v) && v > 0))];
    if (!amounts.length) { showToast('Enter at least one donation amount, e.g. 51, 101, 251.'); return; }
    const amazonTag = panel.querySelector('#sf-amazon-tag').value.trim();
    if (amazonTag && !/^[A-Za-z0-9._-]{1,64}$/.test(amazonTag)) {
      showToast('Amazon affiliate tag can only contain letters, numbers, dots, underscores and hyphens (e.g. yourtag-21).');
      return;
    }
    const submitBtn = e.target.querySelector('[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    const ok = await persistSettings({
      siteName: panel.querySelector('#sf-name').value.trim() || 'LibraVault',
      amazonAffiliateTag: amazonTag,
      donationAmounts: amounts,
      proMonthly: Math.max(0, num(panel.querySelector('#sf-monthly').value, 0)),
      proYearly: Math.max(0, num(panel.querySelector('#sf-yearly').value, 0))
    }, 'Settings saved');
    if (ok && alive()) renderPanel();
    else if (submitBtn) submitBtn.disabled = false;
  });
}
