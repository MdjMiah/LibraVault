/**
 * Public Features Page (/features)
 * Available-now features + clearly marked upcoming/planned features.
 * Content lives in js/data/features.js — append there, not here.
 */
import { AVAILABLE_FEATURES, UPCOMING_FEATURES } from '../data/features.js?v=20261219r';
import { escapeHtml, icon } from '../utils/format.js?v=20261219r';
import { updatePageSeo } from '../utils/seo.js?v=20261219r';

const card = (f, upcoming = false) => `
  <article class="feat-card${upcoming ? ' feat-soon' : ''}">
    <div class="feat-icon">${icon(f.icon, 22)}</div>
    <div class="feat-body">
      <h3>${escapeHtml(f.title)}${f.tag ? ` <span class="feat-tag">${escapeHtml(f.tag)}</span>` : ''}</h3>
      <p>${escapeHtml(f.desc)}</p>
      ${upcoming
        ? '<span class="feat-badge-soon">Coming soon — not available yet</span>'
        : (f.href ? `<a class="feat-try" href="${f.href}" data-nav>Try it ${icon('chevronRight', 14)}</a>` : '<span class="feat-badge-live">Available now</span>')}
    </div>
  </article>`;

export function renderFeaturesPage({ root }) {
  updatePageSeo({
    title: 'Features | LibraVault',
    description: 'Everything LibraVault can do today — books, audiobooks, cinema, reader, players, library, PWA — and what is coming next.'
  });

  root.innerHTML = `
  <style>
    .feat-hero{text-align:center;padding:34px 18px 8px}
    .feat-hero .eyebrow{color:var(--brand-gold);letter-spacing:.18em;text-transform:uppercase;font-size:.72rem;font-weight:700}
    .feat-hero h1{font-size:clamp(1.7rem,4.5vw,2.6rem);margin:10px 0 8px;color:var(--text-primary)}
    .feat-hero p{color:var(--text-secondary);max-width:640px;margin:0 auto;line-height:1.65}
    .feat-section{max-width:1180px;margin:30px auto 0;padding:0 4px}
    .feat-section>h2{display:flex;align-items:center;gap:10px;font-size:1.25rem;color:var(--text-primary);margin:0 0 4px}
    .feat-section>h2 .feat-count{color:var(--brand-gold);font-size:.85rem;border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft);border-radius:999px;padding:2px 10px}
    .feat-section>.feat-sub{color:var(--text-muted);margin:0 0 18px;font-size:.92rem}
    .feat-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(320px,100%),1fr));gap:16px}
    .feat-card{display:flex;gap:14px;padding:18px;border-radius:18px;border:1px solid var(--card-border);
      background:linear-gradient(160deg,var(--card-top),var(--card-bottom));box-shadow:var(--card-shadow);
      transition:border-color .2s,transform .2s}
    .feat-card:hover{border-color:var(--card-border-hover);transform:translateY(-2px)}
    .feat-icon{flex:0 0 46px;width:46px;height:46px;border-radius:14px;display:flex;align-items:center;justify-content:center;
      color:var(--brand-gold);background:var(--brand-gold-soft);border:1px solid var(--brand-gold-border)}
    .feat-body{min-width:0}
    .feat-body h3{margin:2px 0 6px;font-size:1.02rem;color:var(--text-primary);display:flex;flex-wrap:wrap;gap:8px;align-items:center}
    .feat-tag{font-size:.66rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--brand-gold);
      border:1px solid var(--brand-gold-border);border-radius:999px;padding:2px 8px}
    .feat-body p{margin:0 0 12px;color:var(--text-secondary);line-height:1.6;font-size:.92rem}
    .feat-try{display:inline-flex;align-items:center;gap:4px;color:var(--brand-gold);font-weight:700;font-size:.88rem;text-decoration:none}
    .feat-try:hover{text-decoration:underline}
    .feat-badge-live{color:var(--brand-emerald);font-size:.8rem;font-weight:700}
    .feat-soon{opacity:.82;border-style:dashed}
    .feat-soon .feat-icon{color:var(--text-muted);background:transparent;border-color:var(--card-border)}
    .feat-badge-soon{display:inline-block;color:var(--text-muted);border:1px dashed var(--card-border);
      border-radius:999px;padding:3px 10px;font-size:.76rem;font-weight:700}
    .feat-foot{text-align:center;color:var(--text-muted);margin:36px auto 10px;font-size:.9rem}
    .feat-foot a{color:var(--brand-gold)}
    @media (max-width:480px){.feat-card{padding:15px}.feat-icon{flex-basis:40px;width:40px;height:40px}}
    /* Section D: "Try it" was a 22px tap target */
    @media (max-width:767px){.feat-try{min-height:40px;padding:8px 2px}.feat-foot a{display:inline-block;padding:8px 2px}}
  </style>
  <section class="feat-hero fade-in-up">
    <div class="eyebrow">LibraVault Features</div>
    <h1>Everything LibraVault can do</h1>
    <p>Open books, audiobooks, cinema and images from the Internet Archive — free, in your browser, on every device. Here is what works today, and what is on the way.</p>
  </section>

  <section class="feat-section" aria-labelledby="feat-now">
    <h2 id="feat-now">${icon('check', 20)} Available now <span class="feat-count">${AVAILABLE_FEATURES.length} features</span></h2>
    <p class="feat-sub">Live on ebookmela.co.in right now — tap “Try it” to open each one.</p>
    <div class="feat-grid">${AVAILABLE_FEATURES.map((f) => card(f)).join('')}</div>
  </section>

  <section class="feat-section" aria-labelledby="feat-soon">
    <h2 id="feat-soon">${icon('clock', 20)} Coming soon <span class="feat-count">${UPCOMING_FEATURES.length} planned</span></h2>
    <p class="feat-sub">Planned and in development — these are <strong>not available yet</strong>. No dates promised; they will move up here when they ship.</p>
    <div class="feat-grid">${UPCOMING_FEATURES.map((f) => card(f, true)).join('')}</div>
  </section>

  <p class="feat-foot">Want the history of every change? See the <a href="/updates" data-nav>Version &amp; Updates</a> page.</p>`;
}
