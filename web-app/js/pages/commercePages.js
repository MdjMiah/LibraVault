/**
 * Commerce + engagement pages (specialist C):
 *  /wishlist — saved products, price alerts, demo price-drop simulation
 *  /quiz     — daily Bengali+English quiz (timer, score, leaderboard points)
 *  /redeem   — Gift Pro checkout + redeem a gift code (also /gift)
 */
import { escapeHtml, icon, getCoverPalette, getInitials } from '../utils/format.js?v=20261222a';
import { updatePageSeo } from '../utils/seo.js?v=20261222a';
import { showToast } from '../components/ui.js?v=20261222a';
import { authStore } from '../store/authStore.js?v=20261222a';
import { listProducts } from '../services/dataService.js?v=20261222a';
import { recordReaderActivity } from '../services/activityService.js?v=20261222a';
import {
  COMMERCE_CSS, heartButtonHtml, bindWishlistHearts,
  mountGiftPro, mountRedeemGift, mountNewsletter
} from '../components/commerceWidgets.js?v=20261222a';
import {
  listWishlist, removeFromWishlist, refreshWishlistPrices,
  listPriceAlerts, removePriceAlert, simulatePriceDrop, clearDemoPrice, demoPriceFor,
  dailyQuizQuestions, scoreQuiz, recordQuizResult, bestQuizToday,
  QUIZ_SECONDS_PER_QUESTION
} from '../services/commerceService.js?v=20261222a';

const esc = escapeHtml;
const inr = (n) => '₹' + (Number(n) || 0).toLocaleString('en-IN',
  { maximumFractionDigits: (Number(n) || 0) % 1 ? 2 : 0 });
const currentUser = () => { try { return authStore.currentUser(); } catch { return null; } };

const PAGE_CSS = `
.lvx-wrap{max-width:1080px;margin:0 auto;padding:8px 4px 34px}
.lvx-hero{text-align:center;padding:32px 16px 6px}
.lvx-hero .eyebrow{color:var(--brand-gold);letter-spacing:.18em;text-transform:uppercase;font-size:.72rem;font-weight:700}
.lvx-hero h1{font-size:clamp(1.8rem,5vw,2.7rem);margin:10px 0 8px;color:var(--text-primary)}
.lvx-hero h1 em{font-style:normal;color:var(--brand-gold)}
.lvx-hero p{color:var(--text-secondary);max-width:640px;margin:0 auto;line-height:1.65}
.lvx-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(250px,100%),1fr));gap:16px;margin-top:24px}
.lvx-prod{position:relative;display:flex;flex-direction:column;border-radius:19px;overflow:hidden;
  border:1px solid var(--card-border);background:linear-gradient(160deg,var(--card-top),var(--card-bottom));
  box-shadow:var(--card-shadow)}
.lvx-prod-cover{position:relative;aspect-ratio:16/10;display:flex;align-items:center;justify-content:center;overflow:hidden;text-decoration:none}
.lvx-prod-cover img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:center}
.lvx-prod-cover:has(img) .lvx-prod-mark{visibility:hidden}
.lvx-prod-mark{font-family:var(--font-editorial);font-size:2.6rem;font-weight:700;color:rgba(255,244,214,.92);
  text-shadow:0 4px 22px rgba(0,0,0,.45);line-height:1}
.lvx-prod-body{display:flex;flex-direction:column;gap:6px;padding:16px;flex:1}
.lvx-prod-cat{font-size:.7rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--brand-gold)}
.lvx-prod-name{margin:0;font-size:1.02rem;line-height:1.4}
.lvx-prod-name a{color:var(--text-primary);text-decoration:none}
.lvx-prod-price{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.lvx-prod-price .now{font-size:1.14rem;font-weight:800;color:var(--text-primary)}
.lvx-prod-price .was{color:var(--text-muted);text-decoration:line-through;font-size:.92rem}
.lvx-prod-price .demo{color:var(--brand-emerald);font-weight:800;font-size:.88rem}
.lvx-prod-actions{margin-top:auto;padding-top:10px;display:flex;gap:8px;flex-wrap:wrap}
.lvx-empty{max-width:560px;margin:26px auto;padding:30px 24px;text-align:center;border-radius:19px;
  border:1px dashed var(--card-border);color:var(--text-secondary);line-height:1.65}
.lvx-empty h2{color:var(--text-primary);margin:0 0 8px;font-size:1.2rem}
.lvx-empty .row{display:flex;gap:9px;flex-wrap:wrap;justify-content:center;margin-top:18px}
.lvx-section{margin-top:34px}
.lvx-section>h2{display:flex;align-items:center;gap:10px;font-size:1.22rem;color:var(--text-primary);margin:0 0 4px}
.lvx-section>h2 .ic{color:var(--brand-gold);display:inline-flex}
.lvx-section>.sub{color:var(--text-muted);margin:0 0 16px;font-size:.92rem;line-height:1.6}
.lvx-foot{text-align:center;color:var(--text-muted);margin:32px auto 6px;font-size:.92rem;line-height:1.7}
.lvx-foot a{color:var(--brand-gold);font-weight:700}
.lvx-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(340px,100%),1fr));gap:16px;margin-top:24px;align-items:start}
/* quiz */
.lvx-quiz{max-width:720px;margin:24px auto 0}
.lvx-quiz-meta{display:flex;gap:9px;flex-wrap:wrap;align-items:center;justify-content:space-between;margin-bottom:14px}
.lvx-progress{height:8px;border-radius:99px;background:var(--pill-bg);overflow:hidden;margin-bottom:18px}
.lvx-progress i{display:block;height:100%;border-radius:99px;transition:width .35s ease;
  background:linear-gradient(90deg,var(--brand-gold-highlight),var(--brand-gold),var(--brand-gold-deep))}
.lvx-timer{display:inline-flex;align-items:center;gap:6px;font-weight:800;color:var(--brand-gold);
  border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft);border-radius:999px;padding:5px 13px}
.lvx-timer.low{color:var(--brand-crimson);border-color:var(--brand-crimson);background:transparent}
.lvx-q{font-size:clamp(1.15rem,3.4vw,1.45rem);line-height:1.5;color:var(--text-primary);margin:6px 0 18px;font-weight:700}
.lvx-opts{display:grid;gap:10px}
.lvx-opt{display:flex;gap:11px;align-items:center;text-align:left;min-height:54px;padding:12px 16px;border-radius:15px;
  border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-primary);
  font:inherit;font-size:1rem;line-height:1.45;cursor:pointer;transition:all var(--transition-fast)}
.lvx-opt:hover:not(:disabled){border-color:var(--brand-gold);transform:translateY(-1px)}
.lvx-opt .key{flex:0 0 auto;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;
  font-weight:800;font-size:.85rem;border:1px solid var(--card-border);color:var(--brand-gold)}
.lvx-opt.right{border-color:var(--brand-emerald);background:color-mix(in srgb,var(--brand-emerald) 14%,transparent)}
.lvx-opt.wrong{border-color:var(--brand-crimson);background:color-mix(in srgb,var(--brand-crimson) 12%,transparent)}
.lvx-opt:disabled{cursor:default;opacity:.92}
.lvx-explain{margin-top:15px;padding:13px 15px;border-radius:14px;line-height:1.65;font-size:.93rem;
  border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft);color:var(--text-secondary)}
.lvx-score{text-align:center;padding:10px 4px}
.lvx-score .big{font-size:3rem;font-weight:800;color:var(--brand-gold);line-height:1.1}
.lvx-review{list-style:none;margin:18px 0 0;padding:0;display:grid;gap:9px;text-align:left}
.lvx-review li{padding:12px 14px;border-radius:13px;border:1px solid var(--card-border);
  color:var(--text-secondary);font-size:.92rem;line-height:1.6}
.lvx-review b{color:var(--text-primary)}
@media (max-width:430px){.lvx-grid{grid-template-columns:repeat(auto-fill,minmax(min(158px,100%),1fr));gap:12px}}
`;

/* ───────────────────────── /wishlist ───────────────────────── */

export function renderWishlistPage({ root }) {
  updatePageSeo({
    title: 'My Wishlist | LibraVault',
    description: 'Products you saved with the heart button, plus your price-drop alerts.'
  });
  const user = currentUser();
  const owner = user?.id || 'guest';
  let alive = true;

  const paint = () => {
    if (!alive || !root.querySelector('[data-lv-page="wishlist"]')) return;
    const items = listWishlist(owner);
    const alerts = listPriceAlerts(user?.email || '');
    const card = (w) => {
      const [c1, c2] = getCoverPalette(w.id || w.name);
      const demo = demoPriceFor(w.id);
      return `
      <article class="lvx-prod">
        ${heartButtonHtml(w, user)}
        <a class="lvx-prod-cover" href="/product/${encodeURIComponent(w.id)}" data-nav
           style="background:linear-gradient(150deg,${c1},${c2})" aria-label="${esc(w.name)}">
          ${w.image ? `<img src="${esc(w.image)}" alt="" width="320" height="200" loading="lazy" decoding="async" onerror="this.remove()" />` : ''}
          <span class="lvx-prod-mark" aria-hidden="true">${esc(w.emoji || getInitials(w.name))}</span>
        </a>
        <div class="lvx-prod-body">
          <span class="lvx-prod-cat">${esc(w.category || 'Shop')}</span>
          <h2 class="lvx-prod-name"><a href="/product/${encodeURIComponent(w.id)}" data-nav>${esc(w.name)}</a></h2>
          <div class="lvx-prod-price">
            <span class="now">${inr(w.price)}</span>
            ${w.mrp > w.price ? `<span class="was">${inr(w.mrp)}</span>` : ''}
            ${demo ? `<span class="demo">Demo price ${inr(demo)}</span>` : ''}
          </div>
          <div class="lvx-prod-actions">
            <a class="btn-gold" href="/product/${encodeURIComponent(w.id)}" data-nav
               style="min-height:40px;padding:0 16px">View / buy</a>
            <button type="button" class="lvx-mini-btn" data-lvx-sim="${esc(w.id)}"
              title="Demo only: pretend this price just dropped 15%">Simulate drop (demo)</button>
            ${demo ? `<button type="button" class="lvx-mini-btn" data-lvx-sim-clear="${esc(w.id)}">Reset demo</button>` : ''}
          </div>
        </div>
      </article>`;
    };

    root.innerHTML = `
    <style>${COMMERCE_CSS}${PAGE_CSS}</style>
    <div class="lvx-wrap" data-lv-page="wishlist">
      <section class="lvx-hero fade-in-up">
        <div class="eyebrow">LibraVault Shop</div>
        <h1>My <em>wishlist</em></h1>
        <p>${user
          ? 'Everything you hearted in the shop, kept on this device for your account.'
          : 'Everything you hearted in the shop, kept on this device. Log in to keep it under your account name.'}</p>
      </section>

      ${items.length
        ? `<div class="lvx-grid">${items.map(card).join('')}</div>`
        : `<div class="lvx-empty">
             <h2>Nothing wishlisted yet</h2>
             <p>Tap the heart on any product in the shop and it will wait for you here —
                with price-drop alerts when you want them.</p>
             <div class="row">
               <a class="btn-gold" href="/products" data-nav>Browse the shop</a>
               <a class="btn-glass" href="/" data-nav>Explore the archive</a>
             </div>
           </div>`}

      <section class="lvx-section" aria-labelledby="lvx-alerts-h">
        <h2 id="lvx-alerts-h"><span class="ic">${icon('bell', 20)}</span> My price alerts</h2>
        <p class="sub">${user
          ? `Alerts for ${esc(user.email || '')} on this device. Set new ones from any product page.`
          : 'Log in to see alerts saved under your email, or set one from any product page.'}
          <b style="color:var(--brand-gold)">Demo:</b> use “Simulate drop” to see an alert trigger —
          no real email is sent until a mail service is connected.</p>
        ${alerts.length ? `<ul class="lvx-alert-list">${alerts.map((a) => `
          <li><span class="grow"><a href="/product/${encodeURIComponent(a.productId)}" data-nav
              style="color:var(--brand-gold);font-weight:700">${esc(a.productName)}</a>
              · ${esc(a.email)} · target ${inr(a.targetPrice)}
              ${a.status === 'triggered'
                ? `· <span class="lvx-pill hit">Triggered at ${inr(a.notifiedPrice)}</span>`
                : '· <span class="lvx-pill">Watching</span>'}</span>
            <button type="button" class="lvx-mini-btn danger" data-lvx-alert-remove="${esc(a.id)}">Remove</button>
          </li>`).join('')}</ul>`
        : `<div class="lvx-empty" style="margin-top:6px">
             <h2>No price alerts yet</h2>
             <p>Open a product and set a target price — we will flag it here when it drops.</p>
             <div class="row"><a class="btn-gold" href="/products" data-nav>Find a product</a></div>
           </div>`}
      </section>

      <p class="lvx-foot">
        <a href="/products" data-nav>All products</a> · <a href="/library" data-nav>My Library</a> ·
        <a href="/pro" data-nav>Go Pro</a> · <a href="/quiz" data-nav>Daily quiz</a>
      </p>
    </div>`;

    const byId = new Map(items.map((w) => [String(w.id), w]));
    bindWishlistHearts(root, (id) => byId.get(String(id)), {
      user,
      onChange: ({ added, product }) => { if (!added) { removeFromWishlist(product.id, owner); paint(); } }
    });
    root.querySelectorAll('[data-lvx-sim]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const w = byId.get(btn.dataset.lvxSim);
        const res = simulatePriceDrop(w, 15);
        if (!res.ok) { showToast(res.error); return; }
        showToast(res.triggered.length
          ? `Demo drop to ${inr(res.newPrice)} — ${res.triggered.length} alert(s) triggered!`
          : `Demo drop to ${inr(res.newPrice)} — no alert target met yet`);
        paint();
      });
    });
    root.querySelectorAll('[data-lvx-sim-clear]').forEach((btn) => {
      btn.addEventListener('click', () => { clearDemoPrice(btn.dataset.lvxSimClear); paint(); });
    });
    root.querySelectorAll('[data-lvx-alert-remove]').forEach((btn) => {
      btn.addEventListener('click', () => {
        removePriceAlert(btn.dataset.lvxAlertRemove);
        showToast('Price alert removed');
        paint();
      });
    });
  };

  root.innerHTML = `<style>${COMMERCE_CSS}${PAGE_CSS}</style>
    <div class="lvx-wrap" data-lv-page="wishlist">
      <div class="lvx-grid" aria-hidden="true">
        <div class="skeleton" style="aspect-ratio:4/5;min-height:230px;border-radius:19px"></div>
        <div class="skeleton" style="aspect-ratio:4/5;min-height:230px;border-radius:19px"></div>
      </div>
      <p class="sr-only" role="status">Loading wishlist…</p>
    </div>`;

  // Refresh snapshot prices from the catalogue, then paint either way.
  listProducts()
    .then((list) => { refreshWishlistPrices(Array.isArray(list) ? list : []); })
    .catch(() => {})
    .finally(paint);

  return () => { alive = false; };
}

/* ───────────────────────── /quiz ───────────────────────── */

export function renderQuizPage({ root }) {
  updatePageSeo({
    title: 'Daily Quiz | LibraVault',
    description: 'Five Bengali + English book and general-knowledge questions every day. Earn leaderboard points for correct, fast answers.'
  });
  const user = currentUser();
  const readerId = user?.id || 'guest';
  let alive = true;
  let attempt = 0;
  let timer = null;

  const stopTimer = () => { if (timer) { clearInterval(timer); timer = null; } };

  const shell = (inner) => `
    <style>${COMMERCE_CSS}${PAGE_CSS}</style>
    <div class="lvx-wrap" data-lv-page="quiz">
      <section class="lvx-hero fade-in-up">
        <div class="eyebrow">প্রতিদিনের কুইজ · Daily Quiz</div>
        <h1>Five questions. <em>Beat the clock.</em></h1>
        <p>বই ও সাধারণ জ্ঞান — Bengali + English mix, a fresh set every day.
           10 points per correct answer, up to 5 speed bonus. Your best score
           today counts on the <a href="/leaderboard" data-nav style="color:var(--brand-gold);font-weight:700">leaderboard</a>.</p>
      </section>
      <div class="lvx-quiz">${inner}</div>
      <p class="lvx-foot">
        <a href="/leaderboard" data-nav>Leaderboard</a> · <a href="/books" data-nav>Read a book</a> ·
        <a href="/bengali" data-nav>বাংলা সংগ্রহ</a> · <a href="/" data-nav>Explore</a>
      </p>
    </div>`;

  const startScreen = () => {
    stopTimer();
    const best = bestQuizToday(readerId);
    root.innerHTML = shell(`
      <section class="lvx-card" style="text-align:center">
        <h2 style="justify-content:center"><span class="ic">${icon('trophy', 22)}</span> আজকের কুইজ · Today's quiz</h2>
        <p class="lvx-sub">5 questions · ${QUIZ_SECONDS_PER_QUESTION} seconds each ·
          max 75 points${best
            ? `<br/>Your best today: <b style="color:var(--brand-gold)">${best.points} points</b>
               (${best.correct}/${best.total} correct) — retry to beat it; only the best counts.`
            : '<br/>No attempt yet today — your first score goes on the board.'}</p>
        <button type="button" class="btn-gold" data-lvx-quiz-start style="min-width:220px">
          ${icon('play', 17)} ${best ? 'Retry today’s quiz' : 'Start quiz'}</button>
        <p class="lvx-demo-note">${user
          ? 'Points are added to your reader activity and leaderboard rank.'
          : 'Playing as guest — points count on this device. Log in to keep them under your name.'}</p>
      </section>`);
    root.querySelector('[data-lvx-quiz-start]')?.addEventListener('click', play);
  };

  const play = () => {
    const { day, questions } = dailyQuizQuestions(new Date(), attempt);
    attempt += 1;
    const answers = questions.map(() => ({ selected: -1, secondsLeft: 0 }));
    const startedAt = Date.now();
    let idx = 0;
    let secondsLeft = QUIZ_SECONDS_PER_QUESTION;
    let locked = false;

    const finish = async () => {
      stopTimer();
      if (!alive) return;
      const result = scoreQuiz(questions, answers);
      const secondsUsed = Math.round((Date.now() - startedAt) / 1000);
      recordQuizResult({
        userId: readerId, name: user?.name || 'You (Guest)', day,
        correct: result.correct, total: result.total,
        points: result.points, secondsUsed
      });
      // Leaderboard/activity: day's best quiz score (force = retry may
      // improve it; the service keeps the max, so it never stacks).
      let banked = result.points;
      try {
        const row = await recordReaderActivity('quiz', { points: result.points, force: true });
        if (row && Number.isFinite(Number(row.extraPoints))) banked = Number(row.extraPoints);
      } catch { /* points still saved in quiz history */ }
      if (!alive || !root.querySelector('[data-lv-page="quiz"]')) return;
      const verdict = result.correct === result.total
        ? 'অসাধারণ! Perfect score!' : result.correct >= 3
          ? 'দারুণ! Great reading!' : result.correct >= 1
            ? 'ভালো চেষ্টা! Keep reading.' : 'আজ হলো না — কাল আবার! Tomorrow is a new set.';
      root.innerHTML = shell(`
        <section class="lvx-card">
          <div class="lvx-score">
            <div class="eyebrow" style="color:var(--brand-gold);letter-spacing:.18em;text-transform:uppercase;font-size:.72rem;font-weight:700">Result · ফলাফল</div>
            <div class="big">${result.points}<span style="font-size:1.2rem;color:var(--text-muted)"> / ${result.maxPoints} pts</span></div>
            <p class="lvx-sub" style="margin-bottom:4px"><b style="color:var(--text-primary)">${esc(verdict)}</b><br/>
              ${result.correct}/${result.total} correct · ${secondsUsed}s ·
              ${banked > result.points
                ? `today's banked best stays <b style="color:var(--brand-gold)">${banked} pts</b> on the leaderboard`
                : `<b style="color:var(--brand-gold)">${banked} pts</b> banked on the leaderboard for today`}</p>
            <div class="lvx-row" style="justify-content:center;margin-top:14px">
              <button type="button" class="btn-gold" data-lvx-quiz-retry>${icon('loop', 16)} Retry (reshuffled)</button>
              <a class="btn-glass" href="/leaderboard" data-nav>${icon('trophy', 16)} Leaderboard</a>
              <a class="btn-glass" href="/books" data-nav>${icon('books', 16)} Read a book</a>
            </div>
          </div>
          <ul class="lvx-review">
            ${questions.map((q, i) => {
              const r = result.review[i];
              return `<li>${r.correct ? '✅' : '❌'} <b>${esc(q.q)}</b><br/>
                ${r.correct
                  ? `Your answer: ${esc(q.options[r.selected])} · +${r.earned} pts`
                  : `${r.selected >= 0 ? `Your answer: ${esc(q.options[r.selected])} · ` : 'Timed out · '}Correct: <b>${esc(q.options[q.answer])}</b>`}
                <br/><span style="color:var(--text-muted)">${esc(q.explain)}</span></li>`;
            }).join('')}
          </ul>
        </section>`);
      root.querySelector('[data-lvx-quiz-retry]')?.addEventListener('click', play);
      showToast(`Quiz done — ${result.points} points`);
    };

    const next = () => {
      idx += 1;
      if (idx >= questions.length) { finish(); return; }
      ask();
    };

    const ask = () => {
      stopTimer();
      locked = false;
      secondsLeft = QUIZ_SECONDS_PER_QUESTION;
      const q = questions[idx];
      root.innerHTML = shell(`
        <section class="lvx-card" aria-labelledby="lvx-q-text">
          <div class="lvx-quiz-meta">
            <span class="lvx-pill">Question ${idx + 1} / ${questions.length}</span>
            <span class="lvx-pill">${esc(q.topic)} · ${q.lang === 'bn' ? 'বাংলা' : 'English'}</span>
            <span class="lvx-timer" data-lvx-timer role="timer" aria-label="Seconds left">
              ${icon('clock', 15)} <span data-lvx-timer-n>${secondsLeft}</span>s</span>
          </div>
          <div class="lvx-progress" aria-hidden="true">
            <i style="width:${Math.round((idx / questions.length) * 100)}%"></i></div>
          <p class="lvx-q" id="lvx-q-text">${esc(q.q)}</p>
          <div class="lvx-opts" role="group" aria-label="Answer options">
            ${q.options.map((opt, i) => `
              <button type="button" class="lvx-opt" data-lvx-opt="${i}">
                <span class="key">${'ABCD'[i]}</span><span>${esc(opt)}</span>
              </button>`).join('')}
          </div>
          <div data-lvx-feedback></div>
        </section>`);

      const timerEl = root.querySelector('[data-lvx-timer]');
      const timerN = root.querySelector('[data-lvx-timer-n]');
      timer = setInterval(() => {
        secondsLeft -= 1;
        if (timerN) timerN.textContent = String(Math.max(0, secondsLeft));
        if (timerEl && secondsLeft <= 5) timerEl.classList.add('low');
        if (secondsLeft <= 0) answer(-1);
      }, 1000);

      const answer = (selected) => {
        if (locked || !alive) return;
        locked = true;
        stopTimer();
        answers[idx] = { selected, secondsLeft: Math.max(0, secondsLeft) };
        const correct = selected === q.answer;
        root.querySelectorAll('[data-lvx-opt]').forEach((btn) => {
          const i = Number(btn.dataset.lvxOpt);
          btn.disabled = true;
          if (i === q.answer) btn.classList.add('right');
          else if (i === selected) btn.classList.add('wrong');
        });
        const fb = root.querySelector('[data-lvx-feedback]');
        if (fb) {
          fb.innerHTML = `<div class="lvx-explain" role="status">
            <b>${selected < 0 ? '⏰ Time up!' : correct ? '✅ ঠিক! Correct!' : '❌ ভুল — not quite.'}</b>
            ${esc(q.explain)}</div>
            <button type="button" class="btn-gold" data-lvx-next style="width:100%;margin-top:13px">
              ${idx + 1 >= questions.length ? 'See result' : 'Next question'} ${icon('chevronRight', 16)}</button>`;
          fb.querySelector('[data-lvx-next]')?.addEventListener('click', next);
          fb.querySelector('[data-lvx-next]')?.focus();
        }
      };

      root.querySelectorAll('[data-lvx-opt]').forEach((btn) => {
        btn.addEventListener('click', () => answer(Number(btn.dataset.lvxOpt)));
      });
    };

    ask();
  };

  startScreen();
  return () => { alive = false; stopTimer(); };
}

/* ───────────────────────── /redeem + /gift ───────────────────────── */

export function renderRedeemPage({ root, query }) {
  updatePageSeo({
    title: 'Gift Pro & Redeem | LibraVault',
    description: 'Gift LibraVault Pro to a friend, or redeem a gift code for instant, ad-free downloads.'
  });
  const user = currentUser();
  root.innerHTML = `
  <style>${COMMERCE_CSS}${PAGE_CSS}</style>
  <div class="lvx-wrap" data-lv-page="redeem">
    <section class="lvx-hero fade-in-up">
      <div class="eyebrow">LibraVault Pro</div>
      <h1>Gift it, or <em>redeem it</em></h1>
      <p>Pro removes the download countdown and ads. Buy it for a friend,
         or enter a gift code you received.</p>
    </section>
    <div class="lvx-two">
      <div data-lvx-gift-slot></div>
      <div>
        <div data-lvx-redeem-slot></div>
        <div data-lvx-news-slot style="margin-top:16px"></div>
      </div>
    </div>
    <p class="lvx-foot">
      <a href="/pro" data-nav>Pro plans</a> · <a href="/products" data-nav>Shop</a> ·
      <a href="/wishlist" data-nav>Wishlist</a> · <a href="/" data-nav>Explore the archive</a>
    </p>
  </div>`;
  mountGiftPro(root.querySelector('[data-lvx-gift-slot]'), { user });
  mountRedeemGift(root.querySelector('[data-lvx-redeem-slot]'), {
    user, prefill: query?.get('code') || ''
  });
  mountNewsletter(root.querySelector('[data-lvx-news-slot]'), { source: 'redeem', user });
}
