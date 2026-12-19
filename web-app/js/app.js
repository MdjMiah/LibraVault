/**
 * LibraVault Web App Bootstrap
 * Wires together Theme, Responsive Shell (Desktop Sidebar, Sticky Topbar, Mobile 5-Tab Nav,
 * Luxury Footer), Persistent Audio Engine, and Clean History API Routes.
 */
import { Router } from './router.js?v=20261219n';
import { libraryStore } from './store/libraryStore.js?v=20261219n';
import { authStore } from './store/authStore.js?v=20261219n';
import { audioEngine } from './components/audioEngine.js?v=20261219n';
import { renderGlobalFooter, showToast } from './components/ui.js?v=20261219n';
import { icon, getInitials, escapeHtml, downloadWaitHref, isArchiveDownloadUrl } from './utils/format.js?v=20261219n';
import { APP_VERSION } from './data/updates.js?v=20261219n';
import { initDevicePreview, mountDevicePreview } from './components/devicePreview.js?v=20261219n';
import { mountUserMenu } from './components/userMenu.js?v=20261219n';
import { avatarHtml } from './components/avatar.js?v=20261219n';
import { initMobileDrawer } from './components/mobileDrawer.js?v=20261219n';
import { initInstallPrompt } from './components/installPrompt.js?v=20261219n';
import { recordRouteActivity, recordReaderActivity, getCachedStreak } from './services/activityService.js?v=20261219n';
import { checkAnnouncementNotification } from './services/notificationService.js?v=20261219n';
import { t, initI18n, onLangChange } from './i18n.js?v=20261219n';
import { languageTopButtonHtml, languageSidebarButtonHtml, languageCategoryItems } from './components/languagePanel.js?v=20261219n';
import { applyRouteSeo, setSeoOverrides } from './utils/seo.js?v=20261219n';
import { withSafeModeGuard } from './pages/safeModeGuard.js?v=20261219n';
import { withAdultGate } from './pages/adultGate.js?v=20261219n';

import { renderExplorePage } from './pages/explorePage.js?v=20261219n';
// Non-home pages load on demand (dynamic import) so first paint ships
// ~110KB less JS; the router awaits handlers and keeps their cleanup.
const lazyPage = (path, name) => async (ctx) => (await import(path))[name](ctx);
const renderHubPage = lazyPage('./pages/hubPage.js?v=20261219n', 'renderHubPage');
const renderBengaliPage = lazyPage('./pages/bengaliPage.js?v=20261219n', 'renderBengaliPage');
const renderLanguagePage = lazyPage('./pages/languagePage.js?v=20261219n', 'renderLanguagePage');
const renderSearchPage = lazyPage('./pages/searchPage.js?v=20261219n', 'renderSearchPage');
const renderItemDetailsPage = lazyPage('./pages/itemDetailsPage.js?v=20261219n', 'renderItemDetailsPage');
const renderBookReaderPage = lazyPage('./pages/bookReaderPage.js?v=20261219n', 'renderBookReaderPage');
const renderImageLightboxPage = lazyPage('./pages/imageLightboxPage.js?v=20261219n', 'renderImageLightboxPage');
const renderVideoWatchPage = lazyPage('./pages/videoWatchPage.js?v=20261219n', 'renderVideoWatchPage');
const renderAudioPlayerPage = lazyPage('./pages/audioPlayerPage.js?v=20261219n', 'renderAudioPlayerPage');
const renderCreatorPage = lazyPage('./pages/creatorPage.js?v=20261219n', 'renderCreatorPage');
const renderTagPage = lazyPage('./pages/taxonomyPage.js?v=20261219n', 'renderTagPage');
const renderArchiveCollectionPage = lazyPage('./pages/taxonomyPage.js?v=20261219n', 'renderArchiveCollectionPage');
const renderUploaderPage = lazyPage('./pages/taxonomyPage.js?v=20261219n', 'renderUploaderPage');
const renderYearPage = lazyPage('./pages/facetPage.js?v=20261219n', 'renderYearPage');
const renderPublisherPage = lazyPage('./pages/facetPage.js?v=20261219n', 'renderPublisherPage');
const renderUpdatesPage = lazyPage('./pages/updatesPage.js?v=20261219n', 'renderUpdatesPage');
const renderFeaturesPage = lazyPage('./pages/featuresPage.js?v=20261219n', 'renderFeaturesPage');
const renderLoginPage = lazyPage('./pages/authPages.js?v=20261219n', 'renderLoginPage');
const renderSignupPage = lazyPage('./pages/authPages.js?v=20261219n', 'renderSignupPage');
const renderDashboardPage = lazyPage('./pages/dashboardPage.js?v=20261219n', 'renderDashboardPage');
const renderAdminPage = lazyPage('./pages/adminPage.js?v=20261219n', 'renderAdminPage');
const renderProPage = lazyPage('./pages/proPage.js?v=20261219n', 'renderProPage');
const renderDonatePage = lazyPage('./pages/donatePage.js?v=20261219n', 'renderDonatePage');
const renderProductsPage = lazyPage('./pages/productsPage.js?v=20261219n', 'renderProductsPage');
const renderProductDetailPage = lazyPage('./pages/productsPage.js?v=20261219n', 'renderProductDetailPage');
const renderBlogPage = lazyPage('./pages/blogPage.js?v=20261219n', 'renderBlogPage');
const renderBlogPostPage = lazyPage('./pages/blogPage.js?v=20261219n', 'renderBlogPostPage');
const renderAboutPage = lazyPage('./pages/staticPages.js?v=20261219n', 'renderAboutPage');
const renderContactPage = lazyPage('./pages/staticPages.js?v=20261219n', 'renderContactPage');
const renderPrivacyPage = lazyPage('./pages/staticPages.js?v=20261219n', 'renderPrivacyPage');
const renderTermsPage = lazyPage('./pages/staticPages.js?v=20261219n', 'renderTermsPage');
const renderDmcaPage = lazyPage('./pages/staticPages.js?v=20261219n', 'renderDmcaPage');
const renderFaqPage = lazyPage('./pages/staticPages.js?v=20261219n', 'renderFaqPage');
const renderDownloadPage = lazyPage('./pages/downloadPage.js?v=20261219n', 'renderDownloadPage');
const renderLeaderboardPage = lazyPage('./pages/leaderboardPage.js?v=20261219n', 'renderLeaderboardPage');
const renderLibraryPage = lazyPage('./pages/libraryToolsPage.js?v=20261219n', 'renderLibraryPage');
const renderOfflineListPage = lazyPage('./pages/offlinePage.js?v=20261219n', 'renderOfflineListPage');
const renderOfflineReaderPage = lazyPage('./pages/offlinePage.js?v=20261219n', 'renderOfflineReaderPage');
const renderToolsSettingsPage = lazyPage('./pages/libraryToolsPage.js?v=20261219n', 'renderToolsSettingsPage');
const renderWishlistPage = lazyPage('./pages/commercePages.js?v=20261219n', 'renderWishlistPage');
const renderQuizPage = lazyPage('./pages/commercePages.js?v=20261219n', 'renderQuizPage');
const renderRedeemPage = lazyPage('./pages/commercePages.js?v=20261219n', 'renderRedeemPage');
const renderCollectionsPage = lazyPage('./pages/collectionsPage.js?v=20261219n', 'renderCollectionsPage');
const renderCollectionPage = lazyPage('./pages/collectionsPage.js?v=20261219n', 'renderCollectionPage');

const PRIMARY_NAV = [
  { href: '/', labelKey: 'explore', icon: 'explore', match: (p) => p === '/' },
  { href: '/books', labelKey: 'books', icon: 'books', match: (p) => p.startsWith('/books') || p.startsWith('/book/') || p.startsWith('/read/') },
  { href: '/audio', labelKey: 'audio', icon: 'audio', match: (p) => p === '/audio' || p.startsWith('/audio/') },
  { href: '/video', labelKey: 'video', icon: 'video', match: (p) => p.startsWith('/video') || p.startsWith('/watch/') },
  { href: '/images', labelKey: 'images', icon: 'images', match: (p) => p.startsWith('/images') || p.startsWith('/image/') },
  { href: '/software', labelKey: 'software', icon: 'software', match: (p) => p.startsWith('/software') }
];

// Language categories live in their own sidebar/drawer section
// (languageCategoryItems in components/languagePanel.js), separate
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
      <span id="device-preview-slot"></span>
      <button type="button" class="icon-btn" id="theme-toggle-btn" title="${t('switchTheme')}" aria-label="${t('toggleTheme')}">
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
new MutationObserver(() => enhanceDownloadCopyButtons()).observe(document.body, { childList: true, subtree: true });

// Collection ＋ button on every media card (lazy-loaded widget).
import('./components/collectionWidgets.js?v=20261219n').then(({ enhanceCardCollectionButtons }) => {
  enhanceCardCollectionButtons();
  new MutationObserver(() => enhanceCardCollectionButtons())
    .observe(document.body, { childList: true, subtree: true });
}).catch(() => {});

router.setNotFound(({ root, pathname }) => {
  document.title = `${t('notFoundTitle')} | LibraVault`;
  root.innerHTML = `<section style="max-width:560px;margin:12vh auto;text-align:center;padding:0 20px">
    <h1 style="font-size:2rem;margin-bottom:10px">${t('notFoundTitle')}</h1>
    <p style="opacity:.75;margin-bottom:22px">${t('notFoundBody', { path: pathname.replace(/</g, '&lt;') })}</p>
    <p><a href="/" data-nav class="btn-gold" style="padding:10px 22px;border-radius:999px;text-decoration:none">${t('backToExplore')}</a>
    <a href="/search" data-nav style="margin-left:14px">${t('searchArchive')}</a></p></section>`;
});

// Announcement bar from admin settings (demo/Firebase data layer).
// Opted-in readers also get it as a local notification when it changes
// (checked on load, and live when another tab saves a new announcement).
function applyAnnouncement() {
  return import('./services/dataService.js?v=20261219n').then(async ({ getSettings, refreshSettings }) => {
    await refreshSettings().catch(() => {});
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
window.addEventListener('storage', (e) => {
  if (e.key === 'libravault_db_v1' || e.key === 'libravault_settings_cache_v1') applyAnnouncement();
});

// Initialize application (await a stored lazy dictionary so the
// first render is already in the chosen language; capped in i18n.js)
await initI18n();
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

// Language switch: re-render the shell in place (no reload). Page
// bodies outside the shell pick the new language up on next
// navigation; the home daily card re-renders itself via onLangChange.
onLangChange((code, meta) => {
  const menuWasOpen = Boolean(document.querySelector('.user-menu:not([hidden])'));
  renderShell(router.getCurrentPath().split('?')[0]);
  renderTopbar();
  renderGlobalFooter();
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

router.start((pathname) => {
  applyDashboardRouteClass(pathname); // dashboard shell vs site chrome
  applyRouteSeo(pathname); // Admin SEO title/description for main routes
  renderShell(pathname);
  audioEngine.renderMiniPlayer();
  recordRouteActivity(pathname); // daily visit + read/play streak activity
});

initDevicePreview();
initMobileDrawer({ navigate: (path) => router.navigate(path) });
initInstallPrompt(); // PWA install banner (Chromium prompt / iOS instructions)

// PWA: register service worker (app shell only)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js?v=20261218b').catch(() => {}));
}
