/**
 * Admin tab: mode — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 */
import { esc, icon } from './shared.js';
import { showToast } from '../../components/ui.js?v=20261219k';
import { SAFE_MODE_DEFAULT } from '../../config/siteMode.js?v=20261219k';

export function view(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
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

export function bind(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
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
}
