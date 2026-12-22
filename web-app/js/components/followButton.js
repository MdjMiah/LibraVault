/**
 * LibraVault author Follow button + dashboard Following list.
 * Data: js/services/followService.js (libraryStore followedCreators +
 * per-author new-book alert prefs, local/demo).
 *
 * Any page:
 *   html += followButtonHtml(authorName)          // pill + bell toggle
 *   bindFollowButtons(root, { onChange })          // wires every button
 * Dashboard:
 *   html += followingListHtml()
 *   bindFollowingList(root, { rerender })          // unfollow, alerts,
 *                                                  // check-now, demo alert
 */
import { escapeHtml, getInitials, icon } from '../utils/format.js?v=20261222a';
import { showToast } from './ui.js?v=20261222a';
import { getNotificationState } from '../services/notificationService.js?v=20261222a';
import {
  isFollowingAuthor, toggleFollowAuthor, followAlertsOn, setFollowAlerts,
  listFollows, listFollowAlerts, clearFollowAlerts,
  checkNewBooksForFollows, simulateDemoAlert
} from '../services/followService.js?v=20261222a';
import { taxonomySlug } from '../services/slug.js?v=20261222a';

const fmtDate = (ts) => {
  const d = new Date(Number(ts) || 0);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, {
    day: 'numeric', month: 'short', year: 'numeric'
  });
};

/**
 * Follow pill for an author, with a bell toggle for new-book alerts
 * (shown only while following). `compact` = smaller pill for item pages.
 * Returns '' for placeholder creators nobody should follow.
 */
export function followButtonHtml(authorName, { compact = false, label = 'Follow Author' } = {}) {
  const name = String(authorName || '').trim();
  if (!name || ['internet archive', 'unknown', 'unknown author'].includes(name.toLowerCase())) return '';
  const following = isFollowingAuthor(name);
  const alerts = followAlertsOn(name);
  return `
  <span class="lv-follow-wrap" data-follow-wrap="${escapeHtml(name)}"
    style="display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap">
    <button type="button" class="follow-pill ${following ? 'following' : ''}" data-follow-author="${escapeHtml(name)}" data-follow-label="${escapeHtml(label)}"
      aria-pressed="${following}" aria-label="${following ? `Unfollow ${escapeHtml(name)}` : `Follow ${escapeHtml(name)} for new-book alerts`}"
      ${compact ? 'style="min-height:38px;padding:0 14px;font-size:.8rem"' : ''}>
      ${following ? 'Following' : `+ ${escapeHtml(label)}`}
    </button>
    <button type="button" class="btn-glass" data-follow-alerts="${escapeHtml(name)}"
      aria-pressed="${alerts}" title="New-book alerts for ${escapeHtml(name)}"
      aria-label="New-book alerts for ${escapeHtml(name)}: ${alerts ? 'on' : 'off'}"
      style="min-height:${compact ? 38 : 42}px;padding:0 12px;font-size:.8rem;${following ? '' : 'display:none;'}${alerts ? 'color:var(--brand-gold);border-color:var(--brand-gold-border,rgba(201,162,39,.45))' : 'color:var(--text-muted)'}">
      ${icon('bell', 15)} ${alerts ? 'Alerts on' : 'Alerts off'}
    </button>
  </span>`;
}

function paintWrap(wrap, name) {
  const following = isFollowingAuthor(name);
  const alerts = followAlertsOn(name);
  const btn = wrap.querySelector('[data-follow-author]');
  if (btn) {
    btn.classList.toggle('following', following);
    btn.setAttribute('aria-pressed', String(following));
    btn.setAttribute('aria-label', following
      ? `Unfollow ${name}` : `Follow ${name} for new-book alerts`);
    btn.textContent = following ? 'Following' : `+ ${btn.dataset.followLabel || 'Follow Author'}`;
  }
  const bell = wrap.querySelector('[data-follow-alerts]');
  if (bell) {
    bell.style.display = following ? '' : 'none';
    bell.setAttribute('aria-pressed', String(alerts));
    bell.setAttribute('aria-label', `New-book alerts for ${name}: ${alerts ? 'on' : 'off'}`);
    bell.style.color = alerts ? 'var(--brand-gold)' : 'var(--text-muted)';
    bell.innerHTML = `${icon('bell', 15)} ${alerts ? 'Alerts on' : 'Alerts off'}`;
  }
}

/** Wire every follow button under `root`. onChange(name, following). */
export function bindFollowButtons(root, { onChange = null } = {}) {
  if (!root) return;
  root.querySelectorAll('[data-follow-author]').forEach((btn) => {
    if (btn.dataset.followBound) return;
    btn.dataset.followBound = '1';
    btn.addEventListener('click', () => {
      const name = btn.dataset.followAuthor;
      const nowFollowing = toggleFollowAuthor(name);
      const wrap = btn.closest('[data-follow-wrap]') || root;
      paintWrap(wrap, name);
      showToast(nowFollowing
        ? `Following ${name} — new-book alerts on 🔔`
        : `Unfollowed ${name}`);
      onChange?.(name, nowFollowing);
    });
  });
  root.querySelectorAll('[data-follow-alerts]').forEach((btn) => {
    if (btn.dataset.followBound) return;
    btn.dataset.followBound = '1';
    btn.addEventListener('click', () => {
      const name = btn.dataset.followAlerts;
      const on = setFollowAlerts(name, !followAlertsOn(name));
      paintWrap(btn.closest('[data-follow-wrap]') || root, name);
      showToast(on ? `New-book alerts on for ${name}` : `New-book alerts off for ${name}`);
      onChange?.(name, isFollowingAuthor(name));
    });
  });
}

/* ------------------------------------------------------------------ */
/* Dashboard: Following list + alert history                           */
/* ------------------------------------------------------------------ */

export function followingListHtml() {
  const follows = listFollows();
  const alerts = listFollowAlerts();
  const notif = getNotificationState();
  const authorRow = (f) => `
    <div style="display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--divider-subtle,var(--card-border));flex-wrap:wrap">
      <span class="avatar-circle" aria-hidden="true" style="flex-shrink:0">${escapeHtml(getInitials(f.name))}</span>
      <div style="min-width:0;flex:1 1 160px">
        <a href="/creator/${taxonomySlug('creator', f.name)}" data-nav
          style="font-weight:700;color:var(--text-primary);text-decoration:none;overflow-wrap:anywhere">${escapeHtml(f.name)}</a>
        <div style="font-size:.78rem;color:var(--text-muted);margin-top:2px">
          ${f.followedAt ? `Following since ${escapeHtml(fmtDate(f.followedAt))}` : 'Followed author'}
          ${f.lastCheckedAt ? ` · checked ${escapeHtml(fmtDate(f.lastCheckedAt))}` : ' · not checked yet'}
        </div>
      </div>
      <span data-follow-wrap="${escapeHtml(f.name)}" style="display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn-glass" data-follow-alerts="${escapeHtml(f.name)}"
          aria-pressed="${f.alerts}" aria-label="New-book alerts for ${escapeHtml(f.name)}: ${f.alerts ? 'on' : 'off'}"
          style="min-height:38px;padding:0 12px;font-size:.8rem;${f.alerts ? 'color:var(--brand-gold)' : 'color:var(--text-muted)'}">
          ${icon('bell', 15)} ${f.alerts ? 'Alerts on' : 'Alerts off'}
        </button>
        <button type="button" class="follow-pill following" data-follow-author="${escapeHtml(f.name)}" data-follow-label="Follow Author"
          aria-pressed="true" aria-label="Unfollow ${escapeHtml(f.name)}"
          style="min-height:38px;padding:0 14px;font-size:.8rem">Following</button>
      </span>
    </div>`;
  const alertRow = (a) => `
    <div style="display:flex;gap:10px;padding:10px 0;border-top:1px solid var(--divider-subtle,var(--card-border))">
      <span aria-hidden="true" style="color:var(--brand-gold);flex-shrink:0;margin-top:2px">${icon('bell', 16)}</span>
      <div style="min-width:0;flex:1">
        <a href="${escapeHtml(a.href || '/dashboard')}" data-nav
          style="color:var(--text-primary);font-weight:600;text-decoration:none;overflow-wrap:anywhere">${escapeHtml(a.title)}</a>
        ${a.demo ? '<span style="font-size:.62rem;font-weight:800;letter-spacing:.08em;padding:2px 7px;border-radius:999px;color:var(--brand-gold);border:1px solid var(--brand-gold-border,rgba(201,162,39,.45));margin-left:6px">DEMO</span>' : ''}
        <div style="font-size:.78rem;color:var(--text-muted);margin-top:2px">
          ${escapeHtml(a.author)} · ${escapeHtml(fmtDate(a.createdAt))}
        </div>
      </div>
    </div>`;
  return `
  <div id="lv-following">
    ${follows.length ? follows.map(authorRow).join('') : `
      <div class="dash-empty">You are not following any author yet. Tap
        <b>+ Follow Author</b> on a creator or book page and new uploads by
        that author will be flagged here.</div>`}
    <div style="display:flex;gap:9px;flex-wrap:wrap;margin-top:16px">
      <button type="button" class="dash-btn gold" id="lv-follow-check" ${follows.length ? '' : 'disabled style="opacity:.55"'}>
        ${icon('loop', 15)} Check for new books</button>
      <button type="button" class="dash-btn" id="lv-follow-demo">
        ${icon('bell', 15)} Send demo alert</button>
      ${alerts.length ? `<button type="button" class="dash-btn" id="lv-follow-clear">Clear alerts</button>` : ''}
    </div>
    <p class="sub" style="margin-top:10px" id="lv-follow-status" aria-live="polite">
      ${notif.enabled
        ? 'Browser notifications are on — new-book alerts will also pop up on this device.'
        : 'Alerts appear here in your dashboard. Turn on Notifications above to also get a browser pop-up on this device.'}
      Checks run while LibraVault is open (no server push yet); the first check
      for an author only records what already exists.
    </p>
    ${alerts.length ? `
      <h3 style="margin:18px 0 2px;font-size:1rem">New-book alerts</h3>
      ${alerts.slice(0, 8).map(alertRow).join('')}` : ''}
  </div>`;
}

/**
 * Wire the dashboard Following list. `rerender()` repaints the section
 * (or page) after unfollow / alert changes.
 */
export function bindFollowingList(root, { rerender = null } = {}) {
  const box = root?.querySelector('#lv-following');
  if (!box) return;
  bindFollowButtons(box, { onChange: () => rerender?.() });

  box.querySelector('#lv-follow-check')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const status = box.querySelector('#lv-follow-status');
    btn.disabled = true;
    btn.textContent = 'Checking archive.org…';
    try {
      const res = await checkNewBooksForFollows();
      const msg = res.newAlerts.length
        ? `🎉 ${res.newAlerts.length} new book${res.newAlerts.length === 1 ? '' : 's'} from authors you follow!`
        : res.baselined
          ? `Baseline saved for ${res.baselined} author${res.baselined === 1 ? '' : 's'} — future uploads will alert you.`
          : res.checked
            ? 'No new books since the last check. You are up to date.'
            : 'Nothing to check — alerts are off for every followed author.';
      showToast(msg);
      if (status) status.textContent = msg;
      rerender?.();
    } catch {
      showToast('Could not check archive.org just now — try again in a moment.');
      btn.disabled = false;
      btn.innerHTML = `${icon('loop', 15)} Check for new books`;
    }
  });

  box.querySelector('#lv-follow-demo')?.addEventListener('click', async () => {
    const first = listFollows()[0]?.name || 'Rabindranath Tagore';
    await simulateDemoAlert(first);
    showToast('Demo alert sent — see it under New-book alerts 🔔');
    rerender?.();
  });

  box.querySelector('#lv-follow-clear')?.addEventListener('click', () => {
    clearFollowAlerts();
    showToast('Alerts cleared');
    rerender?.();
  });
}
