/** Dashboard section: Reading streak & leaderboard. */
import { icon, escapeHtml } from '../../utils/format.js?v=20261219k';
import { getMyStreak, getLeaderboard } from '../../services/activityService.js?v=20261219k';

export function render() {
  return `
    <section class="dash-section" id="dash-streak">
      <h2><span class="ic">${icon('flame', 20)}</span>Reading streak &amp; leaderboard</h2>
      <p class="sub" id="dash-streak-sub">Read, listen, watch or download something every day to keep your flame alive.</p>
      <div id="dash-streak-body">
        <div class="dash-shortcuts">
          <a class="dash-btn gold" href="/leaderboard" data-nav>${icon('trophy', 15)} View leaderboard</a>
          <a class="dash-btn" href="/books" data-nav>${icon('books', 15)} Read something now</a>
        </div>
      </div>
    </section>`;
}

export function bind(root) {
  // Streak flame + rank fill in async (activity lives in dataService);
  // the shortcuts above stay usable if the fetch ever fails.
  Promise.all([getMyStreak(), getLeaderboard()]).then(([streak, board]) => {
    const sub = root.querySelector('#dash-streak-sub');
    const bodyEl = root.querySelector('#dash-streak-body');
    if (!bodyEl) return; // switched section / navigated away
    const topCount = root.querySelector('#dash-top-streak-count');
    if (topCount) topCount.textContent = streak.current;
    if (sub) {
      sub.textContent = streak.activeToday
        ? `Active today ✓ • ${streak.todayPoints} points earned today • best streak ${streak.longest} day${streak.longest === 1 ? '' : 's'} • rank #${board.me?.rank || '—'} of ${board.rows.length} • ${board.me?.points || 0} points.`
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
