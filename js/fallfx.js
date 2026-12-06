/* =========================================================
   HIỆU ỨNG RƠI NHẸ (bản Xuân): hoa mai, hoa đào, trái tim, lì xì,
   kim tuyến, ngôi sao… rơi chậm trên màn hình. Lúc bấm chụp, những gì
   đang thấy được vẽ vào ảnh đúng vị trí (nhìn sao in vậy).
   FallFx.MODES                       // danh sách kiểu để làm nút chọn
   FallFx.init({ mode, enabled, getVideo, isMirrored, photoMirrored })
   FallFx.burn(canvas)                // vẽ hiệu ứng hiện tại lên ảnh vừa chụp
   ========================================================= */
(function () {
  'use strict';

  const MODES = [
    { id: 'off', icon: '🚫', label: 'Để nguyên' },
    { id: 'mix', icon: '🌸', label: 'Mai & đào' },
    { id: 'mai', icon: '🌼', label: 'Hoa mai' },
    { id: 'dao', icon: '🌺', label: 'Hoa đào' },
    { id: 'tim', icon: '💗', label: 'Trái tim' },
    { id: 'lixi', icon: '🧧', label: 'Lì xì' },
    { id: 'kimtuyen', icon: '🎊', label: 'Kim tuyến' },
    { id: 'sao', icon: '✨', label: 'Lấp lánh' },
  ];

  /* ---------- vẽ sẵn hình (ảnh 128px) ---------- */
  const S = 128;
  function pad(fn) {
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const x = c.getContext('2d');
    x.translate(S / 2, S / 2);
    fn(x);
    return c;
  }
  const shadow = (x, b = 6) => { x.shadowColor = 'rgba(0,0,0,.25)'; x.shadowBlur = b; x.shadowOffsetY = 2; };

  function petalPath(x, len, wid) {
    x.beginPath();
    x.moveTo(0, 0);
    x.bezierCurveTo(wid, -len * 0.25, wid * 0.9, -len * 0.85, 0, -len);
    x.bezierCurveTo(-wid * 0.9, -len * 0.85, -wid, -len * 0.25, 0, 0);
  }
  function flower(col) {
    return pad((x) => {
      shadow(x);
      for (let i = 0; i < 5; i++) {
        x.save(); x.rotate((i * 2 * Math.PI) / 5); petalPath(x, 58, 28);
        const g = x.createLinearGradient(0, 0, 0, -58); g.addColorStop(0, col.c2); g.addColorStop(1, col.c1);
        x.fillStyle = g; x.fill(); x.strokeStyle = 'rgba(0,0,0,.12)'; x.lineWidth = 1.5; x.stroke(); x.restore();
      }
      x.shadowColor = 'transparent'; x.fillStyle = col.core;
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; x.beginPath(); x.arc(Math.cos(a) * 11, Math.sin(a) * 11, 3.2, 0, Math.PI * 2); x.fill(); }
      x.fillStyle = '#fff3b0'; x.beginPath(); x.arc(0, 0, 7, 0, Math.PI * 2); x.fill();
    });
  }
  function petal(col) {
    return pad((x) => {
      shadow(x); x.translate(0, 34); petalPath(x, 70, 30);
      const g = x.createLinearGradient(0, 0, 0, -70); g.addColorStop(0, col.c2); g.addColorStop(1, col.c1);
      x.fillStyle = g; x.fill();
    });
  }
  function heart(c1, c2) {
    return pad((x) => {
      shadow(x);
      x.beginPath();
      x.moveTo(0, 44);
      x.bezierCurveTo(-60, 4, -50, -48, 0, -22);
      x.bezierCurveTo(50, -48, 60, 4, 0, 44);
      const g = x.createLinearGradient(-40, -40, 40, 40); g.addColorStop(0, c1); g.addColorStop(1, c2);
      x.fillStyle = g; x.fill();
      x.shadowColor = 'transparent'; x.fillStyle = 'rgba(255,255,255,.45)';
      x.beginPath(); x.ellipse(-22, -16, 10, 6, -0.6, 0, Math.PI * 2); x.fill();
    });
  }
  function envelope() {
    return pad((x) => {
      shadow(x);
      const w = 62, h = 92;
      x.fillStyle = '#d4142a'; x.beginPath(); x.roundRect(-w / 2, -h / 2, w, h, 8); x.fill();
      x.shadowColor = 'transparent';
      x.fillStyle = '#b00d20'; x.beginPath(); x.moveTo(-w / 2, -h / 2 + 6); x.lineTo(0, -h / 2 + 34); x.lineTo(w / 2, -h / 2 + 6); x.closePath(); x.fill();
      x.fillStyle = '#ffcf4a'; x.beginPath(); x.arc(0, -h / 2 + 34, 11, 0, Math.PI * 2); x.fill();
      x.strokeStyle = '#ffcf4a'; x.lineWidth = 3; x.beginPath(); x.roundRect(-w / 2 + 7, 0, w - 14, h / 2 - 8, 4); x.stroke();
      x.fillStyle = '#ffcf4a'; x.font = 'bold 26px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('福', 0, h / 4 - 2);
    });
  }
  function confetti(color) {
    return pad((x) => {
      x.fillStyle = color; x.fillRect(-14, -36, 28, 72);
      x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(-14, -36, 9, 72);
    });
  }
  function star(color) {
    return pad((x) => {
      x.shadowColor = color; x.shadowBlur = 18;
      x.fillStyle = color;
      x.beginPath();
      for (let i = 0; i < 8; i++) { const r = i % 2 ? 12 : 54, a = (i * Math.PI) / 4 - Math.PI / 2; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      x.closePath(); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 9, 0, Math.PI * 2); x.fill();
    });
  }

  const MAI = { c1: '#ffd84a', c2: '#f2a900', core: '#c46a00' };
  const DAO = [{ c1: '#ffc4d6', c2: '#f27aa0', core: '#c2185b' }, { c1: '#ffe0ea', c2: '#f7a1bd', core: '#d81b60' }];
  /** mỗi kiểu: danh sách hình + cách chuyển động */
  const KIND = {
    mai: () => ({ imgs: [flower(MAI), flower(MAI), petal(MAI)], size: [30, 60] }),
    dao: () => ({ imgs: DAO.flatMap((d) => [flower(d), flower(d), petal(d)]), size: [30, 60] }),
    mix: () => ({ imgs: [MAI].concat(DAO).flatMap((d) => [flower(d), flower(d), petal(d)]), size: [30, 60] }),
    tim: () => ({ imgs: [heart('#ff7aa2', '#e0245e'), heart('#ffb3c7', '#ff5c8a'), heart('#ff5a5a', '#c2185b')], size: [26, 54] }),
    lixi: () => ({ imgs: [envelope()], size: [34, 58], flip: true }),
    kimtuyen: () => ({ imgs: ['#ffcf4a', '#f2b705', '#e0245e', '#ff7aa2', '#ffffff', '#d4142a'].map(confetti), size: [16, 30], flip: true, fast: 1.3 }),
    sao: () => ({ imgs: [star('#ffe27a'), star('#ffffff'), star('#ffd0e0')], size: [18, 42], twinkle: true, fast: 0.7 }),
  };
  const cache = {};
  const kind = (m) => cache[m] || (cache[m] = (KIND[m] || KIND.mix)());

  let opt = null, cv = null, ctx = null, parts = [], last = 0, curMode = '';

  function spawn(W, H, anywhere) {
    const K = kind(curMode);
    const k = Math.max(0.7, Math.min(W, H) / 800); // to/nhỏ theo màn hình
    const size = (K.size[0] + Math.random() * (K.size[1] - K.size[0])) * k;
    return {
      img: K.imgs[Math.floor(Math.random() * K.imgs.length)],
      x: Math.random() * W,
      y: anywhere ? Math.random() * H : -size - Math.random() * H * 0.3,
      size,
      vy: (18 + Math.random() * 26) * k * (K.fast || 1),  // rơi chậm
      sway: 18 + Math.random() * 34, swf: 0.25 + Math.random() * 0.45, ph: Math.random() * 6.28,
      rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.9,
      flip: K.flip ? 1.2 + Math.random() * 2 : 0,
      tw: K.twinkle ? 1.5 + Math.random() * 2.5 : 0,
      a: 0.75 + Math.random() * 0.25,
    };
  }
  /** vị trí / góc / độ lật / độ mờ của 1 hạt tại thời điểm t */
  function pose(p, t) {
    return {
      x: p.x + Math.sin(t * p.swf + p.ph) * p.sway,
      y: p.y,
      rot: p.rot + Math.sin(t * p.swf + p.ph) * 0.4,
      sx: p.flip ? Math.max(0.15, Math.abs(Math.cos(t * p.flip + p.ph))) : 1,
      a: p.tw ? p.a * (0.35 + 0.65 * Math.abs(Math.sin(t * p.tw + p.ph))) : p.a,
    };
  }
  function draw(c, img, x, y, size, rot, sx, a) {
    c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(rot); if (sx !== 1) c.scale(sx, 1);
    c.drawImage(img, -size / 2, -size / 2, size, size);
    c.restore();
  }

  function frame(ts) {
    requestAnimationFrame(frame);
    const mode = opt ? opt.mode() : 'off';
    const on = opt && mode !== 'off' && opt.enabled();
    cv.style.display = on ? '' : 'none';
    if (!on) { last = 0; return; }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth, H = window.innerHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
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
      const q = pose(p, t);
      draw(ctx, p.img, q.x, q.y, p.size, q.rot, q.sx, q.a);
    }
  }

  /** vẽ hiệu ứng đang thấy lên ảnh vừa chụp từ video (canvas cùng kích thước video) */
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
      const q = pose(p, t);
      let x = (q.x - offX) / sc;
      const y = (q.y - offY) / sc, s = p.size / sc;
      if (flip) x = vw - x;
      if (x < -s || x > vw + s || y < -s || y > vh + s) continue;
      draw(c, p.img, x, y, s, (flip ? -1 : 1) * q.rot, q.sx, q.a);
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

  window.FallFx = { MODES, init, burn };
})();
