/** Dashboard section: Settings & shortcuts. */
import { icon, escapeHtml } from '../../utils/format.js?v=20261219j';
import { showToast } from '../../components/ui.js?v=20261219j';
import { libraryStore } from '../../store/libraryStore.js?v=20261219j';
import { APP_VERSION } from '../../data/updates.js?v=20261219j';
import { authStore } from '../../store/authStore.js?v=20261219j';
import { photoUploadHtml, bindPhotoUpload } from '../../components/avatar.js?v=20261219j';

export function render({ st }) {
  return `
    <section class="dash-section" id="dash-settings">
      <h2><span class="ic">${icon('settings', 20)}</span>Settings &amp; shortcuts</h2>
      <p class="sub">Theme now: <b>${escapeHtml(st.settings.themeMode)}</b> • App version ${escapeHtml(APP_VERSION)} •
        Following ${st.followedCreators.length} creator${st.followedCreators.length === 1 ? '' : 's'}</p>
      ${photoUploadHtml(authStore.currentUser())}<div class="dash-shortcuts" style="margin-top:16px">
        <button type="button" class="dash-btn" data-theme="dark">${icon('moon', 15)} Obsidian Dark</button>
        <button type="button" class="dash-btn" data-theme="light">${icon('sun', 15)} Parchment Light</button>
        <button type="button" class="dash-btn" data-theme="system">System Auto</button>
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
  root.querySelectorAll('[data-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      libraryStore.applyTheme(btn.dataset.theme);
      showToast(`Theme: ${btn.dataset.theme}`);
      rerenderShell();
    });
  });
}
