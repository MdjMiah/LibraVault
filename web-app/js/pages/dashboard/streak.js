/** Dashboard section: Reading streak & leaderboard. */
import { icon, escapeHtml } from '../../utils/format.js?v=20261219q';
import { getMyStreak, getLeaderboard } from '../../services/activityService.js?v=20261219q';

/* Scoped to #dash-streak so no shared stylesheet is touched.
   Hero card (current streak) + 4 stat cards + a fixed 7-column
   last-7-days strip that can never wrap an orphan day onto row 2. */
const CSS = `
#dash-streak{max-width:1180px}
#dash-streak .sk-head{display:flex;align-items:flex-start;gap:14px;margin-bottom:20px}
#dash-streak .sk-head-ic{flex:0 0 46px;width:46px;height:46px;border-radius:14px;display:flex;
  align-items:center;justify-content:center;color:var(--brand-gold);
  border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft)}
#dash-streak .sk-head h2{margin:2px 0 3px;font-size:clamp(1.25rem,2.4vw,1.55rem);
  line-height:1.2;color:var(--text-primary)}
#dash-streak .sk-head .sub{margin:0;color:var(--text-muted);font-size:.92rem;line-height:1.55}
#dash-streak .sk-hero{display:flex;align-items:center;gap:22px;padding:24px;border-radius:22px;
  border:1px solid var(--brand-gold-border);box-shadow:var(--card-shadow);
  background:radial-gradient(120% 160% at 0% 0%,var(--brand-gold-soft),transparent 55%),
    linear-gradient(160deg,var(--card-top),var(--card-bottom))}
#dash-streak .sk-flame{flex:0 0 96px;width:96px;height:96px;border-radius:50%;display:flex;
  align-items:center;justify-content:center;color:var(--brand-gold);
  border:2px solid var(--brand-gold-border);background:var(--brand-gold-soft)}
#dash-streak .sk-hero-txt{min-width:0;flex:1}
#dash-streak .sk-big{font-size:clamp(2.2rem,5vw,3.1rem);font-weight:800;line-height:1;
  color:var(--text-primary);font-variant-numeric:tabular-nums}
#dash-streak .sk-big .unit{font-size:1.05rem;font-weight:700;color:var(--text-muted)}
#dash-streak .sk-hero-l{margin-top:6px;font-size:.95rem;font-weight:700;color:var(--text-secondary)}
#dash-streak .sk-status{display:inline-flex;align-items:center;gap:7px;margin-top:12px;
  padding:6px 13px;border-radius:999px;font-size:.83rem;font-weight:800;line-height:1.35;
  border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-secondary)}
#dash-streak .sk-status.on{color:var(--brand-emerald);border-color:var(--brand-emerald)}
#dash-streak .sk-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-top:14px}
#dash-streak .sk-card{min-width:0;padding:18px;border-radius:18px;border:1px solid var(--card-border);
  background:linear-gradient(160deg,var(--card-top),var(--card-bottom));box-shadow:var(--card-shadow)}
#dash-streak .sk-ic{width:38px;height:38px;border-radius:11px;display:flex;align-items:center;
  justify-content:center;margin-bottom:10px;color:var(--sk-accent,var(--brand-gold));
  background:var(--pill-bg);border:1px solid var(--card-border)}
#dash-streak .sk-n{font-size:clamp(1.45rem,2.6vw,1.85rem);font-weight:800;line-height:1.1;
  color:var(--text-primary);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
#dash-streak .sk-n .unit{font-size:.9rem;font-weight:700;color:var(--text-muted)}
#dash-streak .sk-l{margin-top:4px;font-size:.86rem;font-weight:700;color:var(--text-secondary);line-height:1.4}
#dash-streak .sk-s{font-size:.8rem;color:var(--text-muted);line-height:1.5}
#dash-streak .sk-week{margin-top:14px;padding:20px;border-radius:20px;border:1px solid var(--card-border);
  background:linear-gradient(160deg,var(--card-top),var(--card-bottom));box-shadow:var(--card-shadow)}
#dash-streak .sk-week-h{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;
  gap:6px 14px;margin-bottom:16px}
#dash-streak .sk-week-h h3{margin:0;font-size:1rem;color:var(--text-primary)}
#dash-streak .sk-week-h span{font-size:.84rem;color:var(--text-muted);font-variant-numeric:tabular-nums}
#dash-streak .sk-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;list-style:none;margin:0;padding:0}
#dash-streak .sk-day{text-align:center;min-width:0}
#dash-streak .sk-dot{width:min(52px,100%);aspect-ratio:1;margin:0 auto;border-radius:50%;
  display:flex;align-items:center;justify-content:center;color:var(--text-muted);
  border:1px solid var(--card-border);background:var(--pill-bg)}
#dash-streak .sk-day.active .sk-dot{color:var(--brand-gold);
  border-color:var(--brand-gold-border);background:var(--brand-gold-soft)}
#dash-streak .sk-day.today .sk-dot{outline:2px solid var(--brand-gold);outline-offset:2px}
#dash-streak .sk-dow{margin-top:8px;font-size:.72rem;font-weight:800;letter-spacing:.06em;
  text-transform:uppercase;color:var(--text-muted)}
#dash-streak .sk-day.today .sk-dow{color:var(--brand-gold)}
#dash-streak .sk-pts{margin-top:2px;font-size:.72rem;color:var(--text-muted);
  font-variant-numeric:tabular-nums}
#dash-streak .sk-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:16px}
#dash-streak .sk-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;
  min-height:50px;padding:11px 16px;border-radius:14px;cursor:pointer;text-align:center;
  border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-primary);
  font-size:.9rem;font-weight:700;line-height:1.3;text-decoration:none;
  transition:transform .18s ease,border-color .18s ease}
#dash-streak .sk-btn:hover{transform:translateY(-2px);border-color:var(--card-border-hover)}
#dash-streak .sk-btn:focus-visible{outline:2px solid var(--brand-gold);outline-offset:3px}
#dash-streak .sk-btn.gold{border:0;color:var(--text-inverse);
  background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold))}
#dash-streak .sk-note{margin-top:14px;padding:18px;border-radius:18px;text-align:center;
  border:1px dashed var(--card-border);color:var(--text-muted);line-height:1.65;font-size:.92rem}
#dash-streak .sk-note .sk-btn{margin-top:12px}
@keyframes skPulse{0%,100%{opacity:.55}50%{opacity:1}}
#dash-streak .sk-skel{animation:skPulse 1.2s ease-in-out infinite;color:var(--text-muted)}
@media (max-width:760px){
  #dash-streak .sk-stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  #dash-streak .sk-actions{grid-template-columns:repeat(2,minmax(0,1fr))}
  #dash-streak .sk-btn:first-child{grid-column:span 2}
}
@media (max-width:640px){
  #dash-streak .sk-head{gap:11px;margin-bottom:16px}
  #dash-streak .sk-head-ic{flex-basis:40px;width:40px;height:40px;border-radius:12px}
  #dash-streak .sk-hero{gap:13px;padding:19px;border-radius:20px}
  #dash-streak .sk-flame{flex-basis:64px;width:64px;height:64px}
  #dash-streak .sk-status{font-size:.78rem;padding:6px 11px;white-space:nowrap}
  #dash-streak .sk-card{padding:15px;border-radius:16px}
  #dash-streak .sk-week{padding:16px;border-radius:18px}
  #dash-streak .sk-days{gap:5px}
  #dash-streak .sk-pts{display:none}
}
@media (prefers-reduced-motion:reduce){
  #dash-streak .sk-btn{transition:none}
  #dash-streak .sk-btn:hover{transform:none}
  #dash-streak .sk-skel{animation:none}
}
`;

const ACTIONS = `
      <div class="sk-actions">
        <a class="sk-btn gold" href="/leaderboard" data-nav>${icon('trophy', 16)} View leaderboard</a>
        <a class="sk-btn" href="/books" data-nav>${icon('books', 16)} Read something now</a>
        <a class="sk-btn" href="/audio" data-nav>${icon('audio', 16)} Listen</a>
      </div>`;

export function render() {
  return `
    <section class="dash-section" id="dash-streak">
      <style>${CSS}</style>
      <div class="sk-head">
        <span class="sk-head-ic" aria-hidden="true">${icon('flame', 22)}</span>
        <div>
          <h2>Reading streak &amp; leaderboard</h2>
          <p class="sub" id="dash-streak-sub">Read, listen, watch or download something every day to keep your flame alive.</p>
        </div>
      </div>
      <div id="dash-streak-body">
        <div class="sk-hero sk-skel" role="status" aria-label="Loading your streak">
          <span class="sk-flame" aria-hidden="true">${icon('flame', 44)}</span>
          <div class="sk-hero-txt">
            <div class="sk-big">—<span class="unit"> days</span></div>
            <div class="sk-hero-l">Loading your streak…</div>
          </div>
        </div>
        ${ACTIONS}
      </div>
    </section>`;
}

export function bind(root) {
  const load = () => {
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
      const stat = (accent, ic, n, label, sub2) => `
          <div class="sk-card" style="--sk-accent:var(${accent})">
            <span class="sk-ic" aria-hidden="true">${icon(ic, 19)}</span>
            <div class="sk-n">${n}</div>
            <div class="sk-l">${label}</div>
            <div class="sk-s">${sub2}</div>
          </div>`;
      bodyEl.innerHTML = `
        <div class="sk-hero">
          <span class="sk-flame" aria-hidden="true">${icon('flame', 48)}</span>
          <div class="sk-hero-txt">
            <div class="sk-big">${streak.current}<span class="unit"> day${streak.current === 1 ? '' : 's'}</span></div>
            <div class="sk-hero-l">Current streak</div>
            <span class="sk-status${streak.activeToday ? ' on' : ''}">
              ${icon(streak.activeToday ? 'check' : 'clock', 14)}
              ${streak.activeToday
                ? `Active today • ${streak.todayPoints} pts`
                : 'Not active yet today'}
            </span>
          </div>
        </div>
        <div class="sk-stats">
          ${stat('--brand-gold', 'flame', `${streak.longest}<span class="unit"> days</span>`, 'Best streak', 'Your longest run so far')}
          ${stat('--brand-emerald', 'check', streak.todayPoints, 'Points today', streak.activeToday ? 'Earned so far today' : 'Open something to earn')}
          ${stat('--accent-images', 'trophy', board.me?.points ?? streak.totalPoints, 'Total points', `${streak.activeDays} active day${streak.activeDays === 1 ? '' : 's'} all time`)}
          ${stat('--brand-sapphire', 'users', `#${board.me?.rank || '—'}<span class="unit"> of ${board.rows.length}</span>`, 'Leaderboard rank', 'Among all readers')}
        </div>
        <div class="sk-week">
          <div class="sk-week-h">
            <h3>Last 7 days</h3>
            <span>${streak.weekPoints} points this week</span>
          </div>
          <ul class="sk-days" aria-label="Activity for the last 7 days">
            ${streak.last7.map((d) => `
            <li class="sk-day${d.active ? ' active' : ''}${d.isToday ? ' today' : ''}"
              title="${escapeHtml(d.date)}${d.active ? ` • ${d.points} points` : ' • no activity'}"
              aria-label="${escapeHtml(d.date)}${d.isToday ? ' (today)' : ''}: ${d.active ? `active, ${d.points} points` : 'no activity'}">
              <span class="sk-dot" aria-hidden="true">${d.active ? icon('flame', 20) : '·'}</span>
              <div class="sk-dow">${d.isToday ? 'Today' : escapeHtml(d.label)}</div>
              <div class="sk-pts">${d.active ? `${d.points} pts` : '—'}</div>
            </li>`).join('')}
          </ul>
        </div>
        ${ACTIONS}`;
    }).catch(() => {
      const bodyEl = root.querySelector('#dash-streak-body');
      if (!bodyEl) return;
      bodyEl.innerHTML = `
        <div class="sk-note" role="status">
          Your streak couldn't load just now — your reading still counts.
          <br/><button type="button" class="sk-btn" data-sk-retry>${icon('clock', 15)} Try again</button>
        </div>
        ${ACTIONS}`;
      bodyEl.querySelector('[data-sk-retry]')?.addEventListener('click', load);
    });
  };
  load();
}
