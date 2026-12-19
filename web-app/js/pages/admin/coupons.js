/**
 * Admin tab: coupons — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 */
import { esc, icon, money, num, idOf, fmtDate } from './shared.js';
import { showToast } from '../../components/ui.js?v=20261219i';
import { listCoupons, saveCoupon, deleteCoupon, couponStatus, listReferrals } from '../../services/dataService.js?v=20261219i';

export function view(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  const s = state.settings;
  const editing = state.coupons.find((c) => idOf(c) === state.editingCouponId) || {};
  const toDateInput = (ms) => {
    if (!ms) return '';
    const d = new Date(Number(ms));
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const statusPill = (c) => {
    const st = couponStatus(c);
    return st === 'active' ? '<span class="adm-pill on">Active</span>'
      : st === 'expired' ? '<span class="adm-pill warn">Expired</span>'
      : st === 'exhausted' ? '<span class="adm-pill warn">Usage limit reached</span>'
      : '<span class="adm-pill off">Inactive</span>';
  };
  const discountLabel = (c) => c.type === 'flat' ? `${money(c.value)} off` : `${num(c.value)}% off`;
  const rows = state.coupons.length ? `<div class="adm-table-wrap"><table class="adm-table">
    <thead><tr><th>Code</th><th>Discount</th><th>Expiry</th><th>Usage</th><th>Status</th><th>Actions</th></tr></thead>
    <tbody>${state.coupons.map((c) => `<tr>
      <td data-label="Code"><span class="cell"><b>${esc(c.code)}</b></span></td>
      <td data-label="Discount"><span class="cell">${esc(discountLabel(c))}</span></td>
      <td data-label="Expiry"><span class="cell">${c.expiresAt ? fmtDate(c.expiresAt) : 'No expiry'}</span></td>
      <td data-label="Usage"><span class="cell">${num(c.usedCount)} used${c.usageLimit ? ` / ${num(c.usageLimit)} limit` : ' • unlimited'}</span></td>
      <td data-label="Status"><span class="cell">${statusPill(c)}</span></td>
      <td data-label="Actions"><span class="cell">
        <button type="button" class="adm-switch sm" data-coupon-active="${esc(idOf(c))}" role="switch"
          aria-checked="${c.active !== false}" aria-label="Coupon ${esc(c.code)} active"></button>
        <button type="button" class="adm-mini" data-coupon-edit="${esc(idOf(c))}">Edit</button>
        <button type="button" class="adm-mini danger" data-coupon-del="${esc(idOf(c))}">Delete</button>
      </span></td></tr>`).join('')}</tbody></table></div>`
    : `<div class="adm-empty"><b>No coupons yet.</b><br/>Create your first coupon with the form above —
       it will work at Pro, product and donation checkout right away.</div>`;

  const userName = (id, email) =>
    state.users.find((u) => idOf(u) === String(id || ''))?.name || email || 'Reader';
  const bonusGranted = state.referrals.reduce(
    (sum, r) => sum + (r.status === 'rewarded' ? num(r.bonusDays) * 2 : 0), 0);
  const refRows = state.referrals.length ? `<div class="adm-table-wrap"><table class="adm-table">
    <thead><tr><th>Referrer</th><th>Invited</th><th>Code</th><th>Bonus</th><th>Date</th></tr></thead>
    <tbody>${state.referrals.map((r) => `<tr>
      <td data-label="Referrer"><span class="cell"><b>${esc(userName(r.referrerId, r.referrerEmail))}</b>
        ${r.referrerEmail ? `<br/>${esc(r.referrerEmail)}` : ''}</span></td>
      <td data-label="Invited"><span class="cell"><b>${esc(r.referredName || 'New reader')}</b>
        ${r.referredEmail ? `<br/>${esc(r.referredEmail)}` : ''}</span></td>
      <td data-label="Code"><span class="cell">${esc(r.code || '—')}</span></td>
      <td data-label="Bonus"><span class="cell">${r.status === 'rewarded'
        ? `+${num(r.bonusDays)} Pro days each` : 'Recorded (bonus off)'}</span></td>
      <td data-label="Date"><span class="cell">${fmtDate(r.createdAt)}</span></td>
    </tr>`).join('')}</tbody></table></div>`
    : `<div class="adm-empty"><b>No referrals yet.</b><br/>Every user has a referral link on their
       dashboard (<b>/signup?ref=CODE</b>) — signups through it will be listed here.</div>`;

  return `${demoBanner()}${errorBanner()}
  <section class="adm-card"><h2><span class="ic">${icon('like', 19)}</span>Coupon codes
    <span class="adm-pill on">${state.coupons.filter((c) => couponStatus(c) === 'active').length} active</span>
    <span class="adm-pill">${state.coupons.length} total</span></h2>
    <p class="sub">Discount codes for Pro, product and donation checkout. The discount is
    re-checked at payment time, shown in the checkout total, and recorded on the transaction.</p>
    <form class="adm-form" id="adm-coupon-form">
      <div class="adm-field"><label for="cp-code">Code *</label>
        <input id="cp-code" required maxlength="24" placeholder="e.g. WELCOME10"
          autocomplete="off" spellcheck="false" style="text-transform:uppercase"
          value="${esc(editing.code || '')}" />
        <div class="hint">3–24 letters, numbers or dashes. Case-insensitive at checkout.</div></div>
      <div class="adm-field"><label for="cp-type">Discount type</label>
        <select id="cp-type">
          <option value="percent" ${editing.type !== 'flat' ? 'selected' : ''}>Percent (%)</option>
          <option value="flat" ${editing.type === 'flat' ? 'selected' : ''}>Flat amount (${esc(s.currency)})</option>
        </select></div>
      <div class="adm-field"><label for="cp-value">Value *</label>
        <input id="cp-value" type="number" min="0" step="any" required placeholder="10"
          value="${esc(editing.value ?? '')}" />
        <div class="hint">Percent: 1–100. Flat: amount off, e.g. 50.</div></div>
      <div class="adm-field"><label for="cp-expiry">Expiry date (optional)</label>
        <input id="cp-expiry" type="date" value="${esc(toDateInput(editing.expiresAt))}" />
        <div class="hint">Blank = never expires. The code stops working after this date.</div></div>
      <div class="adm-field"><label for="cp-limit">Usage limit (optional)</label>
        <input id="cp-limit" type="number" min="1" step="1" placeholder="Unlimited"
          value="${esc(editing.usageLimit ?? '')}" />
        <div class="hint">Blank = unlimited redemptions.</div></div>
      <div class="adm-field"><label for="cp-active">Status</label>
        <select id="cp-active">
          <option value="1" ${editing.active !== false ? 'selected' : ''}>Active — usable at checkout</option>
          <option value="0" ${editing.active === false ? 'selected' : ''}>Inactive — hidden from checkout</option>
        </select></div>
      <div class="adm-form-actions full">
        <button type="submit" class="adm-btn gold">${state.editingCouponId ? 'Save coupon' : 'Add coupon'}</button>
        ${state.editingCouponId ? '<button type="button" class="adm-btn" id="cp-cancel">Cancel editing</button>' : ''}
      </div></form>
    ${rows}</section>
  <section class="adm-card"><h2><span class="ic">${icon('users', 19)}</span>Referrals
    <span class="adm-pill">${state.referrals.length} signups</span>
    <span class="adm-pill on">${bonusGranted} bonus Pro days granted</span></h2>
    <p class="sub">Every user shares <b>/signup?ref=CODE</b> from their dashboard. A signup through
    that link grants bonus Pro days to <b>both</b> the new user and the referrer.
    Self-referral is rejected automatically.</p>
    <form class="adm-form" id="adm-referral-form">
      <div class="adm-field"><label for="rf-days">Referral bonus (Pro days, each side)</label>
        <input id="rf-days" type="number" min="0" step="1" value="${esc(s.referralBonusDays)}" />
        <div class="hint">0 = referrals are recorded but no Pro bonus is granted.</div></div>
      <div class="adm-form-actions" style="align-items:flex-end">
        <button type="submit" class="adm-btn gold">Save referral bonus</button></div>
    </form>
    ${refRows}</section>`;
}

export function bind(ctx) {
  const { state, me, panel, alive, renderPanel, goto, confirmBox,
    persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra } = ctx;
  /* Coupons & referrals */
  async function refreshCoupons() {
    const [cpns, refs] = await Promise.allSettled([listCoupons(), listReferrals()]);
    if (cpns.status === 'fulfilled' && Array.isArray(cpns.value)) state.coupons = cpns.value;
    if (refs.status === 'fulfilled' && Array.isArray(refs.value)) state.referrals = refs.value;
  }
  panel.querySelector('#adm-coupon-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = panel.querySelector('#cp-code').value.trim().toUpperCase();
    const type = panel.querySelector('#cp-type').value === 'flat' ? 'flat' : 'percent';
    const value = num(panel.querySelector('#cp-value').value, NaN);
    const expiryRaw = panel.querySelector('#cp-expiry').value;
    // End of the chosen day, local time — the code works through it.
    const expiresAt = expiryRaw ? new Date(`${expiryRaw}T23:59:59`).getTime() : null;
    const limitRaw = panel.querySelector('#cp-limit').value.trim();
    const usageLimit = limitRaw === '' ? null : num(limitRaw, NaN);
    const active = panel.querySelector('#cp-active').value === '1';
    if (!code) { showToast('Enter a coupon code, e.g. WELCOME10.'); return; }
    if (!Number.isFinite(value) || value <= 0) { showToast('Discount value must be greater than zero.'); return; }
    if (type === 'percent' && value > 100) { showToast('Percent discount cannot be more than 100%.'); return; }
    if (usageLimit !== null && (!Number.isFinite(usageLimit) || usageLimit < 1)) {
      showToast('Usage limit must be 1 or more, or blank for unlimited.'); return;
    }
    const btn = e.target.querySelector('[type="submit"]'); btn.disabled = true;
    try {
      const editing = state.coupons.find((c) => idOf(c) === state.editingCouponId);
      await saveCoupon({
        ...(state.editingCouponId ? { id: state.editingCouponId } : {}),
        code, type, value, expiresAt, usageLimit, active,
        usedCount: editing?.usedCount || 0
      });
      showToast(state.editingCouponId ? `Coupon ${code} updated` : `Coupon ${code} added — live at checkout`);
      state.editingCouponId = '';
      await refreshCoupons();
    } catch (err) { showToast(err?.message || 'Could not save this coupon.'); }
    if (alive()) renderPanel();
  });
  panel.querySelector('#cp-cancel')?.addEventListener('click', () => {
    state.editingCouponId = ''; renderPanel();
  });
  panel.querySelectorAll('[data-coupon-edit]').forEach((btn) =>
    btn.addEventListener('click', () => {
      state.editingCouponId = btn.dataset.couponEdit; renderPanel();
      panel.querySelector('#cp-code')?.focus();
      panel.scrollIntoView({ block: 'start' });
    }));
  panel.querySelectorAll('[data-coupon-active]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const coupon = state.coupons.find((c) => idOf(c) === btn.dataset.couponActive);
      if (!coupon) return;
      btn.disabled = true;
      try {
        await saveCoupon({ ...coupon, active: coupon.active === false });
        showToast(`Coupon ${coupon.code} ${coupon.active === false ? 'activated' : 'deactivated'}`);
        await refreshCoupons();
      } catch (err) { showToast(err?.message || 'Could not update this coupon.'); }
      if (alive()) renderPanel();
    }));
  panel.querySelectorAll('[data-coupon-del]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const coupon = state.coupons.find((c) => idOf(c) === btn.dataset.couponDel);
      if (!await confirmBox('Delete this coupon?',
        `“${coupon?.code || 'This coupon'}” will stop working at checkout immediately. Past transactions keep their record.`)) return;
      btn.disabled = true;
      try {
        await deleteCoupon(btn.dataset.couponDel);
        if (state.editingCouponId === btn.dataset.couponDel) state.editingCouponId = '';
        showToast('Coupon deleted');
        await refreshCoupons();
      } catch (err) { showToast(err?.message || 'Could not delete this coupon.'); }
      if (alive()) renderPanel();
    }));
  panel.querySelector('#adm-referral-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const days = Math.max(0, Math.floor(num(panel.querySelector('#rf-days').value, 0)));
    const ok = await persistSettings({ referralBonusDays: days },
      days ? `Referral bonus set to ${days} Pro days for both sides` : 'Referral bonus switched off');
    if (ok && alive()) renderPanel();
  });
}
