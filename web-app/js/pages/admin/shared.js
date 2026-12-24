/**
 * Shared helpers for the Admin Dashboard shell (../adminPage.js) and its
 * per-tab modules (./<tab>.js). Pure formatting/settings helpers plus the
 * demo/error banners every tab renders.
 */
import { escapeHtml, icon } from '../../utils/format.js?v=20261224b';
import { sanitizeSeoOverrides } from '../../utils/seo.js?v=20261224b';
import { getSettings, DEFAULT_AMAZON_AFFILIATE_TAG } from '../../services/dataService.js?v=20261224b';

export const esc = escapeHtml;
export { icon };

export const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const num = (v, fallback = 0) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : fallback);
export const idOf = (r) => String(r?.id ?? r?.uid ?? r?._id ?? '');
export const isProUser = (u) => u?.role === 'pro' || u?.isPro === true || u?.pro === true;

export function fmtDate(v) {
  if (!v) return '—';
  const ms = typeof v === 'object' && v.seconds ? v.seconds * 1000 : v;
  const d = new Date(ms);
  return Number.isNaN(d.getTime()) ? '—'
    : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}
export const slugify = (s) => String(s || '').toLowerCase().trim()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);

export function readSettings() {
  let s = {};
  try { s = getSettings() || {}; } catch { s = {}; }
  return {
    siteName: s.siteName || 'LibraVault',
    safeMode: s.safeMode === true,
    adultFilter: s.adultFilter !== false,
    announcement: s.announcement || '',
    amazonAffiliateTag: s.amazonAffiliateTag || DEFAULT_AMAZON_AFFILIATE_TAG,
    donationAmounts: Array.isArray(s.donationAmounts) && s.donationAmounts.length
      ? s.donationAmounts : [51, 101, 251, 501],
    razorpayKeyId: s.razorpayKeyId || '',
    razorpayMode: ['demo', 'test', 'live'].includes(s.razorpayMode) ? s.razorpayMode : 'demo',
    razorpayTestKeyId: s.razorpayTestKeyId || '',
    razorpayLiveKeyId: s.razorpayLiveKeyId || '',
    paymentMethods: {
      upi: s.paymentMethods?.upi !== false, card: s.paymentMethods?.card !== false,
      netbanking: s.paymentMethods?.netbanking !== false,
      wallet: s.paymentMethods?.wallet !== false, emi: s.paymentMethods?.emi === true
    },
    currency: s.currency || 'INR',
    trialDays: num(s.trialDays, 0),
    referralBonusDays: s.referralBonusDays == null ? 7 : num(s.referralBonusDays, 0),
    proBenefits: { noCountdown: s.proBenefits?.noCountdown !== false,
      adFree: s.proBenefits?.adFree !== false },
    proPlansActive: { monthly: s.proPlansActive?.monthly !== false,
      yearly: s.proPlansActive?.yearly !== false },
    proMonthly: num(s.proMonthly, 149),
    proYearly: num(s.proYearly, 999),
    seoPages: sanitizeSeoOverrides(s.seoPages)
  };
}

export const activeRazorpayKey = (s) => s.razorpayMode === 'live' ? (s.razorpayLiveKeyId || '')
  : s.razorpayMode === 'test' ? (s.razorpayTestKeyId || '') : '';
export const PAY_METHODS = [['upi', 'UPI', 'GPay, PhonePe, Paytm & any UPI app'],
  ['card', 'Card', 'Credit & debit cards'], ['netbanking', 'NetBanking', 'All major banks'],
  ['wallet', 'Wallet', 'Paytm, Mobikwik & other wallets'], ['emi', 'EMI', 'Card EMI instalments']];

export const demoBanner = (state) => state.demo ? `
  <div class="adm-banner"><b>Demo mode:</b> Firebase is not connected yet, so everything here
  (users, products, posts, donations, settings) is saved only in this browser for testing.
  Connect Firebase to make it live for everyone — see the Settings tab.</div>` : '';
export const errorBanner = (state) => state.loadError ? `
  <div class="adm-banner err"><b>Some data failed to load.</b> ${esc(state.loadError)}
  <br/><button type="button" class="adm-btn" data-retry>Retry loading</button></div>` : '';
