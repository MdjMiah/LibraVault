/**
 * Admin tab: products — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 *
 * Responsive notes (scoped .lv-p styles below, shell CSS untouched):
 * price never wraps mid-number, mobile list cards read left-aligned,
 * price/MRP stay side-by-side on phones, inputs are 16px so iOS does
 * not auto-zoom on focus, and every tap target is at least 44px.
 */
import { esc, icon, money, num, idOf } from './shared.js?v=20261219q';
import { showToast } from '../../components/ui.js?v=20261219q';
import { listProducts, saveProduct, deleteProduct } from '../../services/dataService.js?v=20261219q';

const STYLE = `<style>
.lv-p .adm-card{scroll-margin-top:96px}
.lv-p .adm-mini{min-height:44px}
.lv-p .adm-table td.lv-p-price,.lv-p .adm-table td.lv-p-price .cell{white-space:nowrap;overflow-wrap:normal}
.lv-p .lv-count{text-align:right;font-variant-numeric:tabular-nums}
@media (max-width:719px){
  .lv-p .adm-form{grid-template-columns:repeat(2,minmax(0,1fr))}
  .lv-p .adm-field{grid-column:1/-1}
  .lv-p .adm-field.lv-half{grid-column:auto}
  .lv-p .adm-field input,.lv-p .adm-field select,.lv-p .adm-field textarea{font-size:16px;min-height:48px}
  .lv-p .adm-form-actions .adm-btn{flex:1 1 150px;min-height:48px}
  .lv-p .adm-table td:first-child{flex-direction:column;align-items:flex-start;gap:5px;text-align:left}
  .lv-p .adm-table td:first-child .cell{overflow-wrap:anywhere;line-height:1.55}
  .lv-p .adm-table td.lv-p-actions::before{display:none}
  .lv-p .adm-table td.lv-p-actions .cell{display:flex;gap:8px;width:100%}
  .lv-p .adm-table td.lv-p-actions .adm-mini{flex:1 1 0;margin:0}
}
</style>`;

function productForm(state, p = {}) {
  const editing = !!state.editingProductId;
  return `<form class="adm-form" id="adm-product-form">
    <div class="adm-field"><label for="pf-title">Title *</label>
      <input id="pf-title" required maxlength="140" autocomplete="off" enterkeyhint="next"
        placeholder="e.g. LibraVault Pro — Lifetime" value="${esc(p.title || '')}" /></div>
    <div class="adm-field"><label for="pf-cat">Category</label>
      <input id="pf-cat" maxlength="60" autocomplete="off" enterkeyhint="next"
        placeholder="e.g. Membership, E-book, Course" value="${esc(p.category || '')}" /></div>
    <div class="adm-field full"><label for="pf-desc">Description</label>
      <textarea id="pf-desc" maxlength="1200" placeholder="What the buyer gets…">${esc(p.desc ?? p.description ?? '')}</textarea>
      <div class="hint lv-count" data-count-for="pf-desc"></div></div>
    <div class="adm-field lv-half"><label for="pf-price">Price (₹) *</label>
      <input id="pf-price" type="number" inputmode="numeric" min="0" step="1" required
        autocomplete="off" enterkeyhint="next" placeholder="499" value="${esc(p.price ?? '')}" /></div>
    <div class="adm-field lv-half"><label for="pf-mrp">MRP / strike price (₹)</label>
      <input id="pf-mrp" type="number" inputmode="numeric" min="0" step="1"
        autocomplete="off" enterkeyhint="done" placeholder="999" value="${esc(p.mrp ?? '')}" />
      <div class="hint">Optional — shown crossed out next to the price.</div></div>
    <div class="adm-form-actions full">
      <button type="submit" class="adm-btn gold">${editing ? 'Save changes' : 'Add product'}</button>
      ${editing ? '<button type="button" class="adm-btn" id="pf-cancel">Cancel editing</button>' : ''}
    </div></form>`;
}

export function view(ctx) {
  const { state, demoBanner, errorBanner } = ctx;
  const editing = state.products.find((p) => idOf(p) === state.editingProductId) || {};
  const list = state.products.length ? `<div class="adm-table-wrap"><table class="adm-table">
    <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Actions</th></tr></thead>
    <tbody>${state.products.map((p) => `<tr>
      <td data-label="Product"><span class="cell"><b>${esc(p.title || 'Untitled')}</b>
        ${(p.desc ?? p.description) ? `<br/>${esc(String(p.desc ?? p.description).slice(0, 110))}` : ''}</span></td>
      <td data-label="Category"><span class="cell">${esc(p.category || '—')}</span></td>
      <td data-label="Price" class="lv-p-price"><span class="cell"><b>${money(p.price)}</b>
        ${num(p.mrp) > num(p.price) ? `<br/><s>${money(p.mrp)}</s>` : ''}</span></td>
      <td data-label="Actions" class="lv-p-actions"><span class="cell">
        <button type="button" class="adm-mini" data-product-edit="${esc(idOf(p))}"
          aria-label="Edit ${esc(p.title || 'product')}">Edit</button>
        <button type="button" class="adm-mini danger" data-product-del="${esc(idOf(p))}"
          aria-label="Delete ${esc(p.title || 'product')}">Delete</button>
      </span></td></tr>`).join('')}</tbody></table></div>`
    : `<div class="adm-empty"><b>No products yet.</b><br/>Add your first product with the form above —
       it will appear in the shop for visitors.<br/>
       <button type="button" class="adm-btn gold" data-focus-form>Add a product</button></div>`;
  return `${STYLE}<div class="lv-p">${demoBanner()}${errorBanner()}
  <section class="adm-card" id="lv-p-form-card"><h2><span class="ic">${icon('bookmark', 19)}</span>
    ${state.editingProductId ? 'Edit product' : 'Add a product'}</h2>
    <p class="sub">Products you sell on the site (memberships, e-books, courses…).</p>
    ${productForm(state, editing)}</section>
  <section class="adm-card"><h2><span class="ic">${icon('files', 19)}</span>All products
    <span class="adm-pill">${state.products.length}</span></h2>${list}</section></div>`;
}

export function bind(ctx) {
  const { state, panel, alive, renderPanel, confirmBox, refreshList } = ctx;

  /* Character counters (maxlength otherwise truncates silently). */
  panel.querySelectorAll('[data-count-for]').forEach((el) => {
    const input = panel.querySelector('#' + el.dataset.countFor);
    if (!input) return;
    const paint = () => {
      el.textContent = `${input.value.length} / ${input.maxLength} characters`;
    };
    input.addEventListener('input', paint);
    paint();
  });

  const focusForm = () => {
    panel.querySelector('#lv-p-form-card')?.scrollIntoView({ block: 'start' });
    panel.querySelector('#pf-title')?.focus({ preventScroll: true });
  };
  panel.querySelector('[data-focus-form]')?.addEventListener('click', focusForm);

  /* Products */
  panel.querySelector('#adm-product-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const titleEl = panel.querySelector('#pf-title');
    const priceEl = panel.querySelector('#pf-price');
    const mrpEl = panel.querySelector('#pf-mrp');
    const title = titleEl.value.trim();
    const desc = panel.querySelector('#pf-desc').value.trim();
    const price = num(priceEl.value, NaN);
    const mrp = num(mrpEl.value, 0);
    if (!title) { showToast('Product title is required.'); titleEl.focus(); return; }
    if (!Number.isFinite(price) || price < 0) {
      showToast('Enter a valid price (₹0 or more).'); priceEl.focus(); return;
    }
    if (mrp > 0 && mrp < price) {
      showToast('MRP is lower than the price — fix it or leave MRP empty.');
      mrpEl.focus(); return;
    }
    const btn = e.target.querySelector('[type="submit"]');
    const btnText = btn.textContent;
    btn.disabled = true; btn.textContent = 'Saving…';
    try {
      await saveProduct({
        ...(state.editingProductId ? { id: state.editingProductId } : {}),
        title, desc, description: desc, price, mrp,
        category: panel.querySelector('#pf-cat').value.trim()
      });
      showToast(state.editingProductId ? 'Product updated' : 'Product added');
      state.editingProductId = '';
      await refreshList('products', listProducts);
      if (alive()) renderPanel();
    } catch (err) {
      /* Keep the typed form intact so nothing is lost on a failed save. */
      showToast(err?.message || 'Could not save this product.');
      btn.disabled = false; btn.textContent = btnText;
    }
  });
  panel.querySelector('#pf-cancel')?.addEventListener('click', () => {
    state.editingProductId = ''; renderPanel();
  });
  panel.querySelectorAll('[data-product-edit]').forEach((btn) =>
    btn.addEventListener('click', () => {
      state.editingProductId = btn.dataset.productEdit; renderPanel();
      panel.querySelector('#lv-p-form-card')?.scrollIntoView({ block: 'start' });
      panel.querySelector('#pf-title')?.focus({ preventScroll: true });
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
