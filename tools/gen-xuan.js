/* =========================================================
   VẼ 20 KHUNG "XUÂN YÊU THƯƠNG" (Trường THCS THSP Lý Tự Trọng) — 1200 × 3600, 3 ô ảnh trong suốt
   Chạy tools/gen-xuan.html qua máy chủ nội bộ có POST /save?path=...
   Dải băng dưới tiêu đề để trống: app tự in tên lớp lên (xem "label" trong frames.json).
   ========================================================= */
(() => {
  const W = 1200, H = 3600, TAU = Math.PI * 2;
  const SLOTS = [[120, 820, 960, 627], [120, 1567, 960, 627], [120, 2314, 960, 627]]; // giống bộ Giáng Sinh 3 ô
  const SCRIPT = "'Dancing Script', cursive", SANS = "'Be Vietnam Pro', 'Segoe UI', sans-serif", SERIF = "'Lora', Georgia, serif";
  const EMO = "'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif";
  const RIB = { cx: 600, cy: 672, w: 760, h: 100 };   // dải băng tên lớp
  const LABEL = { y: 674, w: 690, size: 48 };
  const SCHOOL = 'TRƯỜNG THCS THSP LÝ TỰ TRỌNG';

  /* ---------- tiện ích ---------- */
  function rng(seed) {
    return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function rgba(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; }
  function lin(c, x0, y0, x1, y1, stops) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    return g;
  }
  function fillBg(c, stops) { c.fillStyle = lin(c, 0, 0, 0, H, stops); c.fillRect(0, 0, W, H); }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
  function dot(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  function line(c, x0, y0, x1, y1) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
  function glow(c, x, y, r, col, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function starPath(c, x, y, r, pts, inner, rot) {
    pts = pts || 5; inner = inner || 0.45; rot = rot === undefined ? -Math.PI / 2 : rot;
    c.beginPath();
    for (let i = 0; i < pts * 2; i++) { const q = i % 2 ? r * inner : r, a = rot + i * Math.PI / pts; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    c.closePath();
  }
  function star(c, x, y, r, col) { c.fillStyle = col; starPath(c, x, y, r); c.fill(); }
  function sparkle(c, x, y, r, col) { c.fillStyle = col; starPath(c, x, y, r, 4, 0.22); c.fill(); }
  function emoji(c, ch, x, y, size, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0);
    c.font = `${size}px ${EMO}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, 0, 0); c.restore();
  }
  /** trang trí 2 lề trái/phải (giữa các ô ảnh) */
  function margins(c, r, n, fn) {
    for (let i = 0; i < n; i++) {
      const left = i % 2 === 0, x = left ? 22 + r() * 76 : 1102 + r() * 76, y = 820 + (i + r()) * (2120 / n);
      fn(x, y, r, left);
    }
  }
  function hills(c, y, col, amp, seed, wave) {
    const r = rng(seed), a = r() * 6, b = r() * 6; wave = wave || 230;
    c.fillStyle = col; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 10) c.lineTo(x, y + amp * 0.6 * Math.sin(x / wave + a) + amp * 0.4 * Math.sin(x / (wave * 0.42) + b));
    c.lineTo(W, H); c.closePath(); c.fill();
  }
  function rays(c, x, y, n, col, a) {
    c.save(); c.fillStyle = rgba(col, a);
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * TAU, t1 = t0 + TAU / n / 2;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(t0) * 4000, y + Math.sin(t0) * 4000); c.lineTo(x + Math.cos(t1) * 4000, y + Math.sin(t1) * 4000); c.closePath(); c.fill();
    }
    c.restore();
  }
  function confetti(c, r, n, cols, y0, y1) {
    for (let i = 0; i < n; i++) {
      c.save(); c.translate(r() * W, y0 + r() * (y1 - y0)); c.rotate(r() * TAU);
      c.fillStyle = rgba(cols[i % cols.length], 0.55 + r() * 0.4); c.fillRect(-7, -3, 14, 7); c.restore();
    }
  }
  function leaf(c, x, y, len, wid, rot, col) {
    c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = col;
    c.beginPath(); c.moveTo(-len / 2, 0);
    c.quadraticCurveTo(-len / 4, -wid, 0, -wid * 0.55); c.quadraticCurveTo(len / 4, -wid, len / 2, 0);
    c.quadraticCurveTo(len / 4, wid, 0, wid * 0.55); c.quadraticCurveTo(-len / 4, wid, -len / 2, 0); c.fill();
    c.restore();
  }
  function heart(c, x, y, s, col, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(s, s); c.fillStyle = col;
    c.beginPath(); c.moveTo(0, 12);
    c.bezierCurveTo(-26, -6, -14, -30, 0, -16); c.bezierCurveTo(14, -30, 26, -6, 0, 12); c.fill();
    c.restore();
  }

  /* ---------- hình vẽ ngày Tết ---------- */
  const FLOWER = {
    mai: { petal: '#ffd23f', edge: '#f4a300', center: '#c46a00', wood: '#5b3a29' },
    dao: { petal: '#f9a8c7', edge: '#e5739c', center: '#b0164f', wood: '#4a2c22' },
    trang: { petal: '#ffffff', edge: '#e6e6e6', center: '#e0a526', wood: '#5b3a29' },
  };
  /** 1 bông hoa 5 cánh */
  function flower(c, x, y, r, k, rot) {
    const F = FLOWER[k] || FLOWER.mai;
    c.save(); c.translate(x, y); c.rotate(rot || 0);
    for (let i = 0; i < 5; i++) {
      c.save(); c.rotate(i * TAU / 5);
      c.fillStyle = F.petal; c.beginPath(); c.ellipse(0, -r * 0.55, r * 0.42, r * 0.58, 0, 0, TAU); c.fill();
      c.strokeStyle = F.edge; c.lineWidth = Math.max(1, r * 0.06); c.stroke();
      c.restore();
    }
    dot(c, 0, 0, r * 0.22, F.center);
    c.fillStyle = F.center;
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; dot(c, Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36, r * 0.05, F.center); }
    c.restore();
  }
  function bud(c, x, y, r, k) { const F = FLOWER[k] || FLOWER.mai; dot(c, x, y, r, F.petal); c.strokeStyle = F.edge; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); }
  /** cành hoa mai / đào: cành gỗ phân nhánh + hoa, nụ. ang: hướng mọc (radian) */
  function branch(c, x, y, ang, len, k, seed, w) {
    const r = rng(seed || 1), F = FLOWER[k] || FLOWER.mai, pts = [];
    const twig = (x0, y0, a, L, lw, d) => {
      const x1 = x0 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L;
      const bx = (x0 + x1) / 2 + (r() - 0.5) * L * 0.3, by = (y0 + y1) / 2 + (r() - 0.5) * L * 0.3;
      c.strokeStyle = F.wood; c.lineWidth = lw; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(bx, by, x1, y1); c.stroke();
      pts.push([x1, y1, d], [bx, by, d + 1]);
      if (d > 0) {
        twig(x1, y1, a + 0.25 + r() * 0.45, L * 0.66, lw * 0.62, d - 1);
        twig(x1, y1, a - 0.25 - r() * 0.45, L * 0.6, lw * 0.62, d - 1);
        if (r() < 0.6) twig(bx, by, a + (r() < 0.5 ? 1 : -1) * (0.6 + r() * 0.4), L * 0.5, lw * 0.5, d - 1);
      }
    };
    twig(x, y, ang, len, w || 16, 3);
    for (const [px, py, d] of pts) {
      const q = r();
      if (q < 0.3) continue;                                   // để lộ cành gỗ, hoa thưa tự nhiên
      if (q < 0.5) { bud(c, px + (r() - 0.5) * 20, py + (r() - 0.5) * 20, 6 + r() * 4, k); continue; }
      flower(c, px, py, (d > 2 ? 18 : 25) + r() * 9, k, r() * TAU);
      if (r() < 0.35) leaf(c, px + 16, py + 14, 30, 10, r() * TAU, '#4f8a3a');
    }
  }
  function petals(c, r, n, k, y0, y1) {
    const F = FLOWER[k] || FLOWER.dao;
    for (let i = 0; i < n; i++) {
      c.save(); c.translate(r() * W, y0 + r() * (y1 - y0)); c.rotate(r() * TAU);
      c.fillStyle = rgba(F.petal, 0.6 + r() * 0.35); c.beginPath(); c.ellipse(0, 0, 9 + r() * 6, 5 + r() * 3, 0, 0, TAU); c.fill(); c.restore();
    }
  }
  /** đèn lồng đỏ treo dây từ trên */
  function lantern(c, x, y, r, col, gold, rope) {
    gold = gold || '#ffcf4a';
    if (rope !== false) { c.strokeStyle = rgba('#3a1a0a', 0.6); c.lineWidth = 3; line(c, x, rope === undefined ? 0 : rope, x, y - r * 1.25); }
    glow(c, x, y, r * 2.3, '#ffb347', 0.4);
    const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r * 1.2);
    g.addColorStop(0, '#ff7a5c'); g.addColorStop(0.5, col); g.addColorStop(1, '#6e0a12');
    c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r, r * 1.08, 0, 0, TAU); c.fill();
    c.strokeStyle = rgba(gold, 0.55); c.lineWidth = 3;
    for (const k of [-0.6, -0.25, 0.25, 0.6]) { c.beginPath(); c.ellipse(x, y, r * Math.abs(k), r * 1.08, 0, k < 0 ? Math.PI / 2 : -Math.PI / 2, k < 0 ? Math.PI * 1.5 : Math.PI / 2); c.stroke(); }
    c.fillStyle = gold; rr(c, x - r * 0.5, y - r * 1.22, r, r * 0.22, 4); c.fill(); rr(c, x - r * 0.5, y + r, r, r * 0.22, 4); c.fill();
    c.strokeStyle = col; c.lineWidth = 4;
    for (let i = -2; i <= 2; i++) line(c, x + i * r * 0.1, y + r * 1.22, x + i * r * 0.14, y + r * 1.9);
    c.fillStyle = gold; c.font = `800 ${r * 0.7}px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('福', x, y + r * 0.05);
  }
  /** bao lì xì */
  function envelope(c, x, y, s, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(s, s);
    c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 10; c.shadowOffsetY = 4;
    c.fillStyle = '#d7192b'; rr(c, -50, -75, 100, 150, 10); c.fill();
    c.shadowColor = 'transparent';
    c.fillStyle = '#b3101f'; c.beginPath(); c.moveTo(-50, -65); c.lineTo(0, -25); c.lineTo(50, -65); c.lineTo(50, -75); c.lineTo(-50, -75); c.closePath(); c.fill();
    c.strokeStyle = '#ffcf4a'; c.lineWidth = 3; rr(c, -42, -67, 84, 134, 6); c.stroke();
    dot(c, 0, 10, 26, '#ffcf4a');
    c.fillStyle = '#b3101f'; c.font = `800 20px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('LỘC', 0, 11);
    c.restore();
  }
  function coin(c, x, y, r) {
    const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    g.addColorStop(0, '#fff3b0'); g.addColorStop(0.6, '#f2b705'); g.addColorStop(1, '#a87400');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.strokeStyle = '#a87400'; c.lineWidth = Math.max(2, r * 0.08); c.beginPath(); c.arc(x, y, r * 0.78, 0, TAU); c.stroke();
    c.fillStyle = '#7a1424'; c.fillRect(x - r * 0.22, y - r * 0.22, r * 0.44, r * 0.44);
  }
  /** dây pháo treo */
  function firecrackers(c, x, y0, n, s) {
    c.strokeStyle = '#7a1424'; c.lineWidth = 4 * s; line(c, x, 0, x, y0 + n * 46 * s);
    for (let i = 0; i < n; i++) {
      const y = y0 + i * 46 * s, side = i % 2 ? 1 : -1;
      c.save(); c.translate(x + side * 20 * s, y); c.rotate(side * 0.5);
      c.fillStyle = '#d7192b'; rr(c, -11 * s, -26 * s, 22 * s, 52 * s, 4 * s); c.fill();
      c.fillStyle = '#ffcf4a'; c.fillRect(-11 * s, -26 * s, 22 * s, 7 * s); c.fillRect(-11 * s, 19 * s, 22 * s, 7 * s);
      c.restore();
    }
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.5, L = 30 * s; c.strokeStyle = '#ffcf4a'; c.lineWidth = 3; line(c, x, y0 + n * 46 * s + 10, x + Math.cos(a + Math.PI) * L, y0 + n * 46 * s + 10 - Math.sin(a + Math.PI) * L); }
  }
  /** bánh chưng */
  function banhChung(c, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = '#2e7d32'; rr(c, -90, -150, 180, 150, 10); c.fill();
    c.fillStyle = '#43a047'; rr(c, -80, -140, 160, 130, 8); c.fill();
    c.fillStyle = '#d7ccc8'; [-35, 35].forEach((d) => { c.fillRect(d - 6, -150, 12, 150); c.fillRect(-90, -75 + d - 6, 180, 12); });
    c.restore();
  }
  /** cây quất trong chậu */
  function kumquat(c, x, y, s, seed) {
    const r = rng(seed || 3);
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = '#b3101f'; c.beginPath(); c.moveTo(-110, -150); c.lineTo(110, -150); c.lineTo(80, 0); c.lineTo(-80, 0); c.closePath(); c.fill();
    c.fillStyle = '#ffcf4a'; c.fillRect(-114, -160, 228, 22);
    c.fillStyle = '#ffcf4a'; c.font = `800 44px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('福', 0, -78);
    c.strokeStyle = '#5b3a29'; c.lineWidth = 16; line(c, 0, -160, 0, -260);
    for (let i = 0; i < 34; i++) { const a = r() * TAU, d = r() * 150; dot(c, Math.cos(a) * d * 1.1, -380 + Math.sin(a) * d * 0.8, 46 + r() * 26, i % 3 ? '#2e7d32' : '#388e3c'); }
    for (let i = 0; i < 26; i++) { const a = r() * TAU, d = r() * 150; dot(c, Math.cos(a) * d * 1.1, -380 + Math.sin(a) * d * 0.8, 13, '#ff9800'); dot(c, Math.cos(a) * d * 1.1 - 4, -384 + Math.sin(a) * d * 0.8, 4, '#ffe0b2'); }
    envelope(c, -120, -380, 0.45, -0.2); envelope(c, 125, -330, 0.45, 0.2);
    c.restore();
  }
  function firework(c, x, y, R, col, seed) {
    const r = rng(seed || 5), n = 26;
    glow(c, x, y, R * 1.3, col, 0.35);
    c.strokeStyle = col; c.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n + r() * 0.1, L = R * (0.75 + r() * 0.25);
      c.lineWidth = 4; line(c, x + Math.cos(a) * R * 0.2, y + Math.sin(a) * R * 0.2, x + Math.cos(a) * L, y + Math.sin(a) * L);
      dot(c, x + Math.cos(a) * (L + 10), y + Math.sin(a) * (L + 10), 5, '#ffffff');
    }
    dot(c, x, y, 8, '#ffffff');
  }
  /** mây tường vân */
  function cloud(c, x, y, s, col, lw) {
    c.save(); c.translate(x, y); c.scale(s, s); c.strokeStyle = col; c.lineWidth = (lw || 8) / s; c.lineCap = 'round';
    c.beginPath(); c.arc(0, 0, 40, Math.PI * 0.9, Math.PI * 2.4); c.stroke();
    c.beginPath(); c.arc(0, 0, 20, Math.PI * 1.2, Math.PI * 2.6); c.stroke();
    c.beginPath(); c.arc(70, 10, 30, Math.PI, Math.PI * 2.2); c.stroke();
    c.beginPath(); c.arc(-62, 12, 26, Math.PI * 0.8, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(-90, 30); c.lineTo(100, 30); c.stroke();
    c.restore();
  }
  /** mái trường: dãy lớp học + cột cờ */
  function school(c, x, y, s, col, win, roof) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = col; c.fillRect(-330, -190, 660, 190);
    c.fillStyle = roof; c.beginPath(); c.moveTo(-360, -186); c.lineTo(-300, -240); c.lineTo(300, -240); c.lineTo(360, -186); c.closePath(); c.fill();
    c.fillStyle = col; c.fillRect(-90, -320, 180, 140);
    c.fillStyle = roof; c.beginPath(); c.moveTo(-115, -316); c.lineTo(0, -390); c.lineTo(115, -316); c.closePath(); c.fill();
    c.fillStyle = win;
    for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) { if (i === 4) continue; c.fillRect(-300 + i * 70, -165 + row * 80, 40, 46); }
    c.fillRect(-28, -90, 56, 90); dot(c, 0, -262, 26, win);
    c.fillStyle = '#5a5a5a'; c.fillRect(250, -520, 8, 330);
    c.fillStyle = '#da251d'; c.fillRect(258, -520, 110, 72); star(c, 313, -484, 22, '#ffde00');
    c.restore();
  }
  function sunrise(c, x, y, r) { glow(c, x, y, r * 3, '#ffcf70', 0.55); dot(c, x, y, r, '#ffb627'); }

  /* ---------- chữ ---------- */
  function fitFont(c, text, weight, size, family, maxW) {
    do { c.font = `${weight} ${size}px ${family}`; size -= 2; } while (c.measureText(text).width > maxW && size > 10);
  }
  function title(c, T) {
    c.save(); c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    fitFont(c, 'Xuân Yêu Thương', 700, 140, SCRIPT, 1060);
    if (T.titleShadow) { c.shadowColor = T.titleShadow; c.shadowBlur = 16; c.shadowOffsetY = 4; }
    c.fillStyle = T.titleCol; c.fillText('Xuân Yêu Thương', 600, 462);
    c.shadowColor = 'transparent';
    c.letterSpacing = '5px'; fitFont(c, SCHOOL, 800, 34, SANS, 860); c.fillStyle = T.eyeCol;
    const w = c.measureText(SCHOOL).width;
    c.fillText(SCHOOL, 603, 548);
    c.letterSpacing = '0px';
    star(c, 600 - w / 2 - 32, 536, 16, T.eyeCol); star(c, 600 + w / 2 + 32, 536, 16, T.eyeCol); // 2 ngôi sao cùng màu chữ (thay bông hoa màu)
    c.restore();
  }
  function ribbon(c, T) {
    const { cx, cy, w, h } = RIB, [fill, dark] = T.rib;
    for (const sd of [-1, 1]) {
      const xi = cx + sd * (w / 2 - 40), xo = cx + sd * (w / 2 + 78), t = cy - h / 2 + 24, b = cy + h / 2 + 24;
      c.fillStyle = dark; c.beginPath(); c.moveTo(xi, t); c.lineTo(xo, t); c.lineTo(xo - sd * 30, (t + b) / 2); c.lineTo(xo, b); c.lineTo(xi, b); c.closePath(); c.fill();
      c.fillStyle = rgba('#000000', 0.3); c.beginPath(); c.moveTo(cx + sd * w / 2, cy + h / 2); c.lineTo(cx + sd * (w / 2 - 40), cy + h / 2); c.lineTo(cx + sd * (w / 2 - 40), cy + h / 2 + 24); c.closePath(); c.fill();
    }
    c.save(); c.shadowColor = rgba('#000000', 0.25); c.shadowBlur = 10; c.shadowOffsetY = 3;
    c.fillStyle = fill; rr(c, cx - w / 2, cy - h / 2, w, h, 10); c.fill(); c.restore();
    c.strokeStyle = rgba(T.rib[2], 0.45); c.lineWidth = 3; rr(c, cx - w / 2 + 10, cy - h / 2 + 10, w - 20, h - 20, 6); c.stroke();
  }
  function verse(c, T) {
    if (!T.verse) return;
    const [s, col] = T.verse;
    c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
    fitFont(c, s, 'italic 600', 44, SERIF, 1080);
    if (T.verseBand) { const w = c.measureText(s).width + 60; c.fillStyle = T.verseBand; rr(c, 600 - w / 2, 3016, w, 70, 35); c.fill(); }
    c.fillStyle = col; c.fillText(s, 600, 3052);
    c.restore();
  }
  function punch(c) {
    c.save(); c.globalCompositeOperation = 'destination-out'; c.globalAlpha = 1;
    c.fillStyle = '#000000'; // màu đặc: màu bán trong suốt chỉ xoá được một phần
    for (const [x, y, w, h] of SLOTS) { rr(c, x, y, w, h, 16); c.fill(); }
    c.restore();
  }
  function borders(c, T) {
    const [col, lw, style] = T.border;
    for (const [x, y, w, h] of SLOTS) {
      const p = lw / 2 + 1;
      c.save(); c.shadowColor = rgba('#000000', 0.25); c.shadowBlur = 12;
      c.strokeStyle = col; c.lineWidth = lw; rr(c, x - p, y - p, w + 2 * p, h + 2 * p, 16 + p); c.stroke();
      c.restore();
      if (style === 'double') { c.strokeStyle = T.border[3]; c.lineWidth = 3; rr(c, x - lw - 8, y - lw - 8, w + 2 * lw + 16, h + 2 * lw + 16, 26 + lw); c.stroke(); }
      if (style === 'dash') { c.setLineDash([4, 14]); c.lineCap = 'round'; c.strokeStyle = T.border[3]; c.lineWidth = 6; rr(c, x - lw - 10, y - lw - 10, w + 2 * lw + 20, h + 2 * lw + 20, 28 + lw); c.stroke(); c.setLineDash([]); }
    }
  }
  function corners(c, fn, which) {
    SLOTS.forEach(([x, y, w, h], i) => {
      const pts = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]];
      (which ? which(i) : [0, 3]).forEach((k) => fn(pts[k][0], pts[k][1], i, k));
    });
  }
  /** câu đối dọc ở 2 lề: mỗi chữ một ô */
  function couplet(c, x, words, y0, col, gold) {
    const step = 2200 / words.length;
    c.save(); c.fillStyle = col; rr(c, x - 44, y0 - 20, 88, 2240, 12); c.fill();
    c.strokeStyle = gold; c.lineWidth = 3; rr(c, x - 36, y0 - 12, 72, 2224, 8); c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = gold;
    words.forEach((wd, i) => { fitFont(c, wd, 800, 30, SANS, 66); c.fillText(wd, x, y0 + step * (i + 0.5)); });
    c.restore();
  }

  /* ---------- 20 khung ---------- */
  const RED = ['#7a0c18', '#b3101f', '#d7192b'];
  const THEMES = [
    {
      key: 'mai_vang', name: 'Hoa mai vàng', seed: 1,
      bg(c, r) { fillBg(c, RED); for (let i = 0; i < 120; i++) sparkle(c, r() * W, r() * H, 4 + r() * 8, rgba('#ffd23f', 0.5)); },
      top(c) { branch(c, -20, 60, 0.35, 240, 'mai', 11); branch(c, 1220, 80, Math.PI - 0.35, 230, 'mai', 12); },
      bottom(c) { branch(c, -20, 3560, -0.45, 260, 'mai', 13); branch(c, 1220, 3540, Math.PI + 0.45, 250, 'mai', 14); envelope(c, 600, 3440, 0.9, 0.08); },
      side(c, r) { margins(c, r, 10, (x, y) => flower(c, x, y, 18 + r() * 10, 'mai', r() * TAU)); },
      over(c) { corners(c, (x, y) => flower(c, x, y, 30, 'mai', 0.3)); },
      titleCol: '#ffe08a', titleShadow: 'rgba(0,0,0,.45)', eyeCol: '#fff3c4', rib: ['#ffcf4a', '#c9961a', '#7a0c18'], label: '#7a0c18',
      border: ['#ffd23f', 10], verse: ['An khang thịnh vượng – Vạn sự như ý', '#ffe08a'],
    },
    {
      key: 'hoa_dao', name: 'Hoa đào hồng', seed: 2,
      bg(c, r) { fillBg(c, ['#fff5f8', '#ffe1ea', '#ffc9da']); petals(c, r, 140, 'dao', 0, H); },
      top(c) { branch(c, -20, 40, 0.3, 250, 'dao', 21); branch(c, 1220, 60, Math.PI - 0.3, 240, 'dao', 22); },
      bottom(c) { branch(c, -20, 3580, -0.5, 270, 'dao', 23); branch(c, 1220, 3560, Math.PI + 0.5, 260, 'dao', 24); },
      side(c, r) { margins(c, r, 10, (x, y) => flower(c, x, y, 16 + r() * 10, 'dao', r() * TAU)); },
      over(c) { corners(c, (x, y) => flower(c, x, y, 30, 'dao', 0.5), () => [1, 2]); },
      titleCol: '#c2185b', titleShadow: 'rgba(255,255,255,.9)', eyeCol: '#8e1d4c', eyeFlower: 'dao', rib: ['#c2185b', '#880e4f', '#ffffff'], label: '#ffffff',
      border: ['#ffffff', 14, 'double', '#e5739c'], verse: ['Xuân yêu thương – Tết sum vầy', '#ad1457'],
    },
    {
      key: 'den_long', name: 'Đèn lồng đỏ', seed: 3,
      bg(c, r) { fillBg(c, ['#1a0b12', '#3d0f1c', '#62121f']); for (let i = 0; i < 150; i++) dot(c, r() * W, r() * H, 1 + r() * 3, rgba('#ffd9a0', 0.3 + r() * 0.5)); },
      top(c) { [[110, 170, 62], [320, 250, 52], [880, 250, 52], [1090, 170, 62]].forEach(([x, y, q]) => lantern(c, x, y, q, '#d7192b')); },
      bottom(c) { firework(c, 260, 3300, 150, '#ffcf4a', 31); firework(c, 900, 3260, 170, '#ff6b6b', 32); firework(c, 600, 3420, 110, '#ffffff', 33); },
      side(c, r) { margins(c, r, 8, (x, y) => lantern(c, x, y, 24, '#d7192b', '#ffcf4a', false)); },
      over(c) { },
      titleCol: '#ffcf4a', titleShadow: 'rgba(0,0,0,.6)', eyeCol: '#ffd9a0', rib: ['#d7192b', '#8a0b20', '#ffcf4a'], label: '#ffffff',
      border: ['#ffcf4a', 8], verse: ['Đón Xuân rực rỡ – Ước mơ bay xa', '#ffcf4a'],
    },
    {
      key: 'phao_hoa', name: 'Pháo hoa đêm giao thừa', seed: 4,
      bg(c, r) { fillBg(c, ['#060b24', '#14215a', '#2a2f7a']); for (let i = 0; i < 220; i++) dot(c, r() * W, r() * 3300, 1 + r() * 2.5, rgba('#ffffff', 0.3 + r() * 0.6)); },
      top(c) { firework(c, 170, 200, 140, '#ffcf4a', 41); firework(c, 1030, 220, 150, '#ff6bb5', 42); firework(c, 600, 120, 90, '#7ee8fa', 43); },
      bottom(c) { school(c, 600, 3600, 1.1, '#121a44', '#ffd36b', '#0b1030'); firework(c, 150, 3200, 110, '#7ee8fa', 44); firework(c, 1060, 3180, 120, '#ffcf4a', 45); },
      side(c, r) { margins(c, r, 10, (x, y) => sparkle(c, x, y, 12 + r() * 12, ['#ffcf4a', '#ff6bb5', '#7ee8fa'][(r() * 3) | 0])); },
      over(c) { corners(c, (x, y) => sparkle(c, x, y, 28, '#ffffff'), () => [1]); },
      titleCol: '#ffffff', titleShadow: 'rgba(255,107,181,.7)', eyeCol: '#bcd3ff', rib: ['#ff4f8b', '#b3245c', '#ffffff'], label: '#ffffff',
      border: ['#ffffff', 8], verse: ['Chúc mừng năm mới – Tân niên vạn phúc', '#ffe08a'],
    },
    {
      key: 'li_xi', name: 'Lì xì may mắn', seed: 5,
      bg(c, r) { fillBg(c, ['#ffe9a8', '#ffd36b', '#f6b73c']); for (let i = 0; i < 60; i++) coin(c, r() * W, r() * H, 10 + r() * 10); },
      top(c, r) { for (let i = 0; i < 6; i++) envelope(c, 90 + i * 204, 170 + (i % 2) * 70, 0.95, (r() - 0.5) * 0.6); },
      bottom(c, r) { for (let i = 0; i < 5; i++) envelope(c, 140 + i * 230, 3420 + (i % 2) * 60, 1.15, (r() - 0.5) * 0.5); coin(c, 600, 3560, 40); },
      side(c, r) { margins(c, r, 10, (x, y) => coin(c, x, y, 16 + r() * 8)); },
      over(c) { corners(c, (x, y) => envelope(c, x, y, 0.42, -0.25), (i) => (i % 2 ? [1] : [2])); },
      titleCol: '#b3101f', titleShadow: 'rgba(255,255,255,.7)', eyeCol: '#7a0c18', rib: ['#b3101f', '#7a0c18', '#ffe08a'], label: '#ffe08a',
      border: ['#d7192b', 10, 'double', '#d7192b'], verse: ['Lộc xuân đầy nhà – Niềm vui đầy ắp', '#7a0c18'],
    },
    {
      key: 'banh_chung', name: 'Bánh chưng xanh', seed: 6,
      bg(c, r) { fillBg(c, ['#f3fbe9', '#dcefc8', '#bfe0a3']); for (let i = 0; i < 70; i++) leaf(c, r() * W, r() * H, 40, 13, r() * TAU, rgba('#4f8a3a', 0.25)); },
      top(c) { branch(c, -20, 60, 0.32, 240, 'mai', 61); branch(c, 1220, 60, Math.PI - 0.32, 240, 'dao', 62); },
      bottom(c) { banhChung(c, 330, 3580, 1.25); banhChung(c, 600, 3560, 1.0); emoji(c, '🍉', 850, 3480, 130); lantern(c, 1080, 3330, 50, '#d7192b', '#ffcf4a', 3150); },
      side(c, r) { margins(c, r, 10, (x, y) => leaf(c, x, y, 50, 16, r() * TAU, '#4f8a3a')); },
      over(c) { },
      titleCol: '#2e7d32', titleShadow: 'rgba(255,255,255,.9)', eyeCol: '#1b5e20', rib: ['#2e7d32', '#1b5e20', '#ffffff'], label: '#ffffff',
      border: ['#2e7d32', 10, 'dash', '#d7192b'], verse: ['Thịt mỡ, dưa hành, câu đối đỏ – Bánh chưng xanh', '#1b5e20'],
    },
    {
      key: 'cay_quat', name: 'Cây quất ngày Tết', seed: 7,
      bg(c, r) { fillBg(c, ['#fffbe8', '#fff1c2', '#ffe08a']); rays(c, 600, 300, 36, '#ffffff', 0.25); },
      top(c) { sunrise(c, 600, 170, 70); for (const x of [180, 1020]) flower(c, x, 200, 40, 'mai', 0.2); },
      bottom(c) { kumquat(c, 230, 3590, 0.9, 71); kumquat(c, 970, 3590, 0.9, 72); emoji(c, '🧧', 600, 3480, 110); },
      side(c, r) { margins(c, r, 10, (x, y) => { dot(c, x, y, 13, '#ff9800'); leaf(c, x + 10, y - 14, 26, 9, 0.6, '#2e7d32'); }); },
      over(c) { },
      titleCol: '#e65100', titleShadow: 'rgba(255,255,255,.9)', eyeCol: '#bf360c', rib: ['#e65100', '#a63a00', '#ffffff'], label: '#ffffff',
      border: ['#ff9800', 10], verse: ['Quất vàng sai trái – Năm mới sung túc', '#bf360c'],
    },
    {
      key: 'cau_doi', name: 'Câu đối đỏ', seed: 8,
      bg(c, r) { fillBg(c, ['#fff3d6', '#f6dfa6']); for (let i = 0; i < 40; i++) cloud(c, r() * W, r() * H, 0.6, rgba('#d4a017', 0.25), 4); },
      top(c) { lantern(c, 140, 230, 58, '#d7192b'); lantern(c, 1060, 230, 58, '#d7192b'); },
      bottom(c) { branch(c, 400, 3600, -1.25, 230, 'mai', 81); branch(c, 800, 3600, -1.9, 230, 'dao', 82); },
      side(c) { couplet(c, 58, ['AN', 'KHANG', 'THỊNH', 'VƯỢNG'], 820, '#c8102e', '#ffd23f'); couplet(c, 1142, ['VẠN', 'SỰ', 'NHƯ', 'Ý'], 820, '#c8102e', '#ffd23f'); },
      over(c) { },
      titleCol: '#b3101f', eyeCol: '#7a0c18', rib: ['#b3101f', '#7a0c18', '#ffd23f'], label: '#ffd23f',
      border: ['#d4a017', 8, 'double', '#d4a017'], verse: ['Cung chúc tân xuân', '#b3101f'],
    },
    {
      key: 'nam_moi', name: 'Năm Đinh Mùi', seed: 9,
      bg(c, r) { fillBg(c, ['#e6f6ff', '#c8ecff', '#a6dcf7']); for (let i = 0; i < 30; i++) { const x = r() * W, y = r() * H; for (let k = 0; k < 5; k++) dot(c, x + (k - 2) * 30, y + Math.abs(k - 2) * 10, 34 - Math.abs(k - 2) * 7, rgba('#ffffff', 0.7)); } },
      top(c) { emoji(c, '🐐', 160, 220, 150, -0.1); emoji(c, '🐐', 1040, 220, 150, 0.1); flower(c, 600, 160, 50, 'mai', 0); },
      bottom(c) { hills(c, 3430, '#9ed27a', 40, 9); hills(c, 3500, '#7cbf55', 30, 19); emoji(c, '🐐', 320, 3470, 140); emoji(c, '🐑', 880, 3480, 130); emoji(c, '🌼', 600, 3520, 80); },
      side(c, r) { margins(c, r, 10, (x, y) => flower(c, x, y, 16 + r() * 8, r() < 0.5 ? 'mai' : 'dao', r() * TAU)); },
      over(c) { },
      titleCol: '#1f5c99', titleShadow: 'rgba(255,255,255,.9)', eyeCol: '#2f6fa8', rib: ['#ff8f00', '#c56000', '#ffffff'], label: '#ffffff',
      border: ['#ffffff', 14], verse: ['Mừng Xuân Đinh Mùi 2027', '#1f5c99'],
    },
    {
      key: 'mai_truong', name: 'Mái trường mến yêu', seed: 10,
      bg(c, r) { fillBg(c, ['#eef7ff', '#d6ecff', '#ffe7c2']); petals(c, r, 60, 'mai', 0, H); },
      top(c) { branch(c, -20, 50, 0.3, 230, 'mai', 101); branch(c, 1220, 50, Math.PI - 0.3, 230, 'dao', 102); },
      bottom(c) { school(c, 560, 3600, 0.95, '#f6e2b3', '#4a7fb0', '#b3101f'); },
      side(c, r) { margins(c, r, 10, (x, y) => emoji(c, r() < 0.5 ? '📚' : '✏️', x, y, 40, (r() - 0.5) * 0.6)); },
      over(c) { },
      titleCol: '#b3101f', titleShadow: 'rgba(255,255,255,.9)', eyeCol: '#1f4e8c', rib: ['#1f4e8c', '#14325c', '#ffffff'], label: '#ffffff',
      border: ['#1f4e8c', 8, 'double', '#1f4e8c'], verse: ['Xuân về trên mái trường Lý Tự Trọng', '#1f4e8c'],
    },
    {
      key: 'tuong_van', name: 'Tường vân', seed: 11,
      bg(c, r) { fillBg(c, ['#8e0c1c', '#a8102a']); for (let i = 0; i < 55; i++) cloud(c, r() * W, r() * H, 0.7 + r() * 0.5, rgba('#ffcf4a', 0.22), 5); },
      top(c) { cloud(c, 160, 220, 1.4, '#ffcf4a', 9); cloud(c, 1040, 220, 1.4, '#ffcf4a', 9); coin(c, 600, 150, 44); },
      bottom(c) { cloud(c, 220, 3420, 1.8, '#ffcf4a', 10); cloud(c, 980, 3440, 1.8, '#ffcf4a', 10); lantern(c, 600, 3420, 64, '#ffcf4a', '#b3101f', 3200); },
      side(c, r) { margins(c, r, 8, (x, y) => coin(c, x, y, 18)); },
      over(c) { },
      titleCol: '#ffcf4a', titleShadow: 'rgba(0,0,0,.5)', eyeCol: '#ffe9b0', rib: ['#ffcf4a', '#c9961a', '#7a0c18'], label: '#7a0c18',
      border: ['#ffcf4a', 10, 'double', '#ffcf4a'], verse: ['Phúc – Lộc – Thọ – An khang', '#ffcf4a'],
    },
    {
      key: 'cho_hoa', name: 'Chợ hoa Tết', seed: 12,
      bg(c, r) { fillBg(c, ['#fffdf5', '#fff2e0']); for (let i = 0; i < 90; i++) dot(c, r() * W, r() * H, 3 + r() * 5, rgba(['#f9a8c7', '#ffd23f', '#a5d6a7'][i % 3], 0.5)); },
      top(c) { ['🌸', '🌼', '🌷', '🌺', '🌻'].forEach((e, i) => emoji(c, e, 120 + i * 240, 170 + (i % 2) * 70, 90, (i - 2) * 0.15)); },
      bottom(c) { for (let i = 0; i < 9; i++) emoji(c, ['🌷', '🌼', '🌸', '🌺', '🌻'][i % 5], 70 + i * 133, 3460 + (i % 2) * 60, 110); },
      side(c, r) { margins(c, r, 10, (x, y) => emoji(c, ['🌸', '🌼', '🌷'][(r() * 3) | 0], x, y, 46)); },
      over(c) { },
      titleCol: '#d81b60', titleShadow: 'rgba(255,255,255,.9)', eyeCol: '#6a1b9a', eyeFlower: 'dao', rib: ['#7b1fa2', '#4a148c', '#ffffff'], label: '#ffffff',
      border: ['#f48fb1', 10, 'dash', '#ce93d8'], verse: ['Trăm hoa đua nở đón Xuân sang', '#6a1b9a'],
    },
    {
      key: 'tien_vang', name: 'Đồng tiền vàng', seed: 13,
      bg(c, r) { fillBg(c, ['#3a0a12', '#5c0f1c', '#7a1424']); for (let i = 0; i < 80; i++) coin(c, r() * W, r() * H, 6 + r() * 10); },
      top(c) { for (let i = 0; i < 5; i++) coin(c, 200 + i * 200, 180 + Math.abs(i - 2) * 40, 52 - Math.abs(i - 2) * 6); },
      bottom(c) { for (let i = 0; i < 14; i++) coin(c, 60 + i * 83, 3500 + (i % 3) * 30, 36); envelope(c, 600, 3380, 1.2, 0); },
      side(c, r) { margins(c, r, 10, (x, y) => coin(c, x, y, 18 + r() * 6)); },
      over(c) { corners(c, (x, y) => coin(c, x, y, 26), () => [0, 3]); },
      titleCol: '#ffd54f', titleShadow: 'rgba(0,0,0,.6)', eyeCol: '#ffe9b0', rib: ['#ffd54f', '#c9961a', '#5c0f1c'], label: '#5c0f1c',
      border: ['#ffd54f', 10], verse: ['Tiền vào như nước – Năm mới phát tài', '#ffd54f'],
    },
    {
      key: 'binh_minh', name: 'Bình minh năm mới', seed: 14,
      bg(c) { fillBg(c, ['#ffefd5', '#ffc58a', '#ff8a65', '#c2185b']); },
      top(c) { rays(c, 600, 250, 40, '#ffffff', 0.15); sunrise(c, 600, 250, 110); },
      bottom(c) { hills(c, 3400, '#7a1f3d', 60, 14, 260); branch(c, -20, 3600, -0.9, 260, 'mai', 141); branch(c, 1220, 3600, Math.PI + 0.9, 260, 'dao', 142); },
      side(c, r) { margins(c, r, 10, (x, y) => sparkle(c, x, y, 12 + r() * 10, '#fff3c4')); },
      over(c) { },
      titleCol: '#7a1f3d', titleShadow: 'rgba(255,255,255,.6)', eyeCol: '#7a1f3d', rib: ['#7a1f3d', '#4a1025', '#ffe0b2'], label: '#ffe0b2',
      border: ['#fff3e0', 10], verse: ['Năm mới – Ước mơ mới – Thành công mới', '#fff3e0'], verseBand: 'rgba(122,31,61,.55)',
    },
    {
      key: 'xuan_xanh', name: 'Xuân xanh', seed: 15,
      bg(c, r) { fillBg(c, ['#e0f7ef', '#b9eedc', '#8fdcc1']); for (let i = 0; i < 80; i++) leaf(c, r() * W, r() * H, 36, 12, r() * TAU, rgba('#2e7d5b', 0.25)); },
      top(c) { emoji(c, '🎋', 150, 240, 160, -0.1); emoji(c, '🎋', 1050, 240, 160, 0.1); flower(c, 600, 150, 46, 'trang', 0); },
      bottom(c) { hills(c, 3450, '#5bb88e', 36, 15); emoji(c, '🌱', 250, 3480, 110); emoji(c, '🪴', 600, 3460, 140); emoji(c, '🌱', 950, 3480, 110); },
      side(c, r) { margins(c, r, 10, (x, y) => leaf(c, x, y, 50, 16, r() * TAU, '#2e7d5b')); },
      over(c) { },
      titleCol: '#00695c', titleShadow: 'rgba(255,255,255,.9)', eyeCol: '#004d40', eyeFlower: 'trang', rib: ['#00897b', '#00574f', '#ffffff'], label: '#ffffff',
      border: ['#ffffff', 12], verse: ['Tuổi xanh chăm ngoan – Xuân thêm tươi thắm', '#004d40'],
    },
    {
      key: 'thiep_tet', name: 'Thiệp Tết', seed: 16,
      bg(c) {
        fillBg(c, ['#fffaf0', '#f8ecd4']);
        c.strokeStyle = '#c8102e'; c.lineWidth = 10; rr(c, 24, 24, W - 48, H - 48, 30); c.stroke();
        c.strokeStyle = '#d4a017'; c.lineWidth = 3; rr(c, 44, 44, W - 88, H - 88, 22); c.stroke();
      },
      top(c) { branch(c, 40, 60, 0.35, 220, 'mai', 161); branch(c, 1160, 60, Math.PI - 0.35, 220, 'dao', 162); },
      bottom(c) { envelope(c, 380, 3430, 1, -0.15); emoji(c, '🧧', 600, 3450, 120); envelope(c, 820, 3430, 1, 0.15); },
      side(c, r) { margins(c, r, 8, (x, y) => flower(c, x, y, 16 + r() * 8, r() < 0.5 ? 'mai' : 'dao', r() * TAU)); },
      over(c) { },
      titleCol: '#c8102e', eyeCol: '#7a5a10', rib: ['#c8102e', '#8a0b20', '#ffe9a8'], label: '#ffe9a8',
      border: ['#d4a017', 8, 'double', '#c8102e'], verse: ['Chúc thầy cô và bạn bè năm mới an vui', '#8a0b20'],
    },
    {
      key: 'phao_do', name: 'Pháo đỏ', seed: 17,
      bg(c, r) { fillBg(c, ['#ffd54f', '#ffb300']); confetti(c, r, 160, ['#d7192b', '#ffffff', '#b3101f'], 0, H); },
      top(c) { firecrackers(c, 90, 60, 7, 1); firecrackers(c, 1110, 60, 7, 1); flower(c, 600, 150, 50, 'mai', 0); },
      bottom(c) { lantern(c, 300, 3400, 60, '#d7192b', '#ffcf4a', 3150); lantern(c, 900, 3400, 60, '#d7192b', '#ffcf4a', 3150); emoji(c, '🧨', 600, 3460, 120); },
      side(c, r) { margins(c, r, 8, (x, y) => emoji(c, '🧨', x, y, 44, (r() - 0.5) * 0.8)); },
      over(c) { },
      titleCol: '#b3101f', titleShadow: 'rgba(255,255,255,.8)', eyeCol: '#7a0c18', rib: ['#b3101f', '#7a0c18', '#ffffff'], label: '#ffffff',
      border: ['#b3101f', 10], verse: ['Rộn ràng đón Tết – Vui Xuân yêu thương', '#7a0c18'],
    },
    {
      key: 'mai_dao', name: 'Mai đào sum vầy', seed: 18,
      bg(c, r) { fillBg(c, ['#2b1b47', '#4a2a6e', '#7b4a8e']); petals(c, r, 90, 'dao', 0, H); for (let i = 0; i < 90; i++) dot(c, r() * W, r() * H, 1 + r() * 2.5, rgba('#ffffff', 0.5)); },
      top(c) { branch(c, -20, 60, 0.3, 240, 'mai', 181); branch(c, 1220, 60, Math.PI - 0.3, 240, 'dao', 182); },
      bottom(c) { branch(c, -20, 3580, -0.55, 260, 'dao', 183); branch(c, 1220, 3580, Math.PI + 0.55, 260, 'mai', 184); },
      side(c, r) { margins(c, r, 10, (x, y, q, left) => flower(c, x, y, 18 + r() * 8, left ? 'mai' : 'dao', r() * TAU)); },
      over(c) { corners(c, (x, y, i, k) => flower(c, x, y, 28, k ? 'dao' : 'mai', 0.4)); },
      titleCol: '#ffe08a', titleShadow: 'rgba(0,0,0,.5)', eyeCol: '#f3d6ff', rib: ['#f48fb1', '#c2185b', '#ffffff'], label: '#ffffff',
      border: ['#ffe08a', 8], verse: ['Mai vàng đào thắm – Xuân về muôn nơi', '#ffe08a'],
    },
    {
      key: 'ban_be', name: 'Bạn bè yêu thương', seed: 19,
      bg(c, r) { fillBg(c, ['#fff0f5', '#ffe0ec', '#ffd1e3']); for (let i = 0; i < 70; i++) heart(c, r() * W, r() * H, 0.6 + r() * 0.8, rgba('#ff6b9d', 0.25), (r() - 0.5)); },
      top(c) { heart(c, 600, 190, 4, '#ff4f8b'); heart(c, 420, 230, 2, '#ff8fb5', -0.3); heart(c, 780, 230, 2, '#ff8fb5', 0.3); flower(c, 160, 180, 46, 'dao'); flower(c, 1040, 180, 46, 'mai'); },
      bottom(c) { ['💖', '🤝', '🌸', '😊', '💖'].forEach((e, i) => emoji(c, e, 160 + i * 220, 3470 + (i % 2) * 40, 100)); },
      side(c, r) { margins(c, r, 10, (x, y) => heart(c, x, y, 1.1 + r() * 0.6, '#ff6b9d', (r() - 0.5) * 0.6)); },
      over(c) { corners(c, (x, y) => heart(c, x, y, 1.6, '#ff4f8b', -0.2), () => [1]); },
      titleCol: '#d81b60', titleShadow: 'rgba(255,255,255,.9)', eyeCol: '#ad1457', eyeFlower: 'dao', rib: ['#ff4f8b', '#c2185b', '#ffffff'], label: '#ffffff',
      border: ['#ffffff', 14, 'double', '#ff8fb5'], verse: ['Tết là để yêu thương – sẻ chia – gắn kết', '#ad1457'],
    },
    {
      key: 'ruc_ro', name: 'Rực rỡ sắc Xuân', seed: 20,
      bg(c, r) { fillBg(c, ['#fffde7', '#fff59d', '#ffe082']); confetti(c, r, 220, ['#d7192b', '#ff9800', '#43a047', '#1e88e5', '#ec407a'], 0, H); },
      top(c) { lantern(c, 130, 200, 54, '#d7192b'); lantern(c, 1070, 200, 54, '#d7192b'); emoji(c, '🎊', 360, 240, 90); emoji(c, '🎉', 840, 240, 90); },
      bottom(c) { emoji(c, '🧧', 200, 3470, 110); emoji(c, '🏮', 400, 3460, 120); emoji(c, '🌸', 600, 3480, 110); emoji(c, '🏮', 800, 3460, 120); emoji(c, '🧧', 1000, 3470, 110); },
      side(c, r) { margins(c, r, 10, (x, y) => star(c, x, y, 14 + r() * 8, ['#d7192b', '#ff9800', '#43a047', '#1e88e5'][(r() * 4) | 0])); },
      over(c) { },
      titleCol: '#d7192b', titleShadow: 'rgba(255,255,255,.9)', eyeCol: '#5d4037', rib: ['#d7192b', '#8a0b20', '#ffe08a'], label: '#ffffff',
      border: ['#ff9800', 10], verse: ['Học giỏi – Chăm ngoan – Năm mới rạng ngời', '#5d4037'],
    },
  ];

  function build(T) {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    const r = rng(T.seed * 7919);
    c.lineJoin = 'round';
    T.bg(c, r);
    T.top(c, r);
    T.bottom(c, r);
    T.side(c, r);
    punch(c);
    borders(c, T);
    T.over(c, r);
    title(c, T);
    ribbon(c, T);
    verse(c, T);
    return cv;
  }
  /** tự kiểm tra: trong ô ảnh phải trong suốt hẳn, ngoài ô phải đặc (không lộ ảnh ra nền) */
  function check(cv) {
    const d = cv.getContext('2d').getImageData(0, 0, W, H).data, bad = [];
    const a = (x, y) => d[(y * W + x) * 4 + 3];
    SLOTS.forEach(([x, y, w, h], i) => {
      for (let yy = y + 45; yy < y + h - 45; yy += 25) for (let xx = x + 45; xx < x + w - 45; xx += 25)
        if (a(xx, yy) !== 0 && bad.length < 5) bad.push(`ô ${i + 1} chưa trong suốt tại ${xx},${yy} (alpha ${a(xx, yy)})`);
    });
    for (let yy = 5; yy < H; yy += 37) for (const xx of [5, 60, 1140, 1195])
      if (a(xx, yy) !== 255 && bad.length < 10) bad.push(`nền bị thủng tại ${xx},${yy}`);
    return bad;
  }
  /** chữ tên lớp (giống cách app in lên) — chỉ để xem thử / ảnh thu nhỏ */
  function drawLabel(c, T, text) {
    c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = T.label;
    fitFont(c, text, 800, LABEL.size, SANS, LABEL.w); c.fillText(text, 600, LABEL.y); c.restore();
  }
  function thumb(cv, T) {
    const t = document.createElement('canvas'); t.width = 220; t.height = 660;
    const c = t.getContext('2d'), k = 220 / 1200;
    c.scale(k, k);
    c.fillStyle = '#d9d4cc'; SLOTS.forEach(([x, y, w, h]) => c.fillRect(x, y, w, h));
    c.drawImage(cv, 0, 0);
    drawLabel(c, T, 'TÊN LỚP');
    return t;
  }
  const blob = (cv, type, q) => new Promise((res) => cv.toBlob(res, type, q));
  async function save(path, b) {
    const r = await fetch('/save?path=' + encodeURIComponent(path), { method: 'POST', body: b });
    if (!r.ok) throw new Error('save ' + path + ' ' + r.status);
  }

  async function run() {
    const st = document.getElementById('st'), out = document.getElementById('out'), doSave = document.getElementById('save').checked;
    st.textContent = 'Đang tải phông chữ…';
    await Promise.all([`700 100px ${SCRIPT}`, `800 34px ${SANS}`, `italic 600 36px ${SERIF}`].map((f) => document.fonts.load(f, 'Xuân Yêu Thương ẤỨỰỌ')));
    out.innerHTML = '';
    const manifest = [], problems = [];
    window.PROBLEMS = problems;
    for (let i = 0; i < THEMES.length; i++) {
      const T = THEMES[i], n = String(i + 1).padStart(2, '0'), file = `xuan20/${n}_${T.key}.png`, th = `xuan20/thumb/${n}_${T.key}.jpg`;
      st.textContent = `Đang vẽ ${i + 1}/${THEMES.length}: ${T.name}`;
      const cv = build(T);
      const bad = check(cv);
      if (bad.length) { problems.push(`${n} ${T.name}: ${bad.join('; ')}`); console.warn(n, bad); }
      const pv = document.createElement('canvas'); pv.width = 400; pv.height = 1200;
      const pc = pv.getContext('2d'); pc.scale(1 / 3, 1 / 3);
      pc.fillStyle = '#9aa3ad'; SLOTS.forEach(([x, y, w, h]) => pc.fillRect(x, y, w, h));
      pc.drawImage(cv, 0, 0); drawLabel(pc, T, 'LỚP 8A1');
      const fig = document.createElement('figure');
      fig.innerHTML = `<img src="${pv.toDataURL('image/jpeg', 0.85)}"><figcaption>${n}. ${T.name}</figcaption>`;
      out.appendChild(fig);
      if (doSave) {
        await save('assets/frames/' + file, await blob(cv, 'image/png'));
        await save('assets/frames/' + th, await blob(thumb(cv, T), 'image/jpeg', 0.86));
      }
      manifest.push({ file, v: 2, thumb: th, name: T.name, group: 'xuan20', slots: SLOTS, label: { y: LABEL.y, w: LABEL.w, size: LABEL.size, color: T.label } });
      await new Promise((res) => setTimeout(res, 0));
    }
    const txt = '[\n' + manifest.map((o) => '  ' + JSON.stringify(o)).join(',\n') + '\n]\n';
    if (doSave) await save('assets/frames/frames.json', new Blob([txt], { type: 'application/json' }));
    window.MANIFEST = manifest;
    st.textContent = `Xong ${THEMES.length} khung` + (doSave ? ' — đã lưu.' : ' (chưa lưu).') + (problems.length ? ` LỖI: ${problems.join(' | ')}` : ' Tự kiểm tra: không lỗi.');
  }
  document.getElementById('go').onclick = () => run().catch((e) => { document.getElementById('st').textContent = 'Lỗi: ' + e.message; console.error(e); });
  window.GEN = { run, THEMES, build, check };
})();
