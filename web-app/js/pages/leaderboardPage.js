/**
 * Reading Leaderboard (/leaderboard) — streak flame + points ranking.
 *
 * Data: js/services/activityService.js (demo readers seeded in the
 * local DB, or Firestore `activity` when Firebase is configured;
 * guests rank from this device's local activity). Points are earned
 * once per activity type per day: read 10, play 8, download 6,
 * visit 2. All-time and last-7-days views share one fetch.
 */
import { authStore } from '../store/authStore.js?v=20261219p';
import { escapeHtml, icon, getInitials } from '../utils/format.js?v=20261219p';
import { updatePageSeo } from '../utils/seo.js?v=20261219p';
import { getLeaderboard, getMyStreak, ACTIVITY_POINTS } from '../services/activityService.js?v=20261219p';
import { ACCOUNT_CSS } from './accountStyles.js?v=20261219p';

const LB_CSS = `
.lb-hero{text-align:center;padding:26px 16px 4px}
.lb-hero .eyebrow{color:var(--brand-gold);letter-spacing:.18em;text-transform:uppercase;font-size:.72rem;font-weight:700}
.lb-hero h1{font-size:clamp(1.7rem,4.5vw,2.5rem);margin:10px 0 8px;color:var(--text-primary)}
.lb-hero p{color:var(--text-secondary);max-width:640px;margin:0 auto;line-height:1.65}
.lb-me{display:flex;flex-wrap:wrap;gap:16px;align-items:center;justify-content:space-between;
  margin-top:22px;padding:20px;border-radius:20px;border:1px solid var(--brand-gold-border);
  background:linear-gradient(160deg,var(--card-top),var(--card-bottom));box-shadow:var(--card-shadow)}
.lb-flame{font-size:2.6rem;line-height:1}
.lb-me-main{display:flex;align-items:center;gap:16px;min-width:0}
.lb-me-main h2{margin:0;font-size:1.25rem;color:var(--text-primary)}
.lb-me-main p{margin:4px 0 0;color:var(--text-muted);font-size:.9rem;line-height:1.55}
.lb-week{display:flex;gap:8px}
.lb-day{width:38px;text-align:center}
.lb-day .dot{width:34px;height:34px;margin:0 auto;border-radius:50%;display:flex;align-items:center;justify-content:center;
  border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-muted);font-size:.95rem}
.lb-day.active .dot{border-color:var(--brand-gold-border);background:var(--brand-gold-soft)}
.lb-day.today .dot{outline:2px solid var(--brand-gold);outline-offset:2px}
.lb-day .dl{margin-top:5px;font-size:.7rem;font-weight:700;color:var(--text-muted);text-transform:uppercase}
.lb-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:26px 0 14px}
.lb-tab{padding:9px 18px;border-radius:999px;cursor:pointer;border:1px solid var(--card-border);
  background:var(--pill-bg);color:var(--text-primary);font-size:.9rem;font-weight:700}
.lb-tab[aria-selected="true"]{border-color:var(--brand-gold-border);background:var(--brand-gold-soft);color:var(--brand-gold)}
.lb-list{display:flex;flex-direction:column;gap:10px}
.lb-row{display:flex;align-items:center;gap:14px;padding:14px 16px;border-radius:16px;
  border:1px solid var(--card-border);background:linear-gradient(160deg,var(--card-top),var(--card-bottom))}
.lb-row.me{border-color:var(--brand-gold-border);background:linear-gradient(160deg,var(--brand-gold-soft),var(--card-bottom))}
.lb-rank{flex:0 0 44px;text-align:center;font-size:1.15rem;font-weight:800;color:var(--text-secondary)}
.lb-avatar{flex:0 0 46px;width:46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center;
  font-weight:800;color:var(--text-inverse);background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold-deep))}
.lb-who{flex:1;min-width:0}
.lb-who .n{font-weight:800;color:var(--text-primary);overflow-wrap:anywhere}
.lb-who .m{color:var(--text-muted);font-size:.83rem;margin-top:2px;line-height:1.5}
.lb-pts{text-align:right;flex:0 0 auto}
.lb-pts .p{font-size:1.2rem;font-weight:800;color:var(--brand-gold);font-variant-numeric:tabular-nums}
.lb-pts .pl{font-size:.72rem;color:var(--text-muted);text-transform:uppercase;letter-spacing:.06em}
.lb-you{display:inline-block;margin-left:7px;padding:2px 9px;border-radius:999px;font-size:.66rem;font-weight:800;
  letter-spacing:.07em;text-transform:uppercase;color:var(--brand-gold);
  border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft);vertical-align:middle}
.lb-note{margin-top:18px;padding:13px 16px;border-radius:14px;border:1px solid var(--brand-gold-border);
  background:var(--brand-gold-soft);color:var(--text-secondary);font-size:.88rem;line-height:1.65}
.lb-note b{color:var(--brand-gold)}
.lb-note a{color:var(--brand-gold);font-weight:700}
.lb-points{display:flex;flex-wrap:wrap;gap:9px;margin-top:14px}
.lb-point{display:inline-flex;align-items:center;gap:7px;padding:8px 14px;border-radius:999px;
  border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-secondary);font-size:.86rem;font-weight:700}
.lb-point b{color:var(--brand-gold)}
@media (max-width:560px){.lb-week{gap:5px}.lb-day{width:32px}.lb-day .dot{width:30px;height:30px}
  .lb-row{gap:10px;padding:12px}.lb-rank{flex-basis:34px}.lb-avatar{flex-basis:40px;width:40px;height:40px}}
`;

const MEDALS = ['🥇', '🥈', '🥉'];

function rowHtml(row, period) {
  const points = period === 'week' ? row.weekPoints : row.points;
  const streakText = row.streak > 0
    ? `🔥 ${row.streak}-day streak${row.activeToday ? '' : ' • not active yet today'}`
    : 'No active streak — open a book today to start one';
  return `
    <div class="lb-row ${row.isCurrent ? 'me' : ''}" ${row.isCurrent ? 'aria-current="true"' : ''}>
      <div class="lb-rank">${MEDALS[row.displayRank - 1] || `#${row.displayRank}`}</div>
      <div class="lb-avatar" aria-hidden="true">${escapeHtml(getInitials(row.name.replace(' (Guest)', '')) || '?')}</div>
      <div class="lb-who">
        <div class="n">${escapeHtml(row.name)}${row.isCurrent ? '<span class="lb-you">You</span>' : ''}</div>
        <div class="m">${streakText} • ${row.activeDays} active day${row.activeDays === 1 ? '' : 's'}${row.longestStreak > row.streak ? ` • best ${row.longestStreak} days` : ''}</div>
      </div>
      <div class="lb-pts"><div class="p">${points}</div><div class="pl">${period === 'week' ? 'pts / 7 days' : 'points'}</div></div>
    </div>`;
}

export async function renderLeaderboardPage({ root }) {
  updatePageSeo({
    title: 'Reading Leaderboard | LibraVault',
    description: 'Daily reading streaks and points — see who is keeping the flame alive on LibraVault.'
  });

  root.innerHTML = `
  <style>${ACCOUNT_CSS}${LB_CSS}</style>
  <div class="acct-wrap">
    <div class="lb-hero">
      <div class="eyebrow">${icon('trophy', 14)} Reading Leaderboard</div>
      <h1>Keep the flame alive 🔥</h1>
      <p>Read, listen, watch or download something every day to grow your streak
        and climb the board. Points count once per activity type per day.</p>
    </div>
    <div id="lb-body">
      <p class="sr-only" role="status">Loading leaderboard…</p>
      <div aria-hidden="true">
        <div class="skeleton" style="height:104px;margin-top:22px;border-radius:20px"></div>
        <div class="skeleton" style="height:42px;width:min(300px,80%);margin:26px 0 14px;border-radius:999px"></div>
        <div class="lb-list">${Array.from({ length: 5 }).map(() => `
          <div class="lb-row">
            <div class="skeleton" style="flex:0 0 44px;height:24px"></div>
            <div class="skeleton" style="flex:0 0 46px;width:46px;height:46px;border-radius:50%"></div>
            <div style="flex:1;min-width:0">
              <div class="skeleton" style="height:18px;width:min(220px,72%)"></div>
              <div class="skeleton" style="height:14px;width:min(300px,88%);margin-top:7px"></div>
            </div>
            <div class="skeleton" style="flex:0 0 64px;height:34px"></div>
          </div>`).join('')}
        </div>
      </div>
    </div>
  </div>`;

  const body = root.querySelector('#lb-body');
  let period = 'all';
  let data = null;
  let myStreak = null;

  const draw = () => {
    if (!data) return;
    const { rows, me, reader, demoMode } = data;
    const sorted = [...rows].sort((a, b) => period === 'week'
      ? (b.weekPoints - a.weekPoints || b.streak - a.streak || a.name.localeCompare(b.name))
      : (b.points - a.points || b.streak - a.streak || a.name.localeCompare(b.name)));
    sorted.forEach((row, i) => { row.displayRank = i + 1; });
    const myRank = sorted.find((r) => r.isCurrent)?.displayRank;
    const user = authStore.currentUser();

    body.innerHTML = `
      <section class="lb-me" aria-label="Your streak">
        <div class="lb-me-main">
          <div class="lb-flame" aria-hidden="true">${myStreak.current > 0 ? '🔥' : '🕯️'}</div>
          <div>
            <h2>${myStreak.current > 0
              ? `${myStreak.current}-day streak${myStreak.activeToday ? ' — active today ✓' : ' — read something today to keep it'}`
              : 'Start your streak today'}</h2>
            <p>${escapeHtml(reader.name)} • rank <b>#${myRank || '—'}</b> of ${sorted.length} •
              ${me?.points || 0} points all-time • ${me?.weekPoints || 0} this week •
              best streak ${myStreak.longest} day${myStreak.longest === 1 ? '' : 's'}</p>
          </div>
        </div>
        <div class="lb-week" aria-label="Last 7 days">
          ${myStreak.last7.map((d) => `
            <div class="lb-day ${d.active ? 'active' : ''} ${d.isToday ? 'today' : ''}"
              title="${d.date}${d.active ? ` • ${d.points} points` : ' • no activity'}">
              <div class="dot">${d.active ? '🔥' : '·'}</div>
              <div class="dl">${escapeHtml(d.label)}</div>
            </div>`).join('')}
        </div>
      </section>

      <div class="lb-tabs" role="tablist" aria-label="Leaderboard period">
        <button type="button" class="lb-tab" role="tab" data-period="all"
          aria-selected="${period === 'all'}">All time</button>
        <button type="button" class="lb-tab" role="tab" data-period="week"
          aria-selected="${period === 'week'}">Last 7 days</button>
      </div>

      <div class="lb-list">
        ${sorted.map((row) => rowHtml(row, period)).join('')}
      </div>

      <div class="lb-points" aria-label="How points work">
        <span class="lb-point">${icon('books', 15)} Read a book <b>+${ACTIVITY_POINTS.read}</b></span>
        <span class="lb-point">${icon('play', 15)} Play audio / video <b>+${ACTIVITY_POINTS.play}</b></span>
        <span class="lb-point">${icon('download', 15)} Download <b>+${ACTIVITY_POINTS.download}</b></span>
        <span class="lb-point">${icon('explore', 15)} Daily visit <b>+${ACTIVITY_POINTS.visit}</b></span>
        <a class="lb-point" href="/quiz" data-nav style="text-decoration:none;color:inherit">${icon('trophy', 15)} Daily quiz <b>up to +75</b></a>
      </div>

      <div class="lb-note">
        ${demoMode
          ? '<b>Demo board:</b> the other readers are sample accounts stored in this browser, so you can see how streaks and ranks work. Your own days are tracked for real on this device.'
          : '<b>Live board:</b> ranks come from reader activity synced through the site database.'}
        ${user
          ? ' Your streak is saved to your account on this device. See it any time on your <a href="/dashboard" data-nav>dashboard</a>.'
          : ' You are ranking as a guest on this device — <a href="/signup" data-nav>create a free account</a> or <a href="/login" data-nav>log in</a> to keep your streak under your name.'}
      </div>

      <div class="dash-shortcuts" style="margin-top:18px">
        <a class="dash-btn gold" href="/books" data-nav>${icon('books', 15)} Read something now</a>
        <a class="dash-btn" href="/audio" data-nav>${icon('audio', 15)} Listen</a>
        <a class="dash-btn" href="/dashboard" data-nav>${icon('users', 15)} My Dashboard</a>
        <a class="dash-btn" href="/settings" data-nav>${icon('bell', 15)} Notification settings</a>
      </div>`;

    body.querySelectorAll('[data-period]').forEach((btn) => {
      btn.addEventListener('click', () => {
        period = btn.dataset.period;
        draw();
      });
    });
  };

  try {
    [data, myStreak] = await Promise.all([getLeaderboard(), getMyStreak()]);
    if (!root.isConnected) return;
    draw();
  } catch {
    if (!root.isConnected) return;
    body.innerHTML = `
      <div class="dash-empty" style="margin-top:24px">
        The leaderboard could not load on this device right now.<br/>
        Your reading still counts — open a <a href="/books" data-nav>book</a> to keep
        your streak alive, or <a href="/leaderboard" data-nav>try the leaderboard again</a>.
      </div>`;
  }
}
