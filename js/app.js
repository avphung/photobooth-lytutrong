/* =========================================================
   PHOTOBOOTH — luồng: Trang chính → Chụp 6/12 → Chọn 4/8 → khung A5 → Khung → In
   ========================================================= */
(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ---------- cài đặt ---------- */
  const DEFAULTS = {
    v: 3, camId: '', res: '3840x2160', printDpi: 720, printEnhance: true, mirrorLive: true, mirrorPhoto: false,
    captureMode: 'webcam', dccUrl: 'http://localhost:5513', liveSource: 'camera',
    countdownFirst: 5, countdown: 3, interval: 1.5, sound: true, music: true, sfx: true, musicVol: 50,
    eventName: '', eventDate: '', frameId: 'night', xuDoan: '',
    copies: 1, printQuality: 'std', shareUrl: '', qrOnPrint: true, gdUrl: '', singleStrip: false, arBook: true, fallFx: 'mix', autoSave: false, saveRaw: false, idleSeconds: 20,
  };
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* bỏ qua */ } },
  };
  let settings = { ...DEFAULTS };
  try { Object.assign(settings, JSON.parse(ls.get('lttx.settings') || '{}')); } catch (e) { /* mặc định */ }
  if (!settings.v || settings.v < 2) { // bản cũ (giấy 4×6) → A5, camera độ phân giải cao nhất
    settings.v = 2; settings.res = '3840x2160'; delete settings.paper;
  }
  // chỉnh sáng & màu mặc định: ảnh hơi tối → bật tự cân sáng, sáng thêm chút, nâng vùng tối
  const ADJ_PRESETS = {
    natural: { auto: true, bright: 0, shadow: 0, contrast: 0, sat: 0, warm: 0 },
    bright: { auto: true, bright: 15, shadow: 35, contrast: 5, sat: 8, warm: 0 },
    vivid: { auto: true, bright: 10, shadow: 25, contrast: 15, sat: 35, warm: 5 },
    warm: { auto: true, bright: 12, shadow: 25, contrast: 5, sat: 10, warm: 30 },
    cool: { auto: true, bright: 10, shadow: 25, contrast: 5, sat: 5, warm: -25 },
    bw: { auto: true, bright: 10, shadow: 25, contrast: 18, sat: -100, warm: 0 },
  };
  // đã bỏ thanh kéo: mức chỉnh cũ không khớp kiểu nào → về "Sáng hơn"
  if (!settings.adj || !Object.values(ADJ_PRESETS).some((p) => JSON.stringify(p) === JSON.stringify(settings.adj))) settings.adj = { ...ADJ_PRESETS.bright };
  // máy mới: không thu tiền (0đ → không hiện dòng ủng hộ ở màn hình cuối); máy đã đặt giá thì giữ nguyên
  if (settings.price4 === undefined) settings.price4 = 0;
  if (settings.price8 === undefined) settings.price8 = 0;
  const money = (n) => (+n || 0).toLocaleString('vi-VN') + 'đ';
  if (!settings.camCtl) settings.camCtl = {};
  if (!settings.paperFeed) settings.paperFeed = 'landscape'; // giấy A5 nạp ngang (in nhanh hơn)
  if (!settings.stripV || settings.stripV < 2) { settings.singleStrip = false; settings.stripV = 2; } // gói 4 tấm: in 2 dải giống nhau (cắt đôi)
  if (!settings.previewV || settings.previewV < 2) { settings.previewOrient = 'portrait'; settings.previewV = 2; } // xem trước: dải dọc, nhân đôi
  delete settings.printOrient;
  if (settings.v < 3) { // in chất lượng cao nhất: 720 dpi (độ phân giải gốc của máy Epson) + xử lý ảnh
    settings.v = 3; settings.printDpi = 720; settings.printEnhance = true;
  }
  const saveSettings = () => ls.set('lttx.settings', JSON.stringify(settings));

  /* ---------- IndexedDB: nhớ thư mục đã chọn ---------- */
  const idb = {
    db: null,
    open() {
      if (this.db) return Promise.resolve(this.db);
      return new Promise((res, rej) => {
        const r = indexedDB.open('photobooth-lytutrong', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => { this.db = r.result; res(r.result); };
        r.onerror = () => rej(r.error);
      });
    },
    async get(k) {
      try {
        const db = await this.open();
        return await new Promise((res) => {
          const q = db.transaction('kv').objectStore('kv').get(k);
          q.onsuccess = () => res(q.result); q.onerror = () => res(null);
        });
      } catch (e) { return null; }
    },
    async set(k, v) {
      try {
        const db = await this.open();
        await new Promise((res) => {
          const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k);
          t.oncomplete = res; t.onerror = res;
        });
      } catch (e) { /* bỏ qua */ }
    },
  };

  /* ---------- trạng thái ---------- */
  const S = {
    screen: 'home', stream: null, demoTimer: null, liveAlive: false,
    shots: [], shotTotal: 4, pick: 3, selected: [],
    frameId: settings.frameId, copies: settings.copies,
    running: false, abort: false, busy: false, doneTimer: null,
    dir: { dccDir: null, outDir: null },
  };

  /* ---------- tiện ích ---------- */
  let toastT;
  function toast(msg, ms = 3800) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms);
  }

  let actx;
  function beep(freq = 880, dur = 0.12, vol = 0.18, type = 'sine') {
    if (!settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, actx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + dur);
      o.connect(g).connect(actx.destination);
      o.start(); o.stop(actx.currentTime + dur);
    } catch (e) { /* không có âm thanh */ }
  }
  /* nhạc nền & tiếng nút (js/sound.js) */
  const sfx = (name) => { if (window.Sfx) window.Sfx.play(name); };
  const applySound = () => { if (window.Sfx) window.Sfx.configure({ music: !!settings.music, sfx: !!settings.sfx, musicVol: (+settings.musicVol || 0) / 100 }); };
  function updateMusicBtn() {
    const b = $('#btnMusic'); if (!b) return;
    b.textContent = settings.music ? '🔊' : '🔇';
    b.title = settings.music ? 'Tắt nhạc nền' : 'Bật nhạc nền';
  }
  const shutterSound = () => { beep(2200, 0.04, 0.25, 'square'); setTimeout(() => beep(1100, 0.07, 0.18, 'square'), 55); };

  const toBlob = (c, type = 'image/jpeg', q = 0.92) => new Promise((r) => c.toBlob(r, type, q));
  const stamp = () => {
    const d = new Date(), p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  };
  /** chữ in trên dải băng của khung Xuân: tên lớp, để trống → "Xuân <năm>" (tháng 9–12 tính năm sau: Tết sắp tới) */
  const labelText = () => (settings.xuDoan || '').trim() || 'Xuân ' + (new Date().getFullYear() + (new Date().getMonth() >= 8 ? 1 : 0));
  const frameOpts = () => ({
    eventName: settings.eventName, date: settings.eventDate, label: labelText(),
    singleStrip: settings.singleStrip !== false,
    landscape: false,   // bố cục luôn dải dọc như thiết kế; nạp giấy ngang thì chỉ xoay lúc in (xem feedPages)
  });
  const dccBase = () => (settings.dccUrl || DEFAULTS.dccUrl).replace(/\/+$/, '');

  /* lời chúc ở màn hình cuối — mỗi lượt một câu, không lặp lại liên tiếp */
  const WISHES = [
    'Chúc bạn một mùa Xuân yêu thương, an khang và thật nhiều niềm vui!',
    'Năm mới học giỏi, chăm ngoan, luôn tươi vui như hoa mai ngày Tết!',
    'Chúc bạn và gia đình một năm mới bình an, hạnh phúc, vạn sự như ý.',
    'Xuân yêu thương – chúc tình bạn của bạn luôn thắm như hoa đào!',
    'Chúc bạn năm mới tiến bộ, thành công và luôn rạng rỡ nụ cười.',
    'Mong mùa Xuân này mang đến cho bạn thật nhiều điều tốt đẹp bên thầy cô và bạn bè.',
    'Chúc mừng năm mới! Học tập thật tốt, sống thật vui, yêu thương thật nhiều.',
    'Chúc bạn một cái Tết ấm áp và những kỷ niệm đẹp cùng mái trường Lý Tự Trọng!',
  ];
  let lastWish = -1;
  function nextWish() {
    let i;
    do { i = Math.floor(Math.random() * WISHES.length); } while (i === lastWish && WISHES.length > 1);
    lastWish = i;
    return WISHES[i];
  }

  function show(name) {
    $$('.screen').forEach((s) => s.classList.toggle('active', s.id === 'screen-' + name));
    S.screen = name;
    document.body.classList.toggle('shooting', name === 'shoot');
    if (name !== 'frame') $('#numpad').hidden = true;
    if (window.Sfx) window.Sfx.duck(name === 'shoot'); // lúc chụp: nhạc nhỏ lại để nghe rõ tiếng đếm
    if (name === 'done') {
      sfx('success');
      $('#doneWish').textContent = nextWish();
      showDonePhoto(null); // ảnh của lượt mới hiện khi xử lý xong
    }
    if (typeof positionGuide === 'function') setTimeout(positionGuide, 50);
  }

  /* =========================================================
     CAMERA
     ========================================================= */
  /** Thứ tự ưu tiên: Canon (0) → Logitech (1) → webcam USB khác (2) → camera laptop (3) → camera ảo (4) */
  function camRank(label) {
    label = label || '';
    if (/canon|eos/i.test(label)) return 0;
    if (/logi|logitech|c9[0-9]{2}|c[0-9]{3}e?\b|brio|streamcam|mx brio/i.test(label)) return 1;
    if (/virtual|obs|snap camera|ndi|droidcam|iriun|manycam|xsplit/i.test(label)) return 4;
    if (/integrated|built-?in|internal|facetime|hd (web)?cam|user facing|front|truevision|easycamera|ir camera|chicony|realtek|bison|azurewave|lenovo|hp .*cam|asus .*cam|acer .*cam/i.test(label)) return 3;
    return 2;
  }
  const CAM_TAG = ['Máy ảnh Canon', 'Webcam Logitech', 'Webcam USB', 'Camera laptop', 'Camera ảo'];
  const camName = (d) => (d.label ? `${CAM_TAG[camRank(d.label)]} · ${d.label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, '')}` : 'Camera');
  const bestCam = (devs) => [...devs].sort((a, b) => camRank(a.label) - camRank(b.label))[0];
  S.cams = [];

  async function listCameras() {
    let devs = [];
    try { devs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput' && d.deviceId); } catch (e) { /* */ }
    S.cams = devs;
    const sel = $('#camSelect');
    sel.innerHTML = '';
    devs.forEach((d, i) => sel.add(new Option(d.label ? camName(d) : `Camera ${i + 1}`, d.deviceId)));
    sel.add(new Option('Demo — ảnh giả lập (không cần camera)', 'demo'));
    const ids = devs.map((d) => d.deviceId);
    if (settings.camId !== 'demo' && !ids.includes(settings.camId)) {
      const best = bestCam(devs);
      settings.camId = best ? best.deviceId : 'demo';
      if (best) saveSettings();
    }
    sel.value = settings.camId;
    return devs;
  }

  /** Bấm nút / phím C: chuyển lần lượt qua các camera đang cắm */
  async function nextCamera() {
    if (S.running) return;
    const devs = await listCameras();
    if (!devs.length) { toast('Không tìm thấy camera nào — kiểm tra dây USB hoặc quyền camera của trình duyệt.', 5000); return; }
    const i = devs.findIndex((d) => d.deviceId === settings.camId);
    const n = devs[(i + 1) % devs.length];
    settings.camId = n.deviceId; saveSettings();
    $('#camSelect').value = n.deviceId;
    await startCamera();
    if (S.stream && !S.stream._demo) toast('Đang dùng: ' + camName(n), 2500);
  }

  /** Cắm / rút camera: tự chuyển sang camera tốt nhất (Canon > Logitech > laptop) */
  let devTimer;
  function onDeviceChange() {
    clearTimeout(devTimer);
    devTimer = setTimeout(async () => {
      if (S.running) { onDeviceChange(); return; } // đang chụp: đợi xong lượt
      const prev = settings.camId;
      const devs = await listCameras();
      const cur = devs.find((d) => d.deviceId === prev);
      const best = bestCam(devs);
      const t = S.stream && S.stream.getVideoTracks()[0];
      const curLive = S.stream && !S.stream._demo && t && t.readyState === 'live';
      if (best && (!cur || !curLive || camRank(best.label) < camRank(cur.label))) {
        settings.camId = best.deviceId; saveSettings();
        $('#camSelect').value = best.deviceId;
        await startCamera();
        if (S.stream && !S.stream._demo) toast('Đã kết nối: ' + camName(best), 3000);
      } else if (!devs.length && !(S.stream && S.stream._demo)) {
        toast('Đã rút camera — đang dùng chế độ Demo.', 4000);
        await startCamera();
      }
    }, 700);
  }

  function camErrorMsg(e) {
    switch (e && e.name) {
      case 'NotAllowedError': case 'SecurityError':
        return 'Trình duyệt chưa được phép dùng camera — bấm biểu tượng 🎥 trên thanh địa chỉ → Cho phép, rồi tải lại trang.';
      case 'NotReadableError': case 'TrackStartError': case 'AbortError':
        return 'Camera đang bị ứng dụng khác dùng (Zoom, Teams, Logi Tune, app Camera…) — tắt ứng dụng đó rồi bấm “Đổi camera”.';
      case 'NotFoundError': case 'OverconstrainedError': case 'DevicesNotFoundError':
        return 'Không tìm thấy camera đã chọn — kiểm tra dây USB rồi bấm “Quét lại thiết bị”.';
      default:
        return 'Không mở được camera (' + ((e && (e.name || e.message)) || 'lỗi') + ').';
    }
  }

  function stopCamera() {
    if (S.stream) S.stream.getTracks().forEach((t) => t.stop());
    S.stream = null;
    clearInterval(S.demoTimer);
  }

  async function startCamera() {
    stopCamera();
    let [w, h] = settings.res.split('x').map(Number);
    if (isPhone()) { w = 1920; h = 1080; } // điện thoại: Full HD là đủ nét, nhẹ & mượt hơn 4K
    if (settings.camId !== 'demo' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      // thử lần lượt: đúng camera + độ phân giải → đúng camera bất kỳ độ phân giải → camera bất kỳ
      const size = { width: { ideal: w }, height: { ideal: h }, frameRate: { ideal: 30 } };
      const tries = [];
      if (settings.camId) tries.push({ deviceId: { exact: settings.camId }, ...size }, { deviceId: { exact: settings.camId } });
      else if (isPhone()) tries.push({ facingMode: 'user', ...size }); // điện thoại: mặc định camera trước (khách thấy mình)
      tries.push(size);
      let lastErr = null;
      for (const video of tries) {
        try { S.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video }); break; }
        catch (e) { lastErr = e; console.warn(e); if (e.name === 'NotAllowedError' || e.name === 'SecurityError') break; }
      }
      if (S.stream) {
        const t = S.stream.getVideoTracks()[0];
        const real = t.getSettings ? t.getSettings().deviceId : '';
        if (real && real !== settings.camId) { settings.camId = real; saveSettings(); $('#camSelect').value = real; }
        t.addEventListener('ended', () => { toast('Mất kết nối camera — đang tìm camera khác…', 4000); onDeviceChange(); });
      } else if (lastErr) {
        toast(camErrorMsg(lastErr) + ' Tạm dùng chế độ Demo.', 7000);
      }
    }
    if (!S.stream) S.stream = demoStream(w, h);
    for (const v of $$('video')) { v.srcObject = S.stream; v.play().catch(() => {}); }
    applyCamControls();
    updateCamInfo();
    setupCamControls();
  }

  function updateCamInfo() {
    const t = S.stream && S.stream.getVideoTracks()[0];
    const st = t && t.getSettings ? t.getSettings() : {};
    const isDemo = S.stream && S.stream._demo;
    $('#camInfo').textContent = isDemo ? 'Đang dùng Demo'
      : t ? `${camName(t)} — ${st.width || '?'}×${st.height || '?'}` : 'Chưa có camera';
    $('#camName').textContent = isDemo ? 'Demo (chưa có camera)' : t ? camName(t) : 'Chưa có camera';
  }

  function demoStream(w, h) {
    const c = document.createElement('canvas');
    c.width = 1280; c.height = Math.round(1280 * h / w);
    if (innerHeight > innerWidth) { const t = c.width; c.width = c.height; c.height = t; } // màn hình dọc → camera dọc (như điện thoại)
    const ctx = c.getContext('2d');
    let t = 0;
    const draw = () => {
      t++;
      const hue = (t / 3) % 360;
      const g = ctx.createLinearGradient(0, 0, c.width, c.height);
      g.addColorStop(0, `hsl(${hue},45%,32%)`); g.addColorStop(1, `hsl(${(hue + 70) % 360},50%,58%)`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
      for (let i = 0; i < 6; i++) {
        ctx.beginPath(); ctx.fillStyle = `rgba(255,255,255,${0.08 + i * 0.025})`;
        ctx.arc(c.width * (0.12 + i * 0.15) + Math.sin(t / 40 + i) * 40, c.height * 0.5 + Math.cos(t / 50 + i) * c.height * 0.25, c.height * (0.07 + i * 0.02), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.textAlign = 'center';
      ctx.font = `700 ${c.height * 0.09}px 'Be Vietnam Pro', sans-serif`;
      ctx.fillText('DEMO CAMERA', c.width / 2, c.height * 0.47);
      ctx.font = `400 ${c.height * 0.055}px 'Be Vietnam Pro', sans-serif`;
      ctx.fillText(new Date().toLocaleTimeString('vi-VN'), c.width / 2, c.height * 0.6);
    };
    draw();
    S.demoTimer = setInterval(draw, 1000 / 30);
    const st = c.captureStream(30);
    st._demo = true;
    return st;
  }

  /* live view qua digiCamControl (ảnh jpg làm mới liên tục) */
  function applyLiveMode() {
    const dccLive = settings.captureMode === 'dcc' && settings.liveSource === 'dcc';
    if (!dccLive) document.body.classList.remove('live-dcc');
    document.body.classList.toggle('mode-dcc', settings.captureMode === 'dcc');
    document.body.classList.toggle('mirror-live', !!settings.mirrorLive);
    if (dccLive && !S.liveAlive) {
      S.liveAlive = true;
      const tick = () => {
        if (!S.liveAlive) return;
        const probe = new Image();
        probe.onload = () => {
          document.body.classList.add('live-dcc');
          $$('.dcc-live').forEach((im) => { im.src = probe.src; });
          setTimeout(tick, 70);
        };
        // digiCamControl chưa chạy → tạm hiện webcam / camera laptop thay vì màn hình trống
        probe.onerror = () => { document.body.classList.remove('live-dcc'); setTimeout(tick, 2000); };
        probe.src = `${dccBase()}/liveview.jpg?t=${Date.now()}`;
      };
      tick();
    } else if (!dccLive) S.liveAlive = false;
  }

  /* ---------- chụp 1 tấm ---------- */
  function grabVideoFrame() {
    const v = $$('video').find((x) => x.videoWidth > 0);
    if (!v) throw new Error('Camera chưa sẵn sàng');
    const w = v.videoWidth, h = v.videoHeight;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    if (settings.mirrorPhoto) { ctx.translate(w, 0); ctx.scale(-1, 1); }
    ctx.drawImage(v, 0, 0, w, h);
    return c;
  }

  /* ---------- camera dọc (điện thoại cầm dọc): khung ngắm = vùng được in ----------
     Ô ảnh trong khung LSTS nằm ngang (~5:3) → chỉ dải ngang giữa ảnh dọc được in.
     Khung ngắm trên màn hình và ảnh chụp đều dùng đúng dải này. */
  const GUIDE_Y = 0.4;     // lệch lên trên giống cách ghép ảnh vào khung
  /** tỉ lệ rộng/cao của ô ảnh khi in: A5 ngang → dải nằm ngang → ô dựng đứng (~3:5); A5 dọc → ô nằm ngang (~5:3) */
  const printAR = () => 960 / 627; // ô ảnh của khung 3 ô (từ 1.19.0): nằm ngang ~3:2

  /** vùng được in trong toạ độ ảnh camera (null = gần đúng tỉ lệ, in cả khung hình) */
  function guideRect(vw, vh) {
    if (!vw || !vh) return null;
    const ar = printAR(), cur = vw / vh;
    if (cur > ar * 1.04) {                 // hình rộng hơn ô → chỉ lấy phần giữa theo chiều ngang
      const gw = Math.round(vh * ar);
      return { x: Math.round((vw - gw) / 2), y: 0, w: gw, h: vh };
    }
    if (cur < ar / 1.04) {                 // hình cao hơn ô → lấy dải ngang (lệch lên trên)
      const gh = Math.round(vw / ar);
      return { x: 0, y: Math.round((vh - gh) * GUIDE_Y), w: vw, h: gh };
    }
    return null;
  }

  /** cắt ảnh chụp dọc theo khung ngắm */
  function cropToGuide(src) {
    const g = guideRect(src.width, src.height);
    if (!g) return src;
    const c = document.createElement('canvas');
    c.width = g.w; c.height = g.h;
    c.getContext('2d').drawImage(src, g.x, g.y, g.w, g.h, 0, 0, g.w, g.h);
    return c;
  }

  /** đặt khung ngắm trên màn hình đúng chỗ vùng in (video hiển thị kiểu cover/contain) */
  const SHOW_GUIDE = true; // khung mờ cho camera DỌC (điện thoại): cho biết phần nào được in
  function positionGuide() {
    const el = $('#shootGuide');
    if (!SHOW_GUIDE) { el.hidden = true; return; }
    const v = $('#live');
    const g = v && guideRect(v.videoWidth, v.videoHeight);
    if (!g || v.videoHeight <= v.videoWidth || S.screen !== 'shoot' || document.body.classList.contains('live-dcc')) { el.hidden = true; return; } // chỉ camera dọc
    const r = v.getBoundingClientRect();
    const cw = v.clientWidth, ch = v.clientHeight;
    const sc = (getComputedStyle(v).objectFit === 'cover' ? Math.max : Math.min)(cw / v.videoWidth, ch / v.videoHeight);
    const ox = r.left + v.clientLeft + (cw - v.videoWidth * sc) / 2, oy = r.top + v.clientTop + (ch - v.videoHeight * sc) / 2;
    const left = Math.max(r.left, ox + g.x * sc), right = Math.min(r.right, ox + (g.x + g.w) * sc);
    el.hidden = false;
    Object.assign(el.style, { left: left + 'px', top: (oy + g.y * sc) + 'px', width: (right - left) + 'px', height: (g.h * sc) + 'px' });
  }
  if (SHOW_GUIDE) { setInterval(positionGuide, 400); window.addEventListener('resize', positionGuide); }

  async function fileToCanvas(file, max = 3000) {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    if (settings.mirrorPhoto) { ctx.translate(c.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close && bmp.close();
    return c;
  }

  async function listJpgs(dir) {
    const names = new Set();
    for await (const [name, h] of dir.entries()) if (h.kind === 'file' && /\.jpe?g$/i.test(name)) names.add(name);
    return names;
  }

  /** Chụp ảnh gốc: ra lệnh digiCamControl bấm máy rồi đọc file mới trong thư mục tải về */
  async function captureDcc() {
    const dir = await ensureDir('dccDir', 'read', true);
    if (!dir) throw new Error('Chưa chọn thư mục ảnh của digiCamControl');
    const before = await listJpgs(dir);
    fetch(`${dccBase()}/?CMD=Capture`, { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline) {
      await sleep(350);
      for await (const [name, h] of dir.entries()) {
        if (h.kind !== 'file' || before.has(name) || !/\.jpe?g$/i.test(name)) continue;
        const f1 = await h.getFile(); await sleep(300);
        const f2 = await h.getFile();
        if (!f2.size || f2.size !== f1.size) continue; // còn đang ghi
        try { return await fileToCanvas(f2); } catch (e) { continue; }
      }
    }
    throw new Error('Không nhận được ảnh từ máy ảnh sau 20 giây');
  }

  async function makeThumb(src) {
    const k = 480 / src.width;
    const c = document.createElement('canvas');
    c.width = 480; c.height = Math.round(src.height * k);
    c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
    return URL.createObjectURL(await toBlob(c, 'image/jpeg', 0.85));
  }

  async function takeShot() {
    $('#flash').classList.remove('on'); void $('#flash').offsetWidth; $('#flash').classList.add('on');
    shutterSound();
    let src;
    if (settings.captureMode === 'dcc') {
      $('#processing').classList.add('on');
      try { src = await captureDcc(); }
      catch (e) { toast(e.message + ' — chụp tạm từ live view.', 5000); src = grabVideoFrame(); }
      finally { $('#processing').classList.remove('on'); }
    } else {
      src = grabVideoFrame();
      if (window.FallFx) FallFx.burn(src); // hoa mai / hoa đào đang rơi → vẽ vào ảnh
      // đang giơ đồ chơi → vẽ cuốn sách / trái tim vào ảnh chụp
      // bản Xuân: tắt hẳn hiệu ứng đồ chơi (ngôi sao / trái tim theo màu vàng, cam)
      src = cropToGuide(src); // camera dọc → giữ đúng vùng trong khung ngắm
    }
    return { src, url: await makeThumb(src) };
  }

  /* =========================================================
     LƯỢT CHỤP
     ========================================================= */
  function clearShots() {
    S.shots.forEach((s) => URL.revokeObjectURL(s.url));
    S.shots = []; S.selected = [];
    S.adjCache.clear();
  }

  function renderShotStrip() {
    const box = $('#shotStrip');
    box.className = 'shot-strip' + (S.shotTotal > 6 ? ' n12' : '');
    box.innerHTML = '';
    for (let i = 0; i < S.shotTotal; i++) {
      const d = document.createElement('div');
      const s = S.shots[i];
      d.className = 'slot' + (s ? ' filled' : '');
      d.innerHTML = s ? `<img src="${s.url}" alt="">` : String(i + 1);
      box.append(d);
    }
  }

  async function countdown(n) {
    const el = $('#countdown');
    for (let k = n; k > 0; k--) {
      if (S.abort) break;
      el.textContent = k;
      el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
      beep(k === 1 ? 990 : 660, 0.15);
      await sleep(1000);
    }
    el.textContent = '';
  }

  async function startSession(total) {
    if (S.running) return;
    if (needLock()) { showLock(); return; }
    S.running = true; S.abort = false;
    S.shotTotal = total; S.pick = total === 12 ? 8 : total === 4 ? 3 : 4; // lượt 4 ảnh → chọn 3 (khung 3 ô)
    clearShots();
    if (settings.captureMode === 'dcc') await ensureDir('dccDir', 'read', true);
    show('shoot');
    renderShotStrip();
    try {
      for (let i = 0; i < total; i++) {
        if (S.abort) return;
        $('#shotCounter').textContent = `Ảnh ${i + 1} / ${total}`;
        await countdown(i === 0 ? +settings.countdownFirst : +settings.countdown);
        if (S.abort) return;
        S.shots.push(await takeShot());
        renderShotStrip();
        if (i < total - 1) await sleep(+settings.interval * 1000);
      }
      if (!S.abort) goSelect();
    } catch (e) {
      console.error(e);
      toast('Lỗi khi chụp: ' + e.message, 6000);
      goHome();
    } finally {
      S.running = false;
    }
  }

  /* =========================================================
     CHỌN ẢNH
     ========================================================= */
  function goSelect() {
    S.selected = [];
    show('select');
    $('#selectTitle').textContent = `Chọn ${S.pick} ảnh đẹp nhất`;
    renderSelect();
  }

  function renderSelect() {
    const g = $('#selectGrid');
    g.className = 'select-grid n' + S.shotTotal + (S.selected.length === S.pick ? ' full' : '');
    g.innerHTML = '';
    S.shots.forEach((s, i) => {
      const b = document.createElement('button');
      b.className = 'pick';
      const k = S.selected.indexOf(i);
      if (k >= 0) { b.classList.add('on'); b.dataset.n = k + 1; }
      b.innerHTML = `<img src="${s.url}" alt="Ảnh ${i + 1}">`;
      b.onclick = () => togglePick(i);
      g.append(b);
    });
    $('#selectCount').textContent = `${S.selected.length} / ${S.pick}`;
    $('#btnSelectNext').disabled = S.selected.length !== S.pick;
  }

  function togglePick(i) {
    const k = S.selected.indexOf(i);
    if (k >= 0) { S.selected.splice(k, 1); sfx('unpick'); }
    else if (S.selected.length < S.pick) { S.selected.push(i); sfx(S.selected.length === S.pick ? 'select' : 'pick'); }
    else { sfx('back'); toast(`Đã chọn đủ ${S.pick} ảnh — bỏ chọn một ảnh để đổi.`, 2200); return; }
    renderSelect();
  }

  /** Chọn nhanh: lấy đều các ảnh trong lượt */
  function autoPick() {
    S.selected = [];
    const step = S.shots.length / S.pick;
    for (let i = 0; i < S.pick; i++) S.selected.push(Math.floor(i * step));
    renderSelect();
  }

  /* =========================================================
     KHUNG & TRANG IN
     ========================================================= */
  // chỉ dùng bộ 20 khung Giáng Sinh (bộ LSTS 40 mẫu và các khung khác vẫn còn nhưng không hiện)
  const SHOW_GROUPS = ['xuan20'];
  // không tải được bộ khung (thiếu file trên web) → dùng tạm các khung vẽ sẵn trong code, không để kẹt
  const shownFrames = () => {
    const l = FRAMES.filter((f) => SHOW_GROUPS.includes(f.group));
    return l.length ? l : FRAMES;
  };
  const getFrame = (id) => FRAMES.find((f) => f.id === id) || shownFrames()[0] || FRAMES[0];

  /* =========================================================
     CHỈNH SÁNG & MÀU (sau khi chụp)
     ========================================================= */
  S.adjCache = new Map();
  const isIdentity = (a) => !a.auto && !a.bright && !a.shadow && !a.contrast && !a.sat && !a.warm;
  const lumCache = new WeakMap();

  /** độ sáng trung bình 0..1 của ảnh */
  function meanLum(src) {
    if (lumCache.has(src)) return lumCache.get(src);
    const c = document.createElement('canvas'); c.width = 64; c.height = 36;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(src, 0, 0, 64, 36);
    const d = x.getImageData(0, 0, 64, 36).data;
    let s = 0;
    for (let i = 0; i < d.length; i += 4) s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    const m = s / (d.length / 4) / 255;
    lumCache.set(src, m);
    return m;
  }

  /** bộ lọc SVG gamma: số mũ < 1 làm sáng vùng tối mà không làm cháy vùng sáng */
  function gammaFilter(e) {
    const id = 'fxg' + Math.round(e * 1000);
    if (!document.getElementById(id)) {
      const NS = 'http://www.w3.org/2000/svg';
      const f = document.createElementNS(NS, 'filter');
      f.setAttribute('id', id); f.setAttribute('color-interpolation-filters', 'sRGB');
      const t = document.createElementNS(NS, 'feComponentTransfer');
      for (const ch of ['feFuncR', 'feFuncG', 'feFuncB']) {
        const fn = document.createElementNS(NS, ch);
        fn.setAttribute('type', 'gamma'); fn.setAttribute('amplitude', '1');
        fn.setAttribute('exponent', String(e)); fn.setAttribute('offset', '0');
        t.append(fn);
      }
      f.append(t);
      $('#fxDefs defs').append(f);
    }
    return `url(#${id})`;
  }

  /** áp chỉnh sáng/màu lên 1 ảnh. maxW: giới hạn bề rộng (xem trước), 0 = giữ nguyên độ phân giải (in) */
  function adjustPhoto(src, a, maxW) {
    const k = maxW ? Math.min(1, maxW / src.width) : 1;
    const w = Math.round(src.width * k), h = Math.round(src.height * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    let gain = 1 + (a.bright || 0) / 100;
    if (a.auto) gain *= Math.min(1.7, Math.max(1, 0.47 / Math.max(meanLum(src), 0.05))); // chỉ làm sáng, không làm tối
    const fx = [];
    if (a.shadow > 0) fx.push(gammaFilter(+(1 - a.shadow / 100 * 0.45).toFixed(3)));
    fx.push(`brightness(${gain.toFixed(3)})`, `contrast(${(1 + (a.contrast || 0) / 100).toFixed(3)})`, `saturate(${Math.max(0, 1 + (a.sat || 0) / 100).toFixed(3)})`);
    x.filter = fx.join(' ');
    x.imageSmoothingQuality = 'high';
    x.drawImage(src, 0, 0, w, h);
    x.filter = 'none';
    if (a.warm) {
      x.globalCompositeOperation = 'soft-light';
      x.fillStyle = a.warm > 0 ? `rgba(255,150,40,${a.warm / 100 * 0.55})` : `rgba(40,140,255,${-a.warm / 100 * 0.55})`;
      x.fillRect(0, 0, w, h);
      x.globalCompositeOperation = 'source-over';
    }
    return c;
  }

  /** ảnh đã chọn (đã chỉnh sáng/màu). forPrint = true → độ phân giải gốc */
  function selectedPhotos(forPrint) {
    const a = settings.adj || ADJ_PRESETS.natural;
    return S.selected.map((i) => {
      const src = S.shots[i].src;
      if (isIdentity(a)) return src;
      if (forPrint) return adjustPhoto(src, a, 0);
      const key = i + '|' + JSON.stringify(a);
      if (!S.adjCache.has(key)) {
        if (S.adjCache.size > 80) S.adjCache.clear();
        S.adjCache.set(key, adjustPhoto(src, a, 960));
      }
      return S.adjCache.get(key);
    });
  }

  /** tô sáng nút kiểu ảnh đang dùng */
  function fillAdjustForm() {
    const cur = JSON.stringify(settings.adj);
    $$('[data-preset]').forEach((b) => b.classList.toggle('on', JSON.stringify(ADJ_PRESETS[b.dataset.preset]) === cur));
  }

  let adjTimer;
  function onAdjustChanged(full) {
    saveSettings();
    fillAdjustForm();
    clearTimeout(adjTimer);
    adjTimer = setTimeout(() => { updatePreview(); if (full) renderFrameOptions(); }, full ? 30 : 90);
  }

  function showTab(name) {
    $$('.tab').forEach((t) => t.classList.toggle('on', t.dataset.tab === name));
    $$('.tabpane').forEach((p) => { p.hidden = p.dataset.pane !== name; });
  }

  /* ---------- chỉnh trực tiếp trên camera (nếu webcam hỗ trợ) ---------- */
  const CAM_CTL = [
    ['exposureCompensation', 'Bù sáng camera (exposure)'],
    ['brightness', 'Độ sáng camera'],
    ['contrast', 'Tương phản camera'],
    ['saturation', 'Độ rực màu camera'],
  ];
  function setupCamControls() {
    const box = $('#camCtl');
    box.innerHTML = '';
    const t = S.stream && !S.stream._demo && S.stream.getVideoTracks()[0];
    if (!t || !t.getCapabilities) return;
    let cap = {}, cur = {};
    try { cap = t.getCapabilities(); cur = t.getSettings(); } catch (e) { return; }
    for (const [k, label] of CAM_CTL) {
      const c = cap[k];
      if (!c || c.min === undefined || c.max === undefined || c.min === c.max) continue;
      const wrap = document.createElement('label');
      const out = document.createElement('output');
      const r = document.createElement('input');
      r.type = 'range'; r.min = c.min; r.max = c.max; r.step = c.step || 1;
      r.value = cur[k] !== undefined ? cur[k] : (c.min + c.max) / 2;
      out.textContent = ' ' + (+r.value).toFixed(c.step && c.step < 1 ? 1 : 0);
      wrap.append(label, out, r);
      r.addEventListener('input', () => {
        out.textContent = ' ' + (+r.value).toFixed(c.step && c.step < 1 ? 1 : 0);
        settings.camCtl[k] = +r.value; saveSettings();
        t.applyConstraints({ advanced: [{ [k]: +r.value }] }).catch(() => {});
      });
      box.append(wrap);
    }
    if (box.children.length) {
      const p = document.createElement('p');
      p.className = 'help';
      p.textContent = 'Chỉnh ngay trên webcam → ảnh chụp ra sáng hơn từ gốc (được nhớ cho lần sau).';
      box.append(p);
    }
  }
  function applyCamControls() {
    const t = S.stream && !S.stream._demo && S.stream.getVideoTracks()[0];
    if (!t || !t.getCapabilities) return;
    let cap = {};
    try { cap = t.getCapabilities(); } catch (e) { return; }
    const adv = {};
    for (const [k] of CAM_CTL) {
      const v = settings.camCtl[k];
      if (v !== undefined && cap[k] && v >= cap[k].min && v <= cap[k].max) adv[k] = v;
    }
    if (Object.keys(adv).length) t.applyConstraints({ advanced: [adv] }).catch(() => {});
  }

  /** Hệ số phóng cho bản in: 720 dpi → tờ A5 4195 × 5953 px */
  // điện thoại: in 360 dpi (độ phân giải gốc máy Epson) để xử lý nhanh, không hết bộ nhớ
  const isPhone = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
  const printScale = () => (isPhone() ? Math.min(360, +settings.printDpi || 720) : (+settings.printDpi || 720)) / 254;

  /** điện thoại: toàn màn hình + khoá xoay ngang (phải gọi trong lúc người dùng chạm) */
  /** điện thoại: vào toàn màn hình (cầm dọc hay ngang đều được) */
  function enterLandscape() {
    if (!isPhone() || document.fullscreenElement) return;
    const el = document.documentElement;
    if (el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  }

  /** có trạm in trên laptop không (app được mở từ laptop chạy tools/tram-in.bat) */
  async function detectPrintServer() {
    try {
      const ctl = new AbortController();
      setTimeout(() => ctl.abort(), 2500);
      const r = await fetch('api/status', { cache: 'no-store', signal: ctl.signal });
      const j = r.ok ? await r.json() : null;
      S.printServer = j && j.ok ? j : null;
      if (S.printServer) { // link thư mục OneDrive lưu trên laptop (tools/share-link.txt) → dùng cho mã QR
        const sj = await fetch('api/share', { cache: 'no-store' }).then((x) => x.json()).catch(() => null);
        S.shareUrl = (sj && sj.shareUrl) || '';
        S.gdDefault = (sj && sj.gdUrl) || ''; // link Apps Script mặc định lưu trên laptop (tools/gd-link.txt)
        if (S.gdDefault) gdUpdateStatus();
      }
    } catch (e) { S.printServer = null; }
    $('#printChip').hidden = true; // không hiện dòng máy in trên trang chính
    stationUpdateStatus();
    if (!S.printServer) switchToLocalStation();
  }

  /** Cài đặt → khung "Trạm in": máy in trạm in tự nhận, hoặc hướng dẫn tải trạm in */
  function stationUpdateStatus() {
    const st = $('#stationStatus'), setup = $('#stationSetup');
    if (!st) return;
    const ps = S.printServer;
    if (ps) {
      st.innerHTML = ps.hasPrinter === false
        ? '<b>Trạm in:</b> đang chạy, nhưng <b>chưa thấy máy in</b> — cắm máy in, bật nguồn, đặt làm máy in mặc định của Windows.'
        : `<b>Trạm in:</b> ✓ đang chạy — máy in <b>${escapeHtml(ps.printer || '?')}</b>${ps.paper ? ' · khổ ' + escapeHtml(paperText(ps.paper)) : ''}. Bấm In là in ngay.`;
      setup.hidden = true;
    } else {
      const mobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
      st.innerHTML = mobile
        ? '<b>Trạm in:</b> chưa kết nối. Điện thoại in qua laptop: mở trang Kết nối trên laptop có trạm in rồi quét mã QR.'
        : '<b>Trạm in:</b> chưa cài trên máy này — bấm In sẽ hiện hộp thoại in của trình duyệt.';
      setup.hidden = mobile;
    }
  }

  const paperText = (p) => ({ 'A5 nap ngang (Epson)': 'A5 nạp ngang (Epson)', 'A5 doc': 'A5 nạp dọc, ảnh tự xoay' }[p] || p);

  function escapeHtml(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  /**
   * Mở app từ web (github.io) trên chính laptop có trạm in → tự chuyển sang trạm in (http://localhost:8686)
   * để bấm In là máy Epson in ngay, không hiện hộp thoại in của trình duyệt.
   */
  async function switchToLocalStation() {
    return; // bản Xuân: KHÔNG tự chuyển sang trạm in trên laptop (trạm in đang chạy bản Giáng Sinh)
    if (/^(localhost|127\.|\[::1\])/.test(location.hostname) || location.protocol === 'file:') return;
    try {
      const ctl = new AbortController();
      setTimeout(() => ctl.abort(), 2000);
      const r = await fetch('http://localhost:8686/api/status', { cache: 'no-store', signal: ctl.signal });
      const j = r.ok ? await r.json() : null;
      if (j && j.ok) {
        // giữ cấu hình: link đang mở (?gd=…) hoặc link Google Drive đã lưu trên trang web → trạm in dùng cùng Drive
        const qs = LINK_QS || (gdUrl() ? '?gd=' + encodeURIComponent(gdUrl()) : '');
        location.replace('http://localhost:8686/index.html' + qs);
      }
    } catch (e) { /* laptop này không chạy trạm in → in qua trình duyệt như cũ */ }
  }

  /** Trang A5 tràn viền. hq = true: xử lý ảnh chất lượng in (co giãn nhiều bước, chỉnh màu, làm nét) */
  function buildPages(frameId, photos, scale, n, hq, forPrint, extra) {
    const f = getFrame(frameId);
    const opts = { ...frameOpts(), hq: !!hq, enhance: settings.printEnhance !== false, ...(extra || {}) };
    // bản IN với giấy A5 nạp ngang: dải nằm ngang trải hết chiều rộng tờ, ảnh của khách đứng thẳng
    // (màn hình xem trước vẫn là dải dọc)
    if (forPrint && settings.paperFeed === 'landscape') opts.landscape = true;
    const pages = renderPages(f, photos, opts, scale, n || (photos.length > 4 ? 8 : 4));
    return { pages, size: pages[0] && pages[0].width > pages[0].height ? 'A5 landscape' : 'A5' };
  }

  /** các khung in đúng S.pick ảnh (4 hoặc 8) */
  const fittingFrames = () => shownFrames().filter((f) => frameFits(f, S.pick));

  async function goFrame() {
    if (!S.imagesLoaded) {
      toast('Đang tải khung ảnh…', 3000);
      await FRAME_IMAGES_READY;
      S.imagesLoaded = true;
    }
    if (!FRAMES.some((f) => SHOW_GROUPS.includes(f.group))) {
      toast('Không tải được bộ khung Xuân (thiếu thư mục assets/frames trên web) — đang dùng khung dự phòng.', 7000);
    }
    const list = fittingFrames();
    S.frameId = list.some((f) => f.id === settings.frameId) ? settings.frameId : list[0].id;
    S.frameGroup = getFrame(S.frameId).group || 'all';
    S.copies = Math.max(1, +settings.copies || 1);
    $('#copiesVal').textContent = S.copies;
    updatePrintPrice();
    fillAdjustForm();
    showTab('frames');
    $('#frameNum').value = frameNumber(getFrame(S.frameId)) || '';
    $('#frameNum').classList.remove('bad');
    show('frame');
    renderFrameOptions();
    updatePreview();
  }

  function renderFrameOptions() {
    const all = fittingFrames();
    // nút lọc theo nhóm
    const groups = [...new Set(all.map((f) => f.group || 'other'))];
    if (S.frameGroup !== 'all' && !groups.includes(S.frameGroup)) S.frameGroup = 'all';
    const chips = $('#frameGroups');
    chips.innerHTML = '';
    chips.hidden = groups.length <= 1; // chỉ 1 nhóm thì không cần nút lọc
    for (const g of ['all', ...groups]) {
      const n = g === 'all' ? all.length : all.filter((f) => (f.group || 'other') === g).length;
      const b = document.createElement('button');
      b.className = 'chip' + (S.frameGroup === g ? ' on' : '');
      b.textContent = `${g === 'all' ? 'Tất cả' : (FRAME_GROUPS[g] || g)} (${n})`;
      b.onclick = () => { S.frameGroup = g; renderFrameOptions(); };
      chips.append(b);
    }
    const box = $('#frameList');
    box.innerHTML = '';
    const shown = S.frameGroup === 'all' ? all : all.filter((f) => (f.group || 'other') === S.frameGroup);
    for (const f of shown) {
      const num = frameNumber(f);
      const b = document.createElement('button');
      b.className = 'frame-opt' + (f.id === S.frameId ? ' on' : '');
      b.dataset.id = f.id;
      if (f.thumb) {
        // ảnh thu nhỏ có sẵn (~25 KB) → hiện tức thì, trình duyệt chỉ tải khung đang nhìn thấy
        const im = new Image(); im.src = f.thumb; im.loading = 'lazy'; im.decoding = 'async'; im.alt = f.name; im.className = 'thumb';
        b.append(im);
      } else {
        b.append(renderFrame(f, [], frameOpts(), 220 / PAGE.H, S.pick));
      }
      const badge = document.createElement('b'); badge.className = 'fnum'; badge.textContent = num; b.append(badge);
      const sp = document.createElement('span'); sp.textContent = `${num}. ${f.name}`; b.append(sp);
      b.onclick = () => { selectFrame(f.id); $('#frameNum').value = num; $('#frameNum').classList.remove('bad'); };
      box.append(b);
    }
  }

  /** số thứ tự khung = vị trí trong bảng chọn khung in A4 (catalog.html) */
  const frameNumber = (f) => shownFrames().indexOf(f) + 1;

  function selectFrame(id) {
    S.frameId = id;
    const box = $('#frameList');
    let el = null;
    box.querySelectorAll('.frame-opt').forEach((x) => { const on = x.dataset.id === id; x.classList.toggle('on', on); if (on) el = x; });
    if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    updatePreview();
  }

  /** gõ số khung → chọn ngay */
  function onFrameNumber() {
    const inp = $('#frameNum');
    const n = parseInt(inp.value, 10);
    if (!inp.value) { inp.classList.remove('bad'); return; }
    const f = shownFrames()[n - 1];
    if (!f || !frameFits(f, S.pick)) { inp.classList.add('bad'); return; }
    inp.classList.remove('bad');
    if (S.frameGroup !== 'all' && f.group !== S.frameGroup) { S.frameGroup = 'all'; renderFrameOptions(); }
    selectFrame(f.id);
  }

  /** bàn phím số trên màn hình (màn hình cảm ứng): chạm ô "Nhập số khung" → hiện bảng số */
  let padVal = '';
  function padFrame() {
    const n = parseInt(padVal, 10);
    const f = shownFrames()[n - 1];
    return f && frameFits(f, S.pick) ? f : null;
  }
  function renderNumpad() {
    const f = padFrame();
    const bad = !!padVal && !f;
    $('#numpadShow').textContent = padVal || '–';
    $('#numpadShow').classList.toggle('bad', bad);
    const info = $('#numpadInfo');
    info.classList.toggle('bad', bad);
    info.textContent = !padVal ? 'Xem số trên bảng khung' : f ? `Khung số ${padVal}` : `Không có khung số ${padVal}`;
    const im = $('#numpadThumb');
    if (f && f.thumb) { im.src = f.thumb; im.hidden = false; } else { im.hidden = true; im.removeAttribute('src'); }
    $('#numpad [data-k="ok"]').disabled = !f;
  }
  function openNumpad() {
    padVal = '';
    renderNumpad();
    $('#numpad').hidden = false;
  }
  const closeNumpad = () => { $('#numpad').hidden = true; };
  function numpadKey(k) {
    if (/^\d$/.test(k)) { padVal = (padVal + k).replace(/^0+/, '').slice(0, 2); }
    else if (k === 'del') padVal = padVal.slice(0, -1);
    else if (k === 'close') return closeNumpad();
    else if (k === 'ok') {
      if (!padFrame()) return;
      $('#frameNum').value = padVal;
      onFrameNumber();
      const on = $('#frameList .frame-opt.on');
      if (on) on.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return closeNumpad();
    }
    renderNumpad();
  }

  /** xem trước: chỉ vẽ khung đang chọn, đúng cỡ màn hình */
  let previewSeq = 0;
  async function updatePreview() {
    const seq = ++previewSeq;
    const f = getFrame(S.frameId);
    const p = $('#preview');
    if (f.image && !f.image.img) p.classList.add('loading');
    await loadFrameImage(f);
    if (seq !== previewSeq) return; // đã chọn khung khác trong lúc tải
    if (f.image && !f.image.img) {
      p.classList.remove('loading');
      p.innerHTML = '<button class="ghost">⚠ Không tải được khung — chạm để thử lại</button>';
      p.querySelector('button').onclick = () => updatePreview();
      return;
    }
    // xem trước giống bản in (A5 nằm ngang) hoặc dải dọc — Cài đặt → "Hình xem trước"
    const likePrint = settings.previewOrient !== 'portrait';
    const fit = likePrint && settings.paperFeed === 'landscape'
      ? Math.min((p.clientHeight || 700) / PAGE.W, (p.clientWidth || 900) / PAGE.H)   // trang ngang: cao = W, rộng = H
      : (p.clientHeight || 700) / PAGE.H;
    const scale = Math.min(0.45, Math.max(0.16, fit * (window.devicePixelRatio || 1)));
    // dải dọc: hiện NHÂN ĐÔI (2 dải cạnh nhau) cho người xem dễ nhìn — chỉ trên màn hình, bản in vẫn theo cài đặt in
    const { pages } = buildPages(S.frameId, selectedPhotos(), scale, 0, false, likePrint, likePrint ? null : { singleStrip: false });
    p.classList.remove('loading');
    p.innerHTML = '';
    p.classList.toggle('single', pages.length === 1);
    pages.forEach((c) => p.append(c));
  }

  /* ---------- in ---------- */
  async function printPages(pages, size, copies) {
    // PNG = không nén mất dữ liệu: giữ nguyên từng điểm ảnh cho máy in
    const urls = [];
    for (const c of pages) urls.push(URL.createObjectURL(await toBlob(c, 'image/png')));
    // khổ trang ghi bằng số đo chính xác → trình duyệt in đúng 100%, không tự thu nhỏ
    const mm = size === 'A5 landscape' ? '210mm 148mm' : size === 'A5' ? '148mm 210mm' : size;
    $('#pageStyle').textContent = `@page { size: ${mm}; margin: 0; } html, body { margin: 0 !important; padding: 0 !important; }`;
    const area = $('#printArea');
    area.querySelectorAll('img').forEach((im) => URL.revokeObjectURL(im.src));
    area.innerHTML = '';
    area.dataset.size = size;
    for (let k = 0; k < copies; k++) for (const u of urls) { const im = new Image(); im.src = u; area.append(im); }
    await Promise.all([...area.querySelectorAll('img')].map((im) => im.decode().catch(() => {})));
    await sleep(600); // chờ trình duyệt giải mã xong ảnh lớn rồi mới in
    window.print();
  }

  /** giấy A5 nạp NGANG vào máy in → xoay trang dọc 90° cho khớp tờ giấy (in ngắn hơn → nhanh hơn) */
  function feedPages(pages, size) {
    if (settings.paperFeed !== 'landscape') return { pages, size };
    const out = pages.map((p) => {
      if (p.width > p.height) return p; // đã nằm ngang
      const c = document.createElement('canvas');
      c.width = p.height; c.height = p.width;
      const x = c.getContext('2d');
      x.translate(c.width, 0); x.rotate(Math.PI / 2); // xoay theo chiều kim đồng hồ
      x.drawImage(p, 0, 0);
      return c;
    });
    return { pages: out, size: 'A5 landscape' };
  }

  /** gửi trang in tới trạm in trên laptop → máy in in ngay, không hỏi */
  async function sendToPrintServer(pages, copies) {
    for (let i = 0; i < pages.length; i++) {
      const blob = await toBlob(pages[i], 'image/jpeg', 0.95);
      const r = await fetch(`api/print?copies=${copies}&page=${i + 1}&quality=${settings.printQuality === 'high' ? 'high' : 'std'}`, { method: 'POST', body: blob, headers: { 'Content-Type': 'image/jpeg' } });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error || ('trạm in trả lỗi ' + r.status));
    }
  }

  /** ảnh mã QR (canvas) cho đường link; null nếu chưa có thư viện QR (không có Internet) */
  const qrCache = {};
  function makeQR(text) {
    if (!text || !window.QRCode) return null;
    if (qrCache[text]) return qrCache[text];
    const div = document.createElement('div');
    try {
      new QRCode(div, { text, width: 540, height: 540, colorDark: '#000000', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.L }); // mức L: ít ô hơn → ô to hơn, dễ quét khi in nhỏ
    } catch (e) { console.warn('Không tạo được mã QR', e); return null; }
    const c = div.querySelector('canvas');
    return (qrCache[text] = c || null);
  }

  /** trang xem ảnh của khách: VIEW_BASE#<mã> chỉ hiện đúng ảnh có mã đó (link ngắn → mã QR thưa, dễ quét) */
  const VIEW_BASE = 'https://avphung.github.io/photobooth-lytutrong/v/';

  /** mã ngẫu nhiên 10 chữ/số cho mỗi lần in (gắn vào tên file trên Drive) */
  function photoCode() {
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    const r = crypto.getRandomValues(new Uint8Array(10));
    return Array.from(r, (b) => abc[b % abc.length]).join('');
  }

  /** mã QR + giờ chụp in lên ảnh. Có mã ảnh (Google Drive) → link riêng của ảnh đó; không → link thư mục */
  function printQR(now, code) {
    const url = code ? VIEW_BASE + '#' + code : shareLink();
    if (!settings.qrOnPrint || !url) return null;
    const canvas = makeQR(url);
    if (!canvas) return null;
    const p = (n) => String(n).padStart(2, '0');
    return { canvas, caption: `${p(now.getHours())}:${p(now.getMinutes())} · ${p(now.getDate())}/${p(now.getMonth() + 1)}` };
  }

  /** tên file ảnh xem lại = giờ chụp, giống giờ in cạnh mã QR → khách dễ tìm */
  function viewName(now) {
    const p = (n) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())} ${p(now.getHours())}.${p(now.getMinutes())}.${p(now.getSeconds())}`;
  }

  /* ================= Google Drive (Google Apps Script) =================
     Bạn triển khai 1 lần đoạn mã tools/google-drive-apps-script.gs bằng Gmail của bạn (Web app, ai cũng gửi được).
     Mỗi lần in, trình duyệt gửi ảnh xem lại tới script → script lưu vào thư mục Drive "Anh Photobooth Readathon".
     Người nhận link không cần đăng nhập. Mã QR mở thư mục Drive đó (ai có link đều xem được). */
  const LINK_QS = location.search; // cấu hình trong link lúc mở trang (đọc trước khi xoá khỏi thanh địa chỉ)
  const GD = { folderUrl: '', checked: '' };
  // link nhập trong Cài đặt > link mặc định của trạm in trên laptop (tools/gd-link.txt, không có trong code công khai)
  const gdUrl = () => (settings.gdUrl || '').trim() || S.gdDefault || '';

  async function gdCall(body) {
    const ctl = new AbortController();
    setTimeout(() => ctl.abort(), 60000);
    const r = await fetch(gdUrl(), body
      ? { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, signal: ctl.signal } // text/plain: không cần hỏi trước (CORS)
      : { cache: 'no-store', signal: ctl.signal })
      .catch(() => { throw new Error('không kết nối được Google Drive — kiểm tra Internet, link Apps Script và quyền "Bất kỳ ai"'); });
    const j = await r.json().catch(() => null);
    if (!j) throw new Error('Google Drive không trả lời — kiểm tra link Apps Script và quyền "Anyone"');
    if (!j.ok) throw new Error(j.error || 'Google Drive báo lỗi');
    return j;
  }

  /** link thư mục Drive (dùng cho mã QR khi không nhập link riêng) */
  async function gdFolder() {
    if (!gdUrl()) return '';
    if (GD.checked === gdUrl() && GD.folderUrl) return GD.folderUrl;
    const j = await gdCall();
    GD.folderUrl = j.folderUrl || ''; GD.perPhoto = !!j.perPhoto; GD.checked = gdUrl();
    return GD.folderUrl;
  }

  async function blobToB64(blob) {
    const s = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); });
    return s.slice(s.indexOf(',') + 1);
  }

  // ảnh lưu vào thư mục con mang tên xứ đoàn (để trống → thư mục chính)
  async function gdUpload(blob, name) { await gdCall({ name, data: await blobToB64(blob), folder: (settings.xuDoan || '').trim() }); }

  /** link trong mã QR: link nhập tay > thư mục Google Drive > link lưu trên trạm in */
  const shareLink = () => (settings.shareUrl || '').trim() || GD.folderUrl || S.shareUrl || '';

  /**
   * Link gửi người khác: ?gd=<link Apps Script>[&share=<link thư mục>] → lưu vào cài đặt máy họ.
   * (cấu hình nằm trong link bạn gửi, không nằm trong code công khai trên GitHub)
   */
  function applyLinkConfig() {
    const q = new URLSearchParams(LINK_QS);
    if (!q.has('gd') && !q.has('share')) return;
    if (q.get('gd')) settings.gdUrl = q.get('gd').trim();
    if (q.get('share')) settings.shareUrl = q.get('share').trim();
    settings.qrOnPrint = true;
    saveSettings();
    history.replaceState(null, '', location.pathname); // xoá cấu hình khỏi thanh địa chỉ
    setTimeout(() => toast('✓ Đã nhận cấu hình: ảnh in ra sẽ tự lưu lên Google Drive chung.', 6000), 600);
  }

  /* ================= Mật khẩu (bản online) =================
     Chỉ người được cấp mật khẩu mới chụp được trên trang web công khai.
     Mật khẩu = khoá gửi ảnh của Apps Script (UPLOAD_KEY) — không nằm trong code; Apps Script tự kiểm tra.
     Laptop có trạm in (tools/gd-link.txt) hoặc máy đã mở link ?gd=… thì vào thẳng. */
  const GD_EXEC = 'https://script.google.com/macros/s/AKfycbyaTeNoI8pg5HVnok9PG5UWmkp09YVp6lJUjQvPScGJfSKADyKlV2UwSRP52FBGmwXANw/exec'; // công khai (giống v/index.html)
  S.lockReady = false; // chờ dò trạm in xong mới quyết định có hỏi mật khẩu không
  const needLock = () => S.lockReady && !gdUrl();

  function showLock() {
    let el = $('#lockScreen');
    if (!el) {
      el = document.createElement('div');
      el.id = 'lockScreen';
      el.innerHTML = '<form class="lock-box" autocomplete="off">'
        + '<div class="lock-icon">🔒</div>'
        + '<h2>Photobooth Xuân yêu thương</h2>'
        + '<p>Nhập mật khẩu do người phụ trách cấp để bắt đầu chụp.</p>'
        + '<input id="lockPw" type="password" placeholder="Mật khẩu" autocomplete="off" enterkeyhint="go">'
        + '<label class="lock-show"><input type="checkbox" id="lockShow"> Hiện mật khẩu</label>'
        + '<button type="submit" class="btn primary" id="lockGo">Vào chụp</button>'
        + '<p class="lock-msg" id="lockMsg"></p>'
        + '<a class="lock-help" href="huong-dan.html" target="_blank" rel="noopener">📖 Hướng dẫn sử dụng</a></form>';
      document.body.append(el);
      const pw = el.querySelector('#lockPw');
      pw.addEventListener('keydown', (e) => e.stopPropagation()); // không để phím tắt của app (1, 2, Enter…) bắt mất
      el.querySelector('#lockShow').addEventListener('change', (e) => { pw.type = e.target.checked ? 'text' : 'password'; });
      el.querySelector('form').addEventListener('submit', (e) => { e.preventDefault(); tryUnlock(); });
    }
    el.hidden = false;
    setTimeout(() => $('#lockPw').focus(), 50);
  }

  async function tryUnlock() {
    const pw = $('#lockPw').value.trim(), msg = $('#lockMsg'), btn = $('#lockGo');
    if (!pw) { msg.textContent = 'Chưa nhập mật khẩu.'; return; }
    btn.disabled = true; msg.textContent = 'Đang kiểm tra…';
    const ask = async (url) => { const r = await fetch(url, { cache: 'no-store' }); return { url, j: await r.json().catch(() => null) }; };
    try {
      // 1) mật khẩu đơn vị (tạo trong trang admin) → 2) khoá quản trị
      let res = await ask(GD_EXEC + '?u=' + encodeURIComponent(pw));
      if (!(res.j && res.j.ok)) res = await ask(GD_EXEC + '?k=' + encodeURIComponent(pw));
      const j = res.j;
      if (j && j.ok) {
        settings.gdUrl = res.url; settings.qrOnPrint = true;
        if (j.unit) settings.xuDoan = j.unit; // tên đơn vị in trên khung + thư mục ảnh
        saveSettings(); refreshHome();
        GD.folderUrl = j.folderUrl || ''; GD.perPhoto = !!j.perPhoto; GD.checked = res.url;
        $('#lockScreen').hidden = true; $('#lockPw').value = ''; msg.textContent = '';
        toast('✓ ' + (j.unit ? 'Xin chào ' + j.unit + '! ' : 'Mật khẩu đúng. ') + 'Máy đã nhớ mật khẩu, ảnh in ra tự lưu lên Google Drive.', 5000);
        gdUpdateStatus();
      } else msg.textContent = j ? (j.error === 'chuong trinh da ket thuc' ? '✗ Chương trình đã kết thúc.' : '✗ Sai mật khẩu (hoặc đơn vị đã bị khoá). Hỏi lại người phụ trách nhé.') : '✗ Không kiểm tra được — xem lại kết nối Internet.';
    } catch (e) { msg.textContent = '✗ Không kết nối được — xem lại Internet rồi thử lại.'; }
    finally { btn.disabled = false; }
  }

  /** mở app: mật khẩu đơn vị đã lưu còn hiệu lực không (quản trị có thể khoá đơn vị / kết thúc chương trình) */
  async function checkSavedUnit() {
    const saved = (settings.gdUrl || '').trim();
    if (!/[?&]u=/.test(saved)) return;
    try {
      const r = await fetch(saved, { cache: 'no-store' });
      const j = await r.json().catch(() => null);
      if (j && !j.ok && j.locked) lockAgain(j.error === 'chuong trinh da ket thuc' ? 'Chương trình đã kết thúc. Cảm ơn bạn!' : 'Đơn vị của bạn đã bị khoá. Liên hệ người phụ trách.');
      else if (j && j.ok && j.unit && j.unit !== settings.xuDoan) { settings.xuDoan = j.unit; saveSettings(); refreshHome(); }
    } catch (e) { /* mất mạng: cứ cho chụp, lúc gửi ảnh sẽ kiểm tra lại */ }
  }

  function lockAgain(text) {
    settings.gdUrl = ''; saveSettings();
    GD.checked = ''; GD.folderUrl = '';
    S.lockReady = true;
    if (!gdUrl()) { showLock(); $('#lockMsg').textContent = text; }
  }

  function shareSetupLink() {
    const u = new URL('https://avphung.github.io/photobooth-lytutrong/');
    u.searchParams.set('gd', gdUrl());
    if ((settings.shareUrl || '').trim()) u.searchParams.set('share', settings.shareUrl.trim());
    return u.href;
  }

  async function gdUpdateStatus() {
    const el = $('#gdStatus');
    if (!el) return;
    if (!gdUrl()) { el.textContent = 'Chưa nhập link Apps Script — ảnh xem lại chỉ lưu trên laptop (trạm in).'; return; }
    el.textContent = 'Đang kiểm tra kết nối Google Drive…';
    try {
      const f = await gdFolder();
      el.textContent = GD.perPhoto
        ? '✓ Kết nối được' + ((settings.gdUrl || '').trim() ? '' : ' (link mặc định của trạm in trên laptop)') + '. Mỗi khách quét mã QR chỉ thấy ảnh của mình. Ảnh lưu vào thư mục con theo tên xứ đoàn'
          + ((settings.xuDoan || '').trim() ? ' "' + settings.xuDoan.trim() + '"' : ' (chưa nhập tên → thư mục chính)') + '.' + (f ? ' Thư mục (chỉ bạn xem): ' + f : '')
        : '⚠ Kết nối được nhưng Apps Script là bản cũ (khách quét mã sẽ không mở được ảnh) — dán lại code tools/google-drive-apps-script.gs và triển khai bản mới. Thư mục: ' + f;
    }
    catch (e) { el.textContent = '✗ ' + e.message; }
  }
  /** bản xem lại dựng đứng, nhẹ (2400 px) từ trang in */
  async function viewBlob(page, long = 2400) {
    const land = page.width > page.height;
    const k = Math.min(1, long / Math.max(page.width, page.height));
    const c = document.createElement('canvas');
    c.width = Math.round((land ? page.height : page.width) * k);
    c.height = Math.round((land ? page.width : page.height) * k);
    const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    if (land) { x.translate(c.width, 0); x.rotate(Math.PI / 2); } // tờ nạp ngang → xoay lại cho người trong ảnh đứng thẳng
    x.drawImage(page, 0, 0, page.width * k, page.height * k);
    return toBlob(c, 'image/jpeg', 0.9);
  }

  /**
   * Lưu bản xem lại (khách quét mã QR): có link Apps Script → đưa thẳng lên Google Drive;
   * nếu không, có trạm in → trạm in lưu vào thư mục trên laptop.
   */
  async function saveViewCopy(page, name, ready) {
    const blob = ready || await viewBlob(page);
    if (gdUrl()) { await gdUpload(blob, name); return; }
    if (!S.printServer) throw new Error('chưa cài đặt Google Drive (Cài đặt → link Apps Script)');
    const r = await fetch('api/save-view?name=' + encodeURIComponent(name), { method: 'POST', body: blob, headers: { 'Content-Type': 'image/jpeg' } });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error(j.error || ('trạm in trả lỗi ' + r.status));
  }

  async function doPrint() {
    if (S.busy) return;
    S.busy = true; $('#btnPrint').disabled = true;
    try {
      const fr = getFrame(S.frameId);
      await loadFrameImage(fr);
      if (fr.image && !fr.image.img) { toast('Không tải được khung — kiểm tra mạng rồi bấm In lại.', 6000); return; }
      show('done');
      $('#doneMsg').textContent = 'Đang xử lý ảnh chất lượng cao, vui lòng chờ…';
      await sleep(120); // cho màn hình kịp hiện trước khi xử lý nặng
      const now = new Date();
      const code = gdUrl() ? photoCode() : ''; // Google Drive: mỗi khách 1 link riêng, chỉ thấy ảnh của mình
      const qr = printQR(now, code);
      const built = buildPages(S.frameId, selectedPhotos(true), printScale(), 0, true, true, qr ? { qr } : null);
      const view = await viewBlob(built.pages[0]); // ảnh dựng đứng có mã QR: hiện ở màn hình cuối + lưu lên Drive
      showDonePhoto(view);
      $('#doneMsg').textContent = 'Đang gửi ảnh tới máy in…';
      await sleep(50);
      if (settings.autoSave) await saveOutputs(built.pages).catch((e) => toast('Không lưu được ảnh: ' + e.message));
      const { pages, size } = feedPages(built.pages, built.size); // khung không phải dải → xoay cho khớp giấy ngang
      if (S.printServer) {
        try {
          await sendToPrintServer(pages, S.copies);
          $('#doneMsg').textContent = '✓ Đã gửi tới máy in — nhận ảnh ở máy in nhé!';
        } catch (e) {
          toast('Không gửi được tới trạm in (' + e.message + ') — in bằng trình duyệt.', 6000);
          await printPages(pages, size, S.copies);
        }
      } else {
        await printPages(pages, size, S.copies);
      }
      // bản xem lại qua mã QR → Google Drive / trạm in (không chặn việc in)
      if (qr) uploadView(built.pages[0], now, code, view);
      startDoneCountdown();
    } catch (e) {
      console.error(e); toast('Lỗi khi in: ' + e.message, 6000);
    } finally {
      S.busy = false; $('#btnPrint').disabled = false;
    }
  }

  /** bản xem lại → Google Drive (để mã QR mở được ảnh); không chặn màn hình */
  function uploadView(page, now, code, blob) {
    return saveViewCopy(page, viewName(now) + (code ? ' ' + code : ''), blob).catch((e) => {
      toast('Không lưu được ảnh xem lại: ' + e.message, 6000);
      if (/mat khau/.test(e.message)) checkSavedUnit(); // đơn vị vừa bị khoá → hiện lại màn hình mật khẩu
    });
  }

  /** màn hình cuối: hiện tấm ảnh vừa làm (có mã QR) dưới lời chúc Giáng Sinh */
  function showDonePhoto(blob) {
    const img = $('#donePhoto');
    if (!img) return;
    if (img.dataset.url) URL.revokeObjectURL(img.dataset.url);
    const box = img.closest('.done-inner');
    if (!blob) { img.hidden = true; img.removeAttribute('src'); img.dataset.url = ''; box.classList.remove('with-photo'); return; }
    img.dataset.url = URL.createObjectURL(blob);
    img.src = img.dataset.url;
    img.hidden = false; box.classList.add('with-photo');
  }

  /**
   * Tải ảnh về máy: giống hệt tấm in (2 dải + mã QR + giờ chụp), dựng đứng.
   * Ảnh cũng được gửi lên Google Drive để mã QR trên ảnh mở được. Sau đó hiện lời chúc + tấm ảnh.
   */
  async function doDownload() {
    if (S.busy) return;
    S.busy = true; $('#btnDownload').disabled = true;
    try {
      const fr = getFrame(S.frameId);
      await loadFrameImage(fr);
      if (fr.image && !fr.image.img) { toast('Không tải được khung — kiểm tra mạng rồi thử lại.', 6000); return; }
      show('done');
      $('#doneMsg').textContent = 'Đang xử lý ảnh chất lượng cao, vui lòng chờ…';
      await sleep(120);
      const now = new Date();
      const code = gdUrl() ? photoCode() : '';
      const qr = printQR(now, code);
      const built = buildPages(S.frameId, selectedPhotos(true), printScale(), 0, true, true, qr ? { qr } : null);
      const view = await viewBlob(built.pages[0]);              // bản xem lại (Drive) như khi in
      const file = await viewBlob(built.pages[0], 4200);        // bản tải về: nét hơn
      showDonePhoto(view);
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url; a.download = `Photobooth Giang Sinh ${viewName(now)}.jpg`;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 8000);
      $('#doneMsg').textContent = '✓ Đã tải ảnh về máy' + (qr ? ' — quét mã QR trên ảnh để mở lại ảnh bất cứ lúc nào.' : '.');
      if (qr) uploadView(built.pages[0], now, code, view);
      if (settings.autoSave) saveOutputs(built.pages).catch((e) => toast('Không lưu được ảnh: ' + e.message));
      startDoneCountdown();
    } catch (e) {
      console.error(e); toast('Lỗi khi tải ảnh: ' + e.message, 6000);
      if (S.screen === 'done') show('frame'); // quay lại màn hình chọn khung để thử lại
    } finally {
      S.busy = false; $('#btnDownload').disabled = false;
    }
  }

  async function writeFile(dir, name, blob) {
    const fh = await dir.getFileHandle(name, { create: true });
    const w = await fh.createWritable();
    await w.write(blob); await w.close();
  }

  async function saveOutputs(pages) {
    const dir = await ensureDir('outDir', 'readwrite', false);
    if (!dir) {
      // ảnh đã lưu lên Google Drive / trạm in → không làm phiền; còn lại chỉ nhắc 1 lần
      if (!gdUrl() && !S.printServer && !S.warnedNoDir) { S.warnedNoDir = true; toast('Chưa chọn thư mục lưu ảnh trên máy (Cài đặt → Máy in & lưu ảnh).'); }
      return;
    }
    const st = stamp();
    for (let i = 0; i < pages.length; i++) await writeFile(dir, `${st}_khung${pages.length > 1 ? '-' + (i + 1) : ''}.jpg`, await toBlob(pages[i], 'image/jpeg', 0.95));
    if (settings.saveRaw) {
      for (let i = 0; i < S.shots.length; i++) await writeFile(dir, `${st}_goc-${String(i + 1).padStart(2, '0')}.jpg`, await toBlob(S.shots[i].src, 'image/jpeg', 0.95));
    }
  }

  function startDoneCountdown() {
    clearInterval(S.doneTimer);
    let n = Math.max(5, +settings.idleSeconds || 20);
    const btn = $('#btnDoneHome');
    const upd = () => { btn.textContent = `Về màn hình chính (${n})`; };
    upd();
    S.doneTimer = setInterval(() => { n--; upd(); if (n <= 0) goHome(); }, 1000);
  }

  /* ---------- hiệu ứng rơi: khách chọn ở trang chính, xong lượt thì về mặc định ---------- */
  const fxMode = () => S.fx || settings.fallFx || 'mix';
  function renderFxPick() {
    const box = $('#fxPick');
    if (!box || !window.FallFx) return;
    box.innerHTML = '<span class="fx-title">Hiệu ứng khi chụp</span>';
    const cur = fxMode();
    FallFx.MODES.forEach((m) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'fx-btn' + (m.id === cur ? ' on' : '');
      b.innerHTML = `<span>${m.icon}</span> ${m.label}`;
      b.onclick = (e) => { e.stopPropagation(); S.fx = m.id; renderFxPick(); };
      box.append(b);
    });
  }

  function goHome() {
    if (S.screen === 'done' || S.screen === 'settings') { S.fx = null; renderFxPick(); } // khách mới → hiệu ứng mặc định
    S.abort = true;
    clearInterval(S.doneTimer);
    $('#countdown').textContent = '';
    $('#btnDoneHome').textContent = 'Về màn hình chính';
    if (S.screen === 'settings') { saveSettings(); refreshHome(); }
    show('home');
  }

  /* =========================================================
     THƯ MỤC (File System Access API)
     ========================================================= */
  async function pickDir(key, mode) {
    if (!window.showDirectoryPicker) { toast('Trình duyệt không hỗ trợ chọn thư mục — hãy dùng Chrome hoặc Edge.'); return; }
    try {
      const h = await window.showDirectoryPicker({ id: key, mode });
      S.dir[key] = h; await idb.set(key, h); updateDirLabels();
    } catch (e) { if (e.name !== 'AbortError') toast(e.message); }
  }

  async function ensureDir(key, mode, ask) {
    let h = S.dir[key] || (await idb.get(key));
    if (!h) return null;
    try {
      let p = await h.queryPermission({ mode });
      if (p !== 'granted' && ask) p = await h.requestPermission({ mode });
      if (p !== 'granted') return null;
      S.dir[key] = h; return h;
    } catch (e) { return null; }
  }

  async function updateDirLabels() {
    for (const [key, el] of [['dccDir', '#dccDirLabel'], ['outDir', '#outDirLabel']]) {
      const h = S.dir[key] || (await idb.get(key));
      $(el).textContent = h ? '📁 ' + h.name : 'chưa chọn';
    }
  }

  /* =========================================================
     CÀI ĐẶT
     ========================================================= */
  function fillSettingsForm() {
    $$('[data-k]').forEach((el) => {
      const v = settings[el.dataset.k];
      if (el.type === 'checkbox') el.checked = !!v; else el.value = v;
    });
  }

  /** xem trước khung mặc định (lượt 4 ảnh và lượt 8 ảnh) */
  async function renderSettingsFrames() {
    const box = $('#setFrames');
    const f = getFrame(settings.frameId);
    await loadFrameImage(f);
    box.innerHTML = '';
    for (const n of [4, 8]) if (frameFits(f, n)) renderPages(f, [], frameOpts(), 300 / PAGE.H, n).forEach((c) => box.append(c));
  }

  /** danh sách khung mặc định, chia nhóm */
  function fillFrameSelect() {
    const fd = $('#frameDefault');
    fd.innerHTML = '';
    const groups = {};
    for (const f of shownFrames()) (groups[f.group || 'other'] = groups[f.group || 'other'] || []).push(f);
    for (const [g, list] of Object.entries(groups)) {
      const og = document.createElement('optgroup');
      og.label = FRAME_GROUPS[g] || g;
      list.forEach((f) => og.append(new Option(f.name + (frameFits(f, 8) ? '' : ' (chỉ lượt 4 ảnh)'), f.id)));
      fd.append(og);
    }
    const list = shownFrames();
    if (list.length && !list.some((f) => f.id === settings.frameId)) { settings.frameId = list[0].id; saveSettings(); }
    fd.value = settings.frameId;
  }

  function refreshHome() {
    const t = [settings.eventName, settings.eventDate].filter(Boolean).join(' · ');
    $('#homeEvent').textContent = t;
    const hx = $('#homeXuDoan');
    if (hx && document.activeElement !== hx) hx.value = settings.xuDoan || '';
    $$('.js-year').forEach((el) => { el.textContent = new Date().getFullYear(); });
    $$('[data-price]').forEach((el) => { el.textContent = money(settings['price' + el.dataset.price]); });
  }

  /** nút In: không hiện giá (giá chỉ hiện ở trang chính) */
  function updatePrintPrice() {
    $('#btnPrint').textContent = '🖨 In ảnh';
  }

  function onSettingChange(e) {
    const el = e.target, k = el.dataset.k;
    if (!k) return;
    settings[k] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? +el.value : el.value;
    saveSettings();
    if (k === 'camId' || k === 'res') startCamera();
    if (['captureMode', 'liveSource', 'mirrorLive', 'dccUrl'].includes(k)) { S.liveAlive = false; applyLiveMode(); }
    if (k === 'eventName' || k === 'eventDate' || k === 'xuDoan') { renderSettingsFrames(); refreshHome(); }
    if (k === 'frameId') renderSettingsFrames();
    if (k === 'fallFx') { S.fx = null; renderFxPick(); }
    if (k === 'price4' || k === 'price8') refreshHome();
    if (k === 'music' || k === 'sfx' || k === 'musicVol') { applySound(); updateMusicBtn(); }
    if (k === 'gdUrl') { GD.folderUrl = ''; GD.checked = ''; gdUpdateStatus(); }
  }

  function openSettings() {
    S.abort = true;
    clearInterval(S.doneTimer);
    fillSettingsForm();
    renderSettingsFrames();
    updateDirLabels();
    listCameras();
    show('settings');
    gdUpdateStatus().catch(() => {});
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => toast('Không bật được toàn màn hình — nhấn F11.'));
  }

  /* =========================================================
     KHỞI ĐỘNG
     ========================================================= */
  function bind() {
    $$('.choice').forEach((b) => b.addEventListener('click', () => { enterLandscape(); startSession(+b.dataset.shots); }));
    document.addEventListener('pointerdown', () => { if (!document.fullscreenElement) enterLandscape(); }, { passive: true });
    document.addEventListener('click', (e) => {
      const a = e.target.closest('[data-action]');
      if (!a) return;
      if (a.dataset.action === 'home') goHome();
      if (a.dataset.action === 'retake') startSession(S.shotTotal);
    });
    $('#btnSelectNext').onclick = goFrame;
    $('#btnAutoPick').onclick = autoPick;
    $('#btnBackSelect').onclick = () => { show('select'); renderSelect(); };
    $('#btnPrint').onclick = doPrint;
    $('#btnDownload').onclick = doDownload;
    $('#copiesMinus').onclick = () => { S.copies = Math.max(1, S.copies - 1); $('#copiesVal').textContent = S.copies; updatePrintPrice(); };
    $('#copiesPlus').onclick = () => { S.copies = Math.min(10, S.copies + 1); $('#copiesVal').textContent = S.copies; updatePrintPrice(); };

    // chỉnh sáng & màu
    $$('.tab').forEach((t) => { t.onclick = () => showTab(t.dataset.tab); });
    $$('[data-preset]').forEach((b) => { b.onclick = () => { settings.adj = { ...ADJ_PRESETS[b.dataset.preset] }; onAdjustChanged(true); }; });
    $('#frameNum').addEventListener('input', onFrameNumber);
    $('#frameNum').max = 99;
    $('#frameNum').addEventListener('click', (e) => { e.preventDefault(); $('#frameNum').blur(); openNumpad(); });
    $('#numpad').addEventListener('click', (e) => {
      if (e.target.id === 'numpad') return closeNumpad(); // chạm ra ngoài → đóng
      const b = e.target.closest('[data-k]');
      if (b && !b.disabled) numpadKey(b.dataset.k);
    });

    // số phiên bản + lịch sử cập nhật
    $('#appVersion').textContent = window.APP_VERSION || '?';
    $('#btnVersion').onclick = () => {
      const box = $('#changelogList');
      box.innerHTML = '';
      for (const r of (window.CHANGELOG || [])) {
        const sec = document.createElement('section');
        const h = document.createElement('h3'); h.textContent = `Phiên bản ${r.v} — ${r.date}`;
        const ul = document.createElement('ul');
        r.items.forEach((t) => { const li = document.createElement('li'); li.textContent = t; ul.append(li); });
        sec.append(h, ul); box.append(sec);
      }
      $('#changelog').hidden = false;
    };
    $('#btnCloseLog').onclick = () => { $('#changelog').hidden = true; };
    $('#changelog').addEventListener('click', (e) => { if (e.target.id === 'changelog') $('#changelog').hidden = true; });

    $('#btnSettings').onclick = openSettings;
    $('#btnFullscreen').onclick = toggleFullscreen;
    // nhạc nền: nút loa góc trên
    applySound(); updateMusicBtn();
    $('#btnMusic').onclick = () => {
      settings.music = !settings.music; saveSettings(); applySound(); updateMusicBtn();
      const cb = document.querySelector('[data-k="music"]'); if (cb) cb.checked = settings.music;
    };
    // tiếng bấm cho mọi nút (mỗi loại nút một tiếng)
    document.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('button, .frame-opt, input[type="checkbox"], select');
      if (!b || b.disabled) return;
      if (b.closest('#selectGrid') || b.id === 'btnMusic') return;          // ảnh chọn: có tiếng riêng
      if (b.closest('#numpad')) return sfx(b.dataset.k === 'ok' ? 'select' : b.dataset.k === 'close' ? 'back' : 'key');
      if (b.dataset.shots) return sfx('start');
      if (b.classList.contains('frame-opt')) return sfx('select');
      if (b.id === 'btnPrint') return sfx('select');
      if (/Huỷ|Chọn lại|Kết thúc|Đóng|Về|←/.test(b.textContent)) return sfx('back');
      sfx('click');
    }, true);
    $('#btnFullscreen2').onclick = toggleFullscreen;
    $('#screen-settings').addEventListener('change', onSettingChange);
    // ô tên xứ đoàn ở trang chính: lưu ngay khi gõ, Enter để xong
    // bản Xuân: đã bỏ ô "Lớp" ở trang chính, tên lớp nhập trong Cài đặt
    const hx = $('#homeXuDoan');
    if (hx) {
      hx.addEventListener('input', () => { settings.xuDoan = hx.value; saveSettings(); });
      hx.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') hx.blur(); });
      hx.addEventListener('blur', () => { settings.xuDoan = hx.value.trim(); hx.value = settings.xuDoan; saveSettings(); });
    }
    $('#btnRefreshCams').onclick = async () => { await listCameras(); toast('Đã quét lại thiết bị.'); };
    $('#btnDccDir').onclick = () => pickDir('dccDir', 'read');
    $('#btnOutDir').onclick = () => pickDir('outDir', 'readwrite');
    $('#btnTestShot').onclick = async () => {
      try {
        toast('Đang chụp thử…');
        const c = await captureDcc();
        toast(`Chụp thử thành công: ${c.width}×${c.height}px`);
      } catch (e) { toast('Chụp thử thất bại: ' + e.message, 6000); }
    };
    $('#btnGdShare').onclick = async () => {
      if (!gdUrl()) { toast('Dán link Apps Script (Google Drive) trước đã.', 4000); return; }
      const link = shareSetupLink();
      const box = $('#gdShareLink'); box.hidden = false; box.value = link; box.select();
      try { await navigator.clipboard.writeText(link); toast('✓ Đã chép link — dán gửi cho người chụp (Zalo, email…).', 5000); }
      catch (e) { toast('Bấm vào ô link bên dưới, Ctrl+C để chép.', 5000); }
    };
    $('#btnGdTest').onclick = async () => {
      if (!gdUrl()) { toast('Dán link Apps Script (Google Drive) trước đã.', 4000); return; }
      try {
        toast('Đang gửi ảnh thử…', 3000);
        const c = document.createElement('canvas'); c.width = 600; c.height = 400;
        const x = c.getContext('2d'); x.fillStyle = '#1f2a44'; x.fillRect(0, 0, 600, 400);
        x.fillStyle = '#fff'; x.font = '700 36px sans-serif'; x.textAlign = 'center';
        x.fillText('Ảnh thử photobooth', 300, 190); x.font = '24px sans-serif'; x.fillText(new Date().toLocaleString('vi-VN'), 300, 240);
        await gdUpload(await toBlob(c, 'image/jpeg', 0.9), 'ANH THU ' + viewName(new Date()));
        toast('✓ Đã gửi ảnh thử lên Google Drive — mở thư mục để xem (có thể xoá ảnh thử).', 6000);
      } catch (e) { toast('Gửi thử lỗi: ' + e.message, 7000); }
      gdUpdateStatus();
    };
    $('#btnOpenPrints').onclick = async () => {
      if (!S.printServer) { // đang mở bản web (github.io): thư mục ảnh đã in nằm trên laptop chạy trạm in
        toast('Nút này chỉ dùng được trên trạm in. Trên laptop có máy in, mở http://localhost:8686 (hoặc chạy tools/tram-in.bat).', 7000);
        return;
      }
      try {
        const r = await fetch('api/open-prints', { method: 'POST', cache: 'no-store' });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.ok) toast(`📁 Đã mở thư mục prints trên laptop (${j.count} ảnh đã in).`);
        else toast('Không mở được thư mục: ' + (j.error || r.status), 5000);
      } catch (e) {
        toast('Chưa có trạm in: hãy mở app từ trạm in (tools/tram-in.bat) trên laptop.', 5000);
      }
    };
    $('#btnTestPrint').onclick = async () => {
      await loadFrameImage(getFrame(settings.frameId));
      const b0 = buildPages(settings.frameId, [], printScale(), 4, false, true);
      const { pages, size } = feedPages(b0.pages, b0.size);
      if (S.printServer) {
        try { await sendToPrintServer(pages, 1); toast('✓ Đã gửi bản in thử tới máy in.'); return; }
        catch (e) { toast('Trạm in lỗi: ' + e.message, 6000); }
      }
      printPages(pages, size, 1);
    };

    document.addEventListener('keydown', (e) => {
      if (!$('#numpad').hidden) { // bàn phím số đang mở: phím thật cũng gõ được
        const k = /^\d$/.test(e.key) ? e.key : e.key === 'Backspace' ? 'del' : e.key === 'Enter' ? 'ok' : e.key === 'Escape' ? 'close' : null;
        if (k) { e.preventDefault(); numpadKey(k); }
        return;
      }
      if (e.target.matches('input, select, textarea')) return;
      if (e.ctrlKey && e.key === ','){ e.preventDefault(); openSettings(); return; }
      if (e.key === 'Escape') { goHome(); return; }
      if (S.screen === 'home' && e.key === '1') startSession(4);
      if (S.screen === 'select' && e.key === 'Enter' && !$('#btnSelectNext').disabled) goFrame();
      if (S.screen === 'frame' && /^\d$/.test(e.key)) { // gõ số trên bàn phím → chọn khung
        e.preventDefault();
        showTab('frames');
        const inp = $('#frameNum');
        inp.focus(); inp.value = e.key; onFrameNumber();
      }
    });
    window.addEventListener('afterprint', () => {
      if (S.screen === 'done') $('#doneMsg').textContent = 'Đã gửi lệnh in — nhận ảnh ở máy in nhé!';
    });
    if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
      navigator.mediaDevices.addEventListener('devicechange', onDeviceChange);
    }
    $('#btnCamSwitch').onclick = nextCamera;
    document.addEventListener('keydown', (e) => {
      if (e.target.matches('input, select, textarea')) return;
      if ((e.key === 'c' || e.key === 'C') && !e.ctrlKey && (S.screen === 'home' || S.screen === 'settings')) nextCamera();
    });
  }

  async function init() {
    applyLinkConfig(); // mở từ link gửi người khác (?od=…&share=…)
    // chọn khung mặc định
    fillFrameSelect();
    detectPrintServer().then(() => { S.lockReady = true; if (needLock()) showLock(); else checkSavedUnit(); });
    if (gdUrl()) setTimeout(() => gdFolder().catch(() => {}), 500); // lấy sẵn link thư mục Drive cho mã QR
    // khung PNG tải ngầm; xong thì cập nhật danh sách khung
    FRAME_IMAGES_READY.then(() => { S.imagesLoaded = true; fillFrameSelect(); if (S.screen === 'settings') renderSettingsFrames(); });

    bind();
    applyLiveMode();
    if (window.FallFx) { // bản Xuân: hiệu ứng rơi nhẹ (hoa, tim, lì xì…) — khách tự chọn ở trang chính
      FallFx.init({
        mode: fxMode,
        enabled: () => (S.screen === 'shoot' || S.screen === 'home') && !document.body.classList.contains('live-dcc') && settings.captureMode !== 'dcc',
        getVideo: () => $('#live'),
        isMirrored: () => !!settings.mirrorLive,
        photoMirrored: () => !!settings.mirrorPhoto,
      });
      renderFxPick();
    }
    if (false && window.BookLens) { // bản Xuân: tắt hẳn hiệu ứng đồ chơi
      BookLens.init({
        enabled: () => settings.arBook !== false && !document.body.classList.contains('live-dcc') && !(S.stream && S.stream._demo),
        getVideo: () => (S.screen === 'shoot' ? $('#live') : S.screen === 'home' ? $('#homeLive') : null),
        isMirrored: () => !!settings.mirrorLive,
      });
    }
    refreshHome();

    // tải font trước khi vẽ khung (bỏ qua nếu offline)
    try {
      await Promise.race([Promise.all(FRAME_FONTS.map((f) => document.fonts.load(f, 'Mỗi trang sách ẢNH'))), sleep(1500)]);
    } catch (e) { /* dùng font dự phòng */ }
    await FRAMES_READY; // logo LSTS

    if (settings.camId === 'demo') settings.camId = ''; // có camera thật thì ưu tiên camera thật
    if (settings.camId || isPhone()) {
      // đã biết camera (hoặc điện thoại): mở thẳng 1 lần → nhanh hơn
      await startCamera();
      await listCameras();
    } else {
      // lần đầu trên máy tính: xin quyền 1 lần để đọc tên thiết bị (nhận ra Canon / Logitech / camera laptop)
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        try {
          const tmp = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          tmp.getTracks().forEach((t) => t.stop());
        } catch (e) { /* không có camera / chưa cho phép — startCamera sẽ báo lỗi cụ thể */ }
      }
      await listCameras();
      await startCamera();
    }
    updateDirLabels();
  }

  init();
})();
