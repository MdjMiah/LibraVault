/**
 * Push-notification opt-in card — shared by /dashboard and /settings.
 *
 * Real Notification API permission flow (see
 * js/services/notificationService.js): toggle on → browser prompt →
 * welcome notification; test button proves delivery on this device;
 * admin announcements arrive as local notifications for opted-in
 * readers. No server push exists yet, and the card says so plainly.
 * Unsupported / denied browsers get guidance, never a dead control.
 */
import { icon } from '../utils/format.js?v=20261219l';
import { showToast } from './ui.js?v=20261219l';
import {
  getNotificationState, enableNotifications, disableNotifications, sendTestNotification
} from '../services/notificationService.js?v=20261219l';

function ensureStyles() {
  if (document.getElementById('lv-notif-card-styles')) return;
  const style = document.createElement('style');
  style.id = 'lv-notif-card-styles';
  style.textContent = `
    .lv-notif-card{padding:20px;border-radius:18px;border:1px solid var(--card-border);
      background:linear-gradient(160deg,var(--card-top),var(--card-bottom));box-shadow:var(--card-shadow)}
    .lv-notif-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px}
    .lv-notif-title{display:flex;align-items:center;gap:9px;font-size:1.02rem;font-weight:800;color:var(--text-primary)}
    .lv-notif-title .ic{color:var(--brand-gold);display:inline-flex}
    .lv-notif-sub{margin:6px 0 0;color:var(--text-secondary);font-size:.88rem;line-height:1.6;max-width:56ch}
    .lv-notif-status{margin-top:12px;font-size:.86rem;font-weight:700;color:var(--text-secondary)}
    .lv-notif-status.on{color:var(--brand-gold)}
    .lv-notif-actions{display:flex;flex-wrap:wrap;gap:9px;margin-top:14px}
    .lv-notif-btn{display:inline-flex;align-items:center;gap:7px;padding:9px 16px;border-radius:999px;cursor:pointer;
      border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-primary);
      font-size:.88rem;font-weight:700}
    .lv-notif-btn:hover:not(:disabled){border-color:var(--card-border-hover)}
    .lv-notif-btn:disabled{opacity:.55;cursor:not-allowed}
    .lv-notif-btn.gold{border:0;color:var(--text-inverse);
      background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold))}
    .lv-switch{position:relative;flex:0 0 auto;width:52px;height:30px;border-radius:999px;cursor:pointer;
      border:1px solid var(--card-border);background:var(--pill-bg);transition:background .2s,border-color .2s;padding:0}
    .lv-switch::after{content:'';position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;
      background:var(--text-secondary);transition:transform .2s,background .2s}
    .lv-switch[aria-checked="true"]{background:var(--brand-gold-soft);border-color:var(--brand-gold-border)}
    .lv-switch[aria-checked="true"]::after{transform:translateX(22px);background:var(--brand-gold)}
    .lv-switch:disabled{opacity:.5;cursor:not-allowed}
    .lv-switch:focus-visible,.lv-notif-btn:focus-visible{outline:2px solid var(--brand-gold);outline-offset:2px}`;
  document.head.appendChild(style);
}

function statusLine(state) {
  if (!state.supported) {
    return 'Notifications are not supported in this browser. Everything else in LibraVault still works — announcements always show in the bar at the top of the site.';
  }
  if (state.permission === 'denied') {
    return 'Notifications are blocked for this site in your browser. To turn them on, allow notifications in your browser site settings for ebookmela.co.in, then reload this page.';
  }
  if (state.enabled) {
    return 'On for this device — announcements and reading nudges will appear as notifications here.';
  }
  return 'Off. Turn on to get site announcements and reading nudges as notifications on this device.';
}

/** HTML for the card; call bindNotificationCard(container) after insert. */
export function notificationCardHtml() {
  ensureStyles();
  const state = getNotificationState();
  const toggleDisabled = !state.supported || state.permission === 'denied';
  return `
  <div class="lv-notif-card" data-notif-card>
    <div class="lv-notif-head">
      <div>
        <div class="lv-notif-title"><span class="ic">${icon('bell', 19)}</span>Notifications</div>
        <p class="lv-notif-sub">Site announcements and reading-streak nudges, delivered
          as browser notifications on this device. Local only for now — there is no
          server push yet, so nothing arrives while the browser is fully closed.</p>
      </div>
      <button type="button" class="lv-switch" role="switch" data-notif-toggle
        aria-checked="${state.enabled}" aria-label="Notifications on this device"
        ${toggleDisabled ? 'disabled' : ''}></button>
    </div>
    <p class="lv-notif-status ${state.enabled ? 'on' : ''}" data-notif-status role="status">${statusLine(state)}</p>
    <div class="lv-notif-actions">
      <button type="button" class="lv-notif-btn gold" data-notif-test ${state.enabled ? '' : 'disabled'}>
        ${icon('bell', 15)} Send test notification</button>
      <a class="lv-notif-btn" href="/leaderboard" data-nav style="text-decoration:none">
        ${icon('trophy', 15)} Reading leaderboard</a>
    </div>
  </div>`;
}

/**
 * Wire the toggle + test button inside a container that holds
 * notificationCardHtml() output. Re-renders the card in place after
 * every change so status text always matches reality.
 */
export function bindNotificationCard(container) {
  const card = container?.querySelector?.('[data-notif-card]');
  if (!card) return;
  const toggle = card.querySelector('[data-notif-toggle]');
  const testBtn = card.querySelector('[data-notif-test]');
  const status = card.querySelector('[data-notif-status]');

  const refresh = (message) => {
    const state = getNotificationState();
    toggle.setAttribute('aria-checked', String(state.enabled));
    toggle.disabled = !state.supported || state.permission === 'denied';
    testBtn.disabled = !state.enabled;
    status.textContent = message || statusLine(state);
    status.classList.toggle('on', state.enabled);
  };

  toggle?.addEventListener('click', async () => {
    toggle.disabled = true;
    try {
      const result = getNotificationState().enabled
        ? disableNotifications()
        : await enableNotifications();
      showToast(result.message);
      refresh(result.message);
    } catch {
      refresh('Something went wrong with notifications. Please try again.');
    } finally {
      const state = getNotificationState();
      toggle.disabled = !state.supported || state.permission === 'denied';
    }
  });

  testBtn?.addEventListener('click', async () => {
    testBtn.disabled = true;
    try {
      const result = await sendTestNotification();
      showToast(result.message);
      refresh(result.message);
    } catch {
      refresh('Could not send a test notification on this device.');
    } finally {
      testBtn.disabled = !getNotificationState().enabled;
    }
  });
}
