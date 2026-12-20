/**
 * Distraction-Free In-Browser Book Reader (/read/:identifier)
 * Primary Mode: Official Internet Archive BookReader Embed (https://archive.org/embed/{id})
 * Fallback Mode: Direct PDF view & plain-text archival reader (.txt)
 * Tracks daily reading minutes live toward the user's Reading Goal!
 */
import { getItemMetadata, getBookEmbedUrl, getArchiveDetailsUrl } from '../services/archiveApi.js?v=20261220a';
import { libraryStore } from '../store/libraryStore.js?v=20261220a';
import { escapeHtml, icon } from '../utils/format.js?v=20261220a';
import { updatePageSeo, reviewJsonLd, siteOrigin } from '../utils/seo.js?v=20261220a';
import { showToast } from '../components/ui.js?v=20261220a';
import { saveOfflineBook, isSavedOffline } from '../services/offlineService.js?v=20261220a';
import { formatBytes } from '../utils/format.js?v=20261220a';
import { readerSkeletonHtml } from './itemSkeleton.js?v=20261220a';
import { trackEvent } from '../services/analytics.js?v=20261220a';


export async function renderBookReaderPage({ root, params, navigate }) {
  const id = params.id;
  root.classList.add('full-bleed');
  // Instant reader skeleton (bar + page frame) while metadata loads —
  // previously this await left the previous/boot page on screen.
  root.innerHTML = readerSkeletonHtml();

  let item;
  try {
    item = await getItemMetadata(id);
  } catch (err) {
    root.classList.remove('full-bleed');
    root.innerHTML = `
      <div class="empty-state" style="margin:32px auto;max-width:520px">
        <h3>Reader unavailable</h3>
        <p>${escapeHtml(err.message || 'Could not load this book.')}</p>
        <a href="/books" class="btn-gold" data-nav>Browse Books</a>
      </div>
    `;
    return;
  }

  libraryStore.recordHistory(item, 'Reading');
  updatePageSeo({
    title: `Read ${item.title} | LibraVault Reader`,
    description: `Read ${item.title} by ${item.creator} directly in your browser.`,
    image: item.thumbnail,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Book',
      name: item.title,
      author: { '@type': 'Person', name: item.creator },
      url: `${siteOrigin()}/book/${encodeURIComponent(item.identifier)}`,
      image: item.thumbnail,
      ...(item.year ? { datePublished: item.year } : {}),
      ...(item.publisher
        ? { publisher: { '@type': 'Organization', name: item.publisher } } : {}),
      ...reviewJsonLd(item.reviews)
    }
  });

  const pdfFile = item.documents.flatMap((g) => g.variants).find((f) => /\.pdf$/i.test(f.name));
  const txtFile = item.documents.flatMap((g) => g.variants).find((f) => /\.txt$/i.test(f.name));
  const epubFile = item.documents.flatMap((g) => g.variants).find((f) => /\.epub$/i.test(f.name));

  // Reading theme + font size persist in settings; position resumes per book.
  const prefs = libraryStore.getState().settings;
  let readerTheme = ['paper', 'sepia', 'night'].includes(prefs.readerTheme) ? prefs.readerTheme : 'night';
  let readerFontSize = Math.max(14, Math.min(28, Number(prefs.readerFontSize) || 18));
  const savedPos = libraryStore.getReadingPosition(item.identifier);
  const modeAvailable = (m) => m === 'embed' || (m === 'pdf' && pdfFile) || (m === 'txt' && txtFile);
  let mode = savedPos && modeAvailable(savedPos.mode) ? savedPos.mode : 'embed'; // 'embed' | 'pdf' | 'txt'
  let sessionMinutes = 0;
  let txtScrollTop = Number(savedPos?.scrollTop) || 0;
  let cachedTxt = ''; // plain text once fetched (reused by Save Offline)
  let txtScrollRatio = Number(savedPos?.scrollRatio) || 0;
  const resumed = Boolean(savedPos && (mode !== 'embed' || txtScrollRatio > 0.01));
  // Analytics: one 'read' event per reader open (mode switches inside
  // the same open are not re-counted).
  try {
    trackEvent('book_open', {
      item_id: item.identifier, item_type: item.mediatype || 'texts',
      mode, resumed
    });
  } catch { /* analytics never blocks reading */ }

  root.innerHTML = `
    <style>
      /* Mobile reader bar (Section D audit): the one-row bar squeezed the
         title/timer to zero width and overlapped the mode pills at
         320–430px. Two rows instead: back+title, then controls. */
      @media (max-width:767px){
        .reader-shell{height:calc(100dvh - 52px);padding-bottom:calc(var(--mobile-nav-height) + 18px + var(--safe-bottom))}
        .reader-bar{flex-wrap:wrap;row-gap:8px;padding:8px 12px}
        .reader-title-row{flex:1 1 100%;min-width:0}
        .reader-controls{flex:1 1 100%;flex-wrap:wrap !important;min-width:0}
        .reader-controls .pill-strip{flex:1 1 100%;min-width:0;padding-bottom:2px}
        .reader-controls .icon-btn{flex-shrink:0;min-width:40px;min-height:40px;width:40px;height:40px}
        .reader-download{flex-shrink:0;padding:0 12px !important}
        .reader-text-view{overflow-wrap:anywhere}
      }
      /* Reading themes (Paper / Sepia / Night) + font size. The plain-text
         view is themed directly; the cross-origin BookReader/PDF iframe
         cannot be restyled, so it gets a gentle tint filter instead. */
      .reader-shell{--reader-font-size:18px}
      .reader-shell .reader-text-view{font-size:var(--reader-font-size)}
      .reader-shell[data-reader-theme="paper"]{background:#FAF7F0;color:#1A1510}
      .reader-shell[data-reader-theme="paper"] .reader-text-view{background:#FFFDF7;color:#211A12}
      .reader-shell[data-reader-theme="sepia"]{background:#F4EAD5;color:#2C2216}
      .reader-shell[data-reader-theme="sepia"] .reader-text-view{background:#F8F0DC;color:#33281A}
      .reader-shell[data-reader-theme="sepia"] .reader-iframe{filter:sepia(.38) saturate(.88) brightness(.98)}
      .reader-shell[data-reader-theme="night"]{background:#0B0E15;color:#EDE6D6}
      .reader-shell[data-reader-theme="night"] .reader-text-view{background:#12161F;color:#E8E1D0}
      .reader-shell[data-reader-theme="night"] .reader-iframe{filter:brightness(.84) contrast(1.02)}
      .reader-theme-group{display:inline-flex;align-items:center;gap:4px}
      .reader-font-btn{min-width:40px;min-height:40px;padding:0 10px;border-radius:999px;
        border:1px solid var(--card-border);background:var(--pill-bg);color:inherit;
        font-weight:800;cursor:pointer}
      .reader-font-btn:disabled{opacity:.4;cursor:default}
      .reader-font-btn:focus-visible,.reader-theme-group .chip-pill:focus-visible{
        outline:2px solid var(--brand-gold);outline-offset:2px}
      .reader-font-size-lbl{font-size:.78rem;min-width:44px;text-align:center;color:var(--text-muted)}
    </style>
    <div class="reader-shell" id="reader-shell">
      <div class="reader-bar">
        <div class="reader-title-row" style="display:flex;align-items:center;gap:10px;min-width:0;flex:1">
          <button type="button" class="icon-btn" id="reader-back-btn" style="flex-shrink:0" aria-label="Back to item details">${icon('back', 20)}</button>
          <div style="min-width:0;flex:1">
            <div class="text-truncate" style="font-family:var(--font-editorial);font-weight:700;font-size:1rem">${escapeHtml(item.title)}</div>
            <div class="mono-tabular text-truncate" style="font-size:0.72rem;color:var(--brand-gold)" id="reader-timer-lbl">Reading Goal Active • 0m this session</div>
          </div>
        </div>

        <div class="reader-controls" style="display:flex;flex-wrap:wrap;align-items:center;gap:6px">
          <div class="pill-strip" style="padding:0" id="reader-mode-pills" role="group" aria-label="Reader mode">
            <button type="button" class="chip-pill ${mode === 'embed' ? 'active' : ''}" data-mode="embed" aria-pressed="${mode === 'embed'}">BookReader</button>
            ${pdfFile ? `<button type="button" class="chip-pill ${mode === 'pdf' ? 'active' : ''}" data-mode="pdf" aria-pressed="${mode === 'pdf'}">Direct PDF</button>` : ''}
            ${txtFile ? `<button type="button" class="chip-pill ${mode === 'txt' ? 'active' : ''}" data-mode="txt" aria-pressed="${mode === 'txt'}">Plain Text</button>` : ''}
          </div>

          <div class="reader-theme-group" role="group" aria-label="Reading theme">
            ${[['paper', 'Paper'], ['sepia', 'Sepia'], ['night', 'Night']].map(([id, label]) =>
              `<button type="button" class="chip-pill ${readerTheme === id ? 'active' : ''}" data-reader-theme="${id}" aria-pressed="${readerTheme === id}" aria-label="${label} reading theme">${label}</button>`).join('')}
          </div>
          <div class="reader-theme-group" role="group" aria-label="Reader font size">
            <button type="button" class="reader-font-btn" id="reader-font-dec" aria-label="Decrease reader font size">A−</button>
            <span class="reader-font-size-lbl mono-tabular" id="reader-font-size-lbl" aria-live="polite">${readerFontSize}px</span>
            <button type="button" class="reader-font-btn" id="reader-font-inc" aria-label="Increase reader font size">A+</button>
          </div>
          <button type="button" class="icon-btn" id="reader-fs-btn" title="Toggle Fullscreen" aria-label="Toggle fullscreen">${icon('fullscreen', 18)}</button>
          <button type="button" class="btn-glass reader-download" id="reader-offline-btn" style="min-height:40px;padding:0 14px;font-size:0.82rem"
            aria-label="Save this book's text for offline reading">
            ${icon('download', 16)} <span id="reader-offline-lbl">Save Offline</span>
          </button>
          <a class="btn-glass reader-download" style="min-height:40px;padding:0 14px;font-size:0.82rem" href="${escapeHtml(pdfFile?.url || epubFile?.url || getArchiveDetailsUrl(item.identifier))}" target="_blank" rel="noopener noreferrer" ${pdfFile || epubFile ? `download data-download-wait data-dl-name="${escapeHtml((pdfFile || epubFile).name || '')}" data-dl-size="${(pdfFile || epubFile).size || ''}"` : ''}>
            ${icon('download', 16)} ${pdfFile ? 'PDF' : epubFile ? 'EPUB' : 'Archive'}
          </a>
        </div>
      </div>

      <div class="reader-frame-wrap" id="reader-stage"></div>
    </div>
  `;

  const shell = root.querySelector('#reader-shell');
  const stage = root.querySelector('#reader-stage');
  const timerLbl = root.querySelector('#reader-timer-lbl');

  const applyReaderPrefs = () => {
    shell.dataset.readerTheme = readerTheme;
    // Keep the legacy ambiance classes in sync with players.css.
    shell.classList.toggle('ambiance-sepia', readerTheme === 'sepia');
    shell.classList.toggle('ambiance-light', readerTheme === 'paper');
    shell.style.setProperty('--reader-font-size', `${readerFontSize}px`);
    root.querySelectorAll('[data-reader-theme]').forEach((b) => {
      const on = b.dataset.readerTheme === readerTheme;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    const lbl = root.querySelector('#reader-font-size-lbl');
    if (lbl) lbl.textContent = `${readerFontSize}px`;
    const dec = root.querySelector('#reader-font-dec');
    const inc = root.querySelector('#reader-font-inc');
    if (dec) dec.disabled = readerFontSize <= 14;
    if (inc) inc.disabled = readerFontSize >= 28;
  };

  // Resume position: mode for every book; scroll offset/ratio for the
  // plain-text view (the embed/PDF iframes are cross-origin, so their
  // internal page cannot be read — mode is what resumes there).
  const savePosition = (silent = true) => {
    libraryStore.saveReadingPosition(item.identifier, {
      title: item.title,
      creator: item.creator || 'Internet Archive',
      thumbnail: item.thumbnail || `https://archive.org/services/img/${encodeURIComponent(item.identifier)}`,
      mode,
      scrollTop: txtScrollTop,
      scrollRatio: txtScrollRatio
    }, { silent });
  };
  let scrollSaveTimer = null;
  const queueScrollSave = () => {
    if (scrollSaveTimer) return;
    scrollSaveTimer = setTimeout(() => { scrollSaveTimer = null; savePosition(true); }, 800);
  };

  const renderStage = async () => {
    if (mode === 'embed') {
      stage.innerHTML = `<iframe class="reader-iframe" src="${escapeHtml(getBookEmbedUrl(item.identifier))}" title="${escapeHtml(item.title)}" allowfullscreen loading="eager"></iframe>`;
    } else if (mode === 'pdf' && pdfFile) {
      stage.innerHTML = `<iframe class="reader-iframe" src="${escapeHtml(pdfFile.url)}" title="${escapeHtml(item.title)} PDF"></iframe>`;
    } else if (mode === 'txt' && txtFile) {
      stage.innerHTML = `<div class="reader-text-view" aria-hidden="true">${[96, 92, 98, 88, 94, 90, 97, 85, 93, 91, 96, 72].map((w) => `<div class="skeleton" style="height:1em;width:${w}%;margin-bottom:0.82em"></div>`).join('')}</div><p class="sr-only" role="status">Loading book text…</p>`;
      try {
        const res = await fetch(txtFile.url);
        if (!res.ok) throw new Error('Text stream blocked');
        const text = await res.text();
        cachedTxt = text;
        stage.innerHTML = `<article class="reader-text-view" tabindex="0" aria-label="Book plain text">${escapeHtml(text.slice(0, 250000))}</article>`;
        const view = stage.querySelector('.reader-text-view');
        if (view) {
          // Restore where they left off (ratio survives font-size changes).
          const max = view.scrollHeight - view.clientHeight;
          if (max > 0 && (txtScrollRatio > 0 || txtScrollTop > 0)) {
            view.scrollTop = txtScrollRatio > 0 ? txtScrollRatio * max : Math.min(txtScrollTop, max);
          }
          view.addEventListener('scroll', () => {
            const m = view.scrollHeight - view.clientHeight;
            txtScrollTop = view.scrollTop;
            txtScrollRatio = m > 0 ? view.scrollTop / m : 0;
            queueScrollSave();
          }, { passive: true });
        }
      } catch {
        stage.innerHTML = `
          <div class="empty-state" style="margin:auto">
            <h3>Direct text preview unavailable</h3>
            <p>Use the BookReader tab or download the text file directly.</p>
            <a href="${escapeHtml(txtFile.url)}" target="_blank" rel="noopener noreferrer" class="btn-gold">Open Raw Text File</a>
          </div>
        `;
      }
    }
  };

  root.querySelector('#reader-back-btn')?.addEventListener('click', () => {
    navigate(`/item/${encodeURIComponent(item.identifier)}`);
  });

  root.querySelectorAll('#reader-mode-pills button').forEach((btn) => {
    btn.addEventListener('click', () => {
      mode = btn.dataset.mode;
      root.querySelectorAll('#reader-mode-pills button').forEach((b) => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });
      savePosition(true);
      renderStage();
    });
  });

  root.querySelectorAll('[data-reader-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      readerTheme = btn.dataset.readerTheme;
      libraryStore.updateReaderPrefs({ readerTheme });
      applyReaderPrefs();
      showToast(`Reading theme: ${readerTheme.charAt(0).toUpperCase() + readerTheme.slice(1)}`);
    });
  });

  const stepFont = (delta) => {
    const next = Math.max(14, Math.min(28, readerFontSize + delta));
    if (next === readerFontSize) return;
    readerFontSize = next;
    libraryStore.updateReaderPrefs({ readerFontSize });
    applyReaderPrefs();
    // Keep the same passage in view after the text reflows.
    const view = stage.querySelector('.reader-text-view');
    if (view && txtScrollRatio > 0) {
      view.scrollTop = txtScrollRatio * Math.max(0, view.scrollHeight - view.clientHeight);
    }
  };
  root.querySelector('#reader-font-dec')?.addEventListener('click', () => stepFont(-1));
  root.querySelector('#reader-font-inc')?.addEventListener('click', () => stepFont(1));

  root.querySelector('#reader-fs-btn')?.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      shell.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  // Save Offline: store the book's plain text on this device
  // (IndexedDB/localStorage) for the Library → Offline tab + /offline.
  const offlineBtn = root.querySelector('#reader-offline-btn');
  const offlineLbl = root.querySelector('#reader-offline-lbl');
  const paintOfflineBtn = (saved) => {
    if (offlineLbl) offlineLbl.textContent = saved ? 'Saved Offline ✓' : 'Save Offline';
    offlineBtn?.classList.toggle('active', Boolean(saved));
  };
  isSavedOffline(item.identifier).then(paintOfflineBtn).catch(() => {});
  offlineBtn?.addEventListener('click', async () => {
    if (!txtFile) {
      showToast('No plain-text edition for this book, so offline text saving is unavailable — use the PDF/EPUB download instead.');
      return;
    }
    if (offlineBtn.disabled) return;
    offlineBtn.disabled = true;
    if (offlineLbl) offlineLbl.textContent = 'Saving…';
    try {
      let text = cachedTxt;
      if (!text) {
        const res = await fetch(txtFile.url);
        if (!res.ok) throw new Error('Text stream blocked');
        text = await res.text();
        cachedTxt = text;
      }
      const saved = await saveOfflineBook({
        identifier: item.identifier,
        title: item.title,
        creator: item.creator,
        thumbnail: item.thumbnail,
        text,
        sourceUrl: txtFile.url
      });
      paintOfflineBtn(true);
      showToast(saved.truncated
        ? `Saved offline (${formatBytes(saved.sizeBytes)}, first part — very long book). Find it in My Library → Offline.`
        : `Saved offline (${formatBytes(saved.sizeBytes)}). Find it in My Library → Offline, no internet needed.`);
    } catch (err) {
      paintOfflineBtn(false);
      showToast(err?.message || 'Could not save this book offline. Check your connection and try again.');
    } finally {
      offlineBtn.disabled = false;
    }
  });

  applyReaderPrefs();
  await renderStage();
  savePosition(true); // opening a book puts it in "Continue reading"
  if (resumed) showToast('Resumed where you left off');

  const onVisibility = () => {
    if (document.visibilityState === 'hidden') savePosition(true);
  };
  document.addEventListener('visibilitychange', onVisibility);

  // Automatic Daily Reading Goal tracker (increments every 30s -> +0.5 min)
  const readingInterval = setInterval(() => {
    if (document.visibilityState === 'visible') {
      sessionMinutes += 0.5;
      libraryStore.addReadingMinutes(0.5);
      const goal = libraryStore.getState().readingGoal;
      if (timerLbl) {
        timerLbl.textContent = `Session: ${sessionMinutes.toFixed(1)}m • Daily Goal: ${goal.todayMinutes.toFixed(0)}/${goal.dailyMinutesTarget}m`;
      }
    }
  }, 30000);

  return () => {
    clearInterval(readingInterval);
    if (scrollSaveTimer) clearTimeout(scrollSaveTimer);
    document.removeEventListener('visibilitychange', onVisibility);
    savePosition(true);
    root.classList.remove('full-bleed');
  };
}
