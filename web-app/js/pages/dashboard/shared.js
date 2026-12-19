/** Shared helpers for user-dashboard section modules (js/pages/dashboard/*). */
import { escapeHtml } from '../../utils/format.js?v=20261219l';
import { getItemRoute } from '../../components/ui.js?v=20261219l';

export const fmtDate = (ts) => ts
  ? new Date(ts).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
  : '—';

export const typeLabel = (mt) => ({
  texts: 'Book', audio: 'Audio', etree: 'Audio',
  movies: 'Film', video: 'Video', image: 'Image'
}[String(mt || '').toLowerCase()] || 'Item');

export function itemCard(item, extra = '') {
  const thumb = item.thumbnail ||
    `https://archive.org/services/img/${encodeURIComponent(item.identifier)}`;
  return `
    <a class="dash-item" href="${getItemRoute(item)}" data-nav>
      <img src="${escapeHtml(thumb)}" alt="" loading="lazy" decoding="async"
        onerror="this.style.visibility='hidden'" />
      <span>
        <span class="t">${escapeHtml(item.title || item.identifier)}</span>
        <span class="m">${typeLabel(item.mediatype)} • ${escapeHtml(item.creator || 'Internet Archive')}${item.year ? ` • ${escapeHtml(item.year)}` : ''}${extra ? `<br/>${escapeHtml(extra)}` : ''}</span>
      </span>
    </a>`;
}

/** Standard section block: heading + sub + grid of cards (or empty state). */
export function sectionBlock(iconHtml, title, sub, itemsHtml, emptyHtml, id = '') {
  return `
    <section class="dash-section"${id ? ` id="${id}"` : ''}>
      <h2><span class="ic">${iconHtml}</span>${title}</h2>
      <p class="sub">${sub}</p>
      ${itemsHtml ? `<div class="dash-grid">${itemsHtml}</div>` : `<div class="dash-empty">${emptyHtml}</div>`}
    </section>`;
}
