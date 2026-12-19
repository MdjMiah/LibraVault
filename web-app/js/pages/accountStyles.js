/** Shared styles for /login, /signup, /dashboard, /admin (dark/gold, responsive). */
export const ACCOUNT_CSS = `
.acct-wrap{max-width:1180px;margin:0 auto;padding:8px 4px 30px}
.acct-hero{text-align:center;padding:30px 16px 6px}
.acct-hero .eyebrow{color:var(--brand-gold);letter-spacing:.18em;text-transform:uppercase;font-size:.72rem;font-weight:700}
.acct-hero h1{font-size:clamp(1.7rem,4.5vw,2.5rem);margin:10px 0 8px;color:var(--text-primary)}
.acct-hero p{color:var(--text-secondary);max-width:660px;margin:0 auto;line-height:1.65}
.acct-note{max-width:660px;margin:18px auto 0;padding:13px 16px;border-radius:14px;text-align:left;
  border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft);
  color:var(--text-secondary);font-size:.88rem;line-height:1.6}
.acct-note b{color:var(--brand-gold)}
.acct-card{max-width:460px;margin:22px auto 0;padding:26px 24px;border-radius:20px;
  border:1px solid var(--card-border);background:linear-gradient(160deg,var(--card-top),var(--card-bottom));
  box-shadow:var(--card-shadow)}
.acct-field{margin-bottom:15px}
.acct-field label{display:block;font-size:.82rem;font-weight:700;color:var(--text-secondary);margin-bottom:6px}
.acct-field input{width:100%;box-sizing:border-box;padding:12px 14px;border-radius:12px;font-size:16px;
  border:1px solid var(--card-border);background:var(--input-bg);color:var(--text-primary);outline:none}
.acct-field input:focus{border-color:var(--brand-gold-border);box-shadow:0 0 0 3px var(--brand-gold-soft)}
.acct-submit{width:100%;padding:13px;border:0;border-radius:12px;cursor:pointer;font-size:1rem;font-weight:800;
  color:var(--text-inverse);background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold))}
.acct-submit:disabled{opacity:.6;cursor:wait}
.acct-error{display:none;margin-bottom:14px;padding:11px 14px;border-radius:12px;font-size:.88rem;line-height:1.55;
  border:1px solid rgba(242,104,119,.5);background:rgba(242,104,119,.12);color:var(--text-primary)}
.acct-error.show{display:block}
.acct-switch{text-align:center;margin-top:16px;color:var(--text-muted);font-size:.92rem}
.acct-switch a{color:var(--brand-gold);font-weight:700;text-decoration:none}
.acct-switch a:hover{text-decoration:underline}
.dash-head{display:flex;flex-wrap:wrap;gap:16px;align-items:center;justify-content:space-between;
  padding:26px 4px 6px}
.dash-profile{display:flex;gap:15px;align-items:center;min-width:0}
.dash-top-avatar{flex-basis:38px!important;width:38px!important;height:38px!important;font-size:.95rem}.dash-avatar{flex:0 0 58px;width:58px;height:58px;border-radius:50%;display:flex;align-items:center;justify-content:center;
  font-size:1.45rem;font-weight:800;color:var(--text-inverse);
  background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold-deep))}
.dash-profile h1{margin:0;font-size:clamp(1.35rem,3.6vw,1.9rem);color:var(--text-primary);overflow-wrap:anywhere}
.dash-profile p{margin:3px 0 0;color:var(--text-muted);font-size:.9rem;overflow-wrap:anywhere}
.dash-role{display:inline-block;margin-left:8px;padding:2px 10px;border-radius:999px;font-size:.68rem;font-weight:800;
  letter-spacing:.07em;text-transform:uppercase;color:var(--brand-gold);
  border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft);vertical-align:middle}
.dash-actions{display:flex;flex-wrap:wrap;gap:9px}
.dash-btn{display:inline-flex;align-items:center;gap:7px;padding:9px 16px;border-radius:999px;cursor:pointer;
  border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-primary);
  font-size:.88rem;font-weight:700;text-decoration:none}
.dash-btn:hover{border-color:var(--card-border-hover)}
.dash-btn.gold{border:0;color:var(--text-inverse);background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold))}
.dash-btn.danger{color:var(--brand-crimson)}
.dash-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(160px,100%),1fr));gap:14px;margin-top:20px}
.dash-stat{padding:18px;border-radius:18px;border:1px solid var(--card-border);
  background:linear-gradient(160deg,var(--card-top),var(--card-bottom));box-shadow:var(--card-shadow)}
.dash-stat .n{font-size:1.9rem;font-weight:800;color:var(--brand-gold);line-height:1}
.dash-stat .l{margin-top:6px;color:var(--text-secondary);font-size:.86rem}
.dash-section{margin-top:30px}
.dash-section>h2{display:flex;align-items:center;gap:9px;font-size:1.18rem;color:var(--text-primary);margin:0 0 4px}
.dash-section>h2 .ic{color:var(--brand-gold);display:inline-flex}
.dash-section>.sub{color:var(--text-muted);margin:0 0 15px;font-size:.9rem}
.dash-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(300px,100%),1fr));gap:14px}
.dash-item{display:flex;gap:13px;padding:13px;border-radius:16px;text-decoration:none;
  border:1px solid var(--card-border);background:linear-gradient(160deg,var(--card-top),var(--card-bottom));
  transition:border-color .2s,transform .2s}
.dash-item:hover{border-color:var(--card-border-hover);transform:translateY(-2px)}
.dash-item img{flex:0 0 52px;width:52px;height:72px;object-fit:cover;object-position:center;border-radius:9px;background:var(--bg-surface-high)}
.dash-item .t{color:var(--text-primary);font-weight:700;line-height:1.4;display:-webkit-box;
  -webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.dash-item .m{color:var(--text-muted);font-size:.82rem;margin-top:4px;line-height:1.5;overflow-wrap:anywhere}
.dash-empty{padding:22px;border-radius:16px;border:1px dashed var(--card-border);color:var(--text-muted);
  text-align:center;line-height:1.65}
.dash-empty a{color:var(--brand-gold);font-weight:700}
.dash-shortcuts{display:flex;flex-wrap:wrap;gap:9px}
.adm-table-wrap{overflow-x:auto;border-radius:16px;border:1px solid var(--card-border)}
.adm-table{width:100%;border-collapse:collapse;min-width:620px;background:linear-gradient(160deg,var(--card-top),var(--card-bottom))}
.adm-table th,.adm-table td{padding:12px 14px;text-align:left;font-size:.9rem;color:var(--text-secondary);
  border-bottom:1px solid var(--divider-subtle);vertical-align:middle}
.adm-table th{color:var(--text-muted);font-size:.72rem;letter-spacing:.09em;text-transform:uppercase}
.adm-table td b{color:var(--text-primary)}
.adm-table tr:last-child td{border-bottom:0}
.adm-mini{padding:6px 12px;border-radius:999px;cursor:pointer;font-size:.8rem;font-weight:700;
  border:1px solid var(--card-border);background:var(--pill-bg);color:var(--text-primary);margin-right:6px}
.adm-mini:hover{border-color:var(--card-border-hover)}
.adm-mini.danger{color:var(--brand-crimson)}
/* ===== Auth split layout (login/signup) — dashboard acct-* rules above untouched ===== */
@keyframes authRise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}
@keyframes authFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes authShake{10%,90%{transform:translateX(-1px)}20%,80%{transform:translateX(2px)}30%,50%,70%{transform:translateX(-4px)}40%,60%{transform:translateX(4px)}}
@keyframes authSpin{to{transform:rotate(360deg)}}
@keyframes authGlow{0%,100%{opacity:.85;transform:scale(1)}50%{opacity:1;transform:scale(1.08)}}
.auth-shell{display:grid;grid-template-columns:minmax(0,1.02fr) minmax(0,.98fr);max-width:1080px;margin:6px auto 26px;
  border-radius:28px;overflow:hidden;border:1px solid var(--card-border);
  background:linear-gradient(160deg,var(--card-top),var(--card-bottom));
  box-shadow:0 30px 70px rgba(0,0,0,.35),var(--card-shadow);
  animation:authRise .55s var(--ease-studio) both}
/* Visual / brand panel — deep obsidian in both themes for contrast */
.auth-visual{position:relative;overflow:hidden;min-width:0;max-width:100%;color:#F3EFE6;
  background:radial-gradient(120% 90% at 85% -10%,rgba(245,183,73,.28),transparent 55%),
    radial-gradient(90% 80% at -10% 110%,rgba(139,108,232,.22),transparent 55%),
    linear-gradient(155deg,#182036 0%,#101625 52%,#0A0D14 100%)}
.auth-visual-glow{position:absolute;width:340px;height:340px;border-radius:50%;right:-110px;top:-110px;
  background:radial-gradient(circle,rgba(245,183,73,.35),transparent 65%);filter:blur(10px);
  animation:authGlow 7s ease-in-out infinite;pointer-events:none}
.auth-visual-grid{position:absolute;inset:0;pointer-events:none;opacity:.5;
  background-image:linear-gradient(rgba(243,239,230,.045) 1px,transparent 1px),
    linear-gradient(90deg,rgba(243,239,230,.045) 1px,transparent 1px);
  background-size:44px 44px;
  -webkit-mask-image:radial-gradient(90% 90% at 50% 40%,#000 30%,transparent 100%);
  mask-image:radial-gradient(90% 90% at 50% 40%,#000 30%,transparent 100%)}
.auth-visual-inner{position:relative;z-index:1;display:flex;flex-direction:column;height:100%;
  padding:clamp(26px,4vw,44px)}
.auth-brand{display:flex;align-items:center;gap:12px;animation:authRise .6s var(--ease-studio) both}
.auth-brand-mark{display:flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:13px;
  font-family:var(--font-brand);font-size:1.35rem;font-weight:700;color:#0B0E16;
  background:linear-gradient(140deg,#FFDF9B,#F5B749 55%,#C78316);
  box-shadow:0 10px 24px rgba(245,183,73,.35),inset 0 1px 0 rgba(255,255,255,.55)}
.auth-brand-name{font-family:var(--font-brand);font-size:1.28rem;letter-spacing:.06em}
.auth-brand-name em{font-style:normal;color:#F5B749}
.auth-visual-title{margin:clamp(30px,6vh,58px) 0 0;font-family:var(--font-editorial);font-weight:600;
  font-size:clamp(2rem,3.6vw,2.9rem);line-height:1.14;letter-spacing:-.01em;
  animation:authRise .6s var(--ease-studio) .1s both}
.auth-visual-title em{font-style:italic;color:#FFDF9B}
.auth-visual-sub{margin:16px 0 0;max-width:42ch;color:rgba(243,239,230,.72);line-height:1.7;font-size:.98rem;
  animation:authRise .6s var(--ease-studio) .18s both}
.auth-tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:30px}
.auth-tile{display:flex;align-items:center;gap:11px;padding:14px 16px;border-radius:16px;font-weight:700;font-size:.92rem;
  color:#F3EFE6;background:rgba(255,255,255,.055);border:1px solid rgba(255,255,255,.1);
  backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
  animation:authRise .6s var(--ease-studio) var(--d,0s) both,authFloat 6s ease-in-out calc(var(--d,0s) + .7s) infinite}
.auth-tile-ic{display:flex;align-items:center;justify-content:center;width:38px;height:38px;flex:0 0 38px;border-radius:11px;
  color:var(--tile-accent);background:rgba(255,255,255,.07);
  box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)}
.auth-feats{list-style:none;margin:auto 0 0;padding:34px 0 0;display:grid;gap:13px}
.auth-feats li{display:flex;align-items:flex-start;gap:11px;color:rgba(243,239,230,.85);font-size:.93rem;line-height:1.55;
  animation:authRise .6s var(--ease-studio) var(--d,0s) both}
.auth-feat-ic{display:flex;align-items:center;justify-content:center;width:21px;height:21px;flex:0 0 21px;margin-top:1px;
  border-radius:50%;color:#0B0E16;background:linear-gradient(140deg,#FFDF9B,#F5B749)}
/* Form panel */
.auth-panel{display:flex;align-items:center;justify-content:center;padding:clamp(26px,4vw,48px);min-width:0}
.auth-form{width:100%;max-width:420px;min-width:0}
.auth-head,.auth-social,.auth-divider,.auth-field,.auth-row,.auth-submit{
  animation:authRise .55s var(--ease-studio) var(--d,0s) both}
.auth-eyebrow{display:inline-flex;align-items:center;gap:7px;padding:6px 12px;border-radius:999px;
  font-size:.7rem;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--brand-gold);
  border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft)}
.auth-head h1{margin:16px 0 0;font-family:var(--font-display);font-size:clamp(1.75rem,3.4vw,2.25rem);
  line-height:1.12;letter-spacing:-.02em;color:var(--text-primary)}
.auth-head p{margin:10px 0 0;color:var(--text-secondary);line-height:1.65;font-size:.95rem}
.auth-social{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-top:26px}
.auth-social-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;
  padding:11px 8px;border-radius:14px;cursor:pointer;font-size:.9rem;font-weight:700;color:var(--text-primary);
  border:1px solid var(--card-border);background:var(--pill-bg);
  transition:transform var(--transition-fast),border-color var(--transition-fast),background var(--transition-fast),box-shadow var(--transition-fast)}
.auth-social-btn:hover{transform:translateY(-2px);border-color:var(--card-border-hover);
  background:var(--pill-bg-hover);box-shadow:0 10px 22px rgba(0,0,0,.16)}
.auth-social-btn:active{transform:translateY(0) scale(.98)}
.auth-divider{display:flex;align-items:center;gap:14px;margin:22px 0 4px;color:var(--text-muted);
  font-size:.78rem;font-weight:600;letter-spacing:.04em}
.auth-divider::before,.auth-divider::after{content:"";flex:1;height:1px;background:var(--divider-subtle)}
.auth-error{display:none;margin-top:16px;padding:12px 15px;border-radius:14px;font-size:.88rem;line-height:1.55;
  border:1px solid rgba(242,104,119,.5);background:rgba(242,104,119,.12);color:var(--text-primary)}
.auth-error.show{display:block;animation:authShake .45s var(--ease-studio)}
.auth-field{margin-top:16px}
.auth-field label{display:block;font-size:.83rem;font-weight:700;color:var(--text-secondary);margin-bottom:7px}
.auth-input{position:relative;display:flex;align-items:center}
.auth-input-ic{position:absolute;left:14px;display:flex;color:var(--text-muted);pointer-events:none;
  transition:color var(--transition-fast)}
.auth-input input{width:100%;box-sizing:border-box;min-height:52px;padding:13px 46px 13px 44px;border-radius:14px;
  font-size:16px;border:1px solid var(--card-border);background:var(--input-bg);color:var(--text-primary);
  outline:none;transition:border-color var(--transition-fast),box-shadow var(--transition-fast),background var(--transition-fast)}
.auth-input input::placeholder{color:var(--text-muted);opacity:.75}
.auth-input input:hover{border-color:var(--card-border-hover)}
.auth-input input:focus{border-color:var(--brand-gold);box-shadow:0 0 0 4px var(--brand-gold-soft)}
.auth-input:focus-within .auth-input-ic{color:var(--brand-gold)}
.auth-eye{position:absolute;right:7px;display:flex;align-items:center;justify-content:center;width:38px;height:38px;
  border-radius:10px;color:var(--text-muted);cursor:pointer;
  transition:color var(--transition-fast),background var(--transition-fast)}
.auth-eye:hover{color:var(--brand-gold);background:var(--pill-bg)}
.auth-strength{display:flex;gap:6px;margin-top:10px}
.auth-strength span{flex:1;height:4px;border-radius:99px;background:var(--divider-subtle);
  transition:background var(--transition-med)}
.auth-strength[data-score="1"] span.on{background:var(--brand-crimson)}
.auth-strength[data-score="2"] span.on{background:var(--accent-books)}
.auth-strength[data-score="3"] span.on{background:var(--brand-gold)}
.auth-strength[data-score="4"] span.on{background:var(--brand-emerald)}
.auth-hint{margin:8px 0 0;font-size:.8rem;color:var(--text-muted);line-height:1.5}
.auth-row{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-top:18px}
.auth-check{display:inline-flex;align-items:center;gap:9px;cursor:pointer;font-size:.9rem;color:var(--text-secondary);
  user-select:none;-webkit-user-select:none}
.auth-check input{position:absolute;opacity:0;width:1px;height:1px}
.auth-check-box{display:flex;align-items:center;justify-content:center;width:21px;height:21px;border-radius:7px;
  color:transparent;border:1.5px solid var(--card-border);background:var(--input-bg);
  transition:all var(--transition-fast)}
.auth-check:hover .auth-check-box{border-color:var(--brand-gold-border)}
.auth-check input:checked + .auth-check-box{color:var(--text-inverse);border-color:transparent;
  background:linear-gradient(140deg,var(--brand-gold-highlight),var(--brand-gold))}
.auth-check input:focus-visible + .auth-check-box{outline:2px solid var(--brand-gold);outline-offset:2px}
.auth-forgot{font-size:.9rem;font-weight:700;color:var(--brand-gold);cursor:pointer;padding:4px 2px}
.auth-forgot:hover{text-decoration:underline}
.auth-submit{position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;gap:10px;
  width:100%;min-height:54px;margin-top:22px;padding:14px;border:0;border-radius:15px;cursor:pointer;
  font-size:1rem;font-weight:800;letter-spacing:.01em;color:#0B0E16;
  background:linear-gradient(135deg,var(--brand-gold-highlight),var(--brand-gold) 55%,var(--brand-gold-deep));
  box-shadow:0 14px 30px rgba(245,183,73,.28),inset 0 1px 0 rgba(255,255,255,.5);
  transition:transform var(--transition-fast),box-shadow var(--transition-fast),opacity var(--transition-fast)}
.auth-submit::after{content:"";position:absolute;inset:0;pointer-events:none;
  background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.45) 50%,transparent 65%);
  transform:translateX(-120%);transition:transform .65s var(--ease-studio)}
.auth-submit:hover:not(:disabled){transform:translateY(-2px);box-shadow:0 20px 38px rgba(245,183,73,.36),inset 0 1px 0 rgba(255,255,255,.5)}
.auth-submit:hover:not(:disabled)::after{transform:translateX(120%)}
.auth-submit:active:not(:disabled){transform:translateY(0) scale(.99)}
.auth-submit:disabled{opacity:.65;cursor:wait}
.auth-submit-arrow{display:flex;transition:transform var(--transition-fast)}
.auth-submit:hover:not(:disabled) .auth-submit-arrow{transform:translateX(3px)}
.auth-submit.is-loading .auth-submit-arrow{animation:authSpin .8s linear infinite}
.auth-local-note{margin:14px 0 0;text-align:center;font-size:.78rem;color:var(--text-muted);line-height:1.55}
.auth-local-note b{color:var(--text-secondary)}
.auth-switch{margin:18px 0 0;padding-top:18px;text-align:center;color:var(--text-muted);font-size:.92rem;
  border-top:1px solid var(--divider-subtle)}
.auth-switch a{color:var(--brand-gold);font-weight:800;text-decoration:none}
.auth-switch a:hover{text-decoration:underline}
@media (max-width:900px){
  .auth-shell{grid-template-columns:minmax(0,1fr);max-width:560px;border-radius:24px}
  .auth-visual-inner{padding:24px 24px 26px}
  .auth-visual-title{margin-top:22px;font-size:1.85rem}
  .auth-visual-sub{margin-top:10px;font-size:.92rem}
  .auth-tiles{grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:20px}
  .auth-tile{flex-direction:column;gap:7px;padding:12px 4px;font-size:.72rem;text-align:center}
  .auth-tile-ic{width:34px;height:34px;flex-basis:34px}
  .auth-feats{display:none}
  .auth-panel{padding:28px 24px 32px}
}
@media (max-width:480px){
  .auth-shell{margin:0 auto 18px;border-radius:20px}
  .auth-visual-inner{padding:20px 18px 22px}
  .auth-brand-mark{width:38px;height:38px;border-radius:11px;font-size:1.15rem}
  .auth-visual-title{font-size:1.6rem}
  .auth-panel{padding:24px 18px 28px}
  .auth-social{gap:8px}
  .auth-social-btn{font-size:.82rem;gap:6px;padding:10px 4px}
  .auth-row{flex-wrap:wrap}
}
@media (max-width:560px){
  .acct-card{padding:21px 17px}
  .dash-head{padding-top:18px}
  .dash-avatar{flex-basis:48px;width:48px;height:48px;font-size:1.2rem}
  .dash-actions{width:100%}
  .dash-actions .dash-btn{flex:1;justify-content:center}
}

/* ===== Section D mobile audit (2026-12-18) ===== */
@media (max-width:560px){
  /* Stats were one-per-row at 320px; two compact columns instead */
  .dash-stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
  .dash-stat{padding:14px}
  .dash-stat .n{font-size:1.45rem}
  .dash-stat .l{font-size:.8rem}
  /* Equal-height 2-col actions (Admin Dashboard wrapped taller) */
  .dash-actions{display:grid;grid-template-columns:1fr 1fr}
  .dash-actions .dash-btn{justify-content:center;text-align:center;min-height:44px}
  .dash-btn{min-height:44px}
  .dash-item{padding:11px;gap:11px}
  .auth-forgot{min-height:40px;padding:8px 2px}
  .auth-switch a{display:inline-block;padding:8px 2px}
  .auth-check{min-height:40px}
  .auth-eye{width:40px;height:40px;right:6px}
}
@media (max-width:360px){
  .auth-social{gap:6px}
  .auth-social-btn{font-size:.78rem;gap:5px;padding:10px 2px}
  .auth-social-btn svg{width:17px;height:17px}
}
/* Admin users table: 706px wide inside a 282px phone column meant
   Role/Created/Actions were hidden behind horizontal scroll.
   Stack each user as a labelled card instead. */
@media (max-width:640px){
  .adm-table-wrap{overflow:visible;border:0;border-radius:0}
  .adm-table{min-width:0;background:none}
  .adm-table thead{display:none}
  .adm-table,.adm-table tbody,.adm-table tr,.adm-table td{display:block;width:100%}
  .adm-table tr{border:1px solid var(--card-border);border-radius:16px;margin-bottom:12px;
    padding:6px 14px;background:linear-gradient(160deg,var(--card-top),var(--card-bottom))}
  .adm-table td{padding:9px 0;overflow-wrap:anywhere}
  .adm-table td[data-label]::before{content:attr(data-label);display:block;
    font-size:.66rem;font-weight:800;letter-spacing:.1em;text-transform:uppercase;
    color:var(--text-muted);margin-bottom:4px}
  .adm-mini{min-height:40px;padding:8px 14px;margin:0 6px 4px 0}
}

/* ===== User-dashboard extras on the shared dash-* shell (layout.css
   owns shell/sidebar/nav/topbar/content + mobile horizontal nav) ===== */
.dash-logo-mark{display:flex;align-items:center;justify-content:center;width:34px;height:34px;flex:0 0 34px;
  border-radius:10px;font-family:var(--font-brand);font-size:1.1rem;font-weight:700;color:#0B0E16;
  background:linear-gradient(140deg,var(--brand-gold-highlight),var(--brand-gold) 55%,var(--brand-gold-deep));
  box-shadow:0 10px 24px rgba(245,183,73,.3),inset 0 1px 0 rgba(255,255,255,.5)}
.dash-logo-text{display:flex;flex-direction:column;min-width:0;line-height:1.2}
.dash-logo-text strong{letter-spacing:.07em;color:var(--text-primary);font-size:.95rem}
.dash-logo-text small{color:var(--text-muted);font-size:.72rem;font-weight:600;letter-spacing:0}
/* Sidebar is menu-only; profile actions live in the topbar avatar
   dropdown (shared .dash-profile-* styles in css/layout.css). */
.dash-profile-avatar{flex-basis:36px;width:36px;height:36px;font-size:.95rem}
.dash-user-meta{min-width:0;display:flex;flex-direction:column;gap:1px}
.dash-user-meta strong{color:var(--text-primary);font-size:.86rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dash-user-meta small{color:var(--text-muted);font-size:.78rem;overflow-wrap:anywhere}
.dash-user-meta .dash-role{margin-left:6px;padding:1px 7px;font-size:.6rem}
.dash-logout{color:var(--brand-crimson)}
.dash-nav-link:focus-visible,.dash-brand:focus-visible,.dash-btn:focus-visible,.dash-streak-pill:focus-visible{
  outline:2px solid var(--brand-gold);outline-offset:2px}
.dash-topbar-title{min-width:0;flex:1 1 220px}
.dash-topbar-title p{margin:3px 0 0;color:var(--text-muted);font-size:.86rem;overflow-wrap:anywhere}
.dash-topbar-actions{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
.dash-streak-pill{display:inline-flex;align-items:center;gap:6px;padding:9px 15px;border-radius:999px;
  border:1px solid var(--brand-gold-border);background:var(--brand-gold-soft);
  color:var(--text-primary);font-size:.88rem;font-weight:800;text-decoration:none}
.dash-theme-btn{padding:9px 12px}
.dash-content .dash-section{margin-top:26px;scroll-margin-top:96px;animation:authRise .4s var(--ease-studio) both}
.dash-content>.dash-section:first-child{margin-top:2px}
.dash-content .dash-stats{margin-top:14px}
.dash-loading{display:flex;align-items:center;gap:12px;padding:34px 6px;color:var(--text-muted);font-weight:650}
.dash-spinner{width:20px;height:20px;flex:0 0 20px;border-radius:50%;
  border:2.5px solid var(--brand-gold-soft);border-top-color:var(--brand-gold);animation:authSpin .8s linear infinite}
@media (prefers-reduced-motion:reduce){
  .dash-content .dash-section{animation:none}
  .dash-spinner{animation-duration:2s}
}
@media (max-width:860px){
  .dash-logo-mark{width:36px;height:36px;flex-basis:36px;border-radius:11px;font-size:1.1rem}
  .dash-user-meta{display:none} /* avatar-only in the mobile top bar */
  /* Foot row shares the top bar with the brand: icon-only actions */
  .dash-streak-word{display:none}
}
@media (max-width:480px){
  .dash-logo-text small{display:none}
  .dash-user-meta .dash-role{display:none}
  .dash-topbar-actions .dash-btn{padding:9px 12px}
}
.lv-avatar-img{overflow:hidden;padding:0!important}.lv-avatar-img img{width:100%;height:100%;object-fit:cover;display:block;border-radius:50%}
/* QA D2: auth content never clips at 320/390 */
.auth-tile{min-width:0}.auth-tile span:last-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.auth-social-btn{min-width:0;white-space:nowrap;overflow:hidden}
.auth-visual-sub,.auth-head p{overflow-wrap:anywhere}
`;

