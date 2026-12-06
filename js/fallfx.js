/* =========================================================
   HIỆU ỨNG RƠI NHẸ (bản Xuân): hoa mai vàng / hoa đào hồng rơi chậm
   trên màn hình chụp. Lúc bấm chụp, các bông hoa đang thấy được vẽ
   vào ảnh đúng vị trí (nhìn sao in vậy).
   FallFx.init({ mode, enabled, getVideo, isMirrored, photoMirrored })
   FallFx.burn(canvas)  // vẽ hoa hiện tại lên ảnh vừa chụp (ảnh gốc từ video)
   ========================================================= */
(function () {
  'use strict';
  const KINDS = {
    mai: [{ c1: '#ffd84a', c2: '#f2a900', core: '#c46a00' }],
    dao: [{ c1: '#ffc4d6', c2: '#f27aa0', core: '#c2185b' }, { c1: '#ffe0ea', c2: '#f7a1bd', core: '#d81b60' }],
  };
  const sprites = {};

  /** vẽ sẵn 1 bông hoa 5 cánh hoặc 1 cánh rời (ảnh 128px) */
  function makeSprite(col, petalOnly) {
    const S = 128, c = document.createElement('canvas');
    c.width = c.height = S;
    const x = c.getContext('2d');
    x.translate(S / 2, S / 2);
    const petal = (len, wid) => {
      x.beginPath();
      x.moveTo(0, 0);
      x.bezierCurveTo(wid, -len * 0.25, wid * 0.9, -len * 0.85, 0, -len);
      x.bezierCurveTo(-wid * 0.9, -len * 0.85, -wid, -len * 0.25, 0, 0);
      const g = x.createLinearGradient(0, 0, 0, -len);
      g.addColorStop(0, col.c2); g.addColorStop(1, col.c1);
      x.fillStyle = g; x.fill();
      x.strokeStyle = 'rgba(0,0,0,.12)'; x.lineWidth = 1.5; x.stroke();
    };
    x.shadowColor = 'rgba(0,0,0,.25)'; x.shadowBlur = 6; x.shadowOffsetY = 2;
    if (petalOnly) { x.translate(0, 34); petal(70, 30); return c; }
    for (let i = 0; i < 5; i++) { x.save(); x.rotate((i * 2 * Math.PI) / 5); petal(58, 28); x.restore(); }
    x.shadowColor = 'transparent';
    x.fillStyle = col.core;
    for (let i = 0; i < 9; i++) { // nhuỵ
      const a = (i / 9) * Math.PI * 2;
      x.beginPath(); x.arc(Math.cos(a) * 11, Math.sin(a) * 11, 3.2, 0, Math.PI * 2); x.fill();
    }
    x.fillStyle = '#fff3b0'; x.beginPath(); x.arc(0, 0, 7, 0, Math.PI * 2); x.fill();
    return c;
  }
  function spriteList(mode) {
    if (sprites[mode]) return sprites[mode];
    const kinds = mode === 'mai' ? KINDS.mai : mode === 'dao' ? KINDS.dao : KINDS.mai.concat(KINDS.dao);
    const list = [];
    kinds.forEach((k) => { list.push(makeSprite(k, false), makeSprite(k, false), makeSprite(k, true)); });
    return (sprites[mode] = list);
  }

  let opt = null, cv = null, ctx = null, parts = [], last = 0, curMode = '';

  function spawn(W, H, anywhere) {
    const list = spriteList(curMode);
    const k = Math.min(W, H) / 800; // to/nhỏ theo màn hình
    const size = (30 + Math.random() * 30) * Math.max(0.7, k);
    return {
      img: list[Math.floor(Math.random() * list.length)],
      x: Math.random() * W,
      y: anywhere ? Math.random() * H : -size - Math.random() * H * 0.3,
      size,
      vy: (18 + Math.random() * 26) * Math.max(0.6, k),     // rơi chậm
      sway: 18 + Math.random() * 34, swf: 0.25 + Math.random() * 0.45, ph: Math.random() * 6.28,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.9,
      a: 0.75 + Math.random() * 0.25,
    };
  }
  const posX = (p, t) => p.x + Math.sin(t * p.swf + p.ph) * p.sway;

  function frame(ts) {
    requestAnimationFrame(frame);
    const on = opt && opt.mode() !== 'off' && opt.enabled();
    cv.style.display = on ? '' : 'none';
    if (!on) { last = 0; return; }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth, H = window.innerHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const mode = opt.mode();
    const want = Math.round(Math.min(34, Math.max(14, (W * H) / 42000)));
    if (mode !== curMode || !last) { curMode = mode; parts = []; for (let i = 0; i < want; i++) parts.push(spawn(W, H, true)); }
    const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
    last = ts;
    const t = ts / 1000;
    while (parts.length < want) parts.push(spawn(W, H, false));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.y - p.size > H) { if (parts.length > want) parts.splice(i, 1); else parts[i] = spawn(W, H, false); continue; }
      draw(ctx, p.img, posX(p, t), p.y, p.size, p.rot + Math.sin(t * p.swf + p.ph) * 0.4, p.a);
    }
  }
  function draw(c, img, x, y, size, rot, a) {
    c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(rot);
    c.drawImage(img, -size / 2, -size / 2, size, size);
    c.restore();
  }

  /** vẽ hoa đang thấy lên ảnh vừa chụp từ video (canvas cùng kích thước video) */
  function burn(dst) {
    if (!opt || !cv || cv.style.display === 'none' || !parts.length) return;
    const v = opt.getVideo();
    if (!v || !v.videoWidth) return;
    const vw = v.videoWidth, vh = v.videoHeight;
    if (dst.width !== vw || dst.height !== vh) return;
    const r = v.getBoundingClientRect();
    const cw = v.clientWidth, ch = v.clientHeight;
    const sc = (getComputedStyle(v).objectFit === 'cover' ? Math.max : Math.min)(cw / vw, ch / vh);
    const offX = r.left + v.clientLeft + (cw - vw * sc) / 2, offY = r.top + v.clientTop + (ch - vh * sc) / 2;
    const flip = !!opt.isMirrored() !== !!opt.photoMirrored(); // màn hình và ảnh lật khác nhau → đổi bên
    const c = dst.getContext('2d');
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    const t = performance.now() / 1000;
    for (const p of parts) {
      let x = (posX(p, t) - offX) / sc;
      const y = (p.y - offY) / sc, s = p.size / sc;
      if (flip) x = vw - x;
      if (x < -s || x > vw + s || y < -s || y > vh + s) continue;
      draw(c, p.img, x, y, s, (flip ? -1 : 1) * (p.rot + Math.sin(t * p.swf + p.ph) * 0.4), p.a);
    }
    c.restore();
  }

  function init(o) {
    opt = o;
    cv = document.createElement('canvas');
    cv.id = 'fallLayer';
    cv.setAttribute('aria-hidden', 'true');
    document.body.append(cv);
    ctx = cv.getContext('2d');
    requestAnimationFrame(frame);
  }

  window.FallFx = { init, burn };
})();
