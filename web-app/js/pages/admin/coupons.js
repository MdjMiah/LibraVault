/**
 * Admin tab: coupons — loaded on demand by ../adminPage.js (the shell).
 * view(ctx) returns panel HTML; bind(ctx) wires its controls.
 * ctx: { state, me, panel, alive, renderPanel, goto, confirmBox,
 *        persistSettings, loadAll, refreshList, demoBanner, errorBanner, dsExtra }
 *
 * Tab-scoped CSS (.lvc …) lives here so this tab stays polished at every
 * width without touching the shell stylesheet in adminPage.js. It is
 * removed with the panel markup when another tab opens.
 */
import { esc, icon, money, num, idOf, fmtDate } from './shared.js?v=20261222a';
import { showToast } from '../../components/ui.js?v=20261222a';
import { listCoupons, saveCoupon, deleteCoupon, couponStatus, listReferrals } from '../../services/dataService.js?v=20261222a';

const CSS = `<style>
.lvc>.adm-banner:first-child{margin-top:0}
.lvc h2 .adm-pill,.lvc .adm-table .adm-pill{margin-top:0;white-space:nowrap}
.lvc .adm-field input,.lvc .adm-field select{font-size:16px;min-height:48px}
.lvc .adm-form-actions.full{grid-column:1/-1}
.lvc .editing{border-color:var(--brand-gold-border)}
.lvc #cp-code{font-family:var(--font-mono);letter-spacing:.04em}
.lvc #cp-code::placeholder{text-transform:none;font-family:var(--font-body);letter-spacing:normal}
.lvc .adm-table{min-width:760px}
.lvc .adm-table th,.lvc .adm-table td{overflow-wrap:normal}
.lvc .adm-table .nowrap{white-space:nowrap}
.lvc .code{font-family:var(--font-mono);font-size:.92rem;letter-spacing:.03em;overflow-wrap:anywhere}
.lvc .cellsub{display:block;margin-top:2px;color:var(--text-muted);font-size:.82rem;
  line-height:1.5;overflow-wrap:anywhere}
.lvc .bar{display:block;height:6px;border-radius:99px;background:var(--pill-bg);margin-top:7px;
  overflow:hidden;min-width:96px}
.lvc .bar i{display:block;height:100%;border-radius:99px;
  background:linear-gradient(90deg,var(--brand-gold),var(--brand-gold-highlight))}
.lvc .bar.full i{background:var(--brand-crimson)}
.lvc .acts{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:flex-end}
.lvc .acts .adm-mini{margin:0;min-height:44px;padding:8px 16px}
.lvc .adm-switch.sm{width:64px;height:40px}
.lvc .adm-switch.sm::after{width:30px;height:30px}
.lvc .adm-switch.sm[aria-checked="true"]::after{transform:translateX(26px)}
.lvc button:focus-visible,.lvc a:focus-visible{outline:2px solid var(--brand-gold);outline-offset:2px}
@media (max-width:1100px){
  .lvc .adm-table-wrap{overflow:visible;border:0;border-radius:0}
  .lvc .adm-table{min-width:0;background:none}
  .lvc .adm-table thead{display:none}
  .lvc .adm-table,.lvc .adm-table tbody,.lvc .adm-table tr,.lvc .adm-table td{display:block;width:100%}
  .lvc .adm-table tr{margin-bottom:12px;padding:8px 14px;border-radius:16px;
    border:1px solid var(--card-border);
    background:linear-gradient(160deg,var(--card-top),var(--card-bottom))}
  .lvc .adm-table td{display:flex;align-items:center;justify-content:space-between;gap:14px;
    padding:9px 0;border-bottom:1px solid var(--divider-subtle);text-align:right}
  .lvc .adm-table td:last-child{border-bottom:0}
  .lvc .adm-table td::before{content:attr(data-label);flex:0 0 auto;text-align:left;
    color:var(--text-muted);font-size:.7rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
  .lvc .adm-table td .cell{min-width:0;overflow-wrap:anywhere}
  .lvc .adm-table td:first-child{display:block;text-align:left;padding:12px 0 10px}
  .lvc .adm-table td:first-child::before{display:none}
  .lvc .adm-table td:first-child .code{font-size:1.02rem}
  .lvc .bar{width:150px;margin-left:auto}
}
@media (max-width:719px){
  .lvc .adm-form{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
  .lvc .adm-field.wide{grid-column:1/-1}
  .lvc .adm-form-actions .adm-btn{flex:1 1 150px}
}
</style>`;

export function view(ctx) {
  const { state, demoBanner, errorBanner } = ctx;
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
      : st === 'exhausted' ? '<span class="adm-pill warn">Limit reached</span>'
      : '<span class="adm-pill off">Inactive</span>';
  };
  const discountLabel = (c) => c.type === 'flat' ? `${money(c.value)} off` : `${num(c.value)}% off`;
  const expiryCell = (c) => {
    if (!c.expiresAt) return 'No expiry';
    const days = Math.ceil((Number(c.expiresAt) - Date.now()) / 86400000);
    const rel = days > 1 ? `in ${days} days` : days === 1 ? 'tomorrow'
      : days === 0 ? 'today' : days === -1 ? 'yesterday' : `${-days} days ago`;
    return `${fmtDate(c.expiresAt)}<span class="cellsub">${rel}</span>`;
  };
  const usageCell = (c) => {
    const used = num(c.usedCount);
    if (!c.usageLimit) return `${used} used<span class="cellsub">unlimited</span>`;
    const pct = Math.min(100, Math.round((used / num(c.usageLimit)) * 100));
    return `${used} / ${num(c.usageLimit)} used
      <span class="bar ${pct >= 100 ? 'full' : ''}" role="img"
        aria-label="${pct}% of the usage limit used"><i style="width:${pct}%"></i></span>`;
  };
  const rows = state.coupons.length ? `<div class="adm-table-wrap"><table class="adm-table">
    <thead><tr><th scope="col">Code</th><th scope="col">Discount</th><th scope="col">Expiry</th>
      <th scope="col">Usage</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
    <tbody>${state.coupons.map((c) => `<tr>
      <td data-label="Code"><span class="cell"><b class="code">${esc(c.code)}</b></span></td>
      <td data-label="Discount" class="nowrap"><span class="cell"><b>${esc(discountLabel(c))}</b></span></td>
      <td data-label="Expiry" class="nowrap"><span class="cell">${expiryCell(c)}</span></td>
      <td data-label="Usage"><span class="cell">${usageCell(c)}</span></td>
      <td data-label="Status"><span class="cell">${statusPill(c)}</span></td>
      <td data-label="Actions"><span class="cell acts">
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
    <thead><tr><th scope="col">Referrer</th><th scope="col">Invited</th><th scope="col">Code</th>
      <th scope="col">Bonus</th><th scope="col">Date</th></tr></thead>
    <tbody>${state.referrals.map((r) => `<tr>
      <td data-label="Referrer"><span class="cell"><b>${esc(userName(r.referrerId, r.referrerEmail))}</b>
        ${r.referrerEmail ? `<span class="cellsub">${esc(r.referrerEmail).replace('@', '@<wbr>')}</span>` : ''}</span></td>
      <td data-label="Invited"><span class="cell"><b>${esc(r.referredName || 'New reader')}</b>
        ${r.referredEmail ? `<span class="cellsub">${esc(r.referredEmail).replace('@', '@<wbr>')}</span>` : ''}</span></td>
      <td data-label="Code"><span class="cell code">${esc(r.code || '—')}</span></td>
      <td data-label="Bonus"><span class="cell">${r.status === 'rewarded'
        ? `<span class="adm-pill on">+${num(r.bonusDays)} Pro days each</span>`
        : '<span class="adm-pill">Recorded · bonus off</span>'}</span></td>
      <td data-label="Date" class="nowrap"><span class="cell">${fmtDate(r.createdAt)}</span></td>
    </tr>`).join('')}</tbody></table></div>`
    : `<div class="adm-empty"><b>No referrals yet.</b><br/>Every user has a referral link on their
       dashboard (<b>/signup?ref=CODE</b>) — signups through it will be listed here.</div>`;

  return `${CSS}<div class="lvc">${demoBanner()}${errorBanner()}
  <section class="adm-card${state.editingCouponId ? ' editing' : ''}"><h2><span class="ic">${icon('like', 19)}</span>Coupon codes
    <span class="adm-pill on">${state.coupons.filter((c) => couponStatus(c) === 'active').length} active</span>
    <span class="adm-pill">${state.coupons.length} total</span>
    ${state.editingCouponId ? `<span class="adm-pill warn">Editing ${esc(editing.code || '')}</span>` : ''}</h2>
    <p class="sub">Discount codes for Pro, product and donation checkout. The discount is
    re-checked at payment time, shown in the checkout total, and recorded on the transaction.</p>
    <form class="adm-form" id="adm-coupon-form">
      <div class="adm-field wide"><label for="cp-code">Code *</label>
        <input id="cp-code" required maxlength="24" placeholder="e.g. WELCOME10"
          autocomplete="off" spellcheck="false" style="text-transform:uppercase"
          aria-describedby="cp-code-hint" value="${esc(editing.code || '')}" />
        <div class="hint" id="cp-code-hint">3–24 letters, numbers or dashes. Case-insensitive at checkout.</div></div>
      <div class="adm-field"><label for="cp-type">Discount type</label>
        <select id="cp-type">
          <option value="percent" ${editing.type !== 'flat' ? 'selected' : ''}>Percent (%)</option>
          <option value="flat" ${editing.type === 'flat' ? 'selected' : ''}>Flat (${esc(s.currency)})</option>
        </select></div>
      <div class="adm-field"><label for="cp-value">Value *</label>
        <input id="cp-value" type="number" min="0" step="any" inputmode="decimal" required placeholder="10"
          aria-describedby="cp-value-hint" value="${esc(editing.value ?? '')}" />
        <div class="hint" id="cp-value-hint">Percent: 1–100. Flat: amount off, e.g. 50.</div></div>
      <div class="adm-field wide"><label for="cp-expiry">Expiry date (optional)</label>
        <input id="cp-expiry" type="date" aria-describedby="cp-expiry-hint"
          value="${esc(toDateInput(editing.expiresAt))}" />
        <div class="hint" id="cp-expiry-hint">Blank = never expires. The code stops working after this date.</div></div>
      <div class="adm-field"><label for="cp-limit">Usage limit (optional)</label>
        <input id="cp-limit" type="number" min="1" step="1" inputmode="numeric" placeholder="Unlimited"
          aria-describedby="cp-limit-hint" value="${esc(editing.usageLimit ?? '')}" />
        <div class="hint" id="cp-limit-hint">Blank = unlimited redemptions.</div></div>
      <div class="adm-field"><label for="cp-active">Status</label>
        <select id="cp-active" aria-describedby="cp-active-hint">
          <option value="1" ${editing.active !== false ? 'selected' : ''}>Active</option>
          <option value="0" ${editing.active === false ? 'selected' : ''}>Inactive</option>
        </select>
        <div class="hint" id="cp-active-hint">Inactive codes are hidden from checkout.</div></div>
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
      <div class="adm-field wide"><label for="rf-days">Referral bonus (Pro days, each side)</label>
        <input id="rf-days" type="number" min="0" step="1" inputmode="numeric"
          aria-describedby="rf-days-hint" value="${esc(s.referralBonusDays)}" />
        <div class="hint" id="rf-days-hint">0 = referrals are recorded but no Pro bonus is granted.</div></div>
      <div class="adm-form-actions full">
        <button type="submit" class="adm-btn gold">Save referral bonus</button></div>
    </form>
    ${refRows}</section></div>`;
}

export function bind(ctx) {
  const { state, panel, alive, renderPanel, confirmBox, persistSettings } = ctx;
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
