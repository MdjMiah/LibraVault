/**
 * Device Preview (development tool, web/desktop only)
 * A topbar icon button that previews the whole web app at real device sizes
 * inside a framed iframe, so every breakpoint can be checked and fixed size
 * by size. Hidden below 900px and inside the preview frame itself.
 *
 * Mounting: the button lives INSIDE the topbar icon row. renderTopbar()
 * provides a slot element (#device-preview-slot) and passes it here; with no
 * slot present this module does nothing rather than floating over the topbar.
 */
const DEVICES = [
  { name: 'Small phone', w: 320, h: 568 },
  { name: 'Galaxy S', w: 360, h: 740 },
  { name: 'iPhone 14/15', w: 390, h: 844 },
  { name: 'iPhone Max', w: 430, h: 932 },
  { name: 'Fold / large phone', w: 540, h: 960 },
  { name: 'iPad Mini', w: 768, h: 1024 },
  { name: 'iPad Air', w: 820, h: 1180 },
  { name: 'Laptop', w: 1280, h: 800 },
  { name: 'Desktop', w: 1440, h: 900 },
];

// Phone icon in the same stroke style as utils/format.js icon() (no phone
// glyph exists there, and that file is outside this component's ownership).
const PHONE_ICON = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="2" width="10" height="20" rx="2.5"/><line x1="11" y1="18.5" x2="13" y2="18.5"/></svg>';

// The topbar re-renders (auth/theme changes), replacing the slot each time;
// keep a pointer to the live instance so the once-installed document
// listeners always act on the current button/panel, never a detached one.
let current = null;
let listenersInstalled = false;

function closePanel({ refocus = false } = {}) {
  if (!current || current.panel.hidden) return;
  current.panel.hidden = true;
  current.toggle.setAttribute('aria-expanded', 'false');
  if (refocus) current.toggle.focus();
}

function installGlobalListeners() {
  if (listenersInstalled) return;
  listenersInstalled = true;
  document.addEventListener('click', (e) => {
    if (current && !current.bar.contains(e.target)) closePanel();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const overlay = document.getElementById('dp-overlay');
    if (overlay) { overlay.remove(); return; }
    if (current && !current.panel.hidden) closePanel({ refocus: true });
  });
}

function ensureStyles() {
  if (document.getElementById('device-preview-styles')) return;
  const style = document.createElement('style');
  style.id = 'device-preview-styles';
  style.textContent = `
    #device-preview-slot{display:contents}
    #device-preview-bar{position:relative;display:inline-flex;flex-shrink:0}
    @media (max-width:899px){#device-preview-bar{display:none}}
    #dp-panel{position:absolute;top:calc(100% + 10px);right:0;z-index:60;min-width:228px;max-width:min(280px,calc(100vw - 24px));max-height:calc(100dvh - 96px);overflow:auto;background:var(--bg-glass-strong);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border:1px solid var(--card-border);border-radius:16px;padding:8px;display:flex;flex-direction:column;gap:2px;box-shadow:var(--card-shadow)}
    #dp-panel[hidden]{display:none}
    #dp-panel button{display:flex;justify-content:space-between;align-items:center;gap:16px;background:none;border:0;color:var(--text-primary);padding:9px 11px;border-radius:10px;font-size:13px;cursor:pointer;text-align:left;min-height:40px}
    #dp-panel button:hover,#dp-panel button:focus-visible{background:var(--pill-bg-hover);outline:none}
    #dp-panel button span{color:var(--brand-gold);font-variant-numeric:tabular-nums;font-size:12px}
    #dp-overlay{position:fixed;inset:0;z-index:9998;background:#0a0a0df2;display:flex;flex-direction:column;align-items:center;padding:14px}
    #dp-head{display:flex;gap:10px;align-items:center;color:#eee;font-size:14px;margin-bottom:12px}
    #dp-head b{color:#f5c518}
    #dp-head button{background:#1c1c22;color:#eee;border:1px solid #ffffff33;border-radius:999px;padding:6px 14px;cursor:pointer}
    #dp-frame-wrap{position:relative;overflow:auto;max-width:100%;max-height:calc(100dvh - 84px);min-height:0;flex:0 1 auto;border:10px solid #222;border-radius:28px;background:#000}
    #dp-frame{border:0;display:block;background:#0d0d10}
    #dp-status{position:absolute;inset:0;display:flex;flex-direction:column;gap:14px;align-items:center;justify-content:center;text-align:center;color:#eee;background:#0d0d10;padding:24px;font-size:14px;line-height:1.5}
    #dp-status[hidden]{display:none}
    #dp-status button{background:#f5c518;color:#111;border:0;border-radius:999px;padding:9px 20px;font-weight:700;cursor:pointer}`;
  document.head.appendChild(style);
}

function openPreview(d) {
  document.getElementById('dp-overlay')?.remove();
  let { w, h } = d;
  const overlay = document.createElement('div');
  overlay.id = 'dp-overlay';
  overlay.innerHTML = `
    <div id="dp-head"><b>${d.name}</b><span id="dp-size">${w}×${h}</span>
      <button type="button" id="dp-reload">Reload</button>
      <button type="button" id="dp-rotate">Rotate</button>
      <button type="button" id="dp-close">Close ✕</button></div>
    <div id="dp-frame-wrap">
      <iframe id="dp-frame" title="Device preview" width="${w}" height="${h}"></iframe>
      <div id="dp-status" role="status"><span>Loading preview…</span></div>
    </div>`;
  document.body.appendChild(overlay);
  const frame = overlay.querySelector('#dp-frame');
  const status = overlay.querySelector('#dp-status');
  const applySize = () => {
    frame.width = w; frame.height = h;
    frame.style.width = `${w}px`; frame.style.height = `${h}px`;
    overlay.querySelector('#dp-size').textContent = `${w}×${h}`;
  };
  applySize();

  // Fresh shell on every open: the timestamped URL misses any stale
  // service-worker/HTTP-cached index.html, so the frame always boots the
  // current build. (A cached shell mixed with new modules left the frame
  // completely black: dark app background, JS never booted, no message.)
  let watchdog = null;
  const loadFrame = () => {
    status.hidden = false;
    status.innerHTML = '<span>Loading preview…</span>';
    const sep = window.location.search ? '&' : '?';
    frame.src = `${window.location.pathname}${window.location.search}${sep}lv-device-preview=${Date.now()}`;
    // Watchdog: the app shell paints dark before JS boots, so a stalled
    // boot looks like a dead black frame. If the topbar never fills in,
    // say so and offer a reload instead of leaving a blank frame.
    clearInterval(watchdog);
    const started = Date.now();
    watchdog = setInterval(() => {
      if (!overlay.isConnected) { clearInterval(watchdog); return; }
      let booted = false;
      try {
        booted = (frame.contentDocument?.getElementById('topbar')?.childElementCount || 0) > 0;
      } catch { /* cross-origin navigation inside frame: leave it alone */ booted = true; }
      if (booted) {
        clearInterval(watchdog);
        status.hidden = true;
      } else if (Date.now() - started > 12000) {
        clearInterval(watchdog);
        status.hidden = false;
        status.innerHTML = `<span>The preview did not finish loading.<br>Your connection or a stale cache may have stalled it.</span>
          <button type="button" id="dp-status-reload">Reload preview</button>`;
        status.querySelector('#dp-status-reload').addEventListener('click', loadFrame);
      }
    }, 400);
  };
  loadFrame();

  overlay.querySelector('#dp-close').addEventListener('click', () => overlay.remove());
  overlay.querySelector('#dp-reload').addEventListener('click', loadFrame);
  overlay.querySelector('#dp-rotate').addEventListener('click', () => {
    [w, h] = [h, w];
    applySize();
  });
  overlay.querySelector('#dp-close').focus();
}

/**
 * Mount the Device button into a topbar slot element. Safe to call on every
 * topbar render; a no-op inside the preview iframe or when no slot exists
 * (never falls back to a floating overlay button).
 */
export function mountDevicePreview(slot) {
  ensureStyles(); // slot display:contents, so an empty slot adds no flex gap
  if (window.self !== window.top) return; // inside preview frame
  const host = slot || document.getElementById('device-preview-slot');
  if (!host) return;
  if (host.querySelector('#device-preview-bar')) return; // already mounted here

  installGlobalListeners();

  const bar = document.createElement('div');
  bar.id = 'device-preview-bar';
  bar.innerHTML = `
    <button id="dp-toggle" type="button" class="icon-btn" title="Device" aria-label="Device"
      aria-haspopup="true" aria-expanded="false" aria-controls="dp-panel">${PHONE_ICON}</button>
    <div id="dp-panel" role="menu" aria-label="Device preview sizes" hidden>
      ${DEVICES.map((d, i) => `<button type="button" role="menuitem" data-dp="${i}">${d.name}<span>${d.w}×${d.h}</span></button>`).join('')}
      <button type="button" role="menuitem" data-dp="full">Full screen<span>off</span></button>
    </div>`;
  host.replaceChildren(bar);

  const toggle = bar.querySelector('#dp-toggle');
  const panel = bar.querySelector('#dp-panel');
  current = { bar, toggle, panel };

  const setOpen = (open) => {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  };

  toggle.addEventListener('click', () => setOpen(panel.hidden));
  toggle.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && panel.hidden) {
      e.preventDefault();
      setOpen(true);
      panel.querySelector('button')?.focus();
    }
  });

  panel.addEventListener('keydown', (e) => {
    const items = [...panel.querySelectorAll('button')];
    const idx = items.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = e.key === 'ArrowDown'
        ? items[(idx + 1) % items.length]
        : items[(idx - 1 + items.length) % items.length];
      next?.focus();
    } else if (e.key === 'Home') { e.preventDefault(); items[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); items[items.length - 1]?.focus(); }
    else if (e.key === 'Tab') closePanel();
  });

  panel.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-dp]');
    if (!btn) return;
    closePanel();
    document.getElementById('dp-overlay')?.remove();
    if (btn.dataset.dp === 'full') return;
    openPreview(DEVICES[Number(btn.dataset.dp)]);
  });
}

/** Back-compat entry point: mounts into the topbar slot if one is present. */
export function initDevicePreview() {
  mountDevicePreview();
}
