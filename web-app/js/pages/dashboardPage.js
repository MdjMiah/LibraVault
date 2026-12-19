/**
 * User Dashboard (/dashboard) + Admin Dashboard (/admin).
 * Local accounts only (see js/store/authStore.js) — all data shown here
 * comes from this browser: libraryStore + local auth users + app data files.
 */
import { authStore } from '../store/authStore.js?v=20261219h';
import { libraryStore } from '../store/libraryStore.js?v=20261219h';
import { escapeHtml, icon, formatTimecode } from '../utils/format.js?v=20261219h';
import { updatePageSeo } from '../utils/seo.js?v=20261219h';
import { getItemRoute, showToast } from '../components/ui.js?v=20261219h';
import { APP_VERSION, UPDATES } from '../data/updates.js?v=20261219h';
import { AVAILABLE_FEATURES, UPCOMING_FEATURES } from '../data/features.js?v=20261219h';
import { ACCOUNT_CSS } from './accountStyles.js?v=20261219h';
import { getMyStreak, getLeaderboard, getCachedStreak } from '../services/activityService.js?v=20261219h';
import { notificationCardHtml, bindNotificationCard } from '../components/notificationCard.js?v=20261219h';
import { goalWidgetHtml, bindGoalWidget } from '../components/collectionWidgets.js?v=20261219h';
import { followingListHtml, bindFollowingList } from '../components/followButton.js?v=20261219h';
import {
  getSettings, ensureReferralCode, buildReferralLink, listReferralsForUser
} from '../services/dataService.js?v=20261219h';
import { listWishlist, listPriceAlerts, bestQuizToday }
  from '../services/commerceService.js?v=20261219h';

const fmtDate = (ts) => ts
  ? new Date(ts).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
  : '—';

const typeLabel = (mt) => ({
  texts: 'Book', audio: 'Audio', etree: 'Audio',
  movies: 'Film', video: 'Video', image: 'Image'
}[String(mt || '').toLowerCase()] || 'Item');

function itemCard(item, extra = '') {
  const thumb = item.thumbnail ||
    `https://archive.org/services/img/${encodeURIComponent(item.identifier)}`;
  return `
    <a class="dash-item" href="${getItemRoute(item)}" data-nav>
      <img src="${escapeHtml(thumb)}" alt="" loading="lazy" decoding="async"
        onerror="this.style.visibility='hidden'" />
      <span>
        <span class="t">${escapeHtml(item.title || item.identifier)}</span>
        <span class="m">${typeLabel(item.mediatype)} • ${escapeHtml(item.creator || 'Internet Archive')}${item.year ? ` • ${escapeHtml(item.year)}` : ''}${extra ? `<br/>${escapeHtml(extra)}` : ''}</span>
      </span>
    </a>`;
}

function section(iconName, title, sub, itemsHtml, emptyHtml) {
  return `
    <section class="dash-section">
      <h2><span class="ic">${icon(iconName, 20)}</span>${title}</h2>
      <p class="sub">${sub}</p>
      ${itemsHtml ? `<div class="dash-grid">${itemsHtml}</div>` : `<div class="dash-empty">${emptyHtml}</div>`}
    </section>`;
}

function profileHead(user, { admin = false } = {}) {
  const initial = escapeHtml((user.name || '?').trim().charAt(0).toUpperCase() || '?');
  return `
    <div class="dash-head">
      <div class="dash-profile">
        <div class="dash-avatar" aria-hidden="true">${initial}</div>
        <div>
          <h1>${admin ? 'Admin Dashboard' : `Hello, ${escapeHtml(user.name)}`}
            <span class="dash-role">${escapeHtml(user.role)}</span></h1>
          <p>${escapeHtml(user.email)} • local account since ${fmtDate(user.createdAt)} • stored only in this browser</p>
        </div>
      </div>
      <div class="dash-actions">
        ${admin
          ? '<a class="dash-btn" href="/dashboard" data-nav>My Dashboard</a>'
          : (user.role === 'admin' ? '<a class="dash-btn gold" href="/admin" data-nav>Admin Dashboard</a>' : '')}
        <a class="dash-btn" href="/library" data-nav>${icon('bookmark', 16)} My Library</a>
        <a class="dash-btn" href="/settings" data-nav>${icon('settings', 16)} Settings</a>
        <button type="button" class="dash-btn danger" id="dash-logout">Log out</button>
      </div>
    </div>`;
}

function bindLogout(root, navigate) {
  root.querySelector('#dash-logout')?.addEventListener('click', () => {
    authStore.logout();
    showToast('Logged out of your local account');
    navigate('/');
  });
}

export function renderDashboardPage({ root, navigate }) {
  const user = authStore.currentUser();
  if (!user) { navigate('/login?next=/dashboard', { replace: true }); return; }

  updatePageSeo({
    title: 'My Dashboard | LibraVault',
    description: 'Your LibraVault dashboard — bookmarks, watch later, history and reading goal, stored locally in your browser.'
  });

  const st = libraryStore.getState();
  const goal = st.readingGoal;
  const goalPct = Math.min(100, Math.round((goal.todayMinutes / Math.max(1, goal.dailyMinutesTarget)) * 100));

  const continueItems = st.history.slice(0, 6)
    .map((h) => itemCard(h, h.progressNote || `Last opened ${fmtDate(h.updatedAt)}`)).join('');
  const resumeEntries = Object.entries(st.audioResume || {})
    .sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0)).slice(0, 6);
  const resumeHtml = resumeEntries.map(([id, r]) => {
    const known = [...st.history, ...st.bookmarks].find((x) => x.identifier === id);
    const item = known || { identifier: id, title: id, mediatype: 'audio' };
    return itemCard(item, `Resume track ${(r.trackIndex || 0) + 1} at ${formatTimecode(r.timeSec || 0)}`);
  }).join('');

  root.innerHTML = `
  <style>${ACCOUNT_CSS}</style>
  <div class="acct-wrap">
    ${profileHead(user)}

    <div class="dash-stats">
      <div class="dash-stat"><div class="n">${st.bookmarks.length}</div><div class="l">Bookmarks</div></div>
      <div class="dash-stat"><div class="n">${st.watchLater.length}</div><div class="l">Watch / Listen Later</div></div>
      <div class="dash-stat"><div class="n">${st.history.length}</div><div class="l">In your history</div></div>
      <div class="dash-stat"><div class="n">${goal.todayMinutes}<span style="font-size:1rem">/${goal.dailyMinutesTarget} min</span></div>
        <div class="l">Reading goal today (${goalPct}%) • ${goal.streakDays}-day streak</div></div>
      <a class="dash-stat" href="/leaderboard" data-nav style="text-decoration:none" title="Reading leaderboard">
        <div class="n">🔥 <span id="dash-streak-count">${getCachedStreak() || '—'}</span></div>
        <div class="l" id="dash-streak-label">Day streak • view leaderboard</div></a>
    </div>

    <section class="dash-section">
      <h2><span class="ic">${icon('flame', 20)}</span>Reading streak &amp; leaderboard</h2>
      <p class="sub" id="dash-streak-sub">Read, listen, watch or download something every day to keep your flame alive.</p>
      <div id="dash-streak-body">
        <div class="dash-shortcuts">
          <a class="dash-btn gold" href="/leaderboard" data-nav>${icon('trophy', 15)} View leaderboard</a>
          <a class="dash-btn" href="/books" data-nav>${icon('books', 15)} Read something now</a>
        </div>
      </div>
    </section>

    <section class="dash-section">
      <h2><span class="ic">${icon('trophy', 20)}</span>Yearly reading goal</h2>
      <p class="sub">How many books will you finish this year? Mark books finished here, on a book's page, or in a collection.</p>
      ${goalWidgetHtml()}
    </section>

    <section class="dash-section">
      <h2><span class="ic">${icon('bell', 20)}</span>Notifications</h2>
      <p class="sub">Announcements and streak nudges as browser notifications on this device.</p>
      ${notificationCardHtml()}
    </section>

    <section class="dash-section">
      <h2><span class="ic">${icon('users', 20)}</span>Authors you follow</h2>
      <p class="sub">New-book alerts for followed authors — check archive.org for fresh uploads, or send a demo alert to test notifications on this device.</p>
      ${followingListHtml()}
    </section>

    <section class="dash-section">
      <h2><span class="ic">${icon('heart', 20)}</span>Wishlist, quiz &amp; gifts</h2>
      <p class="sub">${(() => {
        const wish = listWishlist(user.id);
        const alerts = listPriceAlerts(user.email || '');
        const best = bestQuizToday(user.id);
        return `${wish.length} wishlisted product${wish.length === 1 ? '' : 's'}` +
          ` · ${alerts.length} price alert${alerts.length === 1 ? '' : 's'}` +
          (best ? ` · today's quiz best <b>${best.points} pts</b>` : ' · today’s quiz not played yet');
      })()}</p>
      <div class="dash-shortcuts">
        <a class="dash-btn gold" href="/wishlist" data-nav>${icon('heart', 15)} My wishlist</a>
        <a class="dash-btn" href="/quiz" data-nav>${icon('trophy', 15)} Daily quiz</a>
        <a class="dash-btn" href="/redeem" data-nav>${icon('gift', 15)} Gift Pro / redeem</a>
        <a class="dash-btn" href="/products" data-nav>${icon('bookmark', 15)} Shop</a>
      </div>
    </section>

    <section class="dash-section">
      <h2><span class="ic">${icon('users', 20)}</span>Invite friends, earn Pro</h2>
      <p class="sub" data-ref-sub>Share your referral link — when a friend signs up through it,
        you both get bonus Pro days.</p>
      <div data-ref-body>
        <div class="dash-empty">Loading your referral link…</div>
      </div>
    </section>

    ${section('clock', 'Continue where you left off', 'Your most recently opened books, audio and films.',
      continueItems,
      'Nothing here yet. Open a <a href="/books" data-nav>book</a>, <a href="/audio" data-nav>audiobook</a> or <a href="/video" data-nav>film</a> and it will appear here.')}
    ${resumeHtml ? section('audio', 'Continue listening', 'Audiobooks with a saved resume position.', resumeHtml, '') : ''}
    ${section('bookmark', 'Bookmarks', 'Saved to your library in this browser.',
      st.bookmarks.slice(0, 6).map((b) => itemCard(b)).join(''),
      'No bookmarks yet. Tap the bookmark button on any item to save it here.')}
    ${section('play', 'Watch / Listen Later', 'Your queue for later.',
      st.watchLater.slice(0, 6).map((w) => itemCard(w)).join(''),
      'Your later queue is empty. Add films and audiobooks from their pages.')}

    <section class="dash-section">
      <h2><span class="ic">${icon('settings', 20)}</span>Settings &amp; shortcuts</h2>
      <p class="sub">Theme now: <b>${escapeHtml(st.settings.themeMode)}</b> • App version ${escapeHtml(APP_VERSION)} •
        Following ${st.followedCreators.length} creator${st.followedCreators.length === 1 ? '' : 's'}</p>
      <div class="dash-shortcuts">
        <button type="button" class="dash-btn" data-theme="dark">${icon('moon', 15)} Obsidian Dark</button>
        <button type="button" class="dash-btn" data-theme="light">${icon('sun', 15)} Parchment Light</button>
        <button type="button" class="dash-btn" data-theme="system">System Auto</button>
        <a class="dash-btn" href="/tools" data-nav>${icon('tools', 15)} Studio Tools &amp; Backup</a>
        <a class="dash-btn" href="/updates" data-nav>${icon('clock', 15)} Version &amp; Updates</a>
        <a class="dash-btn" href="/features" data-nav>${icon('check', 15)} Features</a>
      </div>
      <div class="acct-note" style="margin-left:0">
        <b>Local account reminder:</b> this dashboard reads data stored only in
        this browser. Use <a href="/tools" data-nav style="color:var(--brand-gold)">Tools → Export backup</a>
        to keep a copy of your library.
      </div>
    </section>
  </div>`;

  bindLogout(root, navigate);
  bindNotificationCard(root);
  bindGoalWidget(root);
  bindFollowingList(root, { rerender: () => renderDashboardPage({ root, navigate }) });

  // Referral link/code + invited list fill in async; the rest of the
  // dashboard stays usable if the fetch ever fails.
  (async () => {
    const body = root.querySelector('[data-ref-body]');
    if (!body) return;
    const maskEmail = (email) => {
      const [name, domain] = String(email || '').split('@');
      if (!domain) return '';
      return `${(name || '?').charAt(0)}***@${domain}`;
    };
    const copyText = async (text, label) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast(`${label} copied — share it with a friend!`);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); showToast(`${label} copied — share it with a friend!`); }
        catch { showToast(`Copy this ${label.toLowerCase()}: ${text}`); }
        ta.remove();
      }
    };
    try {
      const bonusDays = Math.max(0, Number(getSettings().referralBonusDays) || 0);
      const [code, referrals] = await Promise.all([
        ensureReferralCode(user),
        listReferralsForUser(user.id).catch(() => [])
      ]);
      if (!body.isConnected) return;
      const link = buildReferralLink(code, window.location.origin);
      const earned = referrals.reduce(
        (sum, r) => sum + (r.status === 'rewarded' ? Number(r.bonusDays) || 0 : 0), 0);
      const sub = root.querySelector('[data-ref-sub]');
      if (sub) {
        sub.textContent = bonusDays > 0
          ? `Share your referral link — when a friend signs up through it, you both get ${bonusDays} days of Pro free.`
          : 'Share your referral link — friends who sign up through it are listed here.';
      }
      const inputStyle = 'flex:1 1 220px;min-width:0;box-sizing:border-box;min-height:48px;' +
        'padding:12px 13px;border-radius:12px;font-size:16px;font-weight:700;' +
        'color:var(--text-primary);background:var(--input-bg);border:1px solid var(--card-border);outline:none';
      body.innerHTML = `
        <div style="display:grid;gap:12px">
          <div style="display:flex;gap:9px;flex-wrap:wrap;align-items:stretch">
            <input readonly value="${escapeHtml(link)}" aria-label="Your referral link" style="${inputStyle}" />
            <button type="button" class="dash-btn gold" data-ref-copy-link style="min-height:48px">
              ${icon('copy', 15)} Copy link</button>
          </div>
          <div style="display:flex;gap:9px;flex-wrap:wrap;align-items:stretch">
            <input readonly value="${escapeHtml(code)}" aria-label="Your referral code"
              style="${inputStyle};letter-spacing:.08em" />
            <button type="button" class="dash-btn" data-ref-copy-code style="min-height:48px">
              ${icon('copy', 15)} Copy code</button>
          </div>
          <p style="margin:0;color:var(--text-secondary);font-size:.92rem">
            <b style="color:var(--brand-gold)">${referrals.length}</b>
            friend${referrals.length === 1 ? '' : 's'} invited •
            <b style="color:var(--brand-gold)">${earned}</b> bonus Pro day${earned === 1 ? '' : 's'} earned
            ${user.proUntil && user.proUntil > Date.now()
              ? `• Pro active until <b>${fmtDate(user.proUntil)}</b>` : ''}
          </p>
          ${referrals.length ? `
          <div class="dash-grid">
            ${referrals.map((r) => `
            <div class="dash-item" style="cursor:default">
              <span>
                <span class="t">${escapeHtml(r.referredName || 'New reader')}</span>
                <span class="m">${escapeHtml(maskEmail(r.referredEmail))} • joined ${fmtDate(r.createdAt)}<br/>
                ${r.status === 'rewarded'
                  ? `🎁 +${Number(r.bonusDays) || 0} Pro days for both of you`
                  : 'Referral recorded'}</span>
              </span>
            </div>`).join('')}
          </div>` : `
          <div class="dash-empty">No referrals yet. Copy your link above and send it to a friend —
            your bonus Pro days land as soon as they create their account.</div>`}
        </div>`;
      body.querySelector('[data-ref-copy-link]')?.addEventListener('click', () => copyText(link, 'Referral link'));
      body.querySelector('[data-ref-copy-code]')?.addEventListener('click', () => copyText(code, 'Referral code'));
    } catch {
      if (body.isConnected) {
        body.innerHTML = `<div class="dash-empty">Your referral link couldn't load just now.
          <br/><button type="button" class="dash-btn" data-ref-retry style="margin-top:12px">Try again</button></div>`;
        body.querySelector('[data-ref-retry]')?.addEventListener('click', () =>
          renderDashboardPage({ root, navigate }));
      }
    }
  })();
  root.querySelectorAll('[data-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      libraryStore.applyTheme(btn.dataset.theme);
      showToast(`Theme: ${btn.dataset.theme}`);
      renderDashboardPage({ root, navigate });
    });
  });

  // Streak flame + rank fill in async (activity lives in dataService);
  // the shortcuts above stay usable if the fetch ever fails.
  Promise.all([getMyStreak(), getLeaderboard()]).then(([streak, board]) => {
    const count = root.querySelector('#dash-streak-count');
    const label = root.querySelector('#dash-streak-label');
    const sub = root.querySelector('#dash-streak-sub');
    const bodyEl = root.querySelector('#dash-streak-body');
    if (!count || !bodyEl) return; // navigated away
    count.textContent = streak.current;
    if (label) {
      label.textContent = `Day streak • rank #${board.me?.rank || '—'} of ${board.rows.length} • ${board.me?.points || 0} points`;
    }
    if (sub) {
      sub.textContent = streak.activeToday
        ? `Active today ✓ • ${streak.todayPoints} points earned today • best streak ${streak.longest} day${streak.longest === 1 ? '' : 's'}.`
        : `Not active yet today — open a book, audiobook or film to keep your ${streak.current}-day streak alive.`;
    }
    bodyEl.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px" aria-label="Last 7 days">
        ${streak.last7.map((d) => `
          <div style="width:38px;text-align:center" title="${d.date}${d.active ? ` • ${d.points} points` : ' • no activity'}">
            <div style="width:34px;height:34px;margin:0 auto;border-radius:50%;display:flex;align-items:center;justify-content:center;
              border:1px solid ${d.active ? 'var(--brand-gold-border)' : 'var(--card-border)'};
              background:${d.active ? 'var(--brand-gold-soft)' : 'var(--pill-bg)'};color:var(--text-muted);
              ${d.isToday ? 'outline:2px solid var(--brand-gold);outline-offset:2px' : ''}">${d.active ? '🔥' : '·'}</div>
            <div style="margin-top:5px;font-size:.7rem;font-weight:700;color:var(--text-muted);text-transform:uppercase">${escapeHtml(d.label)}</div>
          </div>`).join('')}
      </div>
      <div class="dash-shortcuts">
        <a class="dash-btn gold" href="/leaderboard" data-nav>${icon('trophy', 15)} View leaderboard</a>
        <a class="dash-btn" href="/books" data-nav>${icon('books', 15)} Read something now</a>
        <a class="dash-btn" href="/audio" data-nav>${icon('audio', 15)} Listen</a>
      </div>`;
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

  root.innerHTML = `
  <style>${ACCOUNT_CSS}</style>
  <div class="acct-wrap">
    ${profileHead(user, { admin: true })}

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

    <section class="dash-section">
      <h2><span class="ic">${icon('users', 20)}</span>Local users</h2>
      <p class="sub">Accounts created in this browser. Promote, demote or delete local accounts.</p>
      <div class="adm-table-wrap">
        <table class="adm-table">
          <thead><tr><th>User</th><th>Role</th><th>Created</th><th>Last login</th><th>Actions</th></tr></thead>
          <tbody>${userRows}</tbody>
        </table>
      </div>
    </section>

    <section class="dash-section">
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
  </div>`;

  bindLogout(root, navigate);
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
