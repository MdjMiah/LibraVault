/**
 * Download Waiting Page (/download?url=<archive.org file>&name=<file>&size=<bytes>)
 * 10-second countdown, then auto-redirect to the file. Ad placeholder slots
 * on four sides (top / left / right / bottom + mobile rectangle) — clean
 * containers with stable ids for a future AdSense integration. No real ad
 * network code yet.
 * SECURITY: only https://archive.org/download/... URLs are accepted;
 * anything else shows an error (no open redirect).
 */
import { escapeHtml, formatBytes, icon, isArchiveDownloadUrl } from '../utils/format.js?v=20261219d';
import { updatePageSeo } from '../utils/seo.js?v=20261219d';

const WAIT_SECONDS = 10;
const RING_C = 2 * Math.PI * 54;

const adSlot = (id, cls, size) => `
  <aside class="lv-ad ${cls}" id="${id}" data-ad-slot="${id}" aria-label="Advertisement">
    <span class="lv-ad-label">Advertisement</span>
    <span class="lv-ad-size">${size}</span>
  </aside>`;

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

  updatePageSeo({
    title: valid ? `Downloading ${fileName} | LibraVault` : 'Download | LibraVault',
    description: 'Your LibraVault download is being prepared from the Internet Archive.'
  });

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
    .dlw-status{color:var(--text-secondary);font-size:.94rem;margin:6px 0 20px}
    .dlw-actions{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}
    .dlw-now{min-height:50px;padding:0 30px;border-radius:999px;border:0;font-weight:800;font-size:1rem;
      display:inline-flex;align-items:center;gap:9px;text-decoration:none;cursor:pointer}
    .dlw-now[aria-disabled="true"]{opacity:.45;pointer-events:none}
    .dlw-cancel{min-height:50px;padding:0 22px;border-radius:999px;display:inline-flex;align-items:center;
      text-decoration:none;font-weight:700}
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
      <div class="dlw-card">
        ${valid ? `
          <div class="dlw-kicker">Preparing your download</div>
          <h1 class="dlw-file">${escapeHtml(fileName)}</h1>
          <p class="dlw-meta">${sizeBytes ? `${formatBytes(sizeBytes)} • ` : ''}Direct from the Internet Archive</p>
          <div class="dlw-ring" role="timer" aria-label="Download countdown">
            <svg width="132" height="132" viewBox="0 0 132 132" aria-hidden="true">
              <circle class="dlw-ring-bg" cx="66" cy="66" r="54"></circle>
              <circle class="dlw-ring-fg" id="dlw-ring-fg" cx="66" cy="66" r="54"
                stroke-dasharray="${RING_C.toFixed(1)}" stroke-dashoffset="0"></circle>
            </svg>
            <div class="dlw-count"><b id="dlw-num">${WAIT_SECONDS}</b><span>seconds</span></div>
          </div>
          <div class="dlw-bar" aria-hidden="true"><i id="dlw-bar-fill"></i></div>
          <p class="dlw-status" id="dlw-status" aria-live="polite">Your download will start in ${WAIT_SECONDS} seconds…</p>
          <div class="dlw-actions">
            <a class="btn-gold dlw-now" id="dlw-now" href="${escapeHtml(targetUrl)}" aria-disabled="true" tabindex="-1">${icon('download', 19)} Download now</a>
            <a class="btn-glass dlw-cancel" href="/" data-nav id="dlw-cancel">Cancel</a>
          </div>
          <p class="dlw-note">Please keep this tab open. The file is served by archive.org — LibraVault never hosts or modifies it.<br>
            Download not starting? <a href="${escapeHtml(rawUrl)}" target="_blank" rel="noopener">Open the direct archive.org file</a>.</p>
        ` : `
          <div class="dlw-error-icon">${icon('download', 28)}</div>
          <h1 class="dlw-file">This download link is not valid</h1>
          <p class="dlw-status">For your safety, LibraVault only forwards to files on archive.org. This link did not pass that check, so nothing was downloaded.</p>
          <div class="dlw-actions">
            <a class="btn-gold dlw-now" href="/" data-nav>Back to Explore</a>
            <a class="btn-glass dlw-cancel" href="/search" data-nav>Search the archive</a>
          </div>
        `}
      </div>
      ${adSlot('lv-ad-right', 'lv-ad-side', '160 × 600')}
    </div>
    ${adSlot('lv-ad-mobile-rect', 'lv-ad-mobile', '336 × 280')}
    ${adSlot('lv-ad-bottom', 'lv-ad-bottom', '728 × 90')}
  </section>`;

  if (!valid) return undefined;

  const numEl = root.querySelector('#dlw-num');
  const statusEl = root.querySelector('#dlw-status');
  const barEl = root.querySelector('#dlw-bar-fill');
  const ringEl = root.querySelector('#dlw-ring-fg');
  const nowBtn = root.querySelector('#dlw-now');
  const cancelBtn = root.querySelector('#dlw-cancel');

  let remaining = WAIT_SECONDS;
  let timer = null;
  let done = false;

  const go = () => {
    if (done) return;
    done = true;
    if (timer) clearInterval(timer);
    statusEl.textContent = 'Starting your download…';
    window.location.href = targetUrl;
  };

  const paint = () => {
    const frac = remaining / WAIT_SECONDS;
    numEl.textContent = String(Math.max(0, remaining));
    barEl.style.width = `${(1 - frac) * 100}%`;
    ringEl.style.strokeDashoffset = String(RING_C * frac);
    if (remaining > 0) {
      statusEl.textContent = `Your download will start in ${remaining} second${remaining === 1 ? '' : 's'}…`;
    }
  };

  paint();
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

  nowBtn.addEventListener('click', (e) => {
    if (remaining > 0) { e.preventDefault(); return; }
    done = true;
    if (timer) clearInterval(timer);
  });
  cancelBtn.addEventListener('click', (e) => {
    if (timer) clearInterval(timer);
    if (window.history.length > 1) { e.preventDefault(); window.history.back(); }
  });

  return () => { if (timer) clearInterval(timer); };
}
