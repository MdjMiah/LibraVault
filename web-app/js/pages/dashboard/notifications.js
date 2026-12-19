/** Dashboard section: Notifications. */
import { icon } from '../../utils/format.js?v=20261219j';
import { notificationCardHtml, bindNotificationCard } from '../../components/notificationCard.js?v=20261219j';

export function render() {
  return `
    <section class="dash-section" id="dash-notifications">
      <h2><span class="ic">${icon('bell', 20)}</span>Notifications</h2>
      <p class="sub">Announcements and streak nudges as browser notifications on this device.</p>
      ${notificationCardHtml()}
    </section>`;
}
export function bind(root) { bindNotificationCard(root); }
