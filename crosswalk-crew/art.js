// Crosswalk Crew: every model, built in code from softly rounded blocks. Each thing is one mesh with vertex colours, so
// a whole street is a few dozen draw calls. Nothing here blinks: no flashing light, ever (see README).
import * as THREE from './three.module.min.js';
import { HALF, LINE, WORLD, WALK, GUARD_X } from './rules.js';

// Six hoppers. The colours are the Okabe-Ito set, made to stay apart for colour-blind players (tools/crosswalk-colors.mjs
// checks them), and each also has a shape and a hat. No hopper is a star or a heart: those mean stars won and hearts left.
export const LOOKS = [
  { name: 'Blue', shape: 'circle', color: '#0072b2', dark: '#00436a', hat: 'cap' },
  { name: 'Orange', shape: 'triangle', color: '#e69f00', dark: '#8a5a00', hat: 'bunny' },
  { name: 'Sky', shape: 'square', color: '#56b4e9', dark: '#1f6c99', hat: 'beanie' },
  { name: 'Green', shape: 'diamond', color: '#009e73', dark: '#005c43', hat: 'helmet' },
  { name: 'Pink', shape: 'plus', color: '#cc79a7', dark: '#834267', hat: 'bow' },
  { name: 'Yellow', shape: 'moon', color: '#f0e442', dark: '#857c00', hat: 'cowboy' },
];
/** The outline of a hopper's shape in a 100 by 100 box, for the page, the phones and the markers over their heads. */
export const SHAPES = {
  circle: 'M50 8a42 42 0 1 0 .01 0Z', triangle: 'M50 8 95 88H5Z', square: 'M13 13H87V87H13Z', diamond: 'M50 3 97 50 50 97 3 50Z',
  plus: 'M34 6H66V34H94V66H66V94H34V66H6V34H34Z', moon: 'M66 5A46 46 0 1 0 95 72 38 38 0 1 1 66 5Z',
  heart: 'M50 92C10 62 4 44 4 32 4 8 38 2 50 27 62 2 96 8 96 32 96 44 90 62 50 92Z', star: 'M50 3 64 36 99 39 72 62 81 97 50 78 19 97 28 62 1 39 36 36Z',
};

export const PALETTES = [
  { sky: 0xbfe6f5, grass: 0x8ccf63, leaf: [0x4fae49, 0x3f993f], pave: 0xe9dcc4, curb: 0xc9b894, walls: [0xf4b183, 0xf7d774, 0x9fd3c7, 0xf2a7a0] },
  { sky: 0xf6e3bd, grass: 0xb9c766, leaf: [0xe08a35, 0xc9602c], pave: 0xe6d3b3, curb: 0xc0a87f, walls: [0xd98f6a, 0xe8c07d, 0xa9bf8f, 0xc98a7d] },
  { sky: 0xd5e5f2, grass: 0xeaf1f5, leaf: [0x4d8c6f, 0x3f7a60], pave: 0xd7dde4, curb: 0xa9b4c0, walls: [0xc76d5e, 0x7f9fc4, 0xe0b36a, 0x8dae9a] },
  { sky: 0xf3c9b0, grass: 0x8fb573, leaf: [0x5f9a55, 0x4c8549], pave: 0xe5cdbb, curb: 0xbb9d88, walls: [0xb388c9, 0xf0a36b, 0x7fb6bd, 0xe58a94] },
];

const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
const C = new THREE.Color(), V = new THREE.Vector3(), I = new THREE.Vector3();
const INK = 0x26304a, PAD = 0x000000;

/** A box with softly rounded edges (108 triangles) or, with r = 0, a plain one (12). */
function block(w, h, d, r) {
  if (!r) return new THREE.BoxGeometry(w, h, d).toNonIndexed();
  const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal;
  r = Math.min(r, w * 0.45, h * 0.45, d * 0.45);
  const half = [w / 2, h / 2, d / 2], get = ['getX', 'getY', 'getZ'];
  for (let i = 0; i < p.count; i++) {
    const at = half.map((H, a) => { const v = p[get[a]](i); return Math.abs(v) > H * 0.9 ? Math.sign(v) * H : Math.sign(v) * (H - r); });
    I.set(...at.map((v, a) => Math.sign(v) * Math.min(Math.abs(v), half[a] - r))); V.set(...at).sub(I).normalize();
    n.setXYZ(i, V.x, V.y, V.z); V.multiplyScalar(r).add(I); p.setXYZ(i, V.x, V.y, V.z);
  }
  return g.toNonIndexed();
}
/** Boxes: [w, h, d, x, y, z, colour, { r: roundness, ry, rz, rx }] merged into one geometry. */
function merge(boxes, round = 0) {
  const pos = [], nor = [], col = [];
  for (const [w, h, d, x, y, z, color, o] of boxes) {
    const r = o && o.r !== undefined ? o.r : round, g = o && o.geo ? o.geo.toNonIndexed() : block(w, h, d, r);
    if (o) { if (o.rx) g.rotateX(o.rx); if (o.rz) g.rotateZ(o.rz); if (o.ry) g.rotateY(o.ry); }
    g.translate(x, y, z); C.set(color);
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) { const k = n[i + 1] < -0.5 ? 0.62 : p[i + 1] < y - h * 0.3 ? 0.9 : 1; pos.push(p[i], p[i + 1], p[i + 2]); nor.push(n[i], n[i + 1], n[i + 2]); col.push(C.r * k, C.g * k, C.b * k); }
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeBoundingSphere(); return geo;
}
const cache = new Map(), once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const mesh = (geo, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = !cast; return m; };

// a soft round shadow that sits under everybody, so a hop reads even with real shadows off
const blobMat = new THREE.MeshBasicMaterial({ color: 0x1b2436, transparent: true, opacity: 0.24, depthWrite: false });
const blob = (w, d = w) => { const m = new THREE.Mesh(once('blob', () => new THREE.CircleGeometry(0.5, 20).rotateX(-Math.PI / 2)), blobMat); m.scale.set(w, 1, d); m.position.y = 0.015; return m; };

// ---------- people ----------
function kidGeo(look) {
  const c = look.color, d = look.dark, b = [
    [0.2, 0.2, 0.26, -0.15, 0.1, 0, INK], [0.2, 0.2, 0.26, 0.15, 0.1, 0, INK],
    [0.62, 0.46, 0.46, 0, 0.42, 0, c], [0.66, 0.09, 0.5, 0, 0.23, 0, d],
    [0.17, 0.32, 0.2, -0.39, 0.42, 0, c], [0.17, 0.32, 0.2, 0.39, 0.42, 0, c],
    [0.56, 0.48, 0.52, 0, 0.87, 0, 0xf0c09a], [0.6, 0.2, 0.56, 0, 1.04, 0.02, 0x5a3b2a],
    [0.09, 0.11, 0.04, -0.13, 0.86, -0.26, INK, { r: 0 }], [0.09, 0.11, 0.04, 0.13, 0.86, -0.26, INK, { r: 0 }],
    [0.44, 0.38, 0.2, 0, 0.44, 0.31, 0xfff4e0], [0.3, 0.14, 0.06, 0, 0.36, 0.42, d],
  ];
  const hats = {
    cap: [[0.62, 0.17, 0.58, 0, 1.16, 0, c], [0.5, 0.06, 0.3, 0, 1.1, -0.38, d]],
    bunny: [[0.62, 0.13, 0.58, 0, 1.15, 0, c], [0.15, 0.46, 0.13, -0.15, 1.42, 0, c], [0.15, 0.46, 0.13, 0.15, 1.42, 0, c], [0.07, 0.3, 0.05, -0.15, 1.42, -0.06, 0xffe0cc, { r: 0 }], [0.07, 0.3, 0.05, 0.15, 1.42, -0.06, 0xffe0cc, { r: 0 }]],
    beanie: [[0.64, 0.14, 0.6, 0, 1.1, 0, d], [0.56, 0.24, 0.52, 0, 1.25, 0, c], [0.2, 0.2, 0.2, 0, 1.45, 0, 0xfff4e0]],
    helmet: [[0.68, 0.32, 0.66, 0, 1.18, 0, c], [0.14, 0.1, 0.68, 0, 1.36, 0, 0xfff4e0], [0.7, 0.07, 0.68, 0, 1.04, 0, d]],
    bow: [[0.26, 0.24, 0.12, -0.17, 1.24, 0.02, c, { rz: 0.35 }], [0.26, 0.24, 0.12, 0.17, 1.24, 0.02, c, { rz: -0.35 }], [0.13, 0.13, 0.15, 0, 1.2, 0.02, d], [0.16, 0.24, 0.16, -0.32, 0.8, 0.12, 0x5a3b2a], [0.16, 0.24, 0.16, 0.32, 0.8, 0.12, 0x5a3b2a]],
    cowboy: [[0.98, 0.07, 0.84, 0, 1.12, 0, d], [0.5, 0.27, 0.46, 0, 1.26, 0, c], [0.52, 0.07, 0.48, 0, 1.17, 0, 0xfff4e0]],
  };
  return merge([...b, ...hats[look.hat]], 0.06);
}
/** A round-cornered picture over somebody's head: their shape on white, ringed in their colour. */
function badge(look) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.beginPath(); g.roundRect(6, 6, 116, 116, 40); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 9; g.strokeStyle = '#26304a'; g.stroke();
  g.translate(30, 30); g.scale(0.68, 0.68); g.fillStyle = look.color; const p = new Path2D(SHAPES[look.shape]); g.fill(p); g.lineWidth = 9; g.strokeStyle = look.dark; g.stroke(p);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(0.62, 0.62, 1); s.position.y = 2.02; s.renderOrder = 5; return s;
}
export function hopper(i) {
  const g = new THREE.Group(), look = LOOKS[i % 6], body = mesh(once('kid' + look.name, () => kidGeo(look))), tag = badge(look);
  g.add(blob(0.8), body, tag); g.userData = { body, tag }; return g;
}
function folkGeo(kind, i) {
  if (kind === 'ducks') return i ? merge([[0.3, 0.24, 0.36, 0, 0.18, 0, 0xffd84a], [0.22, 0.2, 0.22, 0, 0.37, -0.12, 0xffd84a], [0.12, 0.06, 0.1, 0, 0.35, -0.27, 0xf08a24], [0.05, 0.1, 0.05, -0.07, 0.05, 0, 0xf08a24, { r: 0 }], [0.05, 0.1, 0.05, 0.07, 0.05, 0, 0xf08a24, { r: 0 }]], 0.07)
    : merge([[0.46, 0.36, 0.62, 0, 0.3, 0.02, 0xffffff], [0.26, 0.3, 0.26, 0, 0.6, -0.22, 0x2f8f5b], [0.28, 0.06, 0.28, 0, 0.46, -0.22, 0xffffff], [0.18, 0.08, 0.16, 0, 0.58, -0.42, 0xf08a24], [0.5, 0.2, 0.38, 0, 0.34, 0.06, 0xb98d63], [0.06, 0.14, 0.06, -0.1, 0.07, 0, 0xf08a24, { r: 0 }], [0.06, 0.14, 0.06, 0.1, 0.07, 0, 0xf08a24, { r: 0 }]], 0.08);
  if (kind === 'dog' && i) return merge([[0.34, 0.32, 0.64, 0, 0.36, 0, 0xc98b4e], [0.32, 0.3, 0.3, 0, 0.6, -0.36, 0xc98b4e], [0.16, 0.13, 0.16, 0, 0.54, -0.56, 0xfff1dc], [0.09, 0.2, 0.1, -0.18, 0.58, -0.34, 0x7a4d28], [0.09, 0.2, 0.1, 0.18, 0.58, -0.34, 0x7a4d28], [0.08, 0.26, 0.08, 0, 0.6, 0.34, 0xc98b4e, { rx: 0.5 }], ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => [0.1, 0.22, 0.1, a * 0.11, 0.11, b * 0.23, 0x7a4d28])], 0.05);
  const skin = [0xf0c09a, 0xb97a50, 0x8a5a3b, 0xe4a97c, 0xf3d0ae][i % 5];
  if (kind === 'granny') return merge([[0.6, 0.78, 0.5, 0, 0.45, 0, 0x9a6fb0], [0.66, 0.26, 0.54, 0, 0.8, 0, 0xe9d6f2], [0.46, 0.42, 0.44, 0, 1.13, 0, skin], [0.52, 0.24, 0.5, 0, 1.32, 0.03, 0xe6e6ee], [0.26, 0.24, 0.24, 0, 1.5, 0.06, 0xe6e6ee], [0.07, 0.86, 0.07, 0.44, 0.43, -0.2, 0x7a4d28], [0.42, 0.44, 0.34, -0.5, 0.34, 0.1, 0xd9534a], [0.3, 0.22, 0.24, -0.5, 0.62, 0.1, 0x6cbf5a]], 0.07);
  if (kind === 'dog') return merge([[0.2, 0.3, 0.24, -0.13, 0.15, 0, 0x3f4d6b], [0.2, 0.3, 0.24, 0.13, 0.15, 0, 0x3f4d6b], [0.58, 0.6, 0.4, 0, 0.6, 0, 0x6b6f63], [0.46, 0.44, 0.44, 0, 1.12, 0, skin], [0.5, 0.18, 0.5, 0, 1.31, 0.02, 0x2b2320], [0.16, 0.44, 0.18, 0.37, 0.62, -0.05, 0x6b6f63]], 0.06);
  // a class out for a walk: small, in matching sun hats
  return merge([[0.4, 0.42, 0.32, 0, 0.36, 0, [0x3f86c9, 0x3f86c9][0]], [0.13, 0.18, 0.18, -0.1, 0.09, 0, INK], [0.13, 0.18, 0.18, 0.1, 0.09, 0, INK], [0.38, 0.34, 0.36, 0, 0.72, 0, skin], [0.6, 0.06, 0.56, 0, 0.88, 0, 0xfbe08a], [0.36, 0.16, 0.34, 0, 0.96, 0, 0xfbe08a]], 0.05);
}
export function folk(kind, i) { const g = new THREE.Group(), v = kind === 'class' ? i % 5 : kind === 'ducks' ? Math.min(i, 1) : i, body = mesh(once('folk' + kind + v, () => folkGeo(kind, v))); g.add(blob(kind === 'ducks' && i ? 0.4 : 0.7), body); g.userData = { body }; return g; }

/** The STOP sign as a picture that always faces the camera, so it reads from the couch whichever way the guard stands. */
function signTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const oct = (r) => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i * Math.PI) / 4; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.closePath(); };
  oct(126); g.fillStyle = '#26304a'; g.fill(); oct(117); g.fillStyle = '#fff'; g.fill(); oct(104); g.fillStyle = '#c42b34'; g.fill();
  g.fillStyle = '#fff'; g.font = '900 78px "HH Round","Arial Rounded MT Bold",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('STOP', 128, 133, 190);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function guard() {
  const g = new THREE.Group(), lime = 0xd6ee2a, body = mesh(merge([
    [0.26, 0.42, 0.32, -0.17, 0.21, 0, 0x33415f], [0.26, 0.42, 0.32, 0.17, 0.21, 0, 0x33415f],
    [0.82, 0.78, 0.56, 0, 0.8, 0, lime], [0.86, 0.12, 0.6, 0, 0.62, 0, 0xf4f6f8], [0.86, 0.12, 0.6, 0, 0.92, 0, 0xf4f6f8],
    [0.2, 0.6, 0.24, -0.5, 0.84, 0, 0xf58a2a], [0.64, 0.56, 0.58, 0, 1.46, 0, 0xc98a5e],
    [0.7, 0.2, 0.64, 0, 1.76, 0, 0x33415f], [0.6, 0.07, 0.34, 0, 1.68, -0.4, 0x26304a], [0.24, 0.12, 0.05, 0, 1.78, -0.33, lime], [0.24, 0.12, 0.05, 0, 1.78, 0.33, lime],
    [0.1, 0.12, 0.04, -0.14, 1.48, -0.3, INK, { r: 0 }], [0.1, 0.12, 0.04, 0.14, 1.48, -0.3, INK, { r: 0 }],
  ], 0.07));
  const arm = new THREE.Group(); arm.position.set(0.5, 1.05, 0);
  arm.add(mesh(merge([[0.2, 0.6, 0.24, 0, 0.22, 0, 0xf58a2a], [0.2, 0.18, 0.2, 0, 0.56, 0, 0xc98a5e], [0.08, 0.8, 0.08, 0, 0.9, 0, 0xe9eef2]], 0.05)));
  const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTexture(), transparent: true })); sign.renderOrder = 4;
  g.add(blob(1.1), body, arm, sign); g.userData = { body, arm, sign, redraw() { sign.material.map.dispose(); sign.material.map = signTexture(); } };
  return g;
}
/** Up is 0 (resting at the side) to 1 (held high). */
export function pose(g, up) {
  const { arm, sign } = g.userData; arm.rotation.z = -2.5 * (1 - up); const a = arm.rotation.z, L = 1.5;
  sign.position.set(0.5 - Math.sin(a) * L, 1.05 + Math.cos(a) * L, 0.05); const s = 0.8 + 0.85 * up; sign.scale.set(s, s, 1);
}

// ---------- cars (pointing toward +x) ----------
// quiet paint, close to the road in brightness so passing traffic never flickers, and none of it a hopper's colour
const PAINT = [0xb3ada1, 0x9a8f80, 0x8a93a3, 0x80584a, 0xa8906c, 0x5a637a];
const wheels = (xs, w) => xs.flatMap((x) => [[0.36, 0.36, w, x, 0.18, 0, 0x2a2e3a, { r: 0.12 }], [0.16, 0.16, w + 0.03, x, 0.18, 0, 0xcfd4dc, { r: 0 }]]);
const lamps = (x, w) => [[0.06, 0.13, 0.17, x, 0.42, w, 0xd8cda0, { r: 0 }], [0.06, 0.13, 0.17, x, 0.42, -w, 0xd8cda0, { r: 0 }], [0.06, 0.12, 0.16, -x, 0.42, w, 0xc23a3a, { r: 0 }], [0.06, 0.12, 0.16, -x, 0.42, -w, 0xc23a3a, { r: 0 }]];
const GLASS = 0x6f8fa0;
const CARS = {
  car: (c) => [[1.6, 0.4, 0.82, 0, 0.42, 0, c], [0.95, 0.36, 0.72, -0.1, 0.76, 0, GLASS], [0.98, 0.1, 0.76, -0.1, 0.96, 0, c], [0.12, 0.36, 0.75, -0.14, 0.76, 0, c, { r: 0 }], ...lamps(0.79, 0.26), ...wheels([-0.48, 0.48], 0.86)],
  van: (c) => [[2.0, 0.85, 0.86, 0, 0.68, 0, c], [2.02, 0.12, 0.88, 0, 0.55, 0, 0xcfc6b4], [0.5, 0.3, 0.89, 0.62, 0.86, 0, GLASS, { r: 0.03 }], [0.06, 0.3, 0.7, 0.99, 0.86, 0, GLASS, { r: 0 }], [0.6, 0.26, 0.89, -0.4, 0.88, 0, GLASS, { r: 0.03 }], ...lamps(1.0, 0.28), ...wheels([-0.62, 0.62], 0.9)],
  truck: (c) => [[1.75, 1.0, 0.88, -0.42, 0.82, 0, 0xb5b0a4], [1.77, 0.2, 0.9, -0.42, 0.74, 0, c], [0.76, 0.74, 0.86, 0.92, 0.62, 0, c], [0.44, 0.3, 0.89, 1.0, 0.78, 0, GLASS, { r: 0.03 }], ...lamps(1.32, 0.28), ...wheels([-0.9, 0.05, 0.92], 0.92)],
  bus: () => [[3.4, 1.05, 0.9, 0, 0.86, 0, 0xb9924a], [3.42, 0.09, 0.92, 0, 0.62, 0, INK, { r: 0 }], [3.2, 0.12, 0.8, 0, 1.42, 0, 0xcdb585], ...[-1.25, -0.65, -0.05, 0.55].map((x) => [0.46, 0.34, 0.93, x, 1.02, 0, GLASS, { r: 0.03 }]), [0.42, 0.5, 0.93, 1.3, 0.95, 0, GLASS, { r: 0.03 }], ...lamps(1.69, 0.3), ...wheels([-1.1, 1.1], 0.94)],
  ambulance: () => [[1.5, 1.0, 0.9, -0.35, 0.8, 0, 0xd6d8d4], [0.72, 0.72, 0.88, 0.76, 0.62, 0, 0xd6d8d4], [2.24, 0.16, 0.92, 0, 0.55, 0, 0x2f9a63, { r: 0.03 }], [0.42, 0.28, 0.9, 0.86, 0.8, 0, GLASS, { r: 0.03 }], [0.14, 0.42, 0.92, -0.35, 0.95, 0, 0x2f9a63, { r: 0 }], [0.42, 0.14, 0.93, -0.35, 0.95, 0, 0x2f9a63, { r: 0 }], [0.3, 0.14, 0.6, 0.3, 1.36, 0, 0x5fa9e6], ...lamps(1.12, 0.3), ...wheels([-0.68, 0.66], 0.94)],
};
export function car(kind, color) {
  const g = new THREE.Group(), c = PAINT[color % 6]; g.add(blob({ car: 1.8, van: 2.2, truck: 2.8, bus: 3.6, ambulance: 2.4 }[kind], 1.05), mesh(once(kind + color, () => merge(CARS[kind](c), 0.09)))); return g;
}

// ---------- lost things ----------
// All in the same brown and cream: anybody may pick up any of them, so none may match a hopper's colour.
const THINGS = {
  ball: [[0.5, 0.5, 0.5, 0, 0.28, 0, 0xa8683c, { geo: new THREE.IcosahedronGeometry(0.27, 2) }], [0.56, 0.13, 0.56, 0, 0.28, 0, 0xfff4e0, { geo: new THREE.CylinderGeometry(0.272, 0.272, 0.12, 16) }]],
  lunch: [[0.52, 0.34, 0.3, 0, 0.19, 0, 0xa8683c], [0.54, 0.07, 0.32, 0, 0.27, 0, 0xfff4e0], [0.24, 0.07, 0.08, 0, 0.43, 0, INK], [0.14, 0.12, 0.04, 0, 0.24, 0.16, 0xfff4e0]],
  teddy: [[0.36, 0.34, 0.28, 0, 0.2, 0, 0x8f5a34], [0.34, 0.3, 0.28, 0, 0.5, 0, 0xa8683c], [0.13, 0.13, 0.1, -0.15, 0.68, 0, 0x8f5a34], [0.13, 0.13, 0.1, 0.15, 0.68, 0, 0x8f5a34], [0.15, 0.11, 0.06, 0, 0.46, 0.15, 0xf6dcbc], [0.18, 0.18, 0.05, 0, 0.21, 0.14, 0xf6dcbc]],
  letter: [[0.6, 0.4, 0.06, 0, 0.3, 0, 0xffffff, { rx: -0.45, r: 0.02 }], [0.36, 0.05, 0.08, -0.12, 0.36, 0, 0xb98d63, { rx: -0.45, rz: -0.6, r: 0 }], [0.36, 0.05, 0.08, 0.12, 0.36, 0, 0xb98d63, { rx: -0.45, rz: 0.6, r: 0 }], [0.12, 0.12, 0.09, 0, 0.27, 0.01, 0xa8683c, { rx: -0.45 }]],
  hat: [[0.62, 0.07, 0.6, 0, 0.07, 0, 0xa8683c], [0.36, 0.26, 0.34, 0, 0.22, 0, 0xa8683c], [0.38, 0.08, 0.36, 0, 0.14, 0, 0xfff4e0]],
};
const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false });
export function thing(kind) {
  const g = new THREE.Group(), body = mesh(once('thing' + kind, () => merge(THINGS[kind], 0.06))); body.scale.setScalar(1.12);
  const ring = new THREE.Mesh(once('ring', () => new THREE.RingGeometry(0.4, 0.47, 28).rotateX(-Math.PI / 2)), ringMat); ring.position.y = 0.03;
  g.add(ring, body); g.userData = { body, ring }; return g;
}

// ---------- the town ----------
/** Everything on the ground from the first pavement to the last, as one mesh per street. */
export function town(w, pal, rnd) {
  const g = new THREE.Group(), P = pal, put = (b, round = 0) => { const m = mesh(merge(b, round), false); m.castShadow = round > 0; g.add(m); };
  const wide = 2 * WORLD + 8, last = w.kinds.length;
  put([[wide + 30, 0.4, last + 70, 0, -0.32, -last / 2, P.grass]]);
  const pick = (a) => a[(rnd() * a.length) | 0];
  const tree = (b, x, z) => { const h = 0.5 + rnd() * 0.4, c = pick(P.leaf); b.push([0.24, h, 0.24, x, h / 2, z, 0x8a6040], [0.95, 0.75, 0.95, x, h + 0.3, z, c, { r: 0.22 }], [0.62, 0.45, 0.62, x + 0.08, h + 0.78, z - 0.05, c, { r: 0.18 }]); };
  const house = (b, x, z) => {
    const c = pick(P.walls), h = 1.5 + rnd() * 0.35, roof = pick([0x8c4a3c, 0x4f5f7d, 0x6a5a4a]);
    b.push([2.2, h, 1.35, x, h / 2, z, c, { r: 0.05 }], [2.4, 0.2, 1.55, x, h + 0.08, z, roof, { r: 0.06 }], [1.7, 0.22, 1.0, x, h + 0.28, z, roof, { r: 0.08 }], [0.24, 0.4, 0.24, x + 0.6, h + 0.5, z, 0xa8695a, { r: 0.03 }],
      [0.42, 0.8, 0.06, x - 0.55, 0.42, z + 0.69, INK, { r: 0 }], [0.6, 0.46, 0.06, x + 0.42, h * 0.56, z + 0.69, 0xfff4e0, { r: 0 }], [0.5, 0.36, 0.08, x + 0.42, h * 0.56, z + 0.69, GLASS, { r: 0 }], [0.72, 0.1, 0.2, x + 0.42, h * 0.56 - 0.3, z + 0.74, pick(P.leaf), { r: 0.03 }]);
    b.push([0.9, 0.08, 0.34, x - 0.55, 0.95, z + 0.82, pick(PAINT), { r: 0.03 }]);
  };
  const walk = (r0, first) => {
    const b = [], mid = r0 + 1;
    b.push([wide, 0.22, WALK, 0, -0.11, -mid, P.pave]);
    for (const e of first ? [r0 + WALK - 0.5] : [r0 - 0.5, r0 + WALK - 0.5]) b.push([wide, 0.24, 0.16, 0, -0.1, -e + (e > mid ? 0.08 : -0.08), P.curb]);
    b.push([WORLD - 3.4, 0.05, 0.9, -(WORLD + 9.4) / 2 - 1.2, 0.02, -mid, P.grass], [WORLD - 3.4, 0.05, 0.9, (WORLD + 9.4) / 2 + 1.2, 0.02, -mid, P.grass]);
    put(b); const t = [];
    for (const side of [-1, 1]) for (let x = 10.2; x < WORLD + 3; x += 2.9) (rnd() < 0.62 ? house : tree)(t, side * (x + rnd() * 0.3), -mid - 0.1);
    for (const x of [-8.9, 8.9]) tree(t, x + (x > 0 ? 0.1 : -0.6), -mid);
    put(t, 0.05);
  };
  walk(0, true); { const t = []; for (let i = 0; i < 46; i++) { const x = (rnd() - 0.5) * (wide + 6), q = 1.6 + rnd() * 13; if (rnd() < 0.42 && (Math.abs(x) > 3 || q > 4)) tree(t, x, q); else { const c = pick([0xffffff, 0xffd84a, 0xf3a0bd]); for (let k = 0; k < 3; k++) t.push([0.13, 0.13, 0.13, x + (rnd() - 0.5) * 0.7, -0.03, q + (rnd() - 0.5) * 0.7, c, { r: 0 }]); } } put(t, 0.05); }
  for (const s of w.streets) {
    const b = [], z = -(s.base + (s.n - 1) / 2), road = 0x747986;
    b.push([wide, 0.2, s.n, 0, -0.14, z, road]);
    // the crossing: one soft stripe for every other column, so the stripes are also the hopping squares
    for (let x = -HALF; x <= HALF; x += 2) b.push([0.92, 0.02, s.n - 0.16, x, -0.035, z, 0xb4b6b4]);
    for (let r = s.base; r < s.base + s.n; r++) {
      if (w.kind(r) === 'island') { b.push([wide, 0.16, 0.96, 0, -0.06, -r, P.curb], [wide, 0.17, 0.72, 0, -0.05, -r, P.grass], [2 * HALF + 3.6, 0.18, 0.74, -0.5, -0.05, -r, P.pave]); continue; }
      const dir = s.lanes.indexOf(r) % 2 ? -1 : 1; b.push([0.2, 0.02, 0.86, -dir * (LINE - 0.1), -0.03, -r, 0xf4f4ee]);
      if (r > s.base && w.kind(r - 1) === 'lane') for (const side of [-1, 1]) b.push([wide / 2 - LINE, 0.02, 0.06, side * (LINE + wide / 2) / 2, -0.035, -r + 0.5, 0xb9bcc2]);
    }
    put(b); walk(s.base + s.n, false); const t = [];
    for (const q of s.things) {
      if (q.kind === 'cone') t.push([0.52, 0.08, 0.52, q.x, 0, -q.r, 0xf07a2a, { r: 0.03 }], [0.3, 0.3, 0.3, q.x, 0.18, -q.r, 0xf07a2a, { r: 0.06 }], [0.26, 0.12, 0.26, q.x, 0.36, -q.r, 0xffffff, { r: 0.04 }], [0.18, 0.24, 0.18, q.x, 0.52, -q.r, 0xf07a2a, { r: 0.05 }]);
      else if (q.kind === 'puddle') t.push([0.84, 0.03, 0.62, q.x, -0.02, -q.r, 0x5aa7d6, { r: 0.01 }], [0.5, 0.03, 0.8, q.x + 0.08, -0.018, -q.r, 0x5aa7d6, { r: 0.01 }], [0.3, 0.03, 0.12, q.x - 0.12, -0.005, -q.r + 0.12, 0xa8d6ef, { r: 0 }]);
      else t.push([0.8, 0.34, 0.6, q.x, 0.17, -q.r, 0x9b6b4a, { r: 0.05 }], [0.7, 0.3, 0.5, q.x, 0.42, -q.r, pick(P.leaf), { r: 0.12 }], [0.14, 0.14, 0.14, q.x - 0.18, 0.6, -q.r + 0.1, 0xffffff, { r: 0.04 }], [0.14, 0.14, 0.14, q.x + 0.15, 0.6, -q.r - 0.08, 0xffc83d, { r: 0.04 }]);
    }
    if (t.length) put(t, 0.05);
  }
  // where the walk leads
  const z = -(last + 1.6), c = P.walls[(w.walk.id.length) % 4], d = [];
  d.push([9, 3, 3.4, 0, 1.5, z, c, { r: 0.08 }], [9.5, 0.3, 3.8, 0, 3.1, z, 0x4f5f7d, { r: 0.08 }], [3, 1.3, 3.5, 0, 3.6, z, c, { r: 0.08 }], [3.4, 0.28, 3.8, 0, 4.3, z, 0x4f5f7d, { r: 0.08 }], [1.5, 1.7, 0.1, 0, 0.85, z + 1.72, INK, { r: 0 }], [0.06, 1.7, 0.12, 0, 0.85, z + 1.74, 0xfff4e0, { r: 0 }]);
  for (const x of [-3.4, -2, 2, 3.4]) d.push([0.95, 1, 0.08, x, 1.4, z + 1.72, 0xfff4e0, { r: 0 }], [0.8, 0.84, 0.1, x, 1.4, z + 1.73, GLASS, { r: 0 }]);
  put(d, 0.05);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 112; const q = cv.getContext('2d'); q.fillStyle = '#fff4e0'; q.fillRect(0, 0, 512, 112); q.strokeStyle = '#26304a'; q.lineWidth = 10; q.strokeRect(5, 5, 502, 102); q.fillStyle = '#26304a'; q.font = '900 74px "HH Round",sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText({ school: 'School', park: 'Park', toys: 'Toy shop', fair: 'Fair' }[w.walk.id], 256, 60);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.79), new THREE.MeshBasicMaterial({ map: tx })); s.position.set(0, 2.5, z + 1.8); g.add(s);
  g.traverse((o) => { if (o.isMesh) o.matrixAutoUpdate = false, o.updateMatrix(); });
  return g;
}
export function clear(g) { g.traverse((o) => { if (o.isMesh && ![...cache.values()].includes(o.geometry)) o.geometry.dispose(); if (o.material && o.material.map && o.material !== mat) { o.material.map.dispose(); o.material.dispose(); } }); g.removeFromParent(); }

/** The time disc at the guard's feet: it shrinks while the sign is up and grows back while the arm rests. */
export function disc() {
  const g = new THREE.Group(), geo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
  const back = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x26304a, transparent: true, opacity: 0.35, depthWrite: false })), fill = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xd6ee2a, transparent: true, opacity: 0.95, depthWrite: false }));
  back.position.y = 0.03; fill.position.y = 0.04; back.scale.setScalar(0.98); g.add(back, fill); g.userData = { fill }; return g;
}
export { GUARD_X, INK };
