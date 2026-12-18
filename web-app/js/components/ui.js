/**
 * Shared UI Builders: Luxury Media Cards with Procedural Fallback Covers,
 * Skeleton Shimmers, Global 4-Column Footer, Citation Modal, Toast Notifications,
 * and Share helper.
 */
import {
  escapeHtml,
  formatCount,
  getCoverPalette,
  mediaTypeMeta,
  buildCitations,
  icon
} from '../utils/format.js?v=20261218d';

export function showToast(message) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = 'toast-item';
  el.innerHTML = `<span style="color:var(--brand-gold);display:flex">${icon('check', 16)}</span><span>${escapeHtml(message)}</span>`;
  root.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(-6px)';
    el.style.transition = 'all 220ms ease';
    setTimeout(() => el.remove(), 240);
  }, 2800);
}

export function renderProceduralCoverHtml(item) {
  const [c1, c2] = getCoverPalette(item.identifier || item.title);
  const meta = mediaTypeMeta(item.mediatype);
  return `
    <div class="procedural-cover" style="background:linear-gradient(155deg, ${c1}, ${c2});">
      <div class="procedural-cover-kicker">${escapeHtml(meta.label)} • Archive</div>
      <div class="procedural-cover-title line-clamp-3">${escapeHtml(item.title || item.identifier)}</div>
      <div class="procedural-cover-creator text-truncate">${escapeHtml(item.creator || 'Internet Archive')}</div>
    </div>
  `;
}

export function getItemRoute(item) {
  const mt = String(item.mediatype || '').toLowerCase();
  const id = encodeURIComponent(item.identifier);
  if (mt === 'movies' || mt === 'video') return `/watch/${id}`;
  if (mt === 'audio' || mt === 'etree') return `/audio/${id}`;
  if (mt === 'image') return `/image/${id}`;
  return `/book/${id}`;
}

export function renderMediaCard(item, { forceDetails = false } = {}) {
  const meta = mediaTypeMeta(item.mediatype);
  const href = forceDetails ? `/item/${encodeURIComponent(item.identifier)}` : getItemRoute(item);
  const thumb = item.thumbnail || `https://archive.org/services/img/${encodeURIComponent(item.identifier)}`;

  return `
    <a class="media-card ${meta.cardClass} fade-in-up" href="${href}" data-nav>
      <div class="media-thumb-wrap">
        <img
          class="media-thumb-img"
          src="${escapeHtml(thumb)}"
          alt="${escapeHtml(item.title)}"
          loading="lazy"
          decoding="async"
          data-fallback-title="${escapeHtml(item.title)}"
          data-fallback-creator="${escapeHtml(item.creator || 'Internet Archive')}"
          data-fallback-id="${escapeHtml(item.identifier)}"
          data-fallback-type="${escapeHtml(item.mediatype || 'texts')}"
        />
        <span class="media-type-badge" style="border-left:3px solid ${meta.accent}">${escapeHtml(meta.label)}</span>
        ${item.runtime ? `<span class="media-duration-badge">${escapeHtml(item.runtime)}</span>` : ''}
      </div>
      <div class="media-card-body">
        <h3 class="media-card-title line-clamp-2">${escapeHtml(item.title)}</h3>
        <div class="media-card-creator text-truncate">${escapeHtml(item.creator || 'Internet Archive')}</div>
        <div class="media-card-foot">
          <span>${escapeHtml(item.year || 'Archive')}</span>
          ${item.downloads ? `<span>${formatCount(item.downloads)} views</span>` : ''}
        </div>
      </div>
    </a>
  `;
}

export function bindImageFallbacks(container) {
  if (!container) return;
  container.querySelectorAll('img[data-fallback-id]').forEach((img) => {
    if (img.dataset.boundFallback) return;
    img.dataset.boundFallback = '1';
    const replaceWithProcedural = () => {
      const wrap = img.parentElement;
      if (!wrap) return;
      const item = {
        identifier: img.dataset.fallbackId,
        title: img.dataset.fallbackTitle,
        creator: img.dataset.fallbackCreator,
        mediatype: img.dataset.fallbackType
      };
      const div = document.createElement('div');
      div.innerHTML = renderProceduralCoverHtml(item);
      const cover = div.firstElementChild;
      if (cover) img.replaceWith(cover);
    };
    img.addEventListener('error', replaceWithProcedural, { once: true });
    if (img.complete && img.naturalWidth === 0) replaceWithProcedural();
  });
}

export function renderSkeletonCards(count = 6, isVideo = false) {
  return Array.from({ length: count }).map(() => `
    <div class="media-card ${isVideo ? 'is-video' : ''}">
      <div class="media-thumb-wrap skeleton"></div>
      <div class="media-card-body">
        <div class="skeleton" style="height:16px;width:86%"></div>
        <div class="skeleton" style="height:12px;width:58%;margin-top:4px"></div>
      </div>
    </div>
  `).join('');
}

export function openModal(title, bodyHtml, onBind = null) {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.classList.remove('hidden');
  root.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  root.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
      <div class="modal-header">
        <h2 class="modal-title">${escapeHtml(title)}</h2>
        <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Close modal">${icon('close', 20)}</button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
    </div>
  `;
  const close = () => closeModal();
  root.querySelector('#modal-close-btn')?.addEventListener('click', close);
  root.onclick = (e) => { if (e.target === root) close(); };
  root.querySelector('#modal-close-btn')?.focus();
  root.onkeydown = (e) => { if (e.key === 'Escape') close(); };
  if (onBind) onBind(root, close);
}

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.classList.add('hidden');
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = '';
  document.body.style.overflow = '';
}

export function openCitationModal(item) {
  const cites = buildCitations(item);
  let activeFormat = 'APA';
  openModal('Cite This Work', `
    <div class="pill-strip" id="cite-tabs">
      ${Object.keys(cites).map((k) => `<button type="button" class="chip-pill ${k === activeFormat ? 'active' : ''}" data-fmt="${k}">${k}</button>`).join('')}
    </div>
    <pre class="cite-box" id="cite-preview">${escapeHtml(cites[activeFormat])}</pre>
    <div style="display:flex;justify-content:flex-end;gap:10px">
      <button type="button" class="btn-gold" id="cite-copy-btn">${icon('copy', 18)} Copy Citation</button>
    </div>
  `, (root) => {
    const preview = root.querySelector('#cite-preview');
    root.querySelectorAll('#cite-tabs button').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFormat = btn.dataset.fmt;
        root.querySelectorAll('#cite-tabs button').forEach((b) => b.classList.toggle('active', b === btn));
        preview.textContent = cites[activeFormat];
      });
    });
    root.querySelector('#cite-copy-btn')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(cites[activeFormat]);
        showToast(`${activeFormat} citation copied`);
      } catch {
        showToast('Unable to copy automatically');
      }
    });
  });
}

export async function shareItem({ title, url }) {
  const shareUrl = url || window.location.href;
  try {
    if (navigator.share) {
      await navigator.share({ title: title || 'LibraVault', url: shareUrl });
      return;
    }
  } catch {
    // User canceled native share or unsupported; fall back to copy
  }
  try {
    await navigator.clipboard.writeText(shareUrl);
    showToast('Link copied to clipboard');
  } catch {
    showToast('Ready to share: ' + shareUrl);
  }
}

export function renderGlobalFooter() {
  const footer = document.getElementById('site-footer');
  if (!footer) return;
  footer.innerHTML = `
    <div class="footer-inner">
      <div class="footer-grid">
        <div>
          <a href="/" class="brand-logo-link" data-nav>
            <span class="brand-mark">L</span>
            <span class="brand-wordmark">LIBRAVAULT</span>
          </a>
          <p class="footer-brand-desc">
            Open Public Archives • 100% Browser Direct • Zero Tracking. Stream books, classic audiobooks,
            cinema films, and high-resolution historical collections straight from the Internet Archive.
          </p>
          <div class="footer-badges">
            <span class="footer-badge">DIRECT ARCHIVE.ORG</span>
            <span class="footer-badge">LOCAL-FIRST PRIVACY</span>
          </div>
        </div>

        <div class="footer-col">
          <h4>Browse Archives</h4>
          <ul class="footer-links">
            <li><a href="/books" data-nav>Books &amp; Texts</a></li>
            <li><a href="/audio" data-nav>Audiobooks &amp; Audio</a></li>
            <li><a href="/video" data-nav>Cinema &amp; Video</a></li>
            <li><a href="/images" data-nav>High-Res Images</a></li>
            <li><a href="/search" data-nav>Advanced Search</a></li>
          </ul>
        </div>

        <div class="footer-col">
          <h4>Library &amp; Tools</h4>
          <ul class="footer-links">
            <li><a href="/library" data-nav>My Bookmarks</a></li>
            <li><a href="/library?tab=watchlater" data-nav>Watch Later</a></li>
            <li><a href="/tools" data-nav>Daily Reading Goal</a></li>
            <li><a href="/tools" data-nav>Export / Import JSON Backup</a></li>
            <li><a href="/settings" data-nav>Appearance &amp; Settings</a></li>
            <li><a href="/updates" data-nav>Version &amp; Updates</a></li>
            <li><a href="/features" data-nav>Features &amp; Coming Soon</a></li>
            <li><a href="/dashboard" data-nav>My Dashboard (Local Account)</a></li>
            <li><a href="/login" data-nav>Log In / Sign Up</a></li>
          </ul>
        </div>

        <div class="footer-col">
          <h4>Archive &amp; Info</h4>
          <ul class="footer-links">
            <li><a href="https://archive.org" target="_blank" rel="noopener noreferrer">Powered by Internet Archive ${icon('external', 13)}</a></li>
            <li><button type="button" data-footer-modal="public-domain">Public Domain Notice</button></li>
            <li><button type="button" data-footer-modal="privacy">Privacy (Local-Only Data)</button></li>
            <li><button type="button" data-footer-modal="about">About LibraVault</button></li>
          </ul>
        </div>
      </div>

      <div class="footer-bottom">
        <span>© ${new Date().getFullYear()} LibraVault — Open Knowledge Atelier. Media streams directly from <a href="https://archive.org" target="_blank" rel="noopener noreferrer">archive.org</a>.</span>
        <span class="mono-tabular">0 SERVER PROXIES • 100% OPEN ARCHIVE</span>
      </div>
    </div>
  `;

  footer.querySelectorAll('[data-footer-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.footerModal;
      if (kind === 'privacy') {
        openModal('Local-First Privacy', `
          <p style="color:var(--text-secondary);line-height:1.7">
            LibraVault stores your bookmarks, watch later queue, reading goals, and playback positions exclusively inside your browser's <strong>localStorage</strong>.
            No personal account, no tracking cookies, and no external analytics servers are used. You can export or delete all local data anytime from <strong>Tools &amp; Backup</strong>.
          </p>
        `);
      } else if (kind === 'public-domain') {
        openModal('Public Domain & Open Licenses', `
          <p style="color:var(--text-secondary);line-height:1.7">
            All books, audiobooks, films, and images discovered in LibraVault are hosted publicly on the <strong>Internet Archive (archive.org)</strong>.
            Please review each work's individual license badge and Internet Archive details page before commercial redistribution.
          </p>
        `);
      } else {
        openModal('About LibraVault', `
          <p style="color:var(--text-secondary);line-height:1.7">
            LibraVault is a luxury web &amp; mobile reading, listening, and cinema showcase for the Internet Archive — engineered to connect your browser directly to open knowledge with zero intermediaries.
          </p>
        `);
      }
    });
  });
}
