/**
 * Admin tab: comments — moderation UI lives in
 * js/components/commentSection.js; this module is its admin-shell adapter.
 */
import { adminCommentsTabHtml, bindAdminCommentsTab } from '../../components/commentSection.js?v=20261219k';

export function view() {
  return adminCommentsTabHtml();
}

export function bind(ctx) {
  bindAdminCommentsTab(ctx.panel, { confirmBox: ctx.confirmBox, rerender: ctx.renderPanel });
}
