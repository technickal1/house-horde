// Crosswalk Crew: every model. The cars, shops and street furniture are KayKit's (models.js, CC0); the people, the lost
// things and the ground are softly rounded blocks made here. Each thing is one mesh with vertex colours, so a whole
// street is a few dozen draw calls. Nothing here blinks: no flashing light, ever (see README).
import * as THREE from './three.module.min.js';
import { HALF, LINE, WORLD, WALK, GUARD_X } from './rules.js';
import { MODELS } from './models.js';

// Six hoppers, in the first six player colours of the party kit (kit/README.md in clunker-dash-tv; tools/colorblind.mjs
// checks them). Each also has a shape and a hat, and dark trim so the pale ones stand out from the ground.
export const LOOKS = [
  { name: 'Blue', shape: 'circle', color: '#414bc1', dark: '#1d2b4a', hat: 'cap' },
  { name: 'Rust', shape: 'triangle', color: '#a23304', dark: '#4f1800', hat: 'bunny' },
  { name: 'Yellow', shape: 'square', color: '#fffe30', dark: '#1d2b4a', hat: 'beanie' },
  { name: 'Ice', shape: 'diamond', color: '#a1fffb', dark: '#1d2b4a', hat: 'helmet' },
  { name: 'Lilac', shape: 'plus', color: '#9689ff', dark: '#1d2b4a', hat: 'bow' },
  { name: 'Olive', shape: 'moon', color: '#b09928', dark: '#1d2b4a', hat: 'cowboy' },
];
/** The outline of a hopper's shape in a 100 by 100 box, for the page, the phones and the markers over their heads. */
export const SHAPES = {
  circle: 'M50 8a42 42 0 1 0 .01 0Z', triangle: 'M50 8 95 88H5Z', square: 'M13 13H87V87H13Z', diamond: 'M50 3 97 50 50 97 3 50Z',
  plus: 'M34 6H66V34H94V66H66V94H34V66H6V34H34Z', moon: 'M66 5A46 46 0 1 0 95 72 38 38 0 1 1 66 5Z',
};

export const PALETTES = [
  { sky: 0xbfe6f5, grass: 0x8ccf63, leaf: [0x4fae49, 0x3f993f], pave: 0xe9dcc4, curb: 0xc9b894, walls: [0xf4b183, 0xf7d774, 0x9fd3c7, 0xf2a7a0] },
  { sky: 0xf6e3bd, grass: 0xb9c766, leaf: [0xe08a35, 0xc9602c], pave: 0xe6d3b3, curb: 0xc0a87f, walls: [0xd98f6a, 0xe8c07d, 0xa9bf8f, 0xc98a7d] },
  { sky: 0xd5e5f2, grass: 0xc4d0da, leaf: [0x4d8c6f, 0x3f7a60], pave: 0xd7dde4, curb: 0xa9b4c0, walls: [0xc76d5e, 0x7f9fc4, 0xe0b36a, 0x8dae9a] },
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
const loaded = new Map();
/** One of the packed models, unpacked the first time it is needed. */
function model(name) {
  if (!loaded.has(name)) {
    const [n, m, text] = MODELS[name], b = Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer; let at = 0; const cut = (T, k) => { const a = new T(b, at, k); at += k * T.BYTES_PER_ELEMENT; return a; };
    loaded.set(name, { pos: cut(Int16Array, n * 3), index: cut(Uint16Array, m), nor: cut(Int8Array, n * 3), col: cut(Uint8Array, n * 4) });
  }
  return loaded.get(name);
}
/** Boxes: [w, h, d, x, y, z, colour, { r: roundness, ry, rz, rx }], and models: ['name', x, y, z, { ry, size, paint }], merged into one geometry. */
function merge(boxes, round = 0) {
  const pos = [], nor = [], col = [];
  for (const box of boxes) {
    if (typeof box[0] === 'string') {
      const [name, x, y, z, { ry = 0, size = 1, paint = 0xffffff } = {}] = box, M = model(name), c = Math.cos(ry), s = Math.sin(ry), k = size / 1000, coat = new THREE.Color(paint);
      for (const i of M.index) {
        const X = M.pos[i * 3], Z = M.pos[i * 3 + 2], a = M.nor[i * 3] / 127, b = M.nor[i * 3 + 2] / 127, q = i * 4;
        pos.push(x + (X * c + Z * s) * k, y + M.pos[i * 3 + 1] * k, z + (Z * c - X * s) * k); nor.push(a * c + b * s, M.nor[i * 3 + 1] / 127, b * c - a * s);
        if (M.col[q + 3]) { const v = M.col[q] / 255; col.push(coat.r * v, coat.g * v, coat.b * v); } else { C.setRGB(M.col[q] / 255, M.col[q + 1] / 255, M.col[q + 2] / 255, THREE.SRGBColorSpace); col.push(C.r, C.g, C.b); }
      }
      continue;
    }
    const [w, h, d, x, y, z, color, o] = box;
    const r = o && o.r !== undefined ? o.r : round, g = o && o.geo ? (o.geo.index ? o.geo.toNonIndexed() : o.geo.clone()) : block(w, h, d, r);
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
/** tagged: a real player, who gets their shape over their head; helpers don't. */
export function hopper(i, tagged) {
  const g = new THREE.Group(), look = LOOKS[i % 6], body = mesh(once('kid' + look.name, () => kidGeo(look))), tag = badge(look);
  tag.visible = tagged; g.add(blob(0.8), body, tag); g.userData = { body, tag }; return g;
}
/** The STOP sign as a picture that always faces the camera, so it reads from the couch whichever way the guard stands. */
function signTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const oct = (r) => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i * Math.PI) / 4; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.closePath(); };
  oct(126); g.fillStyle = '#26304a'; g.fill(); oct(117); g.fillStyle = '#fff'; g.fill(); oct(104); g.fillStyle = '#c42b34'; g.fill();
  g.fillStyle = '#fff'; g.font = '900 78px "HH Round","Arial Rounded MT Bold",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('STOP', 128, 133, 190);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function guard() {
  const g = new THREE.Group(), coat = 0xf4f6f8, body = mesh(merge([
    [0.26, 0.42, 0.32, -0.17, 0.21, 0, 0x33415f], [0.26, 0.42, 0.32, 0.17, 0.21, 0, 0x33415f],
    [0.82, 0.78, 0.56, 0, 0.8, 0, coat], [0.86, 0.12, 0.6, 0, 0.62, 0, 0x33415f], [0.86, 0.12, 0.6, 0, 0.92, 0, 0x33415f],
    [0.2, 0.6, 0.24, -0.5, 0.84, 0, coat], [0.64, 0.56, 0.58, 0, 1.46, 0, 0xc98a5e],
    [0.7, 0.2, 0.64, 0, 1.76, 0, 0x33415f], [0.6, 0.07, 0.34, 0, 1.68, -0.4, 0x26304a], [0.24, 0.12, 0.05, 0, 1.78, -0.33, coat], [0.24, 0.12, 0.05, 0, 1.78, 0.33, coat],
    [0.1, 0.12, 0.04, -0.14, 1.48, -0.3, INK, { r: 0 }], [0.1, 0.12, 0.04, 0.14, 1.48, -0.3, INK, { r: 0 }],
  ], 0.07));
  const arm = new THREE.Group(); arm.position.set(0.5, 1.05, 0);
  arm.add(mesh(merge([[0.2, 0.6, 0.24, 0, 0.22, 0, coat], [0.2, 0.18, 0.2, 0, 0.56, 0, 0xc98a5e], [0.08, 0.8, 0.08, 0, 0.9, 0, 0xe9eef2]], 0.05)));
  const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: signTexture(), transparent: true })); sign.renderOrder = 4;
  g.add(blob(1.1), body, arm, sign); g.userData = { body, arm, sign, redraw() { sign.material.map.dispose(); sign.material.map = signTexture(); } };
  return g;
}
/** Up is 0 (held low at the side, facing us) to 1 (held high). */
export function pose(g, up) {
  const { arm, sign } = g.userData; arm.rotation.z = -2 * (1 - up); arm.scale.y = 1 + 0.55 * up; const a = arm.rotation.z, L = 1.25 + 1.15 * up;   // up: clear above the head, so the face shows
  sign.position.set(0.5 - Math.sin(a) * L, 1.05 + Math.cos(a) * L, 0.05); const s = 0.85 + 0.5 * up; sign.scale.set(s, s, 1);
}

// ---------- cars (pointing toward +x) ----------
// (the guard wears white and navy for the same reason: a coat in a hopper's colour would look like a team)
// quiet paint, close to the road in brightness so passing traffic never flickers, and none of it a hopper's colour
const PAINT = [0xb3ada1, 0x9a8f80, 0x8a93a3, 0x6e6a66, 0xa8906c, 0x5a637a];
const GLASS = 0x6f8fa0;
export function car(kind, color) {
  const g = new THREE.Group(); g.add(blob(kind === 'hatch' ? 1.65 : 1.9, 1.05), mesh(once(kind + color, () => merge([[kind, 0, 0, 0, { paint: PAINT[color % 6] }]])))); return g;
}

// ---------- lost things ----------
// All in the same cream and navy: anybody may pick up any of them, so none may match a hopper's colour.
const THINGS = {
  ball: [[0.5, 0.5, 0.5, 0, 0.28, 0, 0xf6e9d2, { geo: new THREE.IcosahedronGeometry(0.27, 2) }], [0.56, 0.13, 0.56, 0, 0.28, 0, 0x33415f, { geo: new THREE.CylinderGeometry(0.272, 0.272, 0.12, 16) }]],
  lunch: [[0.52, 0.34, 0.3, 0, 0.19, 0, 0xf6e9d2], [0.54, 0.07, 0.32, 0, 0.27, 0, 0x33415f], [0.24, 0.07, 0.08, 0, 0.43, 0, INK], [0.14, 0.12, 0.04, 0, 0.24, 0.16, 0x33415f]],
  teddy: [[0.36, 0.34, 0.28, 0, 0.2, 0, 0xd9c7a8], [0.34, 0.3, 0.28, 0, 0.5, 0, 0xf6e9d2], [0.13, 0.13, 0.1, -0.15, 0.68, 0, 0xd9c7a8], [0.13, 0.13, 0.1, 0.15, 0.68, 0, 0xd9c7a8], [0.15, 0.11, 0.06, 0, 0.46, 0.15, 0x33415f], [0.18, 0.18, 0.05, 0, 0.21, 0.14, 0x33415f]],
  letter: [[0.6, 0.4, 0.06, 0, 0.3, 0, 0xffffff, { rx: -0.45, r: 0.02 }], [0.36, 0.05, 0.08, -0.12, 0.36, 0, 0x33415f, { rx: -0.45, rz: -0.6, r: 0 }], [0.36, 0.05, 0.08, 0.12, 0.36, 0, 0x33415f, { rx: -0.45, rz: 0.6, r: 0 }], [0.12, 0.12, 0.09, 0, 0.27, 0.01, 0xf6e9d2, { rx: -0.45 }]],
  hat: [[0.62, 0.07, 0.6, 0, 0.07, 0, 0xf6e9d2], [0.36, 0.26, 0.34, 0, 0.22, 0, 0xf6e9d2], [0.38, 0.08, 0.36, 0, 0.14, 0, 0x33415f]],
};
const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false });
export function thing(kind) {
  const g = new THREE.Group(), body = mesh(once('thing' + kind, () => merge(THINGS[kind], 0.06))); body.scale.setScalar(1.3);
  const ring = new THREE.Mesh(once('ring', () => new THREE.RingGeometry(0.42, 0.5, 28).rotateX(-Math.PI / 2)), ringMat); ring.position.y = 0.03;
  g.add(ring, body); g.userData = { body, ring }; return g;
}

/** Everything the crew found, set down on a mat in rows of five as one mesh: they wait by the door at the end. */
export function pile(kinds) {
  const wide = Math.min(5, kinds.length) * 0.66, deep = Math.ceil(kinds.length / 5) * 0.8, b = [[wide + 0.2, 0.05, deep + 0.15, wide / 2 - 0.33, 0.025, 0.4 - deep / 2, 0x7d8aa0, { r: 0 }]];   // on a mat, so the pale things stand out
  kinds.forEach((kind, i) => { const x = (i % 5) * 0.66, z = -Math.floor(i / 5) * 0.8; for (const [w, h, d, bx, y, bz, c, o] of THINGS[kind]) b.push([w, h, d, bx + x, y, bz + z, c, o]); });
  return mesh(merge(b, 0.06));
}

// ---------- the town ----------
/** Everything on the ground from the first pavement to the last, as one mesh per street. */
export function town(w, pal, rnd) {
  const g = new THREE.Group(), P = pal, put = (b, round = 0, row = null) => { const m = mesh(merge(b, round), false); m.userData.row = row; m.castShadow = round > 0; g.add(m); };
  const wide = 2 * WORLD + 8, last = w.kinds.length;
  put([[wide + 30, 0.4, last + 70, 0, -0.32, -last / 2, P.grass]]);
  const pick = (a) => a[(rnd() * a.length) | 0];
  const tree = (b, x, z) => { const h = 0.5 + rnd() * 0.4, c = pick(P.leaf); b.push([0.24, h, 0.24, x, h / 2, z, 0x8a6040], [0.95, 0.75, 0.95, x, h + 0.3, z, c, { r: 0.22 }], [0.62, 0.45, 0.62, x + 0.08, h + 0.78, z - 0.05, c, { r: 0.18 }]); };
  const wide1 = { A: 1.35, B: 1.8, C: 1.35, D: 1.8, E: 2.25, F: 2.25, G: 2.25 }; let shops = [];
  /** The next shop along, so that no two neighbours are the same. */
  const shop = () => { if (!shops.length) shops = 'ABCDEFG'.split('').sort(() => rnd() - 0.5); return shops.pop(); };
  const walk = (r0, first) => {
    const b = [], mid = r0 + 1;
    b.push([wide, 0.22, WALK, 0, -0.11, -mid, P.pave]);
    for (const e of first ? [r0 + WALK - 0.5] : [r0 - 0.5, r0 + WALK - 0.5]) b.push([wide, 0.24, 0.16, 0, -0.1, -e + (e > mid ? 0.08 : -0.08), P.curb]);
    b.push([WORLD - 3.4, 0.05, 0.9, -(WORLD + 9.4) / 2 - 1.2, 0.02, -mid, P.grass], [WORLD - 3.4, 0.05, 0.9, (WORLD + 9.4) / 2 + 1.2, 0.02, -mid, P.grass]);
    put(b, 0, mid); const t = [];
    // shops stand at the front of the pavement, so they never hide the cars waiting behind them
    for (const side of [-1, 1]) for (let x = 7.7, k = 0; x < WORLD + 3; k++) {
      if (k % 3 === 2) { tree(t, side * (x + 0.6), -r0 - 0.7); t.push(rnd() < 0.5 ? ['bench', side * (x + 0.6), 0, -r0 + 0.1] : ['hydrant', side * (x + 0.25), 0, -r0 + 0.1]); x += 1.35; continue; }
      const m = shop(); t.push(['shop' + m, side * (x + wide1[m] / 2), 0, -r0 - 0.3]); x += wide1[m] + 0.12;
    }
    t.push(['lamp', 7.35, 0, -r0 - 0.1]);
    put(t, 0.05, mid);
  };
  walk(0, true); { const t = []; for (let i = 0; i < 20; i++) { const x = (rnd() - 0.5) * (wide + 6), q = 1.6 + rnd() * 13; if (rnd() < 0.7 && (Math.abs(x) > 3 || q > 4)) tree(t, x, q); else { const c = pick([0xffffff, 0xffd84a, 0xf3a0bd]); for (let k = 0; k < 3; k++) t.push([0.13, 0.13, 0.13, x + (rnd() - 0.5) * 0.7, -0.03, q + (rnd() - 0.5) * 0.7, c, { r: 0 }]); } } put(t, 0.05, -5); }
  for (const s of w.streets) {
    const b = [], road = 0x747986;
    for (const p of s.parts) {
      const z = -(p.base + (p.n - 1) / 2); b.push([wide, 0.2, p.n, 0, -0.14, z, road]);
      // the crossing: one soft stripe for every other column, so the stripes are also the hopping squares
      for (let x = -HALF; x <= HALF; x += 2) b.push([0.92, 0.02, p.n - 0.16, x, -0.035, z, 0xb4b6b4]);
      if (p.k) {   // the safe island before this road
        const m = -(p.base - 1); b.push([wide, 0.22, 1, 0, -0.11, m, P.pave]); for (const q of [-0.42, 0.42]) b.push([wide, 0.24, 0.16, 0, -0.1, m + q, P.curb]);
        const t = []; for (const side of [-1, 1]) for (let x = 7.6; x < WORLD + 3; x += 1.9) t.push(['bush', side * x, 0, m, { size: 0.7 + rnd() * 0.25, ry: rnd() * 6 }]); put(t, 0, p.base - 1);
      }
    }
    for (let r = s.base; r < s.base + s.n; r++) {
      const dir = s.lanes.indexOf(r) % 2 ? -1 : 1; b.push([0.2, 0.02, 0.86, -dir * (LINE - 0.1), -0.03, -r, 0xf4f4ee]);
      if (r > s.base && w.kind(r - 1) === 'lane') for (const side of [-1, 1]) b.push([wide / 2 - LINE, 0.02, 0.06, side * (LINE + wide / 2) / 2, -0.035, -r + 0.5, 0xb9bcc2]);
    }
    put(b, 0, s.base + (s.n - 1) / 2); walk(s.base + s.n, false);
  }
  // where the walk leads
  const z = -(last + 1.6), c = P.walls[(w.walk.id.length) % 4], d = [];
  d.push([9, 3, 3.4, 0, 1.5, z, c, { r: 0.08 }], [9.5, 0.3, 3.8, 0, 3.1, z, 0x4f5f7d, { r: 0.08 }], [3, 1.3, 3.5, 0, 3.6, z, c, { r: 0.08 }], [3.4, 0.28, 3.8, 0, 4.3, z, 0x4f5f7d, { r: 0.08 }], [1.5, 1.7, 0.1, 0, 0.85, z + 1.72, INK, { r: 0 }], [0.06, 1.7, 0.12, 0, 0.85, z + 1.74, 0xfff4e0, { r: 0 }]);
  for (const x of [-6.4, 6.4]) d.push([x < 0 ? 'shopD' : 'shopB', x, 0, z + 0.9]);
  for (const x of [-3.4, -2, 2, 3.4]) d.push([0.95, 1, 0.08, x, 1.4, z + 1.72, 0xfff4e0, { r: 0 }], [0.8, 0.84, 0.1, x, 1.4, z + 1.73, GLASS, { r: 0 }]);
  put(d, 0.05, last);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 112; const q = cv.getContext('2d'); q.fillStyle = '#fff4e0'; q.fillRect(0, 0, 512, 112); q.strokeStyle = '#26304a'; q.lineWidth = 10; q.strokeRect(5, 5, 502, 102); q.fillStyle = '#26304a'; q.font = '900 74px "HH Round",sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText({ school: 'School', park: 'Park', toys: 'Toy shop', fair: 'Fair' }[w.walk.id], 256, 60);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.79), new THREE.MeshBasicMaterial({ map: tx })); s.position.set(0, 2.5, z + 1.8); g.add(s);
  g.traverse((o) => { if (o.isMesh) o.matrixAutoUpdate = false, o.updateMatrix(); });
  return g;
}
/** Teamwork: a flat stop sign on the curb, with an arrow to the road it stops, and a STOP sign on a post that goes up with it. */
function padTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), oct = (r) => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i * Math.PI) / 4; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.closePath(); };
  oct(126); g.fillStyle = '#26304a'; g.fill(); oct(116); g.fillStyle = '#fff'; g.fill(); oct(102); g.fillStyle = '#c42b34'; g.fill(); g.fillStyle = '#fff'; g.fill(new Path2D('M128 50 196 126H152V204H104V126H60Z')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
let padMat = null, postMat = null;
export function pad(down) {
  const g = new THREE.Group(), ring = new THREE.Mesh(once('padRing', () => new THREE.RingGeometry(0.66, 0.76, 36).rotateX(-Math.PI / 2)), ringMat); ring.position.y = 0.012;
  padMat = padMat || new THREE.MeshBasicMaterial({ map: padTexture(), transparent: true, depthWrite: false }); const m = new THREE.Mesh(once('pad', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), padMat); if (down) m.rotation.y = Math.PI; g.add(ring, m); g.userData = { ring }; return g;
}
export function post() {
  postMat = postMat || new THREE.SpriteMaterial({ map: signTexture(), transparent: true }); const g = new THREE.Group(), pole = mesh(once('pole', () => merge([[0.1, 1, 0.1, 0, 0.5, 0, 0xe9eef2, { r: 0 }]]))), foot = mesh(once('foot', () => merge([[0.34, 0.12, 0.34, 0, 0.06, 0, INK]], 0.04))), sign = new THREE.Sprite(postMat); sign.renderOrder = 4;
  g.add(blob(0.6), foot, pole, sign); g.userData = { pole, sign }; return g;
}
/** 0 is folded down by the curb, 1 is up. */
export function raise(g, up) { const { pole, sign } = g.userData, h = 0.45 + 1.15 * up, s = 0.62 + 0.6 * up; pole.scale.y = h; sign.position.set(0, h, 0.06); sign.scale.set(s, s, 1); }

export function clear(g) { g.traverse((o) => { if (o.isMesh && ![...cache.values()].includes(o.geometry)) o.geometry.dispose(); if (o.material && o.material.map && o.material !== mat) { o.material.map.dispose(); o.material.dispose(); } }); g.removeFromParent(); }

export { GUARD_X, INK };
