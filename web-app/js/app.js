/**
 * LibraVault Web App Bootstrap
 * Wires together Theme, Responsive Shell (Desktop Sidebar, Sticky Topbar, Mobile 5-Tab Nav,
 * Luxury Footer), Persistent Audio Engine, and Clean History API Routes.
 */
import { Router } from './router.js?v=20261222c';
import { libraryStore } from './store/libraryStore.js?v=20261222c';
import { authStore } from './store/authStore.js?v=20261222c';
import { renderGlobalFooter, showToast } from './components/ui.js?v=20261222c';
import { icon, getInitials, escapeHtml, downloadWaitHref, isArchiveDownloadUrl } from './utils/format.js?v=20261222c';
import { APP_VERSION } from './config/version.js?v=20261222c';
import { mountUserMenu } from './components/userMenu.js?v=20261222c';
import { avatarHtml } from './components/avatar.js?v=20261222c';
import { initMobileDrawer } from './components/mobileDrawer.js?v=20261222c';
import { recordRouteActivity, recordReaderActivity, getCachedStreak } from './services/activityService.js?v=20261222c';
import { trackEvent } from './services/analytics.js?v=20261222c';
import { checkAnnouncementNotification } from './services/notificationService.js?v=20261222c';
import { t, initI18n, onLangChange } from './i18n.js?v=20261222c';
import { languageTopButtonHtml, languageSidebarButtonHtml, languageCategoryItems } from './components/languageTriggers.js?v=20261222c';
import { applyRouteSeo, setSeoOverrides } from './utils/seo.js?v=20261222c';

import { renderExplorePage } from './pages/explorePage.js?v=20261222c';
// Non-home pages load on demand (dynamic import) so first paint ships
// ~110KB less JS; the router awaits handlers and keeps their cleanup.
const lazyPage = (path, name) => async (ctx) => (await import(path))[name](ctx);
// players.css loads on demand (see index.html): pages using watch/audio/
// reader/lightbox styles — or the follow pill — wait for it before
// rendering, so they never paint unstyled; other routes never fetch it.
const lazyPlayerPage = (path, name) => async (ctx) => {
  await (window.__lvEnsurePlayersCss ? window.__lvEnsurePlayersCss() : Promise.resolve()).catch(() => {});
  return (await import(path))[name](ctx);
};
const renderHubPage = lazyPage('./pages/hubPage.js?v=20261222c', 'renderHubPage');
const renderBengaliPage = lazyPage('./pages/bengaliPage.js?v=20261222c', 'renderBengaliPage');
const renderLanguagePage = lazyPage('./pages/languagePage.js?v=20261222c', 'renderLanguagePage');
const renderSearchPage = lazyPage('./pages/searchPage.js?v=20261222c', 'renderSearchPage');
const renderItemDetailsPage = lazyPlayerPage('./pages/itemDetailsPage.js?v=20261222c', 'renderItemDetailsPage');
const renderBookReaderPage = lazyPlayerPage('./pages/bookReaderPage.js?v=20261222c', 'renderBookReaderPage');
const renderImageLightboxPage = lazyPlayerPage('./pages/imageLightboxPage.js?v=20261222c', 'renderImageLightboxPage');
const renderVideoWatchPage = lazyPlayerPage('./pages/videoWatchPage.js?v=20261222c', 'renderVideoWatchPage');
const renderAudioPlayerPage = lazyPlayerPage('./pages/audioPlayerPage.js?v=20261222c', 'renderAudioPlayerPage');
const renderCreatorPage = lazyPlayerPage('./pages/creatorPage.js?v=20261222c', 'renderCreatorPage');
const renderTagPage = lazyPage('./pages/taxonomyPage.js?v=20261222c', 'renderTagPage');
const renderArchiveCollectionPage = lazyPage('./pages/taxonomyPage.js?v=20261222c', 'renderArchiveCollectionPage');
const renderUploaderPage = lazyPage('./pages/taxonomyPage.js?v=20261222c', 'renderUploaderPage');
const renderYearPage = lazyPage('./pages/facetPage.js?v=20261222c', 'renderYearPage');
const renderPublisherPage = lazyPage('./pages/facetPage.js?v=20261222c', 'renderPublisherPage');
const renderUpdatesPage = lazyPage('./pages/updatesPage.js?v=20261222c', 'renderUpdatesPage');
const renderFeaturesPage = lazyPage('./pages/featuresPage.js?v=20261222c', 'renderFeaturesPage');
const renderLoginPage = lazyPage('./pages/authPages.js?v=20261222c', 'renderLoginPage');
const renderSignupPage = lazyPage('./pages/authPages.js?v=20261222c', 'renderSignupPage');
const renderDashboardPage = lazyPlayerPage('./pages/dashboardPage.js?v=20261222c', 'renderDashboardPage');
const renderAdminPage = lazyPage('./pages/adminPage.js?v=20261222c', 'renderAdminPage');
const renderProPage = lazyPage('./pages/proPage.js?v=20261222c', 'renderProPage');
const renderDonatePage = lazyPage('./pages/donatePage.js?v=20261222c', 'renderDonatePage');
const renderProductsPage = lazyPage('./pages/productsPage.js?v=20261222c', 'renderProductsPage');
const renderProductDetailPage = lazyPage('./pages/productsPage.js?v=20261222c', 'renderProductDetailPage');
const renderBlogPage = lazyPage('./pages/blogPage.js?v=20261222c', 'renderBlogPage');
const renderBlogPostPage = lazyPage('./pages/blogPage.js?v=20261222c', 'renderBlogPostPage');
const renderAboutPage = lazyPage('./pages/staticPages.js?v=20261222c', 'renderAboutPage');
const renderContactPage = lazyPage('./pages/staticPages.js?v=20261222c', 'renderContactPage');
const renderPrivacyPage = lazyPage('./pages/staticPages.js?v=20261222c', 'renderPrivacyPage');
const renderTermsPage = lazyPage('./pages/staticPages.js?v=20261222c', 'renderTermsPage');
const renderDmcaPage = lazyPage('./pages/staticPages.js?v=20261222c', 'renderDmcaPage');
const renderFaqPage = lazyPage('./pages/staticPages.js?v=20261222c', 'renderFaqPage');
const renderDownloadPage = lazyPage('./pages/downloadPage.js?v=20261222c', 'renderDownloadPage');
const renderLeaderboardPage = lazyPage('./pages/leaderboardPage.js?v=20261222c', 'renderLeaderboardPage');
const renderLibraryPage = lazyPage('./pages/libraryToolsPage.js?v=20261222c', 'renderLibraryPage');
const renderOfflineListPage = lazyPage('./pages/offlinePage.js?v=20261222c', 'renderOfflineListPage');
const renderOfflineReaderPage = lazyPage('./pages/offlinePage.js?v=20261222c', 'renderOfflineReaderPage');
const renderToolsSettingsPage = lazyPage('./pages/libraryToolsPage.js?v=20261222c', 'renderToolsSettingsPage');
const renderWishlistPage = lazyPage('./pages/commercePages.js?v=20261222c', 'renderWishlistPage');
const renderQuizPage = lazyPage('./pages/commercePages.js?v=20261222c', 'renderQuizPage');
const renderRedeemPage = lazyPage('./pages/commercePages.js?v=20261222c', 'renderRedeemPage');
const renderCollectionsPage = lazyPage('./pages/collectionsPage.js?v=20261222c', 'renderCollectionsPage');
const renderCollectionPage = lazyPage('./pages/collectionsPage.js?v=20261222c', 'renderCollectionPage');

const PRIMARY_NAV = [
  { href: '/', labelKey: 'explore', icon: 'explore', match: (p) => p === '/' },
  { href: '/books', labelKey: 'books', icon: 'books', match: (p) => p.startsWith('/books') || p.startsWith('/book/') || p.startsWith('/read/') },
  { href: '/audio', labelKey: 'audio', icon: 'audio', match: (p) => p === '/audio' || p.startsWith('/audio/') },
  { href: '/video', labelKey: 'video', icon: 'video', match: (p) => p.startsWith('/video') || p.startsWith('/watch/') },
  { href: '/images', labelKey: 'images', icon: 'images', match: (p) => p.startsWith('/images') || p.startsWith('/image/') },
  { href: '/software', labelKey: 'software', icon: 'software', match: (p) => p.startsWith('/software') }
];

// Language categories live in their own sidebar/drawer section
// (languageCategoryItems in components/languageTriggers.js), separate
// from the media-type nav above; Bengali keeps its curated /bengali
// page there. The mobile bottom bar is PRIMARY_NAV alone (six tabs).
const navLabel = (item) => (item.labelKey ? t(item.labelKey) : item.label);

// Personal Vault — sign-in lives in the sidebar user card, not here.
const personalNav = () => [
  { href: '/library', labelKey: 'myLibrary', icon: 'bookmark', match: (p) => p.startsWith('/library') || p.startsWith('/offline') },
  { href: '/collections', labelKey: 'collections', icon: 'files', match: (p) => p.startsWith('/collection') },
  { href: '/wishlist', labelKey: 'wishlist', icon: 'heart', match: (p) => p.startsWith('/wishlist') },
  { href: '/tools', labelKey: 'studioTools', icon: 'tools', match: (p) => p.startsWith('/tools') },
  { href: '/settings', labelKey: 'settings', icon: 'settings', match: (p) => p.startsWith('/settings') }
];

// App — version/features stay discoverable below Personal Vault.
// (Admin Dashboard rides along here for local admins; the user card
// below links to My Dashboard, so neither dashboard is orphaned.)
const appNav = () => {
  const user = authStore.currentUser();
  return [
    ...(user?.role === 'admin'
      ? [{ href: '/admin', labelKey: 'adminDashboard', icon: 'lock', match: (p) => p.startsWith('/admin') }]
      : []),
    { href: '/leaderboard', labelKey: 'leaderboard', icon: 'trophy', match: (p) => p.startsWith('/leaderboard') },
    { href: '/quiz', labelKey: 'dailyQuiz', icon: 'trophy', match: (p) => p.startsWith('/quiz') },
    { href: '/blog', labelKey: 'blog', icon: 'books', match: (p) => p.startsWith('/blog') },
    { href: '/products', labelKey: 'products', icon: 'bookmark', match: (p) => p.startsWith('/products') || p.startsWith('/product/') },
    { href: '/pro', labelKey: 'goPro', icon: 'check', match: (p) => p === '/pro' },
    { href: '/redeem', labelKey: 'giftRedeem', icon: 'gift', match: (p) => p.startsWith('/redeem') || p.startsWith('/gift') },
    { href: '/donate', labelKey: 'donate', icon: 'share', match: (p) => p.startsWith('/donate') },
    { href: '/updates', labelKey: 'versionUpdates', icon: 'clock', match: (p) => p.startsWith('/updates') },
    { href: '/features', labelKey: 'features', icon: 'check', match: (p) => p.startsWith('/features') }
  ];
};

const router = new Router();

/* Shell extras that first paint does not need (audio engine, device
   preview, install banner, collection ＋ buttons, announcement
   refresh) lazy-load on browser idle or first interaction,
   whichever comes first — they stay off the initial JS graph and
   out of the boot main-thread task, with no visible change: the
   mini player starts empty, the device button is desktop-only,
   the install banner already waited 2.5s, and the announcement
   paints from cache first. */
const scheduleLazy = (fn, timeout = 2500) => {
  let done = false;
  const run = () => { if (done) return; done = true; fn(); };
  window.addEventListener('pointerdown', run, { once: true, passive: true });
  window.addEventListener('keydown', run, { once: true });
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout });
  else setTimeout(run, timeout);
};

// Item-route gates load with the item routes they guard, not at boot.
// The router awaits handlers, so the async wrapper keeps cleanup.
const withAdultGate = (handler, kind = 'item') => async (ctx) =>
  (await import('./pages/adultGate.js?v=20261222c')).withAdultGate(handler, kind)(ctx);
const withSafeModeGuard = (handler, kind) => async (ctx) =>
  (await import('./pages/safeModeGuard.js?v=20261222c')).withSafeModeGuard(handler, kind)(ctx);

let audioEngineRef = null;
const ensureAudioEngine = () => {
  if (audioEngineRef) return Promise.resolve(audioEngineRef);
  return import('./components/audioEngine.js?v=20261222c')
    .then((m) => {
      audioEngineRef = m.audioEngine;
      audioEngineRef.init((path) => router.navigate(path));
      audioEngineRef.renderMiniPlayer();
      return audioEngineRef;
    })
    .catch(() => null);
};

let devicePreviewMod = null;
let devicePreviewWanted = false;
function mountDevicePreviewLazy(slot) {
  if (!slot || window.self !== window.top) return; // no slot / preview frame
  if (devicePreviewMod) { devicePreviewMod.mountDevicePreview(slot); return; }
  if (!window.matchMedia('(min-width: 900px)').matches) return; // hidden <900px
  if (devicePreviewWanted) return;
  devicePreviewWanted = true;
  scheduleLazy(() => {
    import('./components/devicePreview.js?v=20261222c')
      .then((m) => {
        devicePreviewMod = m;
        m.mountDevicePreview(document.getElementById('device-preview-slot'));
      })
      .catch(() => {});
  });
}

/* Dashboard routes (/admin, /dashboard) render their own shell
   (.dash-shell in css/layout.css), so the site chrome — sidebar,
   topbar, footer, mobile tab bar, announcement bar, install prompt —
   is hidden via the `dashboard-route` class on <html> + <body>.
   The mini player stays. index.html's pre-paint script sets the
   class on <html> before first paint for direct loads; this keeps
   it in sync on SPA navigation (initial call + router.start). */
const DASHBOARD_ROUTES = new Set(['/admin', '/dashboard']);
function applyDashboardRouteClass(pathname = window.location.pathname) {
  const clean = (pathname || '').split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  const isDashboard = DASHBOARD_ROUTES.has(clean);
  document.documentElement.classList.toggle('dashboard-route', isDashboard);
  document.body?.classList.toggle('dashboard-route', isDashboard);
  return isDashboard;
}
applyDashboardRouteClass();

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
            <a href="${item.href}" class="sidebar-link ${item.match(activePath) ? 'active' : ''}" ${item.match(activePath) ? 'aria-current="page"' : ''} title="${navLabel(item)}" data-nav>
              ${icon(item.icon, 20)}
              <span>${navLabel(item)}</span>
              ${item.href === '/library' && st.bookmarks.length ? `<span class="nav-badge">${st.bookmarks.length}</span>` : ''}
            </a>
          `).join('');

    sidebar.innerHTML = `
      <div class="sidebar-brand">
        <a href="/" class="brand-logo-link" data-nav aria-label="${t('home')}">
          <span class="brand-mark">L</span>
          <span class="brand-text">
            <span class="brand-wordmark">LIBRAVAULT</span>
            <span class="brand-version">v${APP_VERSION}</span>
          </span>
        </a>
        <button type="button" class="sidebar-collapse-btn" id="sidebar-collapse-btn" title="${collapsed ? t('expandSidebar') : t('collapseSidebar')}" aria-label="${collapsed ? t('expandSidebar') : t('collapseSidebar')}" aria-expanded="${!collapsed}">
          ${icon(collapsed ? 'panelLeftOpen' : 'panelLeftClose', 20)}
        </button>
      </div>

      <div class="sidebar-section">
        <div class="sidebar-section-label">${t('openArchives')}</div>
        <nav class="sidebar-nav-list" aria-label="${t('openArchives')}">
          ${sidebarLinks(PRIMARY_NAV)}
        </nav>
      </div>

      <div class="sidebar-section sidebar-section-categories">
        <div class="sidebar-section-label">${t('languageCategories')}</div>
        <nav class="sidebar-nav-list" aria-label="${t('languageCategories')}">
          ${languageCategoryItems().map((item) => `
            <a href="${item.href}" class="sidebar-link ${item.match(activePath) ? 'active' : ''}" ${item.match(activePath) ? 'aria-current="page"' : ''} title="${item.label}" data-nav>
              <span class="lv-lang-cat-code" aria-hidden="true">${item.archive.toUpperCase()}</span>
              <span>${item.label}</span>
            </a>`).join('')}
          <button type="button" class="sidebar-link lv-lang-allbtn" data-lang-open aria-haspopup="dialog" aria-expanded="false" title="${t('allLanguages')}">
            ${icon('globe', 20)}
            <span>${t('allLanguages')}</span>
          </button>
        </nav>
      </div>

      <div class="sidebar-section">
        <div class="sidebar-section-label">${t('personalVault')}</div>
        <nav class="sidebar-nav-list" aria-label="${t('personalVault')}">
          ${sidebarLinks(personalNav())}
        </nav>
      </div>

      <div class="sidebar-section sidebar-section-app">
        <div class="sidebar-section-label">${t('app')}</div>
        <nav class="sidebar-nav-list" aria-label="${t('app')}">
          ${sidebarLinks(appNav())}
        </nav>
      </div>

      <div class="sidebar-user-wrap">
        ${languageSidebarButtonHtml()}
        <div class="sidebar-user-card">
          <a href="${user ? '/dashboard' : '/login'}" class="sidebar-user-identity" data-nav title="${user ? t('myDashboard') : t('logIn')}">
            ${user ? avatarHtml(user, 'sidebar-user-avatar') : '<span class="sidebar-user-avatar" aria-hidden="true">G</span>'}
            <span class="sidebar-user-meta">
              <span class="sidebar-user-name">${user ? escapeHtml(user.name) : t('guest')}</span>
              <span class="sidebar-user-sub">${user ? escapeHtml(user.role === 'admin' ? `Admin · ${user.email}` : user.email) : t('browsingAsGuest')}${getCachedStreak() > 0 ? ` · 🔥 ${getCachedStreak()}` : ''}</span>
            </span>
          </a>
          ${user
            ? `<button type="button" class="sidebar-user-action" id="sidebar-logout-btn" title="${t('logOut')}" aria-label="${t('logOut')}">
                 ${icon('logout', 18)}
                 <span>${t('logOut')}</span>
               </button>`
            : `<a href="/login" class="sidebar-user-action ${activePath.startsWith('/login') || activePath.startsWith('/signup') ? 'active' : ''}" data-nav title="${t('logIn')}" aria-label="${t('logIn')}">
                 ${icon('login', 18)}
                 <span>${t('logIn')}</span>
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
        <span>${navLabel(item)}</span>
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
    <button type="button" class="icon-btn topbar-hamburger" id="mobile-drawer-btn" data-mobile-drawer-open aria-label="${t('openMenu')}" aria-controls="mobile-drawer" aria-expanded="false">${icon('menu', 20)}</button>
    <a href="/" class="topbar-mobile-brand" data-nav aria-label="${t('home')}">
      <span class="brand-mark">L</span>
      <span class="brand-wordmark">LIBRAVAULT</span>
      <span class="brand-version" title="${t('currentVersion')}" style="color:var(--brand-gold);font-weight:700">v${APP_VERSION}</span>
    </a>

    <form id="global-search-form" class="topbar-search-form" role="search">
      <span class="topbar-search-icon">${icon('search', 18)}</span>
      <input
        id="global-search-input"
        type="search"
        class="topbar-search-input"
        placeholder="${t('searchPlaceholder')}"
        aria-label="${t('globalSearch')}"
      />
    </form>

    <div class="topbar-actions">
      <a href="/library" class="icon-btn" title="${t('myLibrary')}" aria-label="${t('myLibrary')}" data-nav>${icon('bookmark', 19)}</a>
      <a href="/tools" class="icon-btn" title="${t('studioToolsGoal')}" aria-label="${t('studioTools')}" data-nav>${icon('tools', 19)}</a>
      ${languageTopButtonHtml()}
      <span id="device-preview-slot" style="display:contents"></span>
      <button type="button" class="icon-btn" id="theme-toggle-btn" title="${t('switchTheme')}" aria-label="${t('toggleTheme')}">
        ${icon(resolvedTheme === 'dark' ? 'sun' : 'moon', 19)}
      </button>
      <span id="user-menu-slot"></span>
    </div>
  `;

  topbar.querySelector('#global-search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = topbar.querySelector('#global-search-input')?.value.trim() || '';
    // Analytics: query length + category only, never the query text.
    if (val) {
      try { trackEvent('search', { query_length: val.length, category: 'all', source: 'topbar' }); } catch { /* analytics never blocks search */ }
    }
    router.navigate(`/search${val ? `?q=${encodeURIComponent(val)}` : ''}`);
  });

  topbar.querySelector('#theme-toggle-btn')?.addEventListener('click', () => {
    libraryStore.toggleTheme();
    const nowTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    topbar.querySelector('#theme-toggle-btn').innerHTML = icon(nowTheme === 'dark' ? 'sun' : 'moon', 19);
  });

  // Device button (desktop-only, hidden <900px) + user dropdown, mounted
  // into their topbar slots on every render so auth changes stay in sync.
  mountDevicePreviewLazy(topbar.querySelector('#device-preview-slot'));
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
router.add('/software/:id', withAdultGate((ctx) => renderItemDetailsPage(ctx), 'item'));
router.add('/bengali', (ctx) => renderBengaliPage(ctx));
router.add('/language/:code', (ctx) => renderLanguagePage(ctx));
router.add('/search', (ctx) => renderSearchPage(ctx));
// Item routes sit behind the adult gate (warning mode: 18+ confirm
// first; hide mode / Safe Mode: adult items blocked). Player/reader
// routes keep the Safe Mode license guard outermost, adult gate
// inside it — a licensed adult item in Safe Mode is still blocked
// by the adult gate, an unlicensed one by the license notice.
router.add('/item/:id', withAdultGate((ctx) => renderItemDetailsPage(ctx), 'item'));
router.add('/book/:id', withAdultGate((ctx) => renderItemDetailsPage(ctx), 'read'));
router.add('/read/:id', withSafeModeGuard(withAdultGate((ctx) => renderBookReaderPage(ctx), 'read'), 'read'));
router.add('/image/:id', withSafeModeGuard(withAdultGate((ctx) => renderImageLightboxPage(ctx), 'image'), 'image'));
router.add('/watch/:id', withSafeModeGuard(withAdultGate((ctx) => renderVideoWatchPage(ctx), 'watch'), 'watch'));
router.add('/audio/:id', withSafeModeGuard(withAdultGate((ctx) => renderAudioPlayerPage(ctx), 'audio'), 'audio'));
router.add('/creator/:name', (ctx) => renderCreatorPage(ctx));
// Taxonomy pages: /archive-collection/ (not /collection/) so the user
// shelf share route /collection/:id?d= and /collections never clash.
router.add('/tag/:name', (ctx) => renderTagPage(ctx));
router.add('/archive-collection/:id', (ctx) => renderArchiveCollectionPage(ctx));
router.add('/uploader/:name', (ctx) => renderUploaderPage(ctx));
router.add('/year/:year', (ctx) => renderYearPage(ctx));
router.add('/publisher/:name', (ctx) => renderPublisherPage(ctx));
router.add('/library', (ctx) => renderLibraryPage(ctx));
router.add('/collections', (ctx) => renderCollectionsPage(ctx));
router.add('/collection/:id', (ctx) => renderCollectionPage(ctx));
router.add('/offline', (ctx) => renderOfflineListPage(ctx));
router.add('/offline/:id', (ctx) => renderOfflineReaderPage(ctx));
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
router.add('/wishlist', (ctx) => renderWishlistPage(ctx));
router.add('/quiz', (ctx) => renderQuizPage(ctx));
router.add('/redeem', (ctx) => renderRedeemPage(ctx));
router.add('/gift', (ctx) => renderRedeemPage(ctx));

// Plausible old/bookmarked routes (2026-12-20): mirror of
// functions/_legacy.js LEGACY_ALIASES so in-app navigation to e.g.
// /recent lands on the live equivalent instead of the not-found
// page. Direct loads are 301'd server-side before the SPA boots.
// tests/legacy-alias-test.mjs locks this table to the server one.
const ALIAS_ROUTES = {
  'about-us': '/about',
  'account': '/dashboard',
  'advanced-search': '/search',
  'advancedsearch': '/search',
  'android': '/features',
  'android-app': '/features',
  'app': '/features',
  'archive': '/search',
  'archive-collection': '/collections',
  'archive-collections': '/search',
  'uploaders': '/search',
  'artworks': '/images',
  'atom': '/blog',
  'audio-books': '/audio',
  'audiobook': '/audio',
  'audiobooks': '/audio',
  'bangla': '/bengali',
  'bangla-books': '/bengali',
  'bengali-books': '/bengali',
  'best-rated': '/search?sort=avg_rating+desc',
  'best-sellers': '/search?sort=downloads+desc',
  'bestsellers': '/search?sort=downloads+desc',
  'book': '/books',
  'bookmarks': '/library',
  'browse': '/',
  'categories': '/search',
  'category': '/search',
  'changelog': '/updates',
  'cinema': '/video',
  'collection': '/collections',
  'contact-us': '/contact',
  'copyright': '/dmca',
  'create-account': '/signup',
  'creator': '/search',
  'creators': '/search',
  'detail': '/search',
  'details': '/search',
  'discover': '/',
  'dmca-policy': '/dmca',
  'download-app': '/features',
  'ebook': '/books',
  'ebooks': '/books',
  'explore': '/',
  'favorites': '/library',
  'favourites': '/library',
  'featured': '/',
  'feed': '/blog',
  'film': '/video',
  'films': '/video',
  'free-books': '/books',
  'free-ebooks': '/books',
  'fresh': '/search?sort=publicdate+desc',
  'gallery': '/images',
  'games': '/software',
  'genre': '/search',
  'genres': '/search',
  'help': '/faq',
  'help-center': '/faq',
  'highest-rated': '/search?sort=avg_rating+desc',
  'home': '/',
  'hot': '/search?sort=downloads+desc',
  'image': '/images',
  'index': '/',
  'install': '/features',
  'item': '/search',
  'items': '/search',
  'join': '/signup',
  'just-added': '/search?sort=publicdate+desc',
  'language': '/search',
  'languages': '/search',
  'latest': '/search?sort=publicdate+desc',
  'listen': '/audio',
  'log-in': '/login',
  'main': '/',
  'membership': '/pro',
  'most-downloaded': '/search?sort=downloads+desc',
  'most-popular': '/search?sort=downloads+desc',
  'movie': '/video',
  'movies': '/video',
  'music': '/audio',
  'my-account': '/dashboard',
  'my-books': '/library',
  'my-library': '/library',
  'new': '/search?sort=publicdate+desc',
  'new-arrivals': '/search?sort=publicdate+desc',
  'newly-added': '/search?sort=publicdate+desc',
  'news': '/updates',
  'p': '/blog',
  'photos': '/images',
  'pictures': '/images',
  'plans': '/pro',
  'play': '/video',
  'podcasts': '/audio',
  'popular': '/search?sort=downloads+desc',
  'post': '/blog',
  'premium': '/pro',
  'pricing': '/pro',
  'privacy-policy': '/privacy',
  'product': '/products',
  'profile': '/dashboard',
  'publisher': '/search',
  'publishers': '/search',
  'quizzes': '/quiz',
  'random': '/search',
  'rankings': '/leaderboard',
  'read': '/books',
  'reading-list': '/library',
  'recent': '/search?sort=publicdate+desc',
  'recent-adds': '/search?sort=publicdate+desc',
  'register': '/signup',
  'releases': '/updates',
  'retro': '/software',
  'rss': '/blog',
  'saved': '/library',
  'search-results': '/search',
  'shop': '/products',
  'sign-in': '/login',
  'sign-up': '/signup',
  'signin': '/login',
  'sitemap': '/sitemap-index.xml',
  'songs': '/audio',
  'store': '/products',
  'subject': '/search',
  'subjects': '/search',
  'support': '/faq',
  'support-us': '/donate',
  'tag': '/search',
  'tags': '/search',
  'terms-and-conditions': '/terms',
  'terms-of-service': '/terms',
  'top': '/search?sort=downloads+desc',
  'top-rated': '/search?sort=avg_rating+desc',
  'tos': '/terms',
  'trending': '/search?sort=downloads+desc',
  'uploader': '/search',
  'videos': '/video',
  'view': '/search',
  'watch': '/video',
  'whats-new': '/updates',
  'year': '/search',
  'years': '/search',
};
for (const [alias, target] of Object.entries(ALIAS_ROUTES)) {
  router.add(`/${alias}`, ({ query, navigate }) => {
    const [path, qs = ''] = target.split('?');
    const merged = new URLSearchParams(qs);
    // Visitor's own params win over the alias default (?sort=/?q=…).
    for (const [k, val] of query) merged.set(k, val);
    const suffix = merged.toString() ? `?${merged}` : '';
    navigate(`${path}${suffix}`, { replace: true });
  });
}


// Download buttons: plain click goes via the waiting page; the href stays
// the direct archive.org file so right-click / ctrl-click still work direct.
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-download-wait]');
  if (!a || !isArchiveDownloadUrl(a.href)) return;
  // Analytics: every download-button click, modifier clicks included
  // (they open the direct file). Item id + file extension + page
  // section only — never the filename or any user data.
  try {
    const parts = new URL(a.href).pathname.split('/').filter(Boolean);
    const dlName = a.dataset.dlName || '';
    const ext = (dlName.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10);
    trackEvent('download_click', {
      item_id: parts[0] === 'download' && parts[1] ? decodeURIComponent(parts[1]) : '',
      file_ext: ext && ext !== dlName.toLowerCase() ? ext : '',
      source: window.location.pathname.split('/').filter(Boolean)[0] || 'home'
    });
  } catch { /* analytics never blocks the download */ }
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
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
  // Include scope itself: the observer below scopes work to added
  // nodes, and an added node can BE the download anchor.
  const anchors = [
    ...(scope.matches?.('a[data-download-wait]:not([data-copy-enhanced])') ? [scope] : []),
    ...(scope.querySelectorAll?.('a[data-download-wait]:not([data-copy-enhanced])') || [])
  ];
  anchors.forEach((a) => {
    if (!isArchiveDownloadUrl(a.href) || a.parentElement?.classList.contains('copy-dl-wrap')) return;
    a.dataset.copyEnhanced = '1';
    const wrap = document.createElement('span');
    wrap.className = 'copy-dl-wrap';
    a.parentNode.insertBefore(wrap, a);
    wrap.appendChild(a);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy-dl-btn';
    btn.title = t('copyLink');
    btn.setAttribute('aria-label', t('copyLink'));
    btn.innerHTML = icon('copy', 16);
    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const shareUrl = 'https://ebookmela.co.in' + downloadWaitHref(a.href, a.dataset.dlName || '', a.dataset.dlSize || '');
      const ok = await copyTextWithFallback(shareUrl);
      if (ok) {
        btn.innerHTML = icon('check', 16);
        btn.classList.add('copied');
        btn.title = t('copied');
        showToast('Download link copied');
        setTimeout(() => {
          btn.innerHTML = icon('copy', 16);
          btn.classList.remove('copied');
          btn.title = t('copyLink');
        }, 1600);
      } else {
        showToast('Ready to share: ' + shareUrl);
      }
    });
    wrap.appendChild(btn);
  });
}
enhanceDownloadCopyButtons();
// Scope observer work to the added nodes only — rescanning the whole
// document on every mutation batch was pure main-thread waste during
// page renders (and our own button injections retriggered it).
const observeAdded = (enhance) => new MutationObserver((records) => {
  for (const record of records) {
    for (const node of record.addedNodes) {
      if (node.nodeType === 1) enhance(node);
    }
  }
}).observe(document.body, { childList: true, subtree: true });
observeAdded(enhanceDownloadCopyButtons);

// Collection ＋ button on every media card (lazy-loaded widget,
// idle/interaction — cards are fully usable before it lands).
scheduleLazy(() => {
  import('./components/collectionWidgets.js?v=20261222c').then(({ enhanceCardCollectionButtons }) => {
    enhanceCardCollectionButtons();
    observeAdded(enhanceCardCollectionButtons);
  }).catch(() => {});
});

// Branded 404 (2026-12-21): same design as the static web-app/404.html
// Cloudflare serves (real 404 status) for unknown direct loads. This
// handler covers in-app navigation to an unknown route — big 404,
// search box, main shelves, popular categories, never a dead end.
router.setNotFound(({ root, pathname, navigate }) => {
  document.title = `${t('notFoundTitle')} | LibraVault`;
  // Client-side noindex for the unknown URL (bots get the real 404 +
  // noindex from 404.html / the Function; this covers JS-render reads).
  let robots = document.querySelector('meta[name="robots"]');
  if (!robots) {
    robots = document.createElement('meta');
    robots.name = 'robots';
    document.head.appendChild(robots);
  }
  robots.content = 'noindex,follow';
  robots.dataset.lv404 = '1';
  const cats = [
    ['/tag/literature', 'Literature'], ['/tag/history', 'History'],
    ['/tag/philosophy', 'Philosophy'], ['/tag/poetry', 'Poetry'],
    ['/archive-collection/librivoxaudio', 'LibriVox Audiobooks'],
    ['/archive-collection/feature_films', 'Feature Films'],
    ['/archive-collection/nasa', 'NASA Images'],
    ['/collections', 'Collections']
  ];
  root.innerHTML = `<section class="lv-404">
    <div class="lv-404-brand">LibraVault</div>
    <div class="lv-404-code" aria-hidden="true">404</div>
    <h1 class="lv-404-title">${escapeHtml(t('notFoundTitle').replace(/^[^—-]*[—-]\s*/, ''))}</h1>
    <p class="lv-404-body">${escapeHtml(t('notFoundBody', { path: pathname }))}</p>
    <form class="lv-404-search" role="search">
      <input type="search" name="q" placeholder="${escapeHtml(t('searchPlaceholder'))}" aria-label="${escapeHtml(t('searchArchive'))}" autocomplete="off" />
      <button type="submit" class="btn-gold">${icon('search', 18)} ${escapeHtml(t('search'))}</button>
    </form>
    <nav class="lv-404-links" aria-label="Main sections">
      <a href="/" data-nav class="btn-gold">${icon('explore', 18)} ${escapeHtml(t('explore'))}</a>
      <a href="/books" data-nav class="btn-glass">${icon('books', 18)} ${escapeHtml(t('books'))}</a>
      <a href="/video" data-nav class="btn-glass">${icon('video', 18)} ${escapeHtml(t('video'))}</a>
      <a href="/audio" data-nav class="btn-glass">${icon('audio', 18)} ${escapeHtml(t('audio'))}</a>
      <a href="/bengali" data-nav class="btn-glass">${icon('globe', 18)} বাংলা · Bengali</a>
    </nav>
    <p class="section-eyebrow lv-404-cats-label">Popular categories</p>
    <nav class="lv-404-cats" aria-label="Popular categories">
      ${cats.map(([href, label]) => `<a href="${href}" data-nav class="chip-pill">${label}</a>`).join('')}
    </nav>
  </section>`;
  root.querySelector('.lv-404-search')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = new FormData(e.target).get('q')?.toString().trim() || '';
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  });
});

// Announcement bar from admin settings (demo/Firebase data layer).
// Opted-in readers also get it as a local notification when it changes
// (checked on load, and live when another tab saves a new announcement).
function applyAnnouncement(refresh = false) {
  return import('./services/dataService.js?v=20261222c').then(async ({ getSettings, refreshSettings }) => {
    // Boot paints from the settings cache (same copy index.html
    // pre-painted); the Firestore refresh — which pulls the whole
    // Firebase SDK — waits for idle/interaction (scheduleLazy below)
    // or a cross-tab save. Guests get a fast first paint either way.
    if (refresh) await refreshSettings().catch(() => {});
    const bar = document.getElementById('announcement-bar');
    const text = (getSettings()?.announcement || '').trim();
    // Admin SEO overrides (settings.seoPages): push the authoritative copy
    // into the seo util and re-apply for the current route. Runs on load
    // and on cross-tab settings saves (storage listener below); the seo
    // util's localStorage fallback covers the first paint before this lands.
    setSeoOverrides(getSettings()?.seoPages);
    applyRouteSeo(router.getCurrentPath());
    if (bar) { bar.textContent = text; bar.hidden = !text; }
    checkAnnouncementNotification(text).catch(() => {});
  }).catch(() => {});
}
applyAnnouncement();
scheduleLazy(() => applyAnnouncement(true), 3500);
window.addEventListener('storage', (e) => {
  if (e.key === 'libravault_db_v1' || e.key === 'libravault_settings_cache_v1') applyAnnouncement(true);
});

// Initialize application (await a stored lazy dictionary so the
// first render is already in the chosen language; capped in i18n.js)
await initI18n();
// CSS loads non-blocking (index.html preload+swap) so the boot skeleton
// paints immediately; hold the first real render until the sheets this
// route needs have applied — unstyled UI would flash and shift (CLS).
// __lvCssReady also resolves on error/timeout, so this cannot hang.
await (window.__lvCssReady || Promise.resolve()).catch(() => {});
libraryStore.applyTheme();
applyHeaderStyle();
renderTopbar();
renderGlobalFooter();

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

// Language switch: re-render the whole UI in place (no reload) —
// shell, topbar, footer re-render; page-body strings marked
// data-i18n (home hero/section headings, subject tiles) swap text
// in place, so no refetch, skeleton flash, scroll jump, or player/
// reader restart. Unmarked page bodies are not t()-driven yet
// (see i18n.js scope) and pick the language up on next navigation.
onLangChange((code, meta) => {
  const menuWasOpen = Boolean(document.querySelector('.user-menu:not([hidden])'));
  renderShell(router.getCurrentPath().split('?')[0]);
  renderTopbar();
  renderGlobalFooter();
  document.querySelectorAll('#page-root [data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n, el.dataset.i18nType ? { type: el.dataset.i18nType } : {});
  });
  if (menuWasOpen) document.getElementById('user-menu-toggle')?.click();
  // meta.initial = stored lazy dictionary landing at boot, not a pick.
  if (!meta?.initial) showToast(t('languageChanged'));
});

authStore.subscribe(() => {
  renderShell(router.getCurrentPath().split('?')[0]);
  renderTopbar();
  renderGlobalFooter(); // account link swaps Log In <-> My Dashboard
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

// GA4: the loader module itself is dynamically imported (off the
// critical JS graph) and it defers gtag.js to idle/first
// interaction, bot/DNT/consent permitting — see
// js/services/analytics.js. Route page views that fire before the
// module arrives are queued here and replayed in order.
let analyticsMod = null;
const pendingPageViews = [];
import('./services/analytics.js?v=20261222c')
  .then((m) => {
    analyticsMod = m;
    m.initAnalytics();
    pendingPageViews.splice(0).forEach((path) => m.trackPageView(path, { immediate: true }));
  })
  .catch(() => { /* analytics must never break the page */ });

router.start((pathname) => {
  // Leaving a 404: drop its client-side noindex so the next real page
  // is never mistaken for noindex in a JS-rendered read.
  document.querySelector('meta[name="robots"][data-lv404]')?.remove();
  // Same for an email-uploader page (taxonomyPage tags its noindex
  // data-lv-uploader-noindex): drop it before the next handler runs;
  // an email-uploader handler re-sets it for its own page.
  document.querySelector('meta[name="robots"][data-lv-uploader-noindex]')?.remove();
  applyDashboardRouteClass(pathname); // dashboard shell vs site chrome
  applyRouteSeo(pathname); // Admin SEO title/description for main routes
  if (analyticsMod) analyticsMod.trackPageView(pathname);
  else pendingPageViews.push(pathname);
  renderShell(pathname);
  audioEngineRef?.renderMiniPlayer(); // null until idle/interaction load
  recordRouteActivity(pathname); // daily visit + read/play streak activity
});

initMobileDrawer({ navigate: (path) => router.navigate(path) });

// Device button appears if the window grows into desktop width.
window.matchMedia('(min-width: 900px)').addEventListener?.('change', (e) => {
  if (e.matches) mountDevicePreviewLazy(document.getElementById('device-preview-slot'));
});

// Capture an early beforeinstallprompt before the lazy install
// module loads (it adopts window.__lvDeferredInstallPrompt on init),
// so deferring that module can never lose the native prompt.
let installPromptLoaded = false;
window.addEventListener('beforeinstallprompt', (e) => {
  if (installPromptLoaded || window.__lvDeferredInstallPrompt) return;
  e.preventDefault();
  window.__lvDeferredInstallPrompt = e;
});
window.addEventListener('appinstalled', () => { window.__lvDeferredInstallPrompt = null; });

scheduleLazy(() => {
  ensureAudioEngine();
  import('./components/installPrompt.js?v=20261222c')
    .then((m) => { installPromptLoaded = true; m.initInstallPrompt(); })
    .catch(() => {});
});

// PWA: register service worker (app shell only)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js?v=20261218b').catch(() => {}));
}
