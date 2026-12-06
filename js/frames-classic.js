/* =========================================================
   4 KHUNG GỐC (đúng thiết kế ban đầu) — dải 600×1800 và lưới 1200×1800
   frames.js sẽ đặt chúng lên tờ A5 (2 dải cạnh nhau / 1 lưới), tràn viền.
   ========================================================= */
(function () {
  'use strict';

  const LORA = "'Lora', Georgia, serif";
  const PLAYFAIR = "'Playfair Display', Georgia, serif";
  const SANS = "'Be Vietnam Pro', 'Segoe UI', Arial, sans-serif";

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r || 0, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function spacedWidth(ctx, text, sp) {
    const chars = [...text];
    return chars.reduce((s, c) => s + ctx.measureText(c).width, 0) + sp * (chars.length - 1);
  }
  function spaced(ctx, text, x, y, sp, align) {
    const w = spacedWidth(ctx, text, sp);
    let cx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    ctx.textAlign = 'left';
    for (const c of [...text]) { ctx.fillText(c, cx, y); cx += ctx.measureText(c).width + sp; }
    return w;
  }
  function fit(ctx, fontFn, size, text, maxW, sp) {
    let s = size;
    do {
      ctx.font = fontFn(s);
      if ((sp ? spacedWidth(ctx, text, sp * s / size) : ctx.measureText(text).width) <= maxW) break;
      s -= 1;
    } while (s > 8);
    return s;
  }
  function placeholder(ctx, s, i, ph) {
    ctx.fillStyle = ph.fill; rr(ctx, s.x, s.y, s.w, s.h, s.r); ctx.fill();
    ctx.fillStyle = ph.text; ctx.font = `500 ${ph.size || 15}px ${SANS}`;
    ctx.textBaseline = 'middle';
    spaced(ctx, 'ẢNH ' + (i + 1), s.x + s.w / 2, s.y + s.h / 2, 2.5, 'center');
    ctx.textBaseline = 'alphabetic';
  }
  function footerText(o) {
    const name = (o.eventName || '').trim() || '[TÊN SỰ KIỆN]';
    const date = (o.date || '').trim() || '[NGÀY]';
    return `${name} · ${date}`.toLocaleUpperCase('vi');
  }
  function footer(ctx, o, y, color, size, maxW, cx) {
    ctx.fillStyle = color;
    const txt = footerText(o);
    const s = fit(ctx, (n) => `500 ${n}px ${SANS}`, size, txt, maxW, 3.5);
    spaced(ctx, txt, cx, y, 3.5 * s / size, 'center');
  }
  function bird(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x - s, y);
    ctx.quadraticCurveTo(x - s / 2, y - s * 0.7, x, y);
    ctx.quadraticCurveTo(x + s / 2, y - s * 0.7, x + s, y);
    ctx.stroke();
  }
  function title(ctx, text, font, size, color, x, y, maxW, align) {
    ctx.fillStyle = color;
    fit(ctx, (n) => font.replace('{s}', n), size, text, maxW);
    ctx.textAlign = align || 'center';
    ctx.fillText(text, x, y);
    ctx.textAlign = 'left';
  }
  const T1 = 'Mỗi trang sách trao đi';
  const T2 = 'một chân trời mở rộng';

  /* 1. Bình minh xanh (dải) */
  const nightYs = [233, 551, 869, 1187];
  const night = {
    id: 'classic-night', name: 'Gốc · Bình minh xanh', kind: 'strip', w: 600, h: 1800,
    slots: nightYs.map((y) => ({ x: 42, y: y + 5, w: 516, h: 287, r: 1 })),
    ph: { fill: '#2c3a5c', text: '#b9c3da' },
    bg(ctx, o) {
      ctx.fillStyle = '#1f2a44'; ctx.fillRect(0, 0, 600, 1800);
      ctx.fillStyle = '#d6a24e'; ctx.font = `600 13px ${SANS}`;
      spaced(ctx, 'PHOTOBOOTH', 300, 77, 5, 'center');
      ctx.strokeStyle = '#d6a24e'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(170, 72); ctx.lineTo(202, 72); ctx.moveTo(398, 72); ctx.lineTo(430, 72); ctx.stroke();
      ctx.beginPath(); ctx.arc(206, 72, 3.5, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(394, 72, 3.5, 0, Math.PI * 2); ctx.stroke();
      title(ctx, T1, `700 {s}px ${LORA}`, 35, '#f4ead8', 300, 125, 540);
      title(ctx, T2, `italic 500 {s}px ${LORA}`, 31, '#d9a24c', 300, 173, 520);

      ctx.strokeStyle = '#8a93a8'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(36, 1656); ctx.lineTo(110, 1656); ctx.moveTo(490, 1656); ctx.lineTo(564, 1656); ctx.stroke();
      ctx.strokeStyle = '#4b5570';
      ctx.beginPath(); ctx.moveTo(66, 1668); ctx.lineTo(110, 1668); ctx.moveTo(490, 1668); ctx.lineTo(534, 1668); ctx.stroke();
      const cx = 300, cy = 1642;
      ctx.fillStyle = '#e2a84a';
      ctx.beginPath(); ctx.arc(cx, cy, 62, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d6a24e'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      for (const deg of [-90, -54, -126, -22, -158]) {
        const a = deg * Math.PI / 180;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 82, cy + Math.sin(a) * 82);
        ctx.lineTo(cx + Math.cos(a) * 100, cy + Math.sin(a) * 100);
        ctx.stroke();
      }
      ctx.strokeStyle = '#f3ebdd'; ctx.lineWidth = 1.8;
      bird(ctx, 146, 1589, 8); bird(ctx, 174, 1572, 6); bird(ctx, 440, 1584, 7);
      ctx.lineCap = 'butt';
      ctx.fillStyle = '#f6eedc';
      ctx.beginPath(); ctx.moveTo(102, 1650); ctx.quadraticCurveTo(200, 1638, 300, 1660); ctx.lineTo(300, 1722); ctx.quadraticCurveTo(200, 1700, 102, 1710); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ece0c8';
      ctx.beginPath(); ctx.moveTo(498, 1650); ctx.quadraticCurveTo(400, 1638, 300, 1660); ctx.lineTo(300, 1722); ctx.quadraticCurveTo(400, 1700, 498, 1710); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#c9b48c'; ctx.lineWidth = 1.2;
      for (let i = 0; i < 3; i++) {
        const y = 1668 + i * 12;
        ctx.beginPath(); ctx.moveTo(136, y); ctx.quadraticCurveTo(215, y - 8, 282, y + 6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(464, y); ctx.quadraticCurveTo(385, y - 8, 318, y + 6); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(300, 1660); ctx.lineTo(300, 1722); ctx.stroke();
      footer(ctx, o, 1752, '#b9c3da', 14, 520, 300);
    },
    fg(ctx) {
      for (const y of nightYs) {
        ctx.strokeStyle = '#f3ebdd'; ctx.lineWidth = 5;
        rr(ctx, 39.5, y + 2.5, 521, 292, 4); ctx.stroke();
        ctx.fillStyle = '#d6a04a';
        ctx.beginPath(); ctx.moveTo(565, y + 263); ctx.lineTo(565, y + 299); ctx.lineTo(529, y + 299); ctx.closePath(); ctx.fill();
      }
    },
  };

  /* 2. Chương mở đầu (dải) */
  const chapYs = [260, 572, 884, 1196];
  const chapter = {
    id: 'classic-chapter', name: 'Gốc · Chương mở đầu', kind: 'strip', w: 600, h: 1800,
    slots: chapYs.map((y) => ({ x: 46, y: y + 6, w: 508, h: 253, r: 0 })),
    ph: { fill: '#e8dcc6', text: '#6e6466' },
    bg(ctx, o) {
      ctx.fillStyle = '#f4ece0'; ctx.fillRect(0, 0, 600, 1800);
      ctx.fillStyle = '#b5503a';
      ctx.beginPath(); ctx.moveTo(508, 0); ctx.lineTo(552, 0); ctx.lineTo(552, 120); ctx.lineTo(530, 100); ctx.lineTo(508, 120); ctx.closePath(); ctx.fill();
      ctx.font = `500 13px ${SANS}`;
      spaced(ctx, 'CHƯƠNG MỞ ĐẦU', 40, 88, 3.5, 'left');
      title(ctx, T1, `700 {s}px ${PLAYFAIR}`, 40, '#2a2838', 40, 136, 450, 'left');
      title(ctx, T2, `italic 400 {s}px ${PLAYFAIR}`, 32, '#5e566a', 40, 182, 450, 'left');
      ctx.strokeStyle = '#6e6466'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(40, 239.5); ctx.lineTo(560, 239.5); ctx.stroke();
      chapYs.forEach((y, i) => {
        ctx.strokeStyle = '#6e6466'; ctx.lineWidth = 1;
        ctx.strokeRect(40.5, y + 0.5, 519, 264);
        ctx.fillStyle = '#5e566a';
        ctx.font = `italic 400 14px ${PLAYFAIR}`;
        ctx.textAlign = 'center';
        ctx.fillText(`— trang ${i + 1} —`, 300, y + 282);
        ctx.textAlign = 'left';
      });
      ctx.strokeStyle = '#2a2838'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(60, 1634); ctx.lineTo(540, 1634); ctx.stroke();
      ctx.fillStyle = '#b5503a';
      ctx.beginPath(); ctx.arc(300, 1634, 26, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#b5503a'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(300, 1634, 40, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#f4ece0'; ctx.strokeStyle = '#2a2838'; ctx.lineWidth = 1.8; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(150, 1632); ctx.quadraticCurveTo(225, 1626, 300, 1640); ctx.lineTo(300, 1680); ctx.quadraticCurveTo(225, 1668, 150, 1674); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(450, 1632); ctx.quadraticCurveTo(375, 1626, 300, 1640); ctx.lineTo(300, 1680); ctx.quadraticCurveTo(375, 1668, 450, 1674); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.lineJoin = 'miter';
      footer(ctx, o, 1712, '#5e566a', 14, 500, 300);
    },
    fg(ctx) {
      ctx.strokeStyle = '#6e6466'; ctx.lineWidth = 1.2;
      for (const y of chapYs) ctx.strokeRect(46, y + 6, 508, 253);
    },
  };

  /* 3. Hoàng hôn đào (dải) */
  const sunYs = [328, 634, 940, 1246];
  const sunset = {
    id: 'classic-sunset', name: 'Gốc · Hoàng hôn đào', kind: 'strip', w: 600, h: 1800,
    slots: sunYs.map((y) => ({ x: 50, y: y + 10, w: 500, h: 265, r: 6 })),
    ph: { fill: '#efd3c2', text: '#7a5a5e' },
    bg(ctx, o) {
      ctx.fillStyle = '#fbebdd'; ctx.fillRect(0, 0, 600, 300);
      ctx.fillStyle = '#f7dfcd'; ctx.fillRect(0, 300, 600, 1500);
      ctx.fillStyle = '#ecc6b8';
      ctx.beginPath(); ctx.arc(300, 150, 96, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c4573f';
      ctx.beginPath(); ctx.arc(300, 150, 64, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#3a2a3e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 151.5); ctx.lineTo(600, 151.5); ctx.stroke();
      ctx.strokeStyle = '#c8b0ab'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(120, 167); ctx.lineTo(480, 167); ctx.stroke();
      title(ctx, T1, `italic 500 {s}px ${LORA}`, 35, '#3a2a3e', 300, 237, 540);
      ctx.fillStyle = '#c4573f';
      const sub = T2.toLocaleUpperCase('vi');
      const s = fit(ctx, (n) => `700 ${n}px ${SANS}`, 17, sub, 520, 4.5);
      spaced(ctx, sub, 300, 268, 4.5 * s / 17, 'center');
      for (const y of sunYs) { ctx.fillStyle = '#ffffff'; rr(ctx, 40, y, 520, 285, 10); ctx.fill(); }
      const bars = [['#5f8070', 210, 1642, 170], ['#e6a13c', 180, 1665, 200], ['#c4573f', 190, 1689, 220], ['#3a2a3e', 170, 1713, 260]];
      for (const [c, x, y, w] of bars) {
        ctx.fillStyle = c; rr(ctx, x, y, w, 22, 2); ctx.fill();
        ctx.strokeStyle = '#fbebdd'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(x + 14, y + 11); ctx.lineTo(x + 54, y + 11); ctx.stroke();
      }
      footer(ctx, o, 1765, '#6e5560', 14, 520, 300);
    },
  };

  /* 4. Lưới 2×2 (1200×1800) */
  const grid = {
    id: 'classic-grid', name: 'Gốc · Lưới 2×2', kind: 'grid', w: 1200, h: 1800,
    slots: [
      { x: 100, y: 350, w: 460, h: 540, r: 0 }, { x: 640, y: 350, w: 460, h: 540, r: 0 },
      { x: 100, y: 920, w: 460, h: 540, r: 0 }, { x: 640, y: 920, w: 460, h: 540, r: 0 },
    ],
    ph: { fill: '#ddcfb4', text: '#5e5340', size: 20 },
    bg(ctx, o) {
      ctx.fillStyle = '#1f2a44'; ctx.fillRect(0, 0, 1200, 1800);
      ctx.fillStyle = '#d6a24e'; ctx.font = `600 18px ${SANS}`;
      spaced(ctx, 'PHOTOBOOTH', 600, 104, 7, 'center');
      title(ctx, T1, `700 {s}px ${LORA}`, 62, '#f4ead8', 600, 178, 1080);
      title(ctx, T2, `italic 500 {s}px ${LORA}`, 45, '#d9a24c', 600, 244, 1000);
      ctx.fillStyle = '#f7efe2'; rr(ctx, 60, 310, 1080, 1190, 10); ctx.fill();
      ctx.strokeStyle = '#c8b48a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(600, 350); ctx.lineTo(600, 1460); ctx.stroke();
      const txt = footerText(o);
      const s = fit(ctx, (n) => `500 ${n}px ${SANS}`, 22, txt, 880, 4);
      const tw = spacedWidth(ctx, txt, 4 * s / 22);
      const x0 = (1200 - (120 + 24 + tw)) / 2;
      ctx.fillStyle = '#e2a84a';
      ctx.beginPath(); ctx.arc(x0 + 60, 1645, 30, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#f4ead8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x0, 1645); ctx.lineTo(x0 + 120, 1645); ctx.stroke();
      ctx.strokeStyle = '#4b5570';
      ctx.beginPath(); ctx.moveTo(x0 + 36, 1665); ctx.lineTo(x0 + 84, 1665); ctx.stroke();
      ctx.fillStyle = '#b9c3da';
      spaced(ctx, txt, x0 + 144, 1643, 4 * s / 22, 'left');
    },
  };

  /** Vẽ 1 khung gốc ở hệ số k. drawPhoto(ctx, img, x, y, w, h, r) do frames.js cung cấp (có làm nét khi in) */
  function renderClassic(f, photos, opts, k, drawPhoto) {
    const c = document.createElement('canvas');
    c.width = Math.round(f.w * k); c.height = Math.round(f.h * k);
    const ctx = c.getContext('2d');
    ctx.scale(k, k);
    ctx.__scale = k;
    ctx.imageSmoothingQuality = 'high';
    f.bg(ctx, opts || {});
    f.slots.forEach((s, i) => {
      if (photos && photos[i]) drawPhoto(ctx, photos[i], s.x, s.y, s.w, s.h, s.r);
      else placeholder(ctx, s, i, f.ph);
    });
    if (f.fg) f.fg(ctx, opts || {});
    return c;
  }

  window.CLASSIC_FRAMES = [night, chapter, sunset, grid];
  window.renderClassic = renderClassic;
})();
