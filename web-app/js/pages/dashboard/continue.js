/** Dashboard section: Continue where you left off (+ resume, watch/listen later). */
import { icon, formatTimecode } from '../../utils/format.js?v=20261219k';
import { itemCard, sectionBlock, fmtDate } from './shared.js?v=20261219k';

export function render({ st }) {
  const continueItems = st.history.slice(0, 6)
    .map((h) => itemCard(h, h.progressNote || `Last opened ${fmtDate(h.updatedAt)}`)).join('');
  const resumeEntries = Object.entries(st.audioResume || {})
    .sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0)).slice(0, 6);
  const resumeHtml = resumeEntries.map(([id, r]) => {
    const known = [...st.history, ...st.bookmarks].find((x) => x.identifier === id);
    const item = known || { identifier: id, title: id, mediatype: 'audio' };
    return itemCard(item, `Resume track ${(r.trackIndex || 0) + 1} at ${formatTimecode(r.timeSec || 0)}`);
  }).join('');
  const laterItems = st.watchLater.slice(0, 6).map((w) => itemCard(w)).join('');
  return `
    ${sectionBlock(icon('clock', 20), 'Continue where you left off',
      'Your most recently opened books, audio and films.', continueItems,
      'Nothing here yet. Open a <a href="/books" data-nav>book</a>, <a href="/audio" data-nav>audiobook</a> or <a href="/video" data-nav>film</a> and it will appear here.',
      'dash-continue')}
    ${resumeHtml ? sectionBlock(icon('audio', 20), 'Continue listening',
      'Audiobooks with a saved resume position.', resumeHtml, '', 'dash-resume') : ''}
    ${sectionBlock(icon('play', 20), 'Watch / Listen Later', 'Your queue for later.', laterItems,
      'Your later queue is empty. Add films and audiobooks from their pages.', 'dash-later')}`;
}
