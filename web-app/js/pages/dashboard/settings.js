/** Dashboard section: Settings & shortcuts. */
import { icon, escapeHtml } from '../../utils/format.js?v=20261224b';
import { showToast } from '../../components/ui.js?v=20261224b';
import { libraryStore } from '../../store/libraryStore.js?v=20261224b';
import { APP_VERSION } from '../../config/version.js?v=20261224b';
import { authStore } from '../../store/authStore.js?v=20261224b';
import { photoUploadHtml, bindPhotoUpload } from '../../components/avatar.js?v=20261224b';

/* Scoped responsive fixes (specialist audit 2026-12-19):
   - Theme buttons used data-theme="light|dark", which collides with the
     global [data-theme] token blocks in tokens.css: the "Parchment Light"
     button inherited light-theme text colours and was near-invisible on
     the dark pill (and vice versa in light theme). Renamed to
     data-theme-choice; the active choice is now marked (gold +
     aria-pressed) instead of relying on the "Theme now" line alone.
   - Shortcut pills wrapped ragged on phones; now an even 2-column grid.
   - All buttons/labels get a 44px minimum height at every width. */
const STYLE = `<style>
#dash-settings .dash-btn{min-height:44px;justify-content:center;text-align:center}
#dash-settings .lv-photo-row>div:last-child{display:flex;flex-wrap:wrap;gap:9px;align-items:center;min-width:0}
#dash-settings .lv-photo-row .sub{flex-basis:100%}
#dash-settings .acct-note a{text-decoration:underline;text-underline-offset:2px;padding-block:4px}
@media (max-width:560px){
  #dash-settings .dash-shortcuts{display:grid;grid-template-columns:1fr 1fr}
  #dash-settings .dash-shortcuts .dash-btn{padding-inline:8px;font-size:.84rem;gap:5px}
  #dash-settings .dash-shortcuts .dash-btn svg{width:14px;height:14px;flex:0 0 auto}
  #dash-settings .dash-shortcuts .dash-btn:last-child{grid-column:1/-1}
}
</style>`;

export function render({ st }) {
  const theme = st.settings.themeMode;
  const themeBtn = (mode, ic, label) => `
        <button type="button" class="dash-btn${theme === mode ? ' gold' : ''}"
          data-theme-choice="${mode}" aria-pressed="${theme === mode}">${ic ? `${icon(ic, 15)} ` : ''}${label}</button>`;
  return `
    ${STYLE}
    <section class="dash-section" id="dash-settings">
      <h2><span class="ic">${icon('settings', 20)}</span>Settings &amp; shortcuts</h2>
      <p class="sub">Theme now: <b>${escapeHtml(theme)}</b> • App version ${escapeHtml(APP_VERSION)} •
        Following ${st.followedCreators.length} creator${st.followedCreators.length === 1 ? '' : 's'}</p>
      ${photoUploadHtml(authStore.currentUser())}<div class="dash-shortcuts" style="margin-top:16px">${themeBtn('dark', 'moon', 'Obsidian Dark')}${themeBtn('light', 'sun', 'Parchment Light')}${themeBtn('system', '', 'System Auto')}
        <a class="dash-btn" href="/settings" data-nav>${icon('settings', 15)} All settings</a>
        <a class="dash-btn" href="/tools" data-nav>${icon('tools', 15)} Studio Tools &amp; Backup</a>
        <a class="dash-btn" href="/updates" data-nav>${icon('clock', 15)} Version &amp; Updates</a>
        <a class="dash-btn" href="/features" data-nav>${icon('check', 15)} Features</a>
      </div>
      <div class="acct-note" style="margin-left:0">
        <b>Local account reminder:</b> this dashboard reads data stored only in
        this browser. Use <a href="/tools" data-nav style="color:var(--brand-gold)">Tools → Export backup</a>
        to keep a copy of your library.
      </div>
    </section>`;
}

export function bind(root, { rerenderShell }) {
  bindPhotoUpload(root, rerenderShell);
  root.querySelectorAll('[data-theme-choice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      libraryStore.applyTheme(btn.dataset.themeChoice);
      showToast(`Theme: ${btn.dataset.themeChoice}`);
      rerenderShell();
    });
  });
}
