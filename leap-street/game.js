// Leap Street: an endless hopping game. Tap hops forward, swipes sidestep (left/right) or hop back.
// Two ways to play it here: Hop (one hopper), and Relay (six hoppers, one after the other, down one street). One-button mode is its own page, one/.
import * as THREE from './three.module.min.js';
import { join } from './shapes.js';
import { together } from './together.js';

const GAME_NAME = 'Leap Street';
const SAVE = 'ls-';                   // save-key prefix
const HALF = 4;                       // playable columns are -HALF..HALF
const EDGE = HALF + 0.5;              // drifting past this on a log ends the run
const WORLD = 13;                     // scenery and traffic reach -WORLD..WORLD
const HOP_TIME = 0.13;                // seconds per hop
const AHEAD = 22, BEHIND = 7;         // rows kept alive around the player
const hashFlags = new Set(location.hash.slice(1).split(/[,&]/));
const query = new URLSearchParams(location.search);
const BOT = hashFlags.has('bot');     // #bot: auto-play for testing
const SHOW_FPS = hashFlags.has('fps') || BOT;
const TV = query.has('tv') || hashFlags.has('tv') || window.LS_TV === true;
const store = {
  get(k) { try { return localStorage.getItem(SAVE + k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(SAVE + k, v); } catch (e) {} },
};
// Quality: "hi" has real shadows and sharper pixels; "lo" is for slow GPUs. #hi / #lo force one.
const FORCED = hashFlags.has('hi') ? 'hi' : hashFlags.has('lo') ? 'lo' : null;
let HQ = (FORCED || store.get('quality') || 'hi') === 'hi';

document.title = GAME_NAME;
if (TV) document.documentElement.classList.add('tv');
document.getElementById('gname').textContent = GAME_NAME;
const CLEAR = 0x7ec850;               // beyond the street's end

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setClearColor(CLEAR);
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xd8f0ff, 15, 34);
scene.add(new THREE.HemisphereLight(0xe4f4ff, 0x6f7f4a, 1.45));
const sun = new THREE.DirectionalLight(0xfff0d8, 2.1);
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.02;
Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 });
scene.add(sun, sun.target);
const SUN_OFF = new THREE.Vector3(-5, 12, 4);
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
const CAM_OFF = new THREE.Vector3(4, 11, 7.5);

function applyQuality() {
  renderer.shadowMap.enabled = HQ;
  sun.castShadow = HQ;
  scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
  resize();
}
function resize() {
  const w = innerWidth, h = innerHeight;
  // keep fill cheap: hi caps near 1.6 million pixels, lo draws at 1 pixel per CSS pixel
  const dpr = HQ ? Math.min(devicePixelRatio || 1, 2, Math.sqrt(1.6e6 / (w * h))) : 1;
  renderer.setPixelRatio(Math.max(1, dpr));
  renderer.setSize(w, h, false);
  const aspect = w / h;
  let halfH = 6.2;                                       // landscape: fixed height in world units
  if (aspect < 1.15) halfH = Math.min(11, 5.2 / aspect); // portrait: keep the play width visible
  camera.left = -halfH * aspect; camera.right = halfH * aspect;
  camera.top = halfH; camera.bottom = -halfH;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---------- geometry helpers: each object is one merged mesh with vertex colours ----------
const mat = new THREE.MeshLambertMaterial({ vertexColors: true, shadowSide: THREE.DoubleSide }); // the models have no undersides
const tmpC = new THREE.Color();
const PAD = { grass: 0x4f8f38, road: 0x3c3c46, any: 0x33422e }; // contact shadow under things
function mesh(geo, cast = true, receive = false) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = receive;
  return m;
}

// player: a little robot with a visor and an antenna. The models are made by tools/3d/build-street.sh from street.js.
const playerGeo = join([[0.56, 0.03, 0.5, 0, 0.01, 0, PAD.any], { is: 'hero' }]);
const player = mesh(playerGeo);
scene.add(player);
// A cream square with a dark edge stays on the ground under the hero: without red or green, orange on grass is nearly one colour.
const spot = mesh(join([[0.9, 0.02, 0.84, 0, 0, 0, 0x2b2b38], [0.78, 0.03, 0.72, 0, 0.002, 0, 0xfffdf3]]), false);
scene.add(spot);
// Relay: the robot stays orange (nothing else on the street is), and its backpack, mitts and ears take the hopper's colour. The row of shapes at the top says the same without colour.
const HOPPERS = [
  { color: '#414bc1', shape: '<circle cx="12" cy="12" r="9"/>' }, { color: '#a23304', shape: '<path d="M12 2.500l10 18H2z"/>' }, { color: '#fffe30', shape: '<path d="M3.500 3.500h17v17h-17z"/>' },
  { color: '#a1fffb', shape: '<path d="M12 1.500L22.500 12 12 22.500 1.500 12z"/>' }, { color: '#9689ff', shape: '<path d="M8.500 2h7v6.500H22v7h-6.500V22h-7v-6.500H2v-7h6.500z"/>' }, { color: '#b09928', shape: '<path d="M15 2a10.500 10.500 0 1 0 7 15A9.500 9.500 0 0 1 15 2z"/>' },
]; // the shared player colours and Crosswalk Crew's shapes, in the same order
const hopperGeo = (k) => {
  const h = HOPPERS[k];
  return h.geo ||= join([[0.56, 0.03, 0.5, 0, 0.01, 0, PAD.any], { is: 'hero', swap: { '#ffd23f': h.color, '#d9a81f': h.color, '#2ec4b6': '#fffdf3' } }]);
};
const badge = (k, look = '') => `<svg viewBox="-1 -1 26 26" class="${look}" fill="${HOPPERS[k].color}" stroke="#2b2b38" stroke-width="2" stroke-linejoin="round">${HOPPERS[k].shape}</svg>`;

// cars point toward +x; mirrored with scale.x for the other direction
// the shared colours that stay apart for colour-blind players, without the ones close to the hero's orange or the grey road
const CAR_COLORS = [0x414bc1, 0xfffe30, 0xa1fffb, 0x9689ff, 0x2cb2ac];
const carGeos = new Map();
function carGeo(kind, color) {
  const key = kind + color;
  if (!carGeos.has(key)) carGeos.set(key, join([[kind === 'truck' ? 2.3 : 1.5, 0.03, 0.82, 0, 0.01, 0, PAD.road], { is: kind, paint: color }]));
  return carGeos.get(key);
}
const logGeos = new Map();
function logGeo(len) {
  if (!logGeos.has(len)) logGeos.set(len, join([{ is: 'log' + len }], -0.2));
  return logGeos.get(len);
}
const TRAIN_LEN = 13;
const trainGeo = join([[TRAIN_LEN, 0.03, 0.86, 0, 0.01, 0, PAD.any], { is: 'train' }]);

// ---------- water: a scrolling ripple texture, one per flow direction ----------
function waterTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = '#3fa7e0'; g.fillRect(0, 0, 128, 32);
  g.fillStyle = '#58b9ec'; for (let i = 0; i < 14; i++) g.fillRect(Math.random() * 128, Math.random() * 32, 10 + Math.random() * 18, 2);
  g.fillStyle = '#bfe8ff'; for (let i = 0; i < 6; i++) g.fillRect(Math.random() * 128, Math.random() * 32, 4 + Math.random() * 8, 2);
  g.fillStyle = '#e8f8ff'; g.fillRect(0, 0, 128, 2); g.fillRect(0, 30, 128, 2); // foam at the banks
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping; t.repeat.set(2 * EDGE / 4, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  return t;
}
const waterMats = { 1: new THREE.MeshLambertMaterial({ map: waterTexture() }), '-1': new THREE.MeshLambertMaterial({ map: waterTexture() }) };
const waterGeo = new THREE.BoxGeometry(2 * EDGE, 0.5, 1);

// ---------- particles: one instanced mesh of little cubes ----------
const PN = 96;
const partMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), new THREE.MeshLambertMaterial(), PN);
partMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
partMesh.frustumCulled = false;
const parts = [];
for (let i = 0; i < PN; i++) { parts.push({ life: 0 }); partMesh.setColorAt(i, tmpC.set(0xffffff)); }
scene.add(partMesh);
let partNext = 0;
function burst(x, y, z, colors, n, speed = 2, up = 3) {
  for (let k = 0; k < n; k++) {
    const i = partNext; partNext = (partNext + 1) % PN;
    const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.6);
    Object.assign(parts[i], { x, y, z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: up * (0.5 + Math.random() * 0.6), life: 0.5 + Math.random() * 0.4, size: 0.6 + Math.random() * 0.7 });
    partMesh.setColorAt(i, tmpC.set(colors[k % colors.length]));
  }
  partMesh.instanceColor.needsUpdate = true;
}
const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3();
function updateParts(dt) {
  for (let i = 0; i < PN; i++) {
    const p = parts[i];
    if (p.life > 0) {
      p.life -= dt; p.vy -= 9 * dt;
      p.x += p.vx * dt; p.y = Math.max(0.03, p.y + p.vy * dt); p.z += p.vz * dt;
      const s = Math.max(0, Math.min(1, p.life * 3)) * p.size;
      tmpM.compose(tmpV.set(p.x, p.y, p.z), tmpQ, tmpS.set(s, s, s));
    } else tmpM.makeScale(0, 0, 0);
    partMesh.setMatrixAt(i, tmpM);
  }
  partMesh.instanceMatrix.needsUpdate = true;
}

// ---------- streets: a new one every 20 hops, with its own ground, leaves and name ----------
const STREET = 20;
const leaves = (a, b, c, d, e) => ({ '#37983c': a, '#46ad42': b, '#5cc251': c, '#24703a': d, '#2d7d3f': e });
const STREETS = [
  { name: 'Leap Street', grass: [0x86d05a, 0x7ec850], tuft: 0x6cbf48, pine: 0.35, rocks: 0.4 },
  { name: 'Harvest Lane', grass: [0xcfc268, 0xc6b95e], tuft: 0xa99a42, pine: 0.1, rocks: 0.4, swap: leaves('#a8871f', '#c2a02a', '#dcbc3c', '#7d7328', '#8f8430') },
  { name: 'Frost Road', grass: [0xdbe8ef, 0xd0dfe8], tuft: 0xb4cad8, pine: 0.8, rocks: 0.4, swap: leaves('#4f8f7c', '#a9cbd0', '#f4fafc', '#3b7566', '#cfe2e8') },
  { name: 'Blossom Row', grass: [0x9ad28c, 0x90ca82], tuft: 0x78b56c, pine: 0.1, rocks: 0.2, swap: leaves('#c76a98', '#dc8db2', '#f2b9d0', '#4f8a55', '#5f9c62') },
  { name: 'Sandy Way', grass: [0xe3cf9a, 0xdac58e], tuft: 0xc2aa6c, pine: 0.2, rocks: 0.7, swap: leaves('#5f8f4a', '#77a558', '#93bd6a', '#4f7d48', '#5c8c50') },
];
const streetAt = (i) => STREETS[Math.floor(Math.max(0, i) / STREET) % STREETS.length];

// ---------- ground strips ----------
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];
const quarter = () => ((Math.random() * 4) | 0) * Math.PI / 2;
function tree(b, x, z, look) {
  const is = Math.random() < look.pine ? 'pine' : pick(['bush', 'tree', 'tree']);
  b.push([0.8, 0.03, 0.8, x, 0.02, z, tmpC.set(look.grass[1]).multiplyScalar(0.5).getHex()], { is, x, z, turn: quarter(), size: rnd(0.94, 1.04), swap: look.swap });
}
function rock(b, x, z) {
  b.push([0.74, 0.03, 0.64, x, 0.02, z, PAD.grass], { is: 'rock', x, z, turn: pick([0, Math.PI]) });
}
function groundGeo(row) {
  const { type, i } = row, look = streetAt(i);
  const b = [];
  const shade = (c) => tmpC.set(c).multiplyScalar(0.62).getHex();
  const strip = (c, y = 0, sideOnly = false) => {
    if (!sideOnly) b.push([2 * EDGE, 0.5, 1, 0, y - 0.25, 0, c]);
    b.push([WORLD - EDGE, 0.5, 1, -(EDGE + WORLD) / 2, y - 0.25, 0, shade(c)]);
    b.push([WORLD - EDGE, 0.5, 1, (EDGE + WORLD) / 2, y - 0.25, 0, shade(c)]);
  };
  if (type === 'grass') {
    strip(look.grass[i % 2 ? 0 : 1]);
    for (let x = -WORLD + 1; x <= WORLD - 1; x++) {
      const inside = Math.abs(x) <= HALF;
      if (i < 0 && inside) { tree(b, x, 0, look); continue; }  // wall of trees behind the start
      if (inside && row.blocked.has(x)) { (row.rocks.has(x) ? rock : tree)(b, x, 0, look); continue; }
      if (!inside && Math.random() < 0.4) tree(b, x, rnd(-0.1, 0.1), look);
      else if (inside && Math.random() < 0.18) b.push([0.12, 0.08, 0.12, x + rnd(-0.3, 0.3), 0.04, rnd(-0.3, 0.3), pick([0xffffff, 0xffd23f, 0xff8fab, 0xb9a0ff])]);
      else if (Math.random() < 0.2) b.push([0.3, 0.06, 0.12, x + rnd(-0.3, 0.3), 0.03, rnd(-0.35, 0.35), look.tuft]);
    }
  } else if (type === 'road') {
    strip(0x55555f, -0.03);
    const prevRoad = row.prevType === 'road', nextRoad = row.nextType === 'road';
    if (prevRoad) for (let x = -WORLD + 0.5; x < WORLD; x += 2) b.push([0.9, 0.02, 0.08, x, -0.02, 0.5, 0xe8e8d8]);
    if (!prevRoad) b.push([WORLD * 2, 0.06, 0.1, 0, -0.01, 0.46, 0xb9b9c4]);  // curb
    if (!nextRoad) b.push([WORLD * 2, 0.06, 0.1, 0, -0.01, -0.46, 0xb9b9c4]);
    for (let k = 0; k < 4; k++) b.push([rnd(0.3, 0.8), 0.01, rnd(0.1, 0.3), rnd(-WORLD, WORLD), -0.025, rnd(-0.3, 0.3), 0x4c4c56]); // patches
  } else if (type === 'river') {
    strip(0x3fa7e0, -0.22, true);
  } else if (type === 'rails') {
    strip(0x9b8a74, -0.02);
    for (let x = -WORLD + 0.5; x < WORLD; x += 1) b.push([0.25, 0.06, 0.9, x, 0.0, 0, 0x6e4426]);
    for (let k = 0; k < 10; k++) b.push([0.1, 0.05, 0.1, rnd(-WORLD, WORLD), 0.0, rnd(-0.45, 0.45), 0x7a6e60]);
    b.push([WORLD * 2, 0.08, 0.08, 0, 0.06, -0.3, 0xb8b8c8], [WORLD * 2, 0.08, 0.08, 0, 0.06, 0.3, 0xb8b8c8]);
    for (const s of [-1, 1]) b.push({ is: 'signal', x: s * POST, z: -0.45 }, [0.26, 0.62, 0.26, s * POST, 0.31, 0.42, 0x4a4a58]); // a light and a gate at each end
  }
  return join(b);
}

// ---------- rows ----------
// The rail crossing says "train" twice, so it never depends on a colour: the lamps light, and a striped gate comes down at each end.
const POST = EDGE + 0.6, GATE = 2.6;
const lampGeo = new THREE.BufferGeometry();
{ const one = new THREE.BoxGeometry(0.28, 0.28, 0.05).toNonIndexed().attributes.position.array, at = new Float32Array(one.length * 2);
  for (const [k, s] of [-1, 1].entries()) for (let i = 0; i < one.length; i += 3) at.set([one[i] + s * POST, one[i + 1] + 1.45, one[i + 2] - 0.35], k * one.length + i);
  lampGeo.setAttribute('position', new THREE.BufferAttribute(at, 3)); lampGeo.computeBoundingSphere(); }
const gateGeo = join(Array.from({ length: 6 }, (_, k) => [GATE / 6, 0.15, 0.1, (k + 0.5) * GATE / 6, 0, 0, k % 2 ? 0xf2f2ea : 0xe8423f]), -9);
// The rail light comes on once and stays on until the train has gone. Never blink it: flashing can trigger seizures.
const LIGHT_OFF = 0x552222, LIGHT_ON = 0xffb020;
const rows = new Map();
let plan = [];
let lastType = 'grass';
// The first hops are the easy ones: single lanes, slow cars, wide gaps, long logs and no trains. All of that has gone by row 30.
const ease = (i) => Math.max(0, 1 - i / 30);
function planMore(i) {
  const d = Math.min(1, i / 160), early = i < 12;
  const r = Math.random() * (early ? 0.75 : 1);
  let type, n;
  if (r < 0.45) { type = 'road'; n = early ? 1 : 1 + ((Math.random() * (2 + d * 2.5)) | 0); }
  else if (r < 0.75) { type = 'river'; n = early ? 1 : 1 + ((Math.random() * (1.6 + d * 1.5)) | 0); }
  else { type = 'rails'; n = Math.random() < 0.25 + d * 0.3 ? 2 : 1; }
  for (let k = 0; k < n; k++) plan.push(type);
  const g = Math.random() < 0.3 + (1 - d) * 0.3 ? 2 : 1;
  for (let k = 0; k < g; k++) plan.push('grass');
}
function typeAt(i) {
  if (i <= 3) return 'grass';
  while (plan.length < 2) planMore(i);
  return plan[0];
}
function makeRow(i) {
  let type = 'grass';
  if (i > 3) { if (!plan.length) planMore(i); type = plan.shift(); }
  const row = { i, type, movers: [], group: new THREE.Group(), blocked: new Set(), rocks: new Set() };
  row.prevType = rows.get(i - 1)?.type || lastType;
  row.nextType = typeAt(i + 1);
  lastType = type;
  if (i < 0) for (let x = -HALF; x <= HALF; x++) row.blocked.add(x);
  // a few trees or rocks in the play area; at most two so there's always a way around
  if (type === 'grass' && i > 4) {
    const n = Math.random() < 0.5 ? (Math.random() < 0.5 ? 2 : 1) : 0;
    for (let k = 0; k < n; k++) {
      const x = ((Math.random() * (2 * HALF + 1)) | 0) - HALF;
      row.blocked.add(x); if (Math.random() < streetAt(i).rocks) row.rocks.add(x);
    }
  }
  row.group.position.z = -i;
  row.ground = mesh(groundGeo(row), true, true);
  row.group.add(row.ground);
  const d = Math.min(1, i / 160);
  row.dir = Math.random() < 0.5 ? 1 : -1;
  if (type === 'road') {
    row.speed = (rnd(1.6, 2.8) + d * 2.4) * (1 - 0.4 * ease(i));
    const truck = Math.random() < 0.35;
    const len = truck ? 2.5 : 1.6;
    const count = 2 + (i < 12 ? 0 : (Math.random() * (1.5 + d * 2)) | 0);
    const color = pick(CAR_COLORS);
    let x = rnd(-WORLD, -WORLD + 4);
    for (let k = 0; k < count; k++) {
      const m = mesh(carGeo(truck ? 'truck' : 'car', Math.random() < 0.7 ? color : pick(CAR_COLORS)));
      m.scale.x = row.dir;
      row.group.add(m);
      row.movers.push({ x, len, mesh: m });
      x += (2 * WORLD) / count + rnd(-1, 1);
    }
  } else if (type === 'river') {
    row.speed = (rnd(1.0, 2.0) + d * 1.4) * (1 - 0.35 * ease(i));
    row.water = new THREE.Mesh(waterGeo, waterMats[row.dir]);
    row.water.position.y = -0.47; row.water.receiveShadow = true;
    row.group.add(row.water);
    const len = i < 12 ? 4 : Math.max(2, pick([2, 3, 3, 4]) - (d > 0.6 && Math.random() < 0.4 ? 1 : 0)); // (the shortest log there is a model for)
    const count = Math.max(3, Math.round((2 * WORLD * (0.5 - d * 0.12 + 0.35 * ease(i))) / len));
    let x = -WORLD;
    for (let k = 0; k < count; k++) {
      const m = mesh(logGeo(len), true, true);
      m.position.y = -0.08;
      row.group.add(m);
      row.movers.push({ x, len, mesh: m });
      x += (2 * WORLD) / count;
    }
  } else if (type === 'rails') {
    row.speed = 20 + d * 6;
    row.timer = rnd(1.5, 5);
    row.warn = 0;
    row.train = { x: 999, len: TRAIN_LEN, mesh: mesh(trainGeo), active: false };
    row.train.mesh.scale.x = row.dir;
    row.train.mesh.visible = false;
    row.group.add(row.train.mesh);
    row.lightMat = new THREE.MeshBasicMaterial({ color: LIGHT_OFF });
    row.group.add(new THREE.Mesh(lampGeo, row.lightMat));
    row.shut = 0;
    row.gates = [-1, 1].map((s) => { const g = mesh(gateGeo, false); g.position.set(s * POST, 0.58, 0.42); g.rotation.y = s > 0 ? Math.PI : 0; row.group.add(g); return g; });
    swing(row, 0);
  }
  for (const mv of row.movers) mv.mesh.position.x = mv.x;
  scene.add(row.group);
  rows.set(i, row);
  return row;
}
// The line to beat: a checkered tape with a flag at each end, lying just past the furthest row anyone has reached.
// Checks, because rails and curbs are plain bars; laid once a run, so it never moves or blinks.
const TAPE = (() => { const b = [], n = 2 * EDGE / 0.25; for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) b.push([0.25, 0.03, 0.12, -EDGE + 0.125 + k * 0.25, 0.05, j * 0.12 - 0.06, (k + j) % 2 ? 0xfffdf3 : 0x2b2b38]);
  for (const s of [-1, 1]) { b.push([0.1, 1.5, 0.1, s * (HALF + 1), 0.75, 0, 0x2b2b38]); for (let k = 0; k < 3; k++) for (let j = 0; j < 2; j++) b.push([0.24, 0.22, 0.06, s * (HALF + 1) + 0.17 + k * 0.24, 1.38 - j * 0.22, 0, (k + j) % 2 ? 0xfffdf3 : 0x2b2b38]); }
  const m = mesh(join(b), false); m.visible = false; scene.add(m); return m; })();
const LINE_FROM = 5; // a best score smaller than this has no line: it would lie on the start
/** Moves the gates of a crossing: up (0) to down (1), in about a third of a second. */
function swing(row, dt) {
  row.shut = Math.max(0, Math.min(1, row.shut + (row.warn > 0 || row.train.active ? dt : -dt) * 3));
  for (const g of row.gates) g.rotation.z = (1 - row.shut) * 1.45;
}
function dropRow(row) {
  scene.remove(row.group);
  row.ground.geometry.dispose();
  if (row.lightMat) row.lightMat.dispose();
  rows.delete(row.i);
}

// ---------- sound: recorded effects (sfx/) plus a tiny synth ----------
let actx = null, master = null, roadGain = null, quiet = store.get('sound') === 'off';
const bufs = {};
function initAudio() {
  if (actx) return;
  // The TV drops sound without the roomier 'playback'; 'quicksound' in the address leaves it out, to compare.
  try { actx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: TV && !/quicksound/.test(location.href) ? 'playback' : 'interactive' }); } catch (e) { return; }
  master = actx.createGain(); master.gain.value = quiet ? 0 : 0.9; master.connect(actx.destination);
  for (const n of ['train', 'whistle', 'horn1', 'horn2', 'horn3', 'road']) {
    fetch('sfx/' + n + '.mp3').then((r) => r.arrayBuffer())
      .then((a) => new Promise((ok, no) => actx.decodeAudioData(a, ok, no)))
      .then((b) => { bufs[n] = b; if (n === 'road') startRoad(); }).catch(() => {});
  }
}
function startRoad() {
  roadGain = actx.createGain(); roadGain.gain.value = 0; roadGain.connect(master);
  const s = actx.createBufferSource(); s.buffer = bufs.road; s.loop = true; s.connect(roadGain); s.start();
}
function play(n, vol = 1, rate = 1) {
  const b = bufs[n]; if (!b || !actx || actx.state !== 'running') return;
  const s = actx.createBufferSource(), g = actx.createGain();
  s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol;
  s.connect(g).connect(master); s.start();
}
function beep(f0, f1, dur, type = 'square', vol = 0.12) {
  if (!actx || actx.state !== 'running') return;
  const t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.25, lp = 1200) {
  if (!actx || actx.state !== 'running') return;
  const n = actx.createBuffer(1, actx.sampleRate * dur, actx.sampleRate), d = n.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
  s.buffer = n; f.type = 'lowpass'; f.frequency.value = lp; g.gain.value = vol;
  s.connect(f).connect(g).connect(master); s.start();
}
const horn = (vol = 0.6) => play(pick(['horn1', 'horn2', 'horn3']), vol, rnd(0.92, 1.08));
const sfx = {
  hop: () => beep(420 + Math.random() * 60, 760, 0.07, 'square', 0.05),
  side: () => beep(380 + Math.random() * 40, 560, 0.06, 'square', 0.045),
  bump: () => beep(200, 120, 0.1, 'square', 0.06),
  splash: () => { noise(0.45, 0.35, 900); beep(600, 150, 0.3, 'sine', 0.1); },
  squash: () => { noise(0.2, 0.4, 500); beep(160, 50, 0.25, 'sawtooth', 0.12); },
  slow: () => beep(500, 90, 0.6, 'triangle', 0.12),
  tick: (f) => beep(f, f * 0.94, 0.16, 'triangle', 0.13),
  street: () => { beep(440, 445, 0.12, 'triangle', 0.1); setTimeout(() => beep(554, 560, 0.12, 'triangle', 0.1), 100); setTimeout(() => beep(659, 666, 0.2, 'triangle', 0.1), 200); },
  best: () => { beep(523, 530, 0.12, 'triangle', 0.14); setTimeout(() => beep(784, 794, 0.22, 'triangle', 0.14), 110); },
};
function wakeAudio() {
  initAudio();
  if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
}
initAudio();
if (TV) wakeAudio(); // the TV app lets sound start without a tap

// ---------- game state ----------
const $ = (id) => document.getElementById(id);
const ui = { score: $('score'), best: $('best'), crew: $('crew'), band: $('band'), title: $('title'), over: $('over'), menu: $('menu'), fps: $('fps') };
const CREW = HOPPERS.length;
let relay = false;        // Relay: six hoppers take turns, and the street goes on where the last one crashed
let hopper = 0;           // whose turn it is
const bestKey = () => (relay ? 'relay' : 'best');
let best = +(store.get('best') || 0);
let state = 'title';      // title | play | pass (the next hopper gets ready) | dead (the run is over) | pause
let line = 0;             // the best score when this run began
let P, scrollRow, deadAt, score, camZ, hornWait = 0, playTime = 0, top = 0, uncounted = 0, goalMet = 0, hold = 0;
if (SHOW_FPS) ui.fps.classList.remove('hide');

const newHopper = (x, r) => ({ x, r, hop: null, queued: null, ride: null, squash: 0, dead: null, face: 0, bump: 0, moved: false });
function reset() {
  for (const row of [...rows.values()]) dropRow(row);
  plan = []; lastType = 'grass';
  scrollRow = -3; score = 0; camZ = 0; playTime = 0; hopper = 0; hold = 0; goalMet = 0;
  P = newHopper(0, 0);
  best = +(store.get(bestKey()) || 0); line = best; TAPE.visible = line >= LINE_FROM; TAPE.position.z = -line - 0.5;
  for (let i = -BEHIND; i <= AHEAD; i++) makeRow(i);
  top = AHEAD;
  stand(); band('');
  ui.score.textContent = '0';
  ui.best.textContent = 'Best ' + best;
}
/** Puts the hopper whose turn it is on its feet. */
function stand() {
  player.geometry = relay ? hopperGeo(hopper) : playerGeo;
  player.position.set(P.x, 0, -P.r); player.scale.set(1, 1, 1); player.rotation.set(0, 0, 0);
  ui.crew.innerHTML = relay ? HOPPERS.map((h, k) => badge(k, k < hopper ? 'done' : k === hopper ? 'now' : '')).join('') : '';
}
/** Relay: the next hopper starts on the nearest grass behind the crash. The street itself carries on. */
function nextHopper() {
  let r = P.r; while (r > 0 && rows.get(r)?.type !== 'grass') r--;
  const free = [0, 1, -1, 2, -2, 3, -3].find((x) => !rows.get(r).blocked.has(x));
  hopper++; P = newHopper(free, r); scrollRow = r - 2; stand();
}

// ---------- the band: one line of words while playing. A warning (with a bar that runs out) goes before a street's name. ----------
let bandFor = 0, bandText = '';
function band(text, left = null, seconds = 0) {
  if (text !== bandText) { bandText = text; if (text) ui.band.firstElementChild.textContent = text; ui.band.classList.toggle('off', !text); ui.band.classList.toggle('warn', left !== null); }
  if (left !== null) ui.band.lastElementChild.style.transform = `scaleX(${left.toFixed(3)})`;
  bandFor = seconds;
}
const WARN = 3.5; // seconds before "Too slow!" that the warning comes up
let ticked = 0;
function warnings(dt, rate) {
  const slow = P.moved ? (P.r + 2.6 - scrollRow) / rate : 99, drift = P.ride ? (EDGE - P.x * P.ride.row.dir) / P.ride.row.speed : 99, left = Math.min(slow, drift * 2);
  if (left < WARN) {
    const n = Math.ceil(left); if (n !== ticked) { ticked = n; sfx.tick(330 + n * 50); }
    band(drift * 2 < slow ? 'Hop off the log!' : 'Keep hopping!', Math.max(0, left / WARN));
  } else { ticked = 0; if (bandFor > 0 && (bandFor -= dt) > 0) return; if (bandText) band(''); }
}

// ---------- choices on a card: arrows move, OK takes the lit one, a tap takes the one it lands on ----------
let menu = null;                                         // { items: [element, what to do][], i }
function choices(items, i = 0) { menu = { items, i }; light(); }
function light() { menu.items.forEach(([el], k) => el.classList.toggle('on', k === menu.i)); menu.lit?.(menu.i); }
function move(d) { menu.i = (menu.i + d + menu.items.length) % menu.items.length; light(); }
const only = (card) => { for (const c of [ui.title, ui.over, ui.menu]) c.classList.toggle('hide', c !== card); $('hud').classList.toggle('bare', card === ui.title || state === 'dead'); };

const HOW = [
  TV ? 'OK hops forward. Left and right sidestep, down hops back.' : 'Tap to hop forward. Swipe left or right to sidestep, down to hop back.',
  'Six hoppers, one long street. When one crashes, pass it on.',
  'One press picks a path, with all the time in the world.',
];
function toTitle() {
  count(); reset(); state = 'title'; only(ui.title);
  const start = (r) => () => { relay = r; reset(); state = 'play'; only(null); hop(0, 1); };
  choices([[$('mHop'), start(false)], [$('mRelay'), start(true)], [$('mOne'), goOne]], relay ? 1 : 0);
  menu.lit = (i) => { $('how').textContent = HOW[i]; }; light();
}
// One-button mode is its own page (one/), made without any flashing. It remembers itself, so the next start goes straight there.
function goOne() { location.href = 'one/index.html' + location.search.replace(/[?&]pick\b/, '') + location.hash; }

/** Adds this run's hops to today's total. Not at every hop: saving takes a moment on a TV. */
function count() { const t = together(uncounted); uncounted = 0; goalMet = t.reached || goalMet; return t; }

function pause() {
  if (state !== 'play' && state !== 'pass') return;
  const from = state; count(); state = 'pause'; only(ui.menu); if (roadGain) roadGain.gain.value = 0;
  const sound = () => { $('pSound').textContent = quiet ? 'Sound: off' : 'Sound: on'; }; sound();
  choices([
    [$('pGo'), () => { if (from === 'pass') return passCard(); state = 'play'; hold = 1; only(null); menu = null; }],
    [$('pSound'), () => { quiet = !quiet; store.set('sound', quiet ? 'off' : 'on'); if (master) master.gain.value = quiet ? 0 : 0.9; sound(); }],
    [$('pMenu'), toTitle],
  ]);
}
/** Back on the remote, Escape, or the pause button. False on the title, so the TV app may close. */
function back() {
  if (state === 'title') return false;
  if (state === 'play' || state === 'pass') pause(); else toTitle();
  return true;
}

// dx: -1 left, 1 right; dz: 1 forward, -1 back; ok: a press that takes a choice (OK, Space, a tap) and not the up arrow
function act(dx, dz, ok = dz === 1) {
  wakeAudio();
  if (state === 'play') { hold = 0; if (P.hop) P.queued = [dx, dz]; else hop(dx, dz); return; }
  if ((state === 'dead' || state === 'pass') && (ui.over.classList.contains('hide') || performance.now() - deadAt < 1000)) return; // presses that were meant as hops
  if (!menu) return;
  if (ok || (dz === 1 && state !== 'pause')) menu.items[menu.i][1](); else move(dx || -dz);
}
const FACE = { '0,1': 0, '0,-1': Math.PI, '-1,0': Math.PI / 2, '1,0': -Math.PI / 2 };
function hop(dx, dz) {
  P.face = FACE[dx + ',' + dz];
  const tr = P.r + dz;
  const onLog = !!P.ride;
  // off a log's end the nearest column can lie outside the street: come back in
  const tx = dz === 0 && onLog ? P.x + dx : THREE.MathUtils.clamp(Math.round(P.x), -HALF, HALF) + dx;
  const target = rows.get(tr);
  const blocked = !target || (dz === 0 && !onLog && Math.abs(tx) > HALF) || (dz === 0 && onLog && Math.abs(tx) > EDGE)
    || target.blocked.has(Math.round(tx));
  if (blocked) { P.bump = 1; sfx.bump(); return; }
  P.ride = null; P.moved = true;
  P.hop = { t: 0, fx: P.x, fr: P.r, tx, tr };
  if (dz === 0) sfx.side(); else sfx.hop();
}

/** The hopper is further than anybody was in this run. */
function further() {
  uncounted += P.r - score; score = P.r; ui.score.textContent = score;
  if (score % STREET === 0 && score) { band(streetAt(score).name, null, 2.5); sfx.street(); }
  if (score > line) record();
}
// Past the old best: kept at once, so leaving in the middle of a run never loses it.
function record() {
  best = score; store.set(bestKey(), best);
  ui.best.textContent = line >= LINE_FROM ? 'New best!' : 'Best ' + best;
  if (score !== line + 1 || line < LINE_FROM) return;
  sfx.best(); burst(P.x, 0.3, -P.r, [0xffd23f, 0xfffdf3, 0x414bc1], 24, 2.6, 4);
}

const WHY = { car: 'Squashed by traffic!', train: 'Flattened by a train!', water: 'Splash! Ride the logs.', edge: 'Swept off the edge!', slow: 'Too slow! Keep hopping.' };
function die(why) {
  if (P.dead) return;
  P.dead = why; P.hop = null; P.ride = null; band('');
  const last = !relay || hopper === CREW - 1, now = P;
  state = last ? 'dead' : 'pass'; deadAt = performance.now(); menu = null;
  if (navigator.vibrate) navigator.vibrate(why === 'water' ? 60 : 120);
  const x = P.x, z = -P.r;
  if (why === 'water' || why === 'edge') { sfx.splash(); burst(x, 0, z, [0xffffff, 0xbfe8ff, 0x3fa7e0], 18, 2.2, 4); }
  else if (why === 'slow') sfx.slow();
  else { sfx.squash(); if (why === 'car') horn(0.8); burst(x, 0.3, z, [0xf07a2a, 0xffd23f, 0x2b2b38], 16, 3, 3); }
  setTimeout(() => { if (P === now && state === (last ? 'dead' : 'pass')) (last ? endCard : passCard)(); }, 650);
}
const press = TV ? 'OK' : 'Tap';
/** Between two hoppers: who is next, and that they start when they are ready. */
function passCard() {
  count(); state = 'pass'; only(ui.over); ui.over.classList.add('passing');
  $('why').textContent = WHY[P.dead]; $('final').innerHTML = badge(hopper + 1); $('newbest').textContent = `Pass it on! Hopper ${hopper + 2} of ${CREW}`;
  $('again').textContent = press + ' when ready';
  choices([[$('again'), () => { nextHopper(); state = 'play'; only(null); menu = null; }]]);
  if (BOT) setTimeout(() => act(0, 1), 900);
}
function endCard() {
  const t = count(), short = best - score + 1;
  only(ui.over); ui.over.classList.remove('passing');
  $('why').textContent = relay ? 'All six have hopped!' : WHY[P.dead];
  $('final').textContent = score;
  $('newbest').textContent = score > line ? 'New best!' : short <= 10 ? `${short} more ${short === 1 ? 'hop' : 'hops'} for a new best` : 'Best ' + best;
  $('today').firstElementChild.textContent = goalMet ? `Together today: ${t.hops} hops. You passed ${goalMet}!` : `Together today: ${t.hops} of ${t.goal} hops`;
  $('today').lastElementChild.firstElementChild.style.width = (goalMet ? 100 : t.hops / t.goal * 100) + '%';
  ui.best.textContent = 'Best ' + best;
  $('again').textContent = press + ' to play again';
  choices([[$('again'), () => { reset(); state = 'play'; only(null); menu = null; }], [$('games'), toTitle]]);
  if (BOT) setTimeout(() => act(0, 1), 900);
}

// ---------- input: tap hops forward, swipes go left, right or back ----------
let touch = null;
const SWIPE = 26; // px
addEventListener('pointerdown', (e) => { e.preventDefault(); touch = { x: e.clientX, y: e.clientY, done: false, id: e.pointerId }; wakeAudio(); }, { passive: false });
function swipeFrom(e) {
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return false;
  touch.done = true;
  if (Math.abs(dx) > Math.abs(dy)) act(dx < 0 ? -1 : 1, 0); else act(0, dy < 0 ? 1 : -1, false);
  return true;
}
function tap(e) {
  if (e.target.closest?.('#pause')) return back();
  const i = menu ? menu.items.findIndex(([el]) => el.contains(e.target)) : -1;
  if (i >= 0) { menu.i = i; light(); } else if (state === 'pause') return; // a tap beside the pause menu changes nothing
  act(0, 1);
}
addEventListener('pointermove', (e) => { if (touch && !touch.done && e.pointerId === touch.id) swipeFrom(e); });
addEventListener('pointerup', (e) => {
  if (!touch || e.pointerId !== touch.id) return;
  if (!touch.done && !swipeFrom(e)) tap(e);
  touch = null;
});
addEventListener('pointercancel', () => { touch = null; });
const OK = [0, 1, true], UP = [0, 1, false], LEFT = [-1, 0], RIGHT = [1, 0], DOWN = [0, -1];
const KEYS = {
  ArrowUp: UP, w: UP, W: UP, ' ': OK, Enter: OK, Select: OK, NumpadEnter: OK, MediaPlayPause: OK,
  ArrowLeft: LEFT, a: LEFT, A: LEFT, ArrowRight: RIGHT, d: RIGHT, D: RIGHT, ArrowDown: DOWN, s: DOWN, S: DOWN,
};
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { back(); return; }
  const k = KEYS[e.key] || (e.keyCode === 23 ? OK : null);
  if (k) { e.preventDefault(); act(...k); }
});
// The TV app turns remote presses into onRemoteKey calls instead of DOM key events.
window.onRemoteKey = (player, k, down) => { if (down && KEYS[k]) act(...KEYS[k]); };
window.lsBack = back;
// Somebody left the app or the TV went to sleep: wait for them, and be quiet meanwhile.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { if (actx) actx.resume().catch(() => {}); return; }
  pause(); count(); if (actx) actx.suspend().catch(() => {});
});
const padWas = {};
function pollPads() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) {
    if (!p) continue;
    const b = (i) => p.buttons[i] && p.buttons[i].pressed;
    const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    const now = {
      l: b(14) || ax < -0.6, r: b(15) || ax > 0.6, d: b(13) || ay > 0.6, u: b(12) || ay < -0.6,
      ok: p.buttons.some((x, i) => x.pressed && i < 12 && i !== 9), menu: b(9),
    };
    const was = padWas[p.index] || {};
    if (now.ok && !was.ok) act(...OK);
    if (now.u && !was.u) act(...UP);
    if (now.l && !was.l) act(...LEFT);
    if (now.r && !was.r) act(...RIGHT);
    if (now.d && !was.d) act(...DOWN);
    if (now.menu && !was.menu) back();
    padWas[p.index] = now;
  }
}

// ---------- collisions ----------
function moverAt(row, x, pad) {
  for (const m of row.movers) if (Math.abs(m.x - x) < m.len / 2 + pad) return m;
  return null;
}
function hitTest(row, x) {
  if (!row) return null;
  if (row.type === 'road' && moverAt(row, x, 0.2)) return 'car'; // a little less than it looks: a brush past is a near miss
  if (row.type === 'rails' && row.train.active && Math.abs(row.train.x - x) < TRAIN_LEN / 2 + 0.22) return 'train';
  return null;
}

// ---------- bot for headless testing (#bot) ----------
const look = (m, row, t) => m.x + row.dir * row.speed * t;
function safeAt(row, tx) {
  if (!row || row.blocked.has(Math.round(tx))) return false;
  if (row.type === 'road') {
    for (const m of row.movers) for (const t of [0.05, 0.15, 0.3]) if (Math.abs(look(m, row, t) - tx) < m.len / 2 + 0.7) return false;
  } else if (row.type === 'river') {
    return row.movers.some((m) => Math.abs(look(m, row, HOP_TIME) - tx) < m.len / 2 - 0.15);
  } else if (row.type === 'rails') {
    if (row.train.active || row.warn > 0 || row.timer < 0.5) return false;
  }
  return true;
}
function botMove() {
  const next = rows.get(P.r + 1), here = rows.get(P.r), tx = Math.round(P.x);
  if (safeAt(next, tx)) return hop(0, 1);
  if (here.type === 'river' || !next.blocked.has(tx)) return;   // wait for a gap
  for (const dx of tx > 0 ? [-1, 1] : [1, -1]) {                  // step around a tree
    if (Math.abs(tx + dx) <= HALF && !here.blocked.has(tx + dx) && safeAt(here, tx + dx)) return hop(dx, 0);
  }
}

// ---------- loop ----------
let last = performance.now(), fpsAcc = 0, fpsN = 0, drawMs = 0;
let qAcc = 0, qN = 0; // auto quality check
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  pollPads();
  if (BOT && state === 'play' && hold <= 0 && !P.hop) botMove();
  update(dt);
  const t0 = performance.now();
  renderer.render(scene, camera);
  drawMs += performance.now() - t0;
  fpsAcc += dt; fpsN++;
  if (fpsAcc > 1) {
    const fps = fpsN / fpsAcc;
    window.__stats = { fps, drawMs: drawMs / fpsN, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, row: P.r, best, state, hq: HQ };
    if (SHOW_FPS) ui.fps.textContent = `${Math.round(fps)} fps  ${(drawMs / fpsN).toFixed(1)} ms  ${renderer.info.render.calls} draws  ${HQ ? 'hi' : 'lo'}  row ${P.r}`;
    fpsAcc = 0; fpsN = 0; drawMs = 0;
  }
  // slow device? after a few seconds of play, drop to the cheap look for good (unless forced)
  if (HQ && !FORCED && state === 'play' && playTime > 2) {
    qAcc += dt; qN++;
    if (qAcc > 3) {
      if (qN / qAcc < 48) { HQ = false; store.set('quality', 'lo'); applyQuality(); }
      qAcc = 0; qN = 0; playTime = -1e9; // check once per page load
    }
  }
}

const clear = new THREE.Color(CLEAR);
function update(dt) {
  if (state === 'pause') return;
  if (hold > 0) { hold -= dt; return; } // a moment to look, after a pause
  const t = performance.now() / 1000;
  for (const m of Object.values(waterMats)) m.map.offset.x -= (m === waterMats[1] ? 1 : -1) * dt * 0.35;
  // move traffic, logs and trains on every live row
  for (const row of rows.values()) {
    if (row.type === 'road' || row.type === 'river') {
      for (const m of row.movers) {
        m.x += row.dir * row.speed * dt;
        const lim = WORLD + m.len / 2;
        if (m.x > lim) m.x -= 2 * lim; else if (m.x < -lim) m.x += 2 * lim;
        m.mesh.position.x = m.x;
      }
      if (row.type === 'river') for (const m of row.movers) m.mesh.position.y = -0.08 + Math.sin(t * 2.5 + m.x) * 0.02;
      // drivers honk when they're about to pass close by
      if (row.type === 'road' && state === 'play' && Math.abs(row.i - P.r) <= 1) {
        for (const m of row.movers) {
          const d = (m.x - P.x) * row.dir;
          if (d > -m.len / 2 - 2.6 && d < -m.len / 2 - 1.2 && !m.honked && hornWait <= 0) {
            m.honked = true;
            if (Math.random() < 0.3) { horn(row.i === P.r ? 0.55 : 0.35); hornWait = 1.8; }
          } else if (Math.abs(d) > 6) m.honked = false;
        }
      }
    } else if (row.type === 'rails') {
      const tr = row.train, near = Math.abs(row.i - P.r);
      swing(row, dt);
      if (tr.active) {
        tr.x += row.dir * row.speed * dt;
        tr.mesh.position.x = tr.x;
        if (Math.abs(tr.x) > WORLD + TRAIN_LEN) { tr.active = false; tr.mesh.visible = false; row.timer = rnd(2.5, 7); row.lightMat.color.setHex(LIGHT_OFF); }
      } else if (row.warn > 0) {
        row.warn -= dt;
        if (row.warn <= 0) {
          tr.active = true; tr.mesh.visible = true; tr.x = -row.dir * (WORLD + TRAIN_LEN / 2);
          if (near <= 6 && state !== 'title') play('train', Math.max(0.15, 0.9 - near * 0.12));
        }
      } else {
        row.timer -= dt;
        if (row.timer <= 0) { row.warn = 1.3; row.lightMat.color.setHex(LIGHT_ON); if (near <= 6 && state !== 'title') play('whistle', Math.max(0.12, 0.7 - near * 0.09)); }
      }
    }
  }
  hornWait -= dt;

  if (state === 'play') {
    playTime += dt;
    if (P.hop) {
      const h = P.hop;
      h.t += dt / HOP_TIME;
      const k = Math.min(1, h.t);
      P.x = h.fx + (h.tx - h.fx) * k;
      player.position.y = Math.sin(k * Math.PI) * (h.tr === h.fr ? 0.4 : 0.55);
      player.position.z = -(h.fr + (h.tr - h.fr) * k);
      if (k >= 1) {
        P.hop = null; P.r = h.tr; P.x = h.tx; player.position.y = 0;
        if (P.r > score) further();
        const row = rows.get(P.r);
        if (row.type === 'river') {
          const log = moverAt(row, P.x, 0.25);           // a toe on the end is enough, and the hopper scrambles on
          if (log) { const most = log.len / 2 - 0.15; P.ride = { row, log, off: THREE.MathUtils.clamp(P.x - log.x, -most, most) }; } else die('water');
        } else if (row.type === 'grass' && HQ) burst(P.x, 0.05, -P.r, [0xd9f2b0, 0xa8dc80], 4, 1.2, 1.2);
        P.squash = 1;
        if (state === 'play' && P.queued) { const q = P.queued; P.queued = null; hop(q[0], q[1]); }
      }
    } else if (P.ride) {
      P.x = P.ride.log.x + P.ride.off;
      if (Math.abs(P.x) > EDGE) die('edge');
    }
    const hit = hitTest(rows.get(P.r), P.x) || (P.hop && P.hop.t > 0.5 && hitTest(rows.get(P.hop.tr), P.x));
    if (hit) die(hit);

    // slow pressure: the view creeps forward; fall too far behind and the run ends
    const rate = 0.32 + Math.min(score / 300, 0.35);
    scrollRow = Math.max(scrollRow + (P.moved ? rate * dt : 0), P.r - 2);
    if (scrollRow > P.r + 2.6) die('slow');
    if (!P.dead) warnings(dt, rate);

    while (top < P.r + AHEAD) makeRow(++top);
    const keep = BEHIND + (relay ? 7 : 2);               // the next hopper may start up to five rows further back
    for (const row of rows.values()) if (row.i < Math.min(P.r, scrollRow) - keep) dropRow(row);
  }

  // road hum follows how much traffic is around you
  if (roadGain) {
    let n = 0;
    for (let i = P.r - 2; i <= P.r + 3; i++) if (rows.get(i)?.type === 'road') n++;
    const want = state === 'dead' || state === 'pass' ? 0.05 : Math.min(1, n / 3) * 0.45 + 0.05;
    roadGain.gain.value += (want - roadGain.gain.value) * Math.min(1, dt * 2);
  }

  // player pose
  player.position.x = P.x;
  if (!P.hop && !P.dead) player.position.z = -P.r;
  P.squash = Math.max(0, P.squash - dt * 6);
  P.bump = Math.max(0, P.bump - dt * 5);
  let dr = P.face - player.rotation.y;
  dr = Math.atan2(Math.sin(dr), Math.cos(dr));
  player.rotation.y += dr * Math.min(1, dt * 25);
  if (P.dead === 'car' || P.dead === 'train') { player.scale.set(1.3, 0.15, 1.3); player.position.y = 0; }
  else if (P.dead === 'water' || P.dead === 'edge') { player.position.y = Math.max(-1.2, player.position.y - dt * 2.5); }
  else {
    const s = P.squash * 0.18 + Math.sin(P.bump * Math.PI) * 0.12;
    player.scale.set(1 + s * 0.7, 1 - s, 1 + s * 0.7);
  }
  if (P.ride && !P.dead) player.position.y = 0.12;
  spot.visible = !P.dead; spot.position.set(player.position.x, P.ride ? 0.13 : 0.03, player.position.z);
  updateParts(dt);

  // camera: follows the player, never drifts back, and creeps with the scroll
  const want = Math.max(-player.position.z, scrollRow + 1.4);
  camZ += (want - camZ) * Math.min(1, dt * 5);
  const tx = THREE.MathUtils.clamp(P.x * 0.5, -1.5, 1.5);
  const target = tmpV.set(tx, 0, -camZ - 3);
  renderer.setClearColor(clear.lerp(tmpC.set(streetAt(camZ - 4).grass[1]), Math.min(1, dt * 2)));
  camera.position.copy(target).add(CAM_OFF);
  camera.lookAt(target);
  sun.target.position.copy(target);
  sun.position.copy(target).add(SUN_OFF);
}

applyQuality();
relay = hashFlags.has('relay');
toTitle();
requestAnimationFrame(frame);
window.__game = { act, get state() { return state; }, get score() { return score; }, setQuality(hi) { HQ = hi; applyQuality(); } };
