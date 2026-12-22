/** Dashboard section: Wishlist, quiz & gifts. */
import { icon, escapeHtml } from '../../utils/format.js?v=20261222c';
import { listWishlist, listPriceAlerts, bestQuizToday }
  from '../../services/commerceService.js?v=20261222c';

/* Scoped polish: 44px targets at every width (the shared .dash-btn only
   gets min-height under 560px), shortcut buttons share the row evenly
   on phones, and wishlist cards never overflow on long product names. */
const WISHLIST_CSS = `
#dash-wishlist .dash-btn{min-height:44px}
#dash-wishlist a:focus-visible{outline:2px solid var(--brand-gold);outline-offset:2px}
#dash-wishlist .dash-item{min-width:0}
#dash-wishlist .dash-item>span{min-width:0}
#dash-wishlist .wish-emoji{flex:0 0 52px;width:52px;height:72px;border-radius:9px;
  display:flex;align-items:center;justify-content:center;font-size:1.7rem;
  background:var(--bg-surface-high)}
#dash-wishlist .wish-thumb{flex:0 0 52px;width:52px;height:72px;border-radius:9px;object-fit:contain;object-position:center;background:linear-gradient(160deg,var(--bg-surface-high),var(--bg-surface-low))}
#dash-wishlist .wish-price{color:var(--brand-gold);font-weight:800}
#dash-wishlist .wish-mrp{color:var(--text-muted);text-decoration:line-through;font-weight:600}
#dash-wishlist .wish-off{color:var(--brand-emerald,var(--brand-gold));font-weight:800}
#dash-wishlist h3{margin:20px 0 10px;font-size:1rem;color:var(--text-primary)}
@media (max-width:560px){
  #dash-wishlist .dash-shortcuts .dash-btn{flex:1 1 42%;justify-content:center;text-align:center}
}`;

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

function wishCard(w) {
  const price = Number(w.price) || 0;
  const mrp = Number(w.mrp) || 0;
  const off = mrp > price && price > 0 ? Math.round((1 - price / mrp) * 100) : 0;
  const thumb = w.image
    ? `<img class="wish-thumb" src="${escapeHtml(w.image)}" alt="" width="52" height="72" loading="lazy" decoding="async" onerror="this.style.visibility='hidden'" />`
    : `<span class="wish-emoji" aria-hidden="true">${escapeHtml(w.emoji || '🎁')}</span>`;
  return `
    <a class="dash-item" href="/product/${encodeURIComponent(w.id)}" data-nav>
      ${thumb}
      <span>
        <span class="t">${escapeHtml(w.name || 'Untitled product')}</span>
        <span class="m">${escapeHtml(w.category || 'Shop')}${price
          ? `<br/><span class="wish-price">${inr(price)}</span>${off
            ? ` <span class="wish-mrp">${inr(mrp)}</span> <span class="wish-off">${off}% off</span>` : ''}`
          : ''}</span>
      </span>
    </a>`;
}

function alertRow(a) {
  const status = a.status === 'triggered'
    ? '🔔 Price dropped — check the shop'
    : `Alert me below ${inr(a.targetPrice)}`;
  return `
    <a class="dash-item" href="/wishlist" data-nav>
      <span>
        <span class="t">${escapeHtml(a.productName || 'Product')}</span>
        <span class="m">${escapeHtml(status)}</span>
      </span>
    </a>`;
}

export function render({ user }) {
  const wish = listWishlist(user.id);
  const alerts = listPriceAlerts(user.email || '');
  const best = bestQuizToday(user.id);
  const sub = `${wish.length} wishlisted product${wish.length === 1 ? '' : 's'}` +
    ` · ${alerts.length} price alert${alerts.length === 1 ? '' : 's'}` +
    (best ? ` · today's quiz best <b>${best.points} pts</b>` : ' · today’s quiz not played yet');
  return `
    <section class="dash-section" id="dash-wishlist">
      <style>${WISHLIST_CSS}</style>
      <h2><span class="ic">${icon('heart', 20)}</span>Wishlist, quiz &amp; gifts</h2>
      <p class="sub">${sub}</p>
      <div class="dash-shortcuts">
        <a class="dash-btn gold" href="/wishlist" data-nav>${icon('heart', 15)} My wishlist</a>
        <a class="dash-btn" href="/quiz" data-nav>${icon('trophy', 15)} Daily quiz</a>
        <a class="dash-btn" href="/redeem" data-nav>${icon('gift', 15)} Gift Pro / redeem</a>
        <a class="dash-btn" href="/products" data-nav>${icon('bookmark', 15)} Shop</a>
      </div>
      ${wish.length ? `
      <h3>On your wishlist</h3>
      <div class="dash-grid">${wish.slice(0, 6).map(wishCard).join('')}</div>
      ${wish.length > 6
        ? `<p style="margin:12px 0 0"><a href="/wishlist" data-nav
            style="color:var(--brand-gold);font-weight:700">View all ${wish.length} wishlisted products →</a></p>`
        : ''}` : `
      <div class="dash-empty" style="margin-top:16px">Nothing wishlisted yet. Tap the
        <b>heart</b> on any product in the <a href="/products" data-nav>shop</a> and it
        will wait for you here.</div>`}
      ${alerts.length ? `
      <h3>Price alerts</h3>
      <div class="dash-grid">${alerts.slice(0, 4).map(alertRow).join('')}</div>` : ''}
    </section>`;
}
