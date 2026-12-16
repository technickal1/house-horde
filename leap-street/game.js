// Leap Street: a one-button endless hopping game. Tap, click, Space, Enter or Up hops forward.
import * as THREE from './three.module.min.js';

const GAME_NAME = 'Leap Street';
const HALF = 4;                       // playable columns are -HALF..HALF
const EDGE = HALF + 0.5;              // drifting past this on a log ends the run
const WORLD = 13;                     // scenery and traffic reach -WORLD..WORLD
const HOP_TIME = 0.13;                // seconds per hop
const AHEAD = 22, BEHIND = 7;         // rows kept alive around the player
const params = new URLSearchParams(location.hash.slice(1).replace(/,/g, '&'));
const BOT = params.has('bot');        // #bot: auto-play for testing
const SHOW_FPS = params.has('fps') || BOT;

document.title = GAME_NAME;
document.getElementById('gname').textContent = GAME_NAME;

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setClearColor(0x7ec850);
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9a70, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.7);
sun.position.set(-3, 10, 4);
scene.add(sun);
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
const CAM_OFF = new THREE.Vector3(4, 11, 7.5);

function resize() {
  const w = innerWidth, h = innerHeight;
  // keep fill cheap: about 1.6 million pixels at most (TVs land on 1x)
  const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(1.6e6 / (w * h)));
  renderer.setPixelRatio(Math.max(1, dpr));
  renderer.setSize(w, h, false);
  const aspect = w / h;
  let halfH = 6.2;                               // landscape: fixed height in world units
  if (aspect < 1.15) halfH = Math.min(11, 5.2 / aspect); // portrait: keep the play width visible
  camera.left = -halfH * aspect; camera.right = halfH * aspect;
  camera.top = halfH; camera.bottom = -halfH;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---------- geometry helpers: each object is one merged mesh with vertex colours ----------
const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
const tmpC = new THREE.Color();
function merge(boxes) {
  const pos = [], nor = [], col = [];
  for (const [w, h, d, x, y, z, color] of boxes) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    g.translate(x, y, z);
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    tmpC.set(color);
    for (let i = 0; i < p.length; i += 3) {
      pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]);
      col.push(tmpC.r, tmpC.g, tmpC.b);
    }
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  return geo;
}
const SHADOW = 0x3d5a2a;

// player: a little box robot with a visor and an antenna
const playerGeo = merge([
  [0.62, 0.06, 0.62, 0, 0.01, 0, 0x000000],          // soft shadow pad
  [0.16, 0.16, 0.2, -0.16, 0.08, 0, 0x3a3a48],       // feet
  [0.16, 0.16, 0.2, 0.16, 0.08, 0, 0x3a3a48],
  [0.6, 0.5, 0.56, 0, 0.41, 0, 0xf07a2a],            // body
  [0.62, 0.16, 0.5, 0, 0.5, -0.04, 0x2b2b38],        // visor band (front and sides)
  [0.1, 0.08, 0.04, -0.13, 0.52, -0.3, 0x7ff0ff],    // eyes
  [0.1, 0.08, 0.04, 0.13, 0.52, -0.3, 0x7ff0ff],
  [0.04, 0.08, 0.1, 0.32, 0.52, -0.12, 0x7ff0ff],
  [0.04, 0.08, 0.1, -0.32, 0.52, -0.12, 0x7ff0ff],
  [0.3, 0.26, 0.1, 0, 0.4, 0.31, 0xffd23f],          // backpack
  [0.04, 0.22, 0.04, 0.12, 0.77, 0.05, 0x2b2b38],    // antenna
  [0.12, 0.12, 0.12, 0.12, 0.9, 0.05, 0xff4466],
]);
const player = new THREE.Mesh(playerGeo, mat);
scene.add(player);

// cars point toward +x; mirrored with scale.x for the other direction
const CAR_COLORS = [0xe8423f, 0x3f7fe8, 0xffc93c, 0x9b5de5, 0x2ec4b6, 0xff8fab];
const carGeos = new Map();
function carGeo(kind, color) {
  const key = kind + color;
  if (carGeos.has(key)) return carGeos.get(key);
  let b;
  if (kind === 'truck') {
    b = [
      [2.5, 0.06, 0.9, 0, 0.01, 0, SHADOW],
      [1.7, 0.85, 0.82, -0.35, 0.6, 0, 0xf2f2ea],      // box
      [0.7, 0.6, 0.8, 0.85, 0.47, 0, color],            // cab
      [0.42, 0.26, 0.84, 0.9, 0.63, 0, 0x26364a],       // windows
      [0.08, 0.12, 0.2, 1.22, 0.32, 0.25, 0xfff3a0],
      [0.08, 0.12, 0.2, 1.22, 0.32, -0.25, 0xfff3a0],
      [0.32, 0.32, 0.9, -0.8, 0.16, 0, 0x202028], [0.32, 0.32, 0.9, 0.2, 0.16, 0, 0x202028],
      [0.32, 0.32, 0.9, 0.85, 0.16, 0, 0x202028],
      [1.72, 0.12, 0.84, -0.35, 0.7, 0, color],         // stripe on the box
    ];
  } else {
    b = [
      [1.6, 0.06, 0.9, 0, 0.01, 0, SHADOW],
      [1.5, 0.42, 0.78, 0, 0.37, 0, color],
      [0.85, 0.32, 0.7, -0.1, 0.74, 0, 0x26364a],
      [0.9, 0.08, 0.74, -0.1, 0.92, 0, color],
      [0.08, 0.12, 0.18, 0.76, 0.42, 0.24, 0xfff3a0],
      [0.08, 0.12, 0.18, 0.76, 0.42, -0.24, 0xfff3a0],
      [0.3, 0.3, 0.84, -0.45, 0.15, 0, 0x202028], [0.3, 0.3, 0.84, 0.45, 0.15, 0, 0x202028],
    ];
  }
  const g = merge(b); carGeos.set(key, g); return g;
}
const logGeos = new Map();
function logGeo(len) {
  if (logGeos.has(len)) return logGeos.get(len);
  const b = [[len, 0.3, 0.7, 0, 0.0, 0, 0x8a5a33]];
  for (let i = 0; i < len; i++) b.push([0.06, 0.32, 0.72, -len / 2 + 0.5 + i, 0.0, 0, 0x6e4426]); // bark rings
  b.push([0.06, 0.26, 0.6, -len / 2 - 0.02, 0, 0, 0xd9b07a], [0.06, 0.26, 0.6, len / 2 + 0.02, 0, 0, 0xd9b07a]);
  const g = merge(b); logGeos.set(len, g); return g;
}
const TRAIN_LEN = 13;
const trainGeo = (() => {
  const b = [[TRAIN_LEN, 0.06, 0.95, 0, 0.01, 0, 0x4a4036]];
  // engine at +x end, three wagons behind it
  b.push([3.2, 1.0, 0.86, 4.9, 0.75, 0, 0x2a9d8f], [0.9, 0.5, 0.88, 5.7, 1.4, 0, 0x2a9d8f],
    [0.5, 0.3, 0.9, 5.7, 1.35, 0, 0x26364a], [0.1, 0.2, 0.3, 6.52, 0.7, 0, 0xfff3a0],
    [3.3, 0.1, 0.9, 4.9, 0.3, 0, 0xffd23f]);
  for (const cx of [1.2, -2.2, -5.0]) {
    b.push([3.0, 0.9, 0.86, cx, 0.7, 0, 0xf2f2ea], [3.02, 0.14, 0.88, cx, 0.55, 0, 0xe8423f],
      [2.4, 0.22, 0.88, cx, 0.95, 0, 0x26364a]);
  }
  for (let x = -6; x <= 6; x += 1.5) b.push([0.3, 0.3, 0.92, x, 0.15, 0, 0x202028]);
  return merge(b);
})();

// ---------- ground strips ----------
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];
function tree(b, x, z) {
  const t = pick([1, 2, 3]);
  b.push([0.8, 0.06, 0.8, x, 0.04, z, SHADOW], [0.3, 0.4, 0.3, x, 0.2, z, 0x8a5a33]);
  for (let i = 0; i < t; i++) b.push([0.75 - i * 0.12, 0.42, 0.75 - i * 0.12, x, 0.6 + i * 0.4, z, i % 2 ? 0x3e9e3e : 0x2f8a3a]);
}
function groundGeo(type, i) {
  const b = [];
  const out = 0.62; // how much darker the out-of-bounds sides are
  const shade = (c) => { tmpC.set(c).multiplyScalar(out); return tmpC.getHex(); };
  const strip = (c, y = 0) => {
    b.push([2 * EDGE, 0.5, 1, 0, y - 0.25, 0, c]);
    b.push([WORLD - EDGE, 0.5, 1, -(EDGE + WORLD) / 2, y - 0.25, 0, shade(c)]);
    b.push([WORLD - EDGE, 0.5, 1, (EDGE + WORLD) / 2, y - 0.25, 0, shade(c)]);
  };
  if (type === 'grass') {
    strip(i % 2 ? 0x86d05a : 0x7ec850);
    for (let x = -WORLD + 1; x <= WORLD - 1; x++) {
      const inside = Math.abs(x) <= HALF;
      if (i < 0 && inside) { tree(b, x, 0); continue; }                // wall of trees behind the start
      if (!inside && Math.random() < 0.38) tree(b, x, rnd(-0.1, 0.1));
      else if (inside && Math.random() < 0.12) b.push([0.12, 0.06, 0.12, x + rnd(-0.3, 0.3), 0.03, rnd(-0.3, 0.3), pick([0xffffff, 0xffd23f, 0xff8fab])]);
    }
  } else if (type === 'road') {
    strip(0x55555f, -0.03);
    for (let x = -WORLD + 0.5; x < WORLD; x += 2) b.push([0.9, 0.02, 0.08, x, -0.02, 0.5, 0xe8e8d8]);
  } else if (type === 'river') {
    strip(0x3fa7e0, -0.22);
  } else if (type === 'rails') {
    strip(0x9b8a74, -0.02);
    for (let x = -WORLD + 0.5; x < WORLD; x += 1) b.push([0.25, 0.06, 0.9, x, 0.0, 0, 0x6e4426]);
    b.push([WORLD * 2, 0.08, 0.08, 0, 0.06, -0.3, 0xb8b8c8], [WORLD * 2, 0.08, 0.08, 0, 0.06, 0.3, 0xb8b8c8]);
    // signal post just outside the play area (its light is a separate mesh)
    b.push([0.14, 1.3, 0.14, -EDGE - 0.6, 0.65, -0.45, 0x2b2b38], [0.42, 0.42, 0.14, -EDGE - 0.6, 1.4, -0.45, 0x2b2b38]);
  }
  return merge(b);
}

// ---------- rows ----------
let rows = new Map();
let plan = [];          // queued row types
let difficulty = 0;
function planMore(i) {
  difficulty = Math.min(1, i / 160);
  const r = Math.random();
  let type, n;
  if (r < 0.45) { type = 'road'; n = 1 + ((Math.random() * (2 + difficulty * 2.5)) | 0); }
  else if (r < 0.75) { type = 'river'; n = 1 + ((Math.random() * (1.6 + difficulty * 1.5)) | 0); }
  else { type = 'rails'; n = Math.random() < 0.25 + difficulty * 0.3 ? 2 : 1; }
  for (let k = 0; k < n; k++) plan.push(type);
  const g = Math.random() < 0.3 + (1 - difficulty) * 0.3 ? 2 : 1;
  for (let k = 0; k < g; k++) plan.push('grass');
}
function makeRow(i) {
  let type = 'grass';
  if (i > 3) { if (!plan.length) planMore(i); type = plan.shift(); }
  const row = { i, type, movers: [], group: new THREE.Group() };
  row.group.position.z = -i;
  row.ground = new THREE.Mesh(groundGeo(type, i), mat);
  row.group.add(row.ground);
  const d = Math.min(1, i / 160);
  row.dir = Math.random() < 0.5 ? 1 : -1;
  if (type === 'road') {
    row.speed = rnd(1.6, 2.8) + d * 2.4;
    const truck = Math.random() < 0.35;
    const len = truck ? 2.5 : 1.6;
    const count = 2 + ((Math.random() * (1.5 + d * 2)) | 0);
    const span = 2 * WORLD;
    const color = pick(CAR_COLORS);
    let x = rnd(-WORLD, -WORLD + 4);
    for (let k = 0; k < count; k++) {
      const m = new THREE.Mesh(carGeo(truck ? 'truck' : 'car', color), mat);
      m.scale.x = row.dir;
      row.group.add(m);
      row.movers.push({ x, len, mesh: m });
      x += span / count + rnd(-1, 1);
    }
  } else if (type === 'river') {
    row.speed = rnd(1.0, 2.0) + d * 1.4;
    const len = pick([2, 3, 3, 4]) - (d > 0.6 && Math.random() < 0.4 ? 1 : 0);
    const count = Math.max(3, Math.round((2 * WORLD * (0.5 - d * 0.12)) / len));
    let x = -WORLD;
    for (let k = 0; k < count; k++) {
      const m = new THREE.Mesh(logGeo(len), mat);
      m.position.y = -0.08;
      row.group.add(m);
      row.movers.push({ x, len, mesh: m });
      x += (2 * WORLD) / count;
    }
  } else if (type === 'rails') {
    row.speed = 20 + d * 6;
    row.timer = rnd(1.5, 5);
    row.warn = 0;
    row.train = { x: 999, len: TRAIN_LEN, mesh: new THREE.Mesh(trainGeo, mat), active: false };
    row.train.mesh.scale.x = row.dir;
    row.train.mesh.visible = false;
    row.group.add(row.train.mesh);
    row.lightMat = new THREE.MeshBasicMaterial({ color: 0x552222 });
    row.light = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.05), row.lightMat);
    row.light.position.set(-EDGE - 0.6, 1.4, -0.36);
    row.group.add(row.light);
  }
  for (const mv of row.movers) mv.mesh.position.x = mv.x;
  scene.add(row.group);
  rows.set(i, row);
  return row;
}
function dropRow(row) {
  scene.remove(row.group);
  row.ground.geometry.dispose();
  if (row.light) { row.light.geometry.dispose(); row.lightMat.dispose(); }
  rows.delete(row.i);
}

// ---------- sound (tiny synth, unlocked by the first tap) ----------
let actx = null;
function beep(f0, f1, dur, type = 'square', vol = 0.12) {
  if (!actx) return;
  const t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.25, lp = 1200) {
  if (!actx) return;
  const n = actx.createBuffer(1, actx.sampleRate * dur, actx.sampleRate), d = n.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
  s.buffer = n; f.type = 'lowpass'; f.frequency.value = lp; g.gain.value = vol;
  s.connect(f).connect(g).connect(actx.destination); s.start();
}
const sfx = {
  hop: () => beep(420 + Math.random() * 60, 760, 0.07, 'square', 0.05),
  bump: () => beep(200, 120, 0.1, 'square', 0.06),
  splash: () => { noise(0.45, 0.35, 900); beep(600, 150, 0.3, 'sine', 0.1); },
  squash: () => { noise(0.2, 0.4, 500); beep(160, 50, 0.25, 'sawtooth', 0.12); },
  bell: () => beep(1250, 1200, 0.09, 'triangle', 0.06),
  slow: () => beep(500, 90, 0.6, 'triangle', 0.12),
};

// ---------- game state ----------
const $ = (id) => document.getElementById(id);
const ui = { score: $('score'), best: $('best'), title: $('title'), over: $('over'), why: $('why'), final: $('final'), newbest: $('newbest'), fps: $('fps') };
let best = +(localStorage.getItem('ls-best') || 0);
let state = 'title';      // title | play | dead
let P, scrollRow, deadAt, score, camZ;
if (SHOW_FPS) ui.fps.classList.remove('hide');

function reset() {
  for (const row of [...rows.values()]) dropRow(row);
  plan = [];
  P = { x: 0, r: 0, hop: null, queued: false, ride: null, squash: 0, sink: 0, bump: 0, dead: null };
  scrollRow = -3; score = 0; camZ = 0;
  for (let i = -BEHIND; i <= AHEAD; i++) makeRow(i);
  player.position.set(0, 0, 0); player.scale.set(1, 1, 1); player.rotation.set(0, 0, 0);
  ui.score.textContent = '0';
  ui.best.textContent = 'Best ' + best;
}

function press() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
  if (actx && actx.state === 'suspended') actx.resume();
  if (state === 'title') { state = 'play'; ui.title.classList.add('hide'); hop(); return; }
  if (state === 'dead') {
    if (performance.now() - deadAt < 700) return;   // ignore taps that were meant as hops
    reset(); state = 'play'; ui.over.classList.add('hide'); return;
  }
  if (P.hop) P.queued = true; else hop();
}
function hop() {
  const tx = Math.round(P.x);
  P.ride = null;
  P.hop = { t: 0, fx: P.x, fr: P.r, tx, tr: P.r + 1 };
  sfx.hop();
}

function die(why) {
  if (P.dead) return;
  P.dead = why; P.hop = null; P.ride = null;
  state = 'dead'; deadAt = performance.now();
  if (navigator.vibrate) navigator.vibrate(why === 'water' ? 60 : 120);
  if (why === 'water' || why === 'edge') sfx.splash(); else if (why === 'slow') sfx.slow(); else sfx.squash();
  const text = { car: 'Squashed by traffic!', train: 'Flattened by a train!', water: 'Splash! Ride the logs.', edge: 'Swept off the edge!', slow: 'Too slow! Keep hopping.' }[why];
  const newBest = score > best;
  if (newBest) { best = score; localStorage.setItem('ls-best', best); }
  setTimeout(() => {
    ui.why.textContent = text;
    ui.final.textContent = score;
    ui.newbest.textContent = newBest ? 'New best!' : 'Best ' + best;
    ui.best.textContent = 'Best ' + best;
    ui.over.classList.remove('hide');
    if (BOT) setTimeout(press, 900);
  }, 650);
}

// ---------- input: one button, anywhere ----------
addEventListener('pointerdown', (e) => { e.preventDefault(); press(); }, { passive: false });
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if ([' ', 'Enter', 'ArrowUp', 'w', 'W', 'Select', 'MediaPlayPause'].includes(e.key) || e.keyCode === 23) { e.preventDefault(); press(); }
});
// The TV app turns remote presses into onRemoteKey calls instead of DOM key events.
window.onRemoteKey = (player, k, down) => { if (down && k !== 'Back') press(); };
window.lsBack = () => false; // nothing to back out of in a run, so the app may close
let padDown = false;
function pollPads() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let any = false;
  for (const p of pads) if (p && p.buttons.some((b) => b.pressed)) any = true;
  if (any && !padDown) press();
  padDown = any;
}

// ---------- collisions ----------
function moverAt(row, x, pad) {
  for (const m of row.movers) if (Math.abs(m.x - x) < m.len / 2 + pad) return m;
  return null;
}
function hitTest(row, x) {
  if (!row) return null;
  if (row.type === 'road' && moverAt(row, x, 0.28)) return 'car';
  if (row.type === 'rails' && row.train.active && Math.abs(row.train.x - x) < TRAIN_LEN / 2 + 0.3) return 'train';
  return null;
}

// ---------- bot for headless testing (#bot) ----------
function botSafe() {
  const tx = Math.round(P.x), next = rows.get(P.r + 1);
  if (!next) return false;
  const look = (m, row, t) => m.x + row.dir * row.speed * t;
  if (next.type === 'road') {
    for (const m of next.movers) for (const t of [0.05, 0.15, 0.3]) if (Math.abs(look(m, next, t) - tx) < m.len / 2 + 0.7) return false;
  } else if (next.type === 'river') {
    const t = HOP_TIME;
    return next.movers.some((m) => Math.abs(look(m, next, t) - tx) < m.len / 2 - 0.15 && Math.abs(look(m, next, t + 0.6) - tx) < EDGE + 2);
  } else if (next.type === 'rails') {
    if (next.train.active || next.warn > 0 || next.timer < 0.5) return false;
  }
  return true;
}

// ---------- loop ----------
let last = performance.now(), fpsAcc = 0, fpsN = 0, drawMs = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  pollPads();
  if (BOT && state === 'play' && !P.hop && botSafe()) hop();
  update(dt);
  const t0 = performance.now();
  renderer.render(scene, camera);
  drawMs += performance.now() - t0;
  if (SHOW_FPS) {
    fpsAcc += dt; fpsN++;
    if (fpsAcc > 1) {
      ui.fps.textContent = `${Math.round(fpsN / fpsAcc)} fps  ${(drawMs / fpsN).toFixed(1)} ms  ${renderer.info.render.calls} draws  row ${P.r}`;
      window.__stats = { fps: fpsN / fpsAcc, drawMs: drawMs / fpsN, calls: renderer.info.render.calls, row: P.r, best, state };
      fpsAcc = 0; fpsN = 0; drawMs = 0;
    }
  }
}

function update(dt) {
  // move traffic, logs and trains on every live row
  for (const row of rows.values()) {
    if (row.type === 'road' || row.type === 'river') {
      for (const m of row.movers) {
        m.x += row.dir * row.speed * dt;
        const lim = WORLD + m.len / 2;
        if (m.x > lim) m.x -= 2 * lim; else if (m.x < -lim) m.x += 2 * lim;
        m.mesh.position.x = m.x;
      }
      if (row.type === 'river') for (const m of row.movers) m.mesh.position.y = -0.08 + Math.sin(performance.now() / 400 + m.x) * 0.02;
    } else if (row.type === 'rails') {
      const tr = row.train;
      if (tr.active) {
        tr.x += row.dir * row.speed * dt;
        tr.mesh.position.x = tr.x;
        if (Math.abs(tr.x) > WORLD + TRAIN_LEN) { tr.active = false; tr.mesh.visible = false; row.timer = rnd(2.5, 7); }
      } else if (row.warn > 0) {
        row.warn -= dt;
        const on = Math.floor(row.warn * 8) % 2 === 0;
        row.lightMat.color.setHex(on ? 0xff2222 : 0x552222);
        if (on && Math.abs(row.i - P.r) < 8 && Math.floor((row.warn + dt) * 8) % 2 !== 0) sfx.bell();
        if (row.warn <= 0) { tr.active = true; tr.mesh.visible = true; tr.x = -row.dir * (WORLD + TRAIN_LEN / 2); row.lightMat.color.setHex(0x552222); }
      } else {
        row.timer -= dt;
        if (row.timer <= 0) row.warn = 1.3;
      }
    }
  }

  if (state === 'play') {
    // the hop itself
    if (P.hop) {
      const h = P.hop;
      h.t += dt / HOP_TIME;
      const k = Math.min(1, h.t);
      P.x = h.fx + (h.tx - h.fx) * k;
      player.position.y = Math.sin(k * Math.PI) * 0.55;
      player.position.z = -(h.fr + (h.tr - h.fr) * k);
      if (k >= 1) {
        P.hop = null; P.r = h.tr; P.x = h.tx; player.position.y = 0;
        if (P.r > score) { score = P.r; ui.score.textContent = score; }
        const row = rows.get(P.r);
        if (row.type === 'river') {
          const log = moverAt(row, P.x, -0.05);
          if (log) P.ride = { row, log, off: P.x - log.x }; else die('water');
        }
        P.squash = 1;
        if (state === 'play' && P.queued) { P.queued = false; hop(); }
      }
    } else if (P.ride) {
      P.x = P.ride.log.x + P.ride.off;
      if (Math.abs(P.x) > EDGE) die('edge');
    }
    const hit = hitTest(rows.get(P.r), P.x) || (P.hop && P.hop.t > 0.5 && hitTest(rows.get(P.hop.tr), P.x));
    if (hit) die(hit);

    // slow pressure: the view creeps forward; fall too far behind and the run ends
    const rate = 0.32 + Math.min(score / 300, 0.35);
    scrollRow = Math.max(scrollRow + (score > 0 ? rate * dt : 0), P.r - 2);
    if (scrollRow > P.r + 2.6) die('slow');

    // add rows ahead, drop rows behind
    for (let i = P.r - BEHIND; i <= P.r + AHEAD; i++) if (!rows.has(i)) makeRow(i);
    for (const row of [...rows.values()]) if (row.i < Math.min(P.r, scrollRow) - BEHIND - 2) dropRow(row);
  }

  // player pose
  player.position.x = P.x;
  if (!P.hop && !P.dead) player.position.z = -P.r;
  P.squash = Math.max(0, P.squash - dt * 6);
  if (P.dead === 'car' || P.dead === 'train') { player.scale.set(1.3, 0.15, 1.3); player.position.y = 0; }
  else if (P.dead === 'water' || P.dead === 'edge') { player.position.y = Math.max(-1.2, player.position.y - dt * 2.5); }
  else player.scale.set(1 + P.squash * 0.12, 1 - P.squash * 0.18, 1 + P.squash * 0.12);
  if (P.ride && !P.dead) player.position.y = 0.08;

  // camera: follows the player, never drifts back, and creeps with the scroll
  const want = Math.max(-player.position.z, scrollRow + 1.4);
  camZ += (want - camZ) * Math.min(1, dt * 5);
  const tx = THREE.MathUtils.clamp(P.x * 0.5, -1.5, 1.5);
  const target = new THREE.Vector3(tx, 0, -camZ - 3);
  camera.position.copy(target).add(CAM_OFF);
  camera.lookAt(target);
}

reset();
requestAnimationFrame(frame);
window.__game = { press, get state() { return state; }, get score() { return score; } };
