/* =========================================================
   ÂM THANH: nhạc nền vui tươi + tiếng bấm nút
   Tất cả được tạo trực tiếp bằng Web Audio (không cần file nhạc, không lo bản quyền).
   Trình duyệt chỉ cho phát tiếng sau lần chạm/bấm đầu tiên → nhạc tự bật ở lần bấm đầu.
   ========================================================= */
(function () {
  let ctx = null, master = null, musicBus = null, sfxBus = null, meter = null;
  let opts = { music: true, sfx: true, musicVol: 0.5 };

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
      // nén nhẹ để tiếng không bị vỡ trên loa laptop
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 3; comp.connect(master);
      meter = ctx.createAnalyser(); meter.fftSize = 2048; master.connect(meter); // đo mức tiếng (kiểm tra)
      musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(comp);
      sfxBus = ctx.createGain(); sfxBus.gain.value = 0.7; sfxBus.connect(comp);
    } catch (e) { ctx = null; }
    return ctx;
  }

  /* ---------- nhạc cụ tổng hợp ---------- */
  function note(bus, freq, t, dur, { type = 'triangle', vol = 0.2, attack = 0.005, release = 0.25, detune = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq; o.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + release);
    o.connect(g).connect(bus);
    o.start(t); o.stop(t + dur + release + 0.05);
  }
  function noise(bus, t, dur, vol, hp = 6000) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = buf; f.type = 'highpass'; f.frequency.value = hp; g.gain.value = vol;
    s.connect(f).connect(g).connect(bus); s.start(t);
  }
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12); // số nốt MIDI → tần số

  /* ---------- bản nhạc nền (tự sáng tác, vòng lặp 8 ô nhịp, ~112 BPM) ---------- */
  const BPM = 112, STEP = 60 / BPM / 2;            // nốt móc đơn
  // vòng hợp âm: C – G – Am – F – C – Em – F – G
  const CHORDS = [[48, 52, 55], [43, 47, 50], [45, 48, 52], [41, 45, 48], [48, 52, 55], [40, 43, 47], [41, 45, 48], [43, 47, 50]];
  // giai điệu (MIDI, 0 = nghỉ), 8 móc đơn mỗi ô nhịp
  const MELODY = [
    [72, 0, 76, 79, 77, 76, 74, 0], [74, 0, 71, 74, 79, 0, 77, 76],
    [76, 0, 72, 76, 81, 79, 76, 0], [77, 76, 74, 72, 69, 0, 72, 0],
    [72, 0, 76, 79, 84, 0, 83, 81], [79, 0, 76, 79, 83, 81, 79, 0],
    [77, 0, 81, 77, 76, 74, 72, 74], [74, 76, 77, 79, 0, 74, 71, 0],
  ];
  let playing = false, nextT = 0, step = 0, timer = null;

  function scheduleStep(i, t) {
    const bar = Math.floor(i / 8) % 8, s = i % 8, ch = CHORDS[bar];
    // bass: nốt gốc phách 1 & 3, nảy quãng 8 ở phách 2 & 4
    if (s % 2 === 0) note(musicBus, hz(ch[0] - 12 + (s % 4 === 2 ? 12 : 0)), t, STEP * 0.9, { type: 'sine', vol: 0.32, release: 0.08 });
    // hợp âm rải nhẹ (đàn pluck)
    if (s % 2 === 1) ch.forEach((m, k) => note(musicBus, hz(m + 12), t + k * 0.012, STEP * 0.5, { type: 'square', vol: 0.025, release: 0.12 }));
    // giai điệu chuông (2 sóng lệch nhẹ cho ấm)
    const m = MELODY[bar][s];
    if (m) {
      note(musicBus, hz(m), t, STEP * 0.8, { type: 'triangle', vol: 0.13, release: 0.3 });
      note(musicBus, hz(m + 12), t, STEP * 0.3, { type: 'sine', vol: 0.03, release: 0.25, detune: 6 });
    }
    // trống: hi-hat mỗi móc đơn, "clap" phách 2 & 4, kick phách 1 & 3
    noise(musicBus, t, 0.03, s % 2 ? 0.05 : 0.03, 7000);
    if (s === 2 || s === 6) noise(musicBus, t, 0.12, 0.09, 1500);
    if (s === 0 || s === 4) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g).connect(musicBus); o.start(t); o.stop(t + 0.2);
    }
  }
  function tick() {
    if (!playing) return;
    while (nextT < ctx.currentTime + 0.25) { scheduleStep(step++, nextT); nextT += STEP; }
    timer = setTimeout(tick, 60);
  }
  function setMusicGain(v, ramp = 0.6) {
    if (!ctx) return;
    const g = musicBus.gain, now = ctx.currentTime;
    g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(v, now + ramp);
  }
  let duck = 1;
  const musicLevel = () => 2.2 * opts.musicVol * duck;

  function startMusic() {
    if (!opts.music || !ensure()) return;
    if (!playing) { playing = true; nextT = ctx.currentTime + 0.1; tick(); }
    setMusicGain(musicLevel(), 1.2);
  }
  function stopMusic() {
    if (!ctx || !playing) return;
    setMusicGain(0, 0.5);
    setTimeout(() => { if (!opts.music) { playing = false; clearTimeout(timer); } }, 600);
  }

  /* ---------- tiếng nút bấm ---------- */
  const SFX = {
    click() { const t = ctx.currentTime; note(sfxBus, 1320, t, 0.03, { type: 'sine', vol: 0.22, release: 0.06 }); note(sfxBus, 1980, t + 0.02, 0.02, { type: 'sine', vol: 0.08, release: 0.05 }); },
    key() { note(sfxBus, 880, ctx.currentTime, 0.025, { type: 'triangle', vol: 0.25, release: 0.05 }); },
    select() { const t = ctx.currentTime; note(sfxBus, hz(79), t, 0.05, { vol: 0.2, release: 0.1 }); note(sfxBus, hz(84), t + 0.06, 0.06, { vol: 0.2, release: 0.15 }); },
    back() { const t = ctx.currentTime; note(sfxBus, hz(76), t, 0.05, { vol: 0.18, release: 0.08 }); note(sfxBus, hz(71), t + 0.06, 0.06, { vol: 0.18, release: 0.12 }); },
    start() { const t = ctx.currentTime; [72, 76, 79, 84].forEach((m, k) => note(sfxBus, hz(m), t + k * 0.08, 0.08, { vol: 0.2, release: 0.2 })); },
    success() { const t = ctx.currentTime; [72, 76, 79, 84, 88].forEach((m, k) => note(sfxBus, hz(m), t + k * 0.09, 0.1, { vol: 0.2, release: 0.35 })); [60, 64, 67].forEach((m) => note(sfxBus, hz(m), t + 0.45, 0.5, { type: 'sine', vol: 0.08, release: 0.8 })); },
    pick() { note(sfxBus, hz(88), ctx.currentTime, 0.04, { type: 'sine', vol: 0.18, release: 0.12 }); },
    unpick() { note(sfxBus, hz(76), ctx.currentTime, 0.04, { type: 'sine', vol: 0.15, release: 0.1 }); },
  };
  function play(name) {
    if (!opts.sfx || !ensure()) return;
    try { (SFX[name] || SFX.click)(); } catch (e) { /* bỏ qua */ }
  }

  /* lần chạm đầu tiên: mở khoá âm thanh + bật nhạc */
  let unlocked = false;
  function unlock() {
    if (unlocked) return; unlocked = true;
    ensure(); if (opts.music) startMusic();
  }
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);

  window.Sfx = {
    play,
    ctx: ensure,
    configure(o) {
      const wasMusic = opts.music;
      opts = { ...opts, ...o };
      if (sfxBus) sfxBus.gain.value = 0.7;
      if (opts.music && unlocked) startMusic();
      else if (!opts.music && wasMusic) stopMusic();
      else if (ctx && playing) setMusicGain(musicLevel(), 0.3);
    },
    // khi đếm ngược / chụp: nhạc nhỏ lại cho nghe rõ tiếng bíp
    duck(on) { duck = on ? 0.35 : 1; if (ctx && playing && opts.music) setMusicGain(musicLevel(), 0.4); },
    get musicOn() { return opts.music; },
    level() { if (!meter) return 0; const a = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(a); let s = 0; for (const v of a) s += v * v; return Math.sqrt(s / a.length); },
  };
})();
