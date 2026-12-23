// Leap Street: an endless hopping game. Tap hops forward, swipes sidestep (left/right) or hop back.
import * as THREE from './three.module.min.js';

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
document.getElementById('gname').textContent = GAME_NAME;
if (TV) document.getElementById('how').textContent = 'OK hops forward. Left and right sidestep, down hops back.';

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setClearColor(0x7ec850);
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
const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
const tmpC = new THREE.Color();
function merge(boxes) {
  const pos = [], nor = [], col = [];
  for (const [w, h, d, x, y, z, color, ry] of boxes) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    tmpC.set(color);
    for (let i = 0; i < p.length; i += 3) {
      // a touch darker toward the bottom of each box: cheap fake ambient occlusion
      const k = n[i + 1] < -0.5 ? 0.6 : p[i + 1] < y ? 0.88 : 1;
      pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]);
      col.push(tmpC.r * k, tmpC.g * k, tmpC.b * k);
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
const PAD = 0x2c3a2a; // soft contact shadow under things
function mesh(geo, cast = true, receive = false) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = receive;
  return m;
}

// player: a little box robot with a visor and an antenna
const playerGeo = merge([
  [0.6, 0.03, 0.6, 0, 0.01, 0, PAD],
  [0.16, 0.14, 0.22, -0.16, 0.07, 0, 0x3a3a48],
  [0.16, 0.14, 0.22, 0.16, 0.07, 0, 0x3a3a48],
  [0.6, 0.5, 0.56, 0, 0.4, 0, 0xf07a2a],
  [0.64, 0.1, 0.6, 0, 0.17, 0, 0xd65f18],             // belt
  [0.62, 0.17, 0.5, 0, 0.5, -0.04, 0x2b2b38],          // visor band
  [0.11, 0.09, 0.04, -0.13, 0.52, -0.3, 0x7ff0ff],
  [0.11, 0.09, 0.04, 0.13, 0.52, -0.3, 0x7ff0ff],
  [0.04, 0.09, 0.11, 0.32, 0.52, -0.12, 0x7ff0ff],
  [0.04, 0.09, 0.11, -0.32, 0.52, -0.12, 0x7ff0ff],
  [0.32, 0.28, 0.12, 0, 0.4, 0.32, 0xffd23f],          // backpack
  [0.1, 0.1, 0.04, 0, 0.45, 0.39, 0x2ec4b6],
  [0.04, 0.22, 0.04, 0.12, 0.76, 0.05, 0x2b2b38],      // antenna
  [0.13, 0.13, 0.13, 0.12, 0.9, 0.05, 0xff4466],
]);
const player = mesh(playerGeo);
scene.add(player);

// cars point toward +x; mirrored with scale.x for the other direction
const CAR_COLORS = [0xe8423f, 0x3f7fe8, 0xffc93c, 0x9b5de5, 0x2ec4b6, 0xff8fab, 0xf07a2a];
const carGeos = new Map();
const wheel = (b, x, w = 0.84) => b.push([0.32, 0.32, w, x, 0.16, 0, 0x1e1e26], [0.14, 0.14, w + 0.02, x, 0.16, 0, 0xc8c8d0]);
function carGeo(kind, color) {
  const key = kind + color;
  if (carGeos.has(key)) return carGeos.get(key);
  const dark = tmpC.set(color).multiplyScalar(0.7).getHex();
  let b;
  if (kind === 'truck') {
    b = [
      [2.5, 0.03, 0.92, 0, 0.01, 0, PAD],
      [1.7, 0.85, 0.84, -0.35, 0.62, 0, 0xf2f2ea],
      [1.72, 0.12, 0.86, -0.35, 0.72, 0, color],
      [1.74, 0.06, 0.86, -0.35, 1.03, 0, 0xdcdcd2],
      [0.72, 0.62, 0.82, 0.86, 0.48, 0, color],
      [0.44, 0.27, 0.84, 0.92, 0.64, 0, 0x26364a],
      [0.06, 0.12, 0.84, 1.23, 0.24, 0, 0x8a8a96],         // bumper
      [0.08, 0.12, 0.2, 1.23, 0.36, 0.26, 0xfff3a0], [0.08, 0.12, 0.2, 1.23, 0.36, -0.26, 0xfff3a0],
      [0.06, 0.1, 0.16, -1.21, 0.3, 0.3, 0xff3344], [0.06, 0.1, 0.16, -1.21, 0.3, -0.3, 0xff3344],
    ];
    wheel(b, -0.85); wheel(b, 0.15); wheel(b, 0.88);
  } else {
    b = [
      [1.6, 0.03, 0.92, 0, 0.01, 0, PAD],
      [1.5, 0.4, 0.8, 0, 0.36, 0, color],
      [1.52, 0.08, 0.82, 0, 0.2, 0, dark],
      [0.86, 0.32, 0.72, -0.1, 0.72, 0, 0x26364a],
      [0.6, 0.3, 0.74, -0.1, 0.72, 0, color],               // pillar between windows
      [0.92, 0.08, 0.76, -0.1, 0.9, 0, color],
      [0.06, 0.1, 0.8, 0.77, 0.24, 0, 0x8a8a96], [0.06, 0.1, 0.8, -0.77, 0.24, 0, 0x8a8a96],
      [0.08, 0.12, 0.18, 0.77, 0.42, 0.25, 0xfff3a0], [0.08, 0.12, 0.18, 0.77, 0.42, -0.25, 0xfff3a0],
      [0.06, 0.1, 0.16, -0.77, 0.42, 0.27, 0xff3344], [0.06, 0.1, 0.16, -0.77, 0.42, -0.27, 0xff3344],
    ];
    wheel(b, -0.45); wheel(b, 0.45);
  }
  const g = merge(b); carGeos.set(key, g); return g;
}
const logGeos = new Map();
function logGeo(len) {
  if (logGeos.has(len)) return logGeos.get(len);
  const b = [[len, 0.32, 0.72, 0, 0, 0, 0x8a5a33], [len - 0.1, 0.06, 0.5, 0, 0.17, 0, 0x9b6a3f]];
  for (let i = 0; i < len; i++) b.push([0.07, 0.34, 0.74, -len / 2 + 0.5 + i, 0, 0, 0x6e4426]);
  b.push([0.06, 0.26, 0.6, -len / 2 - 0.02, 0, 0, 0xd9b07a], [0.06, 0.26, 0.6, len / 2 + 0.02, 0, 0, 0xd9b07a]);
  b.push([0.25, 0.08, 0.2, -len / 2 + 0.7, 0.2, 0.15, 0x5aa53a]); // moss
  const g = merge(b); logGeos.set(len, g); return g;
}
const TRAIN_LEN = 13;
const trainGeo = (() => {
  const b = [[TRAIN_LEN, 0.03, 0.97, 0, 0.01, 0, PAD]];
  b.push([3.2, 1.0, 0.86, 4.9, 0.75, 0, 0x2a9d8f], [0.9, 0.5, 0.88, 5.75, 1.45, 0, 0x2a9d8f],
    [0.5, 0.3, 0.9, 5.75, 1.4, 0, 0x26364a], [0.12, 0.22, 0.32, 6.52, 0.75, 0, 0xfff3a0],
    [3.3, 0.12, 0.9, 4.9, 0.3, 0, 0xffd23f], [0.3, 0.4, 0.3, 4.0, 1.45, 0, 0x2b2b38],
    [3.25, 0.1, 0.9, 4.9, 1.28, 0, 0x1f7a6e], [0.2, 0.3, 0.98, 6.55, 0.25, 0, 0x8a8a96]);
  for (const cx of [1.2, -2.2, -5.0]) {
    b.push([3.0, 0.9, 0.86, cx, 0.72, 0, 0xf2f2ea], [3.02, 0.14, 0.88, cx, 0.55, 0, 0xe8423f],
      [2.5, 0.24, 0.88, cx, 0.97, 0, 0x26364a], [3.04, 0.08, 0.9, cx, 1.2, 0, 0xc9c9c0]);
  }
  for (let x = -6; x <= 6; x += 1.5) b.push([0.3, 0.3, 0.92, x, 0.15, 0, 0x202028]);
  return merge(b);
})();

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

// ---------- ground strips ----------
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];
function tree(b, x, z) {
  b.push([0.86, 0.03, 0.86, x, 0.02, z, PAD], [0.28, 0.4, 0.28, x, 0.2, z, 0x8a5a33]);
  if (Math.random() < 0.35) { // pine
    for (let i = 0; i < 3; i++) b.push([0.8 - i * 0.22, 0.36, 0.8 - i * 0.22, x, 0.55 + i * 0.32, z, i % 2 ? 0x2d7d3f : 0x24703a]);
  } else {
    const t = pick([1, 2, 2, 3]);
    for (let i = 0; i < t; i++) b.push([0.78 - i * 0.1, 0.42, 0.78 - i * 0.1, x, 0.6 + i * 0.4, z, i % 2 ? 0x46ad42 : 0x37983c]);
    b.push([0.3, 0.12, 0.3, x + 0.18, 0.62 + t * 0.4 - 0.15, z - 0.18, 0x5cc251]); // light patch on top
  }
}
function rock(b, x, z) {
  b.push([0.8, 0.03, 0.7, x, 0.02, z, PAD], [0.7, 0.36, 0.6, x, 0.18, z, 0x9a9aa6], [0.46, 0.18, 0.4, x - 0.05, 0.42, z, 0xb4b4be]);
}
function groundGeo(row) {
  const { type, i } = row;
  const b = [];
  const shade = (c) => tmpC.set(c).multiplyScalar(0.62).getHex();
  const strip = (c, y = 0, sideOnly = false) => {
    if (!sideOnly) b.push([2 * EDGE, 0.5, 1, 0, y - 0.25, 0, c]);
    b.push([WORLD - EDGE, 0.5, 1, -(EDGE + WORLD) / 2, y - 0.25, 0, shade(c)]);
    b.push([WORLD - EDGE, 0.5, 1, (EDGE + WORLD) / 2, y - 0.25, 0, shade(c)]);
  };
  if (type === 'grass') {
    strip(i % 2 ? 0x86d05a : 0x7ec850);
    for (let x = -WORLD + 1; x <= WORLD - 1; x++) {
      const inside = Math.abs(x) <= HALF;
      if (i < 0 && inside) { tree(b, x, 0); continue; }        // wall of trees behind the start
      if (inside && row.blocked.has(x)) { (row.rocks.has(x) ? rock : tree)(b, x, 0); continue; }
      if (!inside && Math.random() < 0.4) tree(b, x, rnd(-0.1, 0.1));
      else if (inside && Math.random() < 0.18) b.push([0.12, 0.08, 0.12, x + rnd(-0.3, 0.3), 0.04, rnd(-0.3, 0.3), pick([0xffffff, 0xffd23f, 0xff8fab, 0xb9a0ff])]);
      else if (Math.random() < 0.2) b.push([0.3, 0.06, 0.12, x + rnd(-0.3, 0.3), 0.03, rnd(-0.35, 0.35), 0x6cbf48]);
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
    b.push([0.14, 1.3, 0.14, -EDGE - 0.6, 0.65, -0.45, 0x2b2b38], [0.42, 0.42, 0.14, -EDGE - 0.6, 1.4, -0.45, 0x2b2b38],
      [0.5, 0.1, 0.1, -EDGE - 0.6, 0.9, -0.45, 0xf2f2ea, 0.6], [0.5, 0.1, 0.1, -EDGE - 0.6, 0.9, -0.45, 0xe8423f, -0.6]); // crossbuck
  }
  return merge(b);
}

// ---------- rows ----------
// The rail light comes on once and stays on until the train has gone. Never blink it: flashing can trigger seizures.
const LIGHT_OFF = 0x552222, LIGHT_ON = 0xffb020;
const rows = new Map();
let plan = [];
let lastType = 'grass';
function planMore(i) {
  const d = Math.min(1, i / 160);
  const r = Math.random();
  let type, n;
  if (r < 0.45) { type = 'road'; n = 1 + ((Math.random() * (2 + d * 2.5)) | 0); }
  else if (r < 0.75) { type = 'river'; n = 1 + ((Math.random() * (1.6 + d * 1.5)) | 0); }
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
      row.blocked.add(x); if (Math.random() < 0.4) row.rocks.add(x);
    }
  }
  row.group.position.z = -i;
  row.ground = mesh(groundGeo(row), true, true);
  row.group.add(row.ground);
  const d = Math.min(1, i / 160);
  row.dir = Math.random() < 0.5 ? 1 : -1;
  if (type === 'road') {
    row.speed = rnd(1.6, 2.8) + d * 2.4;
    const truck = Math.random() < 0.35;
    const len = truck ? 2.5 : 1.6;
    const count = 2 + ((Math.random() * (1.5 + d * 2)) | 0);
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
    row.speed = rnd(1.0, 2.0) + d * 1.4;
    row.water = new THREE.Mesh(waterGeo, waterMats[row.dir]);
    row.water.position.y = -0.47; row.water.receiveShadow = true;
    row.group.add(row.water);
    const len = pick([2, 3, 3, 4]) - (d > 0.6 && Math.random() < 0.4 ? 1 : 0);
    const count = Math.max(3, Math.round((2 * WORLD * (0.5 - d * 0.12)) / len));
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

// ---------- sound: recorded effects (sfx/) plus a tiny synth ----------
let actx = null, master = null, roadGain = null;
const bufs = {};
function initAudio() {
  if (actx) return;
  try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = actx.createGain(); master.gain.value = 0.9; master.connect(actx.destination);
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
};
function wakeAudio() {
  initAudio();
  if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
}
initAudio();
if (TV) wakeAudio(); // the TV app lets sound start without a tap

// ---------- game state ----------
const $ = (id) => document.getElementById(id);
const ui = { score: $('score'), best: $('best'), title: $('title'), over: $('over'), why: $('why'), final: $('final'), newbest: $('newbest'), fps: $('fps') };
let best = +(store.get('best') || 0);
let state = 'title';      // title | play | dead
let P, scrollRow, deadAt, score, camZ, hornWait = 0, playTime = 0;
if (SHOW_FPS) ui.fps.classList.remove('hide');

function reset() {
  for (const row of [...rows.values()]) dropRow(row);
  plan = []; lastType = 'grass';
  P = { x: 0, r: 0, hop: null, queued: null, ride: null, squash: 0, dead: null, face: 0, bump: 0 };
  scrollRow = -3; score = 0; camZ = 0; playTime = 0;
  for (let i = -BEHIND; i <= AHEAD; i++) makeRow(i);
  player.position.set(0, 0, 0); player.scale.set(1, 1, 1); player.rotation.set(0, 0, 0);
  ui.score.textContent = '0';
  ui.best.textContent = 'Best ' + best;
}

// dx: -1 left, 1 right; dz: 1 forward, -1 back
function act(dx, dz) {
  wakeAudio();
  if (state === 'title') { state = 'play'; ui.title.classList.add('hide'); hop(0, 1); return; }
  if (state === 'dead') {
    if (performance.now() - deadAt < 700) return;   // ignore taps that were meant as hops
    reset(); state = 'play'; ui.over.classList.add('hide'); return;
  }
  if (P.hop) P.queued = [dx, dz]; else hop(dx, dz);
}
const FACE = { '0,1': 0, '0,-1': Math.PI, '-1,0': Math.PI / 2, '1,0': -Math.PI / 2 };
function hop(dx, dz) {
  P.face = FACE[dx + ',' + dz];
  const tr = P.r + dz;
  const onLog = !!P.ride;
  const tx = dz === 0 && onLog ? P.x + dx : Math.round(P.x) + dx;
  const target = rows.get(tr);
  const blocked = !target || (dz === 0 && !onLog && Math.abs(tx) > HALF) || (dz === 0 && onLog && Math.abs(tx) > EDGE)
    || target.blocked.has(Math.round(tx));
  if (blocked) { P.bump = 1; sfx.bump(); return; }
  P.ride = null;
  P.hop = { t: 0, fx: P.x, fr: P.r, tx, tr };
  if (dz === 0) sfx.side(); else sfx.hop();
}

function die(why) {
  if (P.dead) return;
  P.dead = why; P.hop = null; P.ride = null;
  state = 'dead'; deadAt = performance.now();
  if (navigator.vibrate) navigator.vibrate(why === 'water' ? 60 : 120);
  const x = P.x, z = -P.r;
  if (why === 'water' || why === 'edge') { sfx.splash(); burst(x, 0, z, [0xffffff, 0xbfe8ff, 0x3fa7e0], 18, 2.2, 4); }
  else if (why === 'slow') sfx.slow();
  else { sfx.squash(); if (why === 'car') horn(0.8); burst(x, 0.3, z, [0xf07a2a, 0xffd23f, 0x2b2b38], 16, 3, 3); }
  const text = { car: 'Squashed by traffic!', train: 'Flattened by a train!', water: 'Splash! Ride the logs.', edge: 'Swept off the edge!', slow: 'Too slow! Keep hopping.' }[why];
  const newBest = score > best;
  if (newBest) { best = score; store.set('best', best); }
  setTimeout(() => {
    ui.why.textContent = text;
    ui.final.textContent = score;
    ui.newbest.textContent = newBest ? 'New best!' : 'Best ' + best;
    ui.best.textContent = 'Best ' + best;
    ui.over.classList.remove('hide');
    if (BOT) setTimeout(() => act(0, 1), 900);
  }, 650);
}

// ---------- input: tap hops forward, swipes go left, right or back ----------
let touch = null;
const SWIPE = 26; // px
addEventListener('pointerdown', (e) => { e.preventDefault(); touch = { x: e.clientX, y: e.clientY, done: false, id: e.pointerId }; wakeAudio(); }, { passive: false });
function swipeFrom(e) {
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return false;
  touch.done = true;
  if (Math.abs(dx) > Math.abs(dy)) act(dx < 0 ? -1 : 1, 0); else act(0, dy < 0 ? 1 : -1);
  return true;
}
addEventListener('pointermove', (e) => { if (touch && !touch.done && e.pointerId === touch.id) swipeFrom(e); });
addEventListener('pointerup', (e) => {
  if (!touch || e.pointerId !== touch.id) return;
  if (!touch.done && !swipeFrom(e)) act(0, 1);
  touch = null;
});
addEventListener('pointercancel', () => { touch = null; });
const KEYS = {
  ArrowUp: [0, 1], w: [0, 1], W: [0, 1], ' ': [0, 1], Enter: [0, 1], Select: [0, 1], NumpadEnter: [0, 1], MediaPlayPause: [0, 1],
  ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0], ArrowRight: [1, 0], d: [1, 0], D: [1, 0],
  ArrowDown: [0, -1], s: [0, -1], S: [0, -1],
};
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = KEYS[e.key] || (e.keyCode === 23 ? [0, 1] : null);
  if (k) { e.preventDefault(); act(k[0], k[1]); }
});
// The TV app turns remote presses into onRemoteKey calls instead of DOM key events.
window.onRemoteKey = (player, k, down) => { if (down && KEYS[k]) act(KEYS[k][0], KEYS[k][1]); };
window.lsBack = () => false; // nothing to back out of in a run, so the app may close
const padWas = {};
function pollPads() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) {
    if (!p) continue;
    const b = (i) => p.buttons[i] && p.buttons[i].pressed;
    const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    const now = {
      l: b(14) || ax < -0.6, r: b(15) || ax > 0.6, d: b(13) || ay > 0.6,
      u: b(12) || ay < -0.6 || p.buttons.some((x, i) => x.pressed && i < 12),
    };
    const was = padWas[p.index] || {};
    if (now.u && !was.u) act(0, 1);
    if (now.l && !was.l) act(-1, 0);
    if (now.r && !was.r) act(1, 0);
    if (now.d && !was.d) act(0, -1);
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
  if (row.type === 'road' && moverAt(row, x, 0.28)) return 'car';
  if (row.type === 'rails' && row.train.active && Math.abs(row.train.x - x) < TRAIN_LEN / 2 + 0.3) return 'train';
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
  if (BOT && state === 'play' && !P.hop) botMove();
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

function update(dt) {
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
        if (P.r > score) { score = P.r; ui.score.textContent = score; }
        const row = rows.get(P.r);
        if (row.type === 'river') {
          const log = moverAt(row, P.x, -0.05);
          if (log) P.ride = { row, log, off: P.x - log.x }; else die('water');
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
    scrollRow = Math.max(scrollRow + (score > 0 ? rate * dt : 0), P.r - 2);
    if (scrollRow > P.r + 2.6) die('slow');

    for (let i = P.r - BEHIND; i <= P.r + AHEAD; i++) if (!rows.has(i)) makeRow(i);
    for (const row of [...rows.values()]) if (row.i < Math.min(P.r, scrollRow) - BEHIND - 2) dropRow(row);
  }

  // road hum follows how much traffic is around you
  if (roadGain) {
    let n = 0;
    for (let i = P.r - 2; i <= P.r + 3; i++) if (rows.get(i)?.type === 'road') n++;
    const want = state === 'dead' ? 0.05 : Math.min(1, n / 3) * 0.45 + 0.05;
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
  if (P.ride && !P.dead) player.position.y = 0.08;
  updateParts(dt);

  // camera: follows the player, never drifts back, and creeps with the scroll
  const want = Math.max(-player.position.z, scrollRow + 1.4);
  camZ += (want - camZ) * Math.min(1, dt * 5);
  const tx = THREE.MathUtils.clamp(P.x * 0.5, -1.5, 1.5);
  const target = tmpV.set(tx, 0, -camZ - 3);
  camera.position.copy(target).add(CAM_OFF);
  camera.lookAt(target);
  sun.target.position.copy(target);
  sun.position.copy(target).add(SUN_OFF);
}

applyQuality();
reset();
requestAnimationFrame(frame);
window.__game = { act, get state() { return state; }, get score() { return score; }, setQuality(hi) { HQ = hi; applyQuality(); } };
