/* =========================================================
   KHUNG ẢNH KHỔ A5 (148 × 210 mm) — tràn hết tờ giấy
   Đơn vị gốc: 1 đơn vị = 0,1 mm  →  trang 1480 × 2100
   Mỗi khung tự xếp bố cục cho 4 ảnh (2×2) hoặc 8 ảnh (2×4)
   ========================================================= */
(function () {
  'use strict';

  const W = 1480, H = 2100, CX = W / 2;
  const LORA = "'Lora', Georgia, serif";
  const PLAYFAIR = "'Playfair Display', Georgia, serif";
  const SANS = "'Be Vietnam Pro', 'Segoe UI', Arial, sans-serif";
  const T1 = 'Mỗi trang sách trao đi';
  const T2 = 'một chân trời mở rộng';
  const LOGO_SRC = 'assets/logo-lsts.png';

  /* ---------------- helpers ---------------- */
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
    const ch = [...text];
    return ch.reduce((s, c) => s + ctx.measureText(c).width, 0) + sp * (ch.length - 1);
  }
  function spaced(ctx, text, x, y, sp, align) {
    const w = spacedWidth(ctx, text, sp);
    let cx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    ctx.textAlign = 'left';
    for (const c of [...text]) { ctx.fillText(c, cx, y); cx += ctx.measureText(c).width + sp; }
    return w;
  }
  /** chữ thường, tự thu nhỏ cho vừa */
  function text(ctx, str, font, size, color, x, y, maxW, align) {
    let s = size;
    do { ctx.font = font.replace('{s}', s); if (ctx.measureText(str).width <= maxW) break; s -= 1; } while (s > 10);
    ctx.fillStyle = color; ctx.textAlign = align || 'center';
    ctx.fillText(str, x, y);
    ctx.textAlign = 'left';
  }
  /** chữ giãn cách, tự thu nhỏ cho vừa */
  function stext(ctx, str, font, size, sp, color, x, y, maxW, align) {
    let s = size;
    do { ctx.font = font.replace('{s}', s); if (spacedWidth(ctx, str, sp * s / size) <= maxW) break; s -= 1; } while (s > 10);
    ctx.fillStyle = color;
    return spaced(ctx, str, x, y, sp * s / size, align || 'center');
  }
  function eyebrowDeco(ctx, str, y, size, sp, color, len) {
    ctx.font = `600 ${size}px ${SANS}`;
    const w = spacedWidth(ctx, str, sp);
    ctx.fillStyle = color; spaced(ctx, str, CX, y, sp, 'center');
    const yy = y - size * 0.36, gap = 26;
    ctx.strokeStyle = color; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(CX - w / 2 - gap - len, yy); ctx.lineTo(CX - w / 2 - gap - 7, yy);
    ctx.moveTo(CX + w / 2 + gap + 7, yy); ctx.lineTo(CX + w / 2 + gap + len, yy);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(CX - w / 2 - gap, yy, 6, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(CX + w / 2 + gap, yy, 6, 0, Math.PI * 2); ctx.stroke();
  }
  function footerText(o) {
    const name = (o.eventName || '').trim() || '[TÊN SỰ KIỆN]';
    const date = (o.date || '').trim() || '[NGÀY]';
    return `${name} · ${date}`.toLocaleUpperCase('vi');
  }
  function footer(ctx, o, y, color, size, maxW) {
    stext(ctx, footerText(o), `500 {s}px ${SANS}`, size, size * 0.28, color, CX, y, maxW || 1240, 'center');
  }
  function bird(ctx, x, y, s) {
    ctx.beginPath();
    ctx.moveTo(x - s, y);
    ctx.quadraticCurveTo(x - s / 2, y - s * 0.7, x, y);
    ctx.quadraticCurveTo(x + s / 2, y - s * 0.7, x + s, y);
    ctx.stroke();
  }
  /* ---------------- xử lý ảnh chất lượng in ---------------- */
  // Bật khi render bản in: ảnh được co/giãn đúng số điểm ảnh in, chỉnh màu nhẹ và làm nét (unsharp mask)
  const HQ = { on: false, enhance: true };

  /** co ảnh nhiều bước (mỗi bước ≤ 2 lần) để không bị răng cưa / mất chi tiết */
  function stepDown(src, sx, sy, sw, sh, tw, th) {
    let cur = src, cx = sx, cy = sy, cw = sw, ch = sh;
    while (cw / tw > 2 && ch / th > 2) {
      const nw = Math.round(cw / 2), nh = Math.round(ch / 2);
      const c = document.createElement('canvas'); c.width = nw; c.height = nh;
      const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
      x.drawImage(cur, cx, cy, cw, ch, 0, 0, nw, nh);
      cur = c; cx = 0; cy = 0; cw = nw; ch = nh;
    }
    return [cur, cx, cy, cw, ch];
  }

  function unsharp(canvas, radius, amount, threshold) {
    const w = canvas.width, h = canvas.height;
    const b = document.createElement('canvas'); b.width = w; b.height = h;
    const bx = b.getContext('2d');
    bx.filter = `blur(${radius}px)`;
    bx.drawImage(canvas, 0, 0);
    const ctx = canvas.getContext('2d');
    const o = ctx.getImageData(0, 0, w, h), bl = bx.getImageData(0, 0, w, h);
    const p = o.data, q = bl.data;
    for (let i = 0; i < p.length; i += 4) {
      if (q[i + 3] < 250) continue; // mép ảnh: bỏ qua
      for (let k = 0; k < 3; k++) {
        const d = p[i + k] - q[i + k];
        if (d > threshold || d < -threshold) {
          const v = p[i + k] + amount * d;
          p[i + k] = v < 0 ? 0 : v > 255 ? 255 : v;
        }
      }
    }
    ctx.putImageData(o, 0, 0);
  }

  function processPhoto(img, sx, sy, sw, sh, pw, ph) {
    const [src, x0, y0, w0, h0] = stepDown(img, sx, sy, sw, sh, pw, ph);
    const c = document.createElement('canvas'); c.width = pw; c.height = ph;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    if (HQ.enhance) x.filter = 'brightness(1.05) contrast(1.05) saturate(1.1)'; // bù ảnh in bị tối/nhạt
    x.drawImage(src, x0, y0, w0, h0, 0, 0, pw, ph);
    x.filter = 'none';
    const up = pw / sw; // >1: ảnh bị phóng to → làm nét mạnh hơn
    unsharp(c, Math.max(1, Math.min(2.5, up * 1.1)), up > 1.3 ? 0.75 : 0.5, 2);
    return c;
  }

  /** ảnh phủ kín ô, lệch lên trên một chút để không cắt mất đầu */
  function cover(ctx, img, x, y, w, h, r) {
    const iw = img.width || img.videoWidth, ih = img.height || img.videoHeight;
    const s = Math.max(w / iw, h / ih);
    const cw = w / s, ch = h / s;
    const sx = (iw - cw) / 2, sy = (ih - ch) * 0.4;
    ctx.save();
    rr(ctx, x, y, w, h, r); ctx.clip();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    if (HQ.on) {
      const k = ctx.__scale || 1;
      ctx.drawImage(processPhoto(img, sx, sy, cw, ch, Math.round(w * k), Math.round(h * k)), x, y, w, h);
    } else {
      ctx.drawImage(img, sx, sy, cw, ch, x, y, w, h);
    }
    ctx.restore();
  }
  function placeholder(ctx, s, ph, n) {
    ctx.fillStyle = ph.fill; rr(ctx, s.x, s.y, s.w, s.h, s.r); ctx.fill();
    ctx.fillStyle = ph.text; ctx.font = `500 ${n === 8 ? 22 : 28}px ${SANS}`;
    ctx.textBaseline = 'middle';
    spaced(ctx, 'ẢNH ' + (s.i + 1), s.x + s.w / 2, s.y + s.h / 2, 5, 'center');
    ctx.textBaseline = 'alphabetic';
  }
  function photoBg(ctx, s, color) { ctx.fillStyle = color; rr(ctx, s.x, s.y, s.w, s.h, s.r); ctx.fill(); }

  /* ---------------- logo LSTS ---------------- */
  const LOGO = { color: null, mono: {} };
  /** Biến nền trắng thành trong suốt, giữ nguyên màu chữ (thuật toán color-to-alpha) */
  function colorToAlpha(im) {
    const c = document.createElement('canvas');
    c.width = im.naturalWidth; c.height = im.naturalHeight;
    const x = c.getContext('2d');
    x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) {
      const a = Math.max(255 - p[i], 255 - p[i + 1], 255 - p[i + 2]) / 255;
      if (a < 0.07) { p[i + 3] = 0; continue; }
      for (let k = 0; k < 3; k++) p[i + k] = Math.max(0, Math.min(255, Math.round((p[i + k] - 255 * (1 - a)) / a)));
      p[i + 3] = Math.round(p[i + 3] * a);
    }
    x.putImageData(d, 0, 0);
    return c;
  }
  function monoLogo(color) {
    if (!LOGO.color) return null;
    if (!LOGO.mono[color]) {
      const c = document.createElement('canvas');
      c.width = LOGO.color.width; c.height = LOGO.color.height;
      const x = c.getContext('2d');
      x.drawImage(LOGO.color, 0, 0);
      x.globalCompositeOperation = 'source-in';
      x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
      LOGO.mono[color] = c;
    }
    return LOGO.mono[color];
  }
  /** variant: 'color' hoặc mã màu (logo một màu cho nền tối) */
  function logo(ctx, variant, x, y, h, align) {
    const src = variant === 'color' ? LOGO.color : monoLogo(variant);
    if (!src) return 0;
    const w = h * src.width / src.height;
    const lx = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, lx, y, w, h);
    return w;
  }
  const ready = new Promise((res) => {
    const im = new Image();
    im.onload = () => { try { LOGO.color = colorToAlpha(im); } catch (e) { console.warn(e); } res(); };
    im.onerror = () => { console.warn('Không tải được logo', LOGO_SRC); res(); };
    im.src = LOGO_SRC;
  });

  /* ---------------- bố cục ô ảnh ---------------- */
  function layout(t, n) {
    const [top, bottom] = t.box[n];
    const rows = n / 2;
    const mx = t.mx || 90, gx = t.gx || 40;
    const gy = (t.gy && t.gy[n]) || 36;
    const cap = (t.cap && t.cap[n]) || 0;
    const fw = (W - 2 * mx - gx) / 2;
    const fh = (bottom - top - (rows - 1) * gy - rows * cap) / rows;
    let ins = t.inset ? t.inset(n) : 0;
    if (typeof ins === 'number') ins = { t: ins, r: ins, b: ins, l: ins };
    const out = [];
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / 2), col = i % 2;
      const fx = mx + col * (fw + gx), fy = top + row * (fh + gy + cap);
      out.push({
        i, n, fx, fy, fw, fh,
        x: fx + ins.l, y: fy + ins.t, w: fw - ins.l - ins.r, h: fh - ins.t - ins.b,
        r: t.pr || 0, fr: t.fr || 0,
        rot: t.rot ? t.rot[i % t.rot.length] : 0,
        capY: fy + fh + cap * 0.72,
      });
    }
    return out;
  }

  /* =========================================================
     1. BÌNH MINH XANH — navy, mặt trời mọc trên trang sách
     ========================================================= */
  const night = {
    id: 'night', name: 'Bình minh xanh',
    box: { 4: [520, 1790], 8: [515, 1795] }, gy: { 4: 40, 8: 30 },
    inset: () => 8, pr: 4,
    ph: { fill: '#2c3a5c', text: '#b9c3da' },
    bg(ctx, o) {
      ctx.fillStyle = '#1f2a44'; ctx.fillRect(0, 0, W, H);
      logo(ctx, '#f4ead8', CX, 58, 160);
      eyebrowDeco(ctx, 'PHOTOBOOTH', 292, 24, 10, '#d6a24e', 70);
      text(ctx, T1, `700 {s}px ${LORA}`, 68, '#f4ead8', CX, 380, 1300);
      text(ctx, T2, `italic 500 {s}px ${LORA}`, 54, '#d9a24c', CX, 452, 1200);

      // chân trang: mặt trời mọc trên sách mở (vẽ theo toạ độ thiết kế gốc, dời vào giữa)
      ctx.save();
      ctx.translate(440, 285);
      ctx.strokeStyle = '#8a93a8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-350, 1656); ctx.lineTo(102, 1656); ctx.moveTo(498, 1656); ctx.lineTo(950, 1656); ctx.stroke();
      ctx.strokeStyle = '#4b5570';
      ctx.beginPath(); ctx.moveTo(-260, 1668); ctx.lineTo(102, 1668); ctx.moveTo(498, 1668); ctx.lineTo(860, 1668); ctx.stroke();
      const cx = 300, cy = 1642;
      ctx.fillStyle = '#e2a84a';
      ctx.beginPath(); ctx.arc(cx, cy, 62, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d6a24e'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (const deg of [-90, -54, -126, -22, -158]) {
        const a = deg * Math.PI / 180;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 80, cy + Math.sin(a) * 80);
        ctx.lineTo(cx + Math.cos(a) * 100, cy + Math.sin(a) * 100);
        ctx.stroke();
      }
      ctx.strokeStyle = '#f3ebdd'; ctx.lineWidth = 2.2;
      bird(ctx, 146, 1589, 9); bird(ctx, 176, 1571, 7); bird(ctx, 446, 1584, 8);
      ctx.lineCap = 'butt';
      ctx.fillStyle = '#f6eedc';
      ctx.beginPath(); ctx.moveTo(102, 1650); ctx.quadraticCurveTo(200, 1638, 300, 1660); ctx.lineTo(300, 1722); ctx.quadraticCurveTo(200, 1700, 102, 1710); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ece0c8';
      ctx.beginPath(); ctx.moveTo(498, 1650); ctx.quadraticCurveTo(400, 1638, 300, 1660); ctx.lineTo(300, 1722); ctx.quadraticCurveTo(400, 1700, 498, 1710); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#c9b48c'; ctx.lineWidth = 1.4;
      for (let i = 0; i < 3; i++) {
        const y = 1668 + i * 12;
        ctx.beginPath(); ctx.moveTo(136, y); ctx.quadraticCurveTo(215, y - 8, 282, y + 6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(464, y); ctx.quadraticCurveTo(385, y - 8, 318, y + 6); ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(300, 1660); ctx.lineTo(300, 1722); ctx.stroke();
      ctx.restore();
      footer(ctx, o, 2048, '#b9c3da', 24);
    },
    slotFg(ctx, s) {
      ctx.strokeStyle = '#f3ebdd'; ctx.lineWidth = 8;
      rr(ctx, s.fx + 4, s.fy + 4, s.fw - 8, s.fh - 8, 8); ctx.stroke();
      const t = s.n === 8 ? 40 : 56;
      ctx.fillStyle = '#d6a04a';
      ctx.beginPath();
      ctx.moveTo(s.fx + s.fw + 3, s.fy + s.fh + 3 - t); ctx.lineTo(s.fx + s.fw + 3, s.fy + s.fh + 3); ctx.lineTo(s.fx + s.fw + 3 - t, s.fy + s.fh + 3);
      ctx.closePath(); ctx.fill();
    },
  };

  /* =========================================================
     2. CHƯƠNG MỞ ĐẦU — kem, phong cách trang sách
     ========================================================= */
  const chapter = {
    id: 'chapter', name: 'Chương mở đầu',
    box: { 4: [530, 1830], 8: [525, 1835] }, gy: { 4: 22, 8: 16 }, cap: { 4: 46, 8: 36 },
    inset: () => 10,
    ph: { fill: '#e8dcc6', text: '#6e6466' },
    bg(ctx, o) {
      ctx.fillStyle = '#f4ece0'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#b5503a';
      ctx.beginPath(); ctx.moveTo(1270, 0); ctx.lineTo(1340, 0); ctx.lineTo(1340, 220); ctx.lineTo(1305, 186); ctx.lineTo(1270, 220); ctx.closePath(); ctx.fill();
      logo(ctx, 'color', 86, 56, 150, 'left');
      stext(ctx, 'CHƯƠNG MỞ ĐẦU', `500 {s}px ${SANS}`, 22, 7, '#b5503a', 90, 282, 600, 'left');
      text(ctx, T1, `700 {s}px ${PLAYFAIR}`, 74, '#2a2838', 90, 368, 1160, 'left');
      text(ctx, T2, `italic 400 {s}px ${PLAYFAIR}`, 56, '#5e566a', 90, 442, 1160, 'left');
      ctx.strokeStyle = '#6e6466'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(90, 488); ctx.lineTo(1390, 488); ctx.stroke();

      // chân trang
      ctx.strokeStyle = '#2a2838'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(150, 1945); ctx.lineTo(1330, 1945); ctx.stroke();
      ctx.fillStyle = '#b5503a';
      ctx.beginPath(); ctx.arc(CX, 1945, 38, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#b5503a'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(CX, 1945, 60, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#f4ece0'; ctx.strokeStyle = '#2a2838'; ctx.lineWidth = 2.6; ctx.lineJoin = 'round';
      for (const d of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(CX + d * 225, 1942); ctx.quadraticCurveTo(CX + d * 112, 1933, CX, 1954);
        ctx.lineTo(CX, 2012); ctx.quadraticCurveTo(CX + d * 112, 1995, CX + d * 225, 2003);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      ctx.lineJoin = 'miter';
      footer(ctx, o, 2058, '#5e566a', 22);
    },
    slotBg(ctx, s) {
      ctx.strokeStyle = '#6e6466'; ctx.lineWidth = 1.5;
      ctx.strokeRect(s.fx + 0.75, s.fy + 0.75, s.fw - 1.5, s.fh - 1.5);
      ctx.fillStyle = '#5e566a';
      ctx.font = `italic 400 ${s.n === 8 ? 21 : 25}px ${PLAYFAIR}`;
      ctx.textAlign = 'center';
      ctx.fillText(`— trang ${s.i + 1} —`, s.fx + s.fw / 2, s.capY);
      ctx.textAlign = 'left';
    },
    slotFg(ctx, s) { ctx.strokeStyle = '#6e6466'; ctx.lineWidth = 2; ctx.strokeRect(s.x, s.y, s.w, s.h); },
  };

  /* =========================================================
     3. HOÀNG HÔN ĐÀO — mặt trời lặn, chồng sách
     ========================================================= */
  const sunset = {
    id: 'sunset', name: 'Hoàng hôn đào',
    box: { 4: [500, 1800], 8: [495, 1810] }, mx: 80, gx: 36, gy: { 4: 34, 8: 26 },
    inset: (n) => (n === 8 ? 12 : 16), pr: 10,
    ph: { fill: '#efd3c2', text: '#7a5a5e' },
    bg(ctx, o) {
      ctx.fillStyle = '#fbebdd'; ctx.fillRect(0, 0, W, 465);
      ctx.fillStyle = '#f7dfcd'; ctx.fillRect(0, 465, W, H - 465);
      ctx.fillStyle = '#ecc6b8';
      ctx.beginPath(); ctx.arc(CX, 232, 150, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#c4573f';
      ctx.beginPath(); ctx.arc(CX, 232, 100, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#3a2a3e'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, 234); ctx.lineTo(W, 234); ctx.stroke();
      ctx.strokeStyle = '#c8b0ab'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(450, 260); ctx.lineTo(1030, 260); ctx.stroke();
      logo(ctx, 'color', 70, 44, 130, 'left');
      text(ctx, T1, `italic 500 {s}px ${LORA}`, 64, '#3a2a3e', CX, 358, 1300);
      stext(ctx, T2.toLocaleUpperCase('vi'), `700 {s}px ${SANS}`, 30, 8, '#c4573f', CX, 416, 1240);

      // chồng sách
      const bars = [['#5f8070', -90, 170], ['#e6a13c', -120, 200], ['#c4573f', -110, 220], ['#3a2a3e', -130, 260]];
      bars.forEach(([c, dx, w], i) => {
        const k = 1.4, x = CX + dx * k, y = 1858 + i * 33, bw = w * k;
        ctx.fillStyle = c; rr(ctx, x, y, bw, 30, 3); ctx.fill();
        ctx.strokeStyle = '#fbebdd'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x + 20, y + 15); ctx.lineTo(x + 76, y + 15); ctx.stroke();
      });
      footer(ctx, o, 2052, '#6e5560', 22);
    },
    slotBg(ctx, s) { ctx.fillStyle = '#ffffff'; rr(ctx, s.fx, s.fy, s.fw, s.fh, 18); ctx.fill(); },
  };

  /* =========================================================
     4. BẢNG KEM — navy, ảnh trên tấm nền kem (từ mẫu lưới 2×2)
     ========================================================= */
  const panel = {
    id: 'panel', name: 'Bảng kem',
    box: { 4: [490, 1840], 8: [490, 1840] }, mx: 110, gx: 80, gy: { 4: 40, 8: 30 },
    ph: { fill: '#ddcfb4', text: '#5e5340' },
    bg(ctx, o) {
      ctx.fillStyle = '#1f2a44'; ctx.fillRect(0, 0, W, H);
      logo(ctx, '#f4ead8', CX, 44, 140);
      stext(ctx, 'PHOTOBOOTH', `600 {s}px ${SANS}`, 24, 10, '#d6a24e', CX, 246, 800);
      text(ctx, T1, `700 {s}px ${LORA}`, 66, '#f4ead8', CX, 326, 1300);
      text(ctx, T2, `italic 500 {s}px ${LORA}`, 50, '#d9a24c', CX, 394, 1200);
      ctx.fillStyle = '#f7efe2'; rr(ctx, 60, 440, 1360, 1450, 16); ctx.fill();
      ctx.strokeStyle = '#c8b48a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(CX, 490); ctx.lineTo(CX, 1840); ctx.stroke();

      // chân trang: mặt trời nhỏ + chữ, căn giữa cả cụm
      const str = footerText(o);
      let s = 28;
      do { ctx.font = `500 ${s}px ${SANS}`; if (spacedWidth(ctx, str, s * 0.28) <= 1000) break; s--; } while (s > 12);
      const tw = spacedWidth(ctx, str, s * 0.28), gw = 150 + 30 + tw, x0 = (W - gw) / 2;
      ctx.fillStyle = '#e2a84a';
      ctx.beginPath(); ctx.arc(x0 + 75, 1995, 36, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#f4ead8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x0, 1995); ctx.lineTo(x0 + 150, 1995); ctx.stroke();
      ctx.strokeStyle = '#4b5570';
      ctx.beginPath(); ctx.moveTo(x0 + 45, 2018); ctx.lineTo(x0 + 105, 2018); ctx.stroke();
      ctx.fillStyle = '#b9c3da';
      spaced(ctx, str, x0 + 180, 2004, s * 0.28, 'left');
    },
  };

  /* =========================================================
     5. THƯ VIỆN XANH — xanh rêu, kệ sách
     ========================================================= */
  const library = {
    id: 'library', name: 'Thư viện xanh',
    box: { 4: [505, 1790], 8: [500, 1800] }, gy: { 4: 40, 8: 30 },
    inset: () => 7,
    ph: { fill: '#2f5649', text: '#c9d8cc' },
    bg(ctx, o) {
      ctx.fillStyle = '#23443a'; ctx.fillRect(0, 0, W, H);
      // góc trang trí
      ctx.strokeStyle = '#e0b45c'; ctx.lineWidth = 2.5;
      for (const [x, y, dx, dy] of [[50, 50, 1, 1], [W - 50, 50, -1, 1], [50, H - 50, 1, -1], [W - 50, H - 50, -1, -1]]) {
        ctx.beginPath(); ctx.moveTo(x, y + dy * 100); ctx.lineTo(x, y); ctx.lineTo(x + dx * 100, y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + dx * 18, y + dy * 60); ctx.lineTo(x + dx * 18, y + dy * 18); ctx.lineTo(x + dx * 60, y + dy * 18); ctx.stroke();
      }
      logo(ctx, '#f3ead6', CX, 60, 150);
      eyebrowDeco(ctx, 'PHOTOBOOTH', 282, 24, 10, '#e0b45c', 70);
      text(ctx, T1, `700 {s}px ${LORA}`, 68, '#f3ead6', CX, 368, 1240);
      text(ctx, T2, `italic 500 {s}px ${LORA}`, 54, '#e0b45c', CX, 440, 1200);

      // kệ sách
      const colors = ['#c4573f', '#e0b45c', '#6f9a86', '#f3ead6', '#8a5a44', '#3e6b8a', '#d98b5f', '#b9c98f'];
      const widths = [34, 46, 30, 42, 38, 52, 30, 44, 36, 48, 32, 40];
      const heights = [96, 118, 84, 126, 104, 112, 90, 122, 100, 116, 88, 108];
      const shelfY = 1985;
      let x = 300, i = 0;
      while (x < 1170) {
        const w = widths[i % widths.length], h = heights[(i * 5) % heights.length], c = colors[i % colors.length];
        if (i === 9) { // một cuốn nằm nghiêng
          ctx.save(); ctx.translate(x, shelfY); ctx.rotate(-0.28);
          ctx.fillStyle = c; ctx.fillRect(0, -h, w, h);
          ctx.restore(); x += w + 34; i++; continue;
        }
        ctx.fillStyle = c; ctx.fillRect(x, shelfY - h, w, h);
        ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x, shelfY - h + 14, w, 6); ctx.fillRect(x, shelfY - 26, w, 6);
        x += w + 4; i++;
      }
      ctx.fillStyle = '#f3ead6'; ctx.fillRect(250, shelfY, 980, 8);
      ctx.fillStyle = '#16302a'; ctx.fillRect(270, shelfY + 8, 940, 8);
      footer(ctx, o, 2052, '#c9d8cc', 22);
    },
    slotFg(ctx, s) {
      ctx.strokeStyle = '#f3ead6'; ctx.lineWidth = 7;
      ctx.strokeRect(s.fx + 3.5, s.fy + 3.5, s.fw - 7, s.fh - 7);
      ctx.strokeStyle = 'rgba(224,180,92,.9)'; ctx.lineWidth = 2;
      const d = s.n === 8 ? 12 : 16;
      ctx.strokeRect(s.x + d, s.y + d, s.w - 2 * d, s.h - 2 * d);
    },
  };

  /* =========================================================
     6. POLAROID — nền giấy sáng, ảnh lấy liền nghiêng nhẹ + băng dính
     ========================================================= */
  const polaroid = {
    id: 'polaroid', name: 'Polaroid',
    box: { 4: [480, 1850], 8: [470, 1870] }, mx: 100, gx: 70, gy: { 4: 56, 8: 40 },
    inset: (n) => (n === 8 ? { t: 14, r: 14, b: 34, l: 14 } : { t: 20, r: 20, b: 76, l: 20 }),
    rot: [-1.6, 1.3, 1.1, -1.4, -1.2, 1.5, 1.2, -1.1],
    ph: { fill: '#e7e1d6', text: '#8a8072' },
    bg(ctx, o) {
      ctx.fillStyle = '#f3efe8'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#e2dacb';
      for (let y = 30; y < H; y += 44) for (let x = 30; x < W; x += 44) { ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill(); }
      logo(ctx, 'color', CX, 44, 160);
      text(ctx, T1, `700 {s}px ${PLAYFAIR}`, 70, '#2a2838', CX, 330, 1300);
      text(ctx, T2, `italic 400 {s}px ${PLAYFAIR}`, 52, '#c4573f', CX, 402, 1200);
      ctx.strokeStyle = '#c4573f'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(CX - 520, 1960); ctx.lineTo(CX - 60, 1960); ctx.moveTo(CX + 60, 1960); ctx.lineTo(CX + 520, 1960); ctx.stroke();
      ctx.fillStyle = '#c4573f';
      ctx.beginPath(); ctx.arc(CX, 1960, 14, 0, Math.PI * 2); ctx.fill();
      footer(ctx, o, 2040, '#5e566a', 24);
    },
    slotBg(ctx, s) {
      const k = ctx.__scale || 1;
      ctx.save();
      ctx.shadowColor = 'rgba(40,30,20,.22)'; ctx.shadowBlur = 22 * k; ctx.shadowOffsetY = 8 * k;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(s.fx, s.fy, s.fw, s.fh);
      ctx.restore();
    },
    slotFg(ctx, s) {
      const tw = s.n === 8 ? 110 : 150, th = s.n === 8 ? 30 : 40;
      ctx.save();
      ctx.translate(s.fx + s.fw / 2, s.fy + 2);
      ctx.rotate((s.i % 2 ? 3 : -3) * Math.PI / 180);
      ctx.fillStyle = 'rgba(217,162,76,.55)';
      ctx.fillRect(-tw / 2, -th / 2, tw, th);
      ctx.restore();
    },
  };

  /* =========================================================
     7. LSTS — nền trắng, màu xanh dương của trường
     ========================================================= */
  const lsts = {
    id: 'lsts', name: 'LSTS xanh dương',
    box: { 4: [520, 1800], 8: [515, 1810] }, mx: 90, gx: 46, gy: { 4: 44, 8: 34 },
    inset: () => 6,
    ph: { fill: '#e8eef5', text: '#5b7a99' },
    bg(ctx, o) {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#1f6fb5'; ctx.fillRect(0, 0, W, 22);
      logo(ctx, 'color', CX, 52, 220);
      stext(ctx, 'PHOTOBOOTH', `600 {s}px ${SANS}`, 22, 10, '#8c9198', CX, 318, 800);
      text(ctx, T1, `700 {s}px ${LORA}`, 64, '#17324d', CX, 398, 1300);
      text(ctx, T2, `italic 500 {s}px ${LORA}`, 50, '#1f6fb5', CX, 462, 1200);
      // vạch kẻ giống logo
      ctx.fillStyle = '#1f6fb5'; ctx.fillRect(150, 1872, 1180, 12);
      ctx.fillStyle = '#9aa0a6'; ctx.fillRect(150, 1896, 1180, 12);
      ctx.fillRect(150, 1920, 560, 12); ctx.fillRect(770, 1920, 560, 12);
      footer(ctx, o, 2020, '#1f6fb5', 26);
      ctx.fillStyle = '#1f6fb5'; ctx.fillRect(0, H - 22, W, 22);
    },
    slotBg(ctx, s) {
      const d = s.n === 8 ? 10 : 14;
      ctx.fillStyle = '#dbe3ec'; ctx.fillRect(s.fx + d, s.fy + d, s.fw, s.fh);
      ctx.fillStyle = '#1f6fb5'; ctx.fillRect(s.fx, s.fy, s.fw, s.fh);
    },
  };

  /* ---------------- 4 khung gốc đặt lên tờ A5 ---------------- */
  const classic = (window.CLASSIC_FRAMES || []).map((cf) => ({ id: cf.id, name: cf.name, classic: cf }));

  /** Đặt các khung gốc (cao đúng bằng tờ) vào giữa trang; 2 mép trái/phải kéo dãn màu nền → tràn viền */
  function placeOnPage(parts, scale) {
    const pw = Math.round(W * scale), ph = Math.round(H * scale);
    const c = document.createElement('canvas'); c.width = pw; c.height = ph;
    const x = c.getContext('2d');
    const total = parts.reduce((s, p) => s + p.width, 0);
    const pad = (pw - total) / 2;
    let cx = pad;
    for (const p of parts) { x.drawImage(p, cx, 0, p.width, ph); cx += p.width; }
    const first = parts[0], last = parts[parts.length - 1];
    x.drawImage(first, 0, 0, 1, first.height, 0, 0, Math.ceil(pad) + 1, ph);
    x.drawImage(last, last.width - 1, 0, 1, last.height, Math.floor(cx) - 1, 0, pw - Math.floor(cx) + 1, ph);
    return c;
  }

  /** Tiết kiệm mực: chỉ 1 dải ở nửa trái tờ A5, nửa phải để trắng + vạch cắt mờ */
  function singleOnPage(a, scale) {
    const pw = Math.round(W * scale), ph = Math.round(H * scale);
    const c = document.createElement('canvas'); c.width = pw; c.height = ph;
    const x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, pw, ph);
    const half = Math.round(pw / 2);
    let dw;
    if (a.width > half) { // dải rộng hơn nửa tờ: cắt đều 2 mép
      const cut = (a.width - half) / 2;
      x.drawImage(a, cut, 0, half, a.height, 0, 0, half, ph); dw = half;
    } else {
      x.drawImage(a, 0, 0, a.width, a.height, 0, 0, a.width, ph); dw = a.width;
    }
    x.strokeStyle = '#c8c8c8'; x.lineWidth = Math.max(1, 1.5 * scale);
    x.setLineDash([6 * scale, 6 * scale]);
    x.beginPath();
    x.moveTo(dw + 0.5, 0); x.lineTo(dw + 0.5, 60 * scale);
    x.moveTo(dw + 0.5, ph - 60 * scale); x.lineTo(dw + 0.5, ph);
    x.stroke();
    return c;
  }

  /**
   * Tờ A5 NGANG (210 × 148 mm): dải nằm ngang, đầu dải (logo) ở bên trái.
   * a, b: dải dọc đã vẽ, chiều dài = chiều rộng tờ ngang. b = null → chỉ 1 dải ở nửa trên (tiết kiệm mực).
   */
  function landscapeStrips(a, b, scale) {
    const LW = Math.round(H * scale), LH = Math.round(W * scale), half = LH / 2;
    const c = document.createElement('canvas'); c.width = LW; c.height = LH;
    const x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, LW, LH);
    x.imageSmoothingQuality = 'high';
    const put = (s, y0) => {
      const sw = s.width, len = s.height;                 // độ dày dải, chiều dài dải
      const k = LW / len;                                  // (thường = 1)
      const t = sw * k;
      const crop = Math.max(0, (t - half) / 2);            // dải dày hơn nửa tờ → cắt đều 2 mép
      x.save();
      x.beginPath(); x.rect(0, y0, LW, half); x.clip();
      x.translate(0, y0 + t - crop); x.rotate(-Math.PI / 2); x.scale(k, k);
      x.drawImage(s, 0, 0);
      x.restore();
      const drawn = Math.min(t, half);
      if (drawn < half) {                                  // dải mỏng hơn nửa tờ → kéo dãn mép cho kín
        const yEdge = Math.floor(y0 + drawn) - 1;
        x.drawImage(c, 0, yEdge, LW, 1, 0, yEdge + 1, LW, Math.ceil(y0 + half - yEdge - 1));
      }
    };
    put(a, 0);
    if (b) put(b, half);
    else {                                                 // 1 dải: vạch cắt mờ ở giữa tờ
      x.strokeStyle = '#c8c8c8'; x.lineWidth = Math.max(1, 1.5 * scale);
      x.setLineDash([6 * scale, 6 * scale]);
      x.beginPath();
      x.moveTo(0, half + 0.5); x.lineTo(60 * scale, half + 0.5);
      x.moveTo(LW - 60 * scale, half + 0.5); x.lineTo(LW, half + 0.5);
      x.stroke();
    }
    return c;
  }

  function renderClassicPages(f, photos, opts, scale, n) {
    const cf = f.classic;
    const k = (H * scale) / cf.h;
    const g1 = photos.slice(0, 4), g2 = photos.slice(4, 8);
    const r = (g) => window.renderClassic(cf, g, opts, k, cover);
    if (cf.kind === 'strip') {
      const a = r(g1);
      if (opts.landscape) return [landscapeStrips(a, n === 8 ? r(g2) : (opts.singleStrip ? null : a), scale)];
      if (n === 4 && opts.singleStrip) return [singleOnPage(a, scale)];
      return [placeOnPage([a, n === 8 ? r(g2) : a], scale)]; // 4 ảnh: 2 dải giống nhau; 8 ảnh: dải 1–4 + dải 5–8
    }
    const pages = [placeOnPage([r(g1)], scale)];
    if (n === 8) pages.push(placeOnPage([r(g2)], scale)); // lưới 2×2 chỉ có 4 ô → 8 ảnh in 2 tờ
    return pages;
  }

  /* ---------------- khung ảnh PNG: danh sách trong assets/frames/frames.json ----------------
     Mỗi mục: {"file": "...png", "name": "...", "group": "...", "slots": [[x,y,w,h], ...]}
     Bỏ "slots" → app tự dò các ô trong suốt của PNG. Chỉ dùng khung có đúng 4 ô
     (lượt 4 ảnh: 1 dải; lượt 8 ảnh: 2 dải). Khung 3 ô được bỏ qua. */
  const GROUP_NAMES = { xuan20: 'Xuân yêu thương', giangsinh20: 'Giáng Sinh', lsts40: 'LSTS 40 mẫu', pdf: 'Khung PDF', a5: 'A5 có logo', classic: 'Khung gốc', other: 'Khung khác' };
  const SLOTS_PER_STRIP = 3; // từ 1.19.0: chụp 4 chọn 3 → khung 3 ô

  /** dò ô trong suốt (alpha < 128) trên bản thu nhỏ 1/4; bỏ vùng chạm mép (nền trong suốt) */
  function detectSlots(img) {
    const k = 4, w = Math.ceil(img.naturalWidth / k), h = Math.ceil(img.naturalHeight / k);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, w, h);
    const a = x.getImageData(0, 0, w, h).data;
    const tr = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) tr[i] = a[i * 4 + 3] < 128 ? 1 : 0;
    const seen = new Uint8Array(w * h), q = new Int32Array(w * h), out = [];
    for (let s = 0; s < w * h; s++) {
      if (!tr[s] || seen[s]) continue;
      let qh = 0, qt = 0, x0 = w, y0 = h, x1 = 0, y1 = 0, area = 0;
      q[qt++] = s; seen[s] = 1;
      while (qh < qt) {
        const p = q[qh++], px = p % w, py = (p / w) | 0;
        area++;
        if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
        if (px > 0 && tr[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; q[qt++] = p - 1; }
        if (px < w - 1 && tr[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; q[qt++] = p + 1; }
        if (py > 0 && tr[p - w] && !seen[p - w]) { seen[p - w] = 1; q[qt++] = p - w; }
        if (py < h - 1 && tr[p + w] && !seen[p + w]) { seen[p + w] = 1; q[qt++] = p + w; }
      }
      const edge = x0 === 0 || y0 === 0 || x1 === w - 1 || y1 === h - 1;
      if (!edge && area > w * h * 0.012) out.push([x0 * k, y0 * k, (x1 - x0 + 1) * k, (y1 - y0 + 1) * k]);
    }
    return out.sort((p, r) => p[1] - r[1] || p[0] - r[0]);
  }

  const imageFrames = [];
  let imagesLoading = Promise.resolve();

  /** tải ảnh PNG của 1 khung (1 lần, có nhớ) */
  function loadImage(f) {
    if (f.img) return Promise.resolve(f);
    if (!f.loading) {
      f.loading = new Promise((res) => {
        let tries = 0;
        const go = () => {
          const im = new Image();
          im.decoding = 'async';
          im.onload = () => { f.img = im; f.w = im.naturalWidth; f.h = im.naturalHeight; res(f); };
          im.onerror = () => {
            // mạng chập chờn → thử lại (tối đa 3 lần), lần sau bỏ qua bộ nhớ đệm
            if (++tries < 3) { setTimeout(go, 600 * tries); return; }
            console.warn('Không tải được khung', f.file); f.loading = null; res(f);
          };
          im.src = 'assets/frames/' + f.file + (f.v ? '?v=' + f.v : '') + (tries ? (f.v ? '&' : '?') + 'r=' + tries + Date.now() : '');
        };
        go();
      });
    }
    return f.loading;
  }
  /** đảm bảo khung đã có ảnh trước khi vẽ (khung vẽ bằng code thì xong ngay) */
  const loadFrameImage = (fw) => (fw && fw.image ? loadImage(fw.image) : Promise.resolve());
  const manifestReady = fetch('assets/frames/frames.json', { cache: 'no-cache' })
    .then((r) => r.json())
    .then((list) => {
      const loads = [];
      for (const m of list) {
        if (m.slots && m.slots.length && m.slots.length !== SLOTS_PER_STRIP) continue; // khung khác số ô: không tải
        const f = {
          name: m.name, group: m.group || 'other', file: m.file, v: m.v || 0, // v: số phiên bản ảnh → tải lại khi khung được sửa
          slots: m.slots && m.slots.length ? m.slots : null, w: 0, h: 0, img: null,
          ready: !!(m.slots && m.slots.length === SLOTS_PER_STRIP), loading: null,
          label: m.label || null, // dải băng in tên xứ đoàn: {y, w, size, color} (toạ độ ảnh khung)
        };
        const wrap = {
          id: 'img-' + m.file.replace(/\.png$/i, '').replace(/[^a-z0-9]+/gi, '-'), name: f.name, group: f.group, image: f,
          thumb: (m.thumb ? 'assets/frames/' + m.thumb : 'assets/frames/' + m.file) + (m.v ? '?v=' + m.v : ''),
        };
        imageFrames.push(wrap);
        // đã biết vị trí ô → KHÔNG tải ảnh khung lúc mở app (tải khi cần, xem loadFrameImage)
        if (!f.slots) loads.push(loadImage(f).then(() => {
          try { f.slots = detectSlots(f.img); } catch (e) { f.slots = []; }
          f.ready = f.slots.length === SLOTS_PER_STRIP;
        }));
      }
      imagesLoading = Promise.all(loads);
    })
    .catch((e) => console.warn('Không đọc được assets/frames/frames.json', e));

  // xong khi mọi khung PNG đã tải: thêm khung 4 ô vào danh sách, bỏ khung 3 ô / lỗi
  const imagesReady = manifestReady.then(() => imagesLoading).then(() => {
    const ok = imageFrames.filter((w) => w.image.ready);
    const at = FRAMES.indexOf(night);
    FRAMES.splice(at < 0 ? FRAMES.length : at, 0, ...ok);
    return ok.length;
  });

  /** 1 dải: ảnh chụp nằm dưới, khung PNG (ô trong suốt) phủ lên trên. k = số điểm ảnh canvas / điểm ảnh PNG */
  /** upright: dải sẽ bị xoay nằm ngang khi in → xoay sẵn ảnh 90° để người trong ảnh vẫn đứng thẳng trên giấy */
  /** in tên xứ đoàn lên dải băng của khung (chỉ khung có "label" trong frames.json) */
  function drawLabel(ctx, f, text) {
    const L = f.label;
    if (!L || !text) return;
    const s = String(text).trim().toLocaleUpperCase('vi');
    const maxW = L.w || 690, cx = (f.w || 1200) / 2, fit = (t, from, min) => {
      let size = from;
      for (; size > min; size -= 2) { ctx.font = `700 ${size}px ${SANS}`; if (ctx.measureText(t).width <= maxW) break; }
      return size;
    };
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = L.color || '#fff';
    const one = fit(s, L.size || 48, 34);
    ctx.font = `700 ${one}px ${SANS}`;
    if (ctx.measureText(s).width <= maxW) ctx.fillText(s, cx, L.y);
    else {
      // tên dài: xuống 2 dòng (ngắt ở dấu "–" / "-" / "," nếu có, không thì ở khoảng trắng gần giữa nhất)
      let cut = -1;
      for (const sep of [' – ', ' - ', ', ']) { const i = s.indexOf(sep); if (i > 0) { cut = i; break; } }
      let a, b;
      if (cut > 0) { a = s.slice(0, cut).trim(); b = s.slice(cut).replace(/^\s*[–,-]\s*/, '').trim(); } else {
        const mid = s.length / 2; let best = -1;
        for (let i = 0; i < s.length; i++) if (s[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
        a = best > 0 ? s.slice(0, best) : s; b = best > 0 ? s.slice(best + 1) : '';
      }
      const size = Math.min(fit(a, 36, 18), b ? fit(b, 36, 18) : 36);
      ctx.font = `700 ${size}px ${SANS}`;
      const gap = size * 0.58;
      ctx.fillText(a, cx, L.y - (b ? gap : 0));
      if (b) ctx.fillText(b, cx, L.y + gap);
    }
    ctx.restore();
  }

  function renderImageStrip(f, photos, k, upright, label) {
    f.slots = f.slots || [];
    const c = document.createElement('canvas');
    c.width = Math.round(f.w * k); c.height = Math.round(f.h * k);
    const ctx = c.getContext('2d');
    ctx.scale(k, k);
    ctx.__scale = k;
    ctx.imageSmoothingQuality = 'high';
    f.slots.forEach(([x, y, w, h], i) => {
      if (photos[i] && upright) {
        ctx.save();
        ctx.translate(x + w / 2, y + h / 2); ctx.rotate(Math.PI / 2);
        cover(ctx, photos[i], -h / 2, -w / 2, h, w, 0);
        ctx.restore();
      } else if (photos[i]) cover(ctx, photos[i], x, y, w, h, 0);
      else {
        ctx.fillStyle = '#d9d4cc'; ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#6b645a'; ctx.font = `500 90px ${SANS}`; ctx.textBaseline = 'middle';
        spaced(ctx, 'ẢNH ' + (i + 1), x + w / 2, y + h / 2, 14, 'center');
        ctx.textBaseline = 'alphabetic';
      }
    });
    if (f.img) ctx.drawImage(f.img, 0, 0, f.w, f.h);
    drawLabel(ctx, f, label);
    return c;
  }

  /**
   * In mã QR (xem lại ảnh trên OneDrive) + giờ chụp ở góc dưới bên phải của dải.
   * qr = { canvas: ảnh mã QR, caption: '16:41 · 04/12' }. Toạ độ theo ảnh khung 1200 × 3600 (dải 210 mm → 1 mm ≈ 17 px).
   */
  function stampQR(strip, qr) {
    if (!qr || !qr.canvas) return;
    const k = strip.height / 3600;
    const ctx = strip.getContext('2d');
    ctx.save();
    ctx.setTransform(k, 0, 0, k, 0, 0);
    const size = 240, pad = 14, capH = 60;              // mã QR ~14 mm
    const tw = size + pad * 2, th = size + pad * 2 + capH;
    const x = 1200 - 18 - tw, y = 3600 - 26 - th;      // sát góc, dưới ô ảnh cuối (ô cuối kết thúc ở y ≈ 3062)
    ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, tw, th, 22); else ctx.rect(x, y, tw, th);
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.imageSmoothingEnabled = false;                   // cạnh ô QR sắc nét
    ctx.drawImage(qr.canvas, x + pad, y + pad, size, size);
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = '#1f2a44'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 28px ${SANS}`;
    ctx.fillText('Quét xem ảnh', x + tw / 2, y + pad + size + 19);
    ctx.font = `600 23px ${SANS}`;
    ctx.fillText(qr.caption || '', x + tw / 2, y + pad + size + 46);
    ctx.restore();
  }

  /** 2 dải cạnh nhau trên tờ A5. Dải rộng hơn nửa tờ → cắt bớt đều 2 mép; hẹp hơn → kéo dãn mép */
  function renderImagePages(fw, photos, opts, scale, n) {
    const f = fw.image;
    if (!f.w) { f.w = 1200; f.h = 3600; } // chưa tải xong ảnh khung: vẫn vẽ được ô ảnh
    const m = f.slots.length;
    const left = photos.slice(0, m);
    const pw = Math.round(W * scale), ph = Math.round(H * scale);
    const k = ph / f.h;
    if (opts.landscape) {
      // ảnh nằm cùng chiều với chữ của khung (xoay theo dải) → ô ảnh vừa khít ảnh camera ngang, hình đầy đủ
      const a1 = renderImageStrip(f, left, k, false, opts.label);
      const b = n === 8 ? renderImageStrip(f, photos.slice(m, 2 * m), k, false, opts.label) : (opts.singleStrip ? null : a1);
      stampQR(a1, opts.qr); if (b && b !== a1) stampQR(b, opts.qr);
      return [landscapeStrips(a1, b, scale)];
    }
    const a = renderImageStrip(f, left, k, false, opts.label);
    stampQR(a, opts.qr);
    if (n === 4 && opts.singleStrip) return [singleOnPage(a, scale)];
    const b = n === 8 ? renderImageStrip(f, photos.slice(m, 2 * m), k, false, opts.label) : a; // 8 ảnh: dải 1–4 + dải 5–8
    if (b !== a) stampQR(b, opts.qr);
    if (a.width * 2 <= pw) return [placeOnPage([a, b], scale)];
    const c = document.createElement('canvas'); c.width = pw; c.height = ph;
    const x = c.getContext('2d');
    const half = pw / 2, cut = (a.width - half) / 2;
    x.drawImage(a, cut, 0, half, a.height, 0, 0, half, ph);
    x.drawImage(b, cut, 0, half, b.height, half, 0, pw - half, ph);
    return [c];
  }

  classic.forEach((f) => { f.group = 'classic'; });
  const a5 = [night, chapter, sunset, panel, library, polaroid, lsts];
  a5.forEach((f) => { f.group = 'a5'; });
  // khung PNG được chèn vào trước nhóm A5 khi tải xong (imagesReady)
  const FRAMES = [...classic, ...a5];

  /** khung có in đúng n ảnh (4 hoặc 8) trên 1 tờ không */
  function frameFits(f, n) {
    if (f.classic) return n === 4 || (n === 8 && f.classic.kind === 'strip'); // khung gốc chỉ có 4 ô
    if (f.image) return f.image.ready;
    return n === 4 || n === 8; // khung A5 tự xếp 4 hoặc 8 ảnh (không xếp được 3)
  }

  /**
   * Tạo các trang A5 cho 1 khung. opts.hq = true → xử lý ảnh chất lượng in (chậm hơn, đẹp hơn)
   * scale: 1 = 254 dpi; dpi/254 (720 dpi ≈ 2,835)
   */
  function renderPages(f, photos, opts, scale, n) {
    photos = photos || [];
    n = n || (photos.length > 4 ? 8 : 4);
    opts = opts || {};
    HQ.on = !!opts.hq; HQ.enhance = opts.enhance !== false;
    try {
      if (f.classic) return renderClassicPages(f, photos, opts, scale, n);
      if (f.image) return renderImagePages(f, photos, opts, scale, n);
      return [renderA5(f, photos, opts, scale, n)];
    } finally { HQ.on = false; }
  }
  const renderFrame = (f, photos, opts, scale, n) => renderPages(f, photos, opts, scale, n)[0];

  function renderA5(f, photos, opts, scale, n) {
    const c = document.createElement('canvas');
    c.width = Math.round(W * scale);
    c.height = Math.round(H * scale);
    const ctx = c.getContext('2d');
    ctx.scale(scale, scale);
    ctx.__scale = scale;
    ctx.imageSmoothingQuality = 'high';
    f.bg(ctx, opts, n);
    for (const s of layout(f, n)) {
      ctx.save();
      if (s.rot) {
        const cx = s.fx + s.fw / 2, cy = s.fy + s.fh / 2;
        ctx.translate(cx, cy); ctx.rotate(s.rot * Math.PI / 180); ctx.translate(-cx, -cy);
      }
      if (f.slotBg) f.slotBg(ctx, s, n);
      if (photos[s.i]) cover(ctx, photos[s.i], s.x, s.y, s.w, s.h, s.r);
      else placeholder(ctx, s, f.ph, n);
      if (f.slotFg) f.slotFg(ctx, s, n);
      ctx.restore();
    }
    return c;
  }

  window.FRAMES = FRAMES;
  window.renderFrame = renderFrame;
  window.renderPages = renderPages;
  window.FRAMES_READY = Promise.all([ready, manifestReady]);
  window.FRAME_IMAGES_READY = imagesReady;
  window.loadFrameImage = loadFrameImage;
  window.FRAME_GROUPS = GROUP_NAMES;
  window.frameFits = frameFits;
  window.PAGE = { W, H, mmW: 148, mmH: 210 };
  window.FRAME_FONTS = [
    `700 40px ${LORA}`, `italic 500 30px ${LORA}`, `500 30px ${LORA}`,
    `700 40px ${PLAYFAIR}`, `italic 400 30px ${PLAYFAIR}`,
    `400 14px ${SANS}`, `500 14px ${SANS}`, `600 14px ${SANS}`, `700 14px ${SANS}`,
  ];
})();
