/** Dashboard section: Wishlist, quiz & gifts. */
import { icon } from '../../utils/format.js?v=20261219k';
import { listWishlist, listPriceAlerts, bestQuizToday }
  from '../../services/commerceService.js?v=20261219k';

export function render({ user }) {
  const wish = listWishlist(user.id);
  const alerts = listPriceAlerts(user.email || '');
  const best = bestQuizToday(user.id);
  const sub = `${wish.length} wishlisted product${wish.length === 1 ? '' : 's'}` +
    ` · ${alerts.length} price alert${alerts.length === 1 ? '' : 's'}` +
    (best ? ` · today's quiz best <b>${best.points} pts</b>` : ' · today’s quiz not played yet');
  return `
    <section class="dash-section" id="dash-wishlist">
      <h2><span class="ic">${icon('heart', 20)}</span>Wishlist, quiz &amp; gifts</h2>
      <p class="sub">${sub}</p>
      <div class="dash-shortcuts">
        <a class="dash-btn gold" href="/wishlist" data-nav>${icon('heart', 15)} My wishlist</a>
        <a class="dash-btn" href="/quiz" data-nav>${icon('trophy', 15)} Daily quiz</a>
        <a class="dash-btn" href="/redeem" data-nav>${icon('gift', 15)} Gift Pro / redeem</a>
        <a class="dash-btn" href="/products" data-nav>${icon('bookmark', 15)} Shop</a>
      </div>
    </section>`;
}
