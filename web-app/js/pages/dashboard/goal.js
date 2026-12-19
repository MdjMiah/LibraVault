/** Dashboard section: Yearly reading goal. */
import { icon } from '../../utils/format.js?v=20261219s';
import { goalWidgetHtml, bindGoalWidget } from '../../components/collectionWidgets.js?v=20261219s';
import { goalProgress } from '../../services/goalService.js?v=20261219s';

/* Scoped to #dash-goal so no shared stylesheet is touched. The widget
   markup itself lives in collectionWidgets.js; these rules give it a
   card shell, a larger responsive ring, 44px+ touch targets, and fix
   long book titles overflowing the row (the inner <a> was not
   ellipsised, so it pushed past the viewport at 320–1024px). */
const CSS = `
#dash-goal{max-width:1180px}
#dash-goal .gl-head{display:flex;align-items:flex-start;gap:14px;margin-bottom:20px}
#dash-goal .gl-head-ic{flex:0 0 46px;width:46px;height:46px;border-radius:14px;display:flex;
  align-items:center;justify-content:center;color:var(--brand-gold);
  border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft)}
#dash-goal .gl-head h2{margin:2px 0 3px;font-size:clamp(1.25rem,2.4vw,1.55rem);
  line-height:1.2;color:var(--text-primary)}
#dash-goal .gl-head .sub{margin:0;color:var(--text-muted);font-size:.92rem;line-height:1.55}
#dash-goal .gl-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:14px}
#dash-goal .gl-stat{min-width:0;padding:16px 18px;border-radius:18px;border:1px solid var(--card-border);
  background:linear-gradient(160deg,var(--card-top),var(--card-bottom));box-shadow:var(--card-shadow)}
#dash-goal .gl-stat .n{font-size:clamp(1.4rem,2.6vw,1.8rem);font-weight:800;line-height:1.1;
  color:var(--text-primary);font-variant-numeric:tabular-nums}
#dash-goal .gl-stat .n .unit{font-size:.88rem;font-weight:700;color:var(--text-muted)}
#dash-goal .gl-stat .l{margin-top:4px;font-size:.85rem;font-weight:700;color:var(--text-secondary);line-height:1.4}
#dash-goal .gl-bar{height:8px;border-radius:99px;background:var(--pill-bg);
  border:1px solid var(--divider-subtle);overflow:hidden;margin-top:10px}
#dash-goal .gl-bar i{display:block;height:100%;border-radius:99px;
  background:linear-gradient(90deg,var(--brand-gold-highlight),var(--brand-gold))}
#dash-goal [data-lv-goal] .lvgoal-wrap{gap:26px;padding:24px;border-radius:22px;
  border:1px solid var(--card-border);box-shadow:var(--card-shadow);
  background:radial-gradient(110% 170% at 0% 0%,var(--brand-gold-soft),transparent 52%),
    linear-gradient(160deg,var(--card-top),var(--card-bottom))}
#dash-goal .lvgoal-ring{flex:0 0 clamp(140px,20vw,176px);width:clamp(140px,20vw,176px);
  height:clamp(140px,20vw,176px)}
#dash-goal .lvgoal-ring svg{width:100%;height:100%;display:block}
#dash-goal .lvgoal-ring circle:first-child{stroke:var(--divider-subtle)}
#dash-goal .lvgoal-ring circle:last-child{filter:drop-shadow(0 0 6px var(--brand-gold-soft))}
#dash-goal .lvgoal-ring .big{font-size:clamp(1.6rem,3vw,2rem);font-variant-numeric:tabular-nums}
#dash-goal .lvgoal-main{flex:1 1 300px}
#dash-goal .lvgoal-main p{font-size:.97rem}
#dash-goal .lvgoal-presets{gap:9px}
#dash-goal .lvgoal-preset{min-height:46px;padding:10px 18px;font-size:.9rem;border-radius:13px;
  transition:border-color .18s ease,transform .18s ease}
#dash-goal .lvgoal-preset:hover{border-color:var(--card-border-hover);transform:translateY(-1px)}
#dash-goal .lvgoal-preset:focus-visible,#dash-goal .lvgoal-mini:focus-visible,
#dash-goal .lvcol-btn:focus-visible{outline:2px solid var(--brand-gold);outline-offset:2px}
#dash-goal .lvcol-form{gap:10px;align-items:stretch}
#dash-goal .lvcol-input{min-height:50px;border-radius:13px}
#dash-goal .lvcol-input:focus{border-color:var(--brand-gold);box-shadow:0 0 0 3px var(--brand-gold-soft)}
#dash-goal [data-lv-goal] .btn-gold{min-height:50px;padding:12px 22px;border-radius:13px}
#dash-goal .lvcol-btn{min-height:50px;border-radius:13px;justify-content:center}
#dash-goal .lvgoal-h{margin:26px 0 12px;font-size:1.02rem;display:flex;align-items:center;gap:10px}
#dash-goal .lvgoal-h::after{content:"";flex:1;height:1px;background:var(--divider-subtle)}
#dash-goal .lvgoal-books{gap:12px;margin-top:0}
#dash-goal .lvgoal-book{padding:12px 14px;border-radius:16px;box-shadow:var(--card-shadow);
  background:linear-gradient(160deg,var(--card-top),var(--card-bottom))}
#dash-goal .lvgoal-book .grow{min-width:0}
#dash-goal .lvgoal-book .t a{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#dash-goal .lvgoal-book .t a:hover{color:var(--brand-gold)}
#dash-goal .lvgoal-mini{min-height:44px;padding:9px 16px;font-size:.85rem}
#dash-goal .lvcol-note{font-size:.9rem}
@media (max-width:640px){
  #dash-goal .gl-head{gap:11px;margin-bottom:16px}
  #dash-goal .gl-head-ic{flex-basis:40px;width:40px;height:40px;border-radius:12px}
  #dash-goal .gl-stats{gap:10px}
  #dash-goal .gl-stat{padding:14px}
  #dash-goal [data-lv-goal] .lvgoal-wrap{flex-direction:column;align-items:center;
    text-align:center;padding:22px 18px;gap:18px}
  #dash-goal .lvgoal-main{flex-basis:auto;width:100%}
  #dash-goal .lvgoal-presets{justify-content:center}
  #dash-goal .lvcol-form{justify-content:center}
  #dash-goal .lvcol-btn{flex:1 1 100%}
}
@media (max-width:480px){
  #dash-goal .gl-stats{grid-template-columns:repeat(3,minmax(0,1fr))}
  #dash-goal .gl-stat .l{font-size:.78rem}
  #dash-goal .lvgoal-presets{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));width:100%}
  #dash-goal .lvgoal-preset{width:100%}
  #dash-goal .lvcol-input{flex:1 1 130px!important}
  #dash-goal [data-lv-goal] .btn-gold{flex:1 1 auto}
}
@media (max-width:420px){
  #dash-goal .lvgoal-book{flex-wrap:wrap}
  #dash-goal .lvgoal-mini{flex:1 1 100%;width:100%}
}
@media (prefers-reduced-motion:reduce){
  #dash-goal .lvgoal-preset{transition:none}
  #dash-goal .lvgoal-preset:hover{transform:none}
}
`;

function statsHtml() {
  const p = goalProgress();
  const pace = p.target
    ? (p.remaining === 0 ? 'Goal reached — raise it to keep going'
      : `${p.remaining} book${p.remaining === 1 ? '' : 's'} left in ${p.year}`)
    : `No ${p.year} goal set yet`;
  return `
      <div class="gl-stat">
        <div class="n">${p.done}<span class="unit"> books</span></div>
        <div class="l">Finished in ${p.year}</div>
      </div>
      <div class="gl-stat">
        <div class="n">${p.target || '—'}<span class="unit"> books</span></div>
        <div class="l">Yearly target</div>
      </div>
      <div class="gl-stat">
        <div class="n">${p.target ? `${p.pct}%` : '—'}</div>
        <div class="l">${pace}</div>
        <div class="gl-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100"
          aria-valuenow="${p.pct}" aria-label="Yearly goal progress, ${p.pct} percent">
          <i style="width:${p.pct}%"></i>
        </div>
      </div>`;
}

export function render() {
  return `
    <section class="dash-section" id="dash-goal">
      <style>${CSS}</style>
      <div class="gl-head">
        <span class="gl-head-ic" aria-hidden="true">${icon('trophy', 22)}</span>
        <div>
          <h2>Yearly reading goal</h2>
          <p class="sub">How many books will you finish this year? Mark books finished here, on a book's page, or in a collection.</p>
        </div>
      </div>
      <div class="gl-stats" id="dash-goal-stats">${statsHtml()}</div>
      ${goalWidgetHtml()}
    </section>`;
}

export function bind(root) {
  bindGoalWidget(root);
  // The widget re-renders itself on preset/finish changes; keep the
  // summary stats above it in sync without touching the widget code.
  const stats = root.querySelector('#dash-goal-stats');
  const wrap = root.querySelector('[data-lv-goal]');
  if (!stats || !wrap || typeof MutationObserver === 'undefined') return;
  const obs = new MutationObserver(() => {
    if (!wrap.isConnected) { obs.disconnect(); return; }
    stats.innerHTML = statsHtml();
  });
  obs.observe(wrap, { childList: true });
}
