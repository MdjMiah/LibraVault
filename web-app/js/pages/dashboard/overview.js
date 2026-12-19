/** Dashboard section: Overview (stats at a glance). */
import { icon } from '../../utils/format.js?v=20261219i';
import { getCachedStreak } from '../../services/activityService.js?v=20261219i';

export function render({ st }) {
  const goal = st.readingGoal;
  const goalPct = Math.min(100, Math.round((goal.todayMinutes / Math.max(1, goal.dailyMinutesTarget)) * 100));
  return `
    <section class="dash-section dash-overview" id="dash-overview">
      <h2><span class="ic">${icon('explore', 20)}</span>Overview</h2>
      <p class="sub">Your library, reading goal and streak at a glance.</p>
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
      <div class="dash-shortcuts" style="margin-top:18px">
        <button type="button" class="dash-btn gold" data-go-section="continue">${icon('clock', 15)} Continue where you left off</button>
        <button type="button" class="dash-btn" data-go-section="bookmarks">${icon('bookmark', 15)} Bookmarks</button>
        <button type="button" class="dash-btn" data-go-section="wishlist">${icon('heart', 15)} Wishlist</button>
        <a class="dash-btn" href="/books" data-nav>${icon('books', 15)} Read something now</a>
      </div>
    </section>`;
}
