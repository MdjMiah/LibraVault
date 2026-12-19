/**
 * Shared coupon apply field for checkout pages (Pro / product /
 * donation). Mounts into a container element:
 *
 *   const coupon = mountCouponField(el, {
 *     getAmount: () => currentOriginalTotal,
 *     onChange: (state) => refreshBuyButton(state)
 *   });
 *   coupon.refresh();        // after qty / amount / plan changes
 *   coupon.state();          // { code, coupon, discount, total, originalAmount } | null
 *   coupon.code();           // applied code or '' — pass to pay({ couponCode })
 *
 * The field only previews the discount (validateCoupon); paymentService
 * re-validates at charge time, so this preview can never set the price.
 * In demo mode it hints a live demo coupon (WELCOME10) when one exists.
 */
import { escapeHtml, icon } from '../utils/format.js?v=20261219j';
import {
  validateCoupon, computeCouponDiscount, listCoupons, couponStatus, isDemoMode
} from '../services/dataService.js?v=20261219j';

const inr = (n) => {
  const v = Number(n) || 0;
  return '₹' + v.toLocaleString('en-IN', { maximumFractionDigits: v % 1 ? 2 : 0 });
};

const CSS = `
.lv-coupon{margin:14px 0 4px;padding:14px;border-radius:15px;text-align:left;
  border:1px dashed var(--brand-gold-border);background:var(--brand-gold-soft)}
.lv-coupon label{display:block;font-size:.82rem;font-weight:700;color:var(--text-secondary);margin-bottom:8px}
.lv-coupon-row{display:flex;gap:9px;flex-wrap:wrap}
.lv-coupon-row input{flex:1 1 160px;min-width:0;box-sizing:border-box;padding:12px 13px;border-radius:11px;
  font-size:16px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;
  color:var(--text-primary);background:var(--input-bg);border:1px solid var(--card-border);outline:none}
.lv-coupon-row input:focus{border-color:var(--brand-gold-border);box-shadow:0 0 0 3px var(--brand-gold-soft)}
.lv-coupon-row input:disabled{opacity:.75}
.lv-coupon-apply{flex:0 0 auto;min-height:48px;padding:0 20px}
.lv-coupon-msg{display:none;margin-top:10px;font-size:.87rem;line-height:1.55}
.lv-coupon-msg.show{display:block}
.lv-coupon-msg.err{color:var(--brand-crimson)}
.lv-coupon-msg.ok{color:var(--brand-emerald);font-weight:700}
.lv-coupon-summary{display:none;margin-top:10px;padding-top:10px;border-top:1px solid var(--divider-subtle);
  font-size:.9rem;color:var(--text-secondary);line-height:1.7}
.lv-coupon-summary.show{display:block}
.lv-coupon-summary .row{display:flex;justify-content:space-between;gap:14px}
.lv-coupon-summary .save{color:var(--brand-emerald);font-weight:800}
.lv-coupon-summary .total{color:var(--text-primary);font-weight:800}
.lv-coupon-remove{background:none;border:0;padding:2px 0;cursor:pointer;font:inherit;
  font-size:.85rem;font-weight:700;color:var(--brand-crimson)}
.lv-coupon-remove:hover{text-decoration:underline}
.lv-coupon-hint{margin-top:9px;font-size:.8rem;color:var(--text-muted);line-height:1.55}
.lv-coupon-hint b{color:var(--brand-gold);letter-spacing:.03em}
`;

let uidSeq = 0;

export function mountCouponField(container, { getAmount, onChange } = {}) {
  if (!container) return { state: () => null, code: () => '', refresh() {}, clear() {} };
  const id = `lv-coupon-${++uidSeq}`;
  let applied = null; // { code, coupon, discount, total, originalAmount }
  let busy = false;

  container.innerHTML = `
  <style>${CSS}</style>
  <div class="lv-coupon">
    <label for="${id}-input">${icon('like', 14)} Have a coupon code?</label>
    <div class="lv-coupon-row">
      <input id="${id}-input" data-coupon-input type="text" maxlength="24"
        placeholder="e.g. WELCOME10" autocomplete="off" autocapitalize="characters" spellcheck="false" />
      <button type="button" class="btn-glass lv-coupon-apply" data-coupon-apply>Apply</button>
    </div>
    <div class="lv-coupon-msg" data-coupon-msg role="status" aria-live="polite"></div>
    <div class="lv-coupon-summary" data-coupon-summary></div>
    <div class="lv-coupon-hint" data-coupon-hint></div>
  </div>`;

  const input = container.querySelector('[data-coupon-input]');
  const applyBtn = container.querySelector('[data-coupon-apply]');
  const msgEl = container.querySelector('[data-coupon-msg]');
  const summaryEl = container.querySelector('[data-coupon-summary]');
  const hintEl = container.querySelector('[data-coupon-hint]');

  const amount = () => Math.max(0, Number(getAmount?.()) || 0);

  function showMsg(text, kind) {
    msgEl.textContent = text || '';
    msgEl.className = `lv-coupon-msg${text ? ` show ${kind}` : ''}`;
  }

  function render() {
    if (!applied) {
      summaryEl.className = 'lv-coupon-summary';
      summaryEl.innerHTML = '';
      input.disabled = false;
      applyBtn.textContent = 'Apply';
      applyBtn.disabled = busy;
      return;
    }
    const { discount, total } = computeCouponDiscount(applied.coupon, amount());
    applied = { ...applied, discount, total, originalAmount: amount() };
    input.value = applied.code;
    input.disabled = true;
    applyBtn.textContent = 'Applied ✓';
    applyBtn.disabled = true;
    summaryEl.className = 'lv-coupon-summary show';
    summaryEl.innerHTML = `
      <div class="row"><span>Subtotal</span><span>${inr(applied.originalAmount)}</span></div>
      <div class="row"><span>Coupon <b>${escapeHtml(applied.code)}</b></span>
        <span class="save">−${inr(discount)}</span></div>
      <div class="row total"><span>Total to pay</span><span>${inr(total)}</span></div>
      <button type="button" class="lv-coupon-remove" data-coupon-remove>Remove coupon</button>`;
    summaryEl.querySelector('[data-coupon-remove]')?.addEventListener('click', () => clear());
  }

  function emit() { try { onChange?.(applied ? { ...applied } : null); } catch {} }

  function clear() {
    applied = null;
    input.value = '';
    showMsg('', '');
    render();
    emit();
  }

  async function apply() {
    if (busy || applied) return;
    const code = input.value.trim();
    if (!code) { showMsg('Enter a coupon code first.', 'err'); input.focus(); return; }
    busy = true;
    applyBtn.disabled = true;
    applyBtn.textContent = 'Checking…';
    showMsg('', '');
    try {
      const check = await validateCoupon(code, amount());
      if (!check.ok) {
        showMsg(check.message || 'That coupon is not valid.', 'err');
        return;
      }
      applied = {
        code: check.code, coupon: check.coupon,
        discount: check.discount, total: check.total, originalAmount: check.originalAmount
      };
      const off = check.coupon.type === 'percent'
        ? `${check.coupon.value}% off` : `${inr(check.coupon.value)} off`;
      showMsg(`🎉 ${check.code} applied — ${off}, you save ${inr(check.discount)}.`, 'ok');
      render();
      emit();
    } catch {
      showMsg('Could not check that coupon. Please try again.', 'err');
    } finally {
      busy = false;
      if (!applied) { applyBtn.disabled = false; applyBtn.textContent = 'Apply'; }
    }
  }

  applyBtn.addEventListener('click', apply);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); apply(); }
  });

  // Demo hint only when a demo coupon is actually live, so the hint
  // never points at a deleted/expired code.
  (async () => {
    try {
      if (!isDemoMode() || !container.isConnected) return;
      const coupons = await listCoupons();
      const demo = coupons.find((c) => c.code === 'WELCOME10' && couponStatus(c) === 'active')
        || coupons.find((c) => couponStatus(c) === 'active');
      if (demo && container.isConnected && !applied) {
        hintEl.innerHTML = `Demo mode — try <b>${escapeHtml(demo.code)}</b> ` +
          `(${demo.type === 'percent' ? `${demo.value}% off` : `${inr(demo.value)} off`}).`;
      }
    } catch { /* hint is optional */ }
  })();

  return {
    state: () => (applied ? { ...applied } : null),
    code: () => applied?.code || '',
    /** Recompute the preview after the underlying amount changes. */
    refresh() { if (applied) { render(); emit(); } },
    clear
  };
}
