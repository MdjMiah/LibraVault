/**
 * Topbar user menu — the login/user icon opens a dropdown (never direct
 * navigation) holding the account + extra tools: Dashboard (or Log In /
 * Sign Up when logged out), Saved / My Library, Studio Tools, Settings,
 * Version & Updates, Features, and Log Out when logged in.
 *
 * Mounted by renderTopbar() into #user-menu-slot on every topbar render
 * (auth changes re-render the topbar, so the menu always reflects
 * authStore.currentUser()). Links carry data-nav for the router's global
 * interception; Log Out uses authStore and the navigate callback passed in.
 */
import { authStore } from '../store/authStore.js?v=20261219s';
import { libraryStore } from '../store/libraryStore.js?v=20261219s';
import { icon, escapeHtml } from '../utils/format.js?v=20261219s';
import { APP_VERSION } from '../config/version.js?v=20261219s';
import { getCachedStreak } from '../services/activityService.js?v=20261219s';
import { t } from '../i18n.js?v=20261219s';
import { languageMenuButtonHtml } from './languageTriggers.js?v=20261219s';
import { avatarHtml, avatarUrl } from './avatar.js?v=20261219s';

// Logout glyph in the same stroke style as utils/format.js icon()
// (no logout glyph exists there, and that file is outside this ownership).
const LOGOUT_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>';

// The topbar re-renders replace the slot; keep a pointer to the live
// instance so the once-installed document listeners never act on a
// detached menu.
let current = null;
let listenersInstalled = false;

function closeMenu({ refocus = false } = {}) {
  if (!current || current.menu.hidden) return;
  current.menu.hidden = true;
  current.toggle.setAttribute('aria-expanded', 'false');
  current.wrap.closest('.topbar')?.classList.remove('user-menu-open');
  if (refocus) current.toggle.focus();
}

function installGlobalListeners() {
  if (listenersInstalled) return;
  listenersInstalled = true;
  document.addEventListener('click', (e) => {
    if (current && !current.wrap.contains(e.target)) closeMenu();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && current && !current.menu.hidden) {
      closeMenu({ refocus: true });
    }
  });
}

function ensureStyles() {
  if (document.getElementById('user-menu-styles')) return;
  const style = document.createElement('style');
  style.id = 'user-menu-styles';
  style.textContent = `
    #user-menu-slot{display:contents}
    .user-menu-wrap{position:relative;display:inline-flex;flex-shrink:0}
    /* The menu lives inside .topbar (sticky, z-index:30, backdrop-filter),
       which caps the menu's own z-index at 30 in root stacking — below the
       mobile bottom nav (45), mini player (50) and install prompt (60),
       so those painted OVER the menu's lower items. Raise the whole
       topbar while the menu is open: above bottom chrome, still below
       drawer (70) / modal (80) / language panel (90). */
    .topbar.user-menu-open,.topbar:has(.user-menu:not([hidden])){z-index:65}
    /* Solid surface (opaque card gradient), not translucent glass:
       bright page text ghosted through the old rgba glass background. */
    .user-menu{position:absolute;top:calc(100% + 10px);right:0;z-index:80;width:min(300px,calc(100vw - 24px));max-height:calc(100dvh - 96px);overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;background:linear-gradient(180deg,var(--card-top),var(--card-bottom));border:1px solid var(--card-border);border-radius:18px;padding:10px;box-shadow:0 24px 56px rgba(0,0,0,.48),var(--card-shadow);color:var(--text-primary)}
    @media (max-width:767px){
      /* Stop above the floating bottom nav instead of sliding under it;
         the menu scrolls internally. */
      .user-menu{width:min(320px,calc(100vw - 16px));max-height:calc(100dvh - 150px - var(--safe-top,0px) - var(--safe-bottom,0px));padding:10px}
    }
    .user-menu[hidden]{display:none}
    .lv-avatar-img{overflow:hidden;padding:0!important}.lv-avatar-img img{width:100%;height:100%;object-fit:cover;display:block;border-radius:50%}
.user-menu-toggle-avatar{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold));color:#0B0E16;font-weight:800;font-size:.8rem}.user-menu-head-avatar{width:52px;height:52px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold));color:#0B0E16;font-weight:800;margin-bottom:8px}.user-menu-head{padding:10px 12px 12px;border-bottom:1px solid var(--divider-subtle);margin-bottom:6px}
    .user-menu-name{font-weight:700;font-size:0.95rem;line-height:1.5;overflow-wrap:anywhere}
    .user-menu-sub{color:var(--text-muted);font-size:0.8rem;line-height:1.55;overflow-wrap:anywhere}
    .user-menu-badge{display:inline-block;margin-top:6px;padding:2px 9px;border-radius:999px;background:var(--brand-gold-soft);border:1px solid var(--brand-gold-border);color:var(--brand-gold);font-size:0.68rem;font-weight:700;letter-spacing:0.06em;text-transform:uppercase}
    .user-menu-item{display:flex;align-items:center;gap:11px;width:100%;min-height:44px;padding:10px 12px;border:0;border-radius:11px;background:none;color:var(--text-primary);font-size:0.9rem;font-weight:600;line-height:1.5;text-align:left;cursor:pointer;text-decoration:none}
    .user-menu-item>span:first-of-type{flex:1 1 auto;min-width:0;overflow-wrap:break-word}
    .user-menu-item svg{flex-shrink:0;color:var(--text-secondary)}
    .user-menu-item:hover,.user-menu-item:focus-visible{background:var(--pill-bg-hover);outline:none}
    .user-menu-item:hover svg,.user-menu-item:focus-visible svg{color:var(--brand-gold)}
    .user-menu-item .user-menu-meta{margin-left:auto;flex-shrink:0;color:var(--text-muted);font-size:0.76rem;font-weight:600;font-variant-numeric:tabular-nums}
    .user-menu-sep{height:1px;background:var(--divider-subtle);margin:6px 4px}
    .user-menu-item.is-danger{color:var(--brand-crimson)}
    .user-menu-item.is-danger svg{color:var(--brand-crimson)}
    .user-menu-item.is-danger:hover svg,.user-menu-item.is-danger:focus-visible svg{color:var(--brand-crimson)}
    .user-menu-theme{padding:8px 12px 10px}
    .user-menu-theme-label{display:flex;align-items:center;gap:11px;font-size:0.9rem;font-weight:600;line-height:1.5;margin-bottom:8px}
    .user-menu-theme-label>span{min-width:0;overflow-wrap:break-word}
    .user-menu-theme-label svg{flex-shrink:0;color:var(--text-secondary)}
    .user-menu-theme-opts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
    .user-menu-theme-opt{min-height:44px;min-width:0;padding:8px 2px;border:1px solid var(--card-border);border-radius:10px;background:var(--pill-bg);color:var(--text-secondary);font-size:0.8rem;font-weight:700;line-height:1.45;overflow-wrap:break-word;cursor:pointer}
    .user-menu-theme-opt:hover{color:var(--brand-gold);border-color:var(--brand-gold-border)}
    .user-menu-theme-opt[aria-checked="true"]{background:var(--brand-gold-soft);border-color:var(--brand-gold-border);color:var(--brand-gold)}`;
  document.head.appendChild(style);
}

const item = (href, iconName, label, meta = '') => `
  <a href="${href}" class="user-menu-item" role="menuitem" data-nav>
    ${icon(iconName, 18)}<span>${label}</span>${meta ? `<span class="user-menu-meta">${meta}</span>` : ''}
  </a>`;

/**
 * Mount the user icon + dropdown into a topbar slot element.
 * @param {Element} slot host element inside the topbar icon row
 * @param {{ navigate?: (path: string) => void }} [opts]
 */
export function mountUserMenu(slot, { navigate } = {}) {
  if (!slot) return;
  ensureStyles();
  installGlobalListeners();

  const user = authStore.currentUser();
  const wrap = document.createElement('div');
  wrap.className = 'user-menu-wrap';
  wrap.innerHTML = `
    <button type="button" class="icon-btn" id="user-menu-toggle"
      title="${user ? escapeHtml(user.name) : t('account')}"
      aria-label="${user ? t('accountMenuFor', { name: escapeHtml(user.name) }) : t('accountMenu')}"
      aria-haspopup="menu" aria-expanded="false" aria-controls="user-menu">
      ${user ? avatarHtml(user, 'user-menu-toggle-avatar') : icon('users', 19)}
    </button>
    <div class="user-menu" id="user-menu" role="menu"
      aria-label="${t('accountAndTools')}" hidden>
      ${user ? `
        <div class="user-menu-head">
          ${avatarHtml(user, 'user-menu-head-avatar')}<div class="user-menu-name">${escapeHtml(user.name)}</div>
          <div class="user-menu-sub">${escapeHtml(user.email)}</div>
          ${user.role === 'admin' ? '<span class="user-menu-badge">Admin</span>' : ''}
          ${(user.role === 'pro' || (user.proUntil && user.proUntil > Date.now())) ? '<span class="user-menu-badge">PRO</span>' : ''}
          ${getCachedStreak() > 0 ? `<span class="user-menu-badge">🔥 ${getCachedStreak()}-day streak</span>` : ''}
        </div>
        ${item('/dashboard', 'users', t('dashboard'))}
        ${user.role === 'admin' ? item('/admin', 'lock', t('adminDashboard')) : ''}
      ` : `
        <div class="user-menu-head">
          <div class="user-menu-name">${t('welcome')}</div>
          <div class="user-menu-sub">${t('localAccountNote')}</div>
        </div>
        ${item('/login', 'lock', t('logIn'))}
        ${item('/signup', 'users', t('signUp'))}
      `}
      ${item('/leaderboard', 'trophy', t('leaderboard'), getCachedStreak() > 0 ? `🔥 ${getCachedStreak()}` : '')}
      ${item('/library', 'bookmark', t('savedLibrary'))}
      ${item('/tools', 'tools', t('studioTools'))}
      ${item('/settings', 'settings', t('settings'))}
      ${item('/updates', 'clock', t('versionUpdates'), `v${APP_VERSION}`)}
      ${item('/pro', 'check', t('goPro'))}
      ${item('/donate', 'share', t('donate'))}
      ${item('/blog', 'books', t('blog'))}
      ${item('/products', 'bookmark', t('products'))}
      ${item('/features', 'check', t('features'))}
      <div class="user-menu-sep" role="separator"></div>
      <div class="user-menu-theme">
        <div class="user-menu-theme-label">${icon('moon', 18)}<span>${t('theme')}</span></div>
        <div class="user-menu-theme-opts" role="radiogroup" aria-label="${t('theme')}">
          ${['dark', 'light', 'system'].map((mode) => `
            <button type="button" class="user-menu-theme-opt" role="radio"
              data-theme-mode="${mode}"
              aria-checked="${libraryStore.getState().settings.themeMode === mode}">
              ${t('theme' + mode[0].toUpperCase() + mode.slice(1))}
            </button>`).join('')}
        </div>
      </div>
      ${languageMenuButtonHtml()}
      ${user ? `
        <div class="user-menu-sep" role="separator"></div>
        <button type="button" class="user-menu-item is-danger" role="menuitem" id="user-menu-logout">
          ${LOGOUT_ICON}<span>${t('logOut')}</span>
        </button>` : ''}
    </div>`;
  slot.replaceChildren(wrap);

  const toggle = wrap.querySelector('#user-menu-toggle');
  const menu = wrap.querySelector('#user-menu');
  current = { wrap, toggle, menu };

  const setOpen = (open) => {
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    wrap.closest('.topbar')?.classList.toggle('user-menu-open', open);
  };

  toggle.addEventListener('click', () => setOpen(menu.hidden));
  toggle.addEventListener('keydown', (e) => {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && menu.hidden) {
      e.preventDefault();
      setOpen(true);
      const items = menu.querySelectorAll('.user-menu-item');
      (e.key === 'ArrowDown' ? items[0] : items[items.length - 1])?.focus();
    }
  });

  menu.addEventListener('keydown', (e) => {
    const items = [...menu.querySelectorAll('.user-menu-item')];
    const idx = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = e.key === 'ArrowDown'
        ? items[(idx + 1) % items.length]
        : items[(idx - 1 + items.length) % items.length];
      next?.focus();
    } else if (e.key === 'Home') { e.preventDefault(); items[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); items[items.length - 1]?.focus(); }
    else if (e.key === 'Tab') closeMenu();
  });

  // Navigating via a menu link closes the dropdown (router handles
  // data-nav); the language row opens the mega panel (languagePanel.js
  // delegation), so the dropdown closes behind it.
  menu.addEventListener('click', (e) => {
    if (e.target.closest('a[data-nav]') || e.target.closest('[data-lang-open]')) closeMenu();
  });

  // Theme lives here on mobile (topbar toggle hidden ≤767px); desktop
  // keeps its topbar toggle too — both drive libraryStore.applyTheme.
  menu.querySelectorAll('[data-theme-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      libraryStore.applyTheme(btn.dataset.themeMode);
      menu.querySelectorAll('[data-theme-mode]').forEach((b) =>
        b.setAttribute('aria-checked', String(b === btn)));
    });
  });

  wrap.querySelector('#user-menu-logout')?.addEventListener('click', () => {
    closeMenu();
    authStore.logout(); // app re-renders shell + topbar via authStore.subscribe
    if (navigate) navigate('/');
  });
}
