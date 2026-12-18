/**
 * Device Preview (development tool, web/desktop only)
 * A top toolbar to preview the whole web app at real device sizes inside a
 * framed iframe, so every breakpoint can be checked and fixed size by size.
 * Hidden on phones and inside the preview frame itself.
 */
const DEVICES = [
  { name: 'Small phone', w: 320, h: 568 },
  { name: 'Galaxy S', w: 360, h: 740 },
  { name: 'iPhone 14/15', w: 390, h: 844 },
  { name: 'iPhone Max', w: 430, h: 932 },
  { name: 'Fold / large phone', w: 540, h: 960 },
  { name: 'iPad Mini', w: 768, h: 1024 },
  { name: 'iPad Air', w: 820, h: 1180 },
  { name: 'Laptop', w: 1280, h: 800 },
  { name: 'Desktop', w: 1440, h: 900 },
];

export function initDevicePreview() {
  if (window.self !== window.top) return; // inside preview frame
  if (window.innerWidth < 900) return; // desktop/web only

  const bar = document.createElement('div');
  bar.id = 'device-preview-bar';
  bar.innerHTML = `
    <button id="dp-toggle" type="button" title="Device preview">📱 Device</button>
    <div id="dp-panel" hidden>
      ${DEVICES.map((d, i) => `<button type="button" data-dp="${i}">${d.name}<span>${d.w}×${d.h}</span></button>`).join('')}
      <button type="button" data-dp="full">Full screen<span>off</span></button>
    </div>`;
  const style = document.createElement('style');
  style.textContent = `
    #device-preview-bar{position:fixed;top:10px;right:14px;z-index:9999;font-family:inherit}
    #dp-toggle{background:#1c1c22;color:#f5c518;border:1px solid #f5c51866;border-radius:999px;padding:7px 14px;font-size:13px;font-weight:700;cursor:pointer}
    #dp-panel{margin-top:8px;background:#141419f2;border:1px solid #ffffff22;border-radius:14px;padding:8px;display:flex;flex-direction:column;gap:4px;min-width:210px;box-shadow:0 18px 50px #000a}
    #dp-panel[hidden]{display:none}
    #dp-panel button{display:flex;justify-content:space-between;gap:16px;background:none;border:0;color:#eee;padding:8px 10px;border-radius:9px;font-size:13px;cursor:pointer;text-align:left}
    #dp-panel button:hover{background:#ffffff14}
    #dp-panel button span{color:#f5c518;font-variant-numeric:tabular-nums}
    #dp-overlay{position:fixed;inset:0;z-index:9998;background:#0a0a0df2;display:flex;flex-direction:column;align-items:center;padding:14px}
    #dp-head{display:flex;gap:10px;align-items:center;color:#eee;font-size:14px;margin-bottom:12px}
    #dp-head b{color:#f5c518}
    #dp-head button{background:#1c1c22;color:#eee;border:1px solid #ffffff33;border-radius:999px;padding:6px 14px;cursor:pointer}
    #dp-frame-wrap{overflow:auto;max-width:100%;max-height:100%;border:10px solid #222;border-radius:28px;background:#000}
    #dp-frame{border:0;display:block;background:#0d0d10}`;
  document.head.appendChild(style);
  document.body.appendChild(bar);

  const panel = bar.querySelector('#dp-panel');
  bar.querySelector('#dp-toggle').addEventListener('click', () => { panel.hidden = !panel.hidden; });

  panel.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-dp]');
    if (!btn) return;
    panel.hidden = true;
    document.getElementById('dp-overlay')?.remove();
    if (btn.dataset.dp === 'full') return;
    const d = DEVICES[Number(btn.dataset.dp)];
    let { w, h } = d;
    const overlay = document.createElement('div');
    overlay.id = 'dp-overlay';
    overlay.innerHTML = `
      <div id="dp-head"><b>${d.name}</b><span id="dp-size">${w}×${h}</span>
        <button type="button" id="dp-rotate">Rotate</button>
        <button type="button" id="dp-close">Close ✕</button></div>
      <div id="dp-frame-wrap"><iframe id="dp-frame" title="Device preview" width="${w}" height="${h}"></iframe></div>`;
    document.body.appendChild(overlay);
    const frame = overlay.querySelector('#dp-frame');
    frame.src = window.location.pathname + window.location.search;
    overlay.querySelector('#dp-close').addEventListener('click', () => overlay.remove());
    overlay.querySelector('#dp-rotate').addEventListener('click', () => {
      [w, h] = [h, w];
      frame.width = w; frame.height = h;
      overlay.querySelector('#dp-size').textContent = `${w}×${h}`;
    });
  });
}
