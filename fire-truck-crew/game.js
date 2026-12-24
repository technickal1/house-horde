// Fire Truck Crew. Rules, models, sound, the page and the phone link. The Claude artifact is this same file, packed by
// tools/fire-artifact.mjs. Nothing here blinks, pulses or shakes, ever (see README).
import * as THREE from './three.module.min.js';
const flags = new Set(location.hash.slice(1).split(',')), TV = new URLSearchParams(location.search).has('tv') || !!window.hhApp, TOUCH = !TV && matchMedia('(pointer: coarse)').matches; document.body.classList.toggle('tv', TV);
const $ = (id) => document.getElementById(id), INK = 0x26304a, CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- rules (from plan.md) ----------
// Three jobs. Driver: one press, one house along. Hose: one press, one floor. Water: one press, one spray, which stops
// by itself. Only the water player makes water, so the crew always needs them. Nobody can lose, and nothing runs out.
const GAP = 3.7, COLS = 5, FLOOR = 1.65, BASE = 1.95, SPRAY = 3, REST = 1, SLIP = 1;
// fires: [house, floor, sprays needed]
const STREETS = [
  { floors: 1, fires: [[1, 0, 1], [3, 0, 1], [4, 0, 1]], sky: 0xcfe9f2, grass: 0x8ccf63, walls: [0xd5cfe0, 0xf1e6cf, 0xb9d3b0, 0xe3dcd2, 0xd9c2de] },
  { floors: 2, fires: [[0, 1, 1], [2, 0, 1], [3, 1, 1], [4, 0, 1]], sky: 0xf3ead2, grass: 0xaec96e, walls: [0xe3dcd2, 0xb9d3b0, 0xd9c2de, 0xf1e6cf, 0xc9d2c0] },
  { floors: 3, fires: [[0, 1, 1], [1, 2, 2], [3, 0, 1], [3, 2, 1], [4, 1, 2]], sky: 0xdcdff0, grass: 0x9cc7a4, walls: [0xb9d3b0, 0xf1e6cf, 0xd5cfe0, 0xe3dcd2, 0xc9d2c0] },
];
const colX = (c) => (c - (COLS - 1) / 2) * GAP, floorY = (f) => BASE + f * FLOOR;
const S = { mode: 'title', lv: 0, fires: [], x: 0, v: 0, col: 0, aim: 0, aimY: BASE, spray: 99, hit: null, early: false, flow: 0, t: 0, lastPress: -9, driveIn: 2, hoseIn: 0.6, readyFor: 0, driveMine: 0, hoseMine: 0, plays: 0, leaving: false, waterBot: false, waterMine: 0, coming: false, laterX: 0, laterY: 0, lit: 0, litAt: 0, end: 0 };
const still = () => S.x === colX(S.col) && S.aimY === floorY(S.aim), spraying = () => S.spray < SPRAY, busy = () => S.spray < SPRAY + REST;
const here = () => S.fires.filter((f) => f.c === S.col && f.left > 0), target = () => (still() ? here().find((f) => f.f === S.aim) : undefined), ready = () => S.mode === 'play' && !busy() && !S.early && !!target();
const last = () => S.lv === STREETS.length - 1, myDrive = () => S.driveMine > 0, myHose = () => S.hoseMine > 0;
// the water helper, once picked, stands back for a Water phone and for anybody who has pressed lately, and comes back after them
const botWater = () => S.waterBot && S.waterMine <= 0 && !has('water');

/** The first game uses the layouts above, which teach one thing each. Playing again moves the fires to new windows. */
let rolled = ''; // the street behind the title is the one you then play
function layout(lv) {
  const T = STREETS[lv], id = [S.plays, lv, T.floors].join(); if (!S.plays) return T.fires; if (id === rolled) return S.fires.map((q) => [q.c, q.f, q.n]); rolled = id; const spots = []; for (let c = 0; c < COLS; c++) for (let f = 0; f < T.floors; f++) spots.push([c, f]);
  for (let i = spots.length - 1; i; i--) { const k = Math.floor(Math.random() * (i + 1)); [spots[i], spots[k]] = [spots[k], spots[i]]; }
  const per = {}, out = []; for (const [c, f] of spots) if (out.length < T.fires.length && (per[c] = (per[c] || 0) + 1) < 3) out.push([c, f, T.fires[out.length][2]]); return out;
}
/** The first street has ground floors only, unless somebody's phone is the hose: then it gets an upstairs with two of the fires, so they have a job too. */
const FIRST = [[[1, 0, 1], [3, 0, 1], [4, 0, 1]], [[1, 1, 1], [3, 0, 1], [4, 1, 1]]];
function setStreet(lv, saved) {
  const two = has('hose') ? 1 : 0; Object.assign(STREETS[0], { floors: 1 + two, fires: FIRST[two] });
  S.lv = lv; S.fires = (saved || layout(lv)).map(([c, f, n, left = n], i) => ({ c, f, n, i, left, out: left ? 0 : -9 }));
  Object.assign(S, { x: colX(0) - (S.mode === 'play' && !saved ? 8 : 0), v: 0, col: 0, aim: 0, aimY: BASE, spray: 99, hit: null, early: false, coming: S.mode === 'play' && !saved, laterX: 0, laterY: 0, flow: 0, driveIn: 1.2, hoseIn: 0.6, readyFor: 0, leaving: false, cheer: 0 }); build(); drawFires(); fit();
}
/** Fade to the next screen. After a cleared street the truck drives away first. */
function go(mode, lv) { const wait = S.mode === 'done' ? 1.3 : 0; S.leaving = !!wait; S.mode = 'fade'; S.then = { fade: S.t + wait, at: S.t + wait + 0.8, mode, lv }; }
const PICKS = [['Start', () => { S.waterBot = false; go('play', 0); }], ['Start with water helper', () => { S.waterBot = true; S.waterMine = 0; go('play', 0); }], ['Sound', () => { loud = !loud; if (master) master.gain.setTargetAtTime(loud ? 0.5 : 0, ac.currentTime, 0.05); }]];

// choices on the end card: the light moves between them just as it does on the title
const ENDS = [['Play again', () => { S.plays++; go('play', 0); }], ['Start screen', () => { S.plays++; go('title', 0); }]];
const choices = () => (S.mode === 'title' ? PICKS : S.mode === 'done' && last() && S.t > S.end ? ENDS : null);
/** The one button. Always a tap, never a hold. A second tap within a second is taken as a slip and dropped. */
function press(pick) {
  wake(); if (S.t - S.lastPress < SLIP) return;
  const list = choices();
  // a press in the first half second after the light moves was meant for the choice before
  if (list) { S.lastPress = S.t; if (!list[pick]) pick = S.t - S.litAt < 0.5 && S.moved ? (S.lit + list.length - 1) % list.length : S.lit; S.lit = pick; S.litAt = S.t; S.moved = false; list[pick][1](); return; }
  if (S.mode === 'done') { if (S.t < S.end) return; S.lastPress = S.t; go('play', S.lv + 1); return; }
  // no water while the truck drives in, or in the rest after a spray unless this fire needs one more
  if (S.mode !== 'play' || spraying() || S.coming || (busy() && !target())) return;
  S.lastPress = S.t; S.waterMine = 20; S.early = true; S.earlyAt = S.t; pour();
}
/** An early press waits for the truck to stop, and up to 5 seconds for the hose to find a fire at this house. With no fire here it waters the flowers. */
function pour() { if (S.early && !busy() && still() && (target() || !here().length || S.t - S.earlyAt > 5)) water(); }
function water() { S.early = false; S.spray = 0; S.hit = target() || null; S.from = S.hit ? S.hit.left : 0; }
// the truck and the hose stay put during a spray. Presses made then are kept, and done when the water stops. The truck also waits for a press that is on its way.
const clamp = (v, n) => Math.min(n - 1, Math.max(0, v)), floors = () => STREETS[S.lv].floors;
function drive(d) { if (S.mode !== 'play') return; if (spraying() || S.early) S.laterX = clamp(S.col + S.laterX + d, COLS) - S.col; else S.col = clamp(S.col + d, COLS); }
function tilt(d) { if (S.mode !== 'play') return; if (spraying()) S.laterY = clamp(S.aim + S.laterY + d, floors()) - S.aim; else S.aim = clamp(S.aim + d, floors()); }
/** Which arrows would do something, for the phones. */
const live = () => { const c = S.col + S.laterX, f = S.aim + S.laterY; return S.mode !== 'play' ? '' : (c > 0 ? 'l' : '') + (c < COLS - 1 ? 'r' : '') + (f < floors() - 1 ? 'u' : '') + (f > 0 ? 'd' : ''); };
function light(d) { const list = choices(); if (list) { S.lit = (S.lit + d + list.length) % list.length; S.litAt = S.t; S.moved = false; } }
const act = { left: () => steer(-1), right: () => steer(1), up: () => aim(1), down: () => aim(-1) };
function steer(d) { if (S.mode === 'play') { S.driveMine = 15; drive(d); } else light(d); }
function aim(d) { if (S.mode === 'play') { S.hoseMine = 15; tilt(d); } else light(-d); }

function step(dt) {
  S.t += dt;
  if (S.then && S.t > S.then.fade) $('fade').classList.add('on');
  if (S.then && S.t > S.then.at) { const { mode, lv } = S.then; S.then = null; $('fade').classList.remove('on'); S.mode = mode; setStreet(lv); S.lit = 0; S.litAt = S.t; S.moved = false; }
  // the title's light rests on the first choice for 6 seconds, then moves on every 4
  if (choices() && S.t - S.litAt > (S.moved || S.lit ? 4 : 6)) { S.lit = (S.lit + 1) % choices().length; S.litAt = S.t; S.moved = true; }
  // the truck eases from house to house, the hose from floor to floor
  const gap = (S.leaving ? 40 : colX(S.col)) - S.x; if (Math.abs(gap) < 0.03) { S.x = colX(S.col); S.v = 0; } else { const want = Math.sign(gap) * Math.min(3.8, Math.abs(gap) * 6 + 0.4); S.v += (want - S.v) * Math.min(1, dt * 9); S.x += Math.abs(S.v * dt) > Math.abs(gap) ? gap : S.v * dt; S.hoseIn = 0.6; }
  const up = floorY(S.aim) - S.aimY; S.aimY = Math.abs(up) < dt * 2.4 ? floorY(S.aim) : S.aimY + Math.sign(up) * dt * 2.4;
  const was = S.spray; S.spray = Math.min(99, S.spray + dt); S.flow = spraying() ? Math.min(1, S.spray / 0.5, (SPRAY - S.spray) / 0.5) : 0;
  if (S.hit && was < SPRAY) { S.hit.left = S.from - Math.min(1, Math.max(0, (S.spray - 0.5) / 2)); if (!S.hit.out && S.hit.left <= 0) { S.hit.left = 0; S.hit.out = S.t; fx.out(S.fires.filter((f) => !f.left).length - 1); buzz('out'); drawFires(); } }
  if (!S.hit && was < 1 && S.spray >= 1) bloom(S.col, S.aim);
  if (was < SPRAY && !spraying()) { if (S.hit) { S.driveIn = 1.2; S.hoseIn = 0.6; } S.hit = null; const x = S.laterX, y = S.laterY; S.laterX = S.laterY = 0; if (S.fires.some((f) => f.left)) { S.col += x; S.aim += y; } if (S.fires.every((f) => !f.left)) { S.mode = 'done'; S.end = S.t + (last() ? 4 : 2); S.cheer = S.t; S.lit = 0; S.litAt = S.end; S.moved = false; if (last()) gather(); fx.done(); buzz('win'); } }
  if (S.mode !== 'play') return;
  if (S.coming && still()) S.coming = false; pour(); if (spraying()) return;
  if (!S.early && S.laterX) { S.col += S.laterX; S.laterX = 0; }
  // helpers do any job nobody has taken, one unhurried move at a time
  const h = here(), there = S.x === colX(S.col), on = target();
  // a person keeps a job until that job has had something to do for 15 seconds; waiting for water never counts
  if (!h.length && there && !busy()) S.driveMine = Math.max(0, S.driveMine - dt); if (h.length && still() && !on) S.hoseMine = Math.max(0, S.hoseMine - dt);
  if (!myDrive() && !S.early && !h.length && there && (S.driveIn -= dt) <= 0) { const to = S.fires.filter((f) => f.left > 0).sort((a, b) => Math.abs(a.c - S.col) - Math.abs(b.c - S.col) || a.c - b.c)[0]; if (to) { S.col = to.c; S.driveIn = 0.6; } }
  if (!myHose() && h.length && still() && !on) { const near = h.sort((a, b) => Math.abs(a.f - S.aim) - Math.abs(b.f - S.aim) || a.f - b.f)[0].f; if ((S.hoseIn -= dt) <= 0) { tilt(Math.sign(near - S.aim)); S.hoseIn = 0.4; } }
  if (ready() && !S.readyFor) fx.ready();
  S.readyFor = ready() ? S.readyFor + dt : 0; if (ready()) S.waterMine = Math.max(0, S.waterMine - dt); if (botWater() && S.readyFor > 5) water();
}

// ---------- words ----------
const flame = (out) => `<svg viewBox="0 0 48 48"><path d="M25 3c2 9 14 14 14 27a15 15 0 0 1-30 0c0-7 4-10 6-15 2 3 3 5 5 6 1-6 1-12 5-18z" fill="${out ? '#fff' : '#e69f00'}" stroke="#26304a" stroke-width="3.500" stroke-linejoin="round"/>${out ? '<path d="M15 29l7 7 12-14" fill="none" stroke="#26304a" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round"/>' : ''}</svg>`;
function drawFires() { const n = S.fires.filter((f) => f.left > 0).length; $('fires').innerHTML = S.fires.map((f, i) => flame(i < S.fires.length - n)).join(''); $('fires').setAttribute('aria-label', `${n} fires left`); }
let shown = '', cardWas = '', menu = null;
const HINTS = ['Drive to a fire', 'Aim the hose', 'Press for water', 'One more spray', 'Big fire: 2 sprays', 'Get ready', 'Water!', 'Water is coming'];
function words() {
  const play = S.mode === 'play', now = ready(), on = target(), me = TV || phones.size ? 'Player' : 'You', d = myDrive() ? me : 'Helper', h = myHose() ? me : 'Helper', w = botWater() ? 'Water helper' : 'Water';
  // only tell people to do a job that a person has
  const hint = !play || S.coming ? 5 : spraying() ? 6 : S.early ? 7 : busy() ? 5 : on ? (botWater() ? 5 : on.n < 2 ? 2 : on.left > 1 ? 4 : 3) : here().length && S.x === colX(S.col) ? (myHose() ? 1 : 5) : myDrive() && !here().length ? 0 : 5;
  const key = [S.mode, S.lit, loud, now, hint, d, h, w, S.lv, S.t > S.end].join('|'); if (key === shown) return; shown = key;
  $('water').classList.toggle('now', now); $('water').classList.toggle('took', play && (spraying() || S.early)); $('water').querySelector('b').textContent = w; $('hint').textContent = HINTS[hint];
  $('jDrive').querySelector('small').textContent = d; $('jHose').querySelector('small').textContent = h; $('where').textContent = `Street ${S.lv + 1} of ${STREETS.length}`;
  // a taken choice puts the card away at once, so it's clear the press was heard
  const card = S.mode === 'fade' ? cardWas : S.mode; $('jobs').style.visibility = $('jobs').style.pointerEvents = card === 'play' ? '' : 'hidden'; if (card !== 'play') $('jobs').style.pointerEvents = 'none';
  $('top').style.visibility = card === 'title' ? 'hidden' : ''; $('card').hidden = card === 'play' || S.mode === 'fade'; $('card').className = 'box ' + card; cardWas = card; showJoin();
  const title = card === 'title' ? 'Fire Truck Crew' : last() ? 'All fires out!' : 'Street clear!', rows = card === 'title' ? [`Start`, `Start with water helper`, loud ? 'Sound off' : 'Sound on'] : last() ? ENDS.map((e) => e[0]) : ['Next street'], wait = card === 'done' && S.t <= S.end;
  menu = card === 'play' || S.mode === 'fade' ? null : { title, rows, at: S.lit, wait };
  if (menu) $('card').innerHTML = `<h1>${title}</h1><div id="picks">` + rows.map((r, i) => `<button class="pick${i === S.lit && !wait ? ' on' : ''}" data-i="${i}">${r}</button>`).join('') + '</div>';
}

// ---------- sound: every note swells in, nothing starts suddenly, no siren ----------
let ac, master, hiss, hum, loud = true;
function wake() { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = loud ? 0.5 : 0; master.connect(ac.destination);
  const n = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const src = ac.createBufferSource(), lp = ac.createBiquadFilter(); hiss = ac.createGain(); const eng = ac.createOscillator(), low = ac.createBiquadFilter(); hum = ac.createGain(); hum.gain.value = 0; eng.type = 'sawtooth'; eng.frequency.value = 62; low.type = 'lowpass'; low.frequency.value = 190; eng.connect(low).connect(hum).connect(master); eng.start(); src.buffer = n; src.loop = true; lp.type = 'bandpass'; lp.frequency.value = 1100; lp.Q.value = 0.5; hiss.gain.value = 0; src.connect(lp).connect(hiss).connect(master); src.start(); }
  if (ac.state === 'suspended') ac.resume().catch(() => {}); } catch (e) { ac = null; } }
function note(f, at = 0, len = 0.35, vol = 0.2, type = 'triangle') { if (!ac || ac.state !== 'running') return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(master); o.start(t); o.stop(t + len + 0.05); }
const tune = (a, gap, len, vol) => a.forEach((f, i) => note(f, i * gap, len, vol));
const fx = { ready: () => note(659, 0, 1.1, 0.16, 'sine'), bloom: () => tune([784, 880], 0.25, 0.8, 0.1), out: (k) => tune([[392, 494], [440, 523], [494, 587], [523, 659], [587, 698]][Math.min(4, k)], 0.3, 1, 0.2), done: () => tune([392, 494, 587, 784], 0.4, 1.3, 0.18) };

// ---------- models: softly rounded blocks, one mesh each ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 1, 120);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = TV ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; // soft shadows cost most of a TV's frame; redrawn only when something moved
scene.add(new THREE.HemisphereLight(0xf2f8ff, 0x8b8a78, 1.8)); const sun = new THREE.DirectionalLight(0xfff1d9, 1.8); sun.position.set(-7, 15, 13); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0008; Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 14, bottom: -12, near: 1, far: 50 }); scene.add(sun);
const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), C = new THREE.Color(), V = new THREE.Vector3(), I = new THREE.Vector3();
function block(w, h, d, r) {
  if (!r) return new THREE.BoxGeometry(w, h, d).toNonIndexed();
  const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, half = [w / 2, h / 2, d / 2], get = ['getX', 'getY', 'getZ']; r = Math.min(r, w * 0.45, h * 0.45, d * 0.45);
  for (let i = 0; i < p.count; i++) { const at = half.map((H, a) => { const v = p[get[a]](i); return Math.abs(v) > H * 0.9 ? Math.sign(v) * H : Math.sign(v) * (H - r); }); I.set(...at.map((v, a) => Math.sign(v) * Math.min(Math.abs(v), half[a] - r))); V.set(...at).sub(I).normalize(); n.setXYZ(i, V.x, V.y, V.z); V.multiplyScalar(r).add(I); p.setXYZ(i, V.x, V.y, V.z); }
  return g.toNonIndexed();
}
/** Boxes [w, h, d, x, y, z, colour, roundness, turn] merged into one mesh. */
function model(boxes, round = 0.06, cast = true) {
  const pos = [], nor = [], col = [];
  for (const [w, h, d, x, y, z, color, r = round, rz = 0, rx = 0] of boxes) { const g = block(w, h, d, r); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); C.set(color); pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); for (let i = 0; i < g.attributes.position.count; i++) col.push(C.r, C.g, C.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; return m;
}
const RED = 0xb9403a, GLASS = 0x6d7a80, CREAM = 0xfff4e0, STEEL = 0xcfd4dc;

// the truck: cab at the right, hose crew on the back, so nobody stands in front of the window being sprayed
const truck = new THREE.Group(); scene.add(truck);
truck.add(model([[2.7, 0.85, 1.35, -0.55, 0.85, 0, RED, 0.1], [2.76, 0.16, 1.41, -0.55, 0.78, 0, CREAM, 0.03], [1.15, 1.35, 1.35, 1.35, 1.08, 0, RED, 0.14], [0.56, 0.5, 1.39, 1.5, 1.38, 0, GLASS, 0.05], [0.07, 0.5, 1.1, 1.91, 1.38, 0, GLASS, 0.03], [1.2, 0.16, 1.41, 1.35, 0.78, 0, CREAM, 0.03], [0.5, 0.17, 0.9, 1.3, 1.83, 0, CREAM, 0.06], [4.1, 0.2, 1.2, 0.02, 0.36, 0, INK, 0.05], [0.14, 0.2, 1.3, 2.0, 0.45, 0, STEEL, 0.04],
  ...[-1.35, -0.55, 0.25].map((x) => [0.66, 0.34, 0.05, x, 1.06, 0.68, 0xa8362f, 0.03]), [2.1, 0.07, 0.07, 0.2, 1.5, 0.45, STEEL, 0], [2.1, 0.07, 0.07, 0.2, 1.5, 0.05, STEEL, 0], ...[-0.7, -0.3, 0.1, 0.5, 0.9].map((x) => [0.07, 0.06, 0.4, x, 1.5, 0.25, 0x8f6a68, 0])]));
for (const x of [-1.25, 1.2]) { const w = new THREE.Group(); for (const [r, d, c] of [[0.33, 1.44, 0x2a2e3a], [0.16, 1.5, 0x4b5160]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d, 28).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: c })); m.castShadow = true; w.add(m); } w.position.set(x, 0.33, 0); truck.add(w); }
const NOZ = new THREE.Vector3(-1.35, 2.28, -0.1), gun = new THREE.Group(); truck.add(gun); gun.position.copy(NOZ);
truck.add(model([[0.7, 0.14, 0.9, -1.35, 1.34, 0, STEEL], [0.42, 0.5, 0.34, -1.35, 1.72, 0.3, 0xe3c766], [0.44, 0.08, 0.36, -1.35, 1.66, 0.3, 0xf4f6f8, 0.02], [0.36, 0.32, 0.34, -1.35, 2.12, 0.3, 0xc98a5e], [0.52, 0.12, 0.56, -1.35, 2.28, 0.34, INK, 0.04], [0.4, 0.22, 0.4, -1.35, 2.38, 0.3, INK, 0.1]]));
gun.add(model([[0.2, 0.2, 0.75, 0, 0, 0.2, INK, 0.05], [0.28, 0.28, 0.16, 0, 0, 0.6, STEEL, 0.05]])); // points along +z, turned by lookAt

const cheer = new THREE.Group(); cheer.position.set(-1.12, 1.86, 0.36); cheer.add(model([[0.15, 0.5, 0.17, 0, 0.22, 0, 0xe3c766], [0.17, 0.16, 0.17, 0, 0.5, 0, 0xc98a5e]], 0.05)); cheer.rotation.z = -2.7; truck.add(cheer); // the hose person's arm, for waving

// water: one smooth steady stream with a few pale beads sliding along it, plus a soft splash and a puff of steam when a fire goes out
const SEG = 18, SIDE = 7, stream = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ color: 0x2f93d6, emissive: 0x0f4f80 })); stream.frustumCulled = false; scene.add(stream);
{ const idx = []; for (let i = 0; i < SEG; i++) for (let k = 0; k < SIDE; k++) { const a = i * SIDE + k, b = i * SIDE + ((k + 1) % SIDE); idx.push(a, a + SIDE, b, b, a + SIDE, b + SIDE); } stream.geometry.setIndex(idx); stream.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEG + 1) * SIDE * 3), 3)); stream.geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((SEG + 1) * SIDE * 3), 3)); }
const splash = new THREE.Group(); scene.add(splash); for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), new THREE.MeshLambertMaterial({ color: 0x9fd4f2 })); m.userData.a = a; splash.add(m); }
const beads = Array.from({ length: 5 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 1), new THREE.MeshLambertMaterial({ color: 0x6fb8e6 })); scene.add(m); return m; });
const steam = new THREE.Group(), steamy = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x999999, transparent: true, depthWrite: false }); scene.add(steam); for (const [x, y, r] of [[-0.42, 0, 0.42], [0.4, 0.1, 0.46], [0, 0.42, 0.55]]) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), steamy); m.position.set(x, y, 0); steam.add(m); }
// where the hose points: a steady white ring with a dark edge
const ring = new THREE.Group(); for (const [a, b, c, z] of [[0.86, 1.06, INK, 0], [0.9, 1.02, 0xffffff, 0.01]]) { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 40), new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true })); m.position.z = z; m.renderOrder = 8 + z; ring.add(m); } scene.add(ring);
// the ready sign beside the fire: the same drop as on the button, faded in and left there
const badge = new THREE.Group(), dropShape = new THREE.Shape(); dropShape.moveTo(0, 0.5); dropShape.bezierCurveTo(0.2, 0.18, 0.34, 0.02, 0.34, -0.16); dropShape.absarc(0, -0.16, 0.34, 0, -Math.PI, true); dropShape.bezierCurveTo(-0.34, 0.02, -0.2, 0.18, 0, 0.5);
for (const [k, c] of [[1.5, INK], [1.36, 0xffffff], [1, 0x0072b2]]) { const m = new THREE.Mesh(new THREE.ShapeGeometry(dropShape, 10), new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true })); m.scale.setScalar(k); m.renderOrder = 10 - k; badge.add(m); } scene.add(badge);

const FOLK = [ // skin or fur, hair, top; or a pet
  [0xf0c09a, 0x5a3b2a, 0x6b7466], ['cat', 0x8d8791, 0xe9e4dc], [0x8a5a3b, 0x221c1c, 0xa89ac2], [0xe4a97c, 0xe6e6ee, 0x5f8f78, 'bun'], ['dog', 0xb98a5e, 0xf1e2cc], [0x6e4630, 0x221c1c, 0xb98a9a, 'puffs'],
  [0xf3d0ae, 0xa06a3a, 0x7d7f92, 'bun'], ['cat', 0x4a4550, 0xf4f1ea], [0xb97a50, 0x33261f, 0xc9cfa8], ['dog', 0xf4f1ea, 0xd9d2c6], [0x8a5a3b, 0xe6e6ee, 0x8a7fa8], [0xf0c09a, 0x33261f, 0x9fb39a, 'puffs']];
function person(i) {
  const [a, b, c, more] = FOLK[i % FOLK.length], g = new THREE.Group(), eye = [[0.08, 0.11, 0.03, -0.12, 0.16, 0.21, INK, 0], [0.08, 0.11, 0.03, 0.12, 0.16, 0.21, INK, 0]]; let sleeve = c, hand = a;
  if (a === 'cat' || a === 'dog') {
    sleeve = b; hand = c; const ears = a === 'cat' ? [[0.17, 0.24, 0.1, -0.18, 0.45, 0, b, 0.03, 0.2], [0.17, 0.24, 0.1, 0.18, 0.45, 0, b, 0.03, -0.2]] : [[0.15, 0.36, 0.14, -0.32, 0.16, 0, c === 0xd9d2c6 ? c : 0x7d5636, 0.05], [0.15, 0.36, 0.14, 0.32, 0.16, 0, c === 0xd9d2c6 ? c : 0x7d5636, 0.05]];
    g.add(model([[0.52, 0.46, 0.32, 0, -0.32, 0, b, 0.1], [0.28, 0.34, 0.06, 0, -0.32, 0.15, c, 0.03], [0.56, 0.48, 0.42, 0, 0.14, 0, b, 0.1], [0.28, 0.18, 0.12, 0, 0.03, 0.22, c, 0.05], [0.1, 0.07, 0.05, 0, 0.09, 0.29, INK, 0.02], ...eye, ...ears], 0.07, false));
  } else {
    const extra = more === 'bun' ? [[0.26, 0.24, 0.26, 0, 0.55, 0, b, 0.09]] : more === 'puffs' ? [[0.24, 0.24, 0.24, -0.34, 0.34, 0, b, 0.09], [0.24, 0.24, 0.24, 0.34, 0.34, 0, b, 0.09]] : [];
    g.add(model([[0.62, 0.5, 0.3, 0, -0.32, 0, c], [0.5, 0.46, 0.4, 0, 0.14, 0, a], [0.54, 0.18, 0.44, 0, 0.36, -0.02, b], ...eye, [0.2, 0.05, 0.03, 0, 0, 0.2, 0x8c3f3f, 0], [0.05, 0.07, 0.03, -0.11, 0.035, 0.2, 0x8c3f3f, 0], [0.05, 0.07, 0.03, 0.11, 0.035, 0.2, 0x8c3f3f, 0], ...extra], 0.07, false));
  }
  const arm = new THREE.Group(); arm.position.set(0.3, -0.2, 0.08); arm.add(model([[0.16, 0.44, 0.16, 0, 0.2, 0, sleeve], [0.18, 0.18, 0.18, 0, 0.47, 0, hand]], 0.05, false)); g.add(arm); g.userData.arm = arm; return g;
}
const FLAMES = [0xe69f00, 0xffe08a].map((c) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.45 }));
function fireModel() {
  const g = new THREE.Group(), parts = []; // three big soft tongues that sway slowly; no flicker
  for (const [x, w, h, z] of [[0, 0.95, 1.7, 0], [-0.5, 0.6, 1.05, 0.06], [0.5, 0.6, 1.2, 0.06]]) {
    const t = new THREE.Group(); for (const [s, c, dz] of [[1, 0, 0], [0.58, 1, w * 0.32]]) { const q = new THREE.SphereGeometry(0.5, 14, 12), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.5, k = 1 - Math.max(0, y - 0.35) ** 1.3 * 1.5; p.setXYZ(i, p.getX(i) * Math.max(0.05, k), y, p.getZ(i) * Math.max(0.05, k)); } q.computeVertexNormals(); const m = new THREE.Mesh(q, FLAMES[c]); m.scale.set(w * s, h * s, w * s * 0.7); m.position.z = dz; t.add(m); }
    t.position.set(x, -0.62, z); g.add(t); parts.push(t);
  } g.userData.parts = parts; return g;
}
// a spray with no fire under it waters the window box: flowers grow, and grow bigger next time
const beds = new Map();
function bloom(c, f) {
  fx.bloom(); const k = c + ',' + f, was = beds.get(k); if (was) { was.size = Math.min(1.8, was.size + 0.2); return; }
  const b = []; for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.27, y = 0.2 + (i % 2) * 0.12, p = i % 2 ? 0xffffff : 0xd98ac0; b.push([0.05, y + 0.1, 0.05, x, y / 2, 0, 0x4f9a55, 0], [0.24, 0.1, 0.1, x, y + 0.1, 0.02, p, 0.04], [0.1, 0.24, 0.1, x, y + 0.1, 0.02, p, 0.04], [0.09, 0.09, 0.08, x, y + 0.1, 0.07, i % 2 ? 0xd98ac0 : 0xffffff, 0.03], [0.2, 0.09, 0.14, x + 0.08, 0.04, 0, 0x4f9a55, 0.03]); }
  const m = model(b, 0.03, false); m.position.set(colX(c), floorY(f) - 0.6, 0.4); m.scale.setScalar(0.01); street.add(m); beds.set(k, { m, size: 1.4, now: 0.01 });
}
// the ending: everyone who was helped, on all three streets, comes out and stands along the pavement
let crowd = [];
function gather() {
  const who = STREETS.flatMap((T, lv) => T.fires.map((f, i) => S.plays * 5 + lv * 4 + i)), spots = []; for (let x = -8.6; x < 8.7; x += 1.12) if (x < S.x - 2.5 || x > S.x + 2.4) spots.push(x);
  crowd = who.slice(0, spots.length).map((i, k) => { const g = person(i), pet = typeof FOLK[i % FOLK.length][0] === 'string'; if (!pet) g.add(model([[0.24, 0.5, 0.26, -0.15, -0.78, 0, INK], [0.24, 0.5, 0.26, 0.15, -0.78, 0, INK]], 0.05, false)); g.position.set(spots[k], pet ? 0.62 : 1.05, 1.5); g.userData.y = g.position.y; g.scale.setScalar(0.01); street.add(g); return g; });
}
let street = null, fires = [];
function build() {
  if (street) { street.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); street.removeFromParent(); }
  street = new THREE.Group(); fires = []; crowd = []; beds.clear(); renderer.shadowMap.needsUpdate = true; scene.add(street); const T = STREETS[S.lv]; scene.background = new THREE.Color(T.sky); $('fade').style.background = '#' + scene.background.getHexString();
  const b = [[90, 0.3, 26, 0, -0.16, -12.6, T.grass, 0], [90, 0.3, 1.9, 0, -0.1, 1.2, 0xe3dccb, 0], [90, 0.32, 0.16, 0, -0.1, 2.2, 0xbdb39c, 0], [90, 0.3, 4.3, 0, -0.2, 4.4, 0x747986, 0], [90, 0.32, 0.16, 0, -0.1, 6.6, 0xbdb39c, 0], [90, 0.3, 60, 0, -0.12, 36.6, T.grass, 0]];
  for (let x = -40; x < 40; x += 2.6) b.push([1.2, 0.02, 0.12, x, -0.03, 5.7, 0xa3a7b0, 0]);
  const tree = (x, z, s) => b.push([0.3 * s, 1 * s, 0.3 * s, x, 0.5 * s, z, 0x8a6040], [1.5 * s, 1.2 * s, 1.5 * s, x, 1.5 * s, z, 0x4f9a55, 0.3], [1 * s, 0.8 * s, 1 * s, x + 0.1, 2.3 * s, z, 0x5aa85f, 0.25]);
  for (let i = 0; i < 9; i++) { const x = 11.6 + i * 2.7; tree(-x, -0.6 - (i % 3), 1 + (i % 2) * 0.3); tree(x, -0.8 - ((i + 1) % 3), 1.2 - (i % 2) * 0.2); }
  for (let c = 0; c < COLS; c++) {
    const x = colX(c), n = T.floors, h = BASE + n * FLOOR - 0.72, wall = T.walls[c], roof = [0x4f5f7d, 0x6a5a5e, 0x54707a][c % 3];
    b.push([3.3, h, 2.4, x, h / 2, -1.2, wall, 0.05], [3.56, 0.26, 2.7, x, h + 0.1, -1.2, roof, 0.07], [2.7, 0.3, 1.9, x, h + 0.36, -1.2, roof, 0.1], [0.4, 0.6, 0.4, x + 0.95, h + 0.7, -1.2, 0x9a8a84, 0.04], [0.74, 1.02, 0.08, x - 0.85, 0.5, 0.02, INK, 0.02], [0.1, 0.1, 0.06, x - 0.62, 0.5, 0.08, STEEL, 0.02], [1.35, 0.52, 0.42, x + 0.65, 0.26, 0.2, 0x4f9a55, 0.12]);
    for (let f = 0; f < n; f++) { const y = floorY(f); b.push([1.56, 1.3, 0.12, x, y, 0.02, CREAM, 0.03], [1.3, 1.04, 0.1, x, y, 0.06, S.fires.some((q) => q.c === c && q.f === f) ? 0x33405a : GLASS, 0.02], [1.76, 0.14, 0.34, x, y - 0.68, 0.14, CREAM, 0.03]); if (!S.fires.some((q) => q.c === c && q.f === f)) b.push([0.08, 1.04, 0.05, x, y, 0.12, CREAM, 0], [1.3, 0.08, 0.05, x, y, 0.12, CREAM, 0]); }
  }
  street.add(model(b, 0.05));
  for (const q of S.fires) { const f = fireModel(), p = person(S.plays * 5 + S.lv * 4 + q.i); f.position.set(colX(q.c), floorY(q.f), 0.42); p.position.set(colX(q.c), floorY(q.f) - 0.02, 0.36); p.visible = false; street.add(f, p); fires.push({ q, f, p }); }
}

// ---------- drawing ----------
const A = new THREE.Vector3(), B = new THREE.Vector3(), P = new THREE.Vector3(), N = new THREE.Vector3();
const wave = (t) => (t > 0 && t < 3.6 ? Math.sin((Math.PI * t) / 1.2) ** 2 : 0); // three slow waves, then still
let drawn = 0, sawX, sawY;
function draw() {
  words(); const gone = S.t - drawn, ease = (k) => 1 - Math.exp(-k * gone); drawn = S.t;
  truck.position.set(S.x, 0, 3.7);
  B.set(S.x, S.aimY, 0.35); A.copy(NOZ).add(truck.position); const arc = 1.15; // how high the water rises above a straight line
  if (S.x !== sawX || S.aimY !== sawY || S.cheer) { sawX = S.x; sawY = S.aimY; renderer.shadowMap.needsUpdate = true; }
  P.copy(B).sub(A); P.y += arc * 4; gun.lookAt(A.clone().add(P));
  A.addScaledVector(P.normalize(), 0.66);
  const len = S.flow, geo = stream.geometry, p = geo.attributes.position, n = geo.attributes.normal; stream.visible = len > 0.01;
  if (stream.visible) for (let i = 0; i <= SEG; i++) { const t = (i / SEG) * len; P.lerpVectors(A, B, t); P.y += arc * 4 * t * (1 - t); const r = 0.13 + t * 0.17; for (let k = 0; k < SIDE; k++) { const a = (k / SIDE) * Math.PI * 2; N.set(Math.cos(a), Math.sin(a), 0); p.setXYZ(i * SIDE + k, P.x + N.x * r, P.y + N.y * r, P.z); n.setXYZ(i * SIDE + k, N.x, N.y, 0.3); } p.needsUpdate = n.needsUpdate = true; }
  beads.forEach((m, i) => { const t = (i / beads.length + S.spray * 0.3) % 1; m.visible = !CALM && t < len; if (!m.visible) return; P.lerpVectors(A, B, t); P.y += arc * 4 * t * (1 - t) + 0.05; m.position.copy(P); m.position.z += 0.16; m.scale.setScalar(S.flow * Math.min(1, t * 6, (1 - t) * 6)); });
  const puff = fires.find(({ q }) => q.out > 0 && S.t - q.out < 1.8), age = puff ? (S.t - puff.q.out) / 1.8 : 1; steam.visible = age < 1; if (puff) { steam.position.set(colX(puff.q.c), floorY(puff.q.f) + 0.1 + age * 1.1, 1.1); steam.scale.setScalar(0.5 + 0.7 * age); steamy.opacity = 0.8 * Math.min(1, age * 5) * (1 - age); }
  cheer.rotation.z = -2.7 + 2.5 * (S.cheer ? wave(S.t - S.cheer) : 0);
  const splat = Math.max(0, (S.flow - 0.7) / 0.3); splash.visible = splat > 0; splash.position.copy(B);
  splash.children.forEach((m, i) => { const r = i % 2 ? 0.42 : 0.62; m.position.set(Math.cos(m.userData.a) * r, Math.sin(m.userData.a) * r, 0.2); m.scale.setScalar(splat * (i % 2 ? 1.25 : 0.85)); });
  // the ring steps aside while the truck drives, and once somebody is waving from that window
  const seen = S.mode === 'play' && S.x === colX(S.col) && !S.fires.some((f) => f.c === S.col && f.f === S.aim && !f.left) ? (beds.has(S.col + ',' + S.aim) ? 0.3 : 1) : 0; ring.userData.o = (ring.userData.o || 0) + (seen - (ring.userData.o || 0)) * ease(6); ring.visible = ring.userData.o > 0.02; for (const m of ring.children) m.material.opacity = ring.userData.o; ring.position.set(S.x, S.aimY + 0.05, 0.9);
  badge.userData.o = (badge.userData.o || 0) + ((ready() ? 1 : 0) - (badge.userData.o || 0)) * ease(6); badge.visible = badge.userData.o > 0.02; for (const m of badge.children) m.material.opacity = badge.userData.o; badge.position.set(S.x + 1.02, S.aimY + 0.72, 1);
  crowd.forEach((g, i) => { const k = Math.min(1, Math.max(0, (S.t - S.cheer - 0.5 - i * 0.15) * 1.5)); g.scale.setScalar(Math.max(0.01, 0.95 * k)); g.userData.arm.rotation.z = -0.5 + 0.9 * wave(S.t - S.cheer - 1.2 - i * 0.15); });
  for (const b of beds.values()) { b.now += (b.size - b.now) * ease(2.4); b.m.scale.setScalar(b.now); }
  for (const { q, f, p } of fires) {
    const s = q.left > 1 ? 1 + 0.45 * (q.left - 1) : q.left; f.visible = s > 0.01; f.scale.setScalar(Math.max(0.01, s));
    f.userData.parts.forEach((t, i) => { t.rotation.z = CALM ? 0 : Math.sin(S.t * 1.7 + i * 2 + q.i) * 0.09; t.scale.y = CALM ? 1 : 1 + Math.sin(S.t * 2.1 + i * 1.6 + q.i) * 0.06; });
    if (!q.left) { const k = Math.min(1, Math.max(0, (S.t - q.out - 0.2) * 1.5)); const out = crowd.length ? Math.max(0, 1 - (S.t - S.cheer) * 2) : 1; p.visible = k > 0 && out > 0; p.scale.setScalar((0.5 + 0.7 * k) * Math.max(0.01, out)); p.userData.arm.rotation.z = -0.5 + 0.9 * Math.max(wave(S.t - q.out - 0.8), S.cheer ? wave(S.t - S.cheer - 0.2 * q.i) : 0); }
  }
  if (hiss) { hiss.gain.setTargetAtTime(S.flow * 0.22, ac.currentTime, 0.1); hum.gain.setTargetAtTime(Math.min(1, Math.abs(S.v) / 3.5) * 0.35, ac.currentTime, 0.15); }
  renderer.render(scene, cam);
}
/** Fit the whole street, roofs to wheels, into the part of the screen that the buttons and the top row leave free. */
function fit() {
  const w = innerWidth, h = innerHeight, low = $('jobs').getBoundingClientRect().top, free = Math.max(120, low - 6), top = BASE + STREETS[S.lv].floors * FLOOR - 0.1, sky = $('fires').getBoundingClientRect().bottom * 0.75 / free;
  renderer.setPixelRatio(TV ? 1 : Math.min(2, devicePixelRatio)); renderer.setSize(w, h, false); cam.aspect = w / free; cam.clearViewOffset();
  const side = (COLS * GAP) / 2 + 0.3, pts = [[-side, 0, 0.2], [side, top, 0], [-side - 1.2, 0, 4.4], [side, 0, 4.4], [0, top + 0.3, -1.2]]; let look = 2;
  for (let d = 14; d < 130; d *= 1.03) {
    let lo, hi, wide; for (let k = 0; k < 6; k++) { cam.position.set(0, look + d * 0.36, d * 0.93); cam.lookAt(0, look, 0.8); cam.updateMatrixWorld(); lo = 9; hi = -9; wide = 0; for (const q of pts) { P.set(...q).project(cam); lo = Math.min(lo, P.y); hi = Math.max(hi, P.y); wide = Math.max(wide, Math.abs(P.x)); } look += ((lo + hi) / 2 + sky) * d * 0.23; }
    if (wide < 0.98 && hi - lo < 2 - 2 * sky - 0.03) break;
  }
  cam.setViewOffset(w, free, 0, 0, w, h);
}
addEventListener('resize', fit); document.fonts?.ready.then(() => S.fires.length && fit());

// ---------- buttons, keys, touch ----------
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
const mark = (k, on) => document.querySelector(`[data-k=${k}]`).classList.toggle('down', on), key = (e) => KEYS[e.key] || KEYS[e.key.toLowerCase()], one = (e) => e.key === ' ' || e.key === 'Enter';
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; const k = key(e); if (k || one(e)) e.preventDefault(); if (e.repeat) return; if (k) { wake(); act[k](); mark(k, true); } else if (one(e)) press(); });
addEventListener('keyup', (e) => { const k = key(e); if (k) mark(k, false); if (one(e)) e.preventDefault(); });
for (const b of document.querySelectorAll('[data-k]')) { b.addEventListener('pointerdown', (e) => { e.preventDefault(); wake(); act[b.dataset.k](); mark(b.dataset.k, true); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => mark(b.dataset.k, false)); }
// a click or a tap anywhere else is the water button, so aim doesn't matter
addEventListener('pointerdown', (e) => { if (e.target.closest('.job')) return; e.preventDefault(); window.focus(); const p = e.target.closest('.pick'); press(p ? +p.dataset.i : undefined); });
addEventListener('contextmenu', (e) => e.preventDefault());

// the TV app: its remote plays beside the phones. The arrows drive and aim, OK is the water.
window.onRemoteKey = (player, k, down) => { if (!down) return; if (KEYS[k]) act[KEYS[k]](); else if (k === 'Enter' || k === ' ' || k === 'OK') press(); };
/** Back: from a street to the title. False on the title, so the app can close. */
window.ftBack = () => { if (S.mode === 'title') return false; if (S.mode !== 'fade') { S.mode = 'play'; go('title', 0); } else Object.assign(S.then, { mode: 'title', lv: 0 }); return true; };

// ---------- phones as controllers (link.js, the party kit) ----------
// Phone to TV:  R drive|hose|both|water (my job)   D l|r|u|d one move   G the one button   M <row> a tap on its copy of the menu   P t ping (link.js echoes)
// TV to phone:  JSON {v, role, taken, busy, menu, say, now, took, can: the arrows that would do something} when it changes, and 'H out|win' to buzz. Water phones never buzz: one may rest on somebody's hand.
const LINK_V = 2, phones = new Map(), fakes = new Set(); let host = null, fakeHook = null;
const HOME = /\.github\.io$|^localhost$|^127\./.test(location.hostname) || !!window.hhApp, SITE = HOME && /^https?:$/.test(location.protocol) && !/\.invalid$|appassets/.test(location.hostname) ? new URL('.', location.href).href : 'https://technickal1.github.io/house-horde/fire-truck-crew/';
const random = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join(''), roomCode = String(1000 + (crypto.getRandomValues(new Uint16Array(1))[0] % 9000));
const secret = (() => { try { let v = localStorage.getItem('ft-secret2'); if (!v) localStorage.setItem('ft-secret2', v = random(20)); return v; } catch (e) { return random(20); } })();
const JOB = { drive: 'lr', hose: 'ud', both: 'lrud', water: '' }, has = (kind) => [...phones.values()].some((p) => p.role === kind || (p.role === 'both' && kind !== 'water'));
function sendTo(n, t) { if (fakes.has(n)) { if (fakeHook) fakeHook(n, t); } else if (host) host.send(n, t); }
function buzz(k) { for (const [n, p] of phones) if (p.role && p.role !== 'water') sendTo(n, 'H ' + k); }
function sayFor(role) {
  if (S.mode !== 'play') return 'Get ready'; const on = target(), h = here().length, there = S.x === colX(S.col);
  if (role === 'water') return ready() ? (on.n < 2 ? 'Press for water' : on.left > 1 ? 'Big fire: 2 sprays' : 'One more spray') : spraying() ? 'Spraying' : S.early ? 'Water is coming' : 'Get ready';
  if (spraying()) return 'Water!'; if (on) return 'Wait for the water'; if (role === 'hose') return h && there ? 'Aim at the fire' : 'Wait for the truck'; if (h) return role === 'both' && there ? 'Aim at the fire' : there ? 'Wait for the hose' : 'On the way'; return 'Drive to a fire';
}
let toldAt = 0;
function tellPhones() {
  if (!phones.size || S.t - toldAt < 0.1) return; toldAt = S.t;
  for (const [n, p] of phones) { const t = JSON.stringify({ v: LINK_V, role: p.role, taken: p.role !== 'water' && has('water'), busy: ['drive', 'hose'].filter((k) => [...phones].some(([m, q]) => m !== n && (q.role === k || q.role === 'both'))), menu, say: sayFor(p.role), now: p.role === 'water' && ready(), took: p.role === 'water' && S.mode === 'play' && (spraying() || S.early), can: live() }); if (t !== p.told) { p.told = t; sendTo(n, t); } }
}
/** A job nobody holds any more goes straight back to the helper. */
function handBack() { if (!has('drive')) S.driveMine = 0; if (!has('hose')) S.hoseMine = 0; showJoin(); shown = ''; }
const phoneLink = {
  open: (n) => { phones.set(n, { role: null }); showJoin(); },
  gone: (n) => { if (phones.delete(n)) handBack(); },
  heard: (n, t) => {
    const p = phones.get(n); if (!p || typeof t !== 'string') return; let m; if (S.mode !== 'title') wake();
    if ((m = /^R (drive|hose|both|water)$/.exec(t))) { p.told = ''; if (m[1] === 'water' && p.role !== 'water' && has('water')) return; p.role = m[1]; handBack(); if (JOB[p.role].includes('l')) S.driveMine = 15; if (JOB[p.role].includes('u')) S.hoseMine = 15; return; }
    if ((m = /^D ([lrud])$/.exec(t))) { if (p.role && JOB[p.role].includes(m[1])) act[{ l: 'left', r: 'right', u: 'up', d: 'down' }[m[1]]](); return; }
    if (t === 'G') { if (p.role === 'water') press(); return; }
    if ((m = /^M (\d)$/.exec(t)) && menu && menu.rows[+m[1]] && p.role !== 'water') press(+m[1]);
  },
};
// (the web version pairs phones over the internet, so with none there is nothing to join; the store apps don't need it)
addEventListener('online', () => showJoin()); addEventListener('offline', () => showJoin());
function showJoin() {
  const el = $('join'); el.hidden = !(host || flags.has('join')) || cardWas !== 'title' || (!navigator.onLine && !window.thsApp && !phones.size); if (el.hidden) return; $('joinCode').textContent = roomCode;
  if (window.hhQr && !el.dataset.code) { const q = hhQr(SITE + 'controller.html#' + (window.hhTicket || roomCode)), g = $('joinQr'); g.setAttribute('viewBox', `0 0 ${q.s} ${q.s}`); g.firstElementChild.setAttribute('d', q.d); el.dataset.code = roomCode; }
  const names = { drive: 'Drive', hose: 'Hose', both: 'Drive and hose', water: 'Water' }, on = [...phones.values()].filter((p) => p.role).map((p) => names[p.role]); $('joinWho').textContent = on.length ? `Ready: ${[...new Set(on)].join(', ')}` : phones.size ? 'Pick your job' : 'Scan, or type the code';
}
if (HOME && window.hhHost && window.RTCPeerConnection && crypto.subtle && !flags.has('still') && !TOUCH) hhHost({ code: roomCode, secret, name: 'Fire Truck Crew', address: () => { try { const a = window.hhApp; return a && a.address ? String(a.address()) : ''; } catch (e) { return ''; } }, ...phoneLink }).then((h) => { host = h; showJoin(); }).catch(() => {});
if (HOME && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

// ---------- go ----------
function boot(d) {
  if (d?.play && STREETS[d.lv]) { S.plays = d.plays; S.mode = 'play'; S.waterBot = !!d.bot; const f = d.fires.map(([c, f, n, left]) => [c, f, n, Math.ceil(left)]); setStreet(d.lv, f.some((q) => q[3]) ? f : undefined); } else setStreet(0);
  words(); fit();
  let last = performance.now(); const held = flags.has('still'); let fpsN = 0, fpsT = 0;
  const loop = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; step(dt); draw(); tellPhones(); if (flags.has('fps') && ((fpsN++, (fpsT += dt) > 2))) { $('fps').hidden = false; $('fps').textContent = (fpsN / fpsT).toFixed(1); fpsN = fpsT = 0; } requestAnimationFrame(loop); }; if (!held) requestAnimationFrame(loop);
  window.ftDebug = { phones: { map: phones, open: (n) => { fakes.add(n); phoneLink.open(n); }, say: phoneLink.heard, gone: phoneLink.gone, set hook(f) { fakeHook = f; }, tell: () => { toldAt = -9; tellPhones(); } }, S, step, draw, press, act, here, target, ready, fit, STREETS };
}
window.claude?.hot?.snapshot(() => ({ lv: S.lv, play: S.mode === 'play', plays: S.plays, fires: S.fires.map((f) => [f.c, f.f, f.n, f.left]), bot: S.waterBot }));
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data);
