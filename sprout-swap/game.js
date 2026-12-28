// Sprout Swap: the game page. Rules live in board.js, art in art.js, levels in levels.js, the phone link in link.js.
// One canvas draws the garden and the boards; the HUD, cards, map buttons and the join panel are plain HTML on top.
// TV (D-pad): arrows move the cursor, OK lifts a piece, an arrow swaps it. Touch: drag a piece, or tap two.
// Phones (controller.html) join with the room code. With more than one player the family picks Teamwork (one shared,
// wider board, a coloured cursor per person, everyone swaps at once) or Rivals (a board each from the same start,
// top score wins), as in the party kit (see ../README.md, "Sprout Swap").
(() => {
  'use strict';
  const { Game } = SSBoard, { LEVELS, AREAS, PER_AREA } = SSLevels, ART = SSArt;
  // Saves and other IDs use this prefix until the studio name is picked; change it in one place.
  const PREFIX = 'ss-';
  const q = new URLSearchParams(location.search);
  const TV = q.has('tv') || /(^|[#&])tv\b/.test(location.hash) || window.SS_TV === true;
  const TOUCH = !TV && matchMedia('(pointer:coarse)').matches;
  // Phones and tablets open on the start page (play here, or be a controller for the TV), as in every game of ours.
  if (TOUCH && !q.has('play') && !window.SS_SOLO && /^https?:$/.test(location.protocol)) { location.replace('start.html'); return; }
  document.documentElement.classList.toggle('tv', TV);

  const $ = id => document.getElementById(id);
  const cv = $('cv'), ctx = cv.getContext('2d');
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(PREFIX + k)) || d; } catch (e) { return d; } };
  const save = Object.assign({ v: 1, stars: {}, best: {}, play: 'team' }, read('save', {}));
  const store = () => { try { localStorage.setItem(PREFIX + 'save', JSON.stringify(save)); } catch (e) {} };
  const buzz = p => { if (!TV && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} };
  const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

  // ---------- sound ----------
  // Music plays through an <audio> element everywhere (Web Audio stuttered on the Chromecast). Effects use
  // <audio> pools on the TV and Web Audio elsewhere. save.sound: 2 = music and effects, 1 = effects only, 0 = off.
  // Music: "Retro Game" by The_Mountain (Pixabay Content License). Effects: made by tools/sprout-sfx.py.
  const SFX = ['swap', 'bad', 'pop1', 'pop2', 'pop3', 'pop4', 'pop5', 'pop6', 'weed', 'rock', 'made', 'spray', 'bomb', 'bug', 'bloom', 'acorn', 'shuffle', 'win', 'lose', 'click'];
  const src = n => (window.SS_AUDIO && window.SS_AUDIO[n]) || (n === 'music' ? 'music.mp3' : 'sfx/' + n + '.wav');
  const snd = { ctx: null, buf: {}, pool: {}, last: {}, music: null, started: false };
  if (save.sound == null) save.sound = 2;
  if (!save.tries || typeof save.tries !== 'object') save.tries = {}; // lost tries in a row, by level (see help)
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

  // ---------- the family and the seats (the party kit, as in Clunker Dash and House Horde) ----------
  // Six people, each with a name, a face, a colour and a pattern (no two share a colour or a pattern). Each phone
  // picks who is playing on it and can change their own name, face, colour and pattern; the TV keeps the list.
  const FACES = ['👨', '👩', '👧', '👦', '🧔', '👵', '👴', '👶', '🧑', '🦸', '🥷', '🤖', '🦄', '🐱'];
  const PATS = ['Stripes', 'Dots', 'Checks', 'Zigzag', 'Grid', 'Waves'];
  // no two look alike with any kind of colour blindness (tools/colorblind.mjs); PAL_WAS is the same nine as they were before, twice over
  const PAL = ['#414bc1', '#a23304', '#fffe30', '#a1fffb', '#9689ff', '#b09928', '#2cb2ac', '#ff488f', '#696f63'];
  const PAL_WAS = ['#4aa3ff', '#ff5a5f', '#ffc83d', '#3ddc84', '#b47cff', '#ff8a3d', '#2fd6c8', '#ff6fb5', '#9aa7b8', '#729eec', '#da224a', '#ffe212', '#3fedb2', '#8245e7', '#e09342', '#009574', '#fe5492', '#9da2ad'];
  // a pattern's marks: light on dark colours, dark on light ones
  const lightCol = c => { const n = parseInt(c.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255) > 120; };
  const markOn = c => lightCol(c) ? '#3a241699' : '#ffffffbb';
  const FAM0 = [['Dad', '👨'], ['Mom', '👩'], ['Ava', '👧'], ['Leo', '👦'], ['Gran', '👵'], ['Max', '🧑']].map(([n, e], i) => ({ n, e, c: PAL[i], p: i }));
  const okName = v => typeof v === 'string' && v.trim() !== '';
  function famValid(o) {
    const ms = o && Array.isArray(o.members) ? o.members : [];
    const f = FAM0.map((d, i) => { const m = ms[i] && typeof ms[i] === 'object' ? ms[i] : {}; return { n: okName(m.n) ? m.n.trim().slice(0, 10) : d.n, e: FACES.includes(m.e) ? m.e : d.e, c: PAL.includes(m.c) ? m.c : PAL[PAL_WAS.indexOf(m.c) % 9] || d.c, p: Number.isInteger(m.p) && m.p >= 0 && m.p < PATS.length ? m.p : d.p }; });
    const cs = new Set(), ps = new Set();
    for (const m of f) {
      if (cs.has(m.c)) m.c = PAL.find(c => !cs.has(c) && !f.some(z => z !== m && z.c === c)); cs.add(m.c);
      if (ps.has(m.p)) m.p = PATS.findIndex((_, k) => !ps.has(k) && !f.some(z => z !== m && z.p === k)); ps.add(m.p);
    }
    return f;
  }
  const family = famValid(read('family', null));
  const famStore = () => { try { localStorage.setItem(PREFIX + 'family', JSON.stringify({ members: family })); } catch (e) {} };
  // Seat 0 is whoever holds the remote (or uses this screen); every phone brings a seat of its own, up to four in all, so
  // the two never share a player. With phones playing, seat 0 can step out: from the pick card, or by itself when nobody
  // touches it for IDLE seconds of a level (Rivals would wait for its board for ever). A press on a board brings it back.
  // A seat: n, m (family index or -1), phone (link number or null), hold (cell held on a phone, or -1), hover, stats.
  const MAX_SEATS = 4;
  const newSeat = n => ({ n, m: -1, phone: null, hold: -1, holdId: 0, holdAt: 0, hover: -1, hoverAt: 0, stats: null, still: 0 /* seconds since this player last did something */, hint: null /* a swap for just them */ });
  const seats = [newSeat(0)];
  const HOLD_MS = 4000; // a held piece is locked for the others this long at most
  const AWAY = 20; // seconds without doing anything before the others stop waiting for somebody
  const IDLE = 25, home = () => seats.find(s => s.n === 0);
  let homeUsed = false, playT = 0; // has seat 0 done anything on a board this level, and how long the level has been played
  const freshStats = () => ({ pieces: 0, made: 0, weeds: 0, combo: 0 });
  function homeIn() {
    if (home()) return home();
    if (seats.length >= MAX_SEATS) return null;
    const s = newSeat(0); s.stats = freshStats(); seats.unshift(s);
    const v = rivals() && mode === 'play' && views.find(x => x.seat && x.seat.n === 0); // its Rivals board is still there
    if (v && v.state === 'left') { v.seat = s; v.state = 'play'; }
    seatsChanged(); return s;
  }
  function homeOut() {
    const s = home(); if (!s || !seats.some(q => q.phone != null)) return false;
    for (const v of views) if (!rivals() || v.seat === s) v.lifted = false;
    leave(s); seatsChanged(); return true;
  }
  const seatsChanged = () => { showJoin(); modeButton(); tell(); };
  let picked = false; // has this group picked Teamwork or Rivals yet? (asked again when a new group starts)
  function lookOf(s) {
    if (s.m >= 0) { const m = family[s.m]; return { name: m.n, face: m.e, color: m.c, pattern: PATS[m.p] }; }
    const used = seats.filter(o => o !== s && (o.m >= 0 || o.n < s.n)).map(lookOf);
    const color = PAL.find(c => !used.some(u => u.color === c)), pattern = PATS.find(p => !used.some(u => u.pattern === p));
    return { name: 'Player ' + (s.n + 1), face: '🙂', color, pattern };
  }
  const playedBy = i => seats.find(s => s.m === i);
  function pickMember(s, i) {
    if (!Number.isInteger(i) || i < -1 || i >= family.length) return false;
    if (i >= 0) { const o = playedBy(i); if (o && o !== s) return false; }
    s.m = i; return true;
  }
  function editMember(s, i, what, v) {
    if (s.m !== i || !family[i]) return false;
    const m = family[i];
    if (what === 'name') { if (!okName(v)) return false; m.n = v.trim().slice(0, 10); }
    else if (what === 'face') { if (!FACES.includes(v)) return false; m.e = v; }
    else if (what === 'color' || what === 'pattern') {
      const k = what === 'color' ? 'c' : 'p', val = k === 'c' ? v : PATS.indexOf(v);
      if (k === 'c' ? !PAL.includes(val) : val < 0) return false;
      const o = family.find(z => z !== m && z[k] === val);
      if (o) { if (playedBy(family.indexOf(o))) return false; o[k] = m[k]; }
      m[k] = val;
    } else return false;
    famStore(); return true;
  }
  const MODES = window.hhModes || { list: [{ id: 'team', name: 'Teamwork', icon: '🤝', line: '' }, { id: 'rivals', name: 'Rivals', icon: '🏁', line: '' }], of: id => MODES.list.find(m => m.id === id) || MODES.list[0] };
  if (!MODES.list.some(m => m.id === save.play)) save.play = 'team';

  // ---------- layout ----------
  let CW = 0, CH = 0, DPR = 1, S = 60, land = true;
  const atlas = document.createElement('canvas'), actx = atlas.getContext('2d');
  const bg = document.createElement('canvas'), bctx = bg.getContext('2d');
  let A = 0; // atlas cell size in device pixels
  const SPRITES = 39, AC = 8; // 30 piece/special combos, bloom, acorn, 6 tiles, the weed goal's picture
  const TILE = { weed1: 32, weed2: 33, rock1: 34, rock2: 35, mud: 36, vine: 37, weedIcon: 38 };
  const spriteOf = (t, sp) => sp === 5 ? 30 : t === 6 ? 31 : t * 5 + sp;

  // The boards on screen: one in solo and Teamwork, one per player in Rivals. Each view keeps its own game, the
  // pieces as drawn (disp), particles, effects, the running animation and its place on the screen.
  let views = [];
  function newView(lv, seat) {
    const v = { level: lv, seat, game: new Game(lv), ROWS: lv.map.length, COLS: lv.map[0].length, disp: new Map(), parts: [], fx: [], anim: null,
      queue: [], BX: 0, BY: 0, S: 60, head: null, cur: { r: 0, c: 0 }, lifted: false, liftId: 0, sel: -1, selId: 0, hintMove: null, round: new Set() /* who has swapped since the last present */, napT: 0, nap: null, slept: false, idle: 0, state: 'play', stars: 0, shown: null, dirty: true, pops: 0 };
    v.tiles = v.game.tiles();
    applyGrid(v, v.game.snapshot(), true);
    v.cur = { r: v.ROWS >> 1, c: v.COLS >> 1 };
    for (const p of [0, 1, -1, 2, -2, 3, -3]) { const r = v.cur.r + p, i = r * v.COLS + v.cur.c; if (r >= 0 && r < v.ROWS && v.game.open(i)) { v.cur.r = r; break; } } // start on a piece, not on a rock or a hole
    return v;
  }
  const rivals = () => views.length > 1;
  // the view a seat plays on: its own in Rivals, the shared one otherwise
  const viewOf = s => rivals() ? views.find(v => v.seat === s) || null : views[0] || null;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    const w = innerWidth, h = innerHeight;
    if (TV) DPR = Math.min(DPR, 1920 / w, 1080 / h); // the Chromecast draws 1920x1080 at most
    CW = cv.width = Math.round(w * DPR); CH = cv.height = Math.round(h * DPR);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    land = w >= h * 1.05;
    document.documentElement.classList.toggle('land', land);
    document.documentElement.classList.toggle('port', !land);
    layout();
  }
  function layout() {
    const m = (TV ? 0.05 : 0.025) * Math.min(CW, CH), r = document.documentElement.style;
    if (rivals()) {
      // halves side by side (stacked on a tall screen), quarters for three or four
      const k = views.length, cols = k > 2 ? 2 : land ? 2 : 1, rows = Math.ceil(k / cols);
      const gw = (CW - m) / cols, gh = (CH - m) / rows;
      let s = 1e9;
      const box = views.map((v, i) => {
        const x = m / 2 + (i % cols) * gw, y = m / 2 + Math.floor(i / cols) * gh, pad = m * 0.5, head = gh * 0.12;
        const aw = gw - 2 * pad, ah = gh - 2 * pad - head;
        s = Math.min(s, Math.floor(Math.min(aw / (v.COLS + 0.4), ah / (v.ROWS + 0.4))));
        return { x: x + pad, y: y + pad + head, aw, ah, head };
      });
      views.forEach((v, i) => {
        const b = box[i]; v.S = s;
        v.BX = Math.round(b.x + (b.aw - s * v.COLS) / 2); v.BY = Math.round(b.y + (b.ah - s * v.ROWS) / 2);
        v.head = { x: v.BX - s * 0.15, y: v.BY - b.head - s * 0.2, w: s * v.COLS + s * 0.3, h: b.head };
      });
      S = s;
    } else if (views[0]) {
      const v = views[0], ROWS = v.ROWS, COLS = v.COLS;
      let ax, ay, aw, ah;
      if (land) { const hud = CW * 0.25; ax = hud; ay = m; aw = CW - hud - m; ah = CH - 2 * m; }
      else { const hud = Math.min(CH * 0.15, CW * 0.3); ax = m; ay = m + hud; aw = CW - 2 * m; ah = CH - hud - 2 * m - CW * 0.16; }
      S = v.S = Math.floor(Math.min(aw / (COLS + 0.4), ah / (ROWS + 0.4)));
      v.BX = Math.round(ax + (aw - S * COLS) / 2); v.BY = Math.round(ay + (ah - S * ROWS) / 2); v.head = null;
      if (!land) { // tall screens: the HUD sits right above the board, and the pair is centered a little high
        const hud = Math.min(CH * 0.15, CW * 0.3), block = hud + S * ROWS, top = Math.max(m, (CH - block) * 0.42);
        v.BY = Math.round(top + hud);
        r.setProperty('--hudtop', top / DPR + 'px'); r.setProperty('--hudh', hud * 0.82 / DPR + 'px');
      }
      r.setProperty('--bx', v.BX / DPR + 'px'); r.setProperty('--by', v.BY / DPR + 'px');
      r.setProperty('--bw', S * COLS / DPR + 'px'); r.setProperty('--bh', S * ROWS / DPR + 'px');
    } else S = Math.round(Math.min(CW, CH) / 11);
    buildAtlas(); buildBg(); refreshGoalIcons();
  }
  function buildAtlas() {
    const a = Math.round(S * 0.92);
    if (a === A) return;
    A = a; atlas.width = A * AC; atlas.height = A * Math.ceil(SPRITES / AC);
    actx.clearRect(0, 0, atlas.width, atlas.height);
    const at = (k, f) => { actx.save(); actx.translate((k % AC) * A + A / 2, Math.floor(k / AC) * A + A / 2); actx.beginPath(); actx.rect(-A / 2, -A / 2, A, A); actx.clip(); f(actx); actx.restore(); };
    for (let t = 0; t < 6; t++) for (let sp = 0; sp < 5; sp++) at(t * 5 + sp, c => ART.drawPiece(c, A * 0.94, t, sp));
    at(30, c => ART.drawPiece(c, A * 0.94, 0, 5));
    at(31, c => ART.drawPiece(c, A * 0.94, 6, 0));
    for (const [k, i] of Object.entries(TILE)) at(i, c => ART.drawTile(c, A * (k === 'vine' || k === 'weedIcon' ? 1 : 1.08), k));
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
    const sky = c.createLinearGradient(0, 0, 0, CH), at = mode !== 'map' && level ? level.area : area, look = AREAS[at];
    sky.addColorStop(0, look.sky[0]); sky.addColorStop(0.45, look.sky[1]); sky.addColorStop(0.46, look.grass[0]); sky.addColorStop(1, look.grass[1]);
    c.fillStyle = sky; c.fillRect(0, 0, CW, CH);
    // hedge and fence along the horizon
    const hz = CH * 0.46, u = Math.min(CW, CH) / 100;
    c.fillStyle = '#3f8f3a';
    for (let x = -u * 6; x < CW + u * 6; x += u * 9) { c.beginPath(); c.arc(x, hz - u * 2, u * 6, Math.PI, 0); c.fill(); }
    c.fillStyle = at === 1 ? '#c98f58' : '#fff3dc'; c.strokeStyle = at === 1 ? '#8a5a35' : '#c9a878'; c.lineWidth = u * 0.4;
    for (let x = u * 2; x < CW; x += u * 7) { c.beginPath(); c.moveTo(x, hz + u * 3); c.lineTo(x, hz - u * 8); c.lineTo(x + u * 1.6, hz - u * 10); c.lineTo(x + u * 3.2, hz - u * 8); c.lineTo(x + u * 3.2, hz + u * 3); c.closePath(); c.fill(); c.stroke(); }
    c.fillRect(0, hz - u * 6.5, CW, u * 1.4); c.fillRect(0, hz - u * 1.5, CW, u * 1.4);
    if (at === 1) for (let y = hz + u * 9; y < CH; y += u * 9) { c.strokeStyle = '#7a5a2e55'; c.lineWidth = u * 1.6; c.beginPath(); c.moveTo(0, y); c.lineTo(CW, y); c.stroke(); } // dug rows
    // a few flowers in the grass
    const rnd = mulberry(7), R = mapRect(), stones = Array.from({ length: PER_AREA }, (_, k) => stonePos(k)).map(([x, y]) => [R.x + x * R.w, R.y + (land ? y : y - 0.12) * R.h]);
    for (let k = 0; k < 40; k++) {
      const x = rnd() * CW, y = hz + u * 5 + rnd() * (CH - hz), col = ART.COLORS[k % 6];
      if (mode === 'map' && stones.some(([sx, sy]) => Math.abs(x - sx) < u * 8 && Math.abs(y - sy - u * 2) < u * 9)) continue; // not on a stone or its stars
      c.fillStyle = col; for (let p = 0; p < 5; p++) { const a = p / 5 * Math.PI * 2; c.beginPath(); c.arc(x + Math.cos(a) * u * 0.8, y + Math.sin(a) * u * 0.8, u * 0.6, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#fff6c0'; c.beginPath(); c.arc(x, y, u * 0.5, 0, Math.PI * 2); c.fill();
    }
    if (mode === 'map' || !views.length) { drawMapBg(c); return; }
    for (const v of views) {
      // the board: a wooden frame and soil squares. Each cell's square grown a little: together they make a frame
      // that follows the board's shape.
      const { BX, BY, ROWS, COLS, game } = v, s = v.S, pad = s * 0.16;
      if (v.head) { // Rivals: the player's name strip above the board
        const h = v.head;
        c.fillStyle = '#3a2416'; c.beginPath(); c.roundRect(h.x, h.y + s * 0.06, h.w, h.h, h.h * 0.3); c.fill();
        c.fillStyle = '#fff4e0'; c.beginPath(); c.roundRect(h.x, h.y, h.w, h.h, h.h * 0.3); c.fill();
      }
      const frame = (grow, dy, color) => {
        c.fillStyle = color;
        for (let r = 0; r < ROWS; r++) for (let cc = 0; cc < COLS; cc++) if (!game.hole[r * COLS + cc]) c.fillRect(BX + cc * s - grow, BY + r * s - grow + dy, s + grow * 2, s + grow * 2);
      };
      frame(pad, s * 0.08, '#3a2416'); frame(pad * 0.62, 0, '#b07a45'); frame(pad * 0.3, 0, '#3a2416');
      for (let r = 0; r < ROWS; r++) for (let cc = 0; cc < COLS; cc++) {
        if (game.hole[r * COLS + cc]) continue;
        c.fillStyle = (r + cc) % 2 ? '#7d5030' : '#8a5a35';
        c.fillRect(BX + cc * s, BY + r * s, s, s);
      }
    }
  }
  function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ---------- the map ----------
  // One page of stones for each area; mapSel counts through all the levels, and `area` is the page on screen.
  let area = 0;
  const areaLevels = () => LEVELS.slice(area * PER_AREA, (area + 1) * PER_AREA);
  function stonePos(k) {
    k %= PER_AREA;
    // a winding path of 12 stones: 3 rows of 4 when wide, 3 columns of 4 when tall
    const row = Math.floor(k / 4), col = row % 2 ? 3 - (k % 4) : k % 4;
    if (land) return [0.16 + col * 0.227, 0.84 - row * 0.25];
    return [0.2 + row * 0.3, 0.3 + (row % 2 ? 3 - (k % 4) : k % 4) * 0.19];
  }
  function mapRect() {
    const top = CH * 0.2, m = Math.min(CW, CH) * (TV ? 0.06 : 0.03);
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
      const [x, y] = P(k), done = save.stars[areaLevels()[k].n];
      const dx = (k % 2 ? -1 : 1) * u * (land ? 10.5 : 9), dy = -u * (land ? 5 : 2); // (beside its stone, clear of everybody's stars)
      if (!done) { c.fillStyle = '#6b4423'; c.beginPath(); c.ellipse(x + dx, y + dy + u * 2, u * 3.2, u * 1.2, 0, 0, Math.PI * 2); c.fill(); continue; }
      plant(c, x + dx, y + dy, u, k);
    }
  }
  function plant(c, x, y, u, k) {
    c.fillStyle = '#6b4423'; c.beginPath(); c.ellipse(x, y + u * 2, u * 3.2, u * 1.2, 0, 0, Math.PI * 2); c.fill();
    const kind = k % 4;
    if (area === 1) { // the Veggie Patch grows vegetables
      if (kind === 0) for (const f of [-1, 0, 1]) { c.save(); c.translate(x + f * u * 2.3, y - u * (1 + (f ? 0 : 0.8))); ART.drawPiece(c, u * 5, 1, 0); c.restore(); } // carrots
      else if (kind === 1) { // a pumpkin
        c.strokeStyle = ART.INK; c.lineWidth = u * 0.35;
        for (const [ox, rx] of [[-1.9, 1.5], [1.9, 1.5], [-0.9, 1.6], [0.9, 1.6], [0, 1.4]]) { c.fillStyle = ox ? '#f08a24' : '#ffa13d'; c.beginPath(); c.ellipse(x + ox * u, y - u * 0.8, rx * u, u * 2.4, 0, 0, Math.PI * 2); c.fill(); c.stroke(); }
        c.fillStyle = '#3f8f3a'; c.beginPath(); c.roundRect(x - u * 0.5, y - u * 4.4, u, u * 1.5, u * 0.3); c.fill(); c.stroke();
      } else if (kind === 2) { // a cabbage
        c.strokeStyle = '#1f6b2a'; c.lineWidth = u * 0.35;
        for (const [ox, oy, r, col] of [[-1.7, -0.6, 2, '#4faa46'], [1.7, -0.6, 2, '#4faa46'], [0, -1.4, 2.3, '#8bd46a'], [0, -1.2, 1.2, '#c9f0a0']]) { c.fillStyle = col; c.beginPath(); c.arc(x + ox * u, y + oy * u, r * u, 0, Math.PI * 2); c.fill(); c.stroke(); }
      } else { // tomatoes on a cane
        c.strokeStyle = '#8a5a35'; c.lineWidth = u * 0.6; c.beginPath(); c.moveTo(x, y + u * 1.5); c.lineTo(x, y - u * 7.5); c.stroke();
        c.fillStyle = '#3f8f3a'; for (const [ox, oy] of [[-1.3, -1.6], [1.3, -3.2], [-1.2, -4.8], [0.8, -6.3]]) { c.beginPath(); c.arc(x + ox * u, y + oy * u, u * 1.3, 0, Math.PI * 2); c.fill(); }
        c.fillStyle = '#e8262e'; c.strokeStyle = ART.INK; c.lineWidth = u * 0.25; for (const [ox, oy] of [[-1.5, -1], [1.6, -2.6], [-1.3, -4.3]]) { c.beginPath(); c.arc(x + ox * u, y + oy * u, u, 0, Math.PI * 2); c.fill(); c.stroke(); }
      }
      return;
    }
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
  // mapSel: a level (0 is level 1), -1 the sound button, -2 the Teamwork/Rivals button (only with more than one player)
  let mapSel = 0, mapBack = 0;
  function maxOpen() { let k = 0; while (k < LEVELS.length && save.stars[LEVELS[k].n]) k++; return Math.min(k, LEVELS.length - 1); }
  const areaOpen = a => a >= 0 && a < AREAS.length && a * PER_AREA <= maxOpen();
  // turn the page, landing on the stone nearest to where you came from
  function flip(d) {
    if (mode !== 'map' || !areaOpen(area + d)) return false;
    sfx('click'); showMap(d > 0 ? (area + 1) * PER_AREA : area * PER_AREA - 1); return true;
  }
  function showMap(sel) {
    mode = 'map'; views = []; level = null;
    mapSel = sel != null ? sel : maxOpen();
    if (mapSel >= 0) area = Math.floor(mapSel / PER_AREA);
    $('hud').hidden = true; $('pauseBtn').hidden = true; card(null);
    layout();
    const R = mapRect(), wrap = $('map');
    wrap.hidden = false;
    $('areaName').textContent = AREAS[area].name;
    for (const [id, d] of [['areaPrev', -1], ['areaNext', 1]]) { const b = $(id), there = !!AREAS[area + d]; b.style.visibility = there ? '' : 'hidden'; b.disabled = !areaOpen(area + d); b.textContent = there && b.disabled ? '🔒' : d < 0 ? '◀' : '▶'; b.setAttribute('aria-label', there ? AREAS[area + d].name : ''); }
    const stones = areaLevels().map((l, i) => {
      const k = area * PER_AREA + i, [x, y] = stonePos(k), open = k <= maxOpen(), st = save.stars[l.n] || 0;
      return `<button class="stone${open ? '' : ' locked'}${st ? ' done' : ''}" data-k="${k}" style="left:${(R.x + x * R.w) / DPR}px;top:${(R.y + (land ? y : y - 0.12) * R.h) / DPR}px"${open ? '' : ' disabled'}><b>${l.n}</b><i>${'<s class="on">★</s>'.repeat(st)}${'<s>★</s>'.repeat(open && st < 3 ? 3 - st : 0)}</i></button>`;
    }).join('');
    $('stones').innerHTML = stones;
    $('stones').querySelectorAll('.stone').forEach(b => b.onclick = () => { mapSel = +b.dataset.k; sfx('click'); startLevel(LEVELS[mapSel]); });
    soundIcon(); showJoin(); modeButton(); markMap(); tell();
  }
  function markMap() {
    $('stones').querySelectorAll('.stone').forEach(b => b.classList.toggle('sel', +b.dataset.k === mapSel));
    $('mapSound').classList.toggle('sel', mapSel === -1);
    $('mapMode').classList.toggle('sel', mapSel === -2);
    tell();
  }
  function modeButton() {
    const b = $('mapMode'), m = MODES.of(save.play);
    b.hidden = seats.length < 2; b.textContent = m.icon; b.setAttribute('aria-label', m.name);
    if (b.hidden && mapSel === -2) { mapSel = -1; markMap(); }
  }
  function toggleMode() { save.play = save.play === 'team' ? 'rivals' : 'team'; picked = true; store(); modeButton(); sfx('click'); tell(); }

  // ---------- playing a level ----------
  let mode = 'map', level = null, cursorShown = TV;
  // Teamwork with more players: the board grows a column on each side (room for everyone's cursor) and the moves and
  // the pieces to collect grow with the players, so a crowd doesn't burn through the level in seconds.
  function teamLevel(l, n) {
    if (n < 2) return l;
    const map = l.map.map(row => (row[0] === '#' ? '#' : '.') + row + (row[row.length - 1] === '#' ? '#' : '.'));
    return Object.assign({}, l, { map, moves: Math.round(l.moves * (1 + 0.3 * (n - 1))), goals: l.goals.map(g => g.k === 't' || g.k === 'acorn' ? Object.assign({}, g, { n: Math.round(g.n * (1 + 0.4 * (n - 1))) }) : g) });
  }
  // From the map: with more than one player, the group picks Teamwork or Rivals first (once per group).
  let pendingLevel = null;
  function startLevel(l) {
    if (seats.length > 1 && !picked) { pendingLevel = l; mode = 'pick'; card('pick'); return; }
    begin(l);
  }
  // Lost twice in a row on the same level? Each go from then on has 3 more moves, up to 9, until it is won (not in Rivals).
  const help = n => Math.min(9, 3 * Math.max(0, (save.tries[n] || 0) - 1));
  const plus = (l, extra) => extra ? Object.assign({}, l, { moves: l.moves + extra, extra }) : l;
  function begin(l) {
    level = l; pendingLevel = null;
    const n = seats.length, riv = n > 1 && save.play === 'rivals';
    views = riv ? seats.map(s => newView(l, s)) : [newView(plus(teamLevel(l, n), help(l.n)), null)];
    homeUsed = false; playT = 0;
    for (const s of seats) { s.stats = freshStats(); s.hold = -1; s.hover = -1; s.still = 0; s.hint = null; }
    $('map').hidden = true;
    mode = 'intro';
    layout(); $('hud').hidden = riv; $('pauseBtn').hidden = TV; hud();
    card('intro');
  }
  function applyGrid(v, grid, instant) {
    const seen = new Set(), COLS = v.COLS;
    grid.forEach((p, i) => {
      if (!p) return;
      const r = Math.floor(i / COLS), c = i % COLS;
      let d = v.disp.get(p.id);
      if (!d) { d = { r: instant ? r : (p.from != null ? p.from : r), c, vy: 0, t: p.t, sp: p.sp, pop: 0, land: 0, grow: 0 }; v.disp.set(p.id, d); }
      if (d.sp !== p.sp && p.sp) d.grow = 0.25;
      if (d.t !== p.t && !p.sp) d.grow = 0.25;
      d.t = p.t; d.sp = p.sp; d.tr = r; d.tc = c; d.pop = 0;
      if (instant) { d.r = r; d.c = c; }
      seen.add(p.id);
    });
    for (const [id, d] of v.disp) if (!seen.has(id) && !d.pop) v.disp.delete(id);
    v.shown = grid; v.dirty = true;
    follow(v, grid);
  }
  // Whatever somebody has picked up stays the same piece when the board moves under it, or is let go when it is gone.
  function follow(v, grid) {
    const at = id => grid.findIndex(p => p && p.id === id);
    if (v.lifted) { const i = at(v.liftId); if (i < 0) v.lifted = false; else v.cur = { r: Math.floor(i / v.COLS), c: i % v.COLS }; }
    if (v.sel >= 0) v.sel = at(v.selId);
    for (const s of seats) if (s.hold >= 0 && viewOf(s) === v) { s.hold = at(s.holdId); if (s.hover >= 0 && s.hold >= 0) s.hover = s.hold; }
  }
  function moving(v) { for (const d of v.disp.values()) if (d.pop > 0 || d.r !== d.tr || d.c !== d.tc) return true; return false; }

  function play(v, steps, then, who) { v.anim = { steps, k: 0, wait: 0, then, who, pops: 0 }; }
  function runAnim(v, dt) {
    const anim = v.anim;
    if (!anim) return;
    if (anim.wait > 0) { anim.wait -= dt; if (anim.wait <= 0 && anim.pending) { applyGrid(v, anim.pending); anim.pending = null; } return; }
    if (anim.pending || moving(v)) return;
    if (anim.k >= anim.steps.length) { v.anim = null; if (anim.then) anim.then(); return; }
    const st = anim.steps[anim.k++], who = anim.who, stats = who && who.stats;
    if (st.gift) for (const s of seats) if (s.phone != null) feel(s, 'made');
    if (st.swap) { applyGrid(v, st.grid); return; }
    if (st.shuffle) { for (const d of v.disp.values()) d.grow = 0.35; sfx('shuffle'); applyGrid(v, st.grid); return; }
    let delay = 0;
    if (st.clear && st.clear.length) {
      delay = 0.16;
      for (const x of st.clear) {
        const d = v.disp.get(x.id); if (d) d.pop = 0.16;
        burst(v, x.i, x.t === -1 ? null : ART.COLORS[x.t] || '#8a5a2b', x.mud ? 3 : 4);
      }
      if (stats && !st.finale) { stats.pieces += st.clear.length; stats.combo = Math.max(stats.combo, st.cascade || 1); }
    }
    if (st.acorns) for (const a of st.acorns) { const d = v.disp.get(a.id); if (d) d.pop = 0.2; burst(v, a.i, '#c7843e', 8); }
    for (const f of st.fx || []) { v.fx.push(Object.assign({ age: 0 }, f)); delay = Math.max(delay, f.k === 'bug' ? 0.36 : 0.24); }
    if ((st.made || []).length) { feel(who, 'made'); for (const m of st.made) burst(v, m.i, '#fff', 6); if (stats && !st.finale) stats.made += st.made.length; }
    else if ((st.fx || []).length) feel(who, 'boom');
    if (st.clear && st.clear.length) sfx('pop' + Math.max(1, Math.min(6, st.cascade || anim.pops + 1)));
    anim.pops += st.clear && st.clear.length ? 1 : 0;
    if (st.tiles && v.tiles) {
      let pulled = 0;
      const less = k => { let n = 0; st.tiles[k].forEach((x, i) => { if (x < v.tiles[k][i]) n += v.tiles[k][i] - x; }); return n; };
      const w = less('weed') + less('vine'), rk = less('rock') + less('mud');
      if (w) sfx('weed', 0.8);
      if (rk) sfx('rock');
      pulled = w + rk;
      if (stats && pulled) stats.weeds += pulled;
    }
    for (const f of st.fx || []) sfx(f.k === 'row' || f.k === 'col' ? 'spray' : f.k === 'mud' ? 'rock' : f.k);
    if ((st.made || []).length) sfx('made');
    if (st.acorns) sfx('acorn');
    if (st.tiles) v.tiles = st.tiles;
    hud();
    if (delay) { anim.wait = delay; anim.pending = st.grid; } else applyGrid(v, st.grid);
  }

  function burst(v, i, color, n) {
    const r = Math.floor(i / v.COLS), c = i % v.COLS, cap = 150 / Math.max(1, views.length);
    for (let k = 0; k < n && v.parts.length < cap; k++) {
      const a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 3;
      v.parts.push({ x: c + 0.5, y: r + 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, life: 0.5 + Math.random() * 0.2, color: color || ART.COLORS[k % 6] });
    }
  }

  // A swap, from the remote, a finger on this screen, or a phone (who: the seat, or null for this screen's own touch).
  // While the board is still busy with the last move, it waits its turn (one per player), so nobody waits on anyone
  // else's combo to make theirs. A piece another player is holding on their phone can't be taken.
  // tags: the two pieces the player saw there (a phone is always a moment behind). If they have moved since, the swap goes
  // where they are now when they are still side by side, and otherwise it is refused, so no move is spent on other pieces.
  const tag = p => p ? (p.id % 1296).toString(36).padStart(2, '0') : '--';
  function attempt(v, a, b, who, tags) {
    if (!v || mode !== 'play' || v.state !== 'play') return false;
    const g = v.game, n = v.ROWS * v.COLS;
    if (!(a >= 0 && b >= 0 && a < n && b < n)) return false;
    if (!beside(v, a, b)) return false;
    v.idle = 0; v.hintMove = null; if (who) { awake(v, who); who.hint = null; }
    if (tags) {
      const seen = v.shown || [], find = t => seen.findIndex(p => p && tag(p) === t);
      if (tag(seen[a]) !== tags[0] || tag(seen[b]) !== tags[1]) { a = find(tags[0]); b = find(tags[1]); }
      if (a < 0 || b < 0 || !beside(v, a, b)) { feel(who, 'bad'); sfx('bad'); return false; }
    }
    if (heldByOther(v, a, b, who)) { refuse(v, a, b, who); return false; }
    if (v.anim) {
      const shown = v.shown || [], ids = [shown[a] && shown[a].id, shown[b] && shown[b].id];
      v.queue = v.queue.filter(x => x.who !== who); v.queue.push({ a, b, who, ids });
      return true;
    }
    const steps = g.trySwap(a, b);
    if (!steps) { refuse(v, a, b, who); return false; }
    feel(who, 'swap'); sfx('swap');
    if (who && !rivals()) v.round.add(who);
    hud();
    play(v, steps, () => afterMove(v), who);
    return true;
  }
  const beside = (v, a, b) => Math.abs(Math.floor(a / v.COLS) - Math.floor(b / v.COLS)) + Math.abs(a % v.COLS - b % v.COLS) === 1;
  const held = v => seats.filter(s => s.hold >= 0 && viewOf(s) === v);
  const heldByOther = (v, a, b, who) => held(v).some(s => s !== who && (s.hold === a || s.hold === b));
  function hold(v, s, i) { const p = (v.shown || [])[i]; if (!p) return letGo(v, s); s.hold = i; s.holdId = p.id; s.holdAt = performance.now(); if (seats.length > 1) v.dirty = true; }
  function letGo(v, s) { if (s.hold >= 0 && v && seats.length > 1) v.dirty = true; s.hold = -1; }
  // this player did something: they count for the team again
  function awake(v, s) { const was = s.still; s.still = 0; if (was >= AWAY && v) { v.dirty = true; hud(); } }
  // Teamwork's present: when everybody who is playing has made a swap, a Ladybug lands on the board. Somebody who has put
  // their phone down isn't waited for.
  const crew = v => seats.length > 1 && !rivals() ? seats.filter(s => v.round.has(s) || s.still < AWAY) : [];
  function present(v) {
    const c = crew(v);
    if (c.length < 2 || !c.every(s => v.round.has(s))) return null;
    v.round.clear();
    const steps = v.game.gift(); if (!steps) return null;
    const i = steps[0].made[0].i; steps[0].fx = [{ k: 'bug', r: -1, c: i % v.COLS, to: i }]; // it flies in from the top
    return steps;
  }
  function refuse(v, a, b, who) {
    const g = v.game, pa = g.grid[a], pb = g.grid[b];
    if (pa && v.disp.get(pa.id)) v.disp.get(pa.id).nudge = { to: b, t: 0.24 };
    if (pb && v.disp.get(pb.id)) v.disp.get(pb.id).nudge = { to: a, t: 0.24 };
    feel(who, 'bad'); sfx('bad');
  }
  function afterMove(v) {
    hud();
    const g = v.game;
    if (g.won()) {
      v.stars = g.stars(); v.queue = [];
      if (save.tries[level.n]) { delete save.tries[level.n]; store(); }
      if (!rivals()) mode = 'finale';
      v.state = 'finale';
      play(v, g.finale(), () => {
        hud();
        save.stars[level.n] = Math.max(save.stars[level.n] || 0, v.stars);
        save.best[level.n] = Math.max(save.best[level.n] || 0, g.score);
        store();
        v.state = 'win';
        if (rivals()) { feel(v.seat, 'win'); return roundCheck(); }
        for (const s of seats) feel(s, 'win');
        buzz([60, 40, 120]);
        mode = 'win'; card('win');
      });
      return;
    }
    if (g.lost()) {
      v.queue = []; v.state = 'lose';
      if (rivals()) { feel(v.seat, 'lose'); return roundCheck(); }
      save.tries[level.n] = (save.tries[level.n] || 0) + 1; store();
      mode = 'lose'; card('lose');
      return;
    }
    const bug = present(v);
    if (bug) { play(v, bug, () => afterMove(v)); hud(); return; }
    // the next waiting swap, if its pieces are still side by side (they may have come down together)
    while (v.queue.length) {
      const x = v.queue.shift(), [a, b] = x.ids.map(id => g.grid.findIndex(p => p && p.id === id));
      if (a >= 0 && b >= 0 && beside(v, a, b)) { if (attempt(v, a, b, x.who)) break; }
      else feel(x.who, 'bad');
    }
    tell();
  }
  // Rivals: when every board is done (won, out of moves, or its player left), the results.
  function roundCheck() {
    tell();
    if (!rivals() || views.some(v => v.state === 'play' || v.state === 'finale')) return;
    mode = 'rend'; card('rend');
  }

  // Haptics: the phone of the player it happened to buzzes (and glows); this screen buzzes for its own touches.
  const LOCAL = { swap: 12, bad: [10, 40, 10], made: 30, boom: 20, win: [60, 40, 120] };
  function feel(who, kind) {
    if (who && who.phone != null) return sendTo(who.phone, 'H ' + kind);
    if (LOCAL[kind]) buzz(LOCAL[kind]);
  }

  // ---------- HUD and cards ----------
  const goalIcon = g => g.k === 't' ? spriteOf(g.t, 0) : g.k === 'weed' ? TILE.weedIcon : g.k === 'rock' ? TILE.rock1 : g.k === 'mud' ? TILE.mud : g.k === 'vine' ? TILE.vine : 31;
  function iconCanvas(k, px) {
    const c = document.createElement('canvas'), d = Math.round(px * (window.devicePixelRatio || 1));
    c.width = c.height = d; c.style.width = c.style.height = px + 'px';
    const x = c.getContext('2d');
    if (A) x.drawImage(atlas, (k % AC) * A, Math.floor(k / AC) * A, A, A, 0, 0, d, d);
    return c;
  }
  function goalsHtml(target, game, bars) {
    target.innerHTML = '';
    if (!game) return;
    for (const g of game.goals) {
      const el = document.createElement('div'); el.className = 'goal' + (g.got >= g.n ? ' met' : '');
      el.append(iconCanvas(goalIcon(g), 64));
      const n = document.createElement('b'); n.textContent = g.got >= g.n ? '✓' : String(g.n - g.got);
      el.append(n);
      if (bars) { const b = document.createElement('div'); b.className = 'bar'; b.innerHTML = `<i style="width:${Math.round(100 * g.got / Math.max(1, g.n))}%"></i>`; el.append(b); }
      target.append(el);
    }
  }
  let lastHud = '';
  function hud() {
    const v = views[0]; if (!v || rivals()) return;
    const game = v.game;
    const key = game.movesLeft() + '|' + game.goals.map(g => g.got + '/' + g.n).join(',') + '|' + level.n + '|' + A;
    $('moves').textContent = game.movesLeft();
    $('lvl').textContent = level.n;
    $('score').textContent = game.score.toLocaleString();
    $('hud').classList.toggle('low', game.movesLeft() <= 3 && !game.won());
    const c = crew(v), look = c.map(s => { const L = lookOf(s), ok = v.round.has(s); return `<i class="pat-${L.pattern}${ok ? ' ok' : ''}" style="--me:${L.color};--mk:${markOn(L.color)}">${L.face}</i>`; }).join('');
    if ($('crewWho').dataset.k !== look) { $('crewWho').dataset.k = look; $('crewWho').innerHTML = look; }
    $('crew').hidden = c.length < 2;
    if (key === lastHud) return;
    lastHud = key;
    goalsHtml($('goals'), game);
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
  // a person's chip: face in their colour and pattern, and their name
  { const c = $('crewBug'); c.width = c.height = 96; const x = c.getContext('2d'); x.translate(48, 54); ART.ladybug(x, 96, 0, 0, 0.34); }
  const chip = (s, extra) => { const L = lookOf(s); return `<span class="who" style="--me:${L.color};--mk:${markOn(L.color)}"><i class="pat-${L.pattern}">${L.face}</i><span>${esc(L.name)}</span>${extra || ''}</span>`; };
  // Teamwork's end card: one fun badge each, never a ranking. Each player gets the badge they lead in, one per badge.
  const BADGES = [['weeds', '🌱', 'Weed puller'], ['combo', '🔥', 'Combo maker'], ['made', '✨', 'Special maker'], ['pieces', '🍓', 'Matchmaker']];
  function badges() {
    const left = seats.filter(s => s.stats), out = new Map();
    for (const [k, icon, name] of BADGES) {
      const free = left.filter(s => !out.has(s) && s.stats[k] > 0).sort((a, b) => b.stats[k] - a.stats[k]);
      if (free[0]) out.set(free[0], icon + ' ' + name);
    }
    for (const s of left) if (!out.has(s)) out.set(s, '🤝 Helper');
    return out;
  }
  // the pick card's third button: is someone playing with the remote too?
  const REMOTE = () => !seats.some(s => s.phone != null) ? null
    : home() ? { id: 'phones', name: 'Just phones', icon: '📱', line: TV ? 'Nobody is on the remote' : 'Nobody plays on this screen' }
      : seats.length < MAX_SEATS ? { id: 'remote', name: TV ? 'Remote plays too' : 'This screen plays too', icon: '🎮', line: 'One more player' } : null;
  let cardButtons = [], cardSel = 0, cardKind = '';
  function card(kind) {
    const el = $('card');
    cardKind = kind || '';
    if (!kind) { el.hidden = true; cardButtons = []; tell(); return; }
    const v = views[0], game = v && v.game;
    let html = '';
    const team = seats.length > 1 && !rivals();
    if (kind === 'pick') {
      html = `<div class="pickh">${seats.map(s => chip(s)).join('')}</div><div class="picks">${MODES.list.map(m => `<button data-a="${m.id}" class="mpick"><i>${m.icon}</i><b>${esc(m.name)}</b></button>`).join('')}</div>${REMOTE() ? `<button data-a="${REMOTE().id}" class="hpick">${REMOTE().icon} ${esc(REMOTE().name)}</button>` : ''}`;
    } else if (kind === 'intro') {
      const extra = game.level.extra || 0;
      html = `<div class="head"><span class="badge">${level.n}</span>${seats.length > 1 ? `<span class="modeTag">${MODES.of(save.play).icon} ${esc(MODES.of(save.play).name)}</span>` : ''}
        <div class="movesline"><span class="mv">${game.moves - extra}</span>${extra ? `<span class="mv extra">+${extra}</span>` : ''}<span class="swapicon">⇄</span></div></div><div class="goals big" id="cardGoals"></div>
        ${level.how ? '<canvas class="how"></canvas>' : ''}
        <div class="btns"><button data-a="go" class="go">${ICON.play}</button></div>`;
    } else if (kind === 'win') {
      const st = v.stars, bs = team ? badges() : null;
      html = `<div class="stars">${[1, 2, 3].map(k => `<span class="${k <= st ? 'on' : ''}">★</span>`).join('')}</div>
        <div class="scoreline">${game.score.toLocaleString()}</div>
        ${bs ? `<div class="team">${seats.map(s => chip(s, `<em>${bs.get(s) || ''}</em>`)).join('')}</div>` : ''}
        <div class="btns">${LEVELS.indexOf(level) < LEVELS.length - 1 ? `<button data-a="next" class="go">${ICON.next}</button>` : ''}<button data-a="again">${ICON.again}</button><button data-a="map">${ICON.home}</button></div>`;
    } else if (kind === 'lose') {
      html = `<div class="loseh">${howClose(game)}</div><div class="goals big bars" id="cardGoals"></div>
        <div class="btns"><button data-a="again" class="go">${ICON.again}${help(level.n) ? `<span class="more">+${help(level.n)} ⇄</span>` : ''}</button><button data-a="map">${ICON.home}</button></div>`;
    } else if (kind === 'pause') {
      html = `<div class="head"><span class="badge">${level.n}</span></div>
        <div class="btns"><button data-a="resume" class="go">${ICON.play}</button><button data-a="again">${ICON.again}</button><button data-a="map">${ICON.home}</button><button data-a="sound" class="soundBtn"></button></div>`;
    } else if (kind === 'rend') {
      const rows = rivalsRows();
      html = `<div class="crown">👑</div><div class="rows">${rows.map(r => `<div class="row${r.score === rows[0].score ? ' win' : ''}">${chip(r.seat)}<span class="st">${r.state === 'win' ? '★'.repeat(r.stars) : '–'}</span><b>${r.score.toLocaleString()}</b></div>`).join('')}</div>
        <div class="btns">${LEVELS.indexOf(level) < LEVELS.length - 1 && save.stars[level.n] ? `<button data-a="next">${ICON.next}</button>` : ''}<button data-a="again" class="go">${ICON.again}</button><button data-a="map">${ICON.home}</button></div>`;
    }
    el.className = 'card ' + kind; el.innerHTML = html; el.hidden = false;
    const g = $('cardGoals'); if (g) goalsHtml(g, game, kind === 'lose');
    const pic = el.querySelector('.how'); if (pic) howInto(pic);
    soundIcon();
    if (kind === 'win' || kind === 'rend') sfx('win'); else if (kind === 'lose') sfx('lose');
    cardButtons = Array.from(el.querySelectorAll('button')); cardSel = kind === 'pick' ? Math.max(0, MODES.list.findIndex(m => m.id === save.play)) : Math.max(0, cardButtons.findIndex(b => b.classList.contains('go')));
    cardButtons.forEach((b, k) => { b.onclick = () => act(b.dataset.a); b.onpointerenter = () => { cardSel = k; markCard(); }; });
    markCard();
  }
  // how near a lost go came to the goals, and the start card's little picture of what is new on this level
  const howFar = game => game.goals.reduce((n, g) => n + g.got / Math.max(1, g.n), 0) / game.goals.length;
  const howClose = game => howFar(game) >= 0.85 ? 'So close!' : 'Good try!';
  function howInto(c) {
    const z = ART.howSize(level.how), u = Math.min(innerWidth, innerHeight) / 100, s = Math.min(11 * u, 19 * u / z.h, 62 * u / z.w), k = window.devicePixelRatio || 1;
    c.width = Math.ceil(z.w * s * k); c.height = Math.ceil(z.h * s * k); c.style.width = z.w * s + 'px'; c.style.height = z.h * s + 'px';
    ART.drawHow(c.getContext('2d'), s * k, level.how);
  }
  // Rivals results, top score first (a board whose goals were met beats the same score without)
  function rivalsRows() {
    return views.map(v => ({ seat: v.seat, score: v.game.score, state: v.state, stars: v.stars })).sort((a, b) => b.score - a.score);
  }
  function markCard() { cardButtons.forEach((b, k) => b.classList.toggle('sel', k === cardSel)); tell(); }
  function cardMove(d) { if (!cardButtons.length) return; cardSel = (cardSel + d + cardButtons.length) % cardButtons.length; markCard(); sfx('click', 0.6); }
  function act(a) {
    if (a === 'sound') return soundCycle();
    sfx('click');
    if (a === 'team' || a === 'rivals') { save.play = a; picked = true; store(); modeButton(); const l = pendingLevel || level; if (l) begin(l); else showMap(mapSel); return; }
    if (a === 'phones' || a === 'remote') { if (a === 'phones') homeOut(); else homeIn(); if (seats.length > 1) card('pick'); else { const l = pendingLevel || level; if (l) begin(l); else showMap(mapSel); } return; }
    if (a === 'go' || a === 'resume') { card(null); mode = 'play'; for (const v of views) v.idle = 0; tell(); }
    else if (a === 'again') startOver(level);
    else if (a === 'next') { const n = LEVELS.indexOf(level) + 1; if (LEVELS[n]) startOver(LEVELS[n]); else showMap(); }
    else if (a === 'map') showMap(mode === 'win' || mode === 'rend' ? null : LEVELS.indexOf(level));
  }
  // again or next: the same group plays on in the same way, unless the group changed (then it picks again)
  function startOver(l) { if (seats.length > 1 && !picked) { pendingLevel = l; mode = 'pick'; card('pick'); } else begin(l); }

  // ---------- input ----------
  const DIRS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  // who: the seat pressing (the remote is seat 0). Menus are shared; on a board each seat moves its own cursor.
  function key(k, who) {
    if (k === 'Back') return back();
    if (mode === 'map') {
      const base = area * PER_AREA, open = Math.min(maxOpen(), base + PER_AREA - 1);
      if (mapSel === -1) { // on the sound button
        if (k === 'Enter') soundCycle();
        else if (k === 'ArrowLeft' && !$('mapMode').hidden) { mapSel = -2; markMap(); sfx('click', 0.6); }
        else if (k === 'ArrowDown' || k === 'ArrowLeft') { mapSel = mapBack; markMap(); sfx('click', 0.6); }
        return;
      }
      if (mapSel === -2) { // on the Teamwork / Rivals button
        if (k === 'Enter') toggleMode();
        else if (k === 'ArrowRight') { mapSel = -1; markMap(); sfx('click', 0.6); }
        else if (k === 'ArrowDown' || k === 'ArrowLeft') { mapSel = mapBack; markMap(); sfx('click', 0.6); }
        return;
      }
      if (k === 'Enter') { sfx('click'); return startLevel(LEVELS[mapSel]); }
      if (DIRS[k]) {
        // follow the path: the stone in that direction that is closest
        const [x0, y0] = stonePos(mapSel), [dr, dc] = DIRS[k];
        let best = -1, bd = 1e9;
        for (let j = base; j <= open; j++) {
          if (j === mapSel) continue;
          const [x, y] = stonePos(j), vx = x - x0, vy = y - y0;
          const along = dc ? vx * dc : vy * dr, side = dc ? Math.abs(vy) : Math.abs(vx);
          if (along <= 0.01) continue;
          const d = along + side * 2.5;
          if (d < bd) { bd = d; best = j; }
        }
        if (best >= 0) { mapSel = best; markMap(); sfx('click', 0.6); }
        else if ((k === 'ArrowRight' && flip(1)) || (k === 'ArrowLeft' && flip(-1))) return; // off the side: the next page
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
    if (!who) { // the remote, on a board
      if (mode !== 'play') return;
      homeUsed = true;
      const was = home(); who = was || homeIn(); if (!who) return;
      if (!was) { cursorShown = true; return; } // the press that brings it back only shows its cursor
    }
    const v = viewOf(who);
    if (mode !== 'play' || !v || v.state !== 'play') return;
    cursorShown = true; v.idle = 0; awake(v, who); v.hintMove = who.hint = null;
    const COLS = v.COLS, ROWS = v.ROWS, g = v.game;
    if (k === 'Enter') {
      const i = v.cur.r * COLS + v.cur.c, p = v.shown[i];
      if (v.lifted) { v.lifted = false; letGo(v, who); }
      else if (p && !g.vine[i] && g.open(i)) { v.lifted = true; v.liftId = p.id; hold(v, who, i); buzz(8); }
      return;
    }
    if (!DIRS[k]) return;
    const [dr, dc] = DIRS[k];
    if (v.lifted) {
      v.lifted = false; letGo(v, who);
      const r = v.cur.r + dr, c = v.cur.c + dc;
      if (r >= 0 && c >= 0 && r < ROWS && c < COLS) { attempt(v, v.cur.r * COLS + v.cur.c, r * COLS + c, who); v.cur = { r, c }; }
      return;
    }
    let r = v.cur.r + dr, c = v.cur.c + dc;
    while (r >= 0 && c >= 0 && r < ROWS && c < COLS && g.hole[r * COLS + c]) { r += dr; c += dc; }
    if (r >= 0 && c >= 0 && r < ROWS && c < COLS) v.cur = { r, c };
  }
  function back() {
    if (mode === 'play') { mode = 'pause'; card('pause'); return true; }
    if (mode === 'pause') { act('resume'); return true; }
    if (mode === 'win' || mode === 'rend') { showMap(); return true; } // the next level is picked
    if (mode === 'intro' || mode === 'lose') { showMap(LEVELS.indexOf(level)); return true; }
    if (mode === 'pick') { if (level) begin(level); else showMap(mapSel); return true; }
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
    for (const v of views) {
      const x = (e.clientX * DPR - v.BX) / v.S, y = (e.clientY * DPR - v.BY) / v.S;
      if (x >= 0 && y >= 0 && x < v.COLS && y < v.ROWS) return { v, r: Math.floor(y), c: Math.floor(x), x, y };
    }
    return null;
  };
  cv.addEventListener('pointerdown', e => {
    if (mode !== 'play' || !$('card').hidden) return;
    const p = cellAt(e); if (!p) { for (const v of views) v.sel = -1; return; }
    const v = p.v, COLS = v.COLS;
    homeUsed = true; homeIn();
    const me = rivals() ? v.seat : home(), shown = v.shown || [];
    if (me) awake(v, me);
    cursorShown = false; v.idle = 0; v.hintMove = null;
    const i = p.r * COLS + p.c;
    if (v.sel >= 0 && v.sel !== i) {
      const sr = Math.floor(v.sel / COLS), sc = v.sel % COLS;
      if (Math.abs(sr - p.r) + Math.abs(sc - p.c) === 1) { const a = v.sel; v.sel = -1; attempt(v, a, i, me); return; }
    }
    drag = { v, i, me, tags: shown.map(tag), x: p.x, y: p.y, id: e.pointerId };
    v.sel = shown[i] && !v.game.vine[i] ? i : -1; v.selId = v.sel >= 0 ? shown[i].id : 0;
    try { cv.setPointerCapture(e.pointerId); } catch (er) {}
  });
  cv.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const v = drag.v, x = (e.clientX * DPR - v.BX) / v.S, y = (e.clientY * DPR - v.BY) / v.S, dx = x - drag.x, dy = y - drag.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 0.35) return;
    const r = Math.floor(drag.i / v.COLS), c = drag.i % v.COLS;
    const [rr, cc] = Math.abs(dx) > Math.abs(dy) ? [r, c + Math.sign(dx)] : [r + Math.sign(dy), c];
    const from = drag.i, to = rr * v.COLS + cc, { me, tags } = drag; drag = null; v.sel = -1;
    if (rr >= 0 && cc >= 0 && rr < v.ROWS && cc < v.COLS) attempt(v, from, to, me, [tags[from], tags[to]]);
  });
  const endDrag = () => { drag = null; };
  cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
  $('pauseBtn').onclick = () => { sfx('click'); back(); };
  $('mapSound').onclick = () => soundCycle();
  $('areaPrev').onclick = () => flip(-1); $('areaNext').onclick = () => flip(1);
  $('mapMode').onclick = () => toggleMode();

  // ---------- drawing ----------
  function draw(dt, now) {
    ctx.drawImage(bg, 0, 0);
    if (!views.length || mode === 'map') return;
    for (const v of views) drawView(v, now);
  }
  const PAT_DASH = { Stripes: [], Dots: [0.02, 0.16], Checks: [0.22, 0.1], Zigzag: [0.1, 0.06, 0.02, 0.06], Grid: [0.3, 0.06], Waves: [0.14, 0.14] };
  function drawView(v, now) {
    const { BX, BY, COLS, ROWS, tiles, game } = v, s = v.S;
    // ground layer: weeds, rocks, mud
    for (let i = 0; i < tiles.weed.length; i++) {
      const x = BX + (i % COLS + 0.5) * s, y = BY + (Math.floor(i / COLS) + 0.5) * s;
      if (tiles.weed[i]) sprite(ctx, tiles.weed[i] > 1 ? TILE.weed2 : TILE.weed1, x, y, 1.04);
      if (tiles.rock[i]) sprite(ctx, tiles.rock[i] > 1 ? TILE.rock2 : TILE.rock1, x, y);
      if (tiles.mud[i]) sprite(ctx, TILE.mud, x, y);
    }
    // pieces (clipped to the board so new ones slide in from above it)
    ctx.save(); ctx.beginPath(); ctx.rect(BX - s * 0.2, BY, s * (COLS + 0.4), s * (ROWS + 0.4)); ctx.clip();
    const me = home(), remote = !!me && (!rivals() || v.seat === me), tip = v.hintMove || (remote && viewOf(me) === v && !v.anim && me.hint); // (with others playing, the remote's own hint shows here; phones show theirs)
    const hintIds = tip && !v.anim ? tip.map(i => game.grid[i] && game.grid[i].id) : [], lean = Math.max(0, Math.sin(now * 5)) * 0.24;
    for (const [id, d] of v.disp) {
      let x = BX + (d.c + 0.5) * s, y = BY + (d.r + 0.5) * s, sc = 1, al = null;
      if (d.pop > 0) { sc = Math.max(0.01, d.pop / 0.16) * 1.1; al = Math.min(1, d.pop / 0.1); }
      if (d.grow > 0) sc = 1 + Math.sin((0.25 - d.grow) / 0.25 * Math.PI) * 0.25;
      if (d.land > 0) { y += d.land * s * 0.25; sc *= 1 - d.land * 0.3; }
      if (d.nudge) {
        const tr = Math.floor(d.nudge.to / COLS), tc = d.nudge.to % COLS, k = Math.sin((0.24 - d.nudge.t) / 0.24 * Math.PI) * 0.35;
        x += (tc - d.c) * k * s; y += (tr - d.r) * k * s;
      }
      const i = d.tr * COLS + d.tc;
      if (remote && v.lifted && cursorShown && d.tr === v.cur.r && d.tc === v.cur.c && !v.anim) sc *= 1.12 + Math.sin(now * 8) * 0.03;
      const h = hintIds.indexOf(id);
      if (h >= 0) { const to = tip[1 - h]; x += (to % COLS - d.tc) * lean * s; y += (Math.floor(to / COLS) - d.tr) * lean * s; } // the hint: the two lean towards each other
      sprite(ctx, spriteOf(d.t, d.sp), x, y, sc, al);
      if (tiles.vine[i] && d.r === d.tr) sprite(ctx, TILE.vine, x, y, 1.02);
    }
    ctx.restore();
    // selection on touch
    if (v.sel >= 0 && !v.anim) ring(v, Math.floor(v.sel / COLS), v.sel % COLS, '#fff', now);
    // the remote's cursor (seat 0), in its player's colour when others are playing
    const multi = seats.length > 1;
    if (remote && cursorShown && (TV || mode === 'play') && v.state === 'play') ring(v, v.cur.r, v.cur.c, multi ? lookOf(me).color : v.lifted ? '#ffd23a' : '#fff', now, multi ? me : null, v.lifted);
    // each phone's finger: a ring in that person's colour and pattern, with their face
    for (const st of seats) {
      if (st.hover < 0 || viewOf(st) !== v || (st.hold < 0 && now * 1000 - st.hoverAt > 1500)) continue;
      if (st === me && cursorShown && TV) continue;
      ring(v, Math.floor(st.hover / COLS), st.hover % COLS, lookOf(st).color, now, st, st.hold >= 0);
    }
    // effects
    for (const f of v.fx) drawFx(v, f);
    // particles
    for (const p of v.parts) {
      ctx.globalAlpha = Math.min(1, p.life * 2.5); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(BX + p.x * s, BY + p.y * s, s * 0.07, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (v.head) drawHead(v);
  }
  function ring(v, r, c, color, now, who, held) {
    const s = v.S, x = v.BX + c * s, y = v.BY + r * s, w = s * (0.06 + Math.sin(now * 6) * 0.01) * (held ? 1.4 : 1);
    ctx.lineWidth = w * 2.2; ctx.strokeStyle = '#3a2416';
    ctx.beginPath(); ctx.roundRect(x + w, y + w, s - 2 * w, s - 2 * w, s * 0.18); ctx.stroke();
    ctx.lineWidth = w; ctx.strokeStyle = color; ctx.stroke();
    if (!who) return;
    // the person's pattern as the ring's dashes (so two players never look alike, colour or not), and their face
    const L = lookOf(who), dash = PAT_DASH[L.pattern] || [];
    if (dash.length) { ctx.setLineDash(dash.map(d => d * s)); ctx.lineWidth = w * 0.7; ctx.strokeStyle = lightCol(color) ? '#3a2416' : '#fff'; ctx.stroke(); ctx.setLineDash([]); }
    ctx.font = `${Math.round(s * 0.34)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x + s * 0.12, y + s * 0.12, s * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = s * 0.04; ctx.strokeStyle = '#3a2416'; ctx.stroke();
    ctx.fillText(L.face, x + s * 0.12, y + s * 0.14);
  }
  // Rivals: each board's strip: the player, the moves left, the goals and the score; and when it's done, how it went
  function drawHead(v) {
    const h = v.head, s = v.S, g = v.game, L = lookOf(v.seat), cy = h.y + h.h / 2, fs = Math.round(h.h * 0.62);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = L.color; ctx.beginPath(); ctx.arc(h.x + h.h * 0.55, cy, h.h * 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = h.h * 0.06; ctx.strokeStyle = '#3a2416'; ctx.stroke();
    ctx.textAlign = 'center'; ctx.font = `${Math.round(h.h * 0.5)}px sans-serif`; ctx.fillStyle = '#000'; ctx.fillText(L.face, h.x + h.h * 0.55, cy + h.h * 0.03);
    const text = (t, x, align, color, size) => {
      ctx.textAlign = align; ctx.font = `${size || fs}px SS, sans-serif`; ctx.lineJoin = 'round';
      ctx.lineWidth = (size || fs) * 0.16; ctx.strokeStyle = '#3a2416'; ctx.strokeText(t, x, cy); ctx.fillStyle = color || '#fff'; ctx.fillText(t, x, cy);
    };
    text(L.name, h.x + h.h * 1.1, 'left', '#fff', Math.round(fs * 0.8));
    // moves and goals in the middle, score on the right
    let x = h.x + h.w * 0.42;
    text(g.movesLeft() + '⇄', x, 'center', g.movesLeft() <= 3 ? '#ff8a7a' : '#ffd23a');
    x += fs * 1.6;
    for (const gl of g.goals) {
      sprite(ctx, goalIcon(gl), x, cy, h.h * 0.75 / A);
      text(gl.got >= gl.n ? '✓' : String(gl.n - gl.got), x + h.h * 0.45, 'left', gl.got >= gl.n ? '#7dff6a' : '#fff', Math.round(fs * 0.8));
      x += h.h * 1.6;
    }
    text(g.score.toLocaleString(), h.x + h.w - h.h * 0.3, 'right', '#fff');
    if (v.nap != null && v.state === 'play') { // everybody else is done and this player has gone quiet
      ctx.fillStyle = 'rgba(30,20,10,.45)'; ctx.fillRect(v.BX, v.BY, s * v.COLS, s * v.ROWS);
      text2(v, '💤 ' + v.nap, 0, 1.5);
    }
    if (v.state === 'win' || v.state === 'lose' || v.state === 'left') {
      ctx.fillStyle = 'rgba(30,20,10,.55)'; ctx.fillRect(v.BX, v.BY, s * v.COLS, s * v.ROWS);
      const mid = v.BY + s * v.ROWS / 2, best = mode === 'rend' && rivalsRows()[0].score === g.score; // (a tie: a crown each)
      ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      ctx.font = `${Math.round(s * 1.4)}px sans-serif`; ctx.fillStyle = '#ffd23a';
      if (best) ctx.fillText('👑', v.BX + s * v.COLS / 2, mid - s * 1.6);
      ctx.lineWidth = s * 0.16; ctx.lineJoin = 'round'; ctx.strokeStyle = '#3a2416';
      ctx.font = `${Math.round(s * 1.1)}px SS, sans-serif`;
      const t = v.state === 'win' ? '★'.repeat(v.stars) : v.state === 'left' ? (v.slept ? '💤' : '👋') : '0 ⇄';
      ctx.strokeText(t, v.BX + s * v.COLS / 2, mid); ctx.fillText(t, v.BX + s * v.COLS / 2, mid);
      ctx.fillStyle = '#fff'; const sc = g.score.toLocaleString();
      ctx.strokeText(sc, v.BX + s * v.COLS / 2, mid + s * 1.3); ctx.fillText(sc, v.BX + s * v.COLS / 2, mid + s * 1.3);
    }
  }
  function text2(v, t, dy, size) {
    const s = v.S, x = v.BX + s * v.COLS / 2, y = v.BY + s * (v.ROWS / 2 + dy);
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = s * 0.16; ctx.strokeStyle = '#3a2416'; ctx.fillStyle = '#fff';
    ctx.font = `${Math.round(s * size)}px SS, sans-serif`; ctx.strokeText(t, x, y); ctx.fillText(t, x, y);
  }
  function drawFx(v, f) {
    const { BX, BY, COLS, ROWS } = v, s = v.S, cx = c => BX + (c + 0.5) * s, cy = r => BY + (r + 0.5) * s;
    if (f.k === 'row' || f.k === 'col') {
      const t = f.age / 0.3, a = Math.max(0, 1 - t);
      ctx.globalAlpha = a; ctx.fillStyle = '#e8f6ff';
      const h = s * (0.5 + t * 0.3);
      ctx.beginPath();
      if (f.k === 'row') ctx.roundRect(BX, cy(f.r) - h / 2, s * COLS, h, h / 2); else ctx.roundRect(cx(f.c) - h / 2, BY, h, s * ROWS, h / 2);
      ctx.fill(); ctx.strokeStyle = '#3d8bff'; ctx.lineWidth = s * 0.06; ctx.stroke(); ctx.globalAlpha = 1;
    } else if (f.k === 'bomb') {
      const t = f.age / 0.3;
      ctx.globalAlpha = Math.max(0, 1 - t); ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = s * 0.18;
      ctx.beginPath(); ctx.arc(cx(f.c), cy(f.r), s * (0.4 + t * (f.n + 0.6)), 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    } else if (f.k === 'bug' && f.to >= 0) {
      const t = Math.min(1, f.age / 0.34), tr = Math.floor(f.to / COLS), tc = f.to % COLS;
      const x = cx(f.c + (tc - f.c) * t), y = cy(f.r + (tr - f.r) * t) - Math.sin(t * Math.PI) * s * 1.2;
      if (t < 1) { ctx.save(); ctx.translate(x, y); ART.ladybug(ctx, s, 0, 0, 0.26); ctx.restore(); }
    } else if (f.k === 'bloom') {
      const a = Math.max(0, 1 - f.age / 0.4);
      ctx.globalAlpha = a; ctx.lineWidth = s * 0.08; ctx.lineCap = 'round';
      f.cells.forEach((i, k) => { ctx.strokeStyle = ART.COLORS[k % 6]; ctx.beginPath(); ctx.moveTo(cx(f.c), cy(f.r)); ctx.lineTo(cx(i % COLS), cy(Math.floor(i / COLS))); ctx.stroke(); });
      ctx.globalAlpha = 1;
    }
  }

  // Rivals: a phone that was put down must not hold up the results. Once every other board is done, a player who has been
  // quiet for AWAY seconds gets a countdown of 10, and any touch stops it. What they scored still counts.
  function naps(dt) {
    if (!rivals() || mode !== 'play') return;
    const quiet = v => v.state === 'play' && !v.anim && v.seat.still >= AWAY, over = v => v.state === 'win' || v.state === 'lose';
    const wait = views.some(over) && views.every(v => over(v) || v.state === 'left' || quiet(v));
    let gone = false;
    for (const v of views) {
      const was = v.nap;
      if (wait && quiet(v)) { v.napT += dt; v.nap = Math.max(0, Math.ceil(10 - v.napT)); } else { v.napT = 0; v.nap = null; }
      if (v.nap !== was) { v.dirty = true; if (was == null) feel(v.seat, 'boom'); }
      if (v.nap === 0) { v.nap = null; v.slept = true; v.state = 'left'; v.queue = []; gone = true; }
    }
    if (gone) roundCheck();
  }
  // how long before a hint: at once on the very first swap anybody makes, 7 seconds after that
  const hintWait = v => level && level.n === 1 && !save.stars[1] && !v.game.movesUsed ? 1.5 : 7;
  function update(dt) {
    if (mode === 'pause') return; // everything waits, falling pieces too
    naps(dt);
    for (const s of seats) if (s.hold >= 0 && performance.now() - s.holdAt > HOLD_MS) letGo(viewOf(s), s);
    if (mode === 'play' && !homeUsed && home() && (playT += dt) > IDLE) homeOut();
    for (const v of views) {
      for (const d of v.disp.values()) {
        if (d.pop > 0) { d.pop -= dt; if (d.pop <= 0) { d.pop = 0; if (d.tr == null || !onGrid(v, d)) d.dead = true; } }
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
      for (const [id, d] of v.disp) if (d.dead) v.disp.delete(id);
      for (const p of v.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 9 * dt; p.life -= dt; }
      v.parts = v.parts.filter(p => p.life > 0);
      for (const f of v.fx) f.age += dt;
      v.fx = v.fx.filter(f => f.age < 0.45);
      runAnim(v, dt);
      if (mode === 'play' && v.state === 'play' && $('card').hidden) for (const s of seats) if (viewOf(s) === v) {
        const was = s.still; s.still += dt; if (was < AWAY && s.still >= AWAY) { v.dirty = true; hud(); }
        if (s.still > hintWait(v) && !v.anim && !works(v, s.hint)) { s.hint = tipFor(v, s); v.dirty = true; } // the board moved on, or it's time for one
      }
      if (mode === 'play' && !v.anim && v.state === 'play' && $('card').hidden) {
        v.idle += dt;
        if (v.idle > hintWait(v) && !v.hintMove) v.hintMove = v.game.bestMoves()[0] || null;
      }
    }
  }
  // A hint for one player, on their own screen, the swap that helps the goals most: a quick partner's swaps must not keep it from a slow one. Nobody gets the same as somebody else.
  const works = (v, m) => !!m && v.game.canSwap(m[0], m[1]) && v.game.swapWorks(m[0], m[1]);
  function tipFor(v, s) {
    const all = v.game.bestMoves(), used = new Set(seats.filter(o => o !== s && o.hint && viewOf(o) === v).flatMap(o => o.hint)), free = all.filter(m => !m.some(i => used.has(i)));
    return free[0] || all[0] || null;
  }
  function onGrid(v, d) { const p = v.game.grid[d.tr * v.COLS + d.tc]; return p && v.disp.get(p.id) === d; }

  // ---------- phones as controllers (link.js), the party kit ----------
  // A phone opens controller.html (the QR code, or the start page's "Be a controller"), and from then on finds this
  // screen by itself. Each phone shows a small copy of its board to drag pieces on, and a copy of the TV's screen
  // (map, cards, the mode pick) to tap. Messages, phone to TV:
  //   W a b x y swap cells a and b, where the phone saw pieces x and y (see tag)   C i | C -1   finger down on cell i (holds it) | lifted
  //   M ...     a tap on the phone's copy of the screen: M a <action>, M lv <k> (0 is level 1), M area 1|-1, M mode, M back
  //   K key 0|1 a remote key   F i  pick a family member   N i what value  edit yourself   P t  ping (link.js echoes)
  // TV to phone: JSON state {v, mode, play, player, me, fam, faces, colors, patterns, menu, board}, 'B ' + JSON of
  // the board's cells and HUD whenever they change, and 'H kind' to buzz (swap, bad, made, boom, win, lose).
  const LINK_V = 2;
  const SITE = /^https?:$/.test(location.protocol) && !/\.invalid$|appassets/.test(location.hostname) ? new URL('.', location.href).href : 'https://technickal1.github.io/house-horde/sprout-swap/';
  const phones = new Map(); // link number -> seat (or null: all four seats taken)
  let host = null;
  const fakes = new Set(), sentTo = new Map(); let fakeHook = null; // pretend phones (tests only: ssDebug.phones)
  function sendTo(n, t) {
    if (fakes.has(n)) { if (!sentTo.has(n)) sentTo.set(n, []); sentTo.get(n).push(t); if (fakeHook) fakeHook(n, t); return; }
    if (host) host.send(n, t);
  }
  const roomCode = String(1000 + (crypto.getRandomValues(new Uint16Array(1))[0] % 9000));
  const secret = (() => { let s = localStorage.getItem(PREFIX + 'secret2'); if (!s) { s = Array.from(crypto.getRandomValues(new Uint8Array(20)), b => b.toString(16).padStart(2, '0')).join(''); try { localStorage.setItem(PREFIX + 'secret2', s); } catch (e) {} } return s; })();
  function seatFor() {
    if (seats.length >= MAX_SEATS && !homeUsed && (mode !== 'play' || playT > IDLE)) homeOut(); // full, but nobody is using the remote
    if (seats.length >= MAX_SEATS) return null;
    let k = 1; while (seats.some(s => s.n === k)) k++;
    const s = newSeat(k); seats.push(s); seats.sort((a, b) => a.n - b.n);
    picked = false; // a new group: they pick again
    return s;
  }
  function leave(s) {
    seats.splice(seats.indexOf(s), 1);
    if (seats.length < 2) picked = false; // (the next group picks again)
    const v = rivals() && views.find(x => x.seat === s);
    if (v && (v.state === 'play' || v.state === 'finale')) { v.state = 'left'; v.queue = []; roundCheck(); }
  }
  // How this phone's seat looks, the family list and what it shows now
  function stateFor(s) {
    const o = { v: LINK_V, mode, play: MODES.of(save.play).name };
    if (!s) return Object.assign(o, { full: true });
    const L = lookOf(s);
    o.player = { n: s.n + 1, name: L.name, face: L.face, color: L.color, pattern: L.pattern, many: seats.length > 1 };
    o.me = s.m;
    o.fam = family.map((m, i) => ({ name: m.n, face: m.e, color: m.c, pattern: PATS[m.p], taken: !!playedBy(i) && s.m !== i, playing: !!playedBy(i) }));
    o.faces = FACES; o.colors = PAL; o.patterns = PATS;
    const v = viewOf(s);
    if (views.length && !v) o.wait = true; // joined in the middle of a Rivals round: in from the next one
    o.menu = menuFor();
    if (v && !o.menu && (mode === 'play' || mode === 'finale')) o.board = { rows: v.ROWS, cols: v.COLS, state: v.state, level: level.n };
    return o;
  }
  // a copy of what's on the TV, to tap
  function menuFor() {
    if (mode === 'map') return { k: 'map', at: mapSel, area: AREAS[area].name, prev: areaOpen(area - 1), next: AREAS[area + 1] ? (areaOpen(area + 1) ? 1 : -1) : 0, levels: areaLevels().map(l => [l.n, save.stars[l.n] || 0, l.n - 1 <= maxOpen() ? 1 : 0]), playMode: seats.length > 1 ? save.play : '' };
    if (mode === 'pick') return { k: 'pick', at: cardSel, modes: MODES.list.map(m => ({ id: m.id, name: m.name, icon: m.icon, line: m.line })).concat(REMOTE() || []) };
    if (!$('card').hidden && cardKind) {
      const v = views[0], m = { k: 'card', kind: cardKind, at: cardSel, items: cardButtons.map(b => b.dataset.a), level: level ? level.n : 0 };
      if (cardKind === 'win') { m.stars = v.stars; m.score = v.game.score; }
      if (cardKind === 'intro' || cardKind === 'lose') { m.goals = goalsOf(v); m.extra = v.game.level.extra || 0; m.moves = v.game.moves - m.extra; if (level.how) m.how = level.how; }
      if (cardKind === 'lose') { m.title = howClose(v.game); m.bars = v.game.goals.map(g => Math.round(100 * g.got / Math.max(1, g.n))); m.more = help(level.n); }
      if (cardKind === 'rend') m.rows = rivalsRows().map(r => { const L = lookOf(r.seat); return { name: L.name, face: L.face, color: L.color, score: r.score, stars: r.state === 'win' ? r.stars : 0 }; });
      if (cardKind === 'win' && seats.length > 1 && !rivals()) { const bs = badges(); m.badges = seats.map(s => { const L = lookOf(s); return { name: L.name, face: L.face, color: L.color, badge: bs.get(s) || '' }; }); }
      return m;
    }
    return null;
  }
  const goalsOf = v => v.game.goals.map(g => [g.k === 't' ? 't' + g.t : g.k, Math.max(0, g.n - g.got)]);
  // The board, two characters a cell: the piece (a-f by type, g acorn, z bloom, . none, # hole) and, in base 36,
  // its special (0-4) plus 6 times what's under it (1-2 weed, 3 rock, 4 mud, 5 vine).
  // Also: i = the pieces' tags (two characters a cell), o = pieces others are holding, r = who has swapped since the last
  // present, z = the countdown on a quiet player's board.
  function boardMsg(v, s) {
    const g = v.game, t = v.tiles, sh = v.shown || [], n = v.ROWS * v.COLS;
    let out = '';
    for (let i = 0; i < n; i++) {
      if (g.hole[i]) { out += '#0'; continue; }
      const p = sh[i], under = t.weed[i] ? (t.weed[i] > 1 ? 2 : 1) : t.rock[i] ? 3 : t.mud[i] /* a big rock is 3 with a 1 for its special */ ? 4 : t.vine[i] ? 5 : 0;
      out += (!p ? '.' : p.sp === 5 ? 'z' : p.t === 6 ? 'g' : 'abcdef'[p.t] || '.') + ((p ? (p.sp < 5 ? p.sp : 0) : t.rock[i] > 1 ? 1 : 0) + 6 * under).toString(36);
    }
    const o = held(v).filter(x => x !== s).map(x => { const L = lookOf(x); return [x.hold, L.color, L.face]; });
    const r = crew(v).map(x => { const L = lookOf(x); return [L.face, L.color, v.round.has(x) ? 1 : 0]; });
    return 'B ' + JSON.stringify({ i: Array.from({ length: n }, (_, k) => tag(sh[k])).join(''), o: o.length ? o : undefined, r: r.length > 1 ? r : undefined, z: v.nap == null ? undefined : v.nap, c: out, m: g.movesLeft(), s: g.score, g: goalsOf(v), st: v.state, n: v.stars, h: s.hint && !v.anim && works(v, s.hint) ? s.hint : undefined });
  }
  // Phones hear the latest state at most 20 times a second, and the boards at most 10 (the last change always gets there).
  let tellDue = true, tellAt = 0, boardAt = 0;
  function tell() { tellDue = true; }
  function flushPhones(now) {
    if (!phones.size) return;
    if (tellDue && now - tellAt > 50) {
      tellDue = false; tellAt = now;
      for (const [n, s] of phones) sendTo(n, JSON.stringify(stateFor(s)));
      for (const v of views) v.dirty = true; // (a phone that just switched to the board needs it whole)
    }
    if (now - boardAt > 100 && views.some(v => v.dirty)) {
      boardAt = now;
      for (const v of views) {
        if (!v.dirty) continue;
        v.dirty = false;
        for (const [n, s] of phones) if (s && viewOf(s) === v) sendTo(n, boardMsg(v, s));
      }
    }
  }
  function phoneMenu(s, t) {
    const [what, arg] = t.split(' ');
    if (what === 'back') return back();
    if (what === 'a' && !$('card').hidden) { const k = cardButtons.findIndex(b => b.dataset.a === arg); if (k >= 0) { cardSel = k; markCard(); cardButtons[k].click(); } return; }
    if (what === 'lv' && mode === 'map') { const k = parseInt(arg, 10); if (k >= 0 && k <= maxOpen()) { mapSel = k; markMap(); sfx('click'); startLevel(LEVELS[k]); } return; }
    if (what === 'area' && (arg === '1' || arg === '-1')) return flip(+arg);
    if (what === 'mode' && mode === 'map' && seats.length > 1) return toggleMode();
  }
  function heard(s, t) {
    const w = /^W (\d{1,3}) (\d{1,3})(?: ([0-9a-z]{2}) ([0-9a-z]{2}))?$/.exec(t);
    if (w) { const v = viewOf(s); letGo(v, s); attempt(v, +w[1], +w[2], s, w[3] && [w[3], w[4]]); return; }
    if (t.startsWith('C ')) {
      const i = parseInt(t.slice(2), 10), v = viewOf(s); awake(v, s); if (s.hint && v) { s.hint = null; v.dirty = true; }
      if (v && i >= 0 && i < v.ROWS * v.COLS) { hold(v, s, i); s.hover = i; s.hoverAt = performance.now(); }
      else { letGo(v, s); s.hoverAt = performance.now(); }
      return;
    }
    if (t.startsWith('M ')) return phoneMenu(s, t.slice(2));
    if (t.startsWith('F ')) { if (pickMember(s, parseInt(t.slice(2), 10))) { showJoin(); if (mode === 'pick' || mode === 'rend' || mode === 'win') card(cardKind); } tell(); return; }
    if (t.startsWith('N ')) { const m = /^N (\d) (name|face|color|pattern) (.+)$/s.exec(t); if (m && editMember(s, +m[1], m[2], m[3])) showJoin(); tell(); return; }
    const m = /^K (ArrowLeft|ArrowRight|ArrowUp|ArrowDown|Enter|Back) ([01])$/.exec(t);
    if (m && m[2] === '1') key(m[1], s);
  }
  // What the TV does when a phone comes, speaks and goes. The tests drive these too (ssDebug.phones).
  const phoneLink = {
    open: n => {
      const s = seatFor(); phones.set(n, s); if (s) s.phone = n;
      showJoin(); modeButton(); tell(); sfx('click');
    },
    heard: (n, t) => { const s = phones.get(n); if (s && typeof t === 'string') heard(s, t); },
    gone: n => {
      if (!phones.has(n)) return;
      const s = phones.get(n); phones.delete(n);
      if (s) { if (seats.length < 2) homeIn(); leave(s); } // (the last one left: over to the remote)
      showJoin(); modeButton(); tell();
      if (mode === 'pick' && seats.length < 2) { const l = pendingLevel; if (l) begin(l); else showMap(mapSel); }
    },
  };
  // The join panel on the map: "Play with a phone", the QR code (it opens the controller and joins straight away) and
  // the room code, and who is playing.
  // (the web version pairs phones over the internet, so with none there is nothing to join; the store apps don't need it)
  addEventListener('online', () => showJoin()); addEventListener('offline', () => showJoin());
  function showJoin() {
    const el = $('join');
    el.hidden = !host || !land || mode !== 'map' || (TOUCH && Math.min(innerWidth, innerHeight) < 500) || (!navigator.onLine && !window.thsApp && !phones.size); // (not on a phone: it's the controller)
    $('map').classList.toggle('joining', !el.hidden);
    if (el.hidden) return;
    const url = SITE + 'controller.html#' + (window.hhTicket || roomCode);
    $('joinCode').innerHTML = [...roomCode].map(c => `<b>${c}</b>`).join('');
    if (window.hhQr && !$('joinQr').dataset.code) { const qq = hhQr(url), svg = $('joinQr'); svg.setAttribute('viewBox', `0 0 ${qq.s} ${qq.s}`); svg.firstElementChild.setAttribute('d', qq.d); svg.dataset.code = roomCode; }
    $('joinWho').innerHTML = phones.size ? seats.map(s => chip(s)).join('') : '';
  }
  if (window.hhHost && window.RTCPeerConnection && window.crypto && crypto.subtle && !window.SS_SOLO) {
    hhHost({
      code: roomCode, secret, name: 'Sprout Swap',
      address: () => { try { const a = window.hhApp || window.rrApp; return a && a.address ? String(a.address()) : ''; } catch (e) { return ''; } },
      ...phoneLink,
    }).then(h => { host = h; showJoin(); }).catch(e => console.log('phones off: ' + e.message));
  }

  // frame timing, logged for the TV bench: "FPS {avg, min}" every 5 s
  let last = performance.now(), fpsT = 0, fpsN = 0, worst = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    update(dt); draw(dt, now / 1000);
    flushPhones(now);
    fpsT += dt; fpsN++; worst = Math.max(worst, dt);
    if (fpsT >= 5) { const line = 'FPS ' + JSON.stringify({ avg: Math.round(fpsN / fpsT), worst: Math.round(1 / worst), mode, boards: views.length, players: seats.length, parts: views.reduce((n, v) => n + v.parts.length, 0) }); console.log(line); window.ssFps = line; fpsT = 0; fpsN = 0; worst = 0; }
    requestAnimationFrame(frame);
  }

  addEventListener('resize', () => { resize(); if (mode === 'map') showMap(mapSel); });
  resize();
  const go = () => { showMap(); requestAnimationFrame(frame); };
  if (document.fonts && document.fonts.load) document.fonts.load('40px SS').then(go, go); else go();
  if ('serviceWorker' in navigator && !window.SS_SOLO) navigator.serviceWorker.register('sw.js').catch(() => {});
  // test hooks
  window.ssDebug = {
    get game() { return views[0] && views[0].game; }, get views() { return views; }, get mode() { return mode; }, get seats() { return seats; },
    get card() { return cardKind; }, startLevel: n => startLevel(LEVELS[n - 1]), key, save, act, playOn: t => { playT += t; }, busy: () => views.some(v => v.anim || moving(v)),
    phones: { open: n => { fakes.add(n); phoneLink.open(n); }, say: (n, t) => phoneLink.heard(n, t), gone: n => { phoneLink.gone(n); fakes.delete(n); }, sent: n => sentTo.get(n) || [], clear: n => sentTo.set(n, []), set hook(f) { fakeHook = f; }, flush: () => { tellDue = true; tellAt = 0; boardAt = 0; flushPhones(performance.now() + 1e6); } },
  };
})();
