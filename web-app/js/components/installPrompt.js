/**
 * PWA install prompt — one dismissible banner, two routes:
 *  - Chromium (Android/desktop): capture `beforeinstallprompt`, hold
 *    the deferred event, and only call prompt() from the banner's
 *    Install button (a real user gesture, as browsers require).
 *  - iOS Safari: no install API exists, so the banner opens a small
 *    modal with Share → "Add to Home Screen" instructions.
 *
 * Politeness rules (2026-12-20: it was covering content):
 *  - Never shown when already installed (standalone display mode,
 *    navigator.standalone, or after `appinstalled`).
 *  - Dismissal (banner × or declining the native prompt) is remembered
 *    in localStorage and the banner stays away for 30 days.
 *  - Delayed 20s, then only on a hub/search page (or after 75s
 *    anywhere except admin/dashboard/auth/reader/player), never
 *    while typing, while a modal/drawer is open, or in a hidden tab;
 *    blocked attempts retry every 5s instead of barging in.
 *  - Compact one-row bar (~64px, was a ~150px card) above the mobile
 *    tab bar / mini-player and below modals/toasts. While visible it
 *    reserves matching scroll space at the page end (body padding),
 *    fades out near the footer, and auto-hides after 15s (session
 *    snooze) so it never sits on content indefinitely.
 *
 * Mounted once from js/app.js: initInstallPrompt().
 */
import { icon } from '../utils/format.js?v=20261221a';
import { showToast } from './ui.js?v=20261221a';

export const INSTALL_DISMISS_KEY = 'libravault_install_dismissed_v1';
export const INSTALL_SNOOZE_DAYS = 30;
export const INSTALL_SHOW_DELAY_MS = 20000;
export const INSTALL_AUTO_HIDE_MS = 15000;
const INSTALL_SESSION_KEY = 'libravault_install_snoozed_session_v1';
const RETRY_MS = 5000;
const ANYWHERE_AFTER_MS = 75000;
// Hubs/search first; reader/player/auth/admin never get interrupted.
const HUB_PATHS = new Set(['/', '/books', '/audio', '/video', '/images',
  '/software', '/bengali', '/search', '/collections']);
const NEVER_PATHS = /^\/(admin|dashboard|login|signup|read|watch|download)(\/|$)/;

/* ───────────────────────── pure detection helpers ───────────────────────── */

/** iPhone/iPad/iPod, including iPadOS reporting a Mac user-agent. */
export function isIosDevice(ua = '', platform = '', maxTouchPoints = 0) {
  if (/iphone|ipad|ipod/i.test(ua)) return true;
  return platform === 'MacIntel' && maxTouchPoints > 1;
}

/** True when running as an installed app (no prompt needed). */
export function isStandalone(win = globalThis) {
  try {
    return Boolean(win.navigator?.standalone)
      || Boolean(win.matchMedia?.('(display-mode: standalone)').matches)
      || Boolean(win.matchMedia?.('(display-mode: fullscreen)').matches);
  } catch { return false; }
}

/** Dismissed recently enough that the banner must stay hidden? */
export function isDismissed(storage, now = Date.now()) {
  try {
    const at = Number(storage?.getItem(INSTALL_DISMISS_KEY));
    return Number.isFinite(at) && at > 0
      && now - at < INSTALL_SNOOZE_DAYS * 86400000;
  } catch { return false; }
}

function rememberDismissal(storage) {
  try { storage?.setItem(INSTALL_DISMISS_KEY, String(Date.now())); } catch {}
}

/* ───────────────────────── banner + iOS modal ───────────────────────── */

const CSS = `/* Compact one-row bar: mark + title/sub + Install + close (~64px). */
.lv-install{position:fixed;right:16px;bottom:16px;z-index:60;width:min(360px,calc(100vw - 24px));
  box-sizing:border-box;display:flex;gap:10px;align-items:center;padding:10px 8px 10px 12px;
  border-radius:18px;border:1px solid var(--card-border);
  background:linear-gradient(160deg,var(--card-top),var(--card-bottom));
  box-shadow:var(--card-shadow);color:var(--text-primary);
  animation:lv-install-in .35s ease both;transition:opacity .25s ease,transform .25s ease}
@keyframes lv-install-in{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.lv-install-mark{flex:0 0 auto;width:38px;height:38px;border-radius:12px;display:flex;align-items:center;
  justify-content:center;font-weight:800;font-size:1.05rem;color:var(--text-inverse);
  background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold))}
.lv-install-main{flex:1 1 auto;min-width:0}
.lv-install-main h2{margin:0;font-size:.92rem;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lv-install-main p{margin:1px 0 0;color:var(--text-muted);font-size:.78rem;line-height:1.35;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lv-install-btn{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;gap:5px;
  min-height:40px;padding:7px 14px;border-radius:999px;cursor:pointer;font-size:.85rem;font-weight:700;
  border:0;color:var(--text-inverse);
  background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold))}
.lv-install-btn:disabled{opacity:.55;cursor:wait}
.lv-install-btn.ghost{border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-primary)}
.lv-install-close{flex:0 0 auto;width:40px;height:40px;border:0;border-radius:50%;
  cursor:pointer;background:transparent;color:var(--text-muted);display:flex;align-items:center;justify-content:center}
.lv-install-close:hover{color:var(--text-primary);background:var(--pill-bg)}
/* Reserve scroll space while visible so page-end content/footer can
   always scroll clear of the bar instead of hiding underneath it. */
body.lv-install-open{padding-bottom:var(--lv-install-space,84px)}
.lv-install-modal{position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;
  padding:18px;background:var(--scrim-dark,rgba(0,0,0,.6))}
.lv-install-box{width:min(430px,100%);box-sizing:border-box;padding:24px;border-radius:22px;
  border:1px solid var(--card-border);background:linear-gradient(160deg,var(--card-top),var(--card-bottom));
  box-shadow:var(--card-shadow);color:var(--text-primary)}
.lv-install-box h2{margin:0 0 6px;font-size:1.15rem;display:flex;align-items:center;gap:9px}
.lv-install-box h2 .ic{color:var(--brand-gold);display:inline-flex}
.lv-install-box>p{margin:0 0 14px;color:var(--text-muted);font-size:.9rem;line-height:1.65}
.lv-install-steps{margin:0 0 18px;padding:0;list-style:none;display:grid;gap:12px}
.lv-install-steps li{display:flex;gap:12px;align-items:flex-start;color:var(--text-secondary);
  font-size:.93rem;line-height:1.6}
.lv-install-steps .n{flex:0 0 auto;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;
  justify-content:center;font-size:.82rem;font-weight:800;color:var(--brand-gold);
  border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft)}
.lv-install-steps b{color:var(--text-primary)}
.lv-install-box .row{display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end}
@media (max-width:767px){
  .lv-install{left:12px;right:12px;width:auto;
    bottom:calc(var(--mobile-nav-height,68px) + 14px + var(--safe-bottom,0px))}
  body.has-mini-player .lv-install{
    bottom:calc(var(--mobile-nav-height,68px) + var(--mini-player-height,68px) + 22px + var(--safe-bottom,0px))}
}
@media (prefers-reduced-motion:reduce){.lv-install{animation:none}}
.lv-install.lv-install--footer-near{opacity:0!important;transform:translateY(16px)!important;pointer-events:none}
`;

let initialised = false;

export function initInstallPrompt() {
  if (initialised || typeof document === 'undefined') return;
  initialised = true;

  const storage = (() => { try { return window.localStorage; } catch { return null; } })();
  if (isStandalone(window)) return;

  const ios = isIosDevice(navigator.userAgent || '', navigator.platform || '',
    navigator.maxTouchPoints || 0);
  let deferredPrompt = null;
  let banner = null;
  let modal = null;
  let showTimer = null;
  let autoHideTimer = null;
  let lastFocus = null;
  const initAt = Date.now();
  const session = (() => { try { return window.sessionStorage; } catch { return null; } })();
  const sessionSnoozed = () => {
    try { return session?.getItem(INSTALL_SESSION_KEY) === '1'; } catch { return false; }
  };

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  function hideBanner() {
    banner?.remove();
    banner = null;
    footerObserver?.disconnect();
    document.body.classList.remove('lv-install-open');
    document.body.style.removeProperty('--lv-install-space');
    if (showTimer) { clearTimeout(showTimer); showTimer = null; }
    if (autoHideTimer) { clearTimeout(autoHideTimer); autoHideTimer = null; }
  }

  function dismiss() {
    rememberDismissal(storage);
    hideBanner();
  }

  function closeModal() {
    modal?.remove();
    modal = null;
    document.removeEventListener('keydown', onModalKey, true);
    lastFocus?.focus?.();
  }
  function onModalKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); closeModal(); }
  }

  function openIosModal() {
    if (modal) return;
    lastFocus = document.activeElement;
    modal = document.createElement('div');
    modal.className = 'lv-install-modal';
    modal.innerHTML = `
      <div class="lv-install-box" role="dialog" aria-modal="true" aria-labelledby="lv-install-ios-title">
        <h2 id="lv-install-ios-title"><span class="ic">${icon('download', 20)}</span>Install LibraVault</h2>
        <p>Add LibraVault to your Home Screen for one-tap access, a full-screen
        reading view and offline-friendly loading. It takes a few seconds:</p>
        <ol class="lv-install-steps">
          <li><span class="n">1</span><span>Tap the <b>Share</b> button in Safari's toolbar
            (the square with an arrow pointing up).</span></li>
          <li><span class="n">2</span><span>Scroll down and tap <b>Add to Home Screen</b>.</span></li>
          <li><span class="n">3</span><span>Tap <b>Add</b> — the LibraVault icon appears on your
            Home Screen like a normal app.</span></li>
        </ol>
        <div class="row">
          <button type="button" class="lv-install-btn ghost" data-lv-install="later">Maybe later</button>
          <button type="button" class="lv-install-btn" data-lv-install="done">Got it</button>
        </div>
      </div>`;
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
      const action = e.target.closest('[data-lv-install]')?.dataset.lvInstall;
      if (action === 'done') { closeModal(); dismiss(); }
      if (action === 'later') closeModal();
    });
    document.addEventListener('keydown', onModalKey, true);
    document.body.appendChild(modal);
    modal.querySelector('[data-lv-install="done"]')?.focus();
  }

  async function runNativePrompt(button) {
    if (!deferredPrompt) { openIosModal(); return; }
    const promptEvent = deferredPrompt;
    deferredPrompt = null; // a deferred prompt can only be used once
    button.disabled = true;
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice?.outcome === 'accepted') {
        hideBanner();
        showToast('Installing LibraVault…');
      } else {
        dismiss(); // declined the native sheet — respect it for 30 days
      }
    } catch {
      // Prompt unavailable (already used / browser refused): fall back
      // to instructions instead of leaving a dead button.
      button.disabled = false;
      openIosModal();
    }
  }

  function showBanner() {
    if (banner || isStandalone(window) || isDismissed(storage) || sessionSnoozed()) return;
    if (!deferredPrompt && !ios) return;
    banner = document.createElement('section');
    banner.className = 'lv-install';
    banner.setAttribute('aria-label', 'Install LibraVault app');
    banner.innerHTML = `
      <span class="lv-install-mark" aria-hidden="true">L</span>
      <div class="lv-install-main">
        <h2>Install LibraVault</h2>
        <p>One tap away, full-screen</p>
      </div>
      <button type="button" class="lv-install-btn" data-lv-install="install">
        ${icon('download', 15)} Install</button>
      <button type="button" class="lv-install-close" data-lv-install="close"
        aria-label="Dismiss install suggestion">${icon('close', 18)}</button>`;
    banner.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-lv-install]');
      if (!btn) return;
      const action = btn.dataset.lvInstall;
      if (action === 'install') {
        if (ios && !deferredPrompt) openIosModal();
        else runNativePrompt(btn);
      } else {
        dismiss();
      }
    });
    document.body.appendChild(banner);
    // Reserve scroll space equal to the bar + its bottom offset, so
    // nothing at the page end stays trapped underneath it.
    const reserve = banner.offsetHeight + 28;
    document.body.style.setProperty('--lv-install-space', `${reserve}px`);
    document.body.classList.add('lv-install-open');
    watchFooter();
    // Never sit on content indefinitely: fade away after 15s and
    // stay away for the rest of this session (× still means 30 days).
    autoHideTimer = setTimeout(() => {
      try { session?.setItem(INSTALL_SESSION_KEY, '1'); } catch {}
      hideBanner();
    }, INSTALL_AUTO_HIDE_MS);
  }

  // QA D3: never cover the footer — fade the banner out while the
  // site footer is in view, bring it back when scrolled away.
  let footerObserver = null;
  function watchFooter() {
    const footer = document.getElementById('site-footer');
    if (!footer || !('IntersectionObserver' in window)) return;
    footerObserver?.disconnect();
    footerObserver = new IntersectionObserver((entries) => {
      const near = entries.some((e) => e.isIntersecting);
      banner?.classList.toggle('lv-install--footer-near', near);
    }, { rootMargin: '0px 0px -40px 0px' });
    footerObserver.observe(footer);
  }

  // Moment is wrong if: tab hidden, user typing, a modal/drawer is
  // open, or the route is one we never interrupt. Hubs/search are
  // fine after the delay; other pages only after a longer stay.
  function canShowNow() {
    if (document.visibilityState === 'hidden') return false;
    const active = document.activeElement;
    if (active && (active.isContentEditable
      || /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName || ''))) return false;
    const overlay = document.querySelector(
      '.lv-drawer-root.is-open, .filter-drawer.open, [aria-modal="true"]');
    if (overlay && (typeof overlay.checkVisibility !== 'function'
      || overlay.checkVisibility())) return false;
    const path = window.location.pathname.replace(/\/+$/, '') || '/';
    if (NEVER_PATHS.test(path)) return false;
    return HUB_PATHS.has(path) || Date.now() - initAt >= ANYWHERE_AFTER_MS;
  }

  function scheduleShow() {
    if (showTimer || banner || isDismissed(storage) || sessionSnoozed()) return;
    const wait = Math.max(0, INSTALL_SHOW_DELAY_MS - (Date.now() - initAt));
    const attempt = () => {
      showTimer = null;
      if (banner || isDismissed(storage) || sessionSnoozed()) return;
      if (!canShowNow()) { showTimer = setTimeout(attempt, RETRY_MS); return; }
      showBanner();
    };
    showTimer = setTimeout(attempt, wait);
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // we show our own banner instead of the mini-infobar
    deferredPrompt = e;
    scheduleShow();
  });

  // app.js lazy-loads this module on idle/interaction, so it captures
  // an early beforeinstallprompt into window.__lvDeferredInstallPrompt
  // (a few lines in the shell) — adopt it here so no prompt is lost.
  if (window.__lvDeferredInstallPrompt && !deferredPrompt) {
    deferredPrompt = window.__lvDeferredInstallPrompt;
    window.__lvDeferredInstallPrompt = null;
    scheduleShow();
  }

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    try { storage?.removeItem(INSTALL_DISMISS_KEY); } catch {}
    hideBanner();
    closeModal();
    showToast('LibraVault installed — find it on your home screen');
  });

  // iOS never fires beforeinstallprompt; offer the instructions route.
  // (Other browsers without the event get no banner — no dead ends.)
  if (ios) scheduleShow();
}
