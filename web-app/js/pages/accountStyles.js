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
.dash-avatar{flex:0 0 58px;width:58px;height:58px;border-radius:50%;display:flex;align-items:center;justify-content:center;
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
.dash-item img{flex:0 0 52px;width:52px;height:72px;object-fit:cover;border-radius:9px;background:var(--bg-surface-high)}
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
@media (max-width:560px){
  .acct-card{padding:21px 17px}
  .dash-head{padding-top:18px}
  .dash-avatar{flex-basis:48px;width:48px;height:48px;font-size:1.2rem}
  .dash-actions{width:100%}
  .dash-actions .dash-btn{flex:1;justify-content:center}
}
`;
