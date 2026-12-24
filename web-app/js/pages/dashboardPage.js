/**
 * User Dashboard (/dashboard) shell + legacy Admin Dashboard variant.
 * The user dashboard is a full-screen shell (sidebar + topbar); every
 * user-menu section lives in its own module under js/pages/dashboard/
 * and is loaded on demand when its sidebar item is selected — one
 * section visible at a time, like admin tabs. Local accounts only
 * (see js/store/authStore.js); data comes from this browser.
 * NOTE: /admin is routed to js/pages/adminPage.js; renderAdminPage
 * below is the in-file variant kept working in the same shell.
 */
import { authStore } from '../store/authStore.js?v=20261224a';
import { libraryStore } from '../store/libraryStore.js?v=20261224a';
import { escapeHtml, icon } from '../utils/format.js?v=20261224a';
import { updatePageSeo } from '../utils/seo.js?v=20261224a';
import { showToast } from '../components/ui.js?v=20261224a';
import { APP_VERSION, UPDATES } from '../data/updates.js?v=20261224a';
import { AVAILABLE_FEATURES, UPCOMING_FEATURES } from '../data/features.js?v=20261224a';
import { ACCOUNT_CSS } from './accountStyles.js?v=20261224a';
import { getMyStreak, getLeaderboard, getCachedStreak } from '../services/activityService.js?v=20261224a';
import { fmtDate } from './dashboard/shared.js?v=20261224a';
import { avatarHtml, avatarCss } from '../components/avatar.js?v=20261224a';

/* One file per user-menu section; loaded lazily on first selection. */
const SECTIONS = [
  ['overview', 'explore', 'Overview', () => import('./dashboard/overview.js?v=20261224a')],
  ['streak', 'flame', 'Streak', () => import('./dashboard/streak.js?v=20261224a')],
  ['goal', 'trophy', 'Goal', () => import('./dashboard/goal.js?v=20261224a')],
  ['notifications', 'bell', 'Notifications', () => import('./dashboard/notifications.js?v=20261224a')],
  ['following', 'users', 'Following', () => import('./dashboard/following.js?v=20261224a')],
  ['wishlist', 'heart', 'Wishlist', () => import('./dashboard/wishlist.js?v=20261224a')],
  ['referral', 'gift', 'Referral', () => import('./dashboard/referral.js?v=20261224a')],
  ['continue', 'clock', 'Continue', () => import('./dashboard/continue.js?v=20261224a')],
  ['bookmarks', 'bookmark', 'Bookmarks', () => import('./dashboard/bookmarks.js?v=20261224a')],
  ['settings', 'settings', 'Settings', () => import('./dashboard/settings.js?v=20261224a')]
];
const ADMIN_ANCHORS = [
  ['dash-overview', 'explore', 'Overview'],
  ['dash-users', 'users', 'Local users'],
  ['dash-shortcuts', 'tools', 'Shortcuts']
];

function dashSidebar(user, { admin = false, activeSection = 'overview' } = {}) {
  const initial = escapeHtml((user.name || '?').trim().charAt(0).toUpperCase() || '?');
  const navItems = admin
    ? ADMIN_ANCHORS.map(([id, ic, label], i) => `
          <a class="dash-nav-link${i === 0 ? ' active' : ''}" href="#${id}" data-dash-anchor="${id}">
            ${icon(ic, 18)}<span>${label}</span></a>`).join('')
    : SECTIONS.map(([id, ic, label]) => `
          <a class="dash-nav-link${id === activeSection ? ' active' : ''}" href="#${id}"
            data-dash-section="${id}"${id === activeSection ? ' aria-current="page"' : ''}>
            ${icon(ic, 18)}<span>${label}</span></a>`).join('');
  return `
    <aside class="dash-side">
      <a class="dash-brand" href="/" data-nav aria-label="LibraVault home">
        <span class="dash-logo-mark" aria-hidden="true">L</span>
        <span class="dash-logo-text"><strong>LIBRAVAULT</strong>
          <small>${admin ? 'Admin Dashboard' : 'My Dashboard'}</small></span>
      </a>
      <nav class="dash-nav" aria-label="${admin ? 'Admin' : 'Dashboard'} sections">
        <p>${admin ? 'Admin' : 'Dashboard'}</p>
        ${navItems}
        <p>My Vault</p>
        <a class="dash-nav-link" href="/library" data-nav>${icon('bookmark', 18)}<span>My Library</span></a>
        <a class="dash-nav-link" href="/collections" data-nav>${icon('files', 18)}<span>Collections</span></a>
        <a class="dash-nav-link" href="/offline" data-nav>${icon('download', 18)}<span>Offline</span></a>
        <a class="dash-nav-link" href="/pro" data-nav>${icon('gift', 18)}<span>Go Pro</span></a>
        ${admin
          ? `<a class="dash-nav-link" href="/dashboard" data-nav>${icon('explore', 18)}<span>My Dashboard</span></a>`
          : (user.role === 'admin'
            ? `<a class="dash-nav-link" href="/admin" data-nav>${icon('lock', 18)}<span>Admin Dashboard</span></a>` : '')}
      </nav>
    </aside>`;
}

function dashTopbar(user, { admin = false, themeMode = 'dark' } = {}) {
  const dark = themeMode !== 'light';
  return `
      <header class="dash-topbar">
        <div class="dash-topbar-title">
          <h1>${admin ? 'Admin Dashboard' : `Hello, ${escapeHtml(user.name)}`}</h1>
          <p>${escapeHtml(user.email)} • local account since ${fmtDate(user.createdAt)} • stored only in this browser</p>
        </div>
        <div class="dash-topbar-actions">
          <div class="dash-profile-wrap">
            <button type="button" class="dash-profile-btn" data-dash-profile-btn
              aria-haspopup="menu" aria-expanded="false" aria-label="Profile menu" title="Profile">
              ${avatarHtml(user, 'dash-avatar dash-top-avatar')}</button>
            <div class="dash-profile-menu" data-dash-profile-menu role="menu" hidden>
              <div class="dash-profile-head">
                ${avatarHtml(user, 'dash-avatar dash-profile-avatar')}
                <span class="dash-profile-meta"><b><span class="dash-profile-name">${escapeHtml(user.name)}</span><span class="dash-role">${escapeHtml(user.role)}</span></b>
                  <small>${escapeHtml(user.email)}</small></span>
              </div>
              ${admin
                ? `<a class="dash-profile-item" role="menuitem" href="/dashboard" data-nav>${icon('explore', 16)}<span>My Dashboard</span></a>`
                : (user.role === 'admin'
                  ? `<a class="dash-profile-item" role="menuitem" href="/admin" data-nav>${icon('lock', 16)}<span>Admin Dashboard</span></a>` : '')}
              <a class="dash-profile-item" role="menuitem" href="/" data-nav>${icon('back', 16)}<span>Back to Site</span></a>
              <button type="button" class="dash-profile-item danger" role="menuitem" id="dash-logout">${icon('logout', 16)}<span>Log out</span></button>
            </div>
          </div>${admin ? '' : `<a class="dash-streak-pill" href="/leaderboard" data-nav title="Reading leaderboard">
            🔥 <span id="dash-top-streak-count">${getCachedStreak() || '—'}</span><span class="dash-streak-word"> day streak</span></a>`}
          ${admin
            ? '<a class="dash-btn" href="/dashboard" data-nav>My Dashboard</a>'
            : (user.role === 'admin' ? '<a class="dash-btn gold" href="/admin" data-nav>Admin Dashboard</a>' : '')}
          <a class="dash-btn" href="/" data-nav>${icon('explore', 15)} View site</a>
          <button type="button" class="dash-btn dash-theme-btn" data-dash-theme-toggle
            aria-label="Switch to ${dark ? 'light' : 'dark'} theme" title="Switch theme">
            ${icon(dark ? 'sun' : 'moon', 16)}</button>
        </div>
      </header>`;
}

function bindProfileMenu(root) {
  const btn = root.querySelector('[data-dash-profile-btn]');
  const menu = root.querySelector('[data-dash-profile-menu]');
  if (!btn || !menu) return;
  const setOpen = (open) => { menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', (e) => { e.stopPropagation(); setOpen(menu.hidden); });
  menu.addEventListener('click', (e) => e.stopPropagation());
  document.addEventListener('click', () => setOpen(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !menu.hidden) { setOpen(false); btn.focus(); }
  });
}

function bindLogout(root, navigate) {
  root.querySelector('#dash-logout')?.addEventListener('click', () => {
    authStore.logout();
    showToast('Logged out of your local account');
    navigate('/');
  });
}

function bindThemeToggle(root, rerender) {
  root.querySelector('[data-dash-theme-toggle]')?.addEventListener('click', () => {
    const next = libraryStore.getState().settings.themeMode === 'light' ? 'dark' : 'light';
    libraryStore.applyTheme(next);
    showToast(`Theme: ${next}`);
    rerender();
  });
}

/* Admin variant only: anchor nav smooth-scrolls within the shell. */
function bindDashShell(root, navigate, rerender) {
  bindProfileMenu(root);
  bindLogout(root, navigate);
  bindThemeToggle(root, rerender);
  const links = [...root.querySelectorAll('[data-dash-anchor]')];
  const setActive = (id) => links.forEach((a) => {
    const on = a.dataset.dashAnchor === id;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  });
  links.forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    const target = root.querySelector(`#${a.dataset.dashAnchor}`);
    if (!target) return;
    setActive(a.dataset.dashAnchor);
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  root._dashObserver?.disconnect();
  if ('IntersectionObserver' in window) {
    const obs = new IntersectionObserver((entries) => {
      const hit = entries.filter((en) => en.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (hit) setActive(hit.target.id);
    }, { rootMargin: '-72px 0px -62% 0px' });
    links.forEach((a) => {
      const t = root.querySelector(`#${a.dataset.dashAnchor}`);
      if (t) obs.observe(t);
    });
    root._dashObserver = obs;
  }
}

export function renderDashboardPage({ root, navigate }) {
  const user = authStore.currentUser();
  if (!user) { navigate('/login?next=/dashboard', { replace: true }); return; }

  updatePageSeo({
    title: 'My Dashboard | LibraVault',
    description: 'Your LibraVault dashboard — bookmarks, watch later, history and reading goal, stored locally in your browser.'
  });

  const fromHash = window.location.hash.replace('#', '');
  let current = SECTIONS.some(([id]) => id === fromHash) ? fromHash : 'overview';
  let loadToken = 0;

  root.classList.add('full-bleed');
  root.innerHTML = `
  <style>${ACCOUNT_CSS}</style>
  <div class="dash-shell">
    ${dashSidebar(user, { activeSection: current })}
    <div class="dash-main">
      ${dashTopbar(user, { themeMode: libraryStore.getState().settings.themeMode })}
      <div class="dash-content" id="dash-content" aria-live="polite"></div>
    </div>
  </div>`;

  bindProfileMenu(root);
  bindLogout(root, navigate);
  bindThemeToggle(root, () => renderDashboardPage({ root, navigate }));

  const content = root.querySelector('#dash-content');
  const setActive = (id) => root.querySelectorAll('[data-dash-section]').forEach((a) => {
    const on = a.dataset.dashSection === id;
    a.classList.toggle('active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });

  async function showSection(id, { updateHash = true } = {}) {
    const entry = SECTIONS.find(([s]) => s === id) || SECTIONS[0];
    current = entry[0];
    setActive(current);
    if (updateHash) history.replaceState(null, '', `#${current}`);
    const token = ++loadToken;
    content.innerHTML = `<div class="dash-loading" role="status">
      <span class="dash-spinner" aria-hidden="true"></span> Loading ${entry[2]}…</div>`;
    try {
      const mod = await entry[3]();
      if (token !== loadToken || !content.isConnected) return; // switched away
      const ctx = {
        user,
        st: libraryStore.getState(),
        navigate,
        reloadSection: () => showSection(current, { updateHash: false }),
        rerenderShell: () => renderDashboardPage({ root, navigate }),
        goSection: (next) => showSection(next)
      };
      content.innerHTML = mod.render(ctx);
      mod.bind?.(root, ctx);
      content.querySelectorAll('[data-go-section]').forEach((btn) =>
        btn.addEventListener('click', () => showSection(btn.dataset.goSection)));
    } catch {
      if (token !== loadToken || !content.isConnected) return;
      content.innerHTML = `<div class="dash-empty">${entry[2]} couldn't load just now.
        <br/><button type="button" class="dash-btn" data-dash-retry style="margin-top:12px">Try again</button>
        <br/><a href="/" data-nav style="color:var(--brand-gold);font-weight:700">Back to Site</a></div>`;
      content.querySelector('[data-dash-retry]')?.addEventListener('click', () =>
        showSection(current, { updateHash: false }));
    }
  }

  root.querySelectorAll('[data-dash-section]').forEach((a) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
      showSection(a.dataset.dashSection);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }));

  showSection(current, { updateHash: false });

  // Topbar streak pill (and Overview stat, when visible) fill in async.
  Promise.all([getMyStreak(), getLeaderboard()]).then(([streak, board]) => {
    const top = root.querySelector('#dash-top-streak-count');
    if (top) top.textContent = streak.current;
    const count = root.querySelector('#dash-streak-count');
    if (count) count.textContent = streak.current;
    const label = root.querySelector('#dash-streak-label');
    if (label) {
      label.textContent = `Day streak • rank #${board.me?.rank || '—'} of ${board.rows.length} • ${board.me?.points || 0} points`;
    }
  }).catch(() => {});
}

export function renderAdminPage({ root, navigate }) {
  const user = authStore.currentUser();
  if (!user) { navigate('/login?next=/admin', { replace: true }); return; }

  updatePageSeo({
    title: 'Admin Dashboard | LibraVault',
    description: 'LibraVault local admin — accounts and library stats for this browser only.'
  });

  if (user.role !== 'admin') {
    root.innerHTML = `
    <style>${ACCOUNT_CSS}</style>
    <div class="acct-wrap">
      <div class="acct-hero">
        <div class="eyebrow">${icon('lock', 14)} Admin</div>
        <h1>Admin access only</h1>
        <p>Your local account (<b>${escapeHtml(user.email)}</b>) is not an admin on this browser.
        The first account created in a browser becomes its local admin; an existing
        admin can promote you from their Admin Dashboard.</p>
        <p style="margin-top:20px"><a class="dash-btn gold" href="/dashboard" data-nav>Go to my dashboard</a></p>
      </div>
    </div>`;
    return;
  }

  const st = libraryStore.getState();
  const users = authStore.listUsers();
  const storageKb = (() => {
    try {
      let bytes = 0;
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        bytes += (k?.length || 0) + (localStorage.getItem(k)?.length || 0);
      }
      return Math.round(bytes / 102.4) / 10;
    } catch { return '—'; }
  })();

  const userRows = users.map((u) => `
    <tr>
      <td><b>${escapeHtml(u.name)}</b>${u.id === user.id ? ' (you)' : ''}<br/>${escapeHtml(u.email)}</td>
      <td data-label="Role"><span class="dash-role" style="margin-left:0">${escapeHtml(u.role)}</span></td>
      <td data-label="Created">${fmtDate(u.createdAt)}</td>
      <td data-label="Last login">${u.lastLoginAt ? fmtDate(u.lastLoginAt) : '—'}</td>
      <td data-label="Actions">
        ${u.id === user.id ? '<span style="color:var(--text-muted)">—</span>' : `
          <button type="button" class="adm-mini" data-role="${u.id}" data-next="${u.role === 'admin' ? 'user' : 'admin'}">
            ${u.role === 'admin' ? 'Demote' : 'Make admin'}</button>
          <button type="button" class="adm-mini danger" data-delete="${u.id}">Delete</button>`}
      </td>
    </tr>`).join('');

  root.classList.add('full-bleed');
  root.innerHTML = `
  <style>${ACCOUNT_CSS}</style>
  <div class="dash-shell">
    ${dashSidebar(user, { admin: true })}
    <div class="dash-main">
      ${dashTopbar(user, { admin: true, themeMode: st.settings.themeMode })}
      <div class="dash-content">
    <section class="dash-section dash-overview" id="dash-overview">
      <h2><span class="ic">${icon('explore', 20)}</span>Overview</h2>
      <p class="sub">Accounts and library stats for this browser.</p>

    <div class="acct-note" style="margin-left:0;max-width:none">
      <b>Local admin — this browser only.</b> LibraVault has no server, so this
      dashboard manages the accounts and data stored in <b>this browser</b> only.
      It cannot see or control other visitors, devices, or the live site.
    </div>

    <div class="dash-stats">
      <div class="dash-stat"><div class="n">${users.length}</div><div class="l">Local accounts (${users.filter((u) => u.role === 'admin').length} admin)</div></div>
      <div class="dash-stat"><div class="n">v${escapeHtml(APP_VERSION)}</div><div class="l">App version • ${UPDATES.length} releases listed</div></div>
      <div class="dash-stat"><div class="n">${AVAILABLE_FEATURES.length}<span style="font-size:1rem"> + ${UPCOMING_FEATURES.length} soon</span></div><div class="l">Features live / upcoming</div></div>
      <div class="dash-stat"><div class="n">${st.bookmarks.length + st.watchLater.length + st.history.length}</div>
        <div class="l">Library items (${st.bookmarks.length} bookmarks • ${st.watchLater.length} later • ${st.history.length} history)</div></div>
      <div class="dash-stat"><div class="n">${storageKb}<span style="font-size:1rem"> KB</span></div><div class="l">Local storage used by this site</div></div>
      <div class="dash-stat"><div class="n">${st.readingGoal.totalMinutes}<span style="font-size:1rem"> min</span></div>
        <div class="l">Total reading time • ${st.readingGoal.streakDays}-day streak</div></div>
    </div>
    </section>

    <section class="dash-section" id="dash-users">
      <h2><span class="ic">${icon('users', 20)}</span>Local users</h2>
      <p class="sub">Accounts created in this browser. Promote, demote or delete local accounts.</p>
      <div class="adm-table-wrap">
        <table class="adm-table">
          <thead><tr><th>User</th><th>Role</th><th>Created</th><th>Last login</th><th>Actions</th></tr></thead>
          <tbody>${userRows}</tbody>
        </table>
      </div>
    </section>

    <section class="dash-section" id="dash-shortcuts">
      <h2><span class="ic">${icon('tools', 20)}</span>Content &amp; site shortcuts</h2>
      <p class="sub">Quick links for checking the public site and its content.</p>
      <div class="dash-shortcuts">
        <a class="dash-btn" href="/books" data-nav>${icon('books', 15)} Books</a>
        <a class="dash-btn" href="/audio" data-nav>${icon('audio', 15)} Audio</a>
        <a class="dash-btn" href="/video" data-nav>${icon('video', 15)} Cinema</a>
        <a class="dash-btn" href="/images" data-nav>${icon('images', 15)} Images</a>
        <a class="dash-btn" href="/search" data-nav>${icon('search', 15)} Search</a>
        <a class="dash-btn" href="/features" data-nav>${icon('check', 15)} Features page</a>
        <a class="dash-btn" href="/updates" data-nav>${icon('clock', 15)} Updates page</a>
        <a class="dash-btn" href="/tools" data-nav>${icon('tools', 15)} Tools &amp; Backup</a>
        <a class="dash-btn" href="/settings" data-nav>${icon('settings', 15)} Settings</a>
      </div>
    </section>
      </div>
    </div>
  </div>`;

  bindDashShell(root, navigate, () => renderAdminPage({ root, navigate }));
  root.querySelectorAll('[data-role]').forEach((btn) => {
    btn.addEventListener('click', () => {
      try {
        authStore.setRole(btn.dataset.role, btn.dataset.next);
        showToast('Role updated');
        renderAdminPage({ root, navigate });
      } catch (err) { showToast(err?.message || 'Could not change role'); }
    });
  });
  root.querySelectorAll('[data-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!window.confirm('Delete this local account from this browser? This cannot be undone.')) return;
      try {
        authStore.deleteUser(btn.dataset.delete);
        showToast('Local account deleted');
        renderAdminPage({ root, navigate });
      } catch (err) { showToast(err?.message || 'Could not delete account'); }
    });
  });
}
