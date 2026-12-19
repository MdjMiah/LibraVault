/**
 * Local notifications (opt-in) — honest scope:
 *
 * This is the browser Notification API only. There is NO server push
 * yet: nothing can reach a closed browser until a push backend
 * (e.g. Firebase Cloud Messaging) is wired up. What works today:
 *  - opt-in toggle with the real permission prompt,
 *  - a welcome + test notification on this device,
 *  - the admin announcement bar also arriving as a local notification
 *    for opted-in readers when it changes (checked on app load and
 *    when another tab saves a new announcement).
 *
 * Preference + last-seen announcement live in localStorage on this
 * device. Permission itself is owned by the browser: turning the
 * toggle off stops LibraVault sending, but only the browser's site
 * settings can revoke a granted permission.
 */

const PREF_KEY = 'libravault_notifications_v1';

function loadPrefs() {
  try {
    const prefs = JSON.parse(localStorage.getItem(PREF_KEY) || 'null');
    return {
      enabled: Boolean(prefs?.enabled),
      lastAnnouncement: typeof prefs?.lastAnnouncement === 'string' ? prefs.lastAnnouncement : null,
      welcomedAt: prefs?.welcomedAt || null
    };
  } catch {
    return { enabled: false, lastAnnouncement: null, welcomedAt: null };
  }
}

function savePrefs(patch) {
  const next = { ...loadPrefs(), ...patch };
  try { localStorage.setItem(PREF_KEY, JSON.stringify(next)); } catch {}
  return next;
}

export function notificationsSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

/** 'unsupported' | 'default' | 'granted' | 'denied' */
export function notificationPermission() {
  if (!notificationsSupported()) return 'unsupported';
  return Notification.permission;
}

/** Full UI state: { supported, permission, enabled } (enabled = opted in AND granted). */
export function getNotificationState() {
  const permission = notificationPermission();
  return {
    supported: permission !== 'unsupported',
    permission,
    enabled: loadPrefs().enabled && permission === 'granted'
  };
}

/**
 * Show a local notification if opted in + granted.
 * Prefers the service-worker registration (required on Android
 * Chrome, where `new Notification()` throws); falls back to the
 * page Notification constructor. Returns true when shown.
 */
export async function sendLocalNotification(title, body, { tag = 'libravault', url = '/' } = {}) {
  const { enabled } = getNotificationState();
  if (!enabled) return false;
  const options = {
    body,
    tag,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    data: { url }
  };
  try {
    const registration = await navigator.serviceWorker?.getRegistration?.().catch(() => null);
    if (registration?.showNotification) {
      await registration.showNotification(title, options);
      return true;
    }
  } catch { /* fall through to the constructor */ }
  try {
    const notification = new Notification(title, options);
    notification.onclick = () => {
      window.focus();
      if (url && url !== '/') window.location.assign(url);
      notification.close();
    };
    return true;
  } catch {
    return false;
  }
}

/**
 * Opt in: must be called from a user gesture (toggle click) so the
 * browser shows its permission prompt. On grant, sends the welcome
 * notification. Returns the new state plus a friendly message.
 */
export async function enableNotifications() {
  if (!notificationsSupported()) {
    return { ...getNotificationState(), message: 'This browser does not support notifications.' };
  }
  let permission = Notification.permission;
  if (permission === 'default') {
    try { permission = await Notification.requestPermission(); } catch { permission = Notification.permission; }
  }
  if (permission !== 'granted') {
    savePrefs({ enabled: false });
    return {
      ...getNotificationState(),
      message: permission === 'denied'
        ? 'Notifications are blocked for this site. Allow them in your browser site settings, then try again.'
        : 'Permission was not granted, so notifications stay off.'
    };
  }
  const firstTime = !loadPrefs().welcomedAt;
  savePrefs({ enabled: true, welcomedAt: loadPrefs().welcomedAt || Date.now() });
  await sendLocalNotification(
    firstTime ? 'Welcome to LibraVault notifications 🔔' : 'LibraVault notifications are on 🔔',
    'Reading reminders and site announcements will appear here on this device.',
    { tag: 'libravault-welcome', url: '/dashboard' }
  );
  return { ...getNotificationState(), message: 'Notifications on for this device.' };
}

/** Opt out locally. Browser permission itself stays as the user set it. */
export function disableNotifications() {
  savePrefs({ enabled: false });
  return {
    ...getNotificationState(),
    message: 'Notifications off. LibraVault will not send any on this device.'
  };
}

/** Test button: proves the pipeline end-to-end on this device. */
export async function sendTestNotification() {
  const shown = await sendLocalNotification(
    'LibraVault test notification',
    'It works — announcements and reading nudges will look like this.',
    { tag: 'libravault-test', url: '/leaderboard' }
  );
  return {
    ...getNotificationState(),
    shown,
    message: shown
      ? 'Test notification sent — check your notification tray.'
      : 'Could not show a notification. Turn notifications on first.'
  };
}

/**
 * Admin announcement → local notification for opted-in readers.
 * Call whenever the current announcement text is known (app load,
 * cross-tab settings change). Notifies once per new text; silently
 * records the seen text when not opted in so enabling later does
 * not replay an announcement already sitting in the bar.
 */
export async function checkAnnouncementNotification(announcementText) {
  const text = String(announcementText || '').trim();
  const prefs = loadPrefs();
  if (!text) {
    if (prefs.lastAnnouncement) savePrefs({ lastAnnouncement: '' });
    return false;
  }
  if (prefs.lastAnnouncement === text) return false;
  const { enabled } = getNotificationState();
  savePrefs({ lastAnnouncement: text });
  if (!enabled) return false;
  return sendLocalNotification('LibraVault announcement', text, {
    tag: 'libravault-announcement', url: '/'
  });
}
