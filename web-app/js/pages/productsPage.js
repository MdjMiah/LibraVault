/**
 * Shop pages: /products (grid) and /product/:id (detail + Buy now).
 * Demo catalogue from the data service; checkout via the payment service.
 * In demo mode no real money moves and delivery is simulated.
 */
import { escapeHtml, icon, getCoverPalette, getInitials } from '../utils/format.js?v=20261219t';
import { updatePageSeo } from '../utils/seo.js?v=20261219t';
import { showToast } from '../components/ui.js?v=20261219t';
import { authStore } from '../store/authStore.js?v=20261219t';
import { getSettings, listProducts, getProduct, isDemoMode, computeCouponDiscount } from '../services/dataService.js?v=20261219t';
import { pay } from '../services/paymentService.js?v=20261219t';
import { mountCouponField } from '../components/couponField.js?v=20261219t';
import { COMMERCE_CSS, heartButtonHtml, bindWishlistHearts, mountPriceAlert }
  from '../components/commerceWidgets.js?v=20261219t';

const inr = (n) => {
  const v = Number(n) || 0;
  return '₹' + v.toLocaleString('en-IN', { maximumFractionDigits: v % 1 ? 2 : 0 });
};

function settings() {
  try { return getSettings() || {}; } catch { return {}; }
}

function currentUser() {
  try { return authStore.currentUser(); } catch { return null; }
}

/** Payment mode badge from settings (demo | test | live, default demo). */
function modeBadgeHtml() {
  const raw = String(settings().razorpayMode || 'demo').toLowerCase();
  const label = raw === 'live' ? 'Live' : raw === 'test' ? 'Test' : 'Demo';
  const note = label === 'Live' ? 'Real payments are on' : `${label} payments — no real money is charged`;
  return `<span class="shop-mode shop-mode-${label.toLowerCase()}" title="${escapeHtml(note)}">${icon('lock', 12)} ${label} mode</span>`;
}

/** Normalise a product record whatever field names the service uses. */
function norm(p) {
  if (!p || typeof p !== 'object') return null;
  const price = Number(p.price ?? p.amount ?? p.priceRupees) || 0;
  const mrp = Number(p.mrp ?? p.compareAt ?? p.originalPrice ?? p.listPrice) || 0;
  return {
    id: String(p.id ?? p.slug ?? ''),
    name: String(p.name || p.title || 'Untitled product'),
    price,
    mrp: mrp > price ? mrp : 0,
    category: String(p.category || p.type || 'Shop'),
    desc: String(p.description || p.desc || p.details || ''),
    image: String(p.image || p.imageUrl || p.cover || ''),
    gradient: p.gradient || p.colors || p.coverGradient || null,
    emoji: String(p.emoji || ''),
    badge: String(p.badge || p.tag || ''),
    stock: p.stock === undefined || p.stock === null ? null : Number(p.stock),
    features: Array.isArray(p.features) ? p.features.map(String).filter(Boolean) : []
  };
}

/** Safe CSS background for a cover: validated gradient, else palette. */
function coverBg(product) {
  const g = product.gradient;
  const safeColor = (c) => /^#[0-9a-fA-F]{3,8}$/.test(String(c).trim()) ||
    /^rgba?\([\d\s.,%]+\)$/.test(String(c).trim());
  if (Array.isArray(g) && g.length >= 2 && g.every(safeColor)) {
    return `linear-gradient(150deg, ${g.join(', ')})`;
  }
  if (typeof g === 'string' && /gradient\(/.test(g) && /^[a-zA-Z0-9#(),.\s%+-]+$/.test(g)) {
    return g;
  }
  if (typeof g === 'string' && safeColor(g)) return g;
  const [c1, c2] = getCoverPalette(product.id || product.name);
  return `linear-gradient(150deg, ${c1}, ${c2})`;
}

const discountPct = (p) => (p.mrp > p.price && p.price > 0
  ? Math.round((1 - p.price / p.mrp) * 100) : 0);

const priceHtml = (p, big = false) => `
  <span class="shop-price${big ? ' big' : ''}">${inr(p.price)}</span>
  ${p.mrp ? `<span class="shop-mrp">${inr(p.mrp)}</span>` : ''}
  ${discountPct(p) ? `<span class="shop-off">${discountPct(p)}% off</span>` : ''}`;

const coverHtml = (p, cls = '') => `
  <div class="shop-cover ${cls}" style="background:${escapeHtml(coverBg(p))}">
    ${p.image ? `<img src="${escapeHtml(p.image)}" alt="" width="320" height="200" loading="lazy" decoding="async" onerror="this.remove()" />` : ''}
    <span class="shop-cover-mark" aria-hidden="true">${escapeHtml(p.emoji || getInitials(p.name))}</span>
    ${p.badge ? `<span class="shop-badge">${escapeHtml(p.badge)}</span>` : ''}
    ${discountPct(p) ? `<span class="shop-cover-off">-${discountPct(p)}%</span>` : ''}
  </div>`;

const SHOP_CSS = `
    .shop-wrap{max-width:1180px;margin:0 auto;padding:8px 4px 34px}
    .shop-hero{text-align:center;padding:32px 16px 6px}
    .shop-hero .eyebrow{color:var(--brand-gold);letter-spacing:.18em;text-transform:uppercase;font-size:.72rem;font-weight:700}
    .shop-hero h1{font-size:clamp(1.8rem,5vw,2.7rem);margin:10px 0 8px;color:var(--text-primary)}
    .shop-hero h1 em{font-style:normal;color:var(--brand-gold)}
    .shop-hero p{color:var(--text-secondary);max-width:640px;margin:0 auto;line-height:1.65}
    .shop-demo{max-width:640px;margin:16px auto 0;padding:11px 15px;border-radius:14px;text-align:left;
      border:1px dashed var(--brand-gold-border);background:var(--brand-gold-soft);
      color:var(--text-secondary);font-size:.88rem;line-height:1.55}
    .shop-demo b{color:var(--brand-gold)}
    .shop-filters{display:flex;flex-wrap:wrap;gap:9px;justify-content:center;margin:24px 0 20px}
    .shop-filter{min-height:44px;padding:0 18px;border-radius:999px;font-weight:700;font-size:.9rem;
      color:var(--text-secondary);border:1px solid var(--card-border);background:var(--pill-bg);
      transition:all var(--transition-fast)}
    .shop-filter:hover{border-color:var(--card-border-hover);color:var(--text-primary)}
    .shop-filter[aria-pressed="true"]{background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold),var(--brand-gold-deep));
      color:#0B0E16;border-color:transparent}
    .shop-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(250px,100%),1fr));gap:16px}
    .shop-card{display:flex;flex-direction:column;border-radius:19px;overflow:hidden;text-decoration:none;
      border:1px solid var(--card-border);background:linear-gradient(160deg,var(--card-top),var(--card-bottom));
      box-shadow:var(--card-shadow);transition:border-color .2s,transform .2s}
    .shop-card:hover{border-color:var(--card-border-hover);transform:translateY(-2px)}
    .shop-cover{position:relative;aspect-ratio:16/10;display:flex;align-items:center;justify-content:center;overflow:hidden}
    .shop-cover img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:center}
    .shop-cover:has(img) .shop-cover-mark{visibility:hidden}
    .shop-cover-mark{font-family:var(--font-editorial);font-size:2.6rem;font-weight:700;color:rgba(255,244,214,.92);
      text-shadow:0 4px 22px rgba(0,0,0,.45);line-height:1}
    .shop-badge{position:absolute;top:11px;left:11px;font-size:.66rem;font-weight:800;letter-spacing:.06em;
      text-transform:uppercase;color:#0B0E16;background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold));
      border-radius:999px;padding:3px 10px}
    .shop-cover-off{position:absolute;top:11px;right:11px;font-size:.72rem;font-weight:800;color:#fff;
      background:var(--brand-emerald);border-radius:999px;padding:3px 9px}
    .shop-card-body{display:flex;flex-direction:column;gap:5px;padding:16px;flex:1}
    .shop-cat{font-size:.7rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--brand-gold)}
    .shop-name{margin:0;font-size:1.02rem;color:var(--text-primary);line-height:1.4}
    .shop-desc{margin:0;color:var(--text-secondary);font-size:.89rem;line-height:1.55;
      display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
    .shop-card-foot{margin-top:auto;padding-top:10px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    .shop-price{font-size:1.14rem;font-weight:800;color:var(--text-primary)}
    .shop-price.big{font-size:1.9rem}
    .shop-mrp{color:var(--text-muted);text-decoration:line-through;font-size:.92rem}
    .shop-off{color:var(--brand-emerald);font-weight:800;font-size:.85rem}
    .shop-view{margin-left:auto;display:inline-flex;align-items:center;gap:3px;color:var(--brand-gold);
      font-weight:700;font-size:.87rem}
    .shop-skel{aspect-ratio:4/5;min-height:230px;border-radius:19px}
    .shop-empty{max-width:560px;margin:26px auto;padding:30px 24px;text-align:center;border-radius:19px;
      border:1px dashed var(--card-border);color:var(--text-secondary);line-height:1.65}
    .shop-empty h2{color:var(--text-primary);margin:0 0 8px;font-size:1.2rem}
    .shop-empty .row{display:flex;gap:9px;flex-wrap:wrap;justify-content:center;margin-top:18px}
    .shop-mode{display:inline-flex;align-items:center;gap:5px;font-size:.72rem;font-weight:800;
      letter-spacing:.05em;text-transform:uppercase;border-radius:999px;padding:4px 11px;
      border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft);color:var(--brand-gold)}
    .shop-mode-live{border-color:var(--brand-emerald);color:var(--brand-emerald);background:transparent}
    .shop-foot{text-align:center;color:var(--text-muted);margin:32px auto 6px;font-size:.92rem;line-height:1.7}
    .shop-foot a{color:var(--brand-gold);font-weight:700}
    .shop-back{display:inline-flex;align-items:center;gap:5px;min-height:44px;color:var(--brand-gold);
      font-weight:700;font-size:.92rem}
    .shop-detail{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:26px;margin-top:14px;align-items:start}
    .shop-detail-cover{border-radius:22px;aspect-ratio:4/3;border:1px solid var(--card-border);box-shadow:var(--card-shadow)}
    .shop-detail-cover .shop-cover-mark{font-size:4.4rem}
    .shop-detail-info{padding:24px;border-radius:20px;border:1px solid var(--card-border);
      background:linear-gradient(160deg,var(--card-top),var(--card-bottom));box-shadow:var(--card-shadow)}
    .shop-detail-info h1{margin:6px 0 10px;font-size:clamp(1.45rem,3.6vw,2rem);color:var(--text-primary);line-height:1.25}
    .shop-detail-desc{color:var(--text-secondary);line-height:1.7;margin:0 0 16px}
    .shop-detail-price{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 6px}
    .shop-tax{color:var(--text-muted);font-size:.84rem;margin:0 0 18px}
    .shop-features{list-style:none;margin:0 0 20px;padding:0;display:grid;gap:9px}
    .shop-features li{display:flex;gap:9px;align-items:flex-start;color:var(--text-secondary);font-size:.93rem;line-height:1.5}
    .shop-features .ic{flex:0 0 auto;margin-top:2px;color:var(--brand-emerald);display:inline-flex}
    .shop-stock{font-size:.88rem;font-weight:700;margin:0 0 16px;color:var(--brand-emerald)}
    .shop-stock.out{color:var(--brand-crimson)}
    .shop-buy-row{display:flex;gap:10px;flex-wrap:wrap;align-items:stretch}
    .shop-qty{display:inline-flex;align-items:center;gap:2px;border:1px solid var(--card-border);
      border-radius:999px;padding:3px;background:var(--pill-bg)}
    .shop-qty button{width:42px;height:42px;border-radius:50%;font-size:1.15rem;font-weight:800;color:var(--text-primary)}
    .shop-qty button:disabled{opacity:.4;cursor:not-allowed}
    .shop-qty output{min-width:30px;text-align:center;font-weight:800;color:var(--text-primary)}
    .shop-buy{flex:1 1 180px}
    .shop-buy:disabled{opacity:.6;cursor:not-allowed;transform:none}
    .shop-mode-row{display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin-top:13px;
      color:var(--text-muted);font-size:.84rem;line-height:1.5}
    .shop-error{display:none;margin-top:14px;padding:11px 14px;border-radius:12px;font-size:.88rem;line-height:1.55;
      border:1px solid var(--brand-crimson);color:var(--brand-crimson)}
    .shop-error.show{display:block}
    .shop-success{text-align:center;padding:12px 4px 4px}
    .shop-success .tick{width:62px;height:62px;margin:0 auto 14px;border-radius:50%;display:flex;align-items:center;
      justify-content:center;color:var(--brand-gold);background:var(--brand-gold-soft);border:1px solid var(--brand-gold-border)}
    .shop-success h2{color:var(--text-primary);margin:0 0 8px;font-size:1.3rem}
    .shop-success p{color:var(--text-secondary);line-height:1.65;margin:0 auto 8px;max-width:440px}
    .shop-success .pid{color:var(--text-muted);font-size:.86rem}
    .shop-success .row{display:flex;gap:9px;flex-wrap:wrap;justify-content:center;margin-top:18px}
    @media (max-width:820px){.shop-detail{grid-template-columns:minmax(0,1fr)}}
    @media (max-width:430px){
      .shop-grid{grid-template-columns:repeat(auto-fill,minmax(min(158px,100%),1fr));gap:12px}
      .shop-card-body{padding:13px}
      .shop-detail-info{padding:19px}
      .shop-view{display:none}
    }
`;

async function demoNote(root, pageKey) {
  try {
    if (!(await isDemoMode())) return;
    if (!root.querySelector(`[data-lv-page="${pageKey}"]`)) return;
    const slot = root.querySelector('[data-shop-demo]');
    if (slot) {
      slot.innerHTML = `<div class="shop-demo"><b>Demo shop:</b> this is a preview catalogue — checkout works end to end, but no real money is charged and delivery is simulated.</div>`;
    }
  } catch { /* note is optional */ }
}

export function renderProductsPage({ root }) {
  updatePageSeo({
    title: 'Shop | LibraVault',
    description: 'The LibraVault shop — reading gear, bundles and supporter goodies that help keep the open archive free for everyone.'
  });

  root.innerHTML = `
  <style>${SHOP_CSS}${COMMERCE_CSS}</style>
  <div class="shop-wrap" data-lv-page="products">
    <section class="shop-hero fade-in-up">
      <div class="eyebrow">LibraVault Shop</div>
      <h1>Goodies for <em>vault keepers</em></h1>
      <p>Reading gear and supporter bundles — every purchase helps keep books, audiobooks and cinema free for the next reader.</p>
      <div data-shop-demo></div>
    </section>
    <div data-shop-main>
      <div class="shop-grid" style="margin-top:26px" aria-hidden="true">
        <div class="skeleton shop-skel"></div><div class="skeleton shop-skel"></div>
        <div class="skeleton shop-skel"></div><div class="skeleton shop-skel"></div>
      </div>
      <p class="sr-only" role="status">Loading products…</p>
    </div>
    <p class="shop-foot">
      Tap the heart to wishlist a product, then track it in
      <a href="/wishlist" data-nav>your wishlist</a> with price-drop alerts.<br/>
      Prefer to give directly? <a href="/donate" data-nav>Donate</a> or
      <a href="/pro" data-nav>go Pro</a> for instant, ad-free downloads.
    </p>
  </div>`;

  const alive = () => !!root.querySelector('[data-lv-page="products"]');
  const main = root.querySelector('[data-shop-main]');
  demoNote(root, 'products');

  (async () => {
    let products = [];
    try {
      const list = await listProducts();
      products = (Array.isArray(list) ? list : []).map(norm).filter((p) => p && p.id);
    } catch {
      if (!alive()) return;
      main.innerHTML = `
        <div class="shop-empty">
          <h2>The shop couldn't load</h2>
          <p>Something went wrong fetching the catalogue. The archive itself is unaffected.</p>
          <div class="row">
            <button type="button" class="btn-gold" data-shop-retry>Try again</button>
            <a class="btn-glass" href="/" data-nav>Explore the archive</a>
          </div>
        </div>`;
      main.querySelector('[data-shop-retry]')?.addEventListener('click', () => renderProductsPage({ root }));
      return;
    }
    if (!alive()) return;

    if (!products.length) {
      main.innerHTML = `
        <div class="shop-empty">
          <h2>The shelves are being stocked</h2>
          <p>No products are listed yet — check back soon. Meanwhile, the whole archive is open and free.</p>
          <div class="row">
            <a class="btn-gold" href="/" data-nav>Explore the archive</a>
            <a class="btn-glass" href="/donate" data-nav>Support with a donation</a>
          </div>
        </div>`;
      return;
    }

    const categories = [...new Set(products.map((p) => p.category).filter(Boolean))];
    let filter = 'All';

    const cardHtml = (p) => `
      <article class="shop-card" style="position:relative">
        ${heartButtonHtml(p, currentUser())}
        <a href="/product/${encodeURIComponent(p.id)}" data-nav
           aria-label="${escapeHtml(p.name)} — ${inr(p.price)}" style="text-decoration:none;display:block">
          ${coverHtml(p)}
        </a>
        <div class="shop-card-body">
          <span class="shop-cat">${escapeHtml(p.category)}</span>
          <h2 class="shop-name"><a href="/product/${encodeURIComponent(p.id)}" data-nav
            style="color:inherit;text-decoration:none">${escapeHtml(p.name)}</a></h2>
          ${p.desc ? `<p class="shop-desc">${escapeHtml(p.desc)}</p>` : ''}
          <div class="shop-card-foot">
            ${priceHtml(p)}
            <a class="shop-view" href="/product/${encodeURIComponent(p.id)}" data-nav
               style="text-decoration:none">View ${icon('chevronRight', 14)}</a>
          </div>
        </div>
      </article>`;

    function render() {
      const shown = filter === 'All' ? products : products.filter((p) => p.category === filter);
      main.innerHTML = `
        ${categories.length > 1 ? `
        <div class="shop-filters" role="group" aria-label="Filter by category">
          ${['All', ...categories].map((c) => `
            <button type="button" class="shop-filter" data-cat="${escapeHtml(c)}"
              aria-pressed="${c === filter}">${escapeHtml(c === 'All' ? c : c.charAt(0).toUpperCase() + c.slice(1))}</button>`).join('')}
        </div>` : '<div style="height:26px"></div>'}
        ${shown.length
          ? `<div class="shop-grid">${shown.map(cardHtml).join('')}</div>`
          : `<div class="shop-empty"><h2>Nothing here yet</h2>
               <p>No products in this category right now.</p>
               <div class="row"><button type="button" class="btn-gold" data-shop-all>Show everything</button></div>
             </div>`}`;
      main.querySelectorAll('[data-cat]').forEach((btn) => {
        btn.addEventListener('click', () => { filter = btn.dataset.cat; render(); });
      });
      main.querySelector('[data-shop-all]')?.addEventListener('click', () => { filter = 'All'; render(); });
      const byId = new Map(products.map((p) => [String(p.id), p]));
      bindWishlistHearts(main, (id) => byId.get(String(id)), { user: currentUser() });
    }

    render();
  })();
}

export function renderProductDetailPage({ root, params }) {
  const id = String(params?.id || '');
  updatePageSeo({
    title: 'Product | LibraVault Shop',
    description: 'Product details from the LibraVault shop — every purchase helps keep the open archive free.'
  });

  root.innerHTML = `
  <style>${SHOP_CSS}${COMMERCE_CSS}</style>
  <div class="shop-wrap" data-lv-page="product">
    <a class="shop-back" href="/products" data-nav>${icon('back', 16)} Back to shop</a>
    <div data-shop-detail>
      <div class="shop-detail" aria-hidden="true">
        <div class="skeleton" style="aspect-ratio:4/3;border-radius:22px"></div>
        <div class="skeleton" style="min-height:320px;border-radius:20px"></div>
      </div>
      <p class="sr-only" role="status">Loading product…</p>
    </div>
    <p class="shop-foot">
      <a href="/products" data-nav>All products</a> · <a href="/wishlist" data-nav>My wishlist</a> ·
      <a href="/donate" data-nav>Donate</a> ·
      <a href="/pro" data-nav>Go Pro</a> · <a href="/" data-nav>Explore the archive</a>
    </p>
  </div>`;

  const alive = () => !!root.querySelector('[data-lv-page="product"]');
  const slot = root.querySelector('[data-shop-detail]');

  const missingHtml = (heading, text) => `
    <div class="shop-empty">
      <h2>${escapeHtml(heading)}</h2>
      <p>${escapeHtml(text)}</p>
      <div class="row">
        <a class="btn-gold" href="/products" data-nav>Back to the shop</a>
        <a class="btn-glass" href="/" data-nav>Explore the archive</a>
      </div>
    </div>`;

  (async () => {
    let product = null;
    try {
      product = norm(await getProduct(id));
    } catch { product = null; }
    if (!alive()) return;

    if (!product || !product.id) {
      updatePageSeo({
        title: 'Product not found | LibraVault Shop',
        description: 'This product is no longer listed in the LibraVault shop. Browse the full catalogue instead.'
      });
      slot.innerHTML = missingHtml(
        'This product wandered off',
        'It may have sold out or been unlisted. The rest of the shop is still open — and the archive is always free.'
      );
      return;
    }

    updatePageSeo({
      title: `${product.name} | LibraVault Shop`,
      description: product.desc
        ? product.desc.slice(0, 155)
        : `${product.name} — ${inr(product.price)} in the LibraVault shop.`
    });

    const user = currentUser();
    const soldOut = product.stock !== null && product.stock <= 0;
    const maxQty = product.stock !== null && product.stock > 0 ? Math.min(product.stock, 10) : 10;
    let qty = 1;
    let busy = false;

    slot.innerHTML = `
      <div class="shop-detail">
        ${coverHtml(product, 'shop-detail-cover')}
        <section class="shop-detail-info" aria-labelledby="shop-p-name">
          <span class="shop-cat">${escapeHtml(product.category)}</span>
          <h1 id="shop-p-name">${escapeHtml(product.name)}</h1>
          ${product.desc ? `<p class="shop-detail-desc">${escapeHtml(product.desc)}</p>` : ''}
          <div class="shop-detail-price">${priceHtml(product, true)}</div>
          <p class="shop-tax">Inclusive of all taxes${discountPct(product) ? ` · you save ${inr(product.mrp - product.price)}` : ''}</p>
          ${product.features.length ? `
          <ul class="shop-features">
            ${product.features.map((f) => `<li><span class="ic">${icon('check', 16)}</span>${escapeHtml(f)}</li>`).join('')}
          </ul>` : ''}
          ${product.stock !== null
            ? `<p class="shop-stock${soldOut ? ' out' : ''}">${soldOut ? 'Out of stock' : product.stock <= 5 ? `Only ${product.stock} left` : 'In stock'}</p>`
            : ''}
          <div data-shop-buy-zone>
            ${soldOut ? '' : '<div data-shop-coupon></div>'}
            <div class="shop-buy-row">
              <div class="shop-qty" role="group" aria-label="Quantity">
                <button type="button" data-qty="-1" aria-label="Decrease quantity" disabled>−</button>
                <output data-qty-out aria-live="polite">1</output>
                <button type="button" data-qty="1" aria-label="Increase quantity" ${soldOut || maxQty <= 1 ? 'disabled' : ''}>+</button>
              </div>
              <button type="button" class="btn-gold shop-buy" data-shop-buy ${soldOut ? 'disabled' : ''}></button>
              ${heartButtonHtml(product, user, { inline: true })}
            </div>
            <div class="shop-mode-row">${modeBadgeHtml()}
              <span>${soldOut ? 'Join the waitlist by donating — restocks follow demand.' : 'Secure checkout. Demo orders are delivered instantly on this device.'}</span>
            </div>
            <div class="shop-error" data-shop-error role="alert"></div>
          </div>
          <div data-shop-price-alert></div>
        </section>
      </div>`;
    bindWishlistHearts(slot, () => product, { user });
    mountPriceAlert(slot.querySelector('[data-shop-price-alert]'), product, { user });

    const buyBtn = slot.querySelector('[data-shop-buy]');
    const qtyOut = slot.querySelector('[data-qty-out]');
    const errorEl = slot.querySelector('[data-shop-error]');
    const minusBtn = slot.querySelector('[data-qty="-1"]');
    const plusBtn = slot.querySelector('[data-qty="1"]');

    const couponField = soldOut ? null : mountCouponField(
      slot.querySelector('[data-shop-coupon]'), {
        getAmount: () => product.price * qty,
        onChange: () => renderBuy()
      });
    const discountedTotal = (amount) => {
      const state = couponField?.state();
      return state ? computeCouponDiscount(state.coupon, amount).total : amount;
    };

    function renderBuy() {
      qtyOut.textContent = String(qty);
      minusBtn.disabled = busy || qty <= 1;
      plusBtn.disabled = busy || soldOut || qty >= maxQty;
      if (!busy) {
        const subtotal = product.price * qty;
        const total = discountedTotal(subtotal);
        buyBtn.innerHTML = soldOut
          ? 'Out of stock'
          : `${icon('lock', 16)} Buy now — ${inr(total)}` +
            (total < subtotal ? ` <s style="opacity:.65;font-weight:600">${inr(subtotal)}</s>` : '');
      }
    }

    slot.querySelectorAll('[data-qty]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (busy) return;
        qty = Math.max(1, Math.min(maxQty, qty + Number(btn.dataset.qty)));
        renderBuy();
        couponField?.refresh();
      });
    });
    renderBuy();

    buyBtn.addEventListener('click', async () => {
      if (busy || soldOut) return;
      busy = true;
      errorEl.classList.remove('show');
      buyBtn.disabled = true;
      buyBtn.textContent = 'Opening secure checkout…';
      renderBuy();
      try {
        const total = product.price * qty;
        const result = await pay({
          amountRupees: total, // original; coupon discount applied inside pay()
          name: product.name,
          description: `${product.name} × ${qty} — LibraVault Shop`,
          email: user?.email || '',
          type: 'product',
          couponCode: couponField?.code() || ''
        });
        if (!result || result.ok === false) {
          throw new Error(result?.error || result?.message || 'Payment was not completed. You have not been charged — please try again.');
        }
        const paidTotal = result.amount ?? total;
        if (!alive()) return;
        busy = false;
        const zone = slot.querySelector('[data-shop-buy-zone]');
        zone.innerHTML = `
          <div class="shop-success">
            <div class="tick">${icon('check', 30)}</div>
            <h2>Order confirmed!</h2>
            <p><b>${escapeHtml(product.name)}</b> × ${qty} — ${inr(paidTotal)}${result.couponCode && result.discount > 0 ? ` (coupon <b>${escapeHtml(result.couponCode)}</b> saved you ${inr(result.discount)})` : ''}.
            ${result.mode === 'demo' || String(settings().razorpayMode || 'demo').toLowerCase() !== 'live'
              ? 'This is a demo order: no real money was charged and delivery is simulated — in the live shop your order would be dispatched and tracked here.'
              : 'Your order is being prepared; delivery details will follow by email.'}</p>
            ${result.paymentId ? `<p class="pid">Payment ID: ${escapeHtml(result.paymentId)}</p>` : ''}
            <div class="row">
              <a class="btn-gold" href="/products" data-nav>Continue shopping</a>
              <a class="btn-glass" href="${user ? '/dashboard' : '/'}" data-nav>${user ? 'My dashboard' : 'Explore the archive'}</a>
            </div>
          </div>`;
        showToast('Order confirmed — thank you!');
      } catch (err) {
        busy = false;
        if (!alive()) return;
        buyBtn.disabled = false;
        renderBuy();
        errorEl.textContent = err?.message || 'Something went wrong during checkout. You have not been charged — please try again.';
        errorEl.classList.add('show');
      }
    });
  })();
}
