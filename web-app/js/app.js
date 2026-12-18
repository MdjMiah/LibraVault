/**
 * LibraVault Web App Bootstrap
 * Wires together Theme, Responsive Shell (Desktop Sidebar, Sticky Topbar, Mobile 5-Tab Nav,
 * Luxury Footer), Persistent Audio Engine, and Clean History API Routes.
 */
import { Router } from './router.js';
import { libraryStore } from './store/libraryStore.js';
import { audioEngine } from './components/audioEngine.js';
import { renderGlobalFooter } from './components/ui.js';
import { icon } from './utils/format.js';
import { initDevicePreview } from './components/devicePreview.js?v=20261218b';

import { renderExplorePage } from './pages/explorePage.js';
import { renderHubPage } from './pages/hubPage.js';
import { renderSearchPage } from './pages/searchPage.js';
import { renderItemDetailsPage } from './pages/itemDetailsPage.js';
import { renderBookReaderPage } from './pages/bookReaderPage.js';
import { renderImageLightboxPage } from './pages/imageLightboxPage.js';
import { renderVideoWatchPage } from './pages/videoWatchPage.js';
import { renderAudioPlayerPage } from './pages/audioPlayerPage.js';
import { renderCreatorPage } from './pages/creatorPage.js';
import { renderLibraryPage, renderToolsSettingsPage } from './pages/libraryToolsPage.js';

const PRIMARY_NAV = [
  { href: '/', label: 'Explore', icon: 'explore', match: (p) => p === '/' },
  { href: '/books', label: 'Books', icon: 'books', match: (p) => p.startsWith('/books') || p.startsWith('/read/') },
  { href: '/audio', label: 'Audio', icon: 'audio', match: (p) => p === '/audio' || p.startsWith('/audio/') },
  { href: '/video', label: 'Video', icon: 'video', match: (p) => p.startsWith('/video') || p.startsWith('/watch/') },
  { href: '/images', label: 'Images', icon: 'images', match: (p) => p.startsWith('/images') || p.startsWith('/image/') }
];

const SECONDARY_NAV = [
  { href: '/library', label: 'My Library', icon: 'bookmark', match: (p) => p.startsWith('/library') },
  { href: '/tools', label: 'Studio Tools', icon: 'tools', match: (p) => p.startsWith('/tools') },
  { href: '/settings', label: 'Settings', icon: 'settings', match: (p) => p.startsWith('/settings') }
];

const router = new Router();

function renderShell(activePath = '/') {
  const shell = document.getElementById('app-shell');
  const st = libraryStore.getState();
  shell.classList.toggle('sidebar-collapsed', Boolean(st.settings.sidebarCollapsed));

  // Desktop Sidebar
  const sidebar = document.getElementById('sidebar');
  if (sidebar) {
    sidebar.innerHTML = `
      <div class="sidebar-brand">
        <a href="/" class="brand-logo-link" data-nav>
          <span class="brand-mark">L</span>
          <span class="brand-wordmark">LIBRAVAULT</span>
        </a>
        <button type="button" class="sidebar-collapse-btn" id="sidebar-collapse-btn" title="Collapse or expand navigation" aria-label="Toggle sidebar">
          ${icon('menu', 19)}
        </button>
      </div>

      <div class="sidebar-section">
        <div class="sidebar-section-label">Open Archives</div>
        <nav class="sidebar-nav-list">
          ${PRIMARY_NAV.map((item) => `
            <a href="${item.href}" class="sidebar-link ${item.match(activePath) ? 'active' : ''}" data-nav>
              ${icon(item.icon, 20)}
              <span>${item.label}</span>
            </a>
          `).join('')}
        </nav>
      </div>

      <div class="sidebar-section">
        <div class="sidebar-section-label">Personal Vault</div>
        <nav class="sidebar-nav-list">
          ${SECONDARY_NAV.map((item) => `
            <a href="${item.href}" class="sidebar-link ${item.match(activePath) ? 'active' : ''}" data-nav>
              ${icon(item.icon, 20)}
              <span>${item.label}</span>
              ${item.href === '/library' && st.bookmarks.length ? `<span class="nav-badge">${st.bookmarks.length}</span>` : ''}
            </a>
          `).join('')}
        </nav>
      </div>

      <div class="sidebar-footer-card">
        <div class="eyebrow">Direct Browser Stream</div>
        <p>100% open Internet Archive media. Zero tracking, zero server proxy, instant local backup.</p>
      </div>
    `;

    sidebar.querySelector('#sidebar-collapse-btn')?.addEventListener('click', () => {
      const collapsed = !libraryStore.getState().settings.sidebarCollapsed;
      libraryStore.updateSettings({ sidebarCollapsed: collapsed });
      shell.classList.toggle('sidebar-collapsed', collapsed);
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

function renderTopbar() {
  const topbar = document.getElementById('topbar');
  if (!topbar) return;
  const resolvedTheme = document.documentElement.getAttribute('data-theme') || 'dark';

  topbar.innerHTML = `
    <a href="/" class="topbar-mobile-brand" data-nav aria-label="LibraVault Home">
      <span class="brand-mark">L</span>
      <span class="brand-wordmark">LIBRAVAULT</span>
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
      <button type="button" class="icon-btn" id="theme-toggle-btn" title="Switch Dark / Light Theme" aria-label="Toggle dark and light theme">
        ${icon(resolvedTheme === 'dark' ? 'sun' : 'moon', 19)}
      </button>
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
}

// Register all clean SEO routes
router.add('/', (ctx) => renderExplorePage(ctx));
router.add('/books', (ctx) => renderHubPage({ ...ctx, hubKey: 'books' }));
router.add('/audio', (ctx) => renderHubPage({ ...ctx, hubKey: 'audio' }));
router.add('/video', (ctx) => renderHubPage({ ...ctx, hubKey: 'video' }));
router.add('/images', (ctx) => renderHubPage({ ...ctx, hubKey: 'images' }));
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

// Initialize application
libraryStore.applyTheme();
renderTopbar();
renderGlobalFooter();
audioEngine.init((path) => router.navigate(path));

// Keep sidebar badge & theme toggle synced when store updates
libraryStore.subscribe(() => {
  const path = router.getCurrentPath().split('?')[0];
  renderShell(path);
  const btn = document.getElementById('theme-toggle-btn');
  if (btn) {
    const nowTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    btn.innerHTML = icon(nowTheme === 'dark' ? 'sun' : 'moon', 19);
  }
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
});

initDevicePreview();

// PWA: register service worker (app shell only)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js?v=20261218b').catch(() => {}));
}
