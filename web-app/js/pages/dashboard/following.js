/** Dashboard section: Authors you follow. */
import { icon } from '../../utils/format.js?v=20261219k';
import { followingListHtml, bindFollowingList } from '../../components/followButton.js?v=20261219k';

export function render() {
  return `
    <section class="dash-section" id="dash-following">
      <h2><span class="ic">${icon('users', 20)}</span>Authors you follow</h2>
      <p class="sub">New-book alerts for followed authors — check archive.org for fresh uploads, or send a demo alert to test notifications on this device.</p>
      ${followingListHtml()}
    </section>`;
}
export function bind(root, { reloadSection }) {
  bindFollowingList(root, { rerender: reloadSection });
}
