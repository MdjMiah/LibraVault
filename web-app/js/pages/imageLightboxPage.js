/**
 * High-Res Image Lightbox & Artwork Metadata Drawer (/image/:identifier)
 * Wheel/button/double-click zoom, drag pan, multi-image navigation + arrow keys,
 * EXIF/metadata panel, and direct high-resolution download.
 */
import { getItemMetadata, getArchiveDetailsUrl } from '../services/archiveApi.js?v=20261222b';
import { libraryStore } from '../store/libraryStore.js?v=20261222b';
import { escapeHtml, formatBytes, icon } from '../utils/format.js?v=20261222b';
import { updatePageSeo, reviewJsonLd, siteOrigin } from '../utils/seo.js?v=20261222b';
import { shareItem, showToast, openCitationModal } from '../components/ui.js?v=20261222b';
import { bindDescriptionTranslate } from '../components/descriptionTranslate.js?v=20261222b';
import { imageSkeletonHtml } from './itemSkeleton.js?v=20261222b';
import { taxonomySlug } from '../services/slug.js?v=20261222b';

export async function renderImageLightboxPage({ root, params }) {
  const id = params.id;
  root.classList?.remove('full-bleed');
  root.innerHTML = imageSkeletonHtml();

  let item;
  try {
    item = await getItemMetadata(id);
  } catch (err) {
    root.innerHTML = `<div class="empty-state"><h3>Image unavailable</h3><p>${escapeHtml(err.message)}</p><a href="/images" class="btn-gold" data-nav>Back to Gallery</a></div>`;
    return;
  }

  libraryStore.recordHistory(item, 'Visual Archive');
  updatePageSeo({
    title: `${item.title} — High-Res Image`,
    description: item.description || `High-resolution archival image by ${item.creator}.`,
    image: item.thumbnail,
    // ImageObject with Google's image-metadata fields (creator,
    // creditText, license/acquireLicensePage when the item really
    // carries a licence URL) + real reviews; BreadcrumbList is
    // added by updatePageSeo.
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'ImageObject',
      name: item.title,
      caption: item.title,
      description: (item.description || '').slice(0, 500) || undefined,
      url: `${siteOrigin()}/image/${encodeURIComponent(item.identifier)}`,
      contentUrl: item.images[0]?.defaultFile?.url || item.thumbnail,
      thumbnailUrl: item.thumbnail,
      creator: { '@type': 'Person', name: item.creator },
      creditText: item.creator,
      ...(item.year ? { datePublished: item.year } : {}),
      ...(/^https?:\/\//i.test(item.licenseUrl || '')
        ? { license: item.licenseUrl,
            acquireLicensePage: `${siteOrigin()}/image/${encodeURIComponent(item.identifier)}` }
        : {}),
      ...reviewJsonLd(item.reviews)
    }
  });

  const gallery = item.images.length
    ? item.images.map((g) => g.defaultFile)
    : [{ name: `${item.identifier}.jpg`, url: item.thumbnail, format: 'JPEG', size: 0, width: 0, height: 0 }];

  let activeIdx = 0;
  let scale = 1;
  let tx = 0;
  let ty = 0;
  let dragging = false;
  let startX = 0;
  let startY = 0;
  let isSaved = libraryStore.isBookmarked(item.identifier);

  root.innerHTML = `
    <div class="lightbox-layout fade-in-up">
      <div>
        <div class="lightbox-stage" id="lb-stage">
          <img id="lb-img" class="lightbox-img" src="${escapeHtml(gallery[0].url)}" alt="${escapeHtml(item.title)}"${gallery[0].width && gallery[0].height ? ` width="${gallery[0].width}" height="${gallery[0].height}"` : ''} loading="eager" decoding="async" fetchpriority="high" />
          <div class="lightbox-toolbar">
            ${gallery.length > 1 ? `<button type="button" class="cinema-mini-btn" id="lb-prev" aria-label="Previous image">${icon('back', 19)}</button>` : ''}
            <button type="button" class="cinema-mini-btn" id="lb-zoom-out" aria-label="Zoom out">${icon('zoomOut', 19)}</button>
            <span class="mono-tabular" id="lb-zoom-lbl" style="font-size:0.76rem;color:#F3EFE6;min-width:40px;text-align:center">100%</span>
            <button type="button" class="cinema-mini-btn" id="lb-zoom-in" aria-label="Zoom in">${icon('zoomIn', 19)}</button>
            <button type="button" class="cinema-mini-btn" id="lb-reset" aria-label="Reset zoom" style="font-size:0.72rem;font-family:var(--font-mono)">1:1</button>
            ${gallery.length > 1 ? `<button type="button" class="cinema-mini-btn" id="lb-next" aria-label="Next image">${icon('chevronRight', 19)}</button>` : ''}
          </div>
        </div>

        ${gallery.length > 1 ? `
          <div class="lightbox-thumbs" id="lb-thumbs">
            ${gallery.slice(0, 30).map((img, i) => `
              <button type="button" class="lightbox-thumb-btn ${i === 0 ? 'active' : ''}" data-idx="${i}" aria-label="View image ${i + 1}">
                <img src="${escapeHtml(img.url)}" alt="" width="64" height="64" loading="lazy" decoding="async" onerror="this.style.visibility='hidden'" />
              </button>
            `).join('')}
          </div>
        ` : ''}
      </div>

      <aside class="surface-card" style="margin:0;align-self:start">
        <div class="section-eyebrow" style="color:var(--accent-images)">Visual Plate • ${gallery.length} ${gallery.length === 1 ? 'Image' : 'Images'}</div>
        <h1 style="margin:4px 0 10px;font-family:var(--font-editorial);font-size:1.35rem;line-height:1.24">${escapeHtml(item.title)}</h1>
        <a href="/creator/${taxonomySlug('creator', item.creator)}" class="creator-chip" data-nav style="margin-bottom:14px">
          <span>${escapeHtml(item.creator)}</span> ${icon('external', 14)}
        </a>

        <div id="lb-file-meta" class="mono-tabular" style="font-size:0.78rem;color:var(--text-muted);margin-bottom:14px"></div>

        <p id="lb-desc-text" style="font-size:0.88rem;color:var(--text-secondary);line-height:1.65;max-height:220px;overflow-y:auto;white-space:pre-line">
          ${escapeHtml(item.description || 'High-resolution archival artwork streamed directly from Internet Archive.')}
        </p>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:16px">
          <a id="lb-download-btn" href="${escapeHtml(gallery[0].url)}" download target="_blank" rel="noopener noreferrer" data-download-wait data-dl-name="${escapeHtml(gallery[0].name || '')}" data-dl-size="${gallery[0].size || ''}" class="btn-gold" style="grid-column:1/-1">
            ${icon('download', 18)} Download High-Res
          </a>
          <button type="button" class="btn-glass" id="lb-save-btn">${icon(isSaved ? 'bookmarkFill' : 'bookmark', 17)} <span id="lb-save-lbl">${isSaved ? 'Saved' : 'Save'}</span></button>
          <button type="button" class="btn-glass" id="lb-share-btn">${icon('share', 17)} Share</button>
          <button type="button" class="btn-glass" id="lb-cite-btn">${icon('quote', 17)} Cite</button>
          <a href="${getArchiveDetailsUrl(item.identifier)}" target="_blank" rel="noopener noreferrer" class="btn-glass">${icon('external', 17)} Archive</a>
        </div>
      </aside>
    </div>
  `;

  const stage = root.querySelector('#lb-stage');
  const imgEl = root.querySelector('#lb-img');
  const zoomLbl = root.querySelector('#lb-zoom-lbl');
  const fileMeta = root.querySelector('#lb-file-meta');
  const dlBtn = root.querySelector('#lb-download-btn');

  const applyTransform = () => {
    imgEl.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
    zoomLbl.textContent = `${Math.round(scale * 100)}%`;
    // Only trap touch gestures while zoomed (drag-pan); at 1:1 the stage
    // must let the page scroll vertically on phones.
    stage.style.touchAction = scale > 1 ? 'none' : 'pan-y';
  };

  const selectImage = (idx) => {
    activeIdx = (idx + gallery.length) % gallery.length;
    const f = gallery[activeIdx];
    scale = 1; tx = 0; ty = 0;
    if (f.width && f.height) { imgEl.width = f.width; imgEl.height = f.height; }
    else { imgEl.removeAttribute('width'); imgEl.removeAttribute('height'); }
    imgEl.src = f.url;
    dlBtn.href = f.url; dlBtn.dataset.dlName = f.name || ''; dlBtn.dataset.dlSize = f.size || '';
    applyTransform();
    const dims = f.width && f.height ? `${f.width} × ${f.height}px` : '';
    fileMeta.textContent = [f.format || 'High-Res', dims, formatBytes(f.size), `${activeIdx + 1}/${gallery.length}`].filter(Boolean).join(' • ');
    root.querySelectorAll('#lb-thumbs button').forEach((b) => b.classList.toggle('active', Number(b.dataset.idx) === activeIdx));
  };

  selectImage(0);

  root.querySelector('#lb-zoom-in')?.addEventListener('click', () => { scale = Math.min(4, scale + 0.35); applyTransform(); });
  root.querySelector('#lb-zoom-out')?.addEventListener('click', () => { scale = Math.max(0.5, scale - 0.35); if (scale <= 1) { tx = 0; ty = 0; } applyTransform(); });
  root.querySelector('#lb-reset')?.addEventListener('click', () => { scale = 1; tx = 0; ty = 0; applyTransform(); });
  root.querySelector('#lb-prev')?.addEventListener('click', () => selectImage(activeIdx - 1));
  root.querySelector('#lb-next')?.addEventListener('click', () => selectImage(activeIdx + 1));

  root.querySelectorAll('#lb-thumbs button').forEach((b) => {
    b.addEventListener('click', () => selectImage(Number(b.dataset.idx)));
  });

  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    scale = Math.max(0.6, Math.min(4, scale + (e.deltaY < 0 ? 0.2 : -0.2)));
    if (scale <= 1) { tx = 0; ty = 0; }
    applyTransform();
  }, { passive: false });

  stage.addEventListener('dblclick', () => {
    if (scale > 1.1) { scale = 1; tx = 0; ty = 0; } else { scale = 2.2; }
    applyTransform();
  });

  stage.addEventListener('pointerdown', (e) => {
    if (scale <= 1) return;
    dragging = true;
    startX = e.clientX - tx;
    startY = e.clientY - ty;
    stage.setPointerCapture(e.pointerId);
  });

  stage.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    tx = e.clientX - startX;
    ty = e.clientY - startY;
    applyTransform();
  });

  stage.addEventListener('pointerup', () => { dragging = false; });

  const onKey = (e) => {
    if (gallery.length > 1) {
      if (e.key === 'ArrowRight') selectImage(activeIdx + 1);
      if (e.key === 'ArrowLeft') selectImage(activeIdx - 1);
    }
    if (e.key === '+') { scale = Math.min(4, scale + 0.35); applyTransform(); }
    if (e.key === '-') { scale = Math.max(0.5, scale - 0.35); applyTransform(); }
  };
  window.addEventListener('keydown', onKey);

  root.querySelector('#lb-save-btn')?.addEventListener('click', () => {
    isSaved = libraryStore.toggleBookmark(item);
    root.querySelector('#lb-save-lbl').textContent = isSaved ? 'Saved' : 'Save';
    showToast(isSaved ? 'Saved to My Library' : 'Removed from Saved');
  });
  root.querySelector('#lb-share-btn')?.addEventListener('click', () => shareItem({ title: item.title }));
  root.querySelector('#lb-cite-btn')?.addEventListener('click', () => openCitationModal(item));

  // Non-English UI: auto-translate description (title stays original).
  const cleanupDescTranslate = bindDescriptionTranslate(root, {
    selector: '#lb-desc-text',
    identifier: item.identifier,
    text: item.description || ''
  });

  return () => {
    cleanupDescTranslate();
    window.removeEventListener('keydown', onKey);
  };
}
