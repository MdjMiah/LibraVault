/**
 * Distraction-Free In-Browser Book Reader (/read/:identifier)
 * Primary Mode: Official Internet Archive BookReader Embed (https://archive.org/embed/{id})
 * Fallback Mode: Direct PDF view & plain-text archival reader (.txt)
 * Tracks daily reading minutes live toward the user's Reading Goal!
 */
import { getItemMetadata, getBookEmbedUrl, getArchiveDetailsUrl } from '../services/archiveApi.js?v=20261219b';
import { libraryStore } from '../store/libraryStore.js?v=20261219b';
import { escapeHtml, icon } from '../utils/format.js?v=20261219b';
import { updatePageSeo } from '../utils/seo.js?v=20261219b';
import { showToast } from '../components/ui.js?v=20261219b';

export async function renderBookReaderPage({ root, params, navigate }) {
  const id = params.id;
  root.classList.add('full-bleed');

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
    description: `Read ${item.title} by ${item.creator} directly in your browser.`
  });

  const pdfFile = item.documents.flatMap((g) => g.variants).find((f) => /\.pdf$/i.test(f.name));
  const txtFile = item.documents.flatMap((g) => g.variants).find((f) => /\.txt$/i.test(f.name));
  const epubFile = item.documents.flatMap((g) => g.variants).find((f) => /\.epub$/i.test(f.name));

  let mode = 'embed'; // 'embed' | 'pdf' | 'txt'
  let ambiance = 'night'; // 'night' | 'sepia' | 'light'
  let sessionMinutes = 0;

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
          <div class="pill-strip" style="padding:0" id="reader-mode-pills">
            <button type="button" class="chip-pill active" data-mode="embed" >BookReader</button>
            ${pdfFile ? `<button type="button" class="chip-pill" data-mode="pdf" >Direct PDF</button>` : ''}
            ${txtFile ? `<button type="button" class="chip-pill" data-mode="txt" >Plain Text</button>` : ''}
          </div>

          <button type="button" class="icon-btn" id="reader-ambiance-btn" title="Switch Ambiance (Night / Sepia / Light)" aria-label="Switch reading ambiance">${icon('sun', 18)}</button>
          <button type="button" class="icon-btn" id="reader-fs-btn" title="Toggle Fullscreen" aria-label="Toggle fullscreen">${icon('fullscreen', 18)}</button>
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

  const renderStage = async () => {
    if (mode === 'embed') {
      stage.innerHTML = `<iframe class="reader-iframe" src="${escapeHtml(getBookEmbedUrl(item.identifier))}" title="${escapeHtml(item.title)}" allowfullscreen loading="eager"></iframe>`;
    } else if (mode === 'pdf' && pdfFile) {
      stage.innerHTML = `<iframe class="reader-iframe" src="${escapeHtml(pdfFile.url)}" title="${escapeHtml(item.title)} PDF"></iframe>`;
    } else if (mode === 'txt' && txtFile) {
      stage.innerHTML = `<div class="reader-text-view">Loading archival text directly from Internet Archive…</div>`;
      try {
        const res = await fetch(txtFile.url);
        if (!res.ok) throw new Error('Text stream blocked');
        const text = await res.text();
        stage.innerHTML = `<article class="reader-text-view">${escapeHtml(text.slice(0, 250000))}</article>`;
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
      root.querySelectorAll('#reader-mode-pills button').forEach((b) => b.classList.toggle('active', b === btn));
      renderStage();
    });
  });

  root.querySelector('#reader-ambiance-btn')?.addEventListener('click', () => {
    const order = ['night', 'sepia', 'light'];
    ambiance = order[(order.indexOf(ambiance) + 1) % order.length];
    shell.classList.remove('ambiance-sepia', 'ambiance-light');
    if (ambiance === 'sepia') shell.classList.add('ambiance-sepia');
    if (ambiance === 'light') shell.classList.add('ambiance-light');
    showToast(`Reader ambiance: ${ambiance.charAt(0).toUpperCase() + ambiance.slice(1)}`);
  });

  root.querySelector('#reader-fs-btn')?.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      shell.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  await renderStage();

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
    root.classList.remove('full-bleed');
  };
}
