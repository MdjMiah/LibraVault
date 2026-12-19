/**
 * LibraVault Reviews section for item pages: average rating, star
 * distribution, review list (this device's reviews + clearly-labelled
 * seeded demo reviews) and an add-review form (logged-in name, or a
 * guest name field). Data: js/services/reviewService.js (local/demo).
 */
import { escapeHtml, getInitials } from '../utils/format.js?v=20261219k';
import { authStore } from '../store/authStore.js?v=20261219k';
import { showToast } from './ui.js?v=20261219k';
import {
  listReviews, reviewSummary, addReview, deleteLocalReview,
  REVIEW_MAX_BODY, REVIEW_MAX_TITLE, REVIEW_MAX_NAME
} from '../services/reviewService.js?v=20261219k';

const starsHtml = (rating, size = '1rem') => {
  const full = Math.min(5, Math.max(0, Math.round(Number(rating) || 0)));
  return `<span style="color:var(--brand-gold);font-size:${size};letter-spacing:2px" role="img" aria-label="${full} out of 5 stars">${'★'.repeat(full)}<span style="opacity:.35">${'★'.repeat(5 - full)}</span></span>`;
};

const fmtDate = (ts) => {
  const d = new Date(Number(ts) || 0);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, {
    day: 'numeric', month: 'short', year: 'numeric'
  });
};

const inputStyle = 'width:100%;box-sizing:border-box;padding:11px 14px;border-radius:12px;'
  + 'border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-primary);'
  + 'font:inherit;font-size:.92rem';

export function reviewsSectionHtml(item) {
  const user = authStore.currentUser();
  return `
  <section class="surface-card" id="lv-reviews" aria-label="LibraVault reader reviews">
    <style>
      .lv-rev-head{display:flex;gap:22px;flex-wrap:wrap;align-items:center}
      .lv-rev-avg{text-align:center;min-width:110px}
      .lv-rev-bars{flex:1;min-width:min(240px,100%)}
      .lv-rev-bar-row{display:flex;align-items:center;gap:8px;font-size:.78rem;color:var(--text-muted)}
      .lv-rev-bar{flex:1;height:7px;border-radius:99px;background:var(--pill-bg);overflow:hidden}
      .lv-rev-bar i{display:block;height:100%;background:var(--brand-gold);border-radius:99px}
      .lv-rev-item{display:flex;gap:12px;padding:14px 0;border-top:1px solid var(--divider-subtle,var(--card-border))}
      .lv-rev-stars{display:inline-flex;gap:2px}
      .lv-rev-star{background:none;border:0;cursor:pointer;font-size:1.7rem;line-height:1;
        padding:4px 3px;color:var(--text-muted);opacity:.45;transition:transform .12s,opacity .12s,color .12s}
      .lv-rev-star.on{color:var(--brand-gold);opacity:1}
      .lv-rev-star:hover{transform:scale(1.15)}
      .lv-rev-star:focus-visible{outline:2px solid var(--brand-gold);outline-offset:2px;border-radius:8px}
      @media (max-width:430px){.lv-rev-head{gap:14px}.lv-rev-avg{min-width:92px}}
    </style>
    <h3>
      <span>LibraVault Reviews</span>
      <span class="mono-tabular" id="lv-rev-head-avg" style="font-size:0.8rem;color:var(--brand-gold)"></span>
    </h3>
    <div id="lv-rev-summary"></div>
    <div id="lv-rev-list"></div>
    <form id="lv-rev-form" novalidate style="margin-top:18px;padding-top:16px;border-top:1px solid var(--divider-subtle,var(--card-border))">
      <div style="font-weight:700;margin-bottom:4px">Rate this work</div>
      <p style="margin:0 0 10px;font-size:.82rem;color:var(--text-muted);line-height:1.55">
        ${user
          ? `Reviewing as <strong style="color:var(--text-primary)">${escapeHtml(user.name)}</strong>. Your review is saved on this device.`
          : 'Reviewing as a guest — add your name, or <a href="/login" data-nav style="color:var(--brand-gold)">log in</a> to review as yourself. Saved on this device.'}
        Sample reviews marked <strong>Demo</strong> show how this section looks.
      </p>
      <div class="lv-rev-stars" role="radiogroup" aria-label="Your star rating" id="lv-rev-star-row">
        ${[1, 2, 3, 4, 5].map((n) => `
        <button type="button" class="lv-rev-star" data-star="${n}" role="radio" aria-checked="false"
          aria-label="${n} star${n === 1 ? '' : 's'}">★</button>`).join('')}
        <span id="lv-rev-star-lbl" style="align-self:center;margin-left:8px;font-size:.86rem;color:var(--text-secondary)" aria-live="polite">Tap to rate</span>
      </div>
      ${user ? '' : `
      <div style="margin-top:12px">
        <label for="lv-rev-name" style="display:block;font-size:.84rem;font-weight:600;margin-bottom:6px">Your name</label>
        <input id="lv-rev-name" type="text" maxlength="${REVIEW_MAX_NAME}" autocomplete="name"
          placeholder="e.g. Priya Sharma" style="${inputStyle}" />
      </div>`}
      <div style="margin-top:12px">
        <label for="lv-rev-title" style="display:block;font-size:.84rem;font-weight:600;margin-bottom:6px">Headline <span style="color:var(--text-muted);font-weight:400">(optional)</span></label>
        <input id="lv-rev-title" type="text" maxlength="${REVIEW_MAX_TITLE}"
          placeholder="Sum it up in a line" style="${inputStyle}" />
      </div>
      <div style="margin-top:12px">
        <label for="lv-rev-body" style="display:block;font-size:.84rem;font-weight:600;margin-bottom:6px">Your review</label>
        <textarea id="lv-rev-body" rows="4" maxlength="${REVIEW_MAX_BODY}"
          placeholder="What did you love? Who should read, watch or listen to this?"
          style="${inputStyle};resize:vertical;line-height:1.6"></textarea>
      </div>
      <p id="lv-rev-error" role="alert" style="display:none;margin:10px 0 0;color:var(--brand-crimson,#b3261e);font-size:.88rem"></p>
      <button type="submit" class="btn-gold" id="lv-rev-submit" style="margin-top:14px;min-height:46px;padding:0 24px">Post Review</button>
    </form>
  </section>`;
}

export function bindReviewsSection(root, item) {
  const section = root.querySelector('#lv-reviews');
  if (!section) return;
  const user = authStore.currentUser();
  let myRating = 0;
  let showAll = false;
  const STAR_LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

  const draw = () => {
    const reviews = listReviews(item.identifier);
    const sum = reviewSummary(reviews);
    const headAvg = section.querySelector('#lv-rev-head-avg');
    if (headAvg) headAvg.textContent = sum.count ? `★ ${sum.average.toFixed(1)} (${sum.count})` : '';
    section.querySelector('#lv-rev-summary').innerHTML = `
      <div class="lv-rev-head">
        <div class="lv-rev-avg">
          <div class="mono-tabular" style="font-size:2.2rem;font-weight:800;line-height:1">${sum.average ? sum.average.toFixed(1) : '—'}</div>
          <div style="margin:6px 0 4px">${starsHtml(sum.average)}</div>
          <div style="font-size:.78rem;color:var(--text-muted)">${sum.count} review${sum.count === 1 ? '' : 's'}</div>
        </div>
        <div class="lv-rev-bars" aria-hidden="true">
          ${[5, 4, 3, 2, 1].map((n) => `
          <div class="lv-rev-bar-row">
            <span class="mono-tabular" style="width:26px">${n}★</span>
            <span class="lv-rev-bar"><i style="width:${sum.count ? Math.round((sum.distribution[n] / sum.count) * 100) : 0}%"></i></span>
            <span class="mono-tabular" style="width:28px;text-align:right">${sum.distribution[n]}</span>
          </div>`).join('')}
        </div>
      </div>`;
    const visible = showAll ? reviews : reviews.slice(0, 4);
    section.querySelector('#lv-rev-list').innerHTML = `
      <div style="margin-top:8px">
      ${visible.map((r) => `
        <article class="lv-rev-item">
          <span class="avatar-circle" aria-hidden="true" style="flex-shrink:0">${escapeHtml(getInitials(r.name || 'Reader'))}</span>
          <div style="min-width:0;flex:1">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <strong style="font-size:.92rem;overflow-wrap:anywhere">${escapeHtml(r.name || 'Reader')}</strong>
              ${r.demo
                ? '<span style="font-size:.62rem;font-weight:800;letter-spacing:.08em;padding:2px 7px;border-radius:999px;color:var(--brand-gold);border:1px solid var(--brand-gold-border,rgba(201,162,39,.45))">DEMO</span>'
                : '<span style="font-size:.72rem;color:var(--text-muted)">on this device</span>'}
              <span style="margin-left:auto;font-size:.76rem;color:var(--text-muted)">${escapeHtml(fmtDate(r.createdAt))}</span>
            </div>
            <div style="margin:3px 0">${starsHtml(r.rating, '.92rem')}</div>
            ${r.title ? `<div style="font-weight:700;font-size:.9rem;margin-bottom:3px;overflow-wrap:anywhere">${escapeHtml(r.title)}</div>` : ''}
            <p style="margin:0;color:var(--text-secondary);font-size:.9rem;line-height:1.65;overflow-wrap:anywhere">${escapeHtml(r.body)}</p>
            ${!r.demo ? `<button type="button" class="btn-glass" data-del-review="${escapeHtml(r.id)}"
              style="min-height:34px;padding:0 12px;margin-top:8px;font-size:.8rem"
              aria-label="Delete your review">Delete my review</button>` : ''}
          </div>
        </article>`).join('')}
      </div>
      ${reviews.length > 4 ? `<button type="button" class="btn-glass" id="lv-rev-toggle" style="margin-top:12px;min-height:40px">
        ${showAll ? 'Show fewer reviews' : `Show all ${reviews.length} reviews`}</button>` : ''}`;
    section.querySelector('#lv-rev-toggle')?.addEventListener('click', () => { showAll = !showAll; draw(); });
    section.querySelectorAll('[data-del-review]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (deleteLocalReview(item.identifier, btn.dataset.delReview)) {
          showToast('Your review was deleted');
          draw();
        } else showToast('Could not delete that review');
      });
    });
  };

  const paintStars = () => {
    section.querySelectorAll('[data-star]').forEach((b) => {
      const on = Number(b.dataset.star) <= myRating;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', String(Number(b.dataset.star) === myRating));
    });
    const lbl = section.querySelector('#lv-rev-star-lbl');
    if (lbl) lbl.textContent = myRating ? `${myRating} — ${STAR_LABELS[myRating]}` : 'Tap to rate';
  };
  section.querySelectorAll('[data-star]').forEach((b) => {
    b.addEventListener('click', () => { myRating = Number(b.dataset.star); paintStars(); });
  });

  section.querySelector('#lv-rev-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const err = section.querySelector('#lv-rev-error');
    err.style.display = 'none';
    try {
      addReview({
        identifier: item.identifier,
        rating: myRating,
        title: section.querySelector('#lv-rev-title').value,
        body: section.querySelector('#lv-rev-body').value,
        name: section.querySelector('#lv-rev-name')?.value || '',
        user
      });
      showAll = true;
      myRating = 0;
      paintStars();
      section.querySelector('#lv-rev-title').value = '';
      section.querySelector('#lv-rev-body').value = '';
      draw();
      showToast('Thanks — your review is posted on this device');
      section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (ex) {
      err.textContent = ex?.message || 'Could not post your review.';
      err.style.display = 'block';
    }
  });

  draw();
}
