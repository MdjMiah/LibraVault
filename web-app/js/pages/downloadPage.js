/**
 * Download Waiting Page (/download?url=<archive.org file>&name=<file>&size=<bytes>)
 * 10-second countdown, then auto-redirect to the file. Ad placeholder slots
 * on four sides (top / left / right / bottom + mobile rectangle) — clean
 * containers with stable ids for a future AdSense integration. No real ad
 * network code yet.
 * SECURITY: only https://archive.org/download/... URLs are accepted;
 * anything else shows an error (no open redirect).
 * SAFE MODE: when on, the target item's license is verified from its
 * archive.org metadata BEFORE any download link is rendered. Unlicensed
 * items are blocked; if the metadata check itself fails the download is
 * blocked too (fail closed) with Retry / Back — never a dead end.
 * ADULT GATE: the same pre-check applies the adult mode — hide mode /
 * Safe Mode blocks adult-tagged downloads, warning mode shows the 18+
 * gate first (once per session), show mode downloads directly.
 * PRO PERK: a Pro user skips the countdown (instant download).
 */
import { escapeHtml, formatBytes, icon, isArchiveDownloadUrl } from '../utils/format.js?v=20261222b';
import { updatePageSeo } from '../utils/seo.js?v=20261222b';
import { getItemMetadata, isLicensedMetadata } from '../services/archiveApi.js?v=20261222b';
import { getSettings, recordDownloadEvent } from '../services/dataService.js?v=20261222b';
import { authStore } from '../store/authStore.js?v=20261222b';
import { libraryStore } from '../store/libraryStore.js?v=20261222b';
import {
  isAdultMetadata, resolveAdultMode, hasAdultConfirmation
} from '../services/adultContent.js?v=20261222b';
import { renderAdultGate, renderAdultHidden } from './adultGate.js?v=20261222b';

const WAIT_SECONDS = 10;
const RING_C = 2 * Math.PI * 54;

const adSlot = (id, cls, size) => `
  <aside class="lv-ad ${cls}" id="${id}" data-ad-slot="${id}" aria-label="Advertisement">
    <span class="lv-ad-label">Advertisement</span>
    <span class="lv-ad-size">${size}</span>
  </aside>`;

/** Safe Mode from settings, guarded — any failure means Full mode. */
function safeModeOn() {
  try { return getSettings()?.safeMode === true; } catch { return false; }
}

/**
 * Pro check, guarded against authStore shape changes: an isPro()
 * method if one exists, else role/plan "pro", else a future
 * proUntil timestamp. A pro role with an EXPIRED proUntil is not Pro.
 */
function isProUser() {
  try {
    if (typeof authStore.isPro === 'function' && authStore.isPro() === true) return true;
    const user = authStore.currentUser?.();
    if (!user) return false;
    const untilRaw = user.proUntil ?? user.pro_until ?? user.proExpiresAt ?? null;
    const until = untilRaw == null ? null
      : (typeof untilRaw === 'number' ? untilRaw : Date.parse(untilRaw));
    if (until != null && Number.isFinite(until)) return until > Date.now();
    if (user.isPro === true) return true;
    const role = String(user.role || user.plan || '').toLowerCase();
    return role === 'pro';
  } catch {
    return false;
  }
}

/** Archive identifier from a validated /download/<id>/<file> URL. */
function identifierFromDownloadUrl(rawUrl) {
  try {
    const parts = new URL(rawUrl).pathname.split('/').filter(Boolean);
    return parts[0] === 'download' && parts[1] ? decodeURIComponent(parts[1]) : '';
  } catch { return ''; }
}

export function renderDownloadPage({ root, query, navigate }) {
  const rawUrl = query.get('url') || '';
  const valid = isArchiveDownloadUrl(rawUrl);
  let fileName = (query.get('name') || '').slice(0, 180);
  if (!fileName && valid) {
    try { fileName = decodeURIComponent(new URL(rawUrl).pathname.split('/').filter(Boolean).pop() || 'file'); }
    catch { fileName = 'file'; }
  }
  const sizeBytes = Number(query.get('size')) || 0;
  // Same-origin force-download proxy (/dl/<id>/<file>): archive.org serves
  // files inline, so navigating there OPENS the file; the proxy adds
  // Content-Disposition: attachment so the download actually starts.
  let proxyUrl = '';
  if (valid) {
    try {
      const parts = new URL(rawUrl).pathname.split('/').filter(Boolean).slice(1); // after 'download'
      proxyUrl = '/dl/' + parts.map((seg) => encodeURIComponent(decodeURIComponent(seg))).join('/');
    } catch { proxyUrl = ''; }
  }
  const targetUrl = proxyUrl || rawUrl;
  const pro = valid && isProUser();
  const safe = valid && safeModeOn();
  let settings = {};
  try { settings = getSettings() || {}; } catch { settings = {}; }
  const adultMode = resolveAdultMode(settings);
  // Pre-download metadata check runs when Safe Mode must verify the
  // license, or the adult mode could block/gate this download.
  const needsVerify = valid && (safe || adultMode === 'hide'
    || (adultMode === 'warning' && !hasAdultConfirmation()));

  updatePageSeo({
    title: valid ? `Downloading ${fileName} | LibraVault` : 'Download | LibraVault',
    description: 'Your LibraVault download is being prepared from the Internet Archive.'
  });

  let timer = null;
  let instantTimer = null;
  let disposed = false;

  // Download history (local): recorded once, only when the download
  // actually starts — countdown completion, "Download now", Pro instant,
  // or the direct-file link. Never on blocked/invalid/cancelled states.
  let historyRecorded = false;
  const recordDownloadStart = () => {
    if (historyRecorded || !valid) return;
    historyRecorded = true;
    try {
      libraryStore.recordDownload({
        name: fileName,
        identifier: identifierFromDownloadUrl(rawUrl),
        url: rawUrl,
        size: sizeBytes
      });
    } catch { /* history is best-effort, never block the download */ }
    // Admin → Analytics counts these real local download events.
    recordDownloadEvent({
      identifier: identifierFromDownloadUrl(rawUrl),
      title: fileName, fileName, size: sizeBytes
    });
  };

  const renderCard = (inner) => {
    root.innerHTML = `
  <style>
    .dlw-wrap{max-width:1240px;margin:0 auto;padding:18px 16px 40px}
    .lv-ad{border:1.5px dashed var(--card-border);border-radius:14px;background:var(--pill-bg);
      display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;
      color:var(--text-muted);text-align:center;padding:12px}
    .lv-ad-label{font-size:.68rem;font-weight:800;letter-spacing:.14em;text-transform:uppercase;opacity:.75}
    .lv-ad-size{font-size:.72rem;opacity:.55}
    .lv-ad-top,.lv-ad-bottom{min-height:96px;width:100%}
    .lv-ad-bottom{margin-top:18px}
    .dlw-grid{display:grid;grid-template-columns:170px minmax(0,1fr) 170px;gap:18px;margin-top:18px;align-items:start}
    .lv-ad-side{min-height:600px;position:sticky;top:90px}
    .lv-ad-mobile{display:none;min-height:260px;margin-top:18px}
    .dlw-card{background:linear-gradient(180deg,var(--card-top),var(--card-bottom));
      border:1px solid var(--card-border);border-radius:22px;padding:34px 26px 28px;text-align:center;
      box-shadow:0 18px 44px rgba(0,0,0,.14)}
    .dlw-kicker{font-size:.7rem;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:var(--brand-gold)}
    .dlw-file{font-size:clamp(1.15rem,2.6vw,1.6rem);font-weight:800;margin:10px 0 4px;overflow-wrap:anywhere}
    .dlw-meta{color:var(--text-muted);font-size:.86rem;margin:0 0 8px}
    .dlw-ring{position:relative;width:132px;height:132px;margin:18px auto 6px}
    .dlw-ring svg{transform:rotate(-90deg)}
    .dlw-ring-bg{fill:none;stroke:var(--pill-bg);stroke-width:10}
    .dlw-ring-fg{fill:none;stroke:var(--brand-gold);stroke-width:10;stroke-linecap:round;
      transition:stroke-dashoffset .25s linear}
    .dlw-count{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
    .dlw-count b{font-size:2.5rem;line-height:1}
    .dlw-count span{font-size:.68rem;letter-spacing:.12em;text-transform:uppercase;color:var(--text-muted)}
    .dlw-bar{height:8px;border-radius:99px;background:var(--pill-bg);overflow:hidden;margin:16px auto 8px;max-width:440px}
    .dlw-bar i{display:block;height:100%;width:0%;border-radius:99px;
      background:linear-gradient(90deg,var(--brand-gold),#f5b749);transition:width .25s linear}
    .dlw-status{color:var(--text-secondary);font-size:.94rem;margin:6px 0 20px;line-height:1.6}
    .dlw-actions{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}
    .dlw-now{min-height:50px;padding:0 30px;border-radius:999px;border:0;font-weight:800;font-size:1rem;
      display:inline-flex;align-items:center;gap:9px;text-decoration:none;cursor:pointer}
    .dlw-now[aria-disabled="true"]{opacity:.45;pointer-events:none}
    .dlw-cancel{min-height:50px;padding:0 22px;border-radius:999px;display:inline-flex;align-items:center;
      text-decoration:none;font-weight:700;cursor:pointer}
    .dlw-note{color:var(--text-muted);font-size:.78rem;margin:18px 0 0}
    .dlw-error-icon{width:64px;height:64px;margin:6px auto 12px;border-radius:50%;display:flex;
      align-items:center;justify-content:center;background:var(--pill-bg);color:var(--brand-gold)}
    @media (max-width:1023px){
      .dlw-grid{grid-template-columns:minmax(0,1fr)}
      .lv-ad-side{display:none}
      .lv-ad-mobile{display:flex}
    }
    @media (prefers-reduced-motion:reduce){
      .dlw-ring-fg,.dlw-bar i{transition:none}
    }
  </style>
  <section class="dlw-wrap">
    ${adSlot('lv-ad-top', 'lv-ad-top', '728 × 90')}
    <div class="dlw-grid">
      ${adSlot('lv-ad-left', 'lv-ad-side', '160 × 600')}
      <div class="dlw-card">${inner}</div>
      ${adSlot('lv-ad-right', 'lv-ad-side', '160 × 600')}
    </div>
    ${adSlot('lv-ad-mobile-rect', 'lv-ad-mobile', '336 × 280')}
    ${adSlot('lv-ad-bottom', 'lv-ad-bottom', '728 × 90')}
  </section>`;
  };

  const goBack = () => {
    if (window.history.length > 1) window.history.back();
    else if (typeof navigate === 'function') navigate('/');
    else window.location.href = '/';
  };
  const bindBack = () => {
    root.querySelector('#dlw-back')?.addEventListener('click', goBack);
  };

  /* ---------- Safe Mode blocked states (no download link rendered) ---------- */
  const renderBlockedUnlicensed = () => {
    updatePageSeo({
      title: 'Download blocked in Safe Mode | LibraVault',
      description: 'This download is blocked in LibraVault Safe Mode because the work has no Creative Commons or public-domain license.'
    });
    renderCard(`
          <div class="dlw-error-icon">${icon('lock', 28)}</div>
          <div class="dlw-kicker">Safe Mode</div>
          <h1 class="dlw-file">This download is blocked in Safe Mode</h1>
          <p class="dlw-status">“${escapeHtml(fileName)}” belongs to a work with no Creative Commons or
            public-domain license in its Internet Archive metadata, so LibraVault cannot
            offer it for download while Safe Mode is on. This protects creators' copyright —
            Safe Mode only allows clearly licensed works. Nothing was downloaded.</p>
          <div class="dlw-actions">
            <a class="btn-gold dlw-now" href="/" data-nav>Explore licensed works</a>
            <a class="btn-glass dlw-cancel" href="/dmca" data-nav>Copyright / DMCA</a>
            <button type="button" class="btn-glass dlw-cancel" id="dlw-back">Go back</button>
          </div>
          <p class="dlw-note">You can switch Safe Mode off in Settings to browse the full archive.</p>
    `);
    bindBack();
  };

  const renderBlockedRetry = () => {
    renderCard(`
          <div class="dlw-error-icon">${icon('lock', 28)}</div>
          <div class="dlw-kicker">${safe ? 'Safe Mode' : 'LibraVault'}</div>
          <h1 class="dlw-file">We couldn't verify this download</h1>
          <p class="dlw-status">LibraVault checks each work before downloading, but
            archive.org didn't answer the check for “${escapeHtml(fileName)}”.
            To stay safe, nothing was downloaded. Please try again in a moment.</p>
          <div class="dlw-actions">
            <button type="button" class="btn-gold dlw-now" id="dlw-retry">Retry the check</button>
            <button type="button" class="btn-glass dlw-cancel" id="dlw-back">Go back</button>
            <a class="btn-glass dlw-cancel" href="/" data-nav>Explore licensed works</a>
          </div>
    `);
    bindBack();
    root.querySelector('#dlw-retry')?.addEventListener('click', () => { verifyLicense(); });
  };

  // Preparing state = skeleton of the ready card (same kicker, file
  // name, meta, countdown ring, progress bar and action row geometry)
  // while the license/adult verification runs — no "checking" text, and the card does not jump when the countdown lands.
  // Cancel stays a real, working button throughout. The sr status
  // line carries data-lv-loading, so waits over ~300ms also get the
  // branded book/video/audio badge over the ring skeleton
  // (js/pages/itemSkeleton.js); it fades out when the card swaps.
  const renderPreparing = () => {
    renderCard(`
          <div class="dlw-kicker">Preparing your download</div>
          <h1 class="dlw-file">${escapeHtml(fileName)}</h1>
          <p class="dlw-meta">${sizeBytes ? `${formatBytes(sizeBytes)} • ` : ''}Direct from the Internet Archive</p>
          <div class="skeleton" aria-hidden="true" style="width:132px;height:132px;margin:18px auto 6px;border-radius:50%"></div>
          <div class="skeleton" aria-hidden="true" style="height:8px;border-radius:99px;margin:16px auto 8px;max-width:440px"></div>
          <div class="skeleton" aria-hidden="true" style="height:20px;width:min(360px,82%);margin:6px auto 20px;border-radius:99px"></div>
          <p class="sr-only" role="status" aria-live="polite" data-lv-loading>Preparing your download…</p>
          <div class="dlw-actions">
            <span class="skeleton" aria-hidden="true" style="width:190px;max-width:70vw;height:50px;border-radius:999px"></span>
            <button type="button" class="btn-glass dlw-cancel" id="dlw-back">Cancel</button>
          </div>
          <div class="skeleton" aria-hidden="true" style="height:12px;width:min(420px,88%);margin:18px auto 0;border-radius:99px"></div>
          <div class="skeleton" aria-hidden="true" style="height:12px;width:min(300px,68%);margin:8px auto 0;border-radius:99px"></div>
    `);
    bindBack();
  };

  /* ---------- Ready: countdown (or Pro instant) ---------- */
  const renderReady = () => {
    const waitSeconds = pro ? 0 : WAIT_SECONDS;
    renderCard(`
          <div class="dlw-kicker">${pro ? 'Pro: instant download' : 'Preparing your download'}</div>
          <h1 class="dlw-file">${escapeHtml(fileName)}</h1>
          <p class="dlw-meta">${sizeBytes ? `${formatBytes(sizeBytes)} • ` : ''}Direct from the Internet Archive</p>
          <div class="dlw-ring" role="timer" aria-label="Download countdown">
            <svg width="132" height="132" viewBox="0 0 132 132" aria-hidden="true">
              <circle class="dlw-ring-bg" cx="66" cy="66" r="54"></circle>
              <circle class="dlw-ring-fg" id="dlw-ring-fg" cx="66" cy="66" r="54"
                stroke-dasharray="${RING_C.toFixed(1)}" stroke-dashoffset="0"></circle>
            </svg>
            <div class="dlw-count"><b id="dlw-num">${waitSeconds}</b><span>seconds</span></div>
          </div>
          <div class="dlw-bar" aria-hidden="true"><i id="dlw-bar-fill"></i></div>
          <p class="dlw-status" id="dlw-status" aria-live="polite">${pro
            ? 'Pro: instant download — starting now…'
            : `Your download will start in ${WAIT_SECONDS} seconds…`}</p>
          <div class="dlw-actions">
            <a class="btn-gold dlw-now" id="dlw-now" href="${escapeHtml(targetUrl)}"${pro ? '' : ' aria-disabled="true" tabindex="-1"'}>${icon('download', 19)} Download now</a>
            <a class="btn-glass dlw-cancel" href="/" data-nav id="dlw-cancel">Cancel</a>
          </div>
          <p class="dlw-note">Please keep this tab open. The file is served by archive.org — LibraVault never hosts or modifies it.<br>
            Download not starting? <a href="${escapeHtml(rawUrl)}" target="_blank" rel="noopener" id="dlw-direct">Open the direct archive.org file</a>.</p>
    `);

    const numEl = root.querySelector('#dlw-num');
    const statusEl = root.querySelector('#dlw-status');
    const barEl = root.querySelector('#dlw-bar-fill');
    const ringEl = root.querySelector('#dlw-ring-fg');
    const nowBtn = root.querySelector('#dlw-now');
    const cancelBtn = root.querySelector('#dlw-cancel');

    let remaining = waitSeconds;
    let done = false;

    const go = () => {
      if (done || disposed) return;
      done = true;
      if (timer) clearInterval(timer);
      recordDownloadStart();
      statusEl.textContent = 'Starting your download…';
      window.location.href = targetUrl;
    };

    const paint = () => {
      const frac = waitSeconds ? remaining / waitSeconds : 0;
      numEl.textContent = String(Math.max(0, remaining));
      barEl.style.width = `${(1 - frac) * 100}%`;
      ringEl.style.strokeDashoffset = String(RING_C * frac);
      if (remaining > 0) {
        statusEl.textContent = `Your download will start in ${remaining} second${remaining === 1 ? '' : 's'}…`;
      }
    };

    paint();
    if (pro) {
      // Pro perk: no countdown — start right away (brief tick so the
      // "Pro: instant download" state paints before navigation).
      instantTimer = setTimeout(go, 350);
    } else {
      timer = setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          remaining = 0;
          paint();
          nowBtn.removeAttribute('aria-disabled');
          nowBtn.removeAttribute('tabindex');
          go();
          return;
        }
        paint();
      }, 1000);
    }

    nowBtn.addEventListener('click', (e) => {
      if (remaining > 0) { e.preventDefault(); return; }
      done = true;
      if (timer) clearInterval(timer);
      if (instantTimer) clearTimeout(instantTimer);
      recordDownloadStart();
    });
    root.querySelector('#dlw-direct')?.addEventListener('click', recordDownloadStart);
    cancelBtn.addEventListener('click', (e) => {
      if (timer) clearInterval(timer);
      if (instantTimer) clearTimeout(instantTimer);
      if (window.history.length > 1) { e.preventDefault(); window.history.back(); }
    });
  };

  /* ---------- Safe Mode license + adult verification (fail closed) ---------- */
  async function verifyLicense() {
    renderPreparing();
    const identifier = identifierFromDownloadUrl(rawUrl);
    if (!identifier) { if (!disposed) renderBlockedRetry(); return; }
    try {
      const meta = await getItemMetadata(identifier);
      if (disposed) return;
      const adult = isAdultMetadata(meta);
      if (adult && adultMode === 'hide') {
        renderAdultHidden(root, { item: meta, navigate, safeMode: safe });
      } else if (safe && !isLicensedMetadata(meta)) {
        renderBlockedUnlicensed();
      } else if (adult && adultMode === 'warning' && !hasAdultConfirmation()) {
        renderAdultGate(root, { item: meta, navigate, onConfirm: renderReady });
      } else {
        renderReady();
      }
    } catch {
      if (!disposed) renderBlockedRetry();
    }
  }

  if (!valid) {
    renderCard(`
          <div class="dlw-error-icon">${icon('download', 28)}</div>
          <h1 class="dlw-file">This download link is not valid</h1>
          <p class="dlw-status">For your safety, LibraVault only forwards to files on archive.org. This link did not pass that check, so nothing was downloaded.</p>
          <div class="dlw-actions">
            <a class="btn-gold dlw-now" href="/" data-nav>Back to Explore</a>
            <a class="btn-glass dlw-cancel" href="/search" data-nav>Search the archive</a>
          </div>
    `);
  } else if (needsVerify) {
    verifyLicense();
  } else {
    renderReady();
  }

  return () => {
    disposed = true;
    if (timer) clearInterval(timer);
    if (instantTimer) clearTimeout(instantTimer);
  };
}
