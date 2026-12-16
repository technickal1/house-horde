// Sprout Swap: the game page. Rules live in board.js, art in art.js, levels in levels.js.
// One canvas draws the garden and the board; the HUD, cards and map buttons are plain HTML on top.
// TV (D-pad): arrows move the cursor, OK lifts a piece, an arrow swaps it. Touch: drag a piece, or tap two.
(() => {
  'use strict';
  const { Game } = SSBoard, { LEVELS } = SSLevels, ART = SSArt;
  // Saves and other IDs use this prefix until the studio name is picked; change it in one place.
  const PREFIX = 'ss-';
  const q = new URLSearchParams(location.search);
  const TV = q.has('tv') || /(^|[#&])tv\b/.test(location.hash) || window.SS_TV === true;
  const TOUCH = !TV && matchMedia('(pointer:coarse)').matches;
  document.documentElement.classList.toggle('tv', TV);

  const $ = id => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');
  const read = () => { try { return JSON.parse(localStorage.getItem(PREFIX + 'save')) || {}; } catch (e) { return {}; } };
  const save = Object.assign({ v: 1, stars: {}, best: {} }, read());
  const store = () => { try { localStorage.setItem(PREFIX + 'save', JSON.stringify(save)); } catch (e) {} };
  const buzz = p => { if (!TV && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} };

  // ---------- sound ----------
  // Music plays through an <audio> element everywhere (Web Audio stuttered on the Chromecast). Effects use
  // <audio> pools on the TV and Web Audio elsewhere. save.sound: 2 = music and effects, 1 = effects only, 0 = off.
  // Music: "Retro Game" by The_Mountain (Pixabay Content License). Effects: made by tools/sprout-sfx.py.
  const SFX = ['swap', 'bad', 'pop1', 'pop2', 'pop3', 'pop4', 'pop5', 'pop6', 'weed', 'rock', 'made', 'spray', 'bomb', 'bug', 'bloom', 'acorn', 'shuffle', 'win', 'lose', 'click'];
  const src = n => (window.SS_AUDIO && window.SS_AUDIO[n]) || (n === 'music' ? 'music.mp3' : 'sfx/' + n + '.wav');
  const snd = { ctx: null, buf: {}, pool: {}, last: {}, music: null, started: false };
  if (save.sound == null) save.sound = 2;
  function soundStart() {
    if (snd.started) return;
    snd.started = true;
    snd.music = new Audio(src('music')); snd.music.loop = true; snd.music.volume = 0.4; snd.music.preload = 'auto';
    if (TV || !(window.AudioContext || window.webkitAudioContext)) {
      for (const n of SFX) snd.pool[n] = [0, 1, 2].map(() => { const a = new Audio(src(n)); a.preload = 'auto'; return a; });
    } else {
      snd.ctx = new (window.AudioContext || window.webkitAudioContext)();
      for (const n of SFX) fetch(src(n)).then(r => r.arrayBuffer()).then(b => snd.ctx.decodeAudioData(b)).then(b => { snd.buf[n] = b; }).catch(() => {});
    }
    musicNow();
  }
  function musicNow() {
    if (!snd.music) return;
    if (save.sound === 2 && !document.hidden) { const p = snd.music.play(); if (p && p.catch) p.catch(() => {}); }
    else snd.music.pause();
  }
  function sfx(n, vol) {
    if (!snd.started || !save.sound) return;
    const now = performance.now();
    if (snd.last[n] && now - snd.last[n] < 70) return;
    snd.last[n] = now;
    vol = vol == null ? 1 : vol;
    if (snd.ctx) {
      const b = snd.buf[n]; if (!b) return;
      if (snd.ctx.state === 'suspended') snd.ctx.resume();
      const s = snd.ctx.createBufferSource(), g = snd.ctx.createGain();
      s.buffer = b; g.gain.value = vol; s.connect(g).connect(snd.ctx.destination); s.start();
    } else if (snd.pool[n]) {
      const p = snd.pool[n], a = p.find(x => x.paused || x.ended) || p[0];
      try { a.currentTime = 0; a.volume = Math.min(1, vol); const r = a.play(); if (r && r.catch) r.catch(() => {}); } catch (e) {}
    }
  }
  function soundCycle() {
    save.sound = (save.sound + 2) % 3; // 2 -> 1 -> 0 -> 2
    store(); soundStart(); musicNow(); soundIcon();
    if (save.sound) sfx('click');
  }
  function soundIcon() {
    const ic = save.sound === 2 ? 'soundOn' : save.sound === 1 ? 'soundFx' : 'soundOff';
    document.querySelectorAll('.soundBtn').forEach(b => { b.innerHTML = ICON[ic]; b.setAttribute('aria-label', ['Sound off', 'Effects only', 'Music and effects'][save.sound]); });
  }
  addEventListener('pointerdown', soundStart, true);
  addEventListener('keydown', soundStart, true);
  document.addEventListener('visibilitychange', musicNow);
  // The TV app turns remote presses into onRemoteKey calls (no DOM key events) and lets media play without a gesture,
  // so on the TV the sound starts right away.
  if (TV) soundStart();

  // ---------- layout ----------
  let CW = 0, CH = 0, DPR = 1, S = 60, BX = 0, BY = 0, ROWS = 8, COLS = 8, land = true;
  const atlas = document.createElement('canvas'), actx = atlas.getContext('2d');
  const bg = document.createElement('canvas'), bctx = bg.getContext('2d');
  let A = 0; // atlas cell size in device pixels
  const SPRITES = 38, AC = 8; // 30 piece/special combos, bloom, acorn, 6 tiles
  const TILE = { weed1: 32, weed2: 33, rock1: 34, rock2: 35, mud: 36, vine: 37 };
  const spriteOf = (t, sp) => sp === 5 ? 30 : t === 6 ? 31 : t * 5 + sp;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    let w = innerWidth, h = innerHeight;
    if (TV) DPR = Math.min(DPR, 1920 / w, 1080 / h); // the Chromecast draws 1920x1080 at most
    CW = cv.width = Math.round(w * DPR); CH = cv.height = Math.round(h * DPR);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    land = w >= h * 1.05;
    document.documentElement.classList.toggle('land', land);
    document.documentElement.classList.toggle('port', !land);
    layout();
  }
  function layout() {
    const m = (TV ? 0.05 : 0.025) * Math.min(CW, CH);
    let ax, ay, aw, ah;
    if (land) { const hud = CW * 0.25; ax = hud; ay = m; aw = CW - hud - m; ah = CH - 2 * m; }
    else { const hud = Math.min(CH * 0.15, CW * 0.3); ax = m; ay = m + hud; aw = CW - 2 * m; ah = CH - hud - 2 * m - CW * 0.16; }
    S = Math.floor(Math.min(aw / (COLS + 0.4), ah / (ROWS + 0.4)));
    BX = Math.round(ax + (aw - S * COLS) / 2); BY = Math.round(ay + (ah - S * ROWS) / 2);
    if (!land) { // tall screens: the HUD sits right above the board, and the pair is centered a little high
      const hud = Math.min(CH * 0.15, CW * 0.3), block = hud + S * ROWS, top = Math.max(m, (CH - block) * 0.42);
      BY = Math.round(top + hud);
      document.documentElement.style.setProperty('--hudtop', top / DPR + 'px'); document.documentElement.style.setProperty('--hudh', hud * 0.82 / DPR + 'px');
    }
    const r = document.documentElement.style;
    r.setProperty('--bx', BX / DPR + 'px'); r.setProperty('--by', BY / DPR + 'px');
    r.setProperty('--bw', S * COLS / DPR + 'px'); r.setProperty('--bh', S * ROWS / DPR + 'px');
    buildAtlas(); buildBg(); refreshGoalIcons();
  }
  function buildAtlas() {
    const a = Math.round(S * 0.92);
    if (a === A) return;
    A = a; atlas.width = A * AC; atlas.height = A * Math.ceil(SPRITES / AC);
    actx.clearRect(0, 0, atlas.width, atlas.height);
    const at = (k, f) => { actx.save(); actx.translate((k % AC) * A + A / 2, Math.floor(k / AC) * A + A / 2); f(actx); actx.restore(); };
    for (let t = 0; t < 6; t++) for (let sp = 0; sp < 5; sp++) at(t * 5 + sp, c => ART.drawPiece(c, A * 0.94, t, sp));
    at(30, c => ART.drawPiece(c, A * 0.94, 0, 5));
    at(31, c => ART.drawPiece(c, A * 0.94, 6, 0));
    for (const [k, i] of Object.entries(TILE)) at(i, c => ART.drawTile(c, A * (k === 'vine' ? 1 : 1.08), k));
  }
  function sprite(c, k, x, y, scale, alpha) {
    const w = A * (scale || 1);
    if (alpha != null) c.globalAlpha = alpha;
    c.drawImage(atlas, (k % AC) * A, Math.floor(k / AC) * A, A, A, x - w / 2, y - w / 2, w, w);
    if (alpha != null) c.globalAlpha = 1;
  }

  // The garden behind everything, drawn once per size or level.
  function buildBg() {
    bg.width = CW; bg.height = CH;
    const c = bctx;
    const sky = c.createLinearGradient(0, 0, 0, CH);
    sky.addColorStop(0, '#8fd3ff'); sky.addColorStop(0.45, '#c9ecff'); sky.addColorStop(0.46, '#7cc85a'); sky.addColorStop(1, '#4f9e3e');
    c.fillStyle = sky; c.fillRect(0, 0, CW, CH);
    // hedge and fence along the horizon
    const hz = CH * 0.46, u = Math.min(CW, CH) / 100;
    c.fillStyle = '#3f8f3a';
    for (let x = -u * 6; x < CW + u * 6; x += u * 9) { c.beginPath(); c.arc(x, hz - u * 2, u * 6, Math.PI, 0); c.fill(); }
    c.fillStyle = '#fff3dc'; c.strokeStyle = '#c9a878'; c.lineWidth = u * 0.4;
    for (let x = u * 2; x < CW; x += u * 7) { c.beginPath(); c.moveTo(x, hz + u * 3); c.lineTo(x, hz - u * 8); c.lineTo(x + u * 1.6, hz - u * 10); c.lineTo(x + u * 3.2, hz - u * 8); c.lineTo(x + u * 3.2, hz + u * 3); c.closePath(); c.fill(); c.stroke(); }
    c.fillRect(0, hz - u * 6.5, CW, u * 1.4); c.fillRect(0, hz - u * 1.5, CW, u * 1.4);
    // a few flowers in the grass
    const rnd = mulberry(7);
    for (let k = 0; k < 40; k++) {
      const x = rnd() * CW, y = hz + u * 5 + rnd() * (CH - hz), col = ART.COLORS[k % 6];
      c.fillStyle = col; for (let p = 0; p < 5; p++) { const a = p / 5 * Math.PI * 2; c.beginPath(); c.arc(x + Math.cos(a) * u * 0.8, y + Math.sin(a) * u * 0.8, u * 0.6, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#fff6c0'; c.beginPath(); c.arc(x, y, u * 0.5, 0, Math.PI * 2); c.fill();
    }
    if (mode === 'map' || !game) { drawMapBg(c); return; }
    // the board: a wooden frame and soil squares
    // each cell's square grown a little: together they make a frame that follows the board's shape
    const pad = S * 0.16, frame = (grow, dy, color) => {
      c.fillStyle = color;
      for (let r = 0; r < ROWS; r++) for (let cc = 0; cc < COLS; cc++) if (!game.hole[r * COLS + cc]) c.fillRect(BX + cc * S - grow, BY + r * S - grow + dy, S + grow * 2, S + grow * 2);
    };
    frame(pad, S * 0.08, '#3a2416'); frame(pad * 0.62, 0, '#b07a45'); frame(pad * 0.3, 0, '#3a2416');
    for (let r = 0; r < ROWS; r++) for (let cc = 0; cc < COLS; cc++) {
      if (game.hole[r * COLS + cc]) continue;
      c.fillStyle = (r + cc) % 2 ? '#7d5030' : '#8a5a35';
      c.fillRect(BX + cc * S, BY + r * S, S, S);
    }
  }
  function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ---------- the map ----------
  const AREA_LEVELS = LEVELS.filter(l => l.area === 0);
  function stonePos(k) {
    // a winding path of 12 stones: 3 rows of 4 when wide, 3 columns of 4 when tall
    const row = Math.floor(k / 4), col = row % 2 ? 3 - (k % 4) : k % 4;
    if (land) return [0.16 + col * 0.227, 0.84 - row * 0.25];
    return [0.2 + row * 0.3, 0.3 + (row % 2 ? 3 - (k % 4) : k % 4) * 0.19];
  }
  function mapRect() {
    const top = land ? CH * 0.2 : CH * 0.2, m = Math.min(CW, CH) * (TV ? 0.06 : 0.03);
    return { x: m, y: top, w: CW - 2 * m, h: CH - top - m };
  }
  function drawMapBg(c) {
    const R = mapRect(), u = Math.min(CW, CH) / 100;
    const P = k => { const [x, y] = stonePos(k); return [R.x + x * R.w, R.y + (land ? y : y - 0.12) * R.h]; };
    // the path
    c.strokeStyle = '#d9b98a'; c.lineWidth = u * 4.2; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); for (let k = 0; k < 12; k++) { const [x, y] = P(k); k ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
    c.strokeStyle = '#ead2a8'; c.lineWidth = u * 2.6; c.stroke();
    // the garden grows: one planting next to every finished level
    for (let k = 0; k < 12; k++) {
      const [x, y] = P(k), done = save.stars[AREA_LEVELS[k].n];
      const dx = (k % 2 ? -1 : 1) * u * (land ? 5 : 9), dy = -u * (land ? 8.5 : 2);
      if (!done) { c.fillStyle = '#6b4423'; c.beginPath(); c.ellipse(x + dx, y + dy + u * 2, u * 3.2, u * 1.2, 0, 0, Math.PI * 2); c.fill(); continue; }
      plant(c, x + dx, y + dy, u, k);
    }
  }
  function plant(c, x, y, u, k) {
    c.fillStyle = '#6b4423'; c.beginPath(); c.ellipse(x, y + u * 2, u * 3.2, u * 1.2, 0, 0, Math.PI * 2); c.fill();
    const kind = k % 4;
    if (kind === 0 || kind === 2) { // a flower clump
      for (let f = 0; f < 3; f++) {
        const fx = x + (f - 1) * u * 2.2, fy = y - u * (1.5 + (f % 2) * 1.6), col = ART.COLORS[(k + f * 2) % 6];
        c.strokeStyle = '#2f7a2c'; c.lineWidth = u * 0.5; c.beginPath(); c.moveTo(fx, y + u * 1.5); c.lineTo(fx, fy); c.stroke();
        c.fillStyle = col; for (let p = 0; p < 6; p++) { const a = p / 6 * Math.PI * 2; c.beginPath(); c.arc(fx + Math.cos(a) * u * 1.1, fy + Math.sin(a) * u * 1.1, u * 0.9, 0, Math.PI * 2); c.fill(); }
        c.fillStyle = '#fff6c0'; c.beginPath(); c.arc(fx, fy, u * 0.7, 0, Math.PI * 2); c.fill();
      }
    } else if (kind === 1) { // a little bush with berries
      c.fillStyle = '#3f8f3a'; for (const [ox, oy, r] of [[-1.6, -1.5, 2.2], [1.6, -1.5, 2.2], [0, -3, 2.4]]) { c.beginPath(); c.arc(x + ox * u, y + oy * u, r * u, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#ef3e4a'; for (const [ox, oy] of [[-1.5, -2], [1, -3.4], [1.8, -1.2], [-0.4, -1]]) { c.beginPath(); c.arc(x + ox * u, y + oy * u, u * 0.6, 0, Math.PI * 2); c.fill(); }
    } else { // a sunflower, tall
      c.strokeStyle = '#2f7a2c'; c.lineWidth = u * 0.7; c.beginPath(); c.moveTo(x, y + u * 1.5); c.lineTo(x, y - u * 6); c.stroke();
      c.save(); c.translate(x, y - u * 6.5); ART.drawPiece(c, u * 6, 2, 0); c.restore();
    }
  }
  let mapSel = 0, mapBack = 0;
  function maxOpen() { let k = 0; while (k < AREA_LEVELS.length && save.stars[AREA_LEVELS[k].n]) k++; return Math.min(k, AREA_LEVELS.length - 1); }
  function showMap(sel) {
    mode = 'map'; game = null; anim = null;
    mapSel = sel != null ? sel : maxOpen();
    $('hud').hidden = true; $('pauseBtn').hidden = true; card(null);
    buildBg();
    const R = mapRect(), wrap = $('map');
    wrap.hidden = false;
    const stones = AREA_LEVELS.map((l, k) => {
      const [x, y] = stonePos(k), open = k <= maxOpen(), st = save.stars[l.n] || 0;
      return `<button class="stone${open ? '' : ' locked'}${st ? ' done' : ''}" data-k="${k}" style="left:${(R.x + x * R.w) / DPR}px;top:${(R.y + (land ? y : y - 0.12) * R.h) / DPR}px"${open ? '' : ' disabled'}><b>${l.n}</b><i>${'<s class="on">★</s>'.repeat(st)}${'<s>★</s>'.repeat(open && st < 3 ? 3 - st : 0)}</i></button>`;
    }).join('');
    $('stones').innerHTML = stones;
    $('stones').querySelectorAll('.stone').forEach(b => b.onclick = () => { mapSel = +b.dataset.k; sfx('click'); startLevel(AREA_LEVELS[mapSel]); });
    soundIcon();
    markMap();
  }
  function markMap() {
    $('stones').querySelectorAll('.stone').forEach(b => b.classList.toggle('sel', +b.dataset.k === mapSel));
    $('mapSound').classList.toggle('sel', mapSel < 0);
  }

  // ---------- playing a level ----------
  let mode = 'map', game = null, level = null, cur = { r: 0, c: 0 }, lifted = false, sel = -1, tiles = null;
  const disp = new Map();
  let parts = [], fx = [], anim = null, idle = 0, cursorShown = TV, hintMove = null;

  function startLevel(l) {
    level = l; ROWS = l.map.length; COLS = l.map[0].length;
    game = new Game(l);
    disp.clear(); parts = []; fx = []; anim = null; lifted = false; sel = -1; hintMove = null;
    tiles = game.tiles();
    applyGrid(game.snapshot(), true);
    cur = { r: ROWS >> 1, c: COLS >> 1 };
    while (game.hole[cur.r * COLS + cur.c] && cur.c < COLS - 1) cur.c++;
    $('map').hidden = true;
    mode = 'intro';
    layout(); $('hud').hidden = false; $('pauseBtn').hidden = TV; hud();
    card('intro');
  }
  function applyGrid(grid, instant) {
    const seen = new Set();
    grid.forEach((p, i) => {
      if (!p) return;
      const r = Math.floor(i / COLS), c = i % COLS;
      let d = disp.get(p.id);
      if (!d) { d = { r: instant ? r : (p.from != null ? p.from : r), c, vy: 0, t: p.t, sp: p.sp, pop: 0, land: 0, grow: 0 }; disp.set(p.id, d); }
      if (d.sp !== p.sp && p.sp) d.grow = 0.25;
      if (d.t !== p.t && !p.sp) d.grow = 0.25;
      d.t = p.t; d.sp = p.sp; d.tr = r; d.tc = c; d.pop = 0;
      if (instant) { d.r = r; d.c = c; }
      seen.add(p.id);
    });
    for (const [id, d] of disp) if (!seen.has(id) && !d.pop) disp.delete(id);
  }
  function moving() { for (const d of disp.values()) if (d.pop > 0 || d.r !== d.tr || d.c !== d.tc) return true; return false; }

  function play(steps, then) { anim = { steps, k: 0, wait: 0, then }; }
  function runAnim(dt) {
    if (!anim) return;
    if (anim.wait > 0) { anim.wait -= dt; if (anim.wait <= 0 && anim.pending) { applyGrid(anim.pending); anim.pending = null; } return; }
    if (anim.pending || moving()) return;
    if (anim.k >= anim.steps.length) { const t = anim.then; anim = null; if (t) t(); return; }
    const st = anim.steps[anim.k++];
    if (st.swap) { applyGrid(st.grid); return; }
    if (st.shuffle) { for (const d of disp.values()) d.grow = 0.35; sfx('shuffle'); applyGrid(st.grid); return; }
    let delay = 0;
    if (st.clear && st.clear.length) {
      delay = 0.16;
      for (const x of st.clear) {
        const d = disp.get(x.id); if (d) d.pop = 0.16;
        burst(x.i, x.t === -1 ? null : ART.COLORS[x.t] || '#8a5a2b', x.mud ? 3 : 4);
      }
    }
    if (st.acorns) for (const a of st.acorns) { const d = disp.get(a.id); if (d) d.pop = 0.2; burst(a.i, '#c7843e', 8); }
    for (const f of st.fx || []) { fx.push(Object.assign({ age: 0 }, f)); delay = Math.max(delay, f.k === 'bug' ? 0.36 : 0.24); }
    if ((st.made || []).length) { buzz(30); for (const m of st.made) burst(m.i, '#fff', 6); }
    if ((st.fx || []).length) buzz(20);
    if (st.clear && st.clear.length) sfx('pop' + Math.max(1, Math.min(6, st.cascade || anim.pops + 1)));
    anim.pops = (anim.pops || 0) + (st.clear && st.clear.length ? 1 : 0);
    if (st.tiles && tiles) {
      const less = k => st.tiles[k].some((v, i) => v < tiles[k][i]);
      if (less('weed') || less('vine')) sfx('weed', 0.8);
      if (less('rock') || less('mud')) sfx('rock');
    }
    for (const f of st.fx || []) sfx(f.k === 'row' || f.k === 'col' ? 'spray' : f.k === 'mud' ? 'rock' : f.k);
    if ((st.made || []).length) sfx('made');
    if (st.acorns) sfx('acorn');
    if (st.tiles) tiles = st.tiles;
    hud();
    if (delay) { anim.wait = delay; anim.pending = st.grid; } else applyGrid(st.grid);
  }

  function burst(i, color, n) {
    const r = Math.floor(i / COLS), c = i % COLS;
    for (let k = 0; k < n && parts.length < 150; k++) {
      const a = Math.random() * Math.PI * 2, v = 2 + Math.random() * 3;
      parts.push({ x: c + 0.5, y: r + 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, life: 0.5 + Math.random() * 0.2, color: color || ART.COLORS[k % 6] });
    }
  }

  function attempt(a, b) {
    if (anim || mode !== 'play') return;
    idle = 0; hintMove = null;
    const steps = game.trySwap(a, b);
    if (!steps) {
      const pa = game.grid[a], pb = game.grid[b];
      if (pa && disp.get(pa.id)) disp.get(pa.id).nudge = { to: b, t: 0.24 };
      if (pb && disp.get(pb.id)) disp.get(pb.id).nudge = { to: a, t: 0.24 };
      buzz([10, 40, 10]); sfx('bad');
      return;
    }
    buzz(12); sfx('swap');
    hud();
    play(steps, afterMove);
  }
  function afterMove() {
    hud();
    if (game.won()) {
      const stars = game.stars();
      mode = 'finale';
      play(game.finale(), () => {
        hud();
        save.stars[level.n] = Math.max(save.stars[level.n] || 0, stars);
        save.best[level.n] = Math.max(save.best[level.n] || 0, game.score);
        store();
        buzz([60, 40, 120]);
        mode = 'win'; winStars = stars; card('win');
      });
    } else if (game.lost()) { mode = 'lose'; card('lose'); }
  }
  let winStars = 0;

  // ---------- HUD and cards ----------
  const goalIcon = g => g.k === 't' ? spriteOf(g.t, 0) : g.k === 'weed' ? TILE.weed1 : g.k === 'rock' ? TILE.rock1 : g.k === 'mud' ? TILE.mud : g.k === 'vine' ? TILE.vine : 31;
  function iconCanvas(k, px) {
    const c = document.createElement('canvas'), d = Math.round(px * (window.devicePixelRatio || 1));
    c.width = c.height = d; c.style.width = c.style.height = px + 'px';
    const x = c.getContext('2d');
    if (A) x.drawImage(atlas, (k % AC) * A, Math.floor(k / AC) * A, A, A, 0, 0, d, d);
    return c;
  }
  function goalsHtml(target) {
    target.innerHTML = '';
    if (!game) return;
    for (const g of game.goals) {
      const el = document.createElement('div'); el.className = 'goal' + (g.got >= g.n ? ' met' : '');
      el.append(iconCanvas(goalIcon(g), 64));
      const n = document.createElement('b'); n.textContent = g.got >= g.n ? '✓' : String(g.n - g.got);
      el.append(n); target.append(el);
    }
  }
  let lastHud = '';
  function hud() {
    if (!game) return;
    const key = game.movesLeft() + '|' + game.goals.map(g => g.got + '/' + g.n).join(',') + '|' + level.n + '|' + A;
    $('moves').textContent = game.movesLeft();
    $('lvl').textContent = level.n;
    $('score').textContent = game.score.toLocaleString();
    $('hud').classList.toggle('low', game.movesLeft() <= 3 && !game.won());
    if (key === lastHud) return;
    lastHud = key;
    goalsHtml($('goals'));
  }
  function refreshGoalIcons() { lastHud = ''; hud(); }

  const ICON = {
    play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
    again: '<svg viewBox="0 0 24 24"><path d="M12 5a7 7 0 1 0 6.6 9.3" fill="none" stroke-width="3" stroke-linecap="round"/><path d="M12 1.5v7l5-3.5z"/></svg>',
    home: '<svg viewBox="0 0 24 24"><path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>',
    next: '<svg viewBox="0 0 24 24"><path d="M5 5.5v13l8.5-6.5zM13 5.5v13l8.5-6.5z"/></svg>',
    soundOn: '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" fill="none" stroke-width="2.2" stroke-linecap="round"/></svg>',
    soundFx: '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M15.5 8.5a5 5 0 0 1 0 7" fill="none" stroke-width="2.2" stroke-linecap="round"/><path d="M17 4.5l4.5 4.5M21.5 4.5 17 9" fill="none" stroke-width="2" stroke-linecap="round"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24"><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M15.5 9l6 6M21.5 9l-6 6" fill="none" stroke-width="2.4" stroke-linecap="round"/></svg>',
  };
  let cardButtons = [], cardSel = 0;
  function card(kind) {
    const el = $('card');
    if (!kind) { el.hidden = true; cardButtons = []; return; }
    let html = '';
    if (kind === 'intro') {
      html = `<div class="head"><span class="badge">${level.n}</span></div><div class="goals big" id="cardGoals"></div>
        <div class="movesline"><span class="mv">${game.moves}</span><span class="swapicon">⇄</span></div>
        <div class="btns"><button data-a="go" class="go">${ICON.play}</button></div>`;
    } else if (kind === 'win') {
      const st = winStars;
      html = `<div class="stars">${[1, 2, 3].map(k => `<span class="${k <= st ? 'on' : ''}">★</span>`).join('')}</div>
        <div class="scoreline">${game.score.toLocaleString()}</div>
        <div class="btns">${level.n < LEVELS.length ? `<button data-a="next" class="go">${ICON.next}</button>` : ''}<button data-a="again">${ICON.again}</button><button data-a="map">${ICON.home}</button></div>`;
    } else if (kind === 'lose') {
      html = `<div class="head out"><span class="mv">0</span><span class="swapicon">⇄</span></div><div class="goals big" id="cardGoals"></div>
        <div class="btns"><button data-a="again" class="go">${ICON.again}</button><button data-a="map">${ICON.home}</button></div>`;
    } else if (kind === 'pause') {
      html = `<div class="head"><span class="badge">${level.n}</span></div>
        <div class="btns"><button data-a="resume" class="go">${ICON.play}</button><button data-a="again">${ICON.again}</button><button data-a="map">${ICON.home}</button><button data-a="sound" class="soundBtn"></button></div>`;
    }
    el.className = 'card ' + kind; el.innerHTML = html; el.hidden = false;
    const g = $('cardGoals'); if (g) goalsHtml(g);
    soundIcon();
    if (kind === 'win') sfx('win'); else if (kind === 'lose') sfx('lose');
    cardButtons = Array.from(el.querySelectorAll('button')); cardSel = 0;
    cardButtons.forEach((b, k) => { b.onclick = () => act(b.dataset.a); b.onpointerenter = () => { cardSel = k; markCard(); }; });
    markCard();
  }
  function markCard() { cardButtons.forEach((b, k) => b.classList.toggle('sel', k === cardSel)); }
  function cardMove(d) { cardSel = (cardSel + d + cardButtons.length) % cardButtons.length; markCard(); sfx('click', 0.6); }
  function act(a) {
    if (a === 'sound') return soundCycle();
    sfx('click');
    if (a === 'go' || a === 'resume') { card(null); mode = 'play'; idle = 0; }
    else if (a === 'again') startLevel(level);
    else if (a === 'next') { const n = LEVELS.indexOf(level) + 1; if (LEVELS[n]) startLevel(LEVELS[n]); else showMap(); }
    else if (a === 'map') showMap(mode === 'win' ? null : LEVELS.indexOf(level));
  }

  // ---------- input ----------
  const DIRS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  function key(k) {
    if (k === 'Back') return back();
    if (mode === 'map') {
      const n = AREA_LEVELS.length, open = maxOpen();
      if (mapSel < 0) { // on the sound button
        if (k === 'Enter') soundCycle();
        else if (k === 'ArrowDown' || k === 'ArrowLeft') { mapSel = mapBack; markMap(); sfx('click', 0.6); }
        return;
      }
      if (k === 'Enter') { sfx('click'); return startLevel(AREA_LEVELS[mapSel]); }
      if (DIRS[k]) {
        // follow the path: the stone in that direction that is closest
        const [x0, y0] = stonePos(mapSel), [dr, dc] = DIRS[k];
        let best = -1, bd = 1e9;
        for (let j = 0; j <= Math.min(open, n - 1); j++) {
          if (j === mapSel) continue;
          const [x, y] = stonePos(j), vx = x - x0, vy = y - y0;
          const along = dc ? vx * dc : vy * dr, side = dc ? Math.abs(vy) : Math.abs(vx);
          if (along <= 0.01) continue;
          const d = along + side * 2.5;
          if (d < bd) { bd = d; best = j; }
        }
        if (best >= 0) { mapSel = best; markMap(); sfx('click', 0.6); }
        else if (k === 'ArrowUp' || k === 'ArrowRight') { mapBack = mapSel; mapSel = -1; markMap(); sfx('click', 0.6); }
      }
      return;
    }
    if (!$('card').hidden) {
      if (k === 'Enter') { const b = cardButtons[cardSel]; if (b) b.click(); }
      else if (k === 'ArrowRight' || k === 'ArrowDown') cardMove(1);
      else if (k === 'ArrowLeft' || k === 'ArrowUp') cardMove(-1);
      return;
    }
    if (mode !== 'play') return;
    cursorShown = true; idle = 0; hintMove = null;
    if (k === 'Enter') {
      const i = cur.r * COLS + cur.c;
      if (lifted) lifted = false;
      else if (game.grid[i] && !game.vine[i] && game.open(i)) { lifted = true; buzz(8); }
      return;
    }
    if (!DIRS[k]) return;
    const [dr, dc] = DIRS[k];
    if (lifted) {
      lifted = false;
      const r = cur.r + dr, c = cur.c + dc;
      if (r >= 0 && c >= 0 && r < ROWS && c < COLS) { attempt(cur.r * COLS + cur.c, r * COLS + c); cur = { r, c }; }
      return;
    }
    let r = cur.r + dr, c = cur.c + dc;
    while (r >= 0 && c >= 0 && r < ROWS && c < COLS && game.hole[r * COLS + c]) { r += dr; c += dc; }
    if (r >= 0 && c >= 0 && r < ROWS && c < COLS) cur = { r, c };
  }
  function back() {
    if (mode === 'play' && !anim) { mode = 'pause'; card('pause'); return true; }
    if (mode === 'pause') { act('resume'); return true; }
    if (mode === 'win') { showMap(); return true; } // the next level is picked
    if (mode === 'intro' || mode === 'lose') { showMap(LEVELS.indexOf(level)); return true; }
    if (mode === 'finale') return true;
    return false; // on the map: let the app close
  }
  window.ssBack = () => { soundStart(); return back(); };
  window.onRemoteKey = (player, k, down) => { soundStart(); if (down) key(k); };
  addEventListener('keydown', e => {
    let k = e.key;
    if (k === ' ' || k === 'Select' || k === 'NumpadEnter') k = 'Enter';
    if (k === 'Escape' || k === 'Backspace' || k === 'GoBack' || k === 'BrowserBack') k = 'Back';
    if (DIRS[k] || k === 'Enter' || k === 'Back') { e.preventDefault(); key(k); }
  });

  // touch and mouse: drag a piece onto its neighbor, or tap one then the next
  let drag = null;
  const cellAt = e => {
    const x = (e.clientX * DPR - BX) / S, y = (e.clientY * DPR - BY) / S;
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
    return { r: Math.floor(y), c: Math.floor(x), x, y };
  };
  cv.addEventListener('pointerdown', e => {
    if (mode !== 'play' || !$('card').hidden) return;
    const p = cellAt(e); if (!p) { sel = -1; return; }
    cursorShown = false; idle = 0; hintMove = null;
    const i = p.r * COLS + p.c;
    if (sel >= 0 && sel !== i) {
      const sr = Math.floor(sel / COLS), sc = sel % COLS;
      if (Math.abs(sr - p.r) + Math.abs(sc - p.c) === 1) { const a = sel; sel = -1; attempt(a, i); return; }
    }
    drag = { i, x: p.x, y: p.y, id: e.pointerId };
    sel = game.grid[i] && !game.vine[i] ? i : -1;
    try { cv.setPointerCapture(e.pointerId); } catch (er) {}
  });
  cv.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const x = (e.clientX * DPR - BX) / S, y = (e.clientY * DPR - BY) / S, dx = x - drag.x, dy = y - drag.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 0.35) return;
    const r = Math.floor(drag.i / COLS), c = drag.i % COLS;
    const [rr, cc] = Math.abs(dx) > Math.abs(dy) ? [r, c + Math.sign(dx)] : [r + Math.sign(dy), c];
    const from = drag.i; drag = null; sel = -1;
    if (rr >= 0 && cc >= 0 && rr < ROWS && cc < COLS) attempt(from, rr * COLS + cc);
  });
  const endDrag = () => { drag = null; };
  cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
  $('pauseBtn').onclick = () => { sfx('click'); back(); };
  $('mapSound').onclick = () => soundCycle();

  // ---------- drawing ----------
  function draw(dt, now) {
    ctx.drawImage(bg, 0, 0);
    if (!game || mode === 'map') return;
    // ground layer: weeds, rocks, mud
    for (let i = 0; i < tiles.weed.length; i++) {
      const x = BX + (i % COLS + 0.5) * S, y = BY + (Math.floor(i / COLS) + 0.5) * S;
      if (tiles.weed[i]) sprite(ctx, tiles.weed[i] > 1 ? TILE.weed2 : TILE.weed1, x, y, 1.04);
      if (tiles.rock[i]) sprite(ctx, tiles.rock[i] > 1 ? TILE.rock2 : TILE.rock1, x, y);
      if (tiles.mud[i]) sprite(ctx, TILE.mud, x, y);
    }
    // pieces (clipped to the board so new ones slide in from above it)
    ctx.save(); ctx.beginPath(); ctx.rect(BX - S, BY, S * (COLS + 2), S * ROWS + S); ctx.clip();
    const hintIds = hintMove ? hintMove.map(i => game.grid[i] && game.grid[i].id) : [];
    for (const [id, d] of disp) {
      let x = BX + (d.c + 0.5) * S, y = BY + (d.r + 0.5) * S, sc = 1, al = null;
      if (d.pop > 0) { sc = Math.max(0.01, d.pop / 0.16) * 1.1; al = Math.min(1, d.pop / 0.1); }
      if (d.grow > 0) sc = 1 + Math.sin((0.25 - d.grow) / 0.25 * Math.PI) * 0.25;
      if (d.land > 0) { y += d.land * S * 0.25; sc *= 1 - d.land * 0.3; }
      if (d.nudge) {
        const tr = Math.floor(d.nudge.to / COLS), tc = d.nudge.to % COLS, k = Math.sin((0.24 - d.nudge.t) / 0.24 * Math.PI) * 0.35;
        x += (tc - d.c) * k * S; y += (tr - d.r) * k * S;
      }
      const i = d.tr * COLS + d.tc;
      if (lifted && cursorShown && d.tr === cur.r && d.tc === cur.c && !anim) sc *= 1.12 + Math.sin(now * 8) * 0.03;
      if (hintIds.includes(id)) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(now * 10) * 0.14); sprite(ctx, spriteOf(d.t, d.sp), 0, 0, sc, al); ctx.restore();
      } else sprite(ctx, spriteOf(d.t, d.sp), x, y, sc, al);
      if (tiles.vine[i] && d.r === d.tr) sprite(ctx, TILE.vine, x, y, 1.02);
    }
    ctx.restore();
    // selection on touch
    if (sel >= 0 && !anim) ring(Math.floor(sel / COLS), sel % COLS, '#fff', now);
    if (cursorShown && TV || (cursorShown && mode === 'play')) ring(cur.r, cur.c, lifted ? '#ffd23a' : '#fff', now);
    // effects
    for (const f of fx) drawFx(f);
    // particles
    for (const p of parts) {
      ctx.globalAlpha = Math.min(1, p.life * 2.5); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(BX + p.x * S, BY + p.y * S, S * 0.07, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function ring(r, c, color, now) {
    const x = BX + c * S, y = BY + r * S, w = S * (0.06 + Math.sin(now * 6) * 0.01);
    ctx.lineWidth = w * 2.2; ctx.strokeStyle = '#3a2416';
    ctx.beginPath(); ctx.roundRect(x + w, y + w, S - 2 * w, S - 2 * w, S * 0.18); ctx.stroke();
    ctx.lineWidth = w; ctx.strokeStyle = color; ctx.stroke();
  }
  function drawFx(f) {
    const cx = c => BX + (c + 0.5) * S, cy = r => BY + (r + 0.5) * S;
    if (f.k === 'row' || f.k === 'col') {
      const t = f.age / 0.3, a = Math.max(0, 1 - t);
      ctx.globalAlpha = a; ctx.fillStyle = '#e8f6ff';
      const h = S * (0.5 + t * 0.3);
      ctx.beginPath();
      if (f.k === 'row') ctx.roundRect(BX, cy(f.r) - h / 2, S * COLS, h, h / 2); else ctx.roundRect(cx(f.c) - h / 2, BY, h, S * ROWS, h / 2);
      ctx.fill(); ctx.strokeStyle = '#3d8bff'; ctx.lineWidth = S * 0.06; ctx.stroke(); ctx.globalAlpha = 1;
    } else if (f.k === 'bomb') {
      const t = f.age / 0.3;
      ctx.globalAlpha = Math.max(0, 1 - t); ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = S * 0.18;
      ctx.beginPath(); ctx.arc(cx(f.c), cy(f.r), S * (0.4 + t * (f.n + 0.6)), 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    } else if (f.k === 'bug' && f.to >= 0) {
      const t = Math.min(1, f.age / 0.34), tr = Math.floor(f.to / COLS), tc = f.to % COLS;
      const x = cx(f.c + (tc - f.c) * t), y = cy(f.r + (tr - f.r) * t) - Math.sin(t * Math.PI) * S * 1.2;
      if (t < 1) { ctx.save(); ctx.translate(x, y); ART.ladybug(ctx, S, 0, 0, 0.26); ctx.restore(); }
    } else if (f.k === 'bloom') {
      const a = Math.max(0, 1 - f.age / 0.4);
      ctx.globalAlpha = a; ctx.lineWidth = S * 0.08; ctx.lineCap = 'round';
      f.cells.forEach((i, k) => { ctx.strokeStyle = ART.COLORS[k % 6]; ctx.beginPath(); ctx.moveTo(cx(f.c), cy(f.r)); ctx.lineTo(cx(i % COLS), cy(Math.floor(i / COLS))); ctx.stroke(); });
      ctx.globalAlpha = 1;
    }
  }

  function update(dt) {
    for (const d of disp.values()) {
      if (d.pop > 0) { d.pop -= dt; if (d.pop <= 0) { d.pop = 0; if (d.tr == null || !onGrid(d)) d.dead = true; } }
      if (d.grow > 0) d.grow = Math.max(0, d.grow - dt);
      if (d.land > 0) d.land = Math.max(0, d.land - dt);
      if (d.nudge) { d.nudge.t -= dt; if (d.nudge.t <= 0) d.nudge = null; }
      if (d.c !== d.tc || d.r > d.tr) {
        // sliding sideways or up (a swap): straight and quick
        const sp = 9 * dt, dx = d.tc - d.c, dy = d.tr - d.r, len = Math.hypot(dx, dy);
        if (len <= sp) { d.c = d.tc; d.r = d.tr; } else { d.c += dx / len * sp; d.r += dy / len * sp; }
      } else if (d.r < d.tr) {
        d.vy = Math.min(d.vy + 55 * dt, 17); d.r += d.vy * dt;
        if (d.r >= d.tr) { d.r = d.tr; d.vy = 0; d.land = 0.1; }
      }
    }
    for (const [id, d] of disp) if (d.dead) disp.delete(id);
    for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 9 * dt; p.life -= dt; }
    parts = parts.filter(p => p.life > 0);
    for (const f of fx) f.age += dt;
    fx = fx.filter(f => f.age < 0.45);
    runAnim(dt);
    if (mode === 'play' && !anim && $('card').hidden) {
      idle += dt;
      if (idle > 7 && !hintMove) hintMove = game.findMove();
    }
  }
  function onGrid(d) { const p = game && game.grid[d.tr * COLS + d.tc]; return p && disp.get(p.id) === d; }

  // frame timing, logged for the TV bench: "FPS {avg, min}" every 5 s
  let last = performance.now(), fpsT = 0, fpsN = 0, worst = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    update(dt); draw(dt, now / 1000);
    fpsT += dt; fpsN++; worst = Math.max(worst, dt);
    if (fpsT >= 5) { const line = 'FPS ' + JSON.stringify({ avg: Math.round(fpsN / fpsT), worst: Math.round(1 / worst), mode, parts: parts.length }); console.log(line); window.ssFps = line; fpsT = 0; fpsN = 0; worst = 0; }
    requestAnimationFrame(frame);
  }

  addEventListener('resize', () => { resize(); if (mode === 'map') showMap(mapSel); });
  resize();
  const go = () => { showMap(); requestAnimationFrame(frame); };
  if (document.fonts && document.fonts.load) document.fonts.load('40px SS').then(go, go); else go();
  if ('serviceWorker' in navigator && !window.SS_SOLO) navigator.serviceWorker.register('sw.js').catch(() => {});
  // test hooks
  window.ssDebug = { get game() { return game; }, get mode() { return mode; }, startLevel: n => startLevel(LEVELS[n - 1]), key, save, busy: () => !!anim || moving() };
})();
