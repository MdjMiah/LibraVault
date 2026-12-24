/** Dashboard section: Overview (stats at a glance). */
import { icon } from '../../utils/format.js?v=20261224b';
import { getCachedStreak } from '../../services/activityService.js?v=20261224b';

/* Scoped to #dash-overview so no shared stylesheet is touched.
   Grid: 3 library cards on row 1, goal + streak wide cards on row 2;
   two columns on phones with the goal card full-width (progress bar
   gets room, no orphan half-card). */
const CSS = `
#dash-overview{max-width:1180px}
#dash-overview .ov-head{display:flex;align-items:flex-start;gap:14px;margin-bottom:20px}
#dash-overview .ov-head-ic{flex:0 0 46px;width:46px;height:46px;border-radius:14px;display:flex;
  align-items:center;justify-content:center;color:var(--brand-gold);
  border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft)}
#dash-overview .ov-head h2{margin:2px 0 3px;font-size:clamp(1.25rem,2.4vw,1.55rem);
  line-height:1.2;color:var(--text-primary)}
#dash-overview .ov-head .sub{margin:0;color:var(--text-muted);font-size:.92rem;line-height:1.55}
#dash-overview .ov-stats{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:14px}
#dash-overview .ov-card{grid-column:span 2;min-width:0;padding:20px;border-radius:20px;
  border:1px solid var(--card-border);box-shadow:var(--card-shadow);
  background:linear-gradient(160deg,var(--card-top),var(--card-bottom));
  display:flex;flex-direction:column;gap:4px}
#dash-overview .ov-card.wide{grid-column:span 3}
#dash-overview a.ov-card{text-decoration:none;transition:transform .18s ease,border-color .18s ease}
#dash-overview a.ov-card:hover{transform:translateY(-3px);border-color:var(--card-border-hover)}
#dash-overview a.ov-card:focus-visible,#dash-overview .ov-btn:focus-visible{
  outline:2px solid var(--brand-gold);outline-offset:3px}
#dash-overview .ov-ic{width:40px;height:40px;border-radius:12px;display:flex;align-items:center;
  justify-content:center;margin-bottom:10px;color:var(--ov-accent,var(--brand-gold));
  background:var(--pill-bg);border:1px solid var(--card-border)}
#dash-overview .ov-n{font-size:clamp(1.7rem,3vw,2.15rem);font-weight:800;line-height:1.05;
  color:var(--text-primary);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
#dash-overview .ov-n .unit{font-size:1rem;font-weight:700;color:var(--text-muted)}
#dash-overview .ov-l{font-size:.92rem;font-weight:700;color:var(--text-secondary);line-height:1.4}
#dash-overview .ov-s{font-size:.82rem;color:var(--text-muted);line-height:1.5}
#dash-overview .ov-bar{height:8px;border-radius:99px;background:var(--pill-bg);
  border:1px solid var(--divider-subtle);overflow:hidden;margin-top:12px}
#dash-overview .ov-bar i{display:block;height:100%;border-radius:99px;
  background:linear-gradient(90deg,var(--brand-gold-highlight),var(--brand-gold))}
#dash-overview .ov-goal-row{display:flex;align-items:flex-end;justify-content:space-between;gap:12px}
#dash-overview .ov-pct{flex:0 0 auto;padding:5px 12px;border-radius:999px;font-size:.82rem;
  font-weight:800;color:var(--brand-gold);border:1px solid var(--brand-gold-border);
  background:var(--brand-gold-soft);font-variant-numeric:tabular-nums}
#dash-overview .ov-streak-row{display:flex;align-items:center;gap:14px;flex:1}
#dash-overview .ov-streak-row .ov-ic{margin:0;flex:0 0 52px;width:52px;height:52px;border-radius:50%;
  color:var(--brand-gold);border-color:var(--brand-gold-border);background:var(--brand-gold-soft)}
#dash-overview .ov-streak-txt{min-width:0;flex:1}
#dash-overview .ov-chev{flex:0 0 auto;color:var(--text-muted);display:flex}
#dash-overview .ov-actions{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:16px}
#dash-overview .ov-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;
  min-height:50px;padding:11px 16px;border-radius:14px;cursor:pointer;text-align:center;
  border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-primary);
  font-size:.9rem;font-weight:700;line-height:1.3;text-decoration:none;
  transition:transform .18s ease,border-color .18s ease}
#dash-overview .ov-btn:hover{transform:translateY(-2px);border-color:var(--card-border-hover)}
#dash-overview .ov-btn.gold{border:0;color:var(--text-inverse);
  background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold))}
@media (max-width:1100px){
  #dash-overview .ov-actions{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media (max-width:640px){
  #dash-overview .ov-head{gap:11px;margin-bottom:16px}
  #dash-overview .ov-head-ic{flex-basis:40px;width:40px;height:40px;border-radius:12px}
  #dash-overview .ov-stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  #dash-overview .ov-card{grid-column:span 1;padding:16px;border-radius:17px}
  #dash-overview .ov-card.wide{grid-column:span 1}
  #dash-overview .ov-card.goal{grid-column:span 2;order:5}
  #dash-overview .ov-ic{width:36px;height:36px;margin-bottom:8px}
  #dash-overview .ov-streak-row{flex-direction:column;align-items:flex-start;gap:8px}
  #dash-overview .ov-streak-row .ov-ic{flex-basis:40px;width:40px;height:40px;margin-bottom:2px}
  #dash-overview .ov-streak-row .ov-l{font-size:.84rem}
  #dash-overview .ov-chev{display:none}
  #dash-overview .ov-actions{gap:9px}
  #dash-overview .ov-btn:first-child{grid-column:span 2}
}
@media (prefers-reduced-motion:reduce){
  #dash-overview a.ov-card,#dash-overview .ov-btn{transition:none}
  #dash-overview a.ov-card:hover,#dash-overview .ov-btn:hover{transform:none}
}
`;

export function render({ st }) {
  const goal = st.readingGoal;
  const target = Math.max(1, goal.dailyMinutesTarget || 0);
  const today = Math.max(0, goal.todayMinutes || 0);
  const goalPct = Math.min(100, Math.round((today / target) * 100));
  const left = Math.max(0, Math.round((target - today) * 10) / 10);
  const card = (accent, ic, n, label, sub) => `
        <div class="ov-card" style="--ov-accent:var(${accent})">
          <span class="ov-ic" aria-hidden="true">${icon(ic, 20)}</span>
          <div class="ov-n">${n}</div>
          <div class="ov-l">${label}</div>
          <div class="ov-s">${sub}</div>
        </div>`;
  return `
    <section class="dash-section dash-overview" id="dash-overview">
      <style>${CSS}</style>
      <div class="ov-head">
        <span class="ov-head-ic" aria-hidden="true">${icon('explore', 22)}</span>
        <div>
          <h2>Overview</h2>
          <p class="sub">Your library, reading goal and streak at a glance.</p>
        </div>
      </div>
      <div class="ov-stats">
        ${card('--accent-books', 'bookmark', st.bookmarks.length, 'Bookmarks', 'Saved in your library')}
        ${card('--accent-video', 'clock', st.watchLater.length, 'Watch / Listen later', 'Queued for later')}
        ${card('--accent-images', 'explore', st.history.length, 'In your history', 'Recently opened')}
        <div class="ov-card wide goal" style="--ov-accent:var(--brand-emerald)">
          <span class="ov-ic" aria-hidden="true">${icon('books', 20)}</span>
          <div class="ov-goal-row">
            <div class="ov-n">${today}<span class="unit"> / ${target} min</span></div>
            <span class="ov-pct">${goalPct}%</span>
          </div>
          <div class="ov-l">Reading goal today</div>
          <div class="ov-s">${left > 0
            ? `${left} min to reach today's target • ${goal.streakDays}-day goal streak`
            : `Target reached — well done • ${goal.streakDays}-day goal streak`}</div>
          <div class="ov-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100"
            aria-valuenow="${goalPct}" aria-label="Reading goal today, ${goalPct} percent">
            <i style="width:${goalPct}%"></i>
          </div>
        </div>
        <a class="ov-card wide" href="/leaderboard" data-nav title="Reading leaderboard">
          <div class="ov-streak-row">
            <span class="ov-ic" aria-hidden="true">${icon('flame', 26)}</span>
            <div class="ov-streak-txt">
              <div class="ov-n"><span id="dash-streak-count">${getCachedStreak() || '—'}</span><span class="unit"> days</span></div>
              <div class="ov-l" id="dash-streak-label">Day streak • view leaderboard</div>
            </div>
            <span class="ov-chev" aria-hidden="true">${icon('chevronRight', 20)}</span>
          </div>
        </a>
      </div>
      <div class="ov-actions">
        <button type="button" class="ov-btn gold" data-go-section="continue">${icon('clock', 16)} Continue where you left off</button>
        <button type="button" class="ov-btn" data-go-section="bookmarks">${icon('bookmark', 16)} Bookmarks</button>
        <button type="button" class="ov-btn" data-go-section="wishlist">${icon('heart', 16)} Wishlist</button>
        <a class="ov-btn" href="/books" data-nav>${icon('books', 16)} Read something now</a>
      </div>
    </section>`;
}
