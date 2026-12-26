// Riff Pals: the page. Menus are paper cards in the DOM; the stage, the strip and the characters are drawn on one canvas.
// Screens: title, song pick, play, end, practice, timing (calibration).
//
// Timing: songs run on the audio clock. run.t0 is the audio time of the song's beat 1. A press is placed on the audio
// clock from its event timeStamp, then moved back by the player's measured delay (save.lat), so a press that sounds
// right to the player is judged right. The picture uses the same delayed time, so it matches what the player hears.
'use strict';
(() => {
  const C = window.RPChart, A = window.RPAudio, ART = window.RPArt;
  const $ = id => document.getElementById(id);
  const q = new URLSearchParams(location.search);
  const TV = q.has('tv') || /(^|[#&])tv\b/.test(location.hash) || window.RP_TV === true;
  const TOUCH = !TV && (matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window);
  document.documentElement.classList.toggle('tv', TV);
  A.steady = TV && !/quicksound/.test(location.href); // 'quicksound' in the address: the quick way on a TV too, to compare
  document.documentElement.classList.toggle('touch', TOUCH);

  // How the notes reach the player. Fall: shapes drop down three lanes onto a line. Slide: shapes slide along the top
  // strip into a ring. Copy me: the teacher plays the line first, then you copy it from memory. In Fall and Slide each
  // shape appears the moment the teacher plays it and reaches you one bar later.
  const STYLES = { fall: 'Falling', slide: 'Sliding', copy: 'Copy me' };

  // ---------- save ----------
  const SAVE_KEY = 'rp-save';
  const save = (() => {
    let s = {};
    try { s = JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { s = {}; }
    const d = { diff: 'normal', style: 'fall', lat: null, sound: 2, best: {}, stars: {}, prac: { back: 'click', bpm: 90, diff: 'easy', click: true } };
    const o = Object.assign(d, s);
    if (!C.DIFF[o.diff]) o.diff = 'normal';
    if (!STYLES[o.style]) o.style = 'fall';
    o.prac = Object.assign({}, d.prac, s.prac || {});
    return o;
  })();
  const store = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } };
  const latency = () => (save.lat != null ? save.lat : Math.round(A.reportedLatency() * 1000)) / 1000;

  // ---------- songs ----------
  // style: chords for the made-in-code band, [bass root, [chord notes]] per bar.
  const KITCHEN = { prog: [[48, [64, 67, 71, 74]], [45, [60, 64, 67, 71]], [41, [57, 60, 64, 69]], [43, [59, 62, 65, 69]]], kicks: [0, 1.5, 2] };
  const SONGS = [
    { id: 'pancake', name: 'Pancake Jam', by: 'Riff Pals band', bpm: 90, style: KITCHEN, lines: 12, seed: 11 },
    { id: 'bells', name: 'Magic Bells', by: 'MickeysCat', file: 'music/holiday-bells-mickeyscat.mp3', bpm: 92.5, offset: 0.604, seed: 21 },
    { id: 'funk', name: 'Upbeat Funk', by: 'Sub_Clair', file: 'music/funk-sub-clair.mp3', bpm: 115, offset: 0.464, seed: 31 },
    { id: 'vibe', name: 'Sunny Vibe', by: 'vibemode', file: 'music/vibe-vibemode.mp3', bpm: 76.5, offset: 0.209, seed: 41 },
  ];
  const fileUrl = f => (window.RP_FILES && window.RP_FILES[f]) || f;

  // ---------- screen and layout ----------
  const cv = $('cv'); let cx = cv.getContext('2d', { alpha: false });
  let W = 0, H = 0, DPR = 1, L = {}, bg = null, board = null, sharp = 1;
  function layout() {
    W = innerWidth; H = innerHeight;
    DPR = Math.min(window.devicePixelRatio || 1, 2, 1920 / Math.max(W, H) * 1.0001) * sharp;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const land = W >= H * 1.05;
    const strip = land ? { x: W * 0.05, y: H * 0.05, w: W * 0.9, h: H * 0.21 } : { x: W * 0.03, y: H * 0.035 + 8, w: W * 0.94, h: Math.min(H * 0.17, W * 0.34) };
    const head = strip.h * (land ? 1.05 : 0.7), pad = strip.h * (land ? 0.12 : 0.05);
    const x0 = strip.x + head + pad, x1 = strip.x + strip.w - pad;
    const info = { y: strip.y + strip.h + H * 0.02, h: land ? H * 0.075 : H * 0.05 };
    const floorY = land ? H * (TOUCH ? 0.76 : 0.92) : H * 0.71;
    const charH = land ? H * (TOUCH ? 0.38 : 0.46) : Math.min(H * 0.32, W * 0.62);
    const btnR = land ? Math.min(H * 0.1, W * 0.07) : Math.min(W * 0.13, H * 0.075);
    L = { land, strip, head, x0, x1, tw: x1 - x0, info, floorY, charH, btnR, btnY: land ? H - btnR * 1.25 : H - btnR * 1.35 - 8,
      teacherX: W * 0.5, panX: W * 0.78, shape: Math.min(strip.h * 0.56, (x1 - x0) / 8 * 0.95), u: Math.min(W, H) / 100 };
    L.btnX = [0, 1, 2].map(i => W / 2 + (i - 1) * btnR * 2.5);
    // Slide: the ring the shapes slide into; phones skip the face and look half a bar ahead so the shapes stay big
    L.hitX = land ? x0 + L.shape * 0.75 : strip.x + strip.h * 0.5; L.slideBeats = land ? 4 : 2; L.slideShape = land ? L.shape : strip.h * 0.5;
    // Fall: a paper board with three lanes; on touch screens the buttons sit right under the lanes
    if (save.style === 'fall') {
      const top = land ? H * 0.04 : H * 0.17;
      const bx = land ? W * 0.4 : W * 0.03, bw = land ? W * 0.55 : W * 0.94;
      const lane = bw / 3, r = Math.min(btnR, lane * 0.4);
      const hitY = TOUCH ? H - r * 2.9 - 8 : H * (land ? 0.84 : 0.86);
      L.fall = { x: bx, y: top, w: bw, h: hitY + r * 0.9 - top, lane, hitY, shape: Math.min(lane * 0.62, H * 0.13) };
      L.btnR = r; L.btnY = H - r * 1.25 - 8; L.btnX = [0, 1, 2].map(i => bx + lane * (i + 0.5));
      if (land) { L.teacherX = W * 0.2; L.panX = -W; L.floorY = H * 0.93; L.charH = H * 0.5; L.info = { x: W * 0.03, y: H * 0.05, w: W * 0.34, h: H * 0.075 }; }
      else { L.teacherX = W * 0.14; L.panX = -W; L.floorY = H * 0.165; L.charH = H * 0.13; L.info = { x: W * 0.28, y: H * 0.05, w: W * 0.69, h: H * 0.05 }; }
    }
    if (!L.info.w) { L.info.x = strip.x; L.info.w = strip.w; }
    bg = ART.kitchen(Math.round(W * DPR), Math.round(H * DPR), Math.round(L.floorY * DPR));
    board = null; if (save.style === 'fall') paintBoard();
  }
  // Falling's board is half the screen and most of it never moves, so it is painted once, onto its own copy of the
  // kitchen. Painting it afresh for every picture held the Chromecast to 40 pictures a second.
  function paintBoard() {
    const F = L.fall, u = L.u, screen = cx, c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
    cx = c.getContext('2d', { alpha: false }); // the drawing helpers below all draw on cx
    cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.drawImage(bg, 0, 0, W, H);
    cx.fillStyle = 'rgba(27,18,48,.3)'; cx.beginPath(); cx.roundRect(F.x + u * 0.6, F.y + u * 0.9, F.w, F.h, u * 3); cx.fill();
    rr(F.x, F.y, F.w, F.h, u * 3, '#fff4e0', u * 0.8);
    ['rgba(255,200,61,.16)', 'rgba(255,111,145,.14)', 'rgba(79,163,255,.14)'].forEach((tint, i) => {
      const x = F.x + i * F.lane;
      cx.fillStyle = tint; cx.fillRect(x + u * 0.6, F.y + u * 0.6, F.lane - u * 1.2, F.h - u * 1.2);
      if (i) { cx.fillStyle = 'rgba(27,18,48,.18)'; cx.fillRect(x - u * 0.15, F.y + u, u * 0.3, F.h - u * 2); }
    });
    [0, 1, 2].forEach(drawTarget);
    if (!TOUCH) { const keys = TV ? ['◀', '▲ OK', '▶'] : ['← A', '↑ W', '→ D']; keys.forEach((k, i) => text(k, L.btnX[i], F.hitY + F.shape * 0.95, Math.round(F.shape * 0.32))); }
    cx = screen; board = c;
  }
  // one lane's piece of the line to hit, with a ghost of its shape as the target
  function drawTarget(i) {
    const F = L.fall, u = L.u, x0 = i ? F.x + i * F.lane : F.x + u, x1 = i < 2 ? F.x + (i + 1) * F.lane : F.x + F.w - u, w = F.shape * 1.32;
    cx.fillStyle = ART.INK; cx.fillRect(x0, F.hitY - u * 0.4, x1 - x0, u * 0.8);
    cx.globalAlpha = 0.75; cx.drawImage(ART.shape(i, F.shape * DPR, 'ghost'), L.btnX[i] - w / 2, F.hitY - w / 2, w, w); cx.globalAlpha = 1;
  }
  // If the TV still can't keep up, it draws two thirds as sharp, once, and stays there. Timing never depends on it.
  const pace = { last: 0, sum: 0, n: 0 };
  function keepUp(now) {
    if (!TV || sharp < 1 || mode !== 'play' || paused || document.hidden) { pace.last = 0; return; }
    const gap = now - pace.last; pace.last = now; if (gap > 250) return; // the first picture, or a hiccup
    pace.sum += gap; if (++pace.n < 150) return;
    if (pace.sum / pace.n > 20) { sharp = 2 / 3; layout(); }
    pace.sum = pace.n = 0;
  }
  addEventListener('resize', () => { layout(); });
  layout();
  document.fonts.load('700 20px "HH Round"').then(layout, () => {}); // the words on the board are painted once, so again in the right letters
  const beatX = b => L.x0 + (b + 0.25) / 4 * L.tw;

  // ---------- sound on/off and starting the audio (browsers need a tap first; the TV app doesn't) ----------
  function soundStart() { A.resume(); applySound(); }
  function applySound() { A.setVolume('music', save.sound === 2 ? 0.55 : 0); A.setVolume('fx', save.sound ? 0.9 : 0); }
  addEventListener('pointerdown', soundStart, true);
  addEventListener('keydown', soundStart, true);
  if (TV) soundStart();
  const sfx = (fn, ...a) => { if (A.ready()) fn(A.now() + 0.005, ...a); };

  // ---------- the state ----------
  let mode = 'title'; // title | songs | play | end | practice | calib
  let run = null;      // the song being played (also practice)
  let loop = null;     // the band playing behind the menus
  let paused = false;
  const pops = [];     // grade stickers and words floating up
  const pupState = { singUntil: 0, worryUntil: 0 }, teach = { worryUntil: 0 };

  // ---------- menus: one paper card, rebuilt per screen; arrows and OK move through its buttons ----------
  const card = $('card');
  let navSel = 0;
  function showCard(html, cls = '') {
    card.className = 'card ' + cls; card.innerHTML = html; card.hidden = false;
    navSel = Math.max(0, [...card.querySelectorAll('[data-nav]')].findIndex(b => b.classList.contains('first')));
    markNav();
  }
  function hideCard() { card.hidden = true; card.innerHTML = ''; }
  function navs() { return [...card.querySelectorAll('[data-nav]')].filter(b => !b.hidden && b.offsetParent !== null); }
  function markNav() { const n = navs(); n.forEach((b, i) => b.classList.toggle('sel', i === navSel)); }
  function navMove(d) { const n = navs(); if (!n.length) return; navSel = (navSel + d + n.length) % n.length; markNav(); sfx(A.ui, d > 0); }
  card.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; const n = navs(); navSel = Math.max(0, n.indexOf(b)); markNav(); act(b.dataset.act, b); });
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const STAR = '<svg viewBox="-1.2 -1.2 2.4 2.4"><path d="M0 -1 L.29 -.4 .95 -.31 .47 .15 .59 .81 0 .5 -.59 .81 -.47 .15 -.95 -.31 -.29 -.4Z"/></svg>';
  const starRow = n => `<span class="stars">${[0, 1, 2].map(i => `<span class="${i < n ? 'on' : ''}">${STAR}</span>`).join('')}</span>`;
  const diffBtn = () => `<button data-nav data-act="diff" class="pill">${C.DIFF[save.diff].name}</button>`;
  const styleBtn = () => `<button data-nav data-act="style" class="pill">${STYLES[save.style]}</button>`;
  const soundBtn = () => `<button data-nav data-act="sound" class="pill">${['Sound off', 'Effects only', 'Music on'][save.sound]}</button>`;

  function title() {
    mode = 'title'; stopRun(); startLoop();
    showCard(`<div class="logo" aria-label="Riff Pals">${[...'Riff'].map(ch => `<b>${ch}</b>`).join('')}<i></i>${[...'Pals'].map(ch => `<b>${ch}</b>`).join('')}</div>
      <p class="tag">Hit the arrows on the beat!</p>
      <div class="col">
        <button data-nav data-act="songs" class="big first">Play</button>
        <div class="row"><button data-nav data-act="practice">Practice</button><button data-nav data-act="calib">Timing</button></div>
        <div class="row">${styleBtn()}${diffBtn()}${soundBtn()}</div>
      </div>
      <p class="keys">${TV ? '◀ Left &nbsp; ▲ or OK Up &nbsp; Right ▶' : TOUCH ? 'Tap the three arrows' : 'Keys: ← or A, ↑ or W, → or D'}</p>`, 'title');
  }
  function songsCard() {
    mode = 'songs';
    showCard(`<h2>Pick a song</h2><div class="songs">${SONGS.map((s, i) => {
      const k = s.id + '-' + save.diff, st = save.stars[k] || 0, best = save.best[k];
      return `<button data-nav data-act="song" data-i="${i}" class="song${i === 0 ? ' first' : ''}"><b>${esc(s.name)}</b><small>${esc(s.by)} · ${s.bpm} BPM</small>${starRow(st)}<small>${best ? 'Best ' + best.toLocaleString() : 'New'}</small></button>`;
    }).join('')}</div><div class="row">${styleBtn()}${diffBtn()}<button data-nav data-act="title">Back</button></div>`, 'wide');
  }

  function act(a, b) {
    sfx(A.ui, true);
    if (a === 'songs') return songsCard();
    if (a === 'title') return title();
    if (a === 'song') return startSong(SONGS[Number(b.dataset.i)]);
    if (a === 'diff') { const ks = Object.keys(C.DIFF); save.diff = ks[(ks.indexOf(save.diff) + 1) % ks.length]; store(); document.querySelectorAll('[data-act="diff"]').forEach(x => { x.textContent = C.DIFF[save.diff].name; }); if (mode === 'songs') { const s = navSel; songsCard(); navSel = s; markNav(); } return; }
    if (a === 'style') { const ks = Object.keys(STYLES); save.style = ks[(ks.indexOf(save.style) + 1) % ks.length]; store(); layout(); document.querySelectorAll('[data-act="style"]').forEach(x => { x.textContent = STYLES[save.style]; }); return; }
    if (a === 'sound') { save.sound = (save.sound + 2) % 3; store(); applySound(); b.textContent = ['Sound off', 'Effects only', 'Music on'][save.sound]; return; }
    if (a === 'again') return run && run.kind === 'song' ? startSong(run.def) : title();
    if (a === 'resume') return resume();
    if (a === 'restart') { paused = false; A.resume(); return run.kind === 'song' ? startSong(run.def) : startPractice(); }
    if (a === 'home') { paused = false; A.resume(); A.resync(); return title(); }
    if (a === 'practice') return practiceCard();
    if (a.startsWith('p-')) return pracAct(a.slice(2), b);
    if (a === 'calib') return startCalib();
    if (a === 'calib-save') { save.lat = calib.result; store(); return title(); }
    if (a === 'calib-again') return startCalib();
    if (a === 'calib-reset') { save.lat = null; store(); return title(); }
  }

  // ---------- the band behind the menus ----------
  function startLoop() {
    if (loop || !A.ctx) return;
    const t = A.now() + 0.15;
    loop = { t0: t, bar: 0, spb: 60 / 90 };
  }
  function tickLoop() {
    if (!loop) { if (A.ready() && (mode === 'title' || mode === 'songs')) startLoop(); return; }
    while (loop.t0 + loop.bar * 4 * loop.spb < A.now() + 0.3) { A.band(KITCHEN, loop.bar, loop.t0 + loop.bar * 4 * loop.spb, loop.spb, loop.bar % 8 < 2 ? 'thin' : 'full'); loop.bar++; }
  }
  function stopLoop() { loop = null; }

  // ---------- playing a song ----------
  function stopRun() {
    if (run && run.handle) run.handle.fade(A.now(), 0.25);
    A.stopBuf(); run = null; paused = false; pops.length = 0;
  }
  async function startSong(def) {
    hideCard(); stopRun(); stopLoop(); soundStart();
    mode = 'play';
    let buf = null, lines = def.lines || 12;
    if (def.file) {
      showCard('<h2>Loading…</h2>', 'small');
      try { buf = await A.load(fileUrl(def.file)); } catch (e) { showCard(`<h2>Couldn't load the song</h2><div class="row"><button data-nav data-act="songs" class="first">Back</button></div>`); return; }
      if (mode !== 'play') return;
      hideCard();
      const bar = 4 * 60 / def.bpm;
      lines = Math.max(4, Math.min(16, Math.floor(((buf.duration - def.offset) / bar - 3) / 2)));
    }
    const song = C.makeSong({ bpm: def.bpm, diff: save.diff, lines, seed: def.seed });
    const start = A.now() + 0.4;
    run = { kind: 'song', def, song, round: new C.Round(song, save.diff), buf, spb: C.spb(song), bar: 0, t0: def.file ? start + def.offset : start, ended: 0, lastLine: -1 };
    if (buf) run.handle = A.playBuf(buf, start, 0, false);
  }
  // put the next bars of sound on the audio clock, a little ahead
  function schedule() {
    if (!run || paused) return;
    const now = A.now(), s = run.song, spb = run.spb;
    while (run.bar < s.bars && run.t0 + run.bar * 4 * spb < now + 0.3) {
      const k = run.bar, t = run.t0 + k * 4 * spb;
      if (k === 0) { if (run.buf) for (let i = 0; i < 4; i++) A.click(t + i * spb, i === 0); else A.band(run.style || KITCHEN, k, t, spb, 'count'); }
      else if (!run.buf) {
        if (run.kind === 'practice' && run.back === 'click') { /* the click below is the only sound */ }
        else A.band(run.style || KITCHEN, k, t, spb, k === s.bars - 1 && run.kind === 'song' ? 'end' : 'full');
      }
      if (run.kind === 'practice' && (run.click || run.back === 'click') && k > 0) for (let i = 0; i < 4; i++) A.click(t + i * spb, i === 0);
      // the teacher's line in call bars
      const i = (k - s.introBars) / 2;
      if (Number.isInteger(i) && i >= 0 && i < s.lines.length) s.lines[i].forEach(n => A.shape(n.s, t + n.b * spb, 0.95));
      run.bar++;
    }
    if (run.buf && run.kind === 'song' && !run.faded && run.bar >= s.bars) { run.faded = true; run.handle.fade(run.t0 + C.songLength(s) - 0.2, 1.5); }
  }
  const songTime = () => !run ? 0 : paused && run.pt != null ? run.pt : A.now() - run.t0 - latency();

  // ---------- pressing a shape ----------
  function press(shape, evMs) {
    if (paused) return;
    if (mode === 'calib') return calibTap(evMs);
    if (mode !== 'play' && mode !== 'practice') return;
    if (!run || !A.ready()) return;
    const t = (evMs != null ? A.at(evMs) : A.now()) - run.t0 - latency();
    const r = run.round.press(shape, t);
    pupState.singUntil = t + 0.18; pupState.shape = shape;
    const hot = r.kind === 'hit' ? 1 : r.kind === 'free' ? 0.9 : 0.55;
    sfx(t => A.shape(shape, t, hot));
    btnFlash[shape] = performance.now();
    if (r.kind === 'hit') {
      const [px, py] = gradeAt(r.note);
      pop(C.GRADES[r.grade] + (r.grade === 0 ? '!' : ''), px, py, SAY, [1.1, 0.9, 0.75][r.grade]);
      burst(r.note, r.grade);
      if (r.grade === 0) buzz(18); else buzz(10);
    } else if (r.kind === 'free') { const [px, py] = save.style === 'copy' ? [beatX(r.slot), L.strip.y + L.strip.h * 0.3] : gradeAt({ s: shape }); pop('+' + C.FREE_POINTS, px, py - L.u * 4, SAY, 0.8); sfx(A.sparkle); buzz(12); }
  }
  const buzz = ms => { if (navigator.vibrate && TOUCH) try { navigator.vibrate(ms); } catch (e) { /* not allowed */ } };
  // where a note's grade word shows: under its beat (Copy me), at its lane's line (Fall), above the ring (Slide)
  function gradeAt(n) {
    if (save.style === 'fall') return [L.btnX[n.s], L.fall.hitY - L.fall.shape * 0.95];
    if (save.style === 'slide') return [L.hitX, L.strip.y + L.strip.h * 1.02];
    return [beatX(n.b), L.strip.y + L.strip.h * 1.02];
  }
  const midAt = () => save.style === 'fall' ? [L.fall.x + L.fall.w / 2, L.fall.y + L.fall.h * 0.35] : [W / 2, L.strip.y + L.strip.h / 2];
  const bursts = [];
  function burst(n, g) { if (save.style !== 'copy') bursts.push({ s: n.s, g, t: performance.now() }); if (bursts.length > 12) bursts.shift(); }
  // Words and rings are cream: gold, pink and blue belong to the left, up and right arrows, so nothing else on the music uses them.
  const SAY = '#fff4e0';
  function pop(text, x, y, color, size = 1) { pops.push({ text, x, y, color, size, t: performance.now() }); if (pops.length > 24) pops.shift(); }

  // ---------- each frame ----------
  function frame(now) {
    requestAnimationFrame(frame); keepUp(now);
    tickLoop(); schedule();
    const t = songTime();
    if (run && !paused) {
      for (const e of run.round.tick(t)) {
        if (e.kind === 'miss') { const [px, py] = gradeAt(e.note); pop('Miss', px, py, '#c9c2d6', 0.75); pupState.worryUntil = t + 0.5; }
        else if (e.kind === 'line') {
          const words = e.q >= 0.85 ? 'Super!' : e.q >= 0.6 ? 'Nice!' : run.song.twice && e.i % 2 === 0 ? 'Once more!' : 'Keep going!'; // (only promise another go when one is coming)
          pop(words, ...midAt(), SAY, 1.5);
          if (e.glow) setTimeout(() => pop('Freestyle on!', W / 2, L.info.y + L.info.h * 2, SAY, 1.1), 300);
          if (e.q < 0.35) teach.worryUntil = t + 2 * run.spb;
        } else if (e.kind === 'end' && run.kind === 'song') { run.ended = performance.now(); }
      }
      if (run.kind === 'song' && run.ended && performance.now() - run.ended > 900 && mode === 'play') endCard();
      if (run.kind === 'practice' && run.round.done) startPractice(true);
    }
    draw(t);
  }

  // ---------- drawing ----------
  const btnFlash = [0, 0, 0];
  function text(str, x, y, px, fill = '#fff', align = 'center', base = 'middle') {
    cx.font = `700 ${px}px "HH Round", "Arial Rounded MT Bold", system-ui, sans-serif`;
    cx.textAlign = align; cx.textBaseline = base; cx.lineJoin = 'round';
    cx.lineWidth = Math.max(3, px * 0.2); cx.strokeStyle = ART.INK; cx.strokeText(str, x, y);
    cx.fillStyle = fill; cx.fillText(str, x, y);
  }
  function rr(x, y, w, h, r, fill, lw = L.u * 0.6) { cx.beginPath(); cx.roundRect(x, y, w, h, r); cx.fillStyle = fill; cx.fill(); cx.lineWidth = Math.max(2, lw); cx.strokeStyle = ART.INK; cx.stroke(); }

  function draw(t) {
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    cx.drawImage(board && run && (mode === 'play' || mode === 'practice' || mode === 'end') ? board : bg, 0, 0, W, H);
    const spb = run ? run.spb : (loop ? loop.spb : 0.666);
    const beat = run ? t / spb : loop ? (A.now() - loop.t0) / spb : performance.now() / 1000 / spb;
    // pan + pancake on the counter: a flip on every downbeat
    const ph = ((beat % 4) + 4) % 4;
    if (L.panX > 0) ART.pan(cx, L.panX, L.floorY - H * 0.2, Math.min(L.charH * 0.32, W * 0.08), ph < 1 ? ph : 0);
    drawChars(t, beat);
    if (mode === 'play' || mode === 'practice' || mode === 'end') {
      if (save.style === 'fall') drawFall(t); else if (save.style === 'slide') drawSlide(t); else drawStrip(t);
      drawInfo();
    }
    if (mode === 'calib') drawCalib();
    if ((mode === 'play' || mode === 'practice' || mode === 'calib') && TOUCH) drawButtons();
    if (mode === 'play' || mode === 'practice') drawPause();
    drawPops();
  }

  function drawChars(t, beat) {
    const bob = b => { const f = ((b % 1) + 1) % 1; return Math.pow(1 - f, 3); };
    const k = bob(beat);
    // teacher: sings on its own notes
    let tFace = 'idle';
    if (run) {
      const s = run.song, bar = Math.floor(t / (4 * run.spb)), i = (bar - s.introBars) / 2;
      if (Number.isInteger(i) && i >= 0 && i < s.lines.length) { const bb = t / run.spb - bar * 4; if (s.lines[i].some(n => bb >= n.b && bb < n.b + 0.3)) tFace = 'sing'; }
      // one character for now: the frog also cheers your hits and worries at misses
      if (t < pupState.singUntil) tFace = 'sing';
      if (tFace === 'idle' && (t < teach.worryUntil || t < pupState.worryUntil || run.round.groove === 0)) tFace = 'worry';
    }
    const fy = L.floorY + L.charH * 0.02;
    drawCard(ART.character('frog', tFace, L.charH * DPR), L.teacherX, fy, k, tFace === 'sing');
  }
  // a paper card that hops and squashes on the beat
  function drawCard(img, x, floor, k, singing) {
    const sq = 1 + k * 0.05, hop = k * L.charH * 0.04 + (singing ? L.charH * 0.03 : 0);
    const w = img.width / DPR, h = img.height / DPR, fy = (img.footY || img.height) / DPR;
    cx.save(); cx.translate(x, floor - hop); cx.rotate(Math.sin(performance.now() / 600) * 0.02); cx.scale(1 / sq, sq);
    cx.drawImage(img, -w / 2, -fy, w, h); cx.restore();
  }

  function drawStrip(t) {
    const S = L.strip, u = L.u, song = run ? run.song : null;
    const glowLine = song ? (() => { const bar = Math.floor(t / (4 * run.spb)), i = (bar - song.introBars - 1) / 2; return Number.isInteger(i) && i >= 0 && run.round.freeOn[i]; })() : false;
    // shadow + paper
    cx.fillStyle = 'rgba(27,18,48,.3)'; cx.beginPath(); cx.roundRect(S.x + u * 0.6, S.y + u * 0.9, S.w, S.h, u * 3); cx.fill();
    rr(S.x, S.y, S.w, S.h, u * 3, '#fff4e0', u * 0.8);
    if (glowLine) { cx.lineWidth = u * 1.2; cx.strokeStyle = '#ffc83d'; cx.beginPath(); cx.roundRect(S.x - u * 0.8, S.y - u * 0.8, S.w + u * 1.6, S.h + u * 1.6, u * 3.6); cx.stroke(); }
    if (!song) return;
    const spb = run.spb, barT = 4 * spb, bar = Math.floor(t / barT), bb = t / spb - bar * 4;
    const li = (bar - song.introBars) / 2, call = Number.isInteger(li) && li >= 0 && li < song.lines.length;
    const ri = (bar - song.introBars - 1) / 2, resp = Number.isInteger(ri) && ri >= 0 && ri < song.lines.length;
    // header: whose turn
    const hx = S.x + L.head / 2, hy = S.y + S.h / 2;
    cx.fillStyle = call ? '#c9f07a' : resp ? '#ddd0ff' : '#efe4d0';
    cx.beginPath(); cx.roundRect(S.x + u * 0.8, S.y + u * 0.8, L.head - u * 0.8, S.h - u * 1.6, u * 2.4); cx.fill();
    const fpx = Math.min(S.h * 0.6, L.head * 0.62), fdev = Math.round(fpx * DPR);
    if (call || bar < song.introBars) { const face = ART.face('frog', fdev); cx.drawImage(face, hx - fpx * 0.65, S.y + S.h * 0.02, fpx * 1.3, fpx * 1.3); }
    else if (resp) { cx.font = `${Math.round(fpx * 0.8)}px sans-serif`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = ART.INK; cx.fillText('👏', hx, S.y + S.h * 0.38); }
    text(call ? 'Listen' : resp ? 'You!' : bar < song.introBars ? 'Ready' : 'Done', hx, S.y + S.h * 0.86, Math.round(Math.min(S.h * 0.17, L.head * 0.2)));
    // beat lines: solid on beats, little ticks on half beats
    cx.strokeStyle = 'rgba(27,18,48,.25)'; cx.lineWidth = Math.max(1, u * 0.3);
    for (let b = 0; b < 4; b++) { const x = beatX(b); cx.beginPath(); cx.moveTo(x, S.y + S.h * 0.16); cx.lineTo(x, S.y + S.h * 0.84); cx.stroke(); }
    for (let b = 0.5; b < 4; b += 1) { const x = beatX(b); cx.beginPath(); cx.moveTo(x, S.y + S.h * 0.42); cx.lineTo(x, S.y + S.h * 0.58); cx.stroke(); }
    const sz = L.shape;
    const put = (img, x, scale = 1) => { const w = sz * 1.32 * scale; cx.drawImage(img, x - w / 2, hy - w / 2, w, w); };
    if (bar < song.introBars) {
      // count-in: 1 2 3 4, then "Ready?"
      if (bar === 0 && bb >= 0) text(String(Math.min(4, Math.floor(bb) + 1)), beatX(Math.floor(bb)), hy, Math.round(S.h * 0.5), SAY);
      else if (bar === 1) text('Get ready…', (L.x0 + L.x1) / 2, hy, Math.round(S.h * 0.32), SAY);
    } else if (call) {
      const ln = song.lines[li];
      for (const n of ln) {
        if (save.diff === 'easy' || bb >= n.b) {
          const age = bb - n.b, pop = age < 0 ? 0.8 : age < 0.25 ? 1 + (0.25 - age) * 1.2 : 1;
          put(ART.shape(n.s, sz * DPR, age < 0 ? 'ghost' : 'full'), beatX(n.b), pop);
        }
      }
      if (bb > 3) text('Your turn!', (L.x0 + L.x1) / 2, S.y + S.h * 0.14, Math.round(S.h * 0.18), SAY);
    } else if (resp) {
      for (const n of run.round.notes) {
        if (n.line !== ri) continue;
        const look = n.g < 0 ? 'ghost' : n.g === 3 ? 'dim' : 'full';
        put(ART.shape(n.s, sz * DPR, look), beatX(n.b), n.g >= 0 && n.g < 3 ? 1.08 : 1);
      }
      if (run.round.freeOn[ri]) text('Freestyle!', (L.x0 + L.x1) / 2, S.y + S.h * 0.14, Math.round(S.h * 0.16), SAY);
    }
    // the cursor: a pencil line sweeping the bar
    if (bar >= 0 && bar < song.bars - song.outroBars) {
      const x = L.x0 + Math.max(0, Math.min(1, bb / 4)) * L.tw;
      cx.lineWidth = Math.max(3, u * 0.8); cx.strokeStyle = ART.INK;
      cx.beginPath(); cx.moveTo(x, S.y + S.h * 0.1); cx.lineTo(x, S.y + S.h * 0.9); cx.stroke();
      cx.fillStyle = cx.strokeStyle; cx.beginPath(); cx.moveTo(x - u * 1.4, S.y + S.h * 0.04); cx.lineTo(x + u * 1.4, S.y + S.h * 0.04); cx.lineTo(x, S.y + S.h * 0.14); cx.fill();
    }
  }

  // Fall: three lanes; a shape enters at the top when the teacher plays it and reaches the line one bar later
  function drawFall(t) {
    const F = L.fall, u = L.u, now = performance.now();
    if (!run) return;
    const barT = 4 * run.spb, sp = (F.hitY - F.y) / barT; // pixels per second
    // (the board itself is already in the background: paintBoard)
    for (let i = 0; i < 3; i++) {
      const f = Math.max(0, 1 - (now - btnFlash[i]) / 200); if (!f) continue;
      cx.fillStyle = `rgba(255,255,255,${0.55 * f})`; cx.fillRect(F.x + i * F.lane + u * 0.6, F.hitY - F.shape, F.lane - u * 1.2, Math.min(F.shape * 2, F.y + F.h - u * 0.6 - F.hitY + F.shape)); drawTarget(i);
    }
    // beat lines moving down with the notes, a thicker one at each bar. A plain box cut out on whole pixels costs far
    // less than one with round corners, so the lines get shorter by themselves in the board's top corners.
    const px = v => Math.round(v * DPR) / DPR, top = px(F.y + u * 0.4), side = u * 0.4, r = u * 2.6;
    cx.save(); cx.beginPath(); cx.rect(px(F.x), top, px(F.w), px(F.y + F.h) - top); cx.clip();
    const b0 = Math.ceil(t / run.spb);
    for (let b = b0; (b * run.spb - t) * sp < F.hitY - F.y; b++) {
      const y = F.hitY - (b * run.spb - t) * sp;
      const d = Math.max(0, r - (y - F.y - side)), x = side + r - Math.sqrt(Math.max(0, r * r - d * d));
      cx.fillStyle = b % 4 === 0 ? 'rgba(27,18,48,.28)' : 'rgba(27,18,48,.1)'; cx.fillRect(F.x + x, y - (b % 4 === 0 ? u * 0.3 : u * 0.15), F.w - x * 2, b % 4 === 0 ? u * 0.6 : u * 0.3);
    }
    // the notes
    for (const n of run.round.notes) {
      const dt = n.t - t, y = F.hitY - dt * sp;
      if (y < F.y - F.shape || y > F.y + F.h + F.shape) continue;
      if (n.g >= 0 && n.g < 3) continue; // hit: gone (a burst shows)
      const im = ART.shape(n.s, F.shape * DPR, n.g === 3 ? 'dim' : 'full'), w = F.shape * 1.32;
      cx.globalAlpha = n.g === 3 ? 0.6 : 1; cx.drawImage(im, L.btnX[n.s] - w / 2, y - w / 2, w, w); cx.globalAlpha = 1;
    }
    drawBursts((s) => [L.btnX[s], F.hitY], F.shape);
    cx.restore();
    drawCount(t, F.x + F.w / 2, F.y + F.h * 0.3, F.lane * 0.5);
  }
  // Slide: one track across the top; shapes slide in from the right into the ring at the left
  function drawSlide(t) {
    const S = L.strip, u = L.u, now = performance.now();
    if (!run) return;
    const span = L.x1 - L.hitX, sp = span / (L.slideBeats * run.spb), hy = S.y + S.h / 2, sz = L.slideShape;
    cx.fillStyle = 'rgba(27,18,48,.3)'; cx.beginPath(); cx.roundRect(S.x + u * 0.6, S.y + u * 0.9, S.w, S.h, u * 3); cx.fill();
    rr(S.x, S.y, S.w, S.h, u * 3, '#fff4e0', u * 0.8);
    // header: the teacher (big screens)
    if (L.land) {
    const fpx = Math.min(S.h * 0.6, L.head * 0.62), face = ART.face('frog', Math.round(fpx * DPR));
    cx.fillStyle = '#c9f07a'; cx.beginPath(); cx.roundRect(S.x + u * 0.8, S.y + u * 0.8, L.head - u * 0.8, S.h - u * 1.6, u * 2.4); cx.fill();
    cx.drawImage(face, S.x + L.head / 2 - fpx * 0.65, S.y + S.h * 0.08, fpx * 1.3, fpx * 1.3);
    }
    const left = L.land ? S.x + L.head : S.x + u;
    cx.save(); cx.beginPath(); cx.rect(left, S.y, S.x + S.w - left, S.h); cx.clip();
    // beat lines sliding left
    for (let b = Math.ceil(t / run.spb); (b * run.spb - t) * sp < span + L.u * 4; b++) {
      const x = L.hitX + (b * run.spb - t) * sp;
      cx.fillStyle = b % 4 === 0 ? 'rgba(27,18,48,.28)' : 'rgba(27,18,48,.12)'; cx.fillRect(x - u * 0.2, S.y + S.h * (b % 4 === 0 ? 0.12 : 0.3), u * 0.4, S.h * (b % 4 === 0 ? 0.76 : 0.4));
    }
    // the ring
    const f = Math.max(0, 1 - (now - Math.max(...btnFlash)) / 200), rad = sz * 0.78;
    cx.beginPath(); cx.arc(L.hitX, hy, rad * (1 + f * 0.12), 0, Math.PI * 2); cx.fillStyle = f ? `rgba(255,200,61,${0.35 * f + 0.15})` : 'rgba(255,200,61,.15)'; cx.fill();
    cx.lineWidth = u * 0.8; cx.strokeStyle = ART.INK; cx.stroke();
    const notes = run.round.notes;
    for (let i = notes.length - 1; i >= 0; i--) {
      const n = notes[i], x = L.hitX + (n.t - t) * sp;
      if (x > L.x1 + sz || x < left - sz) continue;
      if (n.g >= 0 && n.g < 3) continue;
      const im = ART.shape(n.s, sz * DPR, n.g === 3 ? 'dim' : 'full'), w = sz * 1.32;
      cx.globalAlpha = n.g === 3 ? 0.6 : 1; cx.drawImage(im, x - w / 2, hy - w / 2, w, w); cx.globalAlpha = 1;
    }
    drawBursts(() => [L.hitX, hy], sz);
    cx.restore();
    drawCount(t, (L.x0 + L.x1) / 2, hy, S.h * 0.5);
  }
  // the count-in, 1 2 3 4 then "Get ready"
  function drawCount(t, x, y, px) {
    const bar = Math.floor(t / (4 * run.spb)), bb = t / run.spb - bar * 4;
    if (bar === 0 && bb >= 0) text(String(Math.min(4, Math.floor(bb) + 1)), x, y, Math.round(px), SAY);
    else if (bar === 1 && bb < 2) text('Get ready…', x, y, Math.round(px * 0.6), SAY);
  }
  function drawBursts(at, size) {
    const now = performance.now();
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i], a = (now - b.t) / 260;
      if (a >= 1) { bursts.splice(i, 1); continue; }
      const [x, y] = at(b.s), w = size * 1.32 * (1 + a * 0.6);
      cx.globalAlpha = 1 - a; cx.drawImage(ART.shape(b.s, size * DPR, 'full'), x - w / 2, y - w / 2, w, w);
      cx.beginPath(); cx.arc(x, y, size * (0.7 + a * 0.8), 0, Math.PI * 2); cx.lineWidth = L.u * (1 - a) * [2, 1.2, 0.7][b.g]; cx.strokeStyle = ART.INK; cx.stroke();
      cx.globalAlpha = 1;
    }
  }

  function drawInfo() {
    if (!run) return;
    const I = L.info, u = L.u, r = run.round, px = Math.max(16, Math.round(I.h * 0.5));
    // score
    const sw = Math.min(I.w * 0.36, Math.max(I.h * 3.4, px * 6.2));
    rr(I.x, I.y, sw, I.h, I.h / 2, '#fff4e0');
    text(r.score.toLocaleString(), I.x + sw / 2, I.y + I.h / 2, px, '#fff');
    if (r.combo >= 4) text(r.combo + ' in a row', I.x + (save.style === 'fall' ? sw / 2 : sw + u * 2), I.y + I.h * (save.style === 'fall' ? 1.6 : 0.5), Math.max(16, Math.round(px * 0.8)), SAY, save.style === 'fall' ? 'center' : 'left');
    if (run.kind === 'practice') { text(Math.round(r.acc() * 100) + '%', I.x + I.w - u, I.y + I.h / 2, px, SAY, 'right'); return; }
    // groove meter: four stickers, the current one big and bright
    const names = C.GROOVE, cols = ['#b9b3c4', '#ff9f7a', '#7fd6b5', '#ffc83d'];
    const gw = Math.min(I.w * 0.6, I.h * 9), cw = gw / 4, gx = I.x + I.w - gw;
    if (!L.land || cw < Math.max(90, W * 0.06)) { const nm = names[r.groove], w = Math.max(100, Math.min(I.w * 0.45, I.h * 4.2)); // four stickers don't fit on a phone, or beside Falling's board on a TV, with words big enough to read
      rr(I.x + I.w - w, I.y, w, I.h, I.h / 2.5, cols[r.groove], u * 0.6); text(nm, I.x + I.w - w / 2, I.y + I.h / 2, Math.max(16, Math.round(I.h * 0.45)), '#fff'); return; }
    names.forEach((nm, i) => {
      const on = i === r.groove, h = on ? I.h : I.h * 0.72, y = I.y + (I.h - h) / 2;
      cx.globalAlpha = on ? 1 : 0.55;
      rr(gx + i * cw + u * 0.3, y, cw - u * 0.6, h, h / 2.5, cols[i], u * (on ? 0.6 : 0.4));
      text(nm, gx + i * cw + cw / 2, y + h / 2, Math.round(h * (nm.length > 6 ? 0.32 : 0.4)), '#fff');
      cx.globalAlpha = 1;
    });
  }

  function drawButtons() {
    const r = L.btnR, now = performance.now();
    for (let s = 0; s < 3; s++) {
      const x = L.btnX[s], y = L.btnY, f = Math.max(0, 1 - (now - btnFlash[s]) / 160);
      cx.fillStyle = 'rgba(27,18,48,.3)'; cx.beginPath(); cx.arc(x + r * 0.04, y + r * 0.1, r, 0, Math.PI * 2); cx.fill();
      cx.beginPath(); cx.arc(x, y + f * r * 0.06, r, 0, Math.PI * 2); cx.fillStyle = f ? '#ffffff' : '#fff4e0'; cx.fill(); cx.lineWidth = Math.max(3, L.u * 0.8); cx.strokeStyle = ART.INK; cx.stroke();
      const img = ART.shape(s, r * 1.25 * DPR, 'full'), w = r * 1.25 * 1.32 * (1 + f * 0.1);
      cx.drawImage(img, x - w / 2, y + f * r * 0.06 - w / 2, w, w);
    }
  }
  const pauseBtn = () => save.style === 'fall' ? (L.land ? { x: L.info.x + L.u * 4.2, y: L.info.y + L.info.h * 2.6, r: L.u * 4.2 } : { x: W - L.u * 6, y: H * 0.13, r: L.u * 3.6 }) : { x: W - L.u * 7, y: L.land ? L.info.y + L.info.h * 2.2 : L.info.y + L.info.h * 2, r: L.u * 4.2 };
  function drawPause() {
    if (TV) return;
    const p = pauseBtn();
    cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, Math.PI * 2); cx.fillStyle = '#fff4e0'; cx.fill(); cx.lineWidth = Math.max(2, L.u * 0.5); cx.strokeStyle = ART.INK; cx.stroke();
    cx.fillStyle = ART.INK; cx.fillRect(p.x - p.r * 0.35, p.y - p.r * 0.4, p.r * 0.25, p.r * 0.8); cx.fillRect(p.x + p.r * 0.1, p.y - p.r * 0.4, p.r * 0.25, p.r * 0.8);
  }
  function drawPops() {
    const now = performance.now();
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i], a = (now - p.t) / 700;
      if (a >= 1) { pops.splice(i, 1); continue; }
      cx.globalAlpha = a < 0.7 ? 1 : (1 - a) / 0.3;
      const s = a < 0.15 ? 0.6 + a / 0.15 * 0.4 : 1;
      text(p.text, p.x, p.y - a * L.u * 6, Math.round(L.strip.h * 0.2 * p.size * s), p.color);
    }
    cx.globalAlpha = 1;
  }

  // ---------- end of a song ----------
  function endCard() {
    mode = 'end';
    const r = run.round, k = run.def.id + '-' + save.diff, stars = r.stars();
    const isBest = !save.best[k] || r.score > save.best[k];
    if (isBest) save.best[k] = r.score;
    save.stars[k] = Math.max(save.stars[k] || 0, stars); store();
    showCard(`<h2>${esc(run.def.name)}</h2>${starRow(stars)}
      <div class="score">${r.score.toLocaleString()}</div>${isBest ? '<div class="badge">New best!</div>' : `<small>Best ${save.best[k].toLocaleString()}</small>`}
      <div class="counts"><span class="g0">Perfect ${r.counts[0]}</span><span class="g1">Great ${r.counts[1]}</span><span class="g2">OK ${r.counts[2]}</span><span class="g3">Miss ${r.counts[3]}</span>${r.free ? `<span class="g0">Freestyle ${r.free}</span>` : ''}</div>
      <div class="row"><button data-nav data-act="again" class="first">Again</button><button data-nav data-act="songs">Songs</button><button data-nav data-act="title">Home</button></div>`);
    sfx(A.sparkle);
  }

  // ---------- pause ----------
  function pause() {
    if (paused || !run || (mode !== 'play' && mode !== 'practice')) return;
    run.pt = songTime(); paused = true;
    if (A.ctx) A.ctx.suspend();
    showCard(`<h2>Paused</h2><div class="col"><button data-nav data-act="resume" class="big first">Resume</button>${mode === 'practice' ? '<button data-nav data-act="practice">Practice options</button>' : '<button data-nav data-act="restart">Restart</button>'}<button data-nav data-act="home">Home</button></div>`, 'small');
  }
  function resume() {
    hideCard();
    const go = () => { A.resync(); paused = false; if (run) run.pt = null; };
    if (A.ctx) A.ctx.resume().then(go, go); else go();
  }

  // ---------- practice: lines loop to a click, the band, a song, or your own MP3 ----------
  const PBACK = [['click', 'Click only'], ['band', 'Kitchen band'], ...SONGS.filter(s => s.file).map(s => ['song:' + s.id, s.name]), ['mine', 'My MP3']];
  let mine = null; // { name, buf, bpm, offset }
  function practiceCard() {
    mode = 'practice'; stopRun(); stopLoop(); paused = false; if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume();
    const P = save.prac;
    if (P.back === 'mine' && !mine) P.back = 'click';
    const fileSong = P.back.startsWith('song:') ? SONGS.find(s => 'song:' + s.id === P.back) : null;
    const bpm = fileSong ? fileSong.bpm : P.back === 'mine' ? mine.bpm : P.bpm;
    const backName = (PBACK.find(b => b[0] === P.back) || PBACK[0])[1];
    showCard(`<h2>Practice</h2>
      <div class="opts">
        <label>Music</label><div class="row"><button data-nav data-act="p-back" class="pill wide">${esc(backName)}</button></div>
        <label>Tempo</label><div class="row">${fileSong ? `<span class="val">${bpm} BPM</span>` : `<button data-nav data-act="p-slower" class="pill">−</button><span class="val">${bpm} BPM</span><button data-nav data-act="p-faster" class="pill">+</button>`}${P.back === 'mine' ? '<button data-nav data-act="p-tap" class="pill">Tap</button>' : ''}</div>
        ${P.back === 'mine' ? `<label>Beat 1</label><div class="row"><button data-nav data-act="p-early" class="pill">−</button><span class="val">${mine.offset.toFixed(2)} s</span><button data-nav data-act="p-late" class="pill">+</button></div>` : ''}
        <label>Style</label><div class="row">${styleBtn()}</div>
        <label>Lines</label><div class="row"><button data-nav data-act="p-diff" class="pill">${C.DIFF[P.diff].name}</button><button data-nav data-act="p-click" class="pill">${P.click || P.back === 'click' ? 'Click on' : 'Click off'}</button></div>
        ${TV ? '' : `<label>Your song</label><div class="row"><button data-nav data-act="p-load" class="pill wide">${mine ? esc(mine.name.slice(0, 22)) : 'Load an MP3…'}</button></div>`}
      </div>
      <div class="row"><button data-nav data-act="p-go" class="big first">Go</button><button data-nav data-act="title">Back</button></div>
      <p class="keys">Turn the click on to check the song lines up with the beat.</p>`, 'wide');
  }
  const taps = [];
  function pracAct(a, b) {
    const P = save.prac;
    if (a === 'back') { const i = PBACK.findIndex(b => b[0] === P.back); let j = (i + 1) % PBACK.length; if (PBACK[j][0] === 'mine' && !mine) j = (j + 1) % PBACK.length; P.back = PBACK[j][0]; }
    else if (a === 'slower' || a === 'faster') { const d = a === 'slower' ? -1 : 1; if (P.back === 'mine') mine.bpm = Math.round((mine.bpm + d * 0.5) * 10) / 10; else P.bpm = Math.max(60, Math.min(160, P.bpm + d * 5)); }
    else if (a === 'early' || a === 'late') mine.offset = Math.max(0, Math.round((mine.offset + (a === 'early' ? -0.02 : 0.02)) * 1000) / 1000);
    else if (a === 'tap') { const n = performance.now(); if (taps.length && n - taps[taps.length - 1] > 2000) taps.length = 0; taps.push(n); if (taps.length >= 4) { const d = (taps[taps.length - 1] - taps[0]) / (taps.length - 1); mine.bpm = Math.round(60000 / d * 2) / 2; } }
    else if (a === 'diff') { const ks = Object.keys(C.DIFF); P.diff = ks[(ks.indexOf(P.diff) + 1) % ks.length]; }
    else if (a === 'click') P.click = !P.click;
    else if (a === 'load') return $('file').click();
    else if (a === 'go') return startPractice();
    else if (a === 'style') return act('style', b);
    store();
    const s = navSel; practiceCard(); navSel = s; markNav();
  }
  $('file').addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    showCard('<h2>Finding the beat…</h2>', 'small');
    try {
      soundStart();
      const buf = await A.decode(await f.arrayBuffer());
      const g = A.guessTempo(buf);
      mine = { name: f.name.replace(/\.[^.]+$/, ''), buf, bpm: g.bpm, offset: g.offset };
      save.prac.back = 'mine'; save.prac.click = true; store();
    } catch (err) { mine = null; }
    practiceCard();
  });
  function startPractice(again) {
    hideCard(); stopRun(); stopLoop(); soundStart(); mode = 'practice';
    const P = save.prac;
    const fileSong = P.back.startsWith('song:') ? SONGS.find(s => 'song:' + s.id === P.back) : null;
    const go = buf => {
      if (mode !== 'practice') return;
      const bpm = fileSong ? fileSong.bpm : P.back === 'mine' ? mine.bpm : P.bpm;
      const offset = fileSong ? fileSong.offset : P.back === 'mine' ? mine.offset : 0;
      let lines = 60;
      if (buf) lines = Math.max(2, Math.floor(((buf.duration - offset) / (240 / bpm) - 3) / 2));
      const song = C.makeSong({ bpm, diff: P.diff, lines, seed: (Math.random() * 1e9) | 0, level: 0.5, twice: P.diff !== 'hard' });
      const start = A.now() + 0.4;
      run = { kind: 'practice', song, round: new C.Round(song, P.diff), buf, spb: C.spb(song), bar: 0, t0: start + offset, back: P.back, click: P.click || P.back === 'click', style: KITCHEN };
      if (buf) run.handle = A.playBuf(buf, start, 0, false);
    };
    if (fileSong) { showCard('<h2>Loading…</h2>', 'small'); A.load(fileUrl(fileSong.file)).then(b => { hideCard(); go(b); }).catch(() => practiceCard()); }
    else go(P.back === 'mine' ? mine.buf : null);
  }

  // ---------- timing check: tap with 12 clicks, the game learns how late your speakers are ----------
  const calib = { t0: 0, taps: [], result: 0 };
  function startCalib() {
    stopRun(); stopLoop(); hideCard(); soundStart(); mode = 'calib';
    calib.t0 = A.now() + 0.6; calib.taps = []; calib.spb = 0.6; calib.done = false;
    for (let i = 0; i < 16; i++) A.click(calib.t0 + i * calib.spb, i % 4 === 0);
  }
  function calibTap(evMs) {
    const t = (evMs != null ? A.at(evMs) : A.now()) - calib.t0;
    const i = Math.round(t / calib.spb);
    if (i >= 4 && i < 16) calib.taps.push(t - i * calib.spb);
    btnFlash[1] = performance.now();
  }
  function drawCalib() {
    const t = A.now() - calib.t0, i = Math.floor(t / calib.spb), f = t / calib.spb - i;
    const S = L.strip;
    rr(S.x, S.y, S.w, S.h, L.u * 3, '#fff4e0', L.u * 0.8);
    text(i < 4 ? 'Listen…' : i < 16 ? 'Tap with the clicks!' : 'Done', W / 2, S.y + S.h * 0.3, Math.round(S.h * 0.22));
    for (let k = 4; k < 16; k++) {
      const x = S.x + S.w * (0.1 + (k - 4) / 11 * 0.8), on = k <= i;
      cx.beginPath(); cx.arc(x, S.y + S.h * 0.7, S.h * 0.08 * (k === i ? 1 + (1 - f) * 0.5 : 1), 0, Math.PI * 2); cx.fillStyle = on ? '#ffc83d' : '#e5dccb'; cx.fill(); cx.lineWidth = 2; cx.strokeStyle = ART.INK; cx.stroke();
    }
    if (!TOUCH) text(TV ? 'Press OK on each click' : 'Press Space on each click', W / 2, S.y + S.h + L.u * 6, Math.round(S.h * 0.16));
    if (i >= 17 && !calib.done) {
      calib.done = true;
      const v = calib.taps.filter(d => Math.abs(d) < 0.35).sort((a, b) => a - b);
      if (v.length < 5) return showCard(`<h2>Not enough taps</h2><p>Tap along with each click.</p><div class="row"><button data-nav data-act="calib-again" class="first">Try again</button><button data-nav data-act="title">Back</button></div>`, 'small');
      calib.result = Math.round(v[Math.floor(v.length / 2)] * 1000);
      showCard(`<h2>Your delay: ${calib.result} ms</h2><p>The game will shift its timing by this much on this device.</p>
        <div class="row"><button data-nav data-act="calib-save" class="first">Save</button><button data-nav data-act="calib-again">Again</button></div>
        <div class="row"><button data-nav data-act="calib-reset" class="pill">Use the default</button></div>`, 'small');
    }
  }

  // ---------- input ----------
  const KEYMAP = { ArrowLeft: 0, a: 0, A: 0, j: 0, 1: 0, ' ': 1, Enter: 1, s: 1, S: 1, w: 1, W: 1, k: 1, i: 1, ArrowDown: 1, ArrowUp: 1, 2: 1, ArrowRight: 2, d: 2, D: 2, l: 2, 3: 2 };
  function key(k, evMs) {
    if (k === 'Back' || k === 'Escape' || k === 'Backspace' || k === 'p') {
      if (!card.hidden && paused) return resume();
      if ((mode === 'play' || mode === 'practice') && card.hidden) return pause();
      if (mode === 'calib') return title();
      if (mode === 'songs' || mode === 'end') return title();
      if (mode === 'practice') return title();
      return;
    }
    if (!card.hidden) {
      if (k === 'Enter' || k === ' ') { const b = navs()[navSel]; if (b) b.click(); }
      else if (k === 'ArrowRight' || k === 'ArrowDown') navMove(1);
      else if (k === 'ArrowLeft' || k === 'ArrowUp') navMove(-1);
      return;
    }
    if (k in KEYMAP) press(KEYMAP[k], evMs);
  }
  addEventListener('keydown', e => {
    if (e.repeat) return;
    if (e.key === 'Tab') return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Enter', 'Backspace'].includes(e.key)) e.preventDefault();
    key(e.key, e.timeStamp);
  });
  cv.addEventListener('pointerdown', e => {
    if (!card.hidden) return;
    const p = pauseBtn();
    if (!TV && (mode === 'play' || mode === 'practice') && Math.hypot(e.clientX - p.x, e.clientY - p.y) < p.r * 1.3) return pause();
    if (!TOUCH && e.pointerType === 'mouse') { if (mode === 'calib') press(1, e.timeStamp); return; }
    const r = L.btnR;
    for (let s = 0; s < 3; s++) { const x = L.btnX[s]; if (Math.hypot(e.clientX - x, e.clientY - L.btnY) < r * 1.25) return press(s, e.timeStamp); }
    // Fall: a tap anywhere in a lane counts for that lane
    if (save.style === 'fall' && (mode === 'play' || mode === 'practice') && e.clientY > L.fall.y) { const i = Math.floor((e.clientX - L.fall.x) / L.fall.lane); if (i >= 0 && i < 3) return press(i, e.timeStamp); }
    if (mode === 'calib') press(1, e.timeStamp);
  });
  // the TV app sends remote presses here (no DOM key events)
  window.onRemoteKey = (player, k, down) => { soundStart(); if (down) key(k); };
  window.rpBack = () => { soundStart(); if (mode === 'title') return false; key('Back'); return true; };

  // ---------- test hooks ----------
  window.rpDebug = { startSong, setStyle: st => { save.style = st; layout(); }, KITCHEN, get mode() { return mode; }, get run() { return run; }, get save() { return save; }, press, key, SONGS, songTime, get L() { return L; }, get sharp() { return sharp; } };

  if ('serviceWorker' in navigator && !window.RP_SOLO && /^https?:$/.test(location.protocol) && location.hostname !== 'localhost') navigator.serviceWorker.register('sw.js').catch(() => {});
  title();
  requestAnimationFrame(frame);
})();
