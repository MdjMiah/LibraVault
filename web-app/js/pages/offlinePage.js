/**
 * Offline reading (/offline list, /offline/:identifier reader).
 * Books saved from the reader live on this device (IndexedDB /
 * localStorage via offlineService) and open here with no network.
 * Every state has a next step — empty, missing and deleted all link
 * back to My Library / Books instead of dead-ending.
 */
import { escapeHtml, formatBytes, icon } from '../utils/format.js?v=20261219s';
import { updatePageSeo } from '../utils/seo.js?v=20261219s';
import { showToast } from '../components/ui.js?v=20261219s';
import { libraryStore } from '../store/libraryStore.js?v=20261219s';
import {
  listOfflineBooks, getOfflineBook, deleteOfflineBook, offlineStorageBytes
} from '../services/offlineService.js?v=20261219s';

const fmtDate = (ts) => {
  const d = new Date(Number(ts) || 0);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(undefined, {
    day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit'
  });
};

const offlineCard = (b) => `
  <div class="surface-card" style="margin:0;display:flex;gap:14px;align-items:center;flex-wrap:wrap;padding:16px">
    ${b.thumbnail ? `<img src="${escapeHtml(b.thumbnail)}" alt="" width="52" height="72" loading="lazy" decoding="async"
      onerror="this.style.visibility='hidden'" style="width:52px;height:72px;object-fit:contain;object-position:center;border-radius:9px;flex-shrink:0;background:linear-gradient(160deg,var(--bg-surface-high),var(--bg-surface-low))" />`
      : `<span aria-hidden="true" style="width:52px;height:72px;border-radius:9px;flex-shrink:0;background:linear-gradient(160deg,var(--bg-surface-high),var(--bg-surface-low))"></span>`}
    <div style="min-width:0;flex:1 1 220px">
      <div style="font-weight:700;overflow-wrap:anywhere">${escapeHtml(b.title)}</div>
      <div style="font-size:0.82rem;color:var(--text-muted);margin-top:2px">
        ${escapeHtml(b.creator)} • Saved ${escapeHtml(fmtDate(b.savedAt))}
        • <span class="mono-tabular">${escapeHtml(formatBytes(b.sizeBytes) || '0 B')}</span>${b.truncated ? ' • first part only (very long book)' : ''}
      </div>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <a href="/offline/${encodeURIComponent(b.identifier)}" class="btn-gold" data-nav
        style="min-height:42px;padding:0 18px">${icon('books', 16)} Read Offline</a>
      <a href="/item/${encodeURIComponent(b.identifier)}" class="btn-glass" data-nav
        style="min-height:42px;padding:0 14px">Details</a>
      <button type="button" class="btn-glass" style="min-height:42px;padding:0 14px"
        data-delete-offline="${escapeHtml(b.identifier)}"
        aria-label="Delete offline copy of ${escapeHtml(b.title)}">Delete</button>
    </div>
  </div>`;

function bindDelete(root, redraw) {
  root.querySelectorAll('[data-delete-offline]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      await deleteOfflineBook(btn.dataset.deleteOffline);
      showToast('Offline copy deleted from this device');
      redraw();
    });
  });
}

export async function renderOfflineListPage({ root }) {
  updatePageSeo({
    title: 'Offline Books | LibraVault',
    description: 'Books saved on this device for reading without internet.'
  });
  root.innerHTML = `
    <div class="section-head" style="margin-top:4px" aria-hidden="true">
      <div>
        <div class="section-eyebrow">Saved On This Device</div>
        <h1 class="section-title">Offline Books</h1>
      </div>
      <span class="skeleton" style="width:150px;height:42px;border-radius:999px"></span>
    </div>
    <p class="sr-only" role="status">Loading offline books…</p>
    <div aria-hidden="true" style="display:flex;flex-direction:column;gap:12px">${Array.from({ length: 3 }).map(() => `
      <div class="surface-card" style="margin:0;display:flex;gap:14px;align-items:center;flex-wrap:wrap;padding:16px">
        <span class="skeleton" style="width:52px;height:72px;border-radius:9px;flex-shrink:0"></span>
        <div style="min-width:0;flex:1 1 220px">
          <div class="skeleton" style="height:18px;width:min(300px,80%)"></div>
          <div class="skeleton" style="height:14px;width:min(360px,94%);margin-top:8px"></div>
        </div>
        <span class="skeleton" style="width:170px;max-width:64vw;height:42px;border-radius:999px"></span>
      </div>`).join('')}
    </div>`;
  const draw = async () => {
    const [books, total] = await Promise.all([listOfflineBooks(), offlineStorageBytes()]);
    root.innerHTML = `
      <div class="section-head" style="margin-top:4px">
        <div>
          <div class="section-eyebrow">Saved On This Device</div>
          <h1 class="section-title">Offline Books</h1>
        </div>
        <a href="/library?tab=offline" class="btn-glass" style="min-height:42px" data-nav>${icon('bookmark', 16)} My Library</a>
      </div>
      <p style="margin:0 0 18px;color:var(--text-secondary);line-height:1.65;max-width:720px">
        These books are stored only in this browser and open without internet.
        ${books.length
          ? `<strong class="mono-tabular">${books.length}</strong> book${books.length === 1 ? '' : 's'} using <strong class="mono-tabular">${escapeHtml(formatBytes(total) || '0 B')}</strong> on this device.`
          : ''}
      </p>
      ${books.length
        ? `<div style="display:flex;flex-direction:column;gap:12px">${books.map(offlineCard).join('')}</div>`
        : `<div class="empty-state">
             <h3>No offline books yet</h3>
             <p>Open any book, tap <strong>Save Offline</strong> in the reader, and it will be here — readable with no connection.</p>
             <a href="/books" class="btn-gold" data-nav>Browse Books</a>
             <a href="/library" class="btn-glass" data-nav style="margin-left:8px">My Library</a>
           </div>`}
    `;
    bindDelete(root, draw);
  };
  await draw();
}

export async function renderOfflineReaderPage({ root, params, navigate }) {
  const id = params.id;
  updatePageSeo({ title: 'Offline Reader | LibraVault', description: 'Read a book saved on this device, no internet needed.' });
  root.innerHTML = `
    <p class="sr-only" role="status">Opening offline book…</p>
    <div aria-hidden="true" style="max-width:760px;margin:0 auto">
      <div class="skeleton" style="height:34px;width:min(440px,86%)"></div>
      <div class="skeleton" style="height:16px;width:min(260px,62%);margin-top:12px"></div>
      ${[96, 92, 98, 88, 94, 90, 97, 85, 93, 91, 96, 72].map((w) => `<div class="skeleton" style="height:16px;width:${w}%;margin-top:14px"></div>`).join('')}
    </div>`;
  const book = await getOfflineBook(id).catch(() => null);
  if (!book) {
    root.innerHTML = `
      <div class="empty-state" style="margin:32px auto;max-width:560px">
        <h3>Not saved on this device</h3>
        <p>This book has no offline copy here — it may have been deleted, or saved in a different browser. Open it online and tap <strong>Save Offline</strong> in the reader.</p>
        <a href="/read/${encodeURIComponent(id)}" class="btn-gold" data-nav>Open in Reader</a>
        <a href="/offline" class="btn-glass" data-nav style="margin-left:8px">Offline Books</a>
        <a href="/library?tab=offline" class="btn-glass" data-nav style="margin-left:8px">My Library</a>
      </div>`;
    return;
  }

  const prefs = libraryStore.getState().settings;
  let fontSize = Math.max(14, Math.min(28, Number(prefs.readerFontSize) || 18));
  const theme = ['paper', 'sepia', 'night'].includes(prefs.readerTheme) ? prefs.readerTheme : 'night';
  const THEMES = {
    paper: 'background:#FFFDF7;color:#211A12',
    sepia: 'background:#F8F0DC;color:#33281A',
    night: 'background:#12161F;color:#E8E1D0'
  };

  root.innerHTML = `
    <div style="max-width:820px;margin:0 auto">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">
        <button type="button" class="icon-btn" id="off-back" aria-label="Back to offline books">${icon('back', 20)}</button>
        <div style="min-width:0;flex:1 1 200px">
          <div class="text-truncate" style="font-family:var(--font-editorial);font-weight:700;font-size:1.05rem">${escapeHtml(book.title)}</div>
          <div style="font-size:0.78rem;color:var(--brand-gold)">
            Offline • ${escapeHtml(book.creator)} • <span class="mono-tabular">${escapeHtml(formatBytes(book.sizeBytes) || '')}</span>
            • saved ${escapeHtml(fmtDate(book.savedAt))}${book.truncated ? ' • first part only' : ''}
          </div>
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap" role="group" aria-label="Reader font size">
          <button type="button" class="btn-glass" id="off-font-dec" style="min-height:40px;padding:0 13px" aria-label="Decrease font size">A−</button>
          <span class="mono-tabular" id="off-font-lbl" aria-live="polite" style="min-width:44px;text-align:center;font-size:.82rem">${fontSize}px</span>
          <button type="button" class="btn-glass" id="off-font-inc" style="min-height:40px;padding:0 13px" aria-label="Increase font size">A+</button>
        </div>
      </div>
      ${book.truncated ? `<p style="padding:12px 16px;border-radius:14px;border:1px dashed var(--brand-gold-border,rgba(201,162,39,.45));background:var(--brand-gold-soft,rgba(201,162,39,.08));font-size:.88rem;line-height:1.6;color:var(--text-secondary)">
        This is a very long book, so only the first part fits offline storage.
        <a href="/read/${encodeURIComponent(book.identifier)}" data-nav style="color:var(--brand-gold)">Continue in the online reader</a> for the rest.</p>` : ''}
      <article id="off-text" tabindex="0" aria-label="Offline book text"
        style="${THEMES[theme]};border-radius:18px;padding:clamp(18px,4vw,40px);
          font-family:var(--font-editorial,Georgia,serif);font-size:${fontSize}px;
          line-height:1.85;white-space:pre-wrap;overflow-wrap:anywhere;max-height:72dvh;overflow:auto">${escapeHtml(book.text)}</article>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px">
        <a href="/offline" class="btn-gold" data-nav style="min-height:44px;padding:0 20px">All Offline Books</a>
        <a href="/item/${encodeURIComponent(book.identifier)}" class="btn-glass" data-nav style="min-height:44px;padding:0 16px">Item Details</a>
        <a href="/read/${encodeURIComponent(book.identifier)}" class="btn-glass" data-nav style="min-height:44px;padding:0 16px">Open Online Reader</a>
        <button type="button" class="btn-glass" id="off-delete" style="min-height:44px;padding:0 16px"
          aria-label="Delete offline copy of ${escapeHtml(book.title)}">Delete Offline Copy</button>
      </div>
    </div>`;

  const textEl = root.querySelector('#off-text');
  const applyFont = () => {
    textEl.style.fontSize = `${fontSize}px`;
    root.querySelector('#off-font-lbl').textContent = `${fontSize}px`;
    root.querySelector('#off-font-dec').disabled = fontSize <= 14;
    root.querySelector('#off-font-inc').disabled = fontSize >= 28;
  };
  const step = (d) => {
    fontSize = Math.max(14, Math.min(28, fontSize + d));
    libraryStore.updateReaderPrefs({ readerFontSize: fontSize });
    applyFont();
  };
  root.querySelector('#off-font-dec')?.addEventListener('click', () => step(-1));
  root.querySelector('#off-font-inc')?.addEventListener('click', () => step(1));
  applyFont();
  root.querySelector('#off-back')?.addEventListener('click', () => navigate('/offline'));
  root.querySelector('#off-delete')?.addEventListener('click', async (e) => {
    e.currentTarget.disabled = true;
    await deleteOfflineBook(book.identifier);
    showToast('Offline copy deleted from this device');
    navigate('/offline');
  });
}
