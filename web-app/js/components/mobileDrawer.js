/**
 * Mobile side drawer (<=767px) — hamburger in the topbar opens a
 * slide-in navigation panel from the left with a backdrop overlay.
 * Desktop never sees it: the hamburger and the drawer root are both
 * display:none at >=768px, and opening is a no-op there.
 *
 * Self-contained on purpose: markup is built once and appended to
 * <body>, styles are scoped in one injected <style> (same pattern as
 * userMenu.js / devicePreview.js), and the hamburger is wired by
 * document-level delegation so topbar re-renders (auth changes)
 * never orphan the button. Content re-renders on every open, so the
 * active route, user card and library badge are always current.
 *
 * NOTE: the nav definitions below duplicate PRIMARY_NAV /
 * personalNav() / appNav() in js/app.js because those are not
 * exported. Keep the two in sync when routes change.
 */
import { authStore } from '../store/authStore.js?v=20261221a';
import { libraryStore } from '../store/libraryStore.js?v=20261221a';
import { icon, getInitials, escapeHtml } from '../utils/format.js?v=20261221a';
import { APP_VERSION } from '../config/version.js?v=20261221a';
import { t, onLangChange } from '../i18n.js?v=20261221a';
import { languageDrawerButtonHtml, languageCategoryItems } from './languageTriggers.js?v=20261221a';
import { avatarHtml } from './avatar.js?v=20261221a';

const ARCHIVE_NAV = [
  { href: '/', labelKey: 'explore', icon: 'explore', match: (p) => p === '/' },
  { href: '/books', labelKey: 'books', icon: 'books', match: (p) => p.startsWith('/books') || p.startsWith('/book/') || p.startsWith('/read/') },
  { href: '/audio', labelKey: 'audio', icon: 'audio', match: (p) => p === '/audio' || p.startsWith('/audio/') },
  { href: '/video', labelKey: 'video', icon: 'video', match: (p) => p.startsWith('/video') || p.startsWith('/watch/') },
  { href: '/images', labelKey: 'images', icon: 'images', match: (p) => p.startsWith('/images') || p.startsWith('/image/') },
  { href: '/software', labelKey: 'software', icon: 'software', match: (p) => p.startsWith('/software') }
];

const PERSONAL_NAV = [
  { href: '/library', labelKey: 'myLibrary', icon: 'bookmark', match: (p) => p.startsWith('/library') },
  { href: '/wishlist', labelKey: 'wishlist', icon: 'heart', match: (p) => p.startsWith('/wishlist') },
  { href: '/tools', labelKey: 'studioTools', icon: 'tools', match: (p) => p.startsWith('/tools') },
  { href: '/settings', labelKey: 'settings', icon: 'settings', match: (p) => p.startsWith('/settings') }
];

// Mirrors appNav() in app.js (incl. Admin Dashboard for local admins),
// ordered Features first per the mobile drawer spec.
const appNav = () => {
  const user = authStore.currentUser();
  return [
    { href: '/leaderboard', labelKey: 'leaderboard', icon: 'trophy', match: (p) => p.startsWith('/leaderboard') },
    { href: '/quiz', labelKey: 'dailyQuiz', icon: 'trophy', match: (p) => p.startsWith('/quiz') },
    { href: '/blog', labelKey: 'blog', icon: 'books', match: (p) => p.startsWith('/blog') },
    { href: '/products', labelKey: 'products', icon: 'bookmark', match: (p) => p.startsWith('/products') || p.startsWith('/product/') },
    { href: '/pro', labelKey: 'goPro', icon: 'check', match: (p) => p === '/pro' },
    { href: '/redeem', labelKey: 'giftRedeem', icon: 'gift', match: (p) => p.startsWith('/redeem') || p.startsWith('/gift') },
    { href: '/donate', labelKey: 'donate', icon: 'share', match: (p) => p.startsWith('/donate') },
    { href: '/features', labelKey: 'features', icon: 'check', match: (p) => p.startsWith('/features') },
    { href: '/updates', labelKey: 'versionUpdates', icon: 'clock', match: (p) => p.startsWith('/updates') },
    ...(user?.role === 'admin'
      ? [{ href: '/admin', labelKey: 'adminDashboard', icon: 'lock', match: (p) => p.startsWith('/admin') }]
      : [])
  ];
};

let rootEl = null;
let panelEl = null;
let isOpen = false;
let navigateFn = null;
let lastTrigger = null;
let prevBodyOverflow = '';

function ensureStyles() {
  if (document.getElementById('mobile-drawer-styles')) return;
  const style = document.createElement('style');
  style.id = 'mobile-drawer-styles';
  style.textContent = `
    @media (min-width:768px){
      .topbar-hamburger{display:none}
      .lv-drawer-root{display:none}
    }
    .lv-drawer-root{position:fixed;inset:0;z-index:70;visibility:hidden;transition:visibility 0s linear .34s}
    .lv-drawer-root.is-open{visibility:visible;transition-delay:0s}
    .lv-drawer-backdrop{position:absolute;inset:0;background:var(--scrim-dark);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);opacity:0;transition:opacity .3s var(--ease-studio)}
    .lv-drawer-root.is-open .lv-drawer-backdrop{opacity:1}
    .lv-drawer{position:absolute;top:0;bottom:0;left:0;width:min(320px,86vw);display:flex;flex-direction:column;background:var(--bg-surface);border-right:1px solid var(--divider-subtle);box-shadow:24px 0 56px rgba(0,0,0,.42);transform:translateX(-105%);transition:transform .32s var(--ease-studio);padding-left:env(safe-area-inset-left,0px)}
    .lv-drawer-root.is-open .lv-drawer{transform:translateX(0)}
    .lv-drawer-head{display:flex;align-items:center;gap:10px;padding:calc(12px + env(safe-area-inset-top,0px)) 12px 12px 16px;border-bottom:1px solid var(--divider-subtle);flex-shrink:0}
    .lv-drawer-brand{display:inline-flex;align-items:center;gap:10px;min-width:0}
    .lv-drawer-brand .brand-mark{width:34px;height:34px;font-size:18px}
    .lv-drawer-brand-text{display:flex;flex-direction:column;gap:1px;line-height:1.15;min-width:0}
    .lv-drawer-brand .brand-wordmark{font-size:.98rem;letter-spacing:.1em}
    .lv-drawer-version{font-family:var(--font-mono);font-size:.66rem;font-weight:600;letter-spacing:.12em;color:var(--text-muted);white-space:nowrap}
    .lv-drawer-close{margin-left:auto;width:var(--tap);height:var(--tap);border-radius:12px;display:grid;place-items:center;color:var(--text-secondary);background:var(--pill-bg);border:1px solid var(--card-border);flex-shrink:0;transition:background var(--transition-fast),color var(--transition-fast),border-color var(--transition-fast)}
    .lv-drawer-close:hover,.lv-drawer-close:focus-visible{background:var(--brand-gold-soft);border-color:var(--brand-gold-border);color:var(--brand-gold);outline:none}
    .lv-drawer-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:6px 12px 14px;-webkit-overflow-scrolling:touch}
    .lv-drawer-langstrip{flex-shrink:0;padding:10px 12px 2px}
    .lv-drawer-section{padding-top:10px}
    .lv-drawer-section-label{font-family:var(--font-mono);font-size:.68rem;font-weight:600;letter-spacing:.14em;line-height:1.5;text-transform:uppercase;color:var(--text-muted);padding:0 12px 8px;overflow-wrap:break-word}
    .lv-drawer-nav{display:flex;flex-direction:column;gap:4px}
    .lv-drawer-link{min-height:44px;padding:8px 12px;border-radius:var(--radius-sm);display:flex;align-items:center;gap:13px;color:var(--text-secondary);font-family:var(--font-display);font-weight:600;font-size:.95rem;line-height:1.5;border:1px solid transparent;transition:background var(--transition-fast),color var(--transition-fast),border-color var(--transition-fast)}
    .lv-drawer-link>span{min-width:0;overflow-wrap:break-word}
    .lv-drawer-link svg{width:20px;height:20px;flex-shrink:0}
    .lv-drawer-link:hover,.lv-drawer-link:focus-visible{background:var(--pill-bg);color:var(--text-primary);outline:none}
    .lv-drawer-link:active{background:var(--brand-gold-soft)}
    .lv-drawer-link.active{background:var(--brand-gold-soft);color:var(--brand-gold);border-color:var(--brand-gold-border)}
    .lv-drawer-badge{margin-left:auto;flex-shrink:0;font-family:var(--font-mono);font-size:.7rem;padding:2px 7px;border-radius:var(--radius-pill);background:var(--pill-bg);color:var(--text-secondary)}
    .lv-drawer-user{flex-shrink:0;padding:8px 10px calc(8px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--divider-subtle);background:var(--bg-surface)}
    .lv-drawer-user-card{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:var(--radius-md);background:linear-gradient(160deg,var(--card-top),var(--card-bottom));border:1px solid var(--card-border);box-shadow:var(--card-shadow)}
    .lv-drawer-user-identity{display:flex;align-items:center;gap:9px;min-width:0;flex:1;border-radius:var(--radius-sm)}
    .lv-avatar-img{overflow:hidden;padding:0!important}.lv-avatar-img img{width:100%;height:100%;object-fit:cover;display:block;border-radius:50%}.lv-drawer-user-avatar{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;flex-shrink:0;background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold),var(--brand-gold-deep));color:#0B0E16;font-family:var(--font-display);font-weight:800;font-size:.82rem;letter-spacing:.04em;box-shadow:0 4px 14px rgba(245,183,73,.28),inset 0 0 0 2px rgba(255,255,255,.22)}
    .lv-drawer-user-meta{display:flex;flex-direction:column;gap:1px;min-width:0;line-height:1.25}
    .lv-drawer-user-name{font-family:var(--font-display);font-weight:700;font-size:.94rem;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .lv-drawer-user-sub{font-size:.74rem;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .lv-drawer-user-action{flex-shrink:0;min-height:44px;padding:0 14px;display:inline-flex;align-items:center;justify-content:center;gap:7px;border:1px solid var(--brand-gold-border);border-radius:var(--radius-pill);font-family:var(--font-display);font-weight:700;font-size:.85rem;color:var(--brand-gold);background:var(--brand-gold-soft);cursor:pointer;transition:background var(--transition-fast),color var(--transition-fast)}
    .lv-drawer-user-action svg{flex-shrink:0}
    .lv-drawer-user-action:hover,.lv-drawer-user-action:focus-visible,.lv-drawer-user-action.active{background:var(--brand-gold-soft);color:var(--brand-gold);outline:none}
    .lv-drawer .lv-lang-opt{min-height:44px;padding:6px 4px;border:1px solid var(--card-border);border-radius:10px;background:var(--pill-bg);color:var(--text-secondary);font-size:.82rem;font-weight:700;cursor:pointer}.lv-drawer .lv-lang-opt[aria-checked="true"]{background:var(--brand-gold-soft);border-color:var(--brand-gold-border);color:var(--brand-gold)}
    button.lv-drawer-user-action{border-color:var(--divider-subtle);color:var(--text-secondary);background:var(--pill-bg)}button.lv-drawer-user-action:hover,button.lv-drawer-user-action:focus-visible{background:rgba(242,104,119,.12);color:var(--brand-crimson);border-color:rgba(242,104,119,.35)}`;
  document.head.appendChild(style);
}

function navSection(label, items, activePath, bookmarks) {
  const links = items.map((item) => `
    <a href="${item.href}" class="lv-drawer-link ${item.match(activePath) ? 'active' : ''}" ${item.match(activePath) ? 'aria-current="page"' : ''} data-nav>
      ${icon(item.icon, 20)}
      <span>${item.labelKey ? t(item.labelKey) : item.label}</span>
      ${item.href === '/library' && bookmarks ? `<span class="lv-drawer-badge">${bookmarks}</span>` : ''}
    </a>`).join('');
  return `
    <div class="lv-drawer-section">
      <div class="lv-drawer-section-label">${label}</div>
      <nav class="lv-drawer-nav" aria-label="${label}">${links}</nav>
    </div>`;
}

function categoriesSection(activePath) {
  const links = languageCategoryItems().map((item) => `
    <a href="${item.href}" class="lv-drawer-link ${item.match(activePath) ? 'active' : ''}" ${item.match(activePath) ? 'aria-current="page"' : ''} title="${item.label}" data-nav>
      <span class="lv-lang-cat-code" aria-hidden="true">${item.archive.toUpperCase()}</span>
      <span>${item.label}</span>
    </a>`).join('');
  return `
    <div class="lv-drawer-section">
      <div class="lv-drawer-section-label">${t('languageCategories')}</div>
      <nav class="lv-drawer-nav" aria-label="${t('languageCategories')}">${links}
        <button type="button" class="lv-drawer-link lv-lang-allbtn" data-lang-open aria-haspopup="dialog" aria-expanded="false" title="${t('allLanguages')}">
          ${icon('globe', 20)}
          <span>${t('allLanguages')}</span>
        </button>
      </nav>
    </div>`;
}

function renderContent() {
  const activePath = window.location.pathname || '/';
  const user = authStore.currentUser();
  const bookmarks = libraryStore.getState().bookmarks.length;

  panelEl.innerHTML = `
    <div class="lv-drawer-head">
      <a href="/" class="lv-drawer-brand" data-nav aria-label="${t('home')}">
        <span class="brand-mark" aria-hidden="true">L</span>
        <span class="lv-drawer-brand-text">
          <span class="brand-wordmark">LIBRAVAULT</span>
          <span class="lv-drawer-version">v${APP_VERSION}</span>
        </span>
      </a>
      <button type="button" class="lv-drawer-close" data-drawer-close aria-label="${t('closeMenu')}">
        ${icon('close', 20)}
      </button>
    </div>

    <div class="lv-drawer-langstrip">${languageDrawerButtonHtml()}</div>

    <div class="lv-drawer-scroll">
      ${navSection(t('openArchives'), ARCHIVE_NAV, activePath, bookmarks)}
      ${categoriesSection(activePath)}
      ${navSection(t('personalVault'), PERSONAL_NAV, activePath, bookmarks)}
      ${navSection(t('app'), appNav(), activePath, bookmarks)}
    </div>

    <div class="lv-drawer-user">
      <div class="lv-drawer-user-card">
        <a href="${user ? '/dashboard' : '/login'}" class="lv-drawer-user-identity" data-nav aria-label="${user ? t('myDashboard') : t('logIn')}">
          ${user ? avatarHtml(user, 'lv-drawer-user-avatar') : '<span class="lv-drawer-user-avatar" aria-hidden="true">G</span>'}
          <span class="lv-drawer-user-meta">
            <span class="lv-drawer-user-name">${user ? escapeHtml(user.name) : t('guest')}</span>
            <span class="lv-drawer-user-sub">${user ? escapeHtml(user.role === 'admin' ? `Admin · ${user.email}` : user.email) : t('browsingAsGuest')}</span>
          </span>
        </a>
        ${user
          ? `<button type="button" class="lv-drawer-user-action" data-drawer-logout aria-label="${t('logOut')}">
               ${icon('logout', 18)}
               <span>${t('logOut')}</span>
             </button>`
          : `<a href="/login" class="lv-drawer-user-action ${activePath.startsWith('/login') || activePath.startsWith('/signup') ? 'active' : ''}" data-nav aria-label="${t('logIn')}">
               ${icon('login', 18)}
               <span>${t('logIn')}</span>
             </a>`}
      </div>
    </div>`;
}

function syncTriggers() {
  document.querySelectorAll('[data-mobile-drawer-open]').forEach((btn) => {
    btn.setAttribute('aria-expanded', String(isOpen));
  });
}

function openDrawer(trigger) {
  if (isOpen || window.matchMedia('(min-width: 768px)').matches) return;
  renderContent();
  isOpen = true;
  lastTrigger = trigger || document.querySelector('[data-mobile-drawer-open]');
  rootEl.classList.add('is-open');
  rootEl.setAttribute('aria-hidden', 'false');
  prevBodyOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  syncTriggers();
  panelEl.querySelector('[data-drawer-close]')?.focus({ preventScroll: true });
}

function closeDrawer({ refocus = true } = {}) {
  if (!isOpen) return;
  isOpen = false;
  rootEl.classList.remove('is-open');
  rootEl.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = prevBodyOverflow;
  syncTriggers();
  if (refocus) lastTrigger?.focus({ preventScroll: true });
}

/**
 * Build the drawer once and wire the topbar hamburger (delegation, so
 * topbar re-renders keep working).
 * @param {{ navigate?: (path: string) => void }} [opts]
 */
export function initMobileDrawer({ navigate } = {}) {
  if (rootEl) return;
  navigateFn = navigate || null;
  ensureStyles();

  rootEl = document.createElement('div');
  rootEl.className = 'lv-drawer-root';
  rootEl.setAttribute('aria-hidden', 'true');
  rootEl.innerHTML = `
    <div class="lv-drawer-backdrop" data-drawer-backdrop aria-hidden="true"></div>
    <aside class="lv-drawer" id="mobile-drawer" role="dialog" aria-modal="true" aria-label="${t('navigationMenu')}"></aside>`;
  document.body.appendChild(rootEl);
  panelEl = rootEl.querySelector('.lv-drawer');
  renderContent();

  // Hamburger lives in the topbar, which re-renders on auth changes —
  // delegate so the live button always works.
  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-mobile-drawer-open]');
    if (trigger) {
      if (isOpen) closeDrawer();
      else openDrawer(trigger);
    }
  });

  rootEl.addEventListener('click', (e) => {
    if (e.target.closest('[data-drawer-backdrop]') || e.target.closest('[data-drawer-close]')) {
      closeDrawer();
      return;
    }
    if (e.target.closest('[data-drawer-logout]')) {
      closeDrawer({ refocus: false });
      authStore.logout();
      if (navigateFn) navigateFn('/');
      return;
    }
    // Any nav link: router intercepts data-nav and navigates; we just close.
    if (e.target.closest('a[data-nav]')) closeDrawer({ refocus: false });
  });

  document.addEventListener('keydown', (e) => {
    if (!isOpen) return;
    if (e.key === 'Escape') {
      closeDrawer();
      return;
    }
    if (e.key === 'Tab') {
      // Keep focus inside the drawer while it is open.
      const focusables = panelEl.querySelectorAll('a[href], button:not([disabled])');
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  // Rotating / resizing to desktop while open: drawer is inert there.
  window.matchMedia('(min-width: 768px)').addEventListener('change', (e) => {
    if (e.matches) closeDrawer({ refocus: false });
  });

  // Keep the user card honest if auth changes while the drawer is open.
  authStore.subscribe(() => { if (isOpen) renderContent(); });
  // Language switch from inside the drawer re-renders it in place.
  onLangChange(() => { if (isOpen) renderContent(); });
}
