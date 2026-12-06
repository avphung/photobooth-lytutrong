/* =========================================================
   BOOKLENS — giơ đồ chơi trước camera → hiệu ứng
     🟡 bồ cào VÀNG  → ngôi sao Giáng Sinh (trước đây: cuốn sách mở ra)
     🟠 xẻng CAM     → trái tim đập, tim nhỏ bay lên
   Nhận theo màu rất đậm (vàng chanh / cam rực) nên da tay, mặt người
   và đồ màu nhạt không kích hoạt. Chạy hoàn toàn trên máy.
   ========================================================= */
(() => {
  'use strict';

  const DW = 192;            // bề rộng ảnh thu nhỏ để dò (nhanh)
  const DETECT_MS = 90;      // dò ~11 lần/giây
  const LOST_MS = 600;       // mất đồ chơi quá lâu → ẩn hiệu ứng
  const MIN_AREA = 0.006;    // vùng màu tối thiểu (0,6% khung hình)
  const MAX_AREA = 0.25;     // quá to (tường, phông nền, áo cả người) → bỏ qua

  // label 1 = vàng (sách), 2 = cam (tim)
  const TRACKS = [
    { key: 'book', label: 1, st: null },
    { key: 'heart', label: 2, st: null },
  ];
  const newState = () => ({ active: false, vis: 0, seen: 0, lastSeen: 0, t0: 0, x: 0, y: 0, top: 0, w: 0, h: 0 });
  TRACKS.forEach((t) => { t.st = newState(); });
  const cam = { vw: 0, vh: 0, lastDet: 0 };

  let opts = { getVideo: () => null, isMirrored: () => false, enabled: () => true };
  let layer, lctx, dc, dx;

  /* ---------------- nhận diện màu ---------------- */
  function classify(d, n) {
    const m = new Uint8Array(n);
    for (let i = 0, p = 0; i < n; i++, p += 4) {
      const r = d[p], g = d[p + 1], b = d[p + 2];
      const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
      const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
      const c = mx - mn;
      if (mx < 105 || c / mx < 0.58) continue;           // phải sáng và rất đậm màu
      let h;
      if (mx === r) h = ((g - b) / c + 6) % 6; else if (mx === g) h = (b - r) / c + 2; else h = (r - g) / c + 4;
      h *= 60;
      if (h >= 41 && h <= 70) m[i] = 1;                   // vàng
      else if (h >= 8 && h < 35 && c / mx >= 0.68 && mx >= 120) m[i] = 2; // cam: phải rất rực (da tay dưới đèn vàng không đạt)
    }
    return m;
  }

  /** tìm vùng vàng & vùng cam lớn nhất. Trả về {1: blob|null, 2: blob|null} (toạ độ ảnh gốc, k = hệ số) */
  function detectIn(img, k) {
    const W = img.width, H = img.height, n = W * H;
    const m = classify(img.data, n);
    const seen = new Uint8Array(n), q = new Int32Array(n);
    const best = { 1: null, 2: null };
    for (let s = 0; s < n; s++) {
      const L = m[s];
      if (!L || seen[s]) continue;
      let qh = 0, qt = 0, x0 = W, y0 = H, x1 = 0, y1 = 0, area = 0;
      q[qt++] = s; seen[s] = 1;
      while (qh < qt) {
        const p = q[qh++], px = p % W, py = (p / W) | 0;
        area++;
        if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
        // nối cả điểm chéo để các phần của đồ chơi (răng bồ cào, cán) dính thành 1 khối
        for (let dy = -1; dy <= 1; dy++) for (let dxx = -1; dxx <= 1; dxx++) {
          const nx = px + dxx, ny = py + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const np = ny * W + nx;
          if (m[np] === L && !seen[np]) { seen[np] = 1; q[qt++] = np; }
        }
      }
      if (area < n * MIN_AREA || area > n * MAX_AREA) continue;
      // chạm từ 2 mép hình trở lên = tường / phông nền, không phải đồ chơi cầm tay
      const edges = (x0 === 0) + (y0 === 0) + (x1 === W - 1) + (y1 === H - 1);
      if (edges >= 2) continue;
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      if (bw / bh > 4 || bh / bw > 6) continue;          // vệt dài mảnh → không phải đồ chơi
      if (!best[L] || area > best[L].area) best[L] = { x: (x0 + bw / 2) * k, y: (y0 + bh / 2) * k, top: y0 * k, w: bw * k, h: bh * k, area };
    }
    // vùng cam nhỏ dính sát bồ cào vàng = bóng/mép của chính bồ cào → bỏ
    const Y = best[1], O = best[2];
    if (Y && O && O.area < Y.area * 0.6) {
      const mx = Y.w * 0.2, my = Y.h * 0.2;
      const near = O.x + O.w / 2 > Y.x - Y.w / 2 - mx && O.x - O.w / 2 < Y.x + Y.w / 2 + mx &&
                   O.top + O.h > Y.top - my && O.top < Y.top + Y.h + my;
      if (near) best[2] = null;
    }
    return best;
  }

  function detect(video) {
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!vw || !vh) return null;
    const W = DW, H = Math.max(1, Math.round(DW * vh / vw));
    if (!dc) { dc = document.createElement('canvas'); dx = dc.getContext('2d', { willReadFrequently: true }); }
    if (dc.width !== W || dc.height !== H) { dc.width = W; dc.height = H; }
    dx.drawImage(video, 0, 0, W, H);
    cam.vw = vw; cam.vh = vh;
    return detectIn(dx.getImageData(0, 0, W, H), vw / W);
  }

  /* ---------------- hiệu ứng ---------------- */
  const easeBack = (p) => { const c = 1.6; p = Math.min(1, Math.max(0, p)); return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };

  function star(ctx, x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * 0.38 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
  }

  function heartPath(ctx, x, y, s) { // tâm (x,y), rộng ~ 2s
    ctx.beginPath();
    ctx.moveTo(x, y + s * 0.85);
    ctx.bezierCurveTo(x - s * 1.25, y + s * 0.05, x - s * 0.95, y - s * 0.95, x, y - s * 0.4);
    ctx.bezierCurveTo(x + s * 0.95, y - s * 0.95, x + s * 1.25, y + s * 0.05, x, y + s * 0.85);
    ctx.closePath();
  }

  function pageShape(ctx, cx, top, bot, u, dir, open) {
    ctx.beginPath();
    ctx.moveTo(cx, top + u * 0.06);
    ctx.quadraticCurveTo(cx + dir * u * 0.5 * open, top - u * 0.1 * open, cx + dir * u * open, top);
    ctx.lineTo(cx + dir * u * open, bot);
    ctx.quadraticCurveTo(cx + dir * u * 0.5 * open, bot - u * 0.08 * open, cx, bot + u * 0.05);
    ctx.closePath();
  }

  function drawBook(ctx, cx, cy, w, alpha, t, t0) {
    const u = w / 2, hgt = u * 0.78;
    const open = easeBack((t - t0) / 750);
    cy += Math.sin(t / 480) * u * 0.05;
    const top = cy - hgt / 2, bot = cy + hgt / 2;
    ctx.save();
    ctx.globalAlpha = alpha;
    const gl = ctx.createRadialGradient(cx, cy, u * 0.1, cx, cy, u * 1.5);
    gl.addColorStop(0, 'rgba(255,214,102,.55)'); gl.addColorStop(1, 'rgba(255,214,102,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(cx, cy, u * 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f5fa8';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx, top - u * 0.02);
      ctx.lineTo(cx + dir * (u * open + u * 0.05), top - u * 0.04);
      ctx.lineTo(cx + dir * (u * open + u * 0.05), bot + u * 0.07);
      ctx.lineTo(cx, bot + u * 0.12);
      ctx.closePath(); ctx.fill();
    }
    for (const dir of [-1, 1]) {
      pageShape(ctx, cx, top, bot, u, dir, open);
      const pg = ctx.createLinearGradient(cx, 0, cx + dir * u, 0);
      pg.addColorStop(0, '#e9dcc0'); pg.addColorStop(0.18, '#fbf5e6'); pg.addColorStop(1, '#fffaf0');
      ctx.fillStyle = pg; ctx.fill();
      ctx.strokeStyle = 'rgba(150,120,80,.5)'; ctx.lineWidth = Math.max(1, u * 0.012); ctx.stroke();
      ctx.strokeStyle = 'rgba(120,110,100,.45)'; ctx.lineWidth = Math.max(1, u * 0.018);
      for (let i = 0; i < 6; i++) {
        const y = top + hgt * (0.2 + i * 0.12);
        ctx.beginPath();
        ctx.moveTo(cx + dir * u * 0.16 * open, y + u * 0.02);
        ctx.quadraticCurveTo(cx + dir * u * 0.5 * open, y - u * 0.05, cx + dir * u * 0.86 * open, y);
        ctx.stroke();
      }
    }
    if (open > 0.95) {
      const f = ((t - t0) / 1500) % 1, cs = Math.cos(Math.PI * f);
      ctx.save();
      ctx.translate(cx, 0); ctx.scale(cs, 1); ctx.translate(-cx, 0);
      pageShape(ctx, cx, top - u * 0.02 * Math.sin(Math.PI * f), bot, u, 1, 1);
      const sh = 0.75 + 0.25 * Math.abs(cs);
      ctx.fillStyle = `rgb(${255 * sh | 0},${248 * sh | 0},${232 * sh | 0})`; ctx.fill();
      ctx.strokeStyle = 'rgba(150,120,80,.5)'; ctx.lineWidth = Math.max(1, u * 0.012); ctx.stroke();
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(120,90,50,.6)'; ctx.lineWidth = Math.max(1, u * 0.02);
    ctx.beginPath(); ctx.moveTo(cx, top + u * 0.06); ctx.lineTo(cx, bot + u * 0.05); ctx.stroke();
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2 + t / 1100;
      const rad = u * (1.05 + 0.15 * Math.sin(t / 700 + i));
      ctx.fillStyle = i % 3 ? '#ffd24a' : '#ffffff';
      star(ctx, cx + Math.cos(a) * rad, cy - u * 0.1 + Math.sin(a) * rad * 0.62, u * (0.05 + 0.035 * (1 + Math.sin(t / 180 + i * 1.7))));
    }
    ctx.fillStyle = '#ffd24a';
    ctx.font = `700 ${Math.max(10, u * 0.16)}px 'Be Vietnam Pro', sans-serif`;
    ctx.textAlign = 'center';
    const letters = ['A', 'B', 'C', '✦', '★'];
    for (let i = 0; i < 5; i++) {
      const ph = ((t / 1800) + i / 5) % 1;
      ctx.globalAlpha = alpha * (1 - ph);
      ctx.fillText(letters[i], cx + (i - 2) * u * 0.32, top - ph * u * 0.9);
    }
    ctx.restore();
  }

  function drawHeart(ctx, cx, cy, w, alpha, t, t0) {
    const u = w / 2;
    const pop = easeBack((t - t0) / 650);
    const beat = 1 + 0.09 * Math.max(0, Math.sin(t / 140)) * (Math.sin(t / 700) > 0 ? 1 : 0.4); // nhịp "thình thịch"
    const s = u * 0.62 * pop * beat;
    cy += Math.sin(t / 520) * u * 0.05;
    ctx.save();
    ctx.globalAlpha = alpha;
    // hào quang hồng
    const gl = ctx.createRadialGradient(cx, cy, u * 0.1, cx, cy, u * 1.45);
    gl.addColorStop(0, 'rgba(255,105,150,.5)'); gl.addColorStop(1, 'rgba(255,105,150,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(cx, cy, u * 1.45, 0, Math.PI * 2); ctx.fill();
    // tim lớn
    heartPath(ctx, cx, cy, s);
    const hg = ctx.createLinearGradient(cx, cy - s, cx, cy + s);
    hg.addColorStop(0, '#ff7aa8'); hg.addColorStop(0.55, '#f2295f'); hg.addColorStop(1, '#c0123f');
    ctx.fillStyle = hg; ctx.fill();
    ctx.lineWidth = Math.max(2, u * 0.05); ctx.strokeStyle = '#ffffff'; ctx.stroke();
    // vệt sáng
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.ellipse(cx - s * 0.42, cy - s * 0.28, s * 0.2, s * 0.11, -0.7, 0, Math.PI * 2); ctx.fill();
    // tim nhỏ bay lên
    for (let i = 0; i < 7; i++) {
      const ph = ((t / 2100) + i / 7) % 1;
      const hx = cx + Math.sin(i * 2.3 + t / 600) * u * 0.9 + (i - 3) * u * 0.12;
      const hy = cy + u * 0.4 - ph * u * 1.8;
      ctx.globalAlpha = alpha * Math.min(1, (1 - ph) * 1.6);
      heartPath(ctx, hx, hy, u * (0.09 + 0.05 * (i % 3)));
      ctx.fillStyle = i % 2 ? '#ff5c8a' : '#ffb3c9'; ctx.fill();
    }
    // lấp lánh
    ctx.globalAlpha = alpha;
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 - t / 1300;
      const rad = u * (1.0 + 0.12 * Math.sin(t / 500 + i));
      ctx.fillStyle = i % 2 ? '#ffffff' : '#ffd24a';
      star(ctx, cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.7, u * (0.04 + 0.03 * (1 + Math.sin(t / 170 + i))));
    }
    ctx.restore();
  }

  /** Giáng Sinh: ngôi sao Bêlem toả sáng (thay cho cuốn sách) */
  function drawXmasStar(ctx, cx, cy, w, alpha, t, t0) {
    const u = w / 2;
    const pop = easeBack((t - t0) / 650);
    const R = u * 0.75 * pop * (1 + 0.05 * Math.sin(t / 260));
    cy += Math.sin(t / 520) * u * 0.05;
    ctx.save();
    ctx.globalAlpha = alpha;
    const gl = ctx.createRadialGradient(cx, cy, u * 0.05, cx, cy, u * 1.6);
    gl.addColorStop(0, 'rgba(255,236,150,.75)'); gl.addColorStop(1, 'rgba(255,236,150,0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(cx, cy, u * 1.6, 0, Math.PI * 2); ctx.fill();
    // tia sáng xoay chậm
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(t / 4000);
    ctx.fillStyle = 'rgba(255,240,180,.28)';
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a - 0.08) * u * 1.5, Math.sin(a - 0.08) * u * 1.5);
      ctx.lineTo(Math.cos(a + 0.08) * u * 1.5, Math.sin(a + 0.08) * u * 1.5);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // ngôi sao 4 cánh lớn + 4 cánh nhỏ
    const four = (r, inner, rot) => {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = rot + i * Math.PI / 4, q = i % 2 ? r * inner : r; ctx.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); }
      ctx.closePath();
    };
    const sg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.35, '#fff3b0'); sg.addColorStop(1, '#ffc93c');
    ctx.fillStyle = sg;
    four(R, 0.17, -Math.PI / 2); ctx.fill();
    four(R * 0.6, 0.25, -Math.PI / 4); ctx.fill();
    ctx.lineWidth = Math.max(1.5, u * 0.02); ctx.strokeStyle = 'rgba(255,180,40,.9)'; four(R, 0.17, -Math.PI / 2); ctx.stroke();
    // lấp lánh bay quanh
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2 + t / 1200;
      const rad = u * (1.05 + 0.18 * Math.sin(t / 600 + i));
      ctx.fillStyle = i % 3 ? '#ffd24a' : '#ffffff';
      star(ctx, cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.7, u * (0.04 + 0.03 * (1 + Math.sin(t / 170 + i * 1.7))));
    }
    // bông tuyết nhỏ rơi
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 8; i++) {
      const ph = ((t / 2400) + i / 8) % 1;
      ctx.globalAlpha = alpha * (1 - ph);
      ctx.beginPath(); ctx.arc(cx + (i - 3.5) * u * 0.28 + Math.sin(t / 500 + i) * u * 0.08, cy - u * 0.9 + ph * u * 2, Math.max(1.5, u * 0.035), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // bồ cào vàng → ngôi sao Giáng Sinh (drawBook vẫn giữ để dùng lại khi cần)
  const DRAW = { book: drawXmasStar, heart: drawHeart };

  /** vị trí hiệu ứng (toạ độ ảnh camera): ngay phía trên đầu đồ chơi */
  function place(st) {
    const w = Math.max(st.w * 1.5, cam.vw * 0.17);
    let y = st.top - w * 0.38;
    if (y - w * 0.45 < 0) y = st.top + w * 0.25;          // sát mép trên → hạ xuống đè lên đầu đồ chơi
    return { x: st.x, y, w };
  }

  /* ---------------- vòng lặp ---------------- */
  function resizeLayer() {
    const dpr = Math.min(matchMedia('(pointer: coarse)').matches ? 1.5 : 2, window.devicePixelRatio || 1);
    const W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
    if (layer.width !== W || layer.height !== H) { layer.width = W; layer.height = H; dirty = true; }
    lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function update(ts, found) {
    for (const tr of TRACKS) {
      const st = tr.st, d = found ? found[tr.label] : null;
      if (d) {
        st.seen++;
        if (st.seen >= 2) {                                // thấy 2 lần liên tiếp mới bật (tránh nháy)
          if (!st.active) { st.active = true; st.t0 = ts; Object.assign(st, { x: d.x, y: d.y, top: d.top, w: d.w, h: d.h }); }
          else { const a = 0.45; st.x += (d.x - st.x) * a; st.y += (d.y - st.y) * a; st.top += (d.top - st.top) * a; st.w += (d.w - st.w) * a; st.h += (d.h - st.h) * a; }
          st.lastSeen = ts;
        }
      } else st.seen = 0;
    }
  }

  let dirty = true; // lớp vẽ đang có hình → cần xoá
  const PHONE = matchMedia('(pointer: coarse)').matches;
  function loop(ts) {
    requestAnimationFrame(loop);
    resizeLayer();
    const anyVis = TRACKS.some((t) => t.st.vis > 0.02 || t.st.active);
    if (dirty || anyVis) { lctx.clearRect(0, 0, innerWidth, innerHeight); dirty = false; } // không có hiệu ứng → khỏi vẽ lại cả màn hình
    const v = opts.enabled() ? opts.getVideo() : null;
    if (!v || !v.videoWidth) { TRACKS.forEach((t) => { t.st = newState(); }); return; }

    if (ts - cam.lastDet > (PHONE ? 150 : DETECT_MS)) { // điện thoại: dò thưa hơn cho mượt
      cam.lastDet = ts;
      let found = null;
      try { found = detect(v); } catch (e) { found = null; }
      update(ts, found);
    }
    const r = v.getBoundingClientRect();
    if (!r.width) return;
    const cw = v.clientWidth, ch = v.clientHeight, left = r.left + v.clientLeft, topY = r.top + v.clientTop;
    const fit = getComputedStyle(v).objectFit;
    const sc = (fit === 'cover' ? Math.max : Math.min)(cw / cam.vw, ch / cam.vh);
    const ox = left + (cw - cam.vw * sc) / 2, oy = topY + (ch - cam.vh * sc) / 2;
    for (const tr of TRACKS) {
      const st = tr.st;
      if (st.active && ts - st.lastSeen > LOST_MS) st.active = false;
      st.vis += ((st.active ? 1 : 0) - st.vis) * 0.15;
      if (st.vis < 0.02) continue;
      const b = place(st);
      const bx = opts.isMirrored() ? cam.vw - b.x : b.x;
      lctx.save();
      lctx.beginPath(); lctx.rect(left, topY, cw, ch); lctx.clip();
      DRAW[tr.key](lctx, ox + bx * sc, oy + b.y * sc, b.w * sc, st.vis, ts, st.t0);
      lctx.restore();
      dirty = true;
    }
  }

  /* ---------------- API ---------------- */
  window.BookLens = {
    init(o) {
      opts = Object.assign(opts, o || {});
      layer = document.getElementById('arLayer');
      if (!layer) return;
      lctx = layer.getContext('2d');
      requestAnimationFrame(loop);
    },
    /** vẽ các hiệu ứng đang hiện lên ảnh vừa chụp (cùng kích thước ảnh camera) */
    composite(canvas, mirrored) {
      if (!cam.vw) return false;
      const k = canvas.width / cam.vw;
      const ctx = canvas.getContext('2d');
      const now = performance.now();
      let any = false;
      for (const tr of TRACKS) {
        const st = tr.st;
        if (!st.active || st.vis < 0.4) continue;
        const b = place(st);
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
        DRAW[tr.key](ctx, (mirrored ? cam.vw - b.x : b.x) * k, b.y * k, b.w * k, 1, now, st.t0);
        ctx.restore();
        any = true;
      }
      return any;
    },
    isActive: () => TRACKS.some((t) => t.st.active),
    detectIn,                                   // để kiểm thử
    _test: { update, place, DRAW, TRACKS, cam }, // để kiểm thử
  };
})();
