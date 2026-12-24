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
  licenseLabel,
  icon
} from '../utils/format.js?v=20261224a';
import { APP_VERSION } from '../config/version.js?v=20261224a';
import { t } from '../i18n.js?v=20261224a';
import { authStore } from '../store/authStore.js?v=20261224a';
import { adultCardState } from '../services/adultContent.js?v=20261224a';
import { getSettings } from '../services/dataService.js?v=20261224a';

/** Settings for card rendering, guarded — failure means defaults. */
function cardSettings() {
  try { return getSettings() || {}; } catch { return {}; }
}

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
  if (mt === 'software') return `/software/${id}`;
  if (mt === 'texts' || mt === '') return `/book/${id}`;
  // data / collection / web / unknown types keep the universal details page
  return `/item/${id}`;
}

/* Card license icon + tooltip: one delegated handler for all cards.
   Capture phase so the router's data-nav click handler never sees
   icon/tooltip taps (the whole card is an <a>). */
let licenseTipBound = false;
function bindLicenseTips() {
  if (licenseTipBound || typeof document === 'undefined') return;
  licenseTipBound = true;
  const closeAll = (except) => document.querySelectorAll('.license-tip-wrap.open')
    .forEach((w) => { if (w !== except) w.classList.remove('open'); });
  document.addEventListener('click', (e) => {
    const link = e.target.closest('.license-tip-link');
    if (link) {
      e.preventDefault(); e.stopPropagation();
      const url = link.dataset.licenseUrl;
      if (/^https?:\/\//i.test(url || '')) window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }
    const btn = e.target.closest('.license-icon-btn');
    if (btn) {
      e.preventDefault(); e.stopPropagation();
      const wrap = btn.closest('.license-tip-wrap');
      const willOpen = !wrap.classList.contains('open');
      closeAll(wrap);
      wrap.classList.toggle('open', willOpen);
      btn.setAttribute('aria-expanded', String(willOpen));
      return;
    }
    if (e.target.closest('.license-tip')) { e.preventDefault(); e.stopPropagation(); return; }
    closeAll(null);
  }, true);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeAll(null); return; }
    const btn = e.target.closest?.('.license-icon-btn');
    if (btn && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault(); e.stopPropagation();
      btn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    }
  }, true);
}

export function renderMediaCard(item, { forceDetails = false } = {}) {
  // Adult-tagged items: hidden entirely in hide mode / Safe Mode
  // (search already excludes them; this also covers local lists —
  // bookmarks, history, collections). Warning mode blurs the cover
  // and badges it 18+; show mode keeps the badge without blur.
  const adult = adultCardState(item, cardSettings());
  if (adult.hidden) return '';
  const meta = mediaTypeMeta(item.mediatype);
  const lic = licenseLabel(item.licenseUrl);
  const href = forceDetails ? `/item/${encodeURIComponent(item.identifier)}` : getItemRoute(item);
  const thumb = item.thumbnail || `https://archive.org/services/img/${encodeURIComponent(item.identifier)}`;
  // Intrinsic size hint matching .media-thumb-wrap aspect-ratio per
  // type (video 16/9, audio/image 1/1, software 4/3, book/texts and
  // unknown types 3/4) so the lazy cover reserves its box before
  // load — zero CLS, incl. the Similar Works rail on item pages
  // (renders via this card).
  const [thumbW, thumbH] = meta.cardClass === 'is-video' ? [640, 360]
    : (meta.cardClass === 'is-audio' || meta.cardClass === 'is-image') ? [400, 400]
    : meta.cardClass === 'is-software' ? [400, 300]
    : [300, 400];
  // Full-cover (object-fit:contain) types get a blurred-copy
  // letterbox backdrop via --cover-url (components.css ::before).
  // Video posters keep cover-fill, so no backdrop. Adult-blur cards
  // must never leak the cover through the backdrop: the variable is
  // not emitted at all for them (CSS also force-hides ::before).
  // The backdrop background-image only applies after the lazy <img>
  // loads (.is-cover-loaded, bindImageFallbacks), reusing the cached
  // bytes — no eager fetch, lazy loading preserved.
  const backdropStyle = (meta.cardClass !== 'is-video' && !adult.blur && /^https?:\/\//i.test(thumb))
    ? ` style="${escapeHtml(`--cover-url:url("${thumb.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}")`)}"`
    : '';
  if (lic) bindLicenseTips();
  const licDesc = lic
    ? (lic.kind === 'pd' ? 'Free to use — public domain.' : 'Shared under a Creative Commons license.')
    : '';

  return `
    <a class="media-card ${meta.cardClass}${adult.blur ? ' is-adult-blur' : ''} fade-in-up" href="${href}" data-nav${adult.adult ? ' data-adult="1"' : ''}>
      <div class="media-thumb-wrap"${backdropStyle}>
        <img
          class="media-thumb-img"
          src="${escapeHtml(thumb)}"
          alt="${escapeHtml(item.title)}"
          width="${thumbW}"
          height="${thumbH}"
          loading="lazy"
          decoding="async"
          fetchpriority="low"
          data-fallback-title="${escapeHtml(item.title)}"
          data-fallback-creator="${escapeHtml(item.creator || 'Internet Archive')}"
          data-fallback-id="${escapeHtml(item.identifier)}"
          data-fallback-type="${escapeHtml(item.mediatype || 'texts')}"
        />
        <span class="media-type-badge" style="border-left:3px solid ${meta.accent}">${escapeHtml(meta.label)}</span>
        ${adult.badge ? '<span class="adult-badge" aria-label="Adult content, 18 plus">18+</span>' : ''}
        ${item.runtime ? `<span class="media-duration-badge">${escapeHtml(item.runtime)}</span>` : ''}
      </div>
      ${lic ? `
      <span class="license-tip-wrap">
        <span class="license-icon-btn is-${lic.kind}" role="button" tabindex="0" aria-expanded="false"
          aria-label="License: ${escapeHtml(lic.text)}. Tap for details" title="License: ${escapeHtml(lic.text)}">${icon('lock', 14)}</span>
        <span class="license-tip" role="tooltip">
          <span class="license-tip-kicker">License</span>
          <span class="license-tip-name">${escapeHtml(lic.text)}</span>
          <span class="license-tip-desc">${licDesc}</span>
          ${/^https?:\/\//i.test(item.licenseUrl || '') ? `<span class="license-tip-link" role="link" tabindex="0" data-license-url="${escapeHtml(item.licenseUrl)}">View license ${icon('external', 11)}</span>` : ''}
        </span>
      </span>` : ''}
      <div class="media-card-body">
        <h3 class="media-card-title line-clamp-2">${escapeHtml(item.title)}</h3>
        <div class="media-card-creator text-truncate">${escapeHtml(item.creator || 'Internet Archive')}</div>
        <div class="media-card-foot">
          <span>${escapeHtml(item.year || 'Archive')}</span>
          ${Number(item.downloads) > 0 ? `<span class="card-downloads" title="${Number(item.downloads).toLocaleString()} downloads on archive.org" aria-label="${Number(item.downloads).toLocaleString()} downloads">${icon('download', 12)}${formatCount(item.downloads)}</span>` : ''}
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
    // Card cover backdrop: reveal the blurred letterbox copy only
    // once the lazy cover itself has loaded (cached bytes, no extra
    // fetch). Scoped to card thumbs — the detail-page cover also
    // passes through here and has no backdrop. Adult-blur cards have
    // no --cover-url and CSS force-hides ::before, so marking the
    // wrap loaded cannot leak their cover.
    const thumbWrap = img.classList.contains('media-thumb-img')
      ? img.closest('.media-thumb-wrap')
      : null;
    const markCoverLoaded = () => {
      if (thumbWrap && img.naturalWidth > 0) thumbWrap.classList.add('is-cover-loaded');
    };
    img.addEventListener('load', markCoverLoaded);
    if (img.complete) markCoverLoaded();
    const replaceWithProcedural = () => {
      const wrap = img.parentElement;
      if (!wrap) return;
      // Broken cover: drop the backdrop copy too — the procedural
      // cover fills the same fixed box on the gradient alone.
      wrap.classList.remove('is-cover-loaded');
      wrap.style.removeProperty('--cover-url');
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
    // Retry the real archive.org cover once before procedural fallback —
    // a transient network error must not hide a cover that exists.
    img.addEventListener('error', () => {
      if (!img.dataset.retriedCover) {
        img.dataset.retriedCover = '1';
        const retrySrc = `https://archive.org/services/img/${encodeURIComponent(img.dataset.fallbackId)}?retry=1`;
        // Point the letterbox backdrop at the retry URL too — but
        // only if a backdrop variable exists (never for adult-blur
        // cards, which must not gain one here).
        if (thumbWrap && thumbWrap.style.getPropertyValue('--cover-url')) {
          thumbWrap.style.setProperty('--cover-url', `url("${retrySrc}")`);
        }
        img.src = retrySrc;
      } else {
        replaceWithProcedural();
      }
    });
    if (img.complete && img.naturalWidth === 0 && img.currentSrc) {
      img.dispatchEvent(new Event('error'));
    }
  });
}

export function renderSkeletonCards(count = 6, isVideo = false) {
  // Second arg: legacy boolean (true = video) or a mediatype string.
  // The card class drives .media-thumb-wrap aspect-ratio, so audio /
  // image skeletons must not use the tall 3/4 book cover shape or the
  // shelf shrinks when real 1/1 cards land (CLS). Body bars match the
  // final card body (2-line title + creator + foot row); the old
  // 2-bar body was ~50px shorter than a real card.
  const typeClass = isVideo === true ? 'is-video'
    : { movies: 'is-video', video: 'is-video', audio: 'is-audio', etree: 'is-audio', image: 'is-image', software: 'is-software' }[isVideo] || '';
  return Array.from({ length: count }).map(() => `
    <div class="media-card ${typeClass}" aria-hidden="true">
      <div class="media-thumb-wrap skeleton"></div>
      <div class="media-card-body">
        <div class="skeleton" style="height:38px;width:86%"></div>
        <div class="skeleton" style="height:14px;width:58%;margin-top:4px"></div>
        <div class="skeleton" style="height:14px;width:42%;margin-top:6px"></div>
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
  const year = new Date().getFullYear();
  // Auth-aware account link: logged-in users never see Log In / Sign Up.
  let user = null;
  try { user = authStore.currentUser(); } catch { user = null; }
  const accountLink = user
    ? `<li><a href="/dashboard" data-nav>${t('myDashboard')}</a></li>`
    : `<li><a href="/login" data-nav>${t('logIn')} / ${t('signUp')}</a></li>`;
  footer.innerHTML = `
    <div class="footer-inner">
      <div class="footer-grid">
        <div class="footer-brand-col">
          <a href="/" class="footer-brand-link" data-nav aria-label="${t('home')}">
            <span class="brand-mark" aria-hidden="true">L</span>
            <span class="footer-brand-text">
              <span class="footer-brand-name">LIBRAVAULT</span>
              <span class="footer-brand-tagline">${t('footerTagline')}</span>
            </span>
            <span class="footer-version-pill" title="${t('currentVersion')}">v${APP_VERSION}</span>
          </a>
          <p class="footer-brand-desc">${t('footerDesc')}</p>
          <div class="footer-badges" aria-label="LibraVault principles">
            <span class="footer-badge">${icon('external', 12)} ${t('badgeDirect')}</span>
            <span class="footer-badge">${icon('lock', 12)} ${t('badgeLocalFirst')}</span>
            <span class="footer-badge">${icon('check', 12)} ${t('badgeZeroTracking')}</span>
          </div>
          <div class="footer-socials" aria-label="LibraVault shortcuts">
            <a class="footer-social-btn" href="https://archive.org" target="_blank" rel="noopener noreferrer" title="Internet Archive" aria-label="Internet Archive (opens in a new tab)">${icon('explore', 18)}</a>
            <a class="footer-social-btn" href="/search" data-nav title="${t('searchArchive')}" aria-label="${t('searchArchive')}">${icon('search', 18)}</a>
            <a class="footer-social-btn" href="/library" data-nav title="${t('myLibrary')}" aria-label="${t('myLibrary')}">${icon('bookmark', 18)}</a>
            <button type="button" class="footer-social-btn" id="footer-share-btn" title="${t('shareLibraVault')}" aria-label="${t('shareLibraVault')}">${icon('share', 18)}</button>
          </div>
        </div>

        <nav class="footer-col footer-col-browse" aria-label="${t('browse')}">
          <h4>${t('browse')}</h4>
          <ul class="footer-links">
            <li><a href="/" data-nav>${t('explore')}</a></li>
            <li><a href="/books" data-nav>${t('books')}</a></li>
            <li><a href="/audio" data-nav>${t('audio')}</a></li>
            <li><a href="/video" data-nav>${t('video')}</a></li>
            <li><a href="/images" data-nav>${t('images')}</a></li>
            <li><a href="/software" data-nav>${t('software')}</a></li>
            <li><a href="/bengali" data-nav>বাংলা</a></li>
            <li><a href="/language/hin" data-nav>Hindi</a></li>
            <li><a href="/language/urd" data-nav>Urdu</a></li>
          </ul>
        </nav>

        <nav class="footer-col footer-col-library" aria-label="${t('libraryTools')}">
          <h4>${t('libraryTools')}</h4>
          <ul class="footer-links">
            <li><a href="/library" data-nav>${t('myLibrary')}</a></li>
            <li><a href="/library?tab=watchlater" data-nav>${t('watchLater')}</a></li>
            <li><a href="/leaderboard" data-nav>${t('leaderboard')}</a></li>
            <li><a href="/search" data-nav>${t('search')}</a></li>
            <li><a href="/tools" data-nav>${t('studioTools')}</a></li>
            <li><a href="/settings" data-nav>${t('settings')}</a></li>
            ${accountLink}
          </ul>
        </nav>

        <nav class="footer-col footer-col-app" aria-label="${t('app')}">
          <h4><span class="footer-app-orn" aria-hidden="true"></span><span class="footer-app-title">${t('app')}</span><span class="footer-app-orn" aria-hidden="true"></span></h4>
          <ul class="footer-links">
            <li><a href="/blog" data-nav>${t('blog')}</a></li>
            <li><a href="/products" data-nav>${t('products')}</a></li>
            <li><a href="/pro" data-nav>${t('goPro')}</a></li>
            <li><a href="/donate" data-nav>${t('donate')}</a></li>
            <li><a href="/features" data-nav>${t('features')}</a></li>
            <li><a href="/updates" data-nav>${t('versionUpdates')}</a></li>
            <li><a href="/about" data-nav>${t('about')}</a></li>
          </ul>
        </nav>

        <div class="footer-col footer-col-news">
          <h4>The Vault Letter</h4>
          <p class="footer-news-text">New books, reading lists &amp; LibraVault news — once a week.</p>
          <div data-footer-newsletter></div>
        </div>
      </div>

      <div class="footer-bottom">
        <span class="footer-copyright">${t('footerCopyright', { year })}</span>
        <span class="footer-credit">${t('poweredBy')} <a href="https://archive.org" target="_blank" rel="noopener noreferrer">Internet Archive ${icon('external', 12)}</a></span>
        <span class="footer-legal">
          <a href="/contact" data-nav>${t('contact')}</a>
          <span class="footer-legal-sep" aria-hidden="true">·</span>
          <a href="/faq" data-nav>${t('faq')}</a>
          <span class="footer-legal-sep" aria-hidden="true">·</span>
          <a href="/privacy" data-nav>${t('privacy')}</a>
          <span class="footer-legal-sep" aria-hidden="true">·</span>
          <a href="/terms" data-nav>${t('terms')}</a>
          <span class="footer-legal-sep" aria-hidden="true">·</span>
          <a href="/dmca" data-nav title="${t('dmca')}">DMCA</a>
        </span>
      </div>
    </div>
  `;

  // Newsletter signup (dynamic import: commerceWidgets imports showToast
  // from this module, so a static import would be circular). Deferred
  // until the footer nears the viewport: commerceWidgets pulls the
  // whole commerce + payment services (~87KB) and a reader who never
  // scrolls to the footer should not download them on first paint.
  const newsSlot = footer.querySelector('[data-footer-newsletter]');
  if (newsSlot && !newsSlot.dataset.lvNewsWired) {
    newsSlot.dataset.lvNewsWired = '1';
    const mountNews = () => import('./commerceWidgets.js?v=20261224a')
      .then(({ mountNewsletter }) => {
        if (newsSlot.isConnected) {
          mountNewsletter(newsSlot, { source: 'footer', variant: 'footer' });
        }
      })
      .catch(() => {});
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) { io.disconnect(); mountNews(); }
      }, { rootMargin: '800px 0px' });
      io.observe(newsSlot);
    } else {
      mountNews();
    }
  }

  footer.querySelector('#footer-share-btn')?.addEventListener('click', () => {
    shareItem({ title: 'LibraVault — Open Knowledge Atelier', url: `${window.location.origin}/` });
  });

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
      } else if (kind === 'terms') {
        openModal('Terms of Use', `
          <p style="color:var(--text-secondary);line-height:1.7">
            LibraVault is a browser-direct showcase for material hosted publicly on the <strong>Internet Archive (archive.org)</strong>.
            Each work remains subject to its own licence and the Internet Archive's terms — please check the licence badge on a work's details page before redistributing it,
            and use downloads responsibly and lawfully.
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
