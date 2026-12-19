/** Dashboard section: Bookmarks. */
import { icon } from '../../utils/format.js?v=20261219k';
import { itemCard, sectionBlock } from './shared.js?v=20261219k';

export function render({ st }) {
  const items = st.bookmarks.slice(0, 6).map((b) => itemCard(b)).join('');
  return `
    ${sectionBlock(icon('bookmark', 20), 'Bookmarks', 'Saved to your library in this browser.', items,
      'No bookmarks yet. Tap the bookmark button on any item to save it here.', 'dash-bookmarks')}
    <div class="dash-shortcuts" style="margin-top:18px">
      <a class="dash-btn gold" href="/library" data-nav>${icon('bookmark', 15)} Open My Library</a>
      <a class="dash-btn" href="/collections" data-nav>${icon('files', 15)} Collections</a>
      <a class="dash-btn" href="/offline" data-nav>${icon('download', 15)} Offline downloads</a>
    </div>`;
}
