// Full-screen measuring tool, shared by the app (index.html) and the admin page.
// Measurer.open({src, refs, refId, customMm, pts}) -> Promise<{lenMm, widMm, refId, refName, refMm, pts} | null>
(function () {
  const CSS = `
.mz{position:fixed;inset:0;z-index:100;display:flex;flex-direction:column;background:#0b1418;color:#fff;touch-action:none;font-family:Assistant,system-ui,sans-serif;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)}
.mz *{box-sizing:border-box;min-width:0}
.mz-top{padding:10px 14px 8px;background:#063a4a}
.mz-row{display:flex;align-items:center;gap:8px}
.mz-steps{display:flex;gap:6px;flex:1}
.mz-steps button{flex:1;min-height:40px;border-radius:999px;border:2px solid #ffffff44;background:transparent;color:#fff;font:700 15px Assistant,sans-serif;cursor:pointer}
.mz-steps button[aria-pressed=true]{background:#fff;color:#063a4a;border-color:#fff}
.mz-steps button.done::after{content:" ✓"}
.mz-x{min-width:44px;min-height:44px;border-radius:50%;border:0;background:#ffffff22;color:#fff;font-size:22px;cursor:pointer}
.mz-say{font:700 19px/1.3 Rubik,Assistant,sans-serif;margin:10px 0 2px}
.mz-sub{font-size:15px;color:#bfe3ea;margin:0}
.mz-stage{flex:1;display:flex;align-items:center;justify-content:center;overflow:hidden;padding:6px}
.mz-stage canvas{display:block;border-radius:8px;touch-action:none}
.mz-bot{padding:10px 14px 12px;background:#0f1f25;display:grid;gap:8px}
.mz-bot select,.mz-bot input{width:100%;min-height:44px;font-size:16px;border-radius:10px;border:1px solid #ffffff33;background:#16303a;color:#fff;padding:6px 10px}
.mz-res{display:flex;gap:16px;align-items:baseline;flex-wrap:wrap;font-size:15px;color:#bfe3ea}
.mz-res b{font:700 24px Rubik,sans-serif;color:#fff}
.mz-btns{display:flex;gap:8px}
.mz-btns button{flex:1;min-height:48px;border-radius:12px;border:1px solid #ffffff33;background:#16303a;color:#fff;font:700 16px Assistant,sans-serif;cursor:pointer}
.mz-btns .pri{background:#ff5a3c;border-color:#ff5a3c}
.mz-btns button:disabled{opacity:.45}
`;
  const COL = { ref: '#ff5a3c', len: '#3fd27f', wid: '#ffc21a' };
  const SAY = {
    ref: ['שלב 1: סמנו את חפץ הסקאלה', 'געו בשני הצדדים של המטבע או הכרטיס. אפשר לגרור נקודה כדי לדייק.'],
    len: ['שלב 2: סמנו את אורך האצה', 'געו בבסיס האצה ובקצה הרחוק ביותר שלה.'],
    wid: ['שלב 3 (רשות): רוחב', 'אפשר לסמן את החלק הרחב ביותר, או ללחוץ "סיום".']
  };
  let styled = false;

  function open(opts) {
    return new Promise(resolve => {
      if (!styled) { const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); styled = true; }
      const refs = opts.refs || [];
      const el = document.createElement('div');
      el.className = 'mz'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.dir = 'rtl';
      el.innerHTML = `
<div class="mz-top">
  <div class="mz-row">
    <div class="mz-steps"><button type="button" data-m="ref">סקאלה</button><button type="button" data-m="len">אורך</button><button type="button" data-m="wid">רוחב</button></div>
    <button type="button" class="mz-x" aria-label="סגירה">×</button>
  </div>
  <p class="mz-say"></p><p class="mz-sub"></p>
</div>
<div class="mz-stage"><canvas></canvas></div>
<div class="mz-bot">
  <div class="mz-row"><select class="mz-ref" aria-label="חפץ הסקאלה"></select><input class="mz-cust" type="number" inputmode="decimal" min="1" placeholder='אורך במ"מ' aria-label='אורך החפץ במ"מ' hidden style="max-width:130px"></div>
  <div class="mz-res"><span>אורך <b class="mz-l">–</b> ס"מ</span><span>רוחב <b class="mz-w">–</b> ס"מ</span></div>
  <div class="mz-btns"><button type="button" class="mz-clr">ניקוי השלב</button><button type="button" class="mz-ok pri">סיום</button></div>
</div>`;
      document.body.appendChild(el);
      const prevOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
      const q = s => el.querySelector(s);
      const cv = q('canvas'), ctx = cv.getContext('2d'), stage = q('.mz-stage');
      const sel = q('.mz-ref'), cust = q('.mz-cust');
      sel.innerHTML = refs.map(r => `<option value="${r.id}">${r.name}${r.mm ? ` · ${r.mm} מ"מ` : ''}</option>`).join('');
      if (opts.refId && refs.some(r => r.id === opts.refId)) sel.value = opts.refId;
      if (opts.customMm) cust.value = opts.customMm;
      cust.hidden = sel.value !== 'cust';

      const base = document.createElement('canvas');
      let pts = { ref: [], len: [], wid: [] }, mode = 'ref', drag = null;

      function refMm() { const r = refs.find(x => x.id === sel.value); return (r && r.mm) || parseFloat(cust.value) || 0; }
      const dist = a => a.length === 2 ? Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) : 0;
      function calc() {
        const k = dist(pts.ref) && refMm() ? dist(pts.ref) / refMm() : 0;
        const l = k && dist(pts.len) ? dist(pts.len) / k : null, w = k && dist(pts.wid) ? dist(pts.wid) / k : null;
        q('.mz-l').textContent = l ? (l / 10).toFixed(1) : '–';
        q('.mz-w').textContent = w ? (w / 10).toFixed(1) : '–';
        return { l, w };
      }
      function setMode(m) {
        mode = m;
        el.querySelectorAll('.mz-steps button').forEach(b => { b.setAttribute('aria-pressed', b.dataset.m === m); b.classList.toggle('done', pts[b.dataset.m].length === 2); });
        q('.mz-say').textContent = SAY[m][0]; q('.mz-sub').textContent = SAY[m][1];
        const done = pts.ref.length === 2 && pts.len.length === 2;
        q('.mz-ok').textContent = done ? 'סיום' : 'סגירה בלי מדידה';
        q('.mz-ok').classList.toggle('pri', done);
      }
      function fit() {
        if (!base.width) return;
        const W = stage.clientWidth - 12, H = stage.clientHeight - 12, s = Math.min(W / base.width, H / base.height);
        cv.style.width = Math.max(50, Math.floor(base.width * s)) + 'px';
        cv.style.height = Math.max(50, Math.floor(base.height * s)) + 'px';
      }
      function draw() {
        if (!base.width) return;
        if (cv.width !== base.width) { cv.width = base.width; cv.height = base.height; }
        ctx.drawImage(base, 0, 0);
        const w = Math.max(3, cv.width / 260);
        for (const k of ['ref', 'len', 'wid']) {
          const a = pts[k]; ctx.strokeStyle = COL[k]; ctx.fillStyle = COL[k]; ctx.lineWidth = w;
          if (a.length === 2) { ctx.beginPath(); ctx.moveTo(a[0].x, a[0].y); ctx.lineTo(a[1].x, a[1].y); ctx.stroke(); }
          for (const p of a) { ctx.beginPath(); ctx.arc(p.x, p.y, w * 2.6, 0, 7); ctx.fill(); ctx.lineWidth = w / 2; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.strokeStyle = COL[k]; ctx.lineWidth = w; }
        }
        if (drag) {
          const p = drag.p, r = Math.min(cv.width, cv.height) / 4.5, src = r / 2.5;
          const cx = p.x < cv.width / 2 ? cv.width - r - 10 : r + 10, cy = p.y < cv.height / 2 ? cv.height - r - 10 : r + 10;
          ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
          ctx.fillStyle = '#000'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
          ctx.drawImage(base, p.x - src, p.y - src, src * 2, src * 2, cx - r, cy - r, r * 2, r * 2);
          ctx.strokeStyle = COL[mode]; ctx.lineWidth = w / 1.5; ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.stroke();
          ctx.restore(); ctx.lineWidth = w; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
        }
      }
      function pos(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; }

      cv.addEventListener('pointerdown', e => {
        if (!base.width) return; e.preventDefault();
        try { cv.setPointerCapture(e.pointerId); } catch (x) {}
        const p = pos(e), a = pts[mode], hit = Math.max(cv.width, cv.height) / 18;
        let i = a.findIndex(t => Math.hypot(t.x - p.x, t.y - p.y) < hit);
        if (i < 0) { if (a.length >= 2) a.length = 0; a.push(p); i = a.length - 1; }
        a[i] = p; drag = { i, p }; draw(); calc();
      });
      cv.addEventListener('pointermove', e => { if (!drag) return; e.preventDefault(); const p = pos(e); pts[mode][drag.i] = p; drag.p = p; draw(); calc(); });
      const end = () => {
        if (!drag) return; drag = null;
        if (pts[mode].length === 2) { if (mode === 'ref' && pts.len.length < 2) mode = 'len'; else if (mode === 'len' && pts.wid.length < 2) mode = 'wid'; }
        setMode(mode); draw();
      };
      cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
      el.querySelectorAll('.mz-steps button').forEach(b => b.addEventListener('click', () => setMode(b.dataset.m)));
      q('.mz-clr').addEventListener('click', () => { pts[mode] = []; setMode(mode); draw(); calc(); });
      sel.addEventListener('change', () => { cust.hidden = sel.value !== 'cust'; calc(); });
      cust.addEventListener('input', calc);

      function close(result) {
        window.removeEventListener('resize', onResize); document.removeEventListener('keydown', onKey);
        document.body.style.overflow = prevOverflow; el.remove(); resolve(result);
      }
      q('.mz-x').addEventListener('click', () => close(null));
      q('.mz-ok').addEventListener('click', () => {
        const { l, w } = calc();
        if (!l) { close(null); return; }
        const r = refs.find(x => x.id === sel.value) || {};
        const norm = a => a.map(p => ({ x: p.x / base.width, y: p.y / base.height }));
        close({ lenMm: l, widMm: w, refId: sel.value, refName: sel.value === 'cust' ? `אורך אחר ${refMm()} מ"מ` : r.name, refMm: refMm(),
          pts: { ref: norm(pts.ref), len: norm(pts.len), wid: norm(pts.wid) } });
      });
      const onResize = () => fit();
      const onKey = e => { if (e.key === 'Escape') close(null); };
      window.addEventListener('resize', onResize); document.addEventListener('keydown', onKey);

      function start(img) {
        const mx = 2200, s = Math.min(1, mx / Math.max(img.width || img.naturalWidth, img.height || img.naturalHeight));
        base.width = Math.round((img.naturalWidth || img.width) * s); base.height = Math.round((img.naturalHeight || img.height) * s);
        base.getContext('2d').drawImage(img, 0, 0, base.width, base.height);
        if (opts.pts) for (const k of ['ref', 'len', 'wid']) pts[k] = (opts.pts[k] || []).map(p => ({ x: p.x * base.width, y: p.y * base.height }));
        mode = pts.ref.length < 2 ? 'ref' : pts.len.length < 2 ? 'len' : 'wid';
        setMode(mode); fit(); draw(); calc();
      }
      setMode('ref');
      q('.mz-say').textContent = 'טוען את התמונה…'; q('.mz-sub').textContent = '';
      if (opts.src instanceof HTMLCanvasElement) requestAnimationFrame(() => start(opts.src));
      else {
        const im = new Image();
        im.onload = () => start(im);
        im.onerror = () => { q('.mz-say').textContent = 'לא הצלחתי לטעון את התמונה'; q('.mz-sub').textContent = 'בדקו את החיבור ונסו שוב.'; };
        im.src = opts.src;
      }
    });
  }
  window.Measurer = { open };
})();
