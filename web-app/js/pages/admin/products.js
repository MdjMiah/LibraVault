/**
 * Admin tab: products — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 */
import { esc, icon, money, num, idOf } from './shared.js';
import { showToast } from '../../components/ui.js?v=20261219i';
import { listProducts, saveProduct, deleteProduct } from '../../services/dataService.js?v=20261219i';

function productForm(state, p = {}) {
  const editing = !!state.editingProductId;
  return `<form class="adm-form" id="adm-product-form">
    <div class="adm-field"><label for="pf-title">Title *</label>
      <input id="pf-title" required maxlength="140" placeholder="e.g. LibraVault Pro — Lifetime"
        value="${esc(p.title || '')}" /></div>
    <div class="adm-field"><label for="pf-cat">Category</label>
      <input id="pf-cat" maxlength="60" placeholder="e.g. Membership, E-book, Course"
        value="${esc(p.category || '')}" /></div>
    <div class="adm-field full"><label for="pf-desc">Description</label>
      <textarea id="pf-desc" maxlength="1200" placeholder="What the buyer gets…">${esc(p.desc ?? p.description ?? '')}</textarea></div>
    <div class="adm-field"><label for="pf-price">Price (₹) *</label>
      <input id="pf-price" type="number" min="0" step="1" required placeholder="499" value="${esc(p.price ?? '')}" /></div>
    <div class="adm-field"><label for="pf-mrp">MRP / strike price (₹)</label>
      <input id="pf-mrp" type="number" min="0" step="1" placeholder="999" value="${esc(p.mrp ?? '')}" />
      <div class="hint">Optional — shown crossed out next to the price.</div></div>
    <div class="adm-form-actions full">
      <button type="submit" class="adm-btn gold">${editing ? 'Save changes' : 'Add product'}</button>
      ${editing ? '<button type="button" class="adm-btn" id="pf-cancel">Cancel editing</button>' : ''}
    </div></form>`;
}

export function view(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  const editing = state.products.find((p) => idOf(p) === state.editingProductId) || {};
  const list = state.products.length ? `<div class="adm-table-wrap"><table class="adm-table">
    <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Actions</th></tr></thead>
    <tbody>${state.products.map((p) => `<tr>
      <td data-label="Product"><span class="cell"><b>${esc(p.title || 'Untitled')}</b>
        ${(p.desc ?? p.description) ? `<br/>${esc(String(p.desc ?? p.description).slice(0, 110))}` : ''}</span></td>
      <td data-label="Category"><span class="cell">${esc(p.category || '—')}</span></td>
      <td data-label="Price"><span class="cell"><b>${money(p.price)}</b>
        ${num(p.mrp) > num(p.price) ? `<br/><s>${money(p.mrp)}</s>` : ''}</span></td>
      <td data-label="Actions"><span class="cell">
        <button type="button" class="adm-mini" data-product-edit="${esc(idOf(p))}">Edit</button>
        <button type="button" class="adm-mini danger" data-product-del="${esc(idOf(p))}">Delete</button>
      </span></td></tr>`).join('')}</tbody></table></div>`
    : `<div class="adm-empty"><b>No products yet.</b><br/>Add your first product with the form above —
       it will appear in the shop for visitors.</div>`;
  return `${demoBanner()}${errorBanner()}
  <section class="adm-card"><h2><span class="ic">${icon('bookmark', 19)}</span>
    ${state.editingProductId ? 'Edit product' : 'Add a product'}</h2>
    <p class="sub">Products you sell on the site (memberships, e-books, courses…).</p>
    ${productForm(state, editing)}</section>
  <section class="adm-card"><h2><span class="ic">${icon('files', 19)}</span>All products
    <span class="adm-pill">${state.products.length}</span></h2>${list}</section>`;
}

export function bind(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  /* Products */
  panel.querySelector('#adm-product-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = panel.querySelector('#pf-title').value.trim();
    const desc = panel.querySelector('#pf-desc').value.trim();
    const price = num(panel.querySelector('#pf-price').value, NaN);
    const mrp = num(panel.querySelector('#pf-mrp').value, 0);
    if (!title) { showToast('Product title is required.'); return; }
    if (!Number.isFinite(price) || price < 0) { showToast('Enter a valid price (₹0 or more).'); return; }
    const btn = e.target.querySelector('[type="submit"]'); btn.disabled = true;
    try {
      await saveProduct({
        ...(state.editingProductId ? { id: state.editingProductId } : {}),
        title, desc, description: desc, price, mrp,
        category: panel.querySelector('#pf-cat').value.trim()
      });
      showToast(state.editingProductId ? 'Product updated' : 'Product added');
      state.editingProductId = '';
      await refreshList('products', listProducts);
    } catch (err) { showToast(err?.message || 'Could not save this product.'); }
    if (alive()) renderPanel();
  });
  panel.querySelector('#pf-cancel')?.addEventListener('click', () => {
    state.editingProductId = ''; renderPanel();
  });
  panel.querySelectorAll('[data-product-edit]').forEach((btn) =>
    btn.addEventListener('click', () => {
      state.editingProductId = btn.dataset.productEdit; renderPanel();
      panel.querySelector('#pf-title')?.focus();
      panel.scrollIntoView({ block: 'start' });
    }));
  panel.querySelectorAll('[data-product-del]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const id = btn.dataset.productDel;
      const p = state.products.find((x) => idOf(x) === id);
      if (!await confirmBox('Delete this product?',
        `“${p?.title || 'This product'}” will be removed from the shop. This cannot be undone.`)) return;
      btn.disabled = true;
      try {
        await deleteProduct(id);
        if (state.editingProductId === id) state.editingProductId = '';
        showToast('Product deleted');
        await refreshList('products', listProducts);
      } catch (err) { showToast(err?.message || 'Could not delete this product.'); }
      if (alive()) renderPanel();
    }));
}
