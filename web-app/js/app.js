/**
 * LibraVault Web App Bootstrap
 * Wires together Theme, Responsive Shell (Desktop Sidebar, Sticky Topbar, Mobile 5-Tab Nav,
 * Luxury Footer), Persistent Audio Engine, and Clean History API Routes.
 */
import { Router } from './router.js?v=20261219f';
import { libraryStore } from './store/libraryStore.js?v=20261219f';
import { authStore } from './store/authStore.js?v=20261219f';
import { audioEngine } from './components/audioEngine.js?v=20261219f';
import { renderGlobalFooter, showToast } from './components/ui.js?v=20261219f';
import { icon, getInitials, escapeHtml, downloadWaitHref, isArchiveDownloadUrl } from './utils/format.js?v=20261219f';
import { APP_VERSION } from './data/updates.js?v=20261219f';
import { initDevicePreview, mountDevicePreview } from './components/devicePreview.js?v=20261219f';
import { mountUserMenu } from './components/userMenu.js?v=20261219f';
import { initMobileDrawer } from './components/mobileDrawer.js?v=20261219f';
import { recordRouteActivity, recordReaderActivity, getCachedStreak } from './services/activityService.js?v=20261219f';
import { checkAnnouncementNotification } from './services/notificationService.js?v=20261219f';

import { renderExplorePage } from './pages/explorePage.js?v=20261219f';
// Non-home pages load on demand (dynamic import) so first paint ships
// ~110KB less JS; the router awaits handlers and keeps their cleanup.
const lazyPage = (path, name) => async (ctx) => (await import(path))[name](ctx);
const renderHubPage = lazyPage('./pages/hubPage.js?v=20261219f', 'renderHubPage');
const renderBengaliPage = lazyPage('./pages/bengaliPage.js?v=20261219f', 'renderBengaliPage');
const renderSearchPage = lazyPage('./pages/searchPage.js?v=20261219f', 'renderSearchPage');
const renderItemDetailsPage = lazyPage('./pages/itemDetailsPage.js?v=20261219f', 'renderItemDetailsPage');
const renderBookReaderPage = lazyPage('./pages/bookReaderPage.js?v=20261219f', 'renderBookReaderPage');
const renderImageLightboxPage = lazyPage('./pages/imageLightboxPage.js?v=20261219f', 'renderImageLightboxPage');
const renderVideoWatchPage = lazyPage('./pages/videoWatchPage.js?v=20261219f', 'renderVideoWatchPage');
const renderAudioPlayerPage = lazyPage('./pages/audioPlayerPage.js?v=20261219f', 'renderAudioPlayerPage');
const renderCreatorPage = lazyPage('./pages/creatorPage.js?v=20261219f', 'renderCreatorPage');
const renderUpdatesPage = lazyPage('./pages/updatesPage.js?v=20261219f', 'renderUpdatesPage');
const renderFeaturesPage = lazyPage('./pages/featuresPage.js?v=20261219f', 'renderFeaturesPage');
const renderLoginPage = lazyPage('./pages/authPages.js?v=20261219f', 'renderLoginPage');
const renderSignupPage = lazyPage('./pages/authPages.js?v=20261219f', 'renderSignupPage');
const renderDashboardPage = lazyPage('./pages/dashboardPage.js?v=20261219f', 'renderDashboardPage');
const renderAdminPage = lazyPage('./pages/adminPage.js?v=20261219f', 'renderAdminPage');
const renderProPage = lazyPage('./pages/proPage.js?v=20261219f', 'renderProPage');
const renderDonatePage = lazyPage('./pages/donatePage.js?v=20261219f', 'renderDonatePage');
const renderProductsPage = lazyPage('./pages/productsPage.js?v=20261219f', 'renderProductsPage');
const renderProductDetailPage = lazyPage('./pages/productsPage.js?v=20261219f', 'renderProductDetailPage');
const renderBlogPage = lazyPage('./pages/blogPage.js?v=20261219f', 'renderBlogPage');
const renderBlogPostPage = lazyPage('./pages/blogPage.js?v=20261219f', 'renderBlogPostPage');
const renderAboutPage = lazyPage('./pages/staticPages.js?v=20261219f', 'renderAboutPage');
const renderContactPage = lazyPage('./pages/staticPages.js?v=20261219f', 'renderContactPage');
const renderPrivacyPage = lazyPage('./pages/staticPages.js?v=20261219f', 'renderPrivacyPage');
const renderTermsPage = lazyPage('./pages/staticPages.js?v=20261219f', 'renderTermsPage');
const renderDmcaPage = lazyPage('./pages/staticPages.js?v=20261219f', 'renderDmcaPage');
const renderFaqPage = lazyPage('./pages/staticPages.js?v=20261219f', 'renderFaqPage');
const renderDownloadPage = lazyPage('./pages/downloadPage.js?v=20261219f', 'renderDownloadPage');
const renderLeaderboardPage = lazyPage('./pages/leaderboardPage.js?v=20261219f', 'renderLeaderboardPage');
const renderLibraryPage = lazyPage('./pages/libraryToolsPage.js?v=20261219f', 'renderLibraryPage');
const renderToolsSettingsPage = lazyPage('./pages/libraryToolsPage.js?v=20261219f', 'renderToolsSettingsPage');

const PRIMARY_NAV = [
  { href: '/', label: 'Explore', icon: 'explore', match: (p) => p === '/' },
  { href: '/books', label: 'Books', icon: 'books', match: (p) => p.startsWith('/books') || p.startsWith('/book/') || p.startsWith('/read/') },
  { href: '/audio', label: 'Audio', icon: 'audio', match: (p) => p === '/audio' || p.startsWith('/audio/') },
  { href: '/video', label: 'Video', icon: 'video', match: (p) => p.startsWith('/video') || p.startsWith('/watch/') },
  { href: '/images', label: 'Images', icon: 'images', match: (p) => p.startsWith('/images') || p.startsWith('/image/') },
  { href: '/software', label: 'Software', icon: 'software', match: (p) => p.startsWith('/software') }
];

// Sidebar-only extra (the mobile bottom bar is PRIMARY_NAV alone, so
// it stays at six tabs); the drawer and footer link here too.
const BENGALI_NAV = { href: '/bengali', label: 'বাংলা · Bengali', icon: 'books', match: (p) => p.startsWith('/bengali') };

// Personal Vault — sign-in lives in the sidebar user card, not here.
const personalNav = () => [
  { href: '/library', label: 'My Library', icon: 'bookmark', match: (p) => p.startsWith('/library') },
  { href: '/tools', label: 'Studio Tools', icon: 'tools', match: (p) => p.startsWith('/tools') },
  { href: '/settings', label: 'Settings', icon: 'settings', match: (p) => p.startsWith('/settings') }
];

// App — version/features stay discoverable below Personal Vault.
// (Admin Dashboard rides along here for local admins; the user card
// below links to My Dashboard, so neither dashboard is orphaned.)
const appNav = () => {
  const user = authStore.currentUser();
  return [
    ...(user?.role === 'admin'
      ? [{ href: '/admin', label: 'Admin Dashboard', icon: 'lock', match: (p) => p.startsWith('/admin') }]
      : []),
    { href: '/leaderboard', label: 'Leaderboard', icon: 'trophy', match: (p) => p.startsWith('/leaderboard') },
    { href: '/blog', label: 'Blog', icon: 'books', match: (p) => p.startsWith('/blog') },
    { href: '/products', label: 'Products', icon: 'bookmark', match: (p) => p.startsWith('/products') || p.startsWith('/product/') },
    { href: '/pro', label: 'Go Pro', icon: 'check', match: (p) => p === '/pro' },
    { href: '/donate', label: 'Donate', icon: 'share', match: (p) => p.startsWith('/donate') },
    { href: '/updates', label: 'Version & Updates', icon: 'clock', match: (p) => p.startsWith('/updates') },
    { href: '/features', label: 'Features', icon: 'check', match: (p) => p.startsWith('/features') }
  ];
};

const router = new Router();

function renderShell(activePath = '/') {
  const shell = document.getElementById('app-shell');
  const st = libraryStore.getState();
  shell.classList.toggle('sidebar-collapsed', Boolean(st.settings.sidebarCollapsed));

  // Desktop Sidebar
  const sidebar = document.getElementById('sidebar');
  if (sidebar) {
    const collapsed = Boolean(st.settings.sidebarCollapsed);
    const user = authStore.currentUser();
    const sidebarLinks = (items) => items.map((item) => `
            <a href="${item.href}" class="sidebar-link ${item.match(activePath) ? 'active' : ''}" ${item.match(activePath) ? 'aria-current="page"' : ''} title="${item.label}" data-nav>
              ${icon(item.icon, 20)}
              <span>${item.label}</span>
              ${item.href === '/library' && st.bookmarks.length ? `<span class="nav-badge">${st.bookmarks.length}</span>` : ''}
            </a>
          `).join('');

    sidebar.innerHTML = `
      <div class="sidebar-brand">
        <a href="/" class="brand-logo-link" data-nav aria-label="LibraVault Home">
          <span class="brand-mark">L</span>
          <span class="brand-text">
            <span class="brand-wordmark">LIBRAVAULT</span>
            <span class="brand-version">v${APP_VERSION}</span>
          </span>
        </a>
        <button type="button" class="sidebar-collapse-btn" id="sidebar-collapse-btn" title="${collapsed ? 'Expand sidebar' : 'Collapse sidebar'}" aria-label="${collapsed ? 'Expand sidebar' : 'Collapse sidebar'}" aria-expanded="${!collapsed}">
          ${icon(collapsed ? 'panelLeftOpen' : 'panelLeftClose', 20)}
        </button>
      </div>

      <div class="sidebar-section">
        <div class="sidebar-section-label">Open Archives</div>
        <nav class="sidebar-nav-list" aria-label="Browse archives">
          ${sidebarLinks([...PRIMARY_NAV, BENGALI_NAV])}
        </nav>
      </div>

      <div class="sidebar-section">
        <div class="sidebar-section-label">Personal Vault</div>
        <nav class="sidebar-nav-list" aria-label="Personal vault">
          ${sidebarLinks(personalNav())}
        </nav>
      </div>

      <div class="sidebar-section sidebar-section-app">
        <div class="sidebar-section-label">App</div>
        <nav class="sidebar-nav-list" aria-label="App">
          ${sidebarLinks(appNav())}
        </nav>
      </div>

      <div class="sidebar-user-wrap">
        <div class="sidebar-user-card">
          <a href="${user ? '/dashboard' : '/login'}" class="sidebar-user-identity" data-nav title="${user ? 'My Dashboard' : 'Log In'}">
            <span class="sidebar-user-avatar" aria-hidden="true">${user ? escapeHtml(getInitials(user.name)) : 'G'}</span>
            <span class="sidebar-user-meta">
              <span class="sidebar-user-name">${user ? escapeHtml(user.name) : 'Guest'}</span>
              <span class="sidebar-user-sub">${user ? escapeHtml(user.role === 'admin' ? `Admin · ${user.email}` : user.email) : 'Browsing as guest'}${getCachedStreak() > 0 ? ` · 🔥 ${getCachedStreak()}` : ''}</span>
            </span>
          </a>
          ${user
            ? `<button type="button" class="sidebar-user-action" id="sidebar-logout-btn" title="Log Out" aria-label="Log Out">
                 ${icon('logout', 18)}
                 <span>Log Out</span>
               </button>`
            : `<a href="/login" class="sidebar-user-action ${activePath.startsWith('/login') || activePath.startsWith('/signup') ? 'active' : ''}" data-nav title="Log In" aria-label="Log In">
                 ${icon('login', 18)}
                 <span>Log In</span>
               </a>`}
        </div>
      </div>
    `;

    sidebar.querySelector('#sidebar-collapse-btn')?.addEventListener('click', () => {
      const next = !libraryStore.getState().settings.sidebarCollapsed;
      libraryStore.updateSettings({ sidebarCollapsed: next });
      shell.classList.toggle('sidebar-collapsed', next);
    });

    sidebar.querySelector('#sidebar-logout-btn')?.addEventListener('click', () => {
      authStore.logout();
      router.navigate('/');
    });
  }

  // Mobile Frosted 5-Tab Bottom Bar
  const mobileNav = document.getElementById('mobile-nav');
  if (mobileNav) {
    mobileNav.innerHTML = PRIMARY_NAV.map((item) => `
      <a href="${item.href}" class="mobile-nav-item ${item.match(activePath) ? 'active' : ''}" ${item.match(activePath) ? 'aria-current="page"' : ''} data-nav>
        ${icon(item.icon, 21)}
        <span>${item.label}</span>
      </a>
    `).join('');
  }
}

/* Header style (Settings): compact = always-visible one-row,
   hide-on-scroll = one-row, slides away scrolling down / back on up
   (mobile only), classic = old two-row. CSS keys off the html attribute. */
function applyHeaderStyle() {
  const style = libraryStore.getState().settings.headerStyle || 'hide-on-scroll';
  document.documentElement.setAttribute('data-header-style', style);
  if (style !== 'hide-on-scroll') {
    document.getElementById('topbar')?.classList.remove('topbar-hidden');
  }
}

let lastScrollY = window.scrollY;
window.addEventListener('scroll', () => {
  const topbar = document.getElementById('topbar');
  if (!topbar) return;
  const y = window.scrollY;
  const hideMode = document.documentElement.getAttribute('data-header-style') === 'hide-on-scroll'
    && window.innerWidth <= 767;
  if (!hideMode || y < 90) {
    topbar.classList.remove('topbar-hidden');
  } else if (y > lastScrollY + 8) {
    // Never hide while search is focused or a menu/drawer is open
    if (!topbar.contains(document.activeElement)
      && !document.querySelector('.user-menu:not([hidden])')) {
      topbar.classList.add('topbar-hidden');
    }
  } else if (y < lastScrollY - 8) {
    topbar.classList.remove('topbar-hidden');
  }
  lastScrollY = y;
}, { passive: true });

function renderTopbar() {
  const topbar = document.getElementById('topbar');
  if (!topbar) return;
  const resolvedTheme = document.documentElement.getAttribute('data-theme') || 'dark';

  topbar.innerHTML = `
    <button type="button" class="icon-btn topbar-hamburger" id="mobile-drawer-btn" data-mobile-drawer-open aria-label="Open navigation menu" aria-controls="mobile-drawer" aria-expanded="false">${icon('menu', 20)}</button>
    <a href="/" class="topbar-mobile-brand" data-nav aria-label="LibraVault Home">
      <span class="brand-mark">L</span>
      <span class="brand-wordmark">LIBRAVAULT</span>
      <span class="brand-version" title="Current version" style="color:var(--brand-gold);font-weight:700">v${APP_VERSION}</span>
    </a>

    <form id="global-search-form" class="topbar-search-form" role="search">
      <span class="topbar-search-icon">${icon('search', 18)}</span>
      <input
        id="global-search-input"
        type="search"
        class="topbar-search-input"
        placeholder="Search books, audio, films…"
        aria-label="Global archive search"
      />
    </form>

    <div class="topbar-actions">
      <a href="/library" class="icon-btn" title="My Library" aria-label="My Library" data-nav>${icon('bookmark', 19)}</a>
      <a href="/tools" class="icon-btn" title="Studio Tools & Reading Goal" aria-label="Studio Tools" data-nav>${icon('tools', 19)}</a>
      <span id="device-preview-slot"></span>
      <button type="button" class="icon-btn" id="theme-toggle-btn" title="Switch Dark / Light Theme" aria-label="Toggle dark and light theme">
        ${icon(resolvedTheme === 'dark' ? 'sun' : 'moon', 19)}
      </button>
      <span id="user-menu-slot"></span>
    </div>
  `;

  topbar.querySelector('#global-search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = topbar.querySelector('#global-search-input')?.value.trim() || '';
    router.navigate(`/search${val ? `?q=${encodeURIComponent(val)}` : ''}`);
  });

  topbar.querySelector('#theme-toggle-btn')?.addEventListener('click', () => {
    libraryStore.toggleTheme();
    const nowTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    topbar.querySelector('#theme-toggle-btn').innerHTML = icon(nowTheme === 'dark' ? 'sun' : 'moon', 19);
  });

  // Device button (desktop-only, hidden <900px) + user dropdown, mounted
  // into their topbar slots on every render so auth changes stay in sync.
  mountDevicePreview(topbar.querySelector('#device-preview-slot'));
  mountUserMenu(topbar.querySelector('#user-menu-slot'), {
    navigate: (path) => router.navigate(path)
  });
}

// Register all clean SEO routes
router.add('/', (ctx) => renderExplorePage(ctx));
router.add('/books', (ctx) => renderHubPage({ ...ctx, hubKey: 'books' }));
router.add('/audio', (ctx) => renderHubPage({ ...ctx, hubKey: 'audio' }));
router.add('/video', (ctx) => renderHubPage({ ...ctx, hubKey: 'video' }));
router.add('/images', (ctx) => renderHubPage({ ...ctx, hubKey: 'images' }));
router.add('/software', (ctx) => renderHubPage({ ...ctx, hubKey: 'software' }));
router.add('/bengali', (ctx) => renderBengaliPage(ctx));
router.add('/search', (ctx) => renderSearchPage(ctx));
router.add('/item/:id', (ctx) => renderItemDetailsPage(ctx));
router.add('/book/:id', (ctx) => renderItemDetailsPage(ctx));
router.add('/read/:id', (ctx) => renderBookReaderPage(ctx));
router.add('/image/:id', (ctx) => renderImageLightboxPage(ctx));
router.add('/watch/:id', (ctx) => renderVideoWatchPage(ctx));
router.add('/audio/:id', (ctx) => renderAudioPlayerPage(ctx));
router.add('/creator/:name', (ctx) => renderCreatorPage(ctx));
router.add('/library', (ctx) => renderLibraryPage(ctx));
router.add('/tools', (ctx) => renderToolsSettingsPage({ ...ctx, mode: 'tools' }));
router.add('/settings', (ctx) => renderToolsSettingsPage({ ...ctx, mode: 'settings' }));
router.add('/features', (ctx) => renderFeaturesPage(ctx));
router.add('/updates', (ctx) => renderUpdatesPage(ctx));
router.add('/login', (ctx) => renderLoginPage(ctx));
router.add('/signup', (ctx) => renderSignupPage(ctx));
router.add('/dashboard', (ctx) => renderDashboardPage(ctx));
router.add('/leaderboard', (ctx) => renderLeaderboardPage(ctx));
router.add('/admin', (ctx) => renderAdminPage(ctx));
router.add('/download', (ctx) => renderDownloadPage(ctx));
router.add('/pro', (ctx) => renderProPage(ctx));
router.add('/donate', (ctx) => renderDonatePage(ctx));
router.add('/products', (ctx) => renderProductsPage(ctx));
router.add('/product/:id', (ctx) => renderProductDetailPage(ctx));
router.add('/blog', (ctx) => renderBlogPage(ctx));
router.add('/blog/:slug', (ctx) => renderBlogPostPage(ctx));
router.add('/about', (ctx) => renderAboutPage(ctx));
router.add('/contact', (ctx) => renderContactPage(ctx));
router.add('/privacy', (ctx) => renderPrivacyPage(ctx));
router.add('/terms', (ctx) => renderTermsPage(ctx));
router.add('/dmca', (ctx) => renderDmcaPage(ctx));
router.add('/faq', (ctx) => renderFaqPage(ctx));

// Download buttons: plain click goes via the waiting page; the href stays
// the direct archive.org file so right-click / ctrl-click still work direct.
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-download-wait]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
  if (!isArchiveDownloadUrl(a.href)) return;
  e.preventDefault();
  recordReaderActivity('download'); // streak/leaderboard activity
  router.navigate(downloadWaitHref(a.href, a.dataset.dlName || '', a.dataset.dlSize || ''));
});
// Copy-link icon beside every download action: copies the shareable
// waiting-page URL so the direct download link can be shared anywhere.
// Injected globally so dynamic anchors (audio chapter, video variant,
// image) always stay in sync — the URL is read from the anchor at click.
async function copyTextWithFallback(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}
function enhanceDownloadCopyButtons(scope = document) {
  scope.querySelectorAll?.('a[data-download-wait]:not([data-copy-enhanced])').forEach((a) => {
    if (!isArchiveDownloadUrl(a.href) || a.parentElement?.classList.contains('copy-dl-wrap')) return;
    a.dataset.copyEnhanced = '1';
    const wrap = document.createElement('span');
    wrap.className = 'copy-dl-wrap';
    a.parentNode.insertBefore(wrap, a);
    wrap.appendChild(a);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy-dl-btn';
    btn.title = 'Copy download link';
    btn.setAttribute('aria-label', 'Copy download link');
    btn.innerHTML = icon('copy', 16);
    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const shareUrl = 'https://ebookmela.co.in' + downloadWaitHref(a.href, a.dataset.dlName || '', a.dataset.dlSize || '');
      const ok = await copyTextWithFallback(shareUrl);
      if (ok) {
        btn.innerHTML = icon('check', 16);
        btn.classList.add('copied');
        btn.title = 'Copied';
        showToast('Download link copied');
        setTimeout(() => {
          btn.innerHTML = icon('copy', 16);
          btn.classList.remove('copied');
          btn.title = 'Copy download link';
        }, 1600);
      } else {
        showToast('Ready to share: ' + shareUrl);
      }
    });
    wrap.appendChild(btn);
  });
}
enhanceDownloadCopyButtons();
new MutationObserver(() => enhanceDownloadCopyButtons()).observe(document.body, { childList: true, subtree: true });

router.setNotFound(({ root, pathname }) => {
  document.title = 'Page not found | LibraVault';
  root.innerHTML = `<section style="max-width:560px;margin:12vh auto;text-align:center;padding:0 20px">
    <h1 style="font-size:2rem;margin-bottom:10px">404 — Page not found</h1>
    <p style="opacity:.75;margin-bottom:22px">“${pathname.replace(/</g, '&lt;')}” does not exist in LibraVault. The link may be old or mistyped.</p>
    <p><a href="/" data-nav class="btn-gold" style="padding:10px 22px;border-radius:999px;text-decoration:none">Back to Explore</a>
    <a href="/search" data-nav style="margin-left:14px">Search the archive</a></p></section>`;
});

// Announcement bar from admin settings (demo/Firebase data layer).
// Opted-in readers also get it as a local notification when it changes
// (checked on load, and live when another tab saves a new announcement).
function applyAnnouncement() {
  return import('./services/dataService.js?v=20261219f').then(async ({ getSettings, refreshSettings }) => {
    await refreshSettings().catch(() => {});
    const bar = document.getElementById('announcement-bar');
    const text = (getSettings()?.announcement || '').trim();
    if (bar) { bar.textContent = text; bar.hidden = !text; }
    checkAnnouncementNotification(text).catch(() => {});
  }).catch(() => {});
}
applyAnnouncement();
window.addEventListener('storage', (e) => {
  if (e.key === 'libravault_db_v1' || e.key === 'libravault_settings_cache_v1') applyAnnouncement();
});

// Initialize application
libraryStore.applyTheme();
applyHeaderStyle();
renderTopbar();
renderGlobalFooter();
audioEngine.init((path) => router.navigate(path));

// Keep sidebar badge & theme toggle synced when store updates
libraryStore.subscribe(() => {
  const path = router.getCurrentPath().split('?')[0];
  applyHeaderStyle();
  renderShell(path);
  const btn = document.getElementById('theme-toggle-btn');
  if (btn) {
    const nowTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    btn.innerHTML = icon(nowTheme === 'dark' ? 'sun' : 'moon', 19);
  }
});

authStore.subscribe(() => {
  renderShell(router.getCurrentPath().split('?')[0]);
  renderTopbar();
  recordRouteActivity(router.getCurrentPath()); // login counts as today's visit
});

// Refresh the sidebar flame once today's activity lands.
window.addEventListener('libravault-activity', () => {
  renderShell(router.getCurrentPath().split('?')[0]);
});

// Listen for system theme changes when user chose "System Auto"
window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
  if (libraryStore.getState().settings.themeMode === 'system') {
    libraryStore.applyTheme('system');
  }
});

router.start((pathname) => {
  renderShell(pathname);
  audioEngine.renderMiniPlayer();
  recordRouteActivity(pathname); // daily visit + read/play streak activity
});

initDevicePreview();
initMobileDrawer({ navigate: (path) => router.navigate(path) });

// PWA: register service worker (app shell only)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js?v=20261218b').catch(() => {}));
}
