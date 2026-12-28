// Leap Street, one-button mode. A press never means "go now": it means "this path", and the hero then hops by itself when it is safe.
// Two rules for every change here. 1: nothing may flash, blink, pulse or jump (tools/calm/check.cjs measures it). 2: every screen works with one button and all the time in the world.
import * as THREE from '../three.module.min.js';
import { join } from '../shapes.js';
import { together } from '../together.js';

const $ = (id) => document.getElementById(id);
const TEST = location.hash.includes('test');          // the checker moves the clock itself
const store = {
  get(k) { try { return localStorage.getItem('ls1-' + k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem('ls1-' + k, v); } catch (e) { /* a private window: play on without saving */ } },
};
try { localStorage.setItem('ls-mode', 'one'); } catch (e) { /* the same */ }

// ---------- settings: each press moves to the next step ----------
const STEPS = { wait: [2, 3, 4, 6, 8, 10, 12, 15], again: [0.5, 1, 2, 3], level: ['Stroll', 'Journey', 'Dare'], sound: ['Off', 'Quiet', 'Normal'], rest: [10, 15, 20, 30] };
const set = { wait: 6, again: 1, level: 'Stroll', sound: 'Quiet', rest: 15 };
try { const s = JSON.parse(store.get('set')) || {}; for (const k in set) if (STEPS[k].includes(s[k])) set[k] = s[k]; } catch (e) { /* damaged: keep the defaults */ }
const save = () => store.set('set', JSON.stringify(set));
const step = (k) => { set[k] = STEPS[k][(STEPS[k].indexOf(set[k]) + 1) % STEPS[k].length]; save(); };
let street = Math.max(1, Math.min(9999, Math.floor(+store.get('street')) || 1));

// ---------- the pointer: rests on one choice, moves to the next, and never picks by itself ----------
const LEAVE = 1, SETTLE = 2;                            // seconds: moving on (a press still counts for the one it is leaving); presses ignored on a new screen
let point = null;                                       // { n, i, t, age, pick, tell }
function choose(n, pick, tell, i = 0) { point = { n, i, t: 0, age: 0, pick, tell }; tell(i); }
function movePoint(dt) {
  const p = point; if (!p) return;
  p.age += dt; p.t += dt;
  if (p.t >= set.wait + LEAVE && p.n > 1) { p.i = (p.i + 1) % p.n; p.t = 0; p.tell(p.i); }
}
/** How full the cue is, 0 to 1. It is full well before the pointer leaves, so no edge brightens and darkens in one second. */
function fill(i) {
  const p = point; if (!p || p.i !== i) return 0;
  const grow = Math.max(0.8, set.wait - 1.3);
  return p.t <= set.wait || p.n === 1 ? Math.min(1, p.t / grow) : Math.max(0, 1 - (p.t - set.wait) / LEAVE);
}
let clock = 0, lastPress = -9;
function press() {
  wake();
  const p = point; if (!p || p.age < SETTLE || clock - lastPress < set.again) return;
  lastPress = clock; sound.click(); point = null; p.pick(p.i);
}
function nudge(d) { const p = point; if (p && p.n > 1) { p.i = (p.i + d + p.n) % p.n; p.t = 0; p.tell(p.i); } } // arrows, for a helper

// ---------- sound: soft notes only, nothing starts suddenly ----------
let ac = null;
function wake() {
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: (/[?&#,]tv\b/.test(location.search + location.hash) || window.LS_TV) && !/quicksound/.test(location.href) ? 'playback' : 'interactive' }); // the TV drops sound otherwise
    if (ac.state === 'suspended') ac.resume().catch(() => {}); } catch (e) { ac = null; }
}
function note(f, long = 0.5, vol = 1, rise = 0.07, late = 0) {
  const v = { Off: 0, Quiet: 0.1, Normal: 0.28 }[set.sound] * vol; if (!v || !ac || ac.state !== 'running') return;
  const t = ac.currentTime + late, o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + rise); g.gain.linearRampToValueAtTime(0, t + long);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + long + 0.05);
}
const PATH_NOTES = [262, 392, 330];
const sound = {
  path: (k) => note(PATH_NOTES[k], 0.6), item: (i) => note(262 + i * 33, 0.4, 0.7), click: () => note(523, 0.16, 0.8, 0.02), hop: () => note(330, 0.14, 0.25, 0.04),
  star: () => { note(523, 0.5); note(659, 0.6, 1, 0.07, 0.18); note(784, 0.8, 1, 0.07, 0.36); }, no: () => note(165, 0.9, 1.1, 0.2), bell: () => { note(440, 1.8, 0.8, 0.5); note(554, 1.8, 0.5, 0.5); },
};

// ---------- the picture ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: TEST });
renderer.setClearColor(0x7ec850); renderer.localClippingEnabled = true; document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xe4f4ff, 0x6f7f4a, 1.45));
const sun = new THREE.DirectionalLight(0xfff0d8, 2.1); sun.position.set(-5, 12, 4); scene.add(sun);
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 80), CAM = new THREE.Vector3(1.8, 12, 8.5);
function resize() {
  const w = innerWidth, h = innerHeight, half = Math.max(5.2, 5 / (w / h));  // always wide enough for every path
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5, Math.max(1, Math.sqrt(1.2e6 / (w * h))))); renderer.setSize(w, h, false);
  Object.assign(camera, { left: -half * w / h, right: half * w / h, top: half, bottom: -half }); camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
const WIDE = 12, mat = new THREE.MeshLambertMaterial({ vertexColors: true });
const flat = (color) => new THREE.MeshBasicMaterial({ color });

// The paths. Cars, logs and trains belong to one path each and go behind the hedge at its sides, so they are cut off there.
function layout(n) {
  const cols = n === 3 ? [-3.9, 0, 3.9] : [-2.4, 2.4], hedges = n === 3 ? [-1.95, 1.95] : [0], w = n === 3 ? 0.9 : 1.4, edges = [-WIDE, ...hedges, WIDE];
  return { cols, hedges, w, lanes: cols.map((x, i) => {
    const a = edges[i] + (i ? w / 2 - 0.15 : 0), b = edges[i + 1] - (i < n - 1 ? w / 2 - 0.15 : 0);
    const cut = new THREE.MeshLambertMaterial({ vertexColors: true, clippingPlanes: [new THREE.Plane(new THREE.Vector3(1, 0, 0), -a), new THREE.Plane(new THREE.Vector3(-1, 0, 0), b)] });
    return { x, a, b, cut, kind: n === 3 ? [0, 2, 1][i] : i };                  // kind picks the mark: 0 blue circle, 1 yellow square, 2 pink diamond
  }) };
}
const LAYOUTS = { 2: layout(2), 3: layout(3) };

// ---------- one street: eight choices, then a flag. The same number and level always give the same street. ----------
const CHOICES = 8, LONG = 8, FIRST = 3;                  // rows per choice; the first obstacle row
const PAINTS = [0x2cb2ac, 0xb09928, 0x9689ff];            // never the blue, yellow or pink of the marks: a car must not look like it belongs to a path
let segs = [], seed = 1;
const rnd = (a = 0, b = 1) => { seed = (seed * 48271) % 2147483647; return a + (seed / 2147483647) * (b - a); };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const geos = new Map();
const geo = (key, make) => { if (!geos.has(key)) geos.set(key, make()); return geos.get(key); };

function buildStreet() {
  for (const s of segs) { scene.remove(s.group); s.ground.geometry.dispose(); }
  seed = street * 7919 + STEPS.level.indexOf(set.level) * 104729 + 11; for (let i = 0; i < 5; i++) rnd();
  segs = []; const types = [];
  while (types.length < CHOICES) { const four = ['trees', 'road', 'river', 'rails'].sort(() => rnd() - 0.5); if (four[0] === types.at(-1)) four.reverse(); types.push(...four); }
  let lastRight = -1, runs = 0;
  for (let i = 0; i < CHOICES; i++) {
    const n = set.level === 'Dare' && i >= 2 ? 3 : 2; let right = Math.floor(rnd() * n);
    if (right === lastRight) { if (++runs > 1) { right = (right + 1) % n; runs = 0; } } else runs = 0; lastRight = right;
    segs.push(buildChoice(i, types[i], n, right));
  }
  segs.push(buildFlag());
}
function strip(b, row, color) { b.push([WIDE * 2, 0.5, 1, 0, -0.25, -row, color]); }
function outside(b, row, from) { for (const s of [-1, 1]) for (let x = from; x < WIDE; x += 1.05) if (rnd() < 0.3) b.push({ is: pick(['tree', 'tree', 'pine', 'bush']), x: s * x, z: -row, turn: Math.floor(rnd() * 4) * Math.PI / 2 }); }
const GRASS = [0x7ec850, 0x84cd56];

function buildChoice(i, type, n, right) {
  const L = LAYOUTS[n], hard = set.level !== 'Stroll', b = [], group = new THREE.Group(), base = i * LONG, movers = [], blockRows = type === 'rails' || (type === 'river' && !hard) ? 1 : 2;
  const seg = { i, type, n, right, L, base, group, movers, rows: blockRows, gaps: [], marks: [], shut: new Set() };
  for (let r = 0; r < LONG; r++) {
    const block = r >= FIRST && r < FIRST + blockRows;
    if (block && type === 'river') b.push([WIDE * 2, 0.3, 1, 0, -0.45, -r, 0x4aa8db]);
    else strip(b, r, block && type === 'road' ? 0x5b5b65 : block && type === 'rails' ? 0x9b8a74 : GRASS[r % 2]);
    if (!block) outside(b, r, r < 2 || r > 6 ? 5.4 : 6.6);
    if (r >= 2 && r <= 5) for (const x of L.hedges) {   // the hedge between the paths, higher where things pass behind it
      const h = block && type !== 'trees' ? (type === 'rails' ? 1.75 : type === 'road' ? 1.4 : 0.8) : 0.7;
      b.push([L.w, h, 1, x, h / 2 - (block && type === 'river' ? 0.25 : 0), -r, 0x2d7d3f], [L.w - 0.2, 0.1, 1, x, h + (block && type === 'river' ? -0.22 : 0.03), -r, 0x37983c]);
    }
  }
  const mid = FIRST + (blockRows - 1) / 2;
  if (type === 'road') { b.push([WIDE * 2, 0.02, 0.07, 0, 0.005, -mid, 0xa9a9a4]); for (const s of [-1, 1]) b.push([WIDE * 2, 0.07, 0.1, 0, 0.02, -mid + s, 0x9a9aa4]); }
  if (type === 'rails') { for (let x = -WIDE + 1; x < WIDE; x += 2) b.push([0.3, 0.05, 0.86, x, 0, -FIRST, 0x8c7a64]); for (const s of [-0.3, 0.3]) b.push([WIDE * 2, 0.08, 0.08, 0, 0.05, -FIRST + s, 0xb0a99c]); }
  L.lanes.forEach((lane, k) => {
    const good = k === right, add = (geometry, x, row, more) => { const m = new THREE.Mesh(geometry, lane.cut); m.position.set(x, more.y || 0, -row); group.add(m); movers.push({ mesh: m, x, row, lane: k, a: lane.a, b: lane.b, ...more }); };
    /** A line of things rolling through this path: they leave behind one side and come back at the other. */
    const roll = (row, len, gap, speed, make, y) => { const span = lane.b - lane.a + len, count = Math.max(1, Math.floor(span / (len + gap))), each = span / count, from = rnd(0, each); for (let q = 0; q < count; q++) add(make(q), lane.a - len / 2 + from + q * each, row, { len, speed, y }); };
    if (type === 'trees') for (let r = FIRST; r < FIRST + 2; r++) {
      const gap = good ? lane.x + (hard ? pick([-1, 0, 1]) * (n === 3 ? 0.9 : 1) : 0) : null; if (good) seg.gaps.push(gap);
      for (let x = lane.x - (n === 3 ? 0.95 : 1.15); x < (k === n - 1 ? 6 : lane.b); x += 0.95) if (gap === null || (hard && Math.abs(x - gap) > 0.85)) b.push({ is: r === FIRST + 1 && rnd() < 0.4 ? 'rock' : pick(['tree', 'pine', 'bush']), x: Math.min(x, k === n - 1 ? 6 : lane.b - 0.35), z: -r });
      if (k === 0) for (let x = lane.x - 2; x > -6.4; x -= 0.95) if (gap === null || hard) b.push({ is: pick(['tree', 'pine']), x, z: -r });
    }
    if (type === 'road') for (let r = FIRST; r < FIRST + 2; r++) {
      const dir = r % 2 ? 1 : -1, truck = !good, paint = pick(PAINTS);
      roll(r, truck ? 2.4 : 1.6, truck ? 0.2 : hard ? 4.4 : 7, dir * 0.6, () => geo((truck ? 'truck' : 'car') + paint + dir, () => join([[truck ? 2.3 : 1.5, 0.03, 0.82, 0, 0.01, 0, 0x45454f], { is: truck ? 'calmtruck' : 'calmcar', paint, turn: dir < 0 ? Math.PI : 0 }])));
    }
    if (type === 'river') for (let r = FIRST; r < FIRST + blockRows; r++) {
      const toMid = lane.x < 0 || (lane.x === 0 && r % 2) ? 1 : -1, len = good ? (hard ? 3 : 4) : 2;
      if (good) roll(r, len, hard ? 1.6 : 1, toMid * 0.6, () => geo('log' + len, () => join([{ is: 'log' + len }], -0.2)), -0.1);
      else roll(r, 1, hard ? 2.2 : 3.6, -toMid * 0.6, () => geo('stub', () => join([{ is: 'log2', size: 0.5 }], -0.2)), -0.2);
    }
    if (type === 'rails') {
      const at = lane.x + (n === 3 ? 1.25 : 1.6);
      b.push({ is: 'signal', x: at, z: -FIRST + 0.75 }, [0.28, 0.28, 0.05, at, 1.45, -FIRST + 0.86, good ? 0x4a2f22 : 0xffb020]);
      const post = lane.x - (n === 3 ? 1.2 : 1.5), arm = n === 3 ? 2.2 : 2.7; b.push([0.2, 0.8, 0.2, post, 0.4, -FIRST + 0.75, 0x55555f]); // taller than the arm: two faces at one height shimmer
      if (good) b.push([0.12, arm * 0.8, 0.1, post, 0.6 + arm * 0.4, -FIRST + 0.75, 0xf2f2ea], [0.13, 0.3, 0.11, post, 0.5 + arm * 0.8, -FIRST + 0.75, 0xe8423f]);
      else { b.push([arm, 0.16, 0.1, post + arm / 2, 0.62, -FIRST + 0.75, 0xf2f2ea]); for (const q of [0.25, 0.55, 0.85]) b.push([0.3, 0.17, 0.11, post + arm * q, 0.62, -FIRST + 0.75, 0xe8423f]); roll(FIRST, 6, n === 3 ? 3 : 5, 1, () => geo('calm', () => join([{ is: 'calm' }]))); }
    }
    seg.marks.push(mark(lane, group));
  });
  seg.star = new THREE.Mesh(starGeo, starMat); seg.star.position.set(0, 0.5, -6); seg.star.rotation.set(-0.9, 0, 0); group.add(seg.star);
  seg.ground = new THREE.Mesh(join(b), mat); group.add(seg.ground); group.position.z = -base; scene.add(group);
  return seg;
}
const starGeo = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.2 : 0.42; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ShapeGeometry(s); })();
const starMat = flat(0xffe066);

// The mark on each path: an outline that is always there, and a shape inside that grows while the pointer rests on it.
const SHAPES = [{ n: 40, turn: 0, size: 1.0, color: 0x414bc1 }, { n: 4, turn: Math.PI / 4, size: 1.3, color: 0xfffe30 }, { n: 4, turn: 0, size: 1.25, color: 0xff488f }];
const crossGeo = () => { const b = []; for (const [w, l, z, c] of [[0.34, 1.5, 0, 0x2b2b38], [0.18, 1.34, 0.01, 0xf2f2ea]]) for (const s of [-1, 1]) b.push([w, l, 0.01, z, s, c]); const g = join(b.map(([w, l, d, z, , c]) => [w, l, d, 0, 0, z, c])); g.attributes.position.array.forEach((_, i, p) => { if (i % 3) return; const s = b[Math.floor(i / 72)][4] * Math.PI / 4, x = p[i], y = p[i + 1]; p[i] = x * Math.cos(s) - y * Math.sin(s); p[i + 1] = x * Math.sin(s) + y * Math.cos(s); }); return g; };
function mark(lane, group) {
  const s = SHAPES[lane.kind], g = new THREE.Group(), ring = new THREE.Mesh(geo('ring' + lane.kind, () => new THREE.RingGeometry(0.9, 1, s.n, 1, s.turn)), geo('ink', () => flat(0x2b2b38))), full = new THREE.Mesh(geo('full' + lane.kind, () => new THREE.CircleGeometry(0.9, s.n, s.turn)), geo('fill' + lane.kind, () => flat(s.color)));
  full.add(new THREE.Mesh(geo('edge' + lane.kind, () => new THREE.RingGeometry(0.8, 0.9, s.n, 1, s.turn)), geo('ink', () => flat(0x2b2b38)))); full.children[0].position.z = 0.005; // a dark edge, so it shows on the grass in any colours
  g.add(ring, full); full.position.z = 0.01; g.rotation.x = -Math.PI / 2; g.scale.setScalar(s.size * 0.85); g.position.set(lane.x, 0.03, lane.x ? -0.75 : -1.75); full.scale.setScalar(0.001); group.add(g);
  const x = full.x = new THREE.Mesh(geo('cross', crossGeo), geo('cross-mat', () => new THREE.MeshBasicMaterial({ vertexColors: true }))); x.position.z = 0.03; x.visible = false; g.add(x); // a path that was tried and is blocked
  return full;
}
function buildFlag() {
  const b = [], group = new THREE.Group(), base = CHOICES * LONG;
  for (let r = 0; r < 14; r++) { strip(b, r, GRASS[r % 2]); outside(b, r, r > 4 ? 2 : 4); }
  b.push([0.12, 2.2, 0.12, 1.3, 1.1, -2, 0x8a5a33], [1.1, 0.7, 0.06, 1.85, 1.8, -2, 0x1f5fd0], [0.4, 0.4, 0.08, 1.85, 1.8, -2, 0xffd23f], { is: 'rock', x: -1.6, z: -3 });
  const ground = new THREE.Mesh(join(b), mat); group.add(ground); group.position.z = -base; scene.add(group);
  return { flag: true, base, group, ground, movers: [], marks: [] };
}
const back = new THREE.Mesh((() => { const b = []; for (let r = -9; r < 0; r++) { strip(b, r, GRASS[(r + 10) % 2]); } seed = 5; for (let r = -9; r < -1; r++) for (let x = -11; x < 12; x += 1.1) if (rnd() < 0.5) b.push({ is: pick(['tree', 'pine', 'bush']), x, z: -r }); return join(b); })(), mat); scene.add(back);

// ---------- the hero: a list of small jobs, done one after another ----------
const HOP = 0.7;
const hero = new THREE.Mesh(join([[0.56, 0.03, 0.5, 0, 0.01, 0, 0x33422e], { is: 'calmhero' }]), mat); scene.add(hero);
let jobs = [], H = { x: 0, z: 0, y: 0, face: 0, log: null };
const TURN = (dx, dz) => (Math.abs(dx) > Math.abs(dz) ? (dx < 0 ? Math.PI / 2 : -Math.PI / 2) : dz < 0 ? Math.PI : 0);
/** Hop to column x, row z (rows count forward). x may be a function, worked out when the hop starts. */
const hop = (x, z) => ({ t: 0, start() { this.fx = H.x; this.fz = H.z; this.tx = typeof x === 'function' ? x() : x; H.log = null; H.face = TURN(this.tx - H.x, z - H.z); sound.hop(); }, run(dt) { this.t += dt; const k = Math.min(1, this.t / HOP); H.x = this.fx + (this.tx - this.fx) * k; H.z = this.fz + (z - this.fz) * k; H.y = Math.sin(k * Math.PI) * 0.26; return k >= 1; } });
const until = (test) => ({ run: test });
const pause = (s) => ({ t: 0, run(dt) { this.t += dt; return this.t >= s; } });
const call = (f) => ({ run() { f(); return true; } });
const shake = () => ({ t: 0, start() { sound.no(); }, run(dt) { this.t += dt; const k = Math.min(1, this.t / 1.8); H.turn = Math.sin(k * Math.PI * 2) * 0.4 * Math.sin(k * Math.PI); if (k >= 1) H.turn = 0; return k >= 1; } });
function side(from, to, row) { const n = Math.ceil(Math.abs(to - from) / 1.2 - 0.01), out = []; for (let i = 1; i <= n; i++) out.push(hop(from + (to - from) * i / n, row)); return out; }
/** Straight hops from the waiting spot to the start of a path, or back again: beside the mark, not across it. */
function slant(x, z, home) { const n = Math.max(2, Math.ceil(Math.abs(x) / 1.4)), out = []; for (let i = 1; i <= n; i++) { const k = home ? 1 - i / n : i / n; out.push(hop(x * k, z + 2 * k)); } return out; }
function runJobs(dt) {
  const j = jobs[0]; if (!j) return;
  if (!j.on) { j.on = true; if (j.start) j.start(); }
  if (j.run(dt)) jobs.shift();
}
const put = (m, t) => { const span = m.b - m.a + m.len; let x = m.x + m.speed * t - m.a + m.len / 2; x = ((x % span) + span) % span; return x + m.a - m.len / 2; };

function walk(seg, k) {                                   // everything that follows a press on path k
  const good = k === seg.right, z = seg.base, x = seg.L.lanes[k].x, first = !seg.tried, here = seg.movers.filter((m) => m.lane === k), q = [];
  q.push(...slant(x, z));
  if (!good) {
    seg.tried = true;
    if (seg.type === 'rails') q.push(call(sound.bell));
    q.push(shake());
    if (set.level === 'Dare') q.push(call(() => { hearts--; hud(); }));
    q.push(...slant(x, z, true), call(() => { H.face = 0; seg.shut.add(k); cross = { mesh: seg.marks[k].x, t: 0 }; if (set.level === 'Dare' && hearts <= 0) return outOfHearts(); say('That way is blocked. Try ' + (seg.n === 2 ? 'the other path.' : 'another path.')); fork(); }));
    jobs = q; return;
  }
  const end = FIRST + seg.rows;
  if (seg.type === 'trees') { let at = x; seg.gaps.forEach((g, i) => { if (g !== at) { q.push(...side(at, g, z + 2 + i)); at = g; } q.push(hop(g, z + FIRST + i)); }); }
  if (seg.type === 'rails') q.push(hop(x, z + FIRST));
  if (seg.type === 'road') q.push(until(() => here.every((m) => { // wait until both lanes stay clear for the whole crossing
    const r = m.row - FIRST; for (let t = r * HOP - 0.25; t <= (r + 2) * HOP + 0.25; t += 0.1) if (Math.abs(put(m, t) - x) < m.len / 2 + 0.55) return false; return true;
  })), hop(x, z + FIRST), hop(x, z + FIRST + 1));
  if (seg.type === 'river') for (let r = FIRST; r < end; r++) {
    let log;
    q.push(until(() => { log = here.find((m) => m.row === r && Math.abs(put(m, HOP) - x) < m.len / 2 - 0.6 && put(m, HOP + 1.2) < m.b - 0.6 && put(m, HOP + 1.2) > m.a + 0.6); return !!log; }), hop(x, z + r), call(() => { H.log = { m: log, off: x - log.x }; }), pause(0.7));
  }
  for (let r = end; r <= 5; r++) q.push(hop(x, z + r));
  q.push(hop(x, z + 6), ...side(x, 0, z + 6));
  q.push(call(() => { seg.star.visible = false; if (first) { stars.push(seg.i); sound.star(); } else sound.path(0); seg.got = first; done.push(first); hud(); hops = together(LONG); }));
  q.push(hop(0, z + 7), call(() => veil(() => { at++; H.x = 0; H.z = segs[at].base; arrive(); })));
  jobs = q;
}

// ---------- playing ----------
let hops = together();                                   // the family's hops today, from both modes
let mode = 'title', at = 0, stars = [], done = [], hearts = 3, camZ = 0, played = 0, held = null, restDue = false;
function startStreet() {
  mode = 'play'; at = 0; stars = []; done = []; hearts = 3; jobs = []; point = null; H = { x: 0, z: 0, y: 0, face: 0, log: null, turn: 0 }; camZ = 0; buildStreet(); hud();
}
function arrive() { H.face = 0; camZ = segs[at].base; if (segs[at].flag) { jobs = [hop(0, segs[at].base + 1), pause(1), call(finish)]; } else jobs = [until(() => shade < 0.1), call(fork)]; }
function fork() {
  const seg = segs[at], now = () => { if (street === 1 && at < 2 && !seg.tried) say('Press when the path you want fills up.'); };
  choose(seg.n, (k) => { say(''); chosen = { mesh: seg.marks[k], t: 0 }; walk(seg, k); }, (k) => sound.path(seg.L.lanes[k].kind), Math.max(0, seg.marks.findIndex((_, k) => !seg.shut.has(k)))); now(); // after a wrong turn the light starts on a path that hasn't been tried: one wait less
}
let cross = null;                                         // the newest cross grows for a second, so it never pops up
let chosen = null;                                        // the picked mark stays full, then fades back slowly
function finish() {
  street++; store.set('street', street); const n = stars.length, rest = restDue;
  const items = rest ? [['Stop', stop], ['Keep going', next]] : [['Keep going', next], ['Stop', stop]];
  menu('Street done!', `${n} of ${CHOICES} stars. ${rest ? 'Time for a rest?' : `Together today: ${hops.hops} hops`}`, items, true); sound.star(); if (rest) { played = 0; restDue = false; }
}
function next() { veil(startAndGo); }
function stop() { veil(title); }
function outOfHearts() { menu('Let\u2019s try that street again', 'Look for the clear path.', [['Ready', next]]); }
function startAndGo() { startStreet(); hideMenu(); arrive(); }

// ---------- words on top ----------
const STAR = 'M12 2l3 6.6 7.1.8-5.3 4.8 1.5 7L12 17.6 5.700 21.200l1.500-7L1.900 9.400 9 8.600z', HEART = 'M12 21C4 15 2 11 2 7.500 2 4 6 2 9 3.500c1.500.7 2.500 2 3 3 .5-1 1.500-2.300 3-3 3-1.500 7 .5 7 4 0 3.500-2 7.500-10 13.500z';
const icon = (d, on, color, off = '#4d5a46') => `<svg viewBox="0 0 24 24"><path d="${d}" fill="${on ? color : off}" stroke="#2b2b38" stroke-width="1.800" stroke-linejoin="round"/></svg>`;
function hud() { $('stars').innerHTML = Array.from({ length: CHOICES }, (_, i) => icon(STAR, stars.includes(i), '#ffc93c')).join(''); $('hearts').innerHTML = set.level === 'Dare' ? [0, 1, 2].map((i) => icon(HEART, i < hearts, '#e8423f')).join('') : ''; }
function say(t) { if (t) $('say').textContent = t; $('say').classList.toggle('off', !t); }
const STICKERS = [['#ffc93c', STAR], ['#e8423f', HEART], ['#7fd0ff', 'M12 2c5 7 7 10 7 13a7 7 0 0 1-14 0c0-3 2-6 7-13z'], ['#5cc251', 'M4 20C3 9 10 3 21 3c0 11-6 18-17 17zM4 20l9-9'], ['#ffd9a0', 'M12 3l9 8v10H3V11z'], ['#9b6fd0', 'M3 20V7l5 5 4-8 4 8 5-5v13z'],
  ['#f07a2a', 'M2 12c4-7 11-7 15-1l5-4v10l-5-4c-4 6-11 6-15-1z'], ['#2fa398', 'M2 14h20l-4 7H6zM11 13V2l8 10z'], ['#ff8fab', 'M12 9a4 4 0 1 1 3 3 4 4 0 1 1-3 3 4 4 0 1 1-3-3 4 4 0 1 1 3-3z'], ['#fff1a8', 'M15 2a10 10 0 1 0 7 14A9 9 0 0 1 15 2z'], ['#c9c9d4', 'M2 19c0-9 5-14 10-14s10 5 10 14z'], ['#3f74c9', 'M12 2l10 10-10 10L2 12z']];
let bars = [];
/** Items are [words, what to do, value]. The pointer walks down them. */
function menu(head, text, items, stickers) {
  mode = mode === 'play' ? 'card' : mode; $('head').textContent = head; $('note').textContent = text; $('note').hidden = !text;
  const got = street - 1, full = got ? ((got - 1) % 12) + 1 : 0; $('stickers').innerHTML = stickers ? STICKERS.map(([c, d], i) => icon(d, i < full, c, '#fffdf3')).join('') : ''; $('stickers').hidden = !stickers;
  $('stickers').style.display = stickers ? '' : 'none';
  const box = $('items'); box.innerHTML = ''; bars = items.map(([words, , value]) => { const d = document.createElement('div'), a = document.createElement('span'), v = document.createElement('span'), i = document.createElement('i'); a.textContent = words; v.textContent = value || ''; d.append(a, v, i); box.append(d); return i; });
  $('card').classList.remove('off'); $('hud').classList.toggle('off', mode !== 'pause' && mode !== 'card'); say('');
  choose(items.length, (i) => items[i][1](), (i) => { bars.forEach((b, k) => b.parentNode.classList.toggle('on', k === i)); sound.item(i); });
}

function hideMenu() { $('card').classList.add('off'); $('hud').classList.remove('off'); bars = []; }
// The view never slides: trees going by would flicker. It holds still, and moves on behind a slow fade in the colour of the grass.
const FADE = 1.2; let veilJob = null, shade = 1;
function veil(f) { point = null; veilJob = { t: 0, f }; }

function title() {
  startStreet(); mode = 'title';
  menu('Leap Street', 'One button', [['Play', () => veil(startAndGo)], ['Level', () => { step('level'); title2(1); }, set.level], ['Settings', () => settings(0)], ['Press test', () => veil(pressTest)], ['Original game', leave]]);
}
const keepAt = (i) => { point.i = i; point.tell(i); };     // after a change, stay on the same line
function title2(i) { title(); keepAt(i); }
function settings(i) {
  mode = 'settings'; const turn = (k, n) => () => { step(k); settings(n); };
  menu('Settings', '', [['Pointer waits', turn('wait', 0), set.wait + ' s'], ['Ignore repeat presses', turn('again', 1), set.again + ' s'], ['Sound', turn('sound', 2), set.sound], ['Rest reminder', turn('rest', 3), set.rest + ' min'], ['Back', () => title()]]); keepAt(i);
}
function leave() { try { localStorage.setItem('ls-mode', ''); } catch (e) { /* nothing to undo */ } veil(() => { location.href = '../index.html?pick' + location.search.replace('?', '&').replace(/&pick\b/g, '') + location.hash; }); }
function pauseGame() {
  if (mode !== 'play' || veilJob || shade > 0.5) return; held = { point, words: $('say').classList.contains('off') ? '' : $('say').textContent }; mode = 'pause';
  menu('Paused', '', [['Keep going', resume], ['Stop', stop]]);
}
function resume() { mode = 'play'; hideMenu(); point = held.point; if (point) { point.age = 0; point.t = 0; point.tell(point.i); } if (held.words) say(held.words); held = null; }

// First start: three unhurried presses set how long the pointer waits. No menu to read.
function pressTest() {
  startStreet(); mode = 'test'; hideMenu(); $('hud').classList.add('off'); const times = []; let from = 0;
  const ask = () => { say(times.length ? 'Press again when ready' : 'Press when ready'); from = clock; point = { n: 1, i: 0, t: 0, age: SETTLE, tell() {}, pick() {
    times.push(clock - from); say('');
    if (times.length < 3) jobs = [hop(0, 0), pause(1), call(ask)];
    else { const want = Math.max(4, Math.max(...times) * 1.5); set.wait = STEPS.wait.find((s) => s >= want) || STEPS.wait.at(-1); save(); store.set('ready', 1); jobs = [hop(0, 0), pause(1), call(() => { $('hud').classList.remove('off'); mode = 'play'; arrive(); })]; }
  } }; };
  jobs = [pause(1), call(ask)];
}

// ---------- the clock ----------
function tick(dt) {
  clock += dt;
  if (veilJob) { shade = Math.min(1, shade + dt / FADE); veilJob.t += dt; if (veilJob.t > FADE + 0.2) { const f = veilJob.f; veilJob = null; f(); } } else shade = Math.max(0, shade - dt / FADE);
  $('shade').style.opacity = shade.toFixed(3);
  const still = mode === 'pause' || mode === 'card';
  movePoint(dt);
  if (!still) {
    if (mode === 'play') { played += dt; if (played > set.rest * 60) restDue = true; }
    for (const s of segs) if (s.group.visible) for (const m of s.movers) { m.x = put(m, dt); m.mesh.position.x = m.x; }
    if (H.log) H.x = H.log.m.x + H.log.off;
    runJobs(dt);
  }
  for (const s of segs) { s.group.visible = s.base - camZ < 14 && s.base - camZ > -14; if (!s.flag) s.marks.forEach((m, k) => { m.parent.visible = s === segs[at] || (chosen && chosen.mesh === m) || s.i === at - 1; let f = mode === 'play' && s === segs[at] ? fill(k) : 0; if (chosen && chosen.mesh === m) f = Math.max(f, chosen.t < 3 ? 1 : 1 - (chosen.t - 3)); m.scale.setScalar(Math.max(0.001, f)); }); }
  if (chosen && (chosen.t += dt) > 4) chosen = null;
  if (cross) { cross.t += dt; cross.mesh.visible = true; cross.mesh.scale.setScalar(Math.max(0.001, Math.min(1, cross.t))); if (cross.t > 1) cross = null; }
  bars.forEach((b, i) => { b.style.width = `calc((100% - .8em) * ${fill(i).toFixed(3)})`; });
  let d = H.face - hero.rotation.y + (H.turn || 0); d = Math.atan2(Math.sin(d), Math.cos(d)); hero.rotation.y += d * Math.min(1, dt * 7);
  hero.position.set(H.x, H.y + (H.log ? 0.07 : 0), -H.z);
  camera.position.set(0, 0, -camZ - 3.2).add(CAM); camera.lookAt(0, 0, -camZ - 3.2);
}
const draw = () => renderer.render(scene, camera);
let last = 0, fps = 0;
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(0.05, (now - last) / 1000); last = now; pads(); tick(dt); draw(); fps += (1 / Math.max(dt, 0.001) - fps) * 0.05; }

// ---------- one button, however it arrives: a switch box types Space or Enter, a tablet taps, a remote sends OK. Holding counts once. ----------
const YES = [' ', 'Enter', 'NumpadEnter', 'Select', 'MediaPlayPause'], MOVE = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
const key = (k) => { if (YES.includes(k)) press(); else if (MOVE[k]) nudge(MOVE[k]); else if (k === 'Escape') window.lsBack(); };
addEventListener('keydown', (e) => { if (YES.includes(e.key) || MOVE[e.key]) e.preventDefault(); if (!e.repeat) key(e.keyCode === 23 ? 'Enter' : e.key); });
addEventListener('pointerdown', (e) => { e.preventDefault(); wake(); if (!e.isPrimary) return; if (e.target.closest('#pause')) pauseGame(); else press(); }, { passive: false });
addEventListener('contextmenu', (e) => e.preventDefault());
const heldKeys = new Set();
window.onRemoteKey = (player, k, down) => { if (!down) { heldKeys.delete(k); return; } if (heldKeys.has(k)) return; heldKeys.add(k); key(k); };
window.lsBack = () => { if (mode === 'play') pauseGame(); else if (mode === 'pause' || mode === 'card') stop(); else if (mode === 'settings') title(); else return false; return true; };
let padDown = false;
function pads() { let d = false; for (const p of navigator.getGamepads ? navigator.getGamepads() : []) if (p && p.buttons.some((b) => b.pressed)) d = true; if (d && !padDown) press(); padDown = d; }
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

if (store.get('ready')) title(); else pressTest();
tick(0); draw();
if (TEST) window.__one = { tick, draw, press, set, renderer, title, freeze: () => segs.forEach((x) => x.movers.forEach((m) => { m.speed = 0; })), segs: () => segs, H, get state() { return { mode, at, stars: stars.length, hearts, street, clock, shade, point: point && { i: point.i, t: point.t, age: point.age, n: point.n }, jobs: jobs.length, shut: mode === 'play' && !segs[at].flag ? [...segs[at].shut] : [], x: H.x, z: H.z, fps, tris: renderer.info.render.triangles, calls: renderer.info.render.calls }; } };
else requestAnimationFrame((t) => { last = t; frame(t); });
