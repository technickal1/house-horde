// Fence Hoppers: every model, built in code from simple rounded shapes. Each thing is one merged mesh with baked
// colours, and things that repeat are drawn as instances, so a whole yard costs a few dozen draw calls on a TV.
import * as THREE from './three.module.min.js';
import { KIT } from './kit.js';
import { readGlb } from './glb.js';
import { BLOCKS, BLOCK_HATS, BLOCK_ROTOR } from './blocks.js';

export const bend = { value: new THREE.Vector2(0, 0.0016) }, clock = { value: 0 }, night = { value: 0 };
const C = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S3 = new THREE.Vector3();

// window panes are the one dark blue-grey on a house; about three houses in four have somebody home
const PANE = 'color.b > color.r * 1.8 && color.b < 0.4 && color.b > color.g * 1.3 && color.r < 0.2 && fract(instanceMatrix[3][2] * 0.137) < 0.78', BULB = 'max(color.r, color.g) > 0.3', FLAME = 'color.r > 0.5 && color.g > 0.38 && color.b < 0.25'; // FLAME: jack-o'-lantern faces and candle flames
// The world curves away from the camera (down, and gently left or right), like running over a little planet.
// glow: a GLSL test on the painted colour that picks out what lights up after dark (windows, bulbs). No real lights, so it costs nothing.
export function curved(mat, spin, glow) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uBend = bend; sh.uniforms.uClock = clock;
    sh.vertexShader = 'uniform vec2 uBend; uniform float uClock;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      ${spin === 'thin' ? '' : spin === 'sway' ? 'float sw = sin(uClock * 1.7 + instanceMatrix[3][0] * 0.8 + instanceMatrix[3][2] * 0.35) * (transformed.y * 0.022 + min(transformed.y, 1.0) * 0.05); transformed.x += sw; transformed.z += sw * 0.5;' : spin ? 'float sa = uClock * 3.4 + instanceMatrix[3][2] * 0.35, sc = cos(sa), ss = sin(sa); transformed.xz = vec2(transformed.x * sc - transformed.z * ss, transformed.x * ss + transformed.z * sc);' : ''}`)
      .replace('#include <project_vertex>', `vec4 mvPosition = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      mvPosition = modelViewMatrix * mvPosition;
      float bz = max(0.0, -mvPosition.z - 8.0); mvPosition.y -= uBend.y * bz * bz; mvPosition.x += uBend.x * bz * bz;
      gl_Position = projectionMatrix * mvPosition;`);
    if (spin === 'thin') { // once the front runner is under it, a slide-under piece turns see-through, dot by dot, so it never hides anyone
      sh.vertexShader = 'varying float vThin;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vThin = smoothstep(0.2, 1.4, (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).z);`);
      sh.fragmentShader = 'varying float vThin;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `vec2 dq = mod(floor(gl_FragCoord.xy), 2.0);
        if (vThin * 0.8 > (dq.x == dq.y ? dq.x * 0.25 : 0.5 + dq.x * 0.25) + 0.1) discard;`);
    }
    if (glow) {
      sh.uniforms.uNight = night;
      sh.vertexShader = 'varying float vGlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vGlow = (${glow}) ? 1.0 : 0.0;`);
      sh.fragmentShader = 'varying float vGlow; uniform float uNight;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `float lit = vGlow * uNight; diffuseColor.rgb *= 1.0 - lit * ${glow === PANE ? '1.0' : '0.0'}; totalEmissiveRadiance += lit * ${glow === PANE ? 'vec3(1.0, 0.62, 0.2)' : glow === FLAME ? 'vec3(1.0, 0.75, 0.25)' : 'diffuseColor.rgb * 0.9'};`);
    }
  };
  mat.customProgramCacheKey = () => 'curved' + (spin === 'thin' ? 3 : spin === 'sway' ? 2 : spin ? 1 : 0) + (glow || '');
  return mat;
}
export const mat = curved(new THREE.MeshLambertMaterial({ vertexColors: true }));
const matThin = curved(new THREE.MeshLambertMaterial({ vertexColors: true }), 'thin'), UNDER = /^(washing|arbor|noodles|volley|beanpoles|sunflowers|swingbar|blockbridge|agility|bonearch|lanterns|limbo|candyarch|icebranch|hammock|tarp|webarch|batline|lasers|solar|pirateflag|wheelarch)$/; // what they slide under
export const matSpin = curved(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x5c4210 }), true); // caps glow a little, so they never look brown

const matSway = curved(new THREE.MeshLambertMaterial({ vertexColors: true }), 'sway'), SWAYS = /^(tree|poplar|flowers|corn|snowpine|pines|autumn|bareTree|palm)/; // trees and flowers move in the breeze
const matPane = curved(new THREE.MeshLambertMaterial({ vertexColors: true }), false, PANE), matFlame = curved(new THREE.MeshLambertMaterial({ vertexColors: true }), false, FLAME), matBulb = curved(new THREE.MeshLambertMaterial({ vertexColors: true }), false, BULB);

// The block runners are painted in little squares, a few shades apart. This puts the same paint on the block scenery: one small picture
// of near-white squares, multiplied over the plain colours, so everything looks made of the same stuff.
const GRAIN = 32, SQUARE = 0.09, grained = new Map(); let paint = null;
function grainy(m) { // the same material, with the paint on it
  if (!paint) { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = GRAIN; let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let x = 0; x < GRAIN; x++) for (let y = 0; y < GRAIN; y++) { const v = 255 - [0, 5, 11, 19][rnd() * 4 | 0]; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 1, 1); }
    paint = new THREE.CanvasTexture(c); paint.colorSpace = THREE.SRGBColorSpace; paint.wrapS = paint.wrapT = THREE.RepeatWrapping; paint.magFilter = THREE.NearestFilter; paint.minFilter = THREE.LinearMipmapNearestFilter; }
  if (!grained.has(m)) { const q = m.clone(); q.map = paint; q.onBeforeCompile = m.onBeforeCompile; q.customProgramCacheKey = m.customProgramCacheKey; grained.set(m, q); }
  return grained.get(m);
}

// each side is painted straight on; k moves the paint along by whole squares, so no two blocks look alike
const squares = (x, y, z, nx, ny, nz, k = 0) => { nx = Math.abs(nx); ny = Math.abs(ny); nz = Math.abs(nz); const side = nx >= ny && nx >= nz, top = !side && ny >= nz; return [((side ? z : x) / SQUARE + k) / GRAIN, ((top ? z : y) / SQUARE + k * 3) / GRAIN]; };

// ---------- shapes ----------
function rbox(w, h, d, r) { // a box with rounded edges
  r = Math.min(r, w / 2, h / 2, d / 2);
  const g = new THREE.BoxGeometry(2, 2, 2, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2];
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)].map((c, k) => Math.abs(c) > 0.9 ? Math.sign(c) * H[k] : Math.sign(c) * (H[k] - r));
    const inner = v.map((c, k) => Math.max(-(H[k] - r), Math.min(H[k] - r, c))), o = v.map((c, k) => c - inner[k]), l = Math.hypot(...o) || 1;
    p.setXYZ(i, inner[0] + o[0] / l * r, inner[1] + o[1] / l * r, inner[2] + o[2] / l * r); n.setXYZ(i, o[0] / l, o[1] / l, o[2] / l);
  }
  return g;
}
// a block with softened edges, like the runners': flat sides joined by a narrow slope that is shaded as if it were round
// (24 points, 44 triangles), or by two slopes where the corner is big enough to see (48 points, 92 triangles).
// hide: sides nobody sees (d: underneath, n: the back), which are left out
function block(w, h, d, r = 0.1, hide = '') {
  const H = [w / 2, h / 2, d / 2], pos = [], nor = [], idx = [], S = [-1, 1]; r = Math.min(r, w * 0.4, h * 0.4, d * 0.4);
  const gone = (axis, sign) => sign < 0 && ((axis === 1 && hide.includes('d')) || (axis === 2 && hide.includes('n'))), two = r > 0.14, known = {};
  // the point of corner s that belongs to one side (a), or halfway round the edge between two (a, b)
  const at = (s, a, b = a) => { const key = s.join() + Math.min(a, b) + Math.max(a, b); if (known[key] !== undefined) return known[key];
    const n = [0, 1, 2].map(k => k === a || k === b ? s[k] * (a === b ? 1 : Math.SQRT1_2) : 0); s.forEach((v, k) => pos.push(gone(k, v) ? v * H[k] : v * (H[k] - r) + n[k] * r)); nor.push(...n); return known[key] = nor.length / 3 - 1; };
  const face = (...v) => { const P = v.map(i => pos.slice(i * 3, i * 3 + 3)), [a, b] = [1, 2].map(k => P[k].map((c, j) => c - P[0][j])), N = nor.slice(v[0] * 3, v[0] * 3 + 3); // facing outwards
    if ((a[1] * b[2] - a[2] * b[1]) * N[0] + (a[2] * b[0] - a[0] * b[2]) * N[1] + (a[0] * b[1] - a[1] * b[0]) * N[2] < 0) v.reverse(); for (let k = 2; k < v.length; k++) idx.push(v[0], v[k - 1], v[k]); };
  const corner = (a, u, b, v, c, t) => { const s = [0, 0, 0]; s[a] = u; s[b] = v; s[c] = t; return s; };
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3; for (const u of S) { if (gone(a, u)) continue; face(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([v, t]) => at(corner(a, u, b, v, c, t), a)));
    for (const v of S) if (!gone(b, v)) { const p = corner(a, u, b, v, c, -1), q = corner(a, u, b, v, c, 1); if (two) { face(at(p, a), at(q, a), at(q, a, b), at(p, a, b)); face(at(p, b), at(q, b), at(q, a, b), at(p, a, b)); } else face(at(p, a), at(q, a), at(q, b), at(p, b)); } } }
  for (const x of S) for (const y of S) for (const z of S) { const s = [x, y, z]; if (s.some((v, k) => gone(k, v))) continue; if (!two) face(at(s, 0), at(s, 1), at(s, 2)); else { face(at(s, 0, 1), at(s, 1, 2), at(s, 0, 2)); for (const a of [0, 1, 2]) face(at(s, a), at(s, a, (a + 1) % 3), at(s, a, (a + 2) % 3)); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
let fine = true; // big smooth runners, or lighter ones for a slow screen: set before the first runner is made
export const fineRunners = on => { fine = on; };
const shapes = {
  b: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  q: block,
  r: (w, h, d, r = 0.12) => Math.min(w, h, d) < 0.21 ? new THREE.BoxGeometry(w, h, d) : rbox(w, h, d, r), // nobody sees the rounding on thin things
  s: (w, h, d, q = 12) => { const big = Math.max(w, h, d); q = Math.min(q, big < 0.2 ? 5 : big < 0.42 ? 7 : big < 0.7 ? 9 : 14); return new THREE.SphereGeometry(0.5, q, Math.max(4, q * 0.62 | 0)).scale(w, h, d); },
  S: (w, h, d) => new THREE.SphereGeometry(0.5, fine ? 20 : 14, fine ? 14 : 10).scale(w, h, d), // the runners' heads and bodies, which people look at closely
  e: (w, h, d) => new THREE.SphereGeometry(0.5, fine ? 11 : 8, fine ? 7 : 5).scale(w, h, d), // ears, eyes, muzzles
  c: (r1, r2, h, q = 12) => new THREE.CylinderGeometry(r1, r2, h, q),
  k: (r, h, q = 10) => new THREE.ConeGeometry(r, h, q),
  t: (R, r, arc = Math.PI * 2, q = 16) => new THREE.TorusGeometry(R, r, r < 0.12 ? 4 : 7, q, arc),
  p: (r, h) => new THREE.CapsuleGeometry(r, h, 2, 8),
  // a picket: a board with a pointed top (w wide, h tall to the tip)
  y: (w, h, d) => { const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h - w * 0.62], [0, h], [-w / 2, h - w * 0.62]].map(p => new THREE.Vector2(...p))); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); },
  star: (r, d) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, q = i % 2 ? r * 0.45 : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); },
};
// Crisp two-tone paint: cut the triangles where one stripe meets the next, so stripes stay sharp whatever shape they're on.
function cut(g, ax, w) {
  const P = g.attributes.position, N = g.attributes.normal, ix = g.index, pos = [], nor = [], n = ix ? ix.count : P.count;
  const lerp = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t), put = v => { pos.push(v[0], v[1], v[2]); nor.push(v[3], v[4], v[5]); };
  for (let i = 0; i < n; i += 3) {
    let poly = [0, 1, 2].map(k => { const j = ix ? ix.getX(i + k) : i + k; return [P.getX(j), P.getY(j), P.getZ(j), N.getX(j), N.getY(j), N.getZ(j)]; });
    const hi = Math.max(...poly.map(v => v[ax])), lo = Math.min(...poly.map(v => v[ax]));
    for (let at = (Math.floor((lo + 10) / w + 1e-4) + 1) * w - 10; poly.length > 2; at += w) {
      const last = at > hi - 1e-4, below = [], above = [];
      if (last) below.push(...poly); else poly.forEach((v, k) => { const u = poly[(k + 1) % poly.length], a = v[ax] - at, b = u[ax] - at; if (a <= 0) below.push(v); if (a >= 0) above.push(v); if (a * b < 0) { const m = lerp(v, u, a / (a - b)); below.push(m); above.push(m); } });
      for (let k = 2; k < below.length; k++) { put(below[0]); put(below[k - 1]); put(below[k]); }
      if (last) break; poly = above;
    }
  }
  g.dispose(); const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return o;
}
// parts: [shape, [size...], [x, y, z], colour, [rx, ry, rz]?]
// grain: also lay the speckled paint on it (blocks only), in squares of one size everywhere, however big the block is
export function build(parts, { ao = 0.72, floor = 0, top = 1.4, grain = false } = {}) {
  const pos = [], nor = [], col = [], idx = [], uv = []; let base = 0;
  for (const [k, size, at, color, rot] of parts) {
    let g = shapes[k](...size); const fn = typeof color === 'function';
    if (grain) { const p = g.attributes.position, n = g.attributes.normal, k = pos.length * 7 % GRAIN; for (let i = 0; i < p.count; i++) uv.push(...squares(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), k)); }
    if (rot) g.applyMatrix4(M.makeRotationFromEuler(E.set(...rot)));
    g.translate(...at);
    if (fn) g = color.cut ? cut(g, ...color.cut) : g.index ? g.toNonIndexed() : g;
    const p = g.attributes.position, n = g.attributes.normal, ix = g.index, paint = [];
    // painted shapes get one flat colour per face (both triangles of a square alike), so the edges between colours are clean
    if (fn) for (let i = 0; i < p.count;) {
      const same = (a, b) => Math.abs(p.getX(a) - p.getX(b)) + Math.abs(p.getY(a) - p.getY(b)) + Math.abs(p.getZ(a) - p.getZ(b)) < 1e-5;
      const pair = !color.cut && i + 5 < p.count && [3, 4, 5].filter(q => [0, 1, 2].some(t => same(i + q, i + t))).length > 1, m = pair ? 6 : 3; let x = 0, y = 0, z = 0;
      for (let q = 0; q < m; q++) { x += p.getX(i + q) / m; y += p.getY(i + q) / m; z += p.getZ(i + q) / m; }
      const c = color(x, y, z); for (let q = 0; q < m; q++) paint.push(c); i += m;
    }
    for (let i = 0; i < p.count; i++) {
      C.set(fn ? paint[i] : color);
      // darker near the ground and underneath: cheap baked shading
      const y = p.getY(i), sh = (ao + (1 - ao) * Math.min(1, Math.max(0, (y - floor) / top))) * (n.getY(i) < -0.4 ? 0.8 : 1);
      pos.push(p.getX(i), y, p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(C.r * sh, C.g * sh, C.b * sh);
    }
    if (ix) for (let i = 0; i < ix.count; i++) idx.push(base + ix.getX(i)); else for (let i = 0; i < p.count; i++) idx.push(base + i);
    base += p.count; g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); if (grain) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeBoundingSphere(); return g;
}

// ---------- instances: one mesh per kind of thing, things come and go ----------
// A model is only built when it is first needed (or by the title screen, one per frame), so the title shows up sooner.
const NONE = new THREE.BufferGeometry();
export class Pool {
  constructor(scene, geo, max = 40, material = mat, shadow = true) {
    const later = typeof geo === 'function'; this.make = later ? geo : null; this.mesh = new THREE.InstancedMesh(later ? NONE : geo, material, max); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.castShadow = shadow; this.max = max; this.list = [];
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.setColorAt(0, C.set(0xffffff)); this.mesh.visible = false; scene.add(this.mesh); // colours from the start, so nothing recompiles mid-run
  }
  get cold() { return !!this.make; }
  ready() { if (this.make) { this.mesh.geometry = this.make(); this.make = null; } }
  preload(on) { // build it and draw one far below for a frame, so it is on the graphics chip before it's wanted
    if (on) { this.ready(); if (!this.list.length) { this.mesh.setMatrixAt(0, M.makeTranslation(0, -60, -30)); this.mesh.instanceMatrix.needsUpdate = true; this.mesh.count = 1; this.mesh.visible = true; } }
    else if (!this.list.length) { this.mesh.count = 0; this.mesh.visible = false; }
  }
  add(x, y, z, o = {}) {
    if (this.list.length >= this.max) return null; this.ready();
    const it = { pool: this, i: this.list.length, x, y, z, ry: o.ry || 0, rx: 0, rz: 0, sx: o.sx ?? o.s ?? 1, sy: o.sy ?? o.s ?? 1, sz: o.sz ?? o.s ?? 1, pop: 1 };
    this.list.push(it); this.mesh.count = this.list.length; this.mesh.visible = true;
    if (o.color !== undefined) { this.mesh.setColorAt(it.i, C.set(o.color)); this.mesh.instanceColor.needsUpdate = true; it.color = o.color; } else if (this.mesh.instanceColor) { this.mesh.setColorAt(it.i, C.set(0xffffff)); this.mesh.instanceColor.needsUpdate = true; }
    this.put(it); return it;
  }
  put(it) {
    const k = it.pop; M.compose(V.set(it.x, it.y, it.z), Q.setFromEuler(E.set(it.rx, it.ry, it.rz)), S3.set(it.sx * Math.max(0.001, k), it.sy * Math.max(0.001, k), it.sz * Math.max(0.001, k)));
    this.mesh.setMatrixAt(it.i, M); this.mesh.instanceMatrix.needsUpdate = true;
  }
  remove(it) {
    if (!it || it.gone) return; it.gone = true;
    const last = this.list.pop();
    if (last !== it) { last.i = it.i; this.list[it.i] = last; this.put(last); if (this.mesh.instanceColor) { this.mesh.setColorAt(last.i, C.set(last.color ?? 0xffffff)); this.mesh.instanceColor.needsUpdate = true; } }
    this.mesh.count = this.list.length; this.mesh.visible = this.list.length > 0;
  }
  clear() { for (const i of this.list) i.gone = true; this.list.length = 0; this.mesh.count = 0; this.mesh.visible = false; }
}

// ---------- the things in the yards ----------
const WOOD = 0xb9793f, WOOD2 = 0x935a2b, WHITE = 0xfff6e6, INK = 0x2a1b45, RED = 0xff5a5f, YEL = 0xffc83d, TEAL = 0x1fc7a9, BLUE = 0x3d8bff, GRN = 0x46a83c, PINK = 0xff8fc0, PUR = 0x9a6bff, ORG = 0xff8a2a;
const SAND = 0xf0cf8a, SAND2 = 0xdfb76c;
const barrelAt = (x, y, z, k) => [['c', [0.42 * k, 0.36 * k, 0.56 * k, 11], [x, y + 0.29 * k, z], WOOD], ['c', [0.36 * k, 0.42 * k, 0.56 * k, 11], [x, y + 0.84 * k, z], 0xc98a4f], ...[0.16, 0.56, 0.98].map(h => ['c', [(h === 0.56 ? 0.45 : 0.41) * k, (h === 0.56 ? 0.45 : 0.41) * k, 0.09 * k, 11], [x, y + h * k, z], 0x5a6478])];
// the sandbox pirates' mark: a bunny with an eye patch
const bunnyFlag = (x, y, z, k, face = WHITE, dark = INK) => [['s', [0.5 * k, 0.42 * k, 0.06, 11], [x, y, z], face], ...[-1, 1].map(q => ['s', [0.13 * k, 0.4 * k, 0.06, 8], [x + q * 0.12 * k, y + 0.33 * k, z], face, [0, 0, -q * 0.2]]), ['s', [0.09 * k, 0.12 * k, 0.05, 7], [x - 0.11 * k, y + 0.03 * k, z + 0.04], dark], ['s', [0.17 * k, 0.16 * k, 0.05, 8], [x + 0.11 * k, y + 0.03 * k, z + 0.04], dark], ['b', [0.5 * k, 0.035 * k, 0.05], [x, y + 0.09 * k, z + 0.025], dark, [0, 0, -0.2]], ['s', [0.08 * k, 0.06 * k, 0.05, 6], [x, y - 0.08 * k, z + 0.04], PINK]];
const posts = (c, h = 2.5) => [['c', [0.09, 0.11, h, 8], [-1.05, h / 2, 0], c], ['c', [0.09, 0.11, h, 8], [1.05, h / 2, 0], c], ['s', [0.28, 0.28, 0.28, 8], [-1.05, h, 0], c], ['s', [0.28, 0.28, 0.28, 8], [1.05, h, 0], c]];
const stripes = (a, b, w = 0.3, ax = 0) => bands([b, a], w, ax);
const bands = (cols, w, ax = 1) => Object.assign((...at) => cols[Math.floor((at[ax] + 10) / w) % cols.length], { cut: [ax, w] });
const ghosty = y => [['s', [1.5, 1.6, 1.4], [0, y + 1.55, 0], 0xf4f0ff], ['c', [0.695, 0.92, 1.24, 14], [0, y + 0.9, 0], 0xf4f0ff], ...Array.from({ length: 8 }, (_, i) => ['s', [0.6, 0.5, 0.6, 7], [Math.cos(i * 0.785) * 0.66, y + 0.3, Math.sin(i * 0.785) * 0.62], i % 2 ? 0xf4f0ff : 0xdcd4f5]), ...[-1, 1].flatMap(x => [['s', [0.24, 0.36, 0.12], [x * 0.24, y + 1.72, 0.66], INK], ['s', [0.08, 0.1, 0.05], [x * 0.24 + 0.04, y + 1.8, 0.72], WHITE], ['s', [0.24, 0.15, 0.08], [x * 0.46, y + 1.48, 0.6], 0xffa3c4], ['s', [0.42, 0.34, 0.36], [x * 0.88, y + 1.25, 0.25], 0xf4f0ff, [0, 0, x * 0.5]]]), ['s', [0.22, 0.26, 0.12], [0, y + 1.38, 0.72], INK]];
const P = {
  // jump over these
  gnomes: () => [-0.65, 0, 0.65].flatMap((x, i) => { const c = [RED, TEAL, PUR][i]; return [['c', [0.2, 0.27, 0.4, 10], [x, 0.2, 0], [BLUE, YEL, ORG][i]], ['s', [0.34, 0.3, 0.32, 10], [x, 0.46, 0], 0xf2b48a], ['s', [0.36, 0.34, 0.2, 10], [x, 0.38, 0.12], WHITE], ['k', [0.2, 0.46], [x, 0.78, 0], c, [0.1, 0, 0]], ['b', [0.44, 0.07, 0.3], [x, 0.04, 0.03], INK]]; }),
  sprinkler: () => [['r', [1.9, 0.2, 0.5, 0.1], [0, 0.12, 0], YEL], ['c', [0.12, 0.16, 0.5], [0, 0.4, 0], TEAL], ['r', [1.5, 0.16, 0.18, 0.08], [0, 0.68, 0], RED], ['s', [0.24, 0.24, 0.24], [-0.75, 0.7, 0], WHITE], ['s', [0.24, 0.24, 0.24], [0.75, 0.7, 0], WHITE], ...[-0.7, 0.7].map(x => ['c', [0.2, 0.2, 0.14], [x, 0.1, 0.25], INK, [Math.PI / 2, 0, 0]])],
  floaty: () => [['t', [0.62, 0.26, Math.PI * 2, 20], [0, 0.32, 0], (x, y, z) => Math.floor((Math.atan2(z, x) + 9.42) / (Math.PI / 4)) % 2 ? RED : WHITE, [Math.PI / 2, 0, 0]], ['s', [0.8, 0.2, 0.8], [0, 0.22, 0], 0x58c7ee]],
  cooler: () => [['r', [1.6, 0.56, 0.7, 0.1], [0, 0.32, 0], BLUE], ['r', [1.7, 0.2, 0.78, 0.09], [0, 0.68, 0], WHITE], ['b', [0.5, 0.08, 0.06], [0, 0.42, 0.38], WHITE], ['t', [0.7, 0.05, Math.PI], [0, 0.42, 0], INK, [0.9, 0, 0]]],
  cabbages: () => [-0.66, 0, 0.66].flatMap((x, i) => [['s', [0.66, 0.6, 0.66, 10], [x, 0.36, 0], 0x7cc94a], ['s', [0.76, 0.4, 0.5, 8], [x - 0.08, 0.26, 0.1], 0x5aae35, [0, 0, 0.5]], ['s', [0.76, 0.4, 0.5, 8], [x + 0.08, 0.26, 0.1], 0x4c9b2c, [0, 0, -0.5]], ['s', [0.36, 0.36, 0.36, 8], [x, 0.56, 0.04], 0xb4e67e]]),
  carrots: () => [['r', [2.0, 0.24, 0.8, 0.1], [0, 0.1, 0], 0x7a4a2a], ...[-0.7, -0.23, 0.23, 0.7].flatMap((x, i) => [['c', [0.17, 0.12, 0.4, 9], [x, 0.36, 0], ORG], ['s', [0.32, 0.16, 0.32, 8], [x, 0.56, 0], ORG], ['k', [0.09, 0.4, 5], [x - 0.07, 0.76, 0], GRN, [0, 0, 0.35]], ['k', [0.09, 0.44, 5], [x + 0.06, 0.78, 0], 0x5cc251, [0, 0, -0.3]]])],
  blocks: () => [['r', [0.62, 0.62, 0.62, 0.07], [-0.66, 0.31, 0], RED, [0, 0.2, 0]], ['r', [0.62, 0.62, 0.62, 0.07], [0.02, 0.31, 0.05], YEL, [0, -0.25, 0]], ['r', [0.62, 0.62, 0.62, 0.07], [0.7, 0.31, 0], BLUE, [0, 0.12, 0]], ...[-0.66, 0.02, 0.7].map(x => ['s', [0.3, 0.3, 0.08], [x, 0.32, 0.33], WHITE])],
  ducky: () => [['s', [1.3, 0.7, 0.9], [0, 0.34, 0], YEL], ['s', [0.56, 0.54, 0.54], [0.32, 0.78, 0], YEL], ['r', [0.3, 0.12, 0.3, 0.05], [0.66, 0.74, 0], ORG], ['s', [0.1, 0.12, 0.1, 8], [0.48, 0.86, 0.22], INK], ['k', [0.2, 0.4], [-0.66, 0.6, 0], YEL, [0, 0, 0.9]]],
  bowl: () => [['c', [0.72, 0.94, 0.52, 16], [0, 0.27, 0], RED], ['t', [0.7, 0.09, Math.PI * 2, 18], [0, 0.54, 0], 0xc42b34, [Math.PI / 2, 0, 0]], ['s', [1.3, 0.5, 1.3], [0, 0.5, 0], 0x8a5230], ...[[-0.3, 0.2], [0.25, 0.3], [0.1, -0.2]].map(([x, z]) => ['s', [0.26, 0.24, 0.26, 7], [x, 0.76, z], 0xa9683c]), ['b', [0.5, 0.2, 0.04], [0, 0.28, 0.87], WHITE]],
  bone: () => [['c', [0.2, 0.2, 1.3, 10], [0, 0.42, 0], WHITE, [0, 0, Math.PI / 2]], ...[[-0.72, 0.62], [-0.72, 0.24], [0.72, 0.62], [0.72, 0.24]].map(([x, y]) => ['s', [0.48, 0.48, 0.44], [x, y, 0], WHITE])],
  drums: () => [-0.55, 0.55].flatMap((x, i) => [['c', [0.44, 0.38, 0.62, 14], [x, 0.33, 0], [RED, BLUE][i]], ['c', [0.47, 0.47, 0.09, 14], [x, 0.66, 0], WHITE], ['t', [0.44, 0.045, Math.PI * 2, 14], [x, 0.58, 0], YEL, [Math.PI / 2, 0, 0]], ['t', [0.39, 0.045, Math.PI * 2, 14], [x, 0.08, 0], YEL, [Math.PI / 2, 0, 0]]]),
  // slide under these (nothing below 1.1)
  washing: () => [...posts(WOOD2, 2.7), ['c', [0.03, 0.03, 2.1, 5], [0, 2.6, 0], WHITE, [0, 0, Math.PI / 2]], ['r', [0.92, 1.35, 0.07, 0.03], [-0.5, 1.85, 0], stripes(BLUE, WHITE, 0.24)], ['r', [0.86, 1.2, 0.07, 0.03], [0.5, 1.92, 0.02], stripes(PINK, WHITE, 0.24, 1)]],
  noodles: () => [0, 1, 2].map(i => ['t', [1.05 - i * 0.17, 0.11, Math.PI, 14], [0, 1.45, (i - 1) * 0.1], [PINK, YEL, TEAL][i]]).concat([-1.05, 1.05].map(x => ['c', [0.11, 0.11, 1.45, 8], [x, 0.72, -0.1], PINK]), [['r', [2.0, 0.42, 0.2, 0.09], [0, 1.4, 0.05], stripes(TEAL, WHITE, 0.33)]]),
  beanpoles: () => [...posts(WOOD, 2.6), ['r', [2.2, 0.3, 0.4, 0.14], [0, 2.45, 0], GRN], ...[-0.75, -0.25, 0.25, 0.75].flatMap((x, i) => [['c', [0.05, 0.05, 1.2, 5], [x, 1.85, 0], 0x2f7a2c], ['s', [0.5, 0.42, 0.3, 8], [x, 2.05 - (i % 2) * 0.3, 0.05], 0x5cc251], ['p', [0.08, 0.4], [x + 0.08, 1.5, 0.1], 0x9be36a]])],
  swingbar: () => [...posts(BLUE, 2.8), ['c', [0.09, 0.09, 2.1, 8], [0, 2.75, 0], RED, [0, 0, Math.PI / 2]], ['c', [0.03, 0.03, 1.4, 5], [-0.55, 2.05, 0], INK], ['c', [0.03, 0.03, 1.4, 5], [0.55, 2.05, 0], INK], ['r', [1.7, 0.24, 0.5, 0.08], [0, 1.3, 0], stripes(YEL, RED, 0.34)]],
  agility: () => [...posts(WHITE, 2.2), ['c', [0.12, 0.12, 2.1, 10], [0, 1.3, 0], stripes(RED, WHITE, 0.3), [0, 0, 0]].slice(0, 4).concat([[0, 0, Math.PI / 2]]), ['c', [0.12, 0.12, 2.1, 10], [0, 1.8, 0], WHITE, [0, 0, Math.PI / 2]], ['r', [1.5, 0.34, 0.1, 0.04], [0, 1.55, 0.05], stripes(BLUE, YEL, 0.3)]],
  lanterns: () => [...posts(INK, 2.8), ['c', [0.03, 0.03, 2.1, 5], [0, 2.65, 0], INK, [0, 0, Math.PI / 2]], ...[-0.68, 0, 0.68].flatMap((x, i) => { const c = [RED, YEL, TEAL][i]; return [['s', [0.62, 0.7, 0.62, 10], [x, 1.72, 0], c], ['c', [0.14, 0.14, 0.12, 8], [x, 2.1, 0], INK], ['c', [0.14, 0.14, 0.12, 8], [x, 1.36, 0], INK], ['c', [0.02, 0.02, 0.5, 4], [x, 2.4, 0], INK]]; })],
  // go round these
  hedge: () => [['r', [2.1, 2.3, 1.8, 0.5], [0, 1.15, 0], 0x3f9a3a], ['s', [1.0, 0.9, 0.9], [-0.5, 2.25, 0.2], 0x55b548], ['s', [1.1, 0.9, 1.0], [0.45, 2.3, -0.1], 0x4aa840], ...[[-0.6, 1.5], [0.3, 1.9], [0.7, 0.9], [-0.2, 0.8]].map(([x, y]) => ['s', [0.24, 0.24, 0.16, 7], [x, y, 0.92], PINK])],
  shed: () => [['r', [2.0, 1.9, 1.8, 0.06], [0, 0.95, 0], stripes(0x3fa7a0, 0x369189, 0.25)], ['b', [1.35, 0.14, 2.2], [-0.56, 2.3, 0], RED, [0, 0, 0.62]], ['b', [1.35, 0.14, 2.2], [0.56, 2.3, 0], RED, [0, 0, -0.62]], ['r', [0.8, 1.35, 0.08, 0.03], [0, 0.72, 0.92], WHITE], ['s', [0.12, 0.12, 0.12, 8], [0.26, 0.7, 0.98], YEL]],
  umbrella: () => [['c', [0.75, 0.75, 0.12, 14], [0, 1.0, 0], WHITE], ['c', [0.07, 0.07, 2.5, 8], [0, 1.25, 0], WOOD], ['c', [0.5, 0.6, 0.14, 12], [0, 0.07, 0], INK], ['k', [1.35, 0.75, 12], [0, 2.7, 0], (x, y, z) => Math.floor((Math.atan2(z, x) + 9.42) / (Math.PI / 4)) % 2 ? ORG : WHITE], ['s', [0.2, 0.2, 0.2, 8], [0, 3.1, 0], RED], ['c', [0.1, 0.08, 0.26, 8], [0.35, 1.18, 0.2], RED]],
  lifeguard: () => [...[[-0.7, 0.6], [0.7, 0.6], [-0.7, -0.6], [0.7, -0.6]].map(([x, z]) => ['c', [0.09, 0.11, 2.0, 7], [x, 0.95, z], WHITE]), ['r', [1.8, 0.18, 1.5, 0.06], [0, 1.85, 0], RED], ['r', [1.8, 1.0, 0.16, 0.06], [0, 2.4, -0.6], RED], ...[0.5, 0.95, 1.4].map(y => ['b', [1.4, 0.12, 0.1], [0, y, 0.66], WHITE]), ['t', [0.36, 0.12, Math.PI * 2, 14], [0, 1.1, 0.78], (x) => x > 0 ? RED : WHITE]],
  scarecrow: () => [['c', [0.08, 0.08, 2.4, 7], [0, 1.2, 0], WOOD2], ['c', [0.07, 0.07, 2.0, 7], [0, 1.55, 0], WOOD2, [0, 0, Math.PI / 2]], ['r', [0.95, 1.0, 0.5, 0.18], [0, 1.3, 0], stripes(RED, 0xd6444a, 0.2)], ['r', [0.7, 0.32, 0.36, 0.1], [-0.72, 1.55, 0], RED], ['r', [0.7, 0.32, 0.36, 0.1], [0.72, 1.55, 0], RED], ['s', [0.72, 0.7, 0.66], [0, 2.15, 0], 0xf0cf8a], ['c', [0.62, 0.62, 0.07, 14], [0, 2.42, 0], 0xc98f3a], ['k', [0.36, 0.55], [0, 2.7, 0], 0xc98f3a], ['s', [0.1, 0.12, 0.08, 7], [-0.15, 2.2, 0.32], INK], ['s', [0.1, 0.12, 0.08, 7], [0.15, 2.2, 0.32], INK], ['r', [1.8, 0.4, 1.4, 0.18], [0, 0.18, 0], 0x7a4a2a]],
  stackrings: () => [['c', [0.95, 1.05, 0.25, 18], [0, 0.13, 0], WHITE], ...[RED, ORG, YEL, GRN, BLUE].map((c, i) => ['t', [0.68 - i * 0.1, 0.27, Math.PI * 2, 18], [0, 0.45 + i * 0.44, 0], c, [Math.PI / 2, 0, 0]]), ['s', [0.56, 0.56, 0.56], [0, 2.7, 0], PUR]],
  toychest: () => [['r', [2.1, 1.4, 1.5, 0.12], [0, 0.72, 0], PUR], ['r', [2.2, 0.2, 1.6, 0.09], [0, 1.42, 0], YEL], ['s', [0.95, 0.95, 0.95], [-0.45, 1.85, 0], (x, y) => y > 1.95 ? RED : WHITE], ['r', [0.6, 0.95, 0.5, 0.2], [0.5, 1.85, 0], 0xc98a56], ['s', [0.3, 0.3, 0.2, 8], [0.28, 2.4, 0], 0xc98a56], ['s', [0.3, 0.3, 0.2, 8], [0.72, 2.4, 0], 0xc98a56], ['s', [0.5, 0.5, 0.1], [0, 0.75, 0.76], YEL]],
  doghouse: () => [['r', [1.9, 1.5, 1.8, 0.06], [0, 0.75, 0], stripes(ORG, 0xe5761a, 0.27)], ['b', [1.45, 0.16, 2.1], [-0.52, 1.95, 0], BLUE, [0, 0, 0.72]], ['b', [1.45, 0.16, 2.1], [0.52, 1.95, 0], BLUE, [0, 0, -0.72]], ['r', [1.5, 0.9, 1.7, 0.05], [0, 1.6, 0], ORG].slice(0, 4), ['s', [1.0, 1.5, 0.12, 14], [0, 0.62, 0.9], INK], ['r', [0.8, 0.26, 0.08, 0.04], [0, 1.55, 0.93], WHITE]],
  hydrant: () => [['c', [0.75, 0.85, 0.25, 14], [0, 0.13, 0], 0xc42b34], ['c', [0.56, 0.62, 1.7, 14], [0, 1.0, 0], RED], ['s', [1.25, 1.0, 1.25], [0, 1.9, 0], RED], ['c', [0.16, 0.2, 0.3, 8], [0, 2.5, 0], YEL], ['c', [0.27, 0.27, 1.8, 10], [0, 1.35, 0], YEL, [0, 0, Math.PI / 2]], ['c', [0.33, 0.33, 0.3, 12], [0, 1.2, 0.62], YEL, [Math.PI / 2, 0, 0]]],
  grill: () => [...[-0.6, 0.6].flatMap(x => [-0.4, 0.4].map(z => ['c', [0.06, 0.06, 1.0, 6], [x, 0.5, z], 0x8a8a96])), ['s', [2.0, 1.2, 1.5], [0, 1.25, 0], INK], ['s', [2.0, 1.4, 1.5], [0, 1.5, 0], RED], ['r', [0.8, 0.12, 0.14, 0.05], [0, 2.0, 0.6], WHITE], ['c', [0.14, 0.14, 0.24, 8], [0, 2.3, 0], INK], ['r', [0.7, 0.1, 1.0, 0.04], [1.2, 1.35, 0], WOOD]],
  cake: () => [['c', [1.0, 1.0, 0.9, 20], [0, 0.45, 0], PINK], ['c', [0.75, 0.75, 0.75, 18], [0, 1.25, 0], WHITE], ['c', [0.5, 0.5, 0.6, 16], [0, 1.9, 0], TEAL], ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => ['s', [0.36, 0.3, 0.36, 7], [Math.cos(i * 0.785) * 0.95, 0.9, Math.sin(i * 0.785) * 0.95], WHITE]), ['c', [0.07, 0.07, 0.45, 7], [0, 2.4, 0], YEL], ['s', [0.18, 0.3, 0.18, 7], [0, 2.75, 0], ORG]],
  tent: () => [['b', [2.3, 0.1, 2.1], [0, 0.05, 0], 0x7a5a3a], ['b', [2.55, 0.12, 2.0], [-0.52, 1.1, 0], stripes(ORG, YEL, 0.5), [0, 0, 1.12]], ['b', [2.55, 0.12, 2.0], [0.52, 1.1, 0], stripes(ORG, YEL, 0.5), [0, 0, -1.12]], ['k', [0.95, 2.0, 3], [0, 1.02, 0.55], 0x5a3a2a, [0, Math.PI, 0]], ['c', [0.05, 0.05, 2.1, 6], [0, 2.26, 0], WOOD, [Math.PI / 2, 0, 0]], ['s', [0.2, 0.2, 0.2], [0, 2.28, 1.05], RED]],
  backpack: () => [['r', [1.7, 2.0, 1.0, 0.4], [0, 1.05, 0], BLUE], ['r', [1.8, 0.7, 1.1, 0.3], [0, 1.95, 0], 0x2a6ad0], ['r', [1.2, 0.8, 0.5, 0.2], [0, 0.75, 0.5], YEL], ['b', [0.3, 0.16, 0.1], [0, 1.1, 0.78], INK], ['c', [0.32, 0.32, 1.9, 12], [0, 2.5, 0], stripes(RED, 0xd6444a, 0.2), [0, 0, Math.PI / 2]], ['b', [0.16, 0.9, 0.1], [-0.5, 1.75, 0.54], WHITE], ['b', [0.16, 0.9, 0.1], [0.5, 1.75, 0.54], WHITE]],
  snowman: () => [['s', [1.9, 1.5, 1.8], [0, 0.65, 0], 0xffffff], ['s', [1.35, 1.2, 1.3], [0, 1.65, 0], 0xffffff], ['s', [0.95, 0.9, 0.95], [0, 2.45, 0], 0xffffff], ['c', [0.42, 0.42, 0.5, 12], [0, 3.05, 0], INK], ['c', [0.7, 0.7, 0.08, 12], [0, 2.82, 0], INK], ['c', [0.44, 0.44, 0.12, 12], [0, 2.92, 0], RED], ['t', [0.46, 0.13, Math.PI * 2, 12], [0, 2.1, 0], RED, [Math.PI / 2, 0, 0]], ['b', [0.22, 0.7, 0.1], [0.25, 1.75, 0.6], RED], ['k', [0.1, 0.6, 6], [0, 2.42, 0.7], ORG, [Math.PI / 2, 0, 0]], ['s', [0.13, 0.15, 0.1], [-0.2, 2.6, 0.42], INK], ['s', [0.13, 0.15, 0.1], [0.2, 2.6, 0.42], INK], ['c', [0.04, 0.05, 1.1, 5], [-1.0, 1.9, 0], WOOD2, [0, 0, 0.9]], ['c', [0.04, 0.05, 1.1, 5], [1.0, 1.9, 0], WOOD2, [0, 0, -0.9]]],
  igloo: () => [...[0, 1, 2, 3].flatMap(k => { const a = 0.18 + k * 0.36, n = [11, 9, 7, 4][k], R = 1.12 * Math.cos(a), y = 0.12 + 1.75 * Math.sin(a); return Array.from({ length: n }, (_, i) => { const b = (i + k * 0.5) / n * 6.283; return ['r', [6.283 * R / n * 0.95, 0.6, 0.3, 0.09], [Math.sin(b) * R, y, Math.cos(b) * R], (i + k) % 2 ? 0xffffff : 0xcfe4fa, [0, b, 0]]; }); }), ['s', [1.9, 3.7, 1.9, 12], [0, 0, 0], 0xa9c8ea], ['c', [0.68, 0.68, 0.6, 14], [0, 0.55, 1.05], 0xffffff, [Math.PI / 2, 0, 0]], ['c', [0.48, 0.48, 0.64, 14], [0, 0.52, 1.06], 0x35507a, [Math.PI / 2, 0, 0]], ['c', [0.04, 0.04, 1.0, 5], [0, 2.3, 0], WOOD2], ['y', [0.5, 0.7, 0.05], [0.02, 2.55, 0], RED, [0, 0, -Math.PI / 2]]],
  // Snow Day and Campout: jump these, slide under those
  snowballs: () => [[-0.7, 0.34, 0, 0.72], [0, 0.34, 0, 0.72], [0.7, 0.34, 0, 0.72], [-0.35, 0.78, 0, 0.6], [0.35, 0.78, 0, 0.6]].map(([x, y, z, k], i) => ['s', [k, k, k, 9], [x, y, z], i % 2 ? 0xdcecff : 0xffffff]),
  sled: () => [...[-0.38, 0.38].flatMap(z => [['b', [1.9, 0.1, 0.1], [0, 0.08, z], RED], ['c', [0.05, 0.05, 0.5, 5], [1.0, 0.28, z], RED, [0, 0, -0.5]], ['b', [0.08, 0.36, 0.08], [-0.6, 0.26, z], RED], ['b', [0.08, 0.36, 0.08], [0.5, 0.26, z], RED]]), ...[-0.3, 0, 0.3].map(z => ['b', [1.8, 0.09, 0.24], [0, 0.48, z], 0xe0a55a]), ['r', [0.6, 0.4, 0.6, 0.1], [-0.35, 0.72, 0], TEAL], ['b', [0.62, 0.42, 0.14], [-0.35, 0.72, 0], YEL]],
  candyarch: () => [...[-1.05, 1.05].map(x => ['c', [0.13, 0.13, 2.5, 8], [x, 1.25, 0], bands([RED, 0xffffff], 0.3)]), ['t', [1.05, 0.13, Math.PI, 14], [0, 2.4, 0], (x, y) => Math.floor((Math.atan2(y - 2.4, x) + 9.42) / 0.3) % 2 ? RED : 0xffffff], ['r', [2.0, 0.5, 0.3, 0.12], [0, 2.3, 0], 0xffffff], ...[-0.75, -0.25, 0.25, 0.75].map((x, i) => ['k', [0.15, i % 2 ? 0.95 : 0.7, 6], [x, i % 2 ? 1.62 : 1.75, 0], 0xa9defa, [Math.PI, 0, 0]])],
  campfire: () => [...[0, 1, 2, 3, 4, 5, 6].map(i => ['s', [0.36, 0.26, 0.36, 6], [Math.cos(i * 0.9) * 0.72, 0.1, Math.sin(i * 0.9) * 0.62], 0x9a96a8]), ['c', [0.11, 0.11, 1.2, 7], [0, 0.2, 0], WOOD2, [0, 0.5, Math.PI / 2]], ['c', [0.11, 0.11, 1.2, 7], [0, 0.26, 0], WOOD, [0, -0.6, Math.PI / 2]], ['k', [0.38, 0.86, 7], [0, 0.66, 0], ORG], ['k', [0.22, 0.6, 6], [0.2, 0.52, 0.16], YEL], ['k', [0.2, 0.52, 6], [-0.22, 0.48, 0.14], YEL]],
  logs: () => [[-0.36, 0.25], [0.36, 0.25], [0, 0.66]].flatMap(([z, y]) => [['c', [0.26, 0.26, 2.0, 9], [0, y, z], WOOD2, [0, 0, Math.PI / 2]], ['c', [0.2, 0.2, 2.03, 9], [0, y, z], 0xf0cf9a, [0, 0, Math.PI / 2]]]),
  // a second thing to slide under in every yard
  arbor: () => [...posts(WHITE, 2.7), ...[-0.35, 0.35].map(z => ['b', [2.5, 0.12, 0.1], [0, 2.6, z], WHITE]), ...[-0.8, -0.4, 0, 0.4, 0.8].map(x => ['b', [0.1, 0.1, 1.1], [x, 2.7, 0], WHITE]), ['r', [2.0, 0.95, 0.42, 0.2], [0, 1.88, 0], 0x4aa840], ...[[-0.75, 1.6], [-0.4, 2.1], [0, 1.65], [0.35, 2.15], [0.72, 1.7], [-0.1, 2.25]].flatMap(([x, y], i) => [-1, 1].map(z => ['s', [0.28, 0.28, 0.2, 7], [x, y, z * 0.22], i % 2 ? PINK : RED]))],
  volley: () => [...posts(YEL, 2.6), ['b', [2.0, 0.16, 0.08], [0, 2.4, 0], WHITE], ['b', [2.0, 0.12, 0.08], [0, 1.24, 0], WHITE], ...[0, 1, 2, 3, 4, 5, 6].map(i => ['b', [0.05, 1.1, 0.04], [-0.9 + i * 0.3, 1.82, 0], 0xdfe9f5]), ...[1.55, 1.85, 2.15].map(y => ['b', [2.0, 0.05, 0.04], [0, y, 0], 0xdfe9f5]), ['s', [0.66, 0.66, 0.66, 12], [0.42, 1.72, 0.1], bands([WHITE, BLUE, YEL], 0.17)]],
  sunflowers: () => [-0.72, 0, 0.72].flatMap((x, i) => [['c', [0.06, 0.08, 2.5, 6], [x * 1.45, 1.25, -0.12], 0x3f9a3a], ['c', [0.05, 0.05, 0.5, 5], [x * 1.3, 2.4, 0.05], 0x3f9a3a, [0.9, 0, x * 0.5]], ...Array.from({ length: 9 }, (_, k) => { const a = k * 0.698; return ['s', [0.24, 0.34, 0.1, 5], [x - Math.sin(a) * 0.29, 1.78 + (i % 2) * 0.24 + Math.cos(a) * 0.29, 0.24], k % 2 ? YEL : 0xffa51f, [0, 0, a]]; }), ['s', [0.42, 0.42, 0.2, 9], [x, 1.77 + (i % 2) * 0.24, 0.3], 0x6b3f1d]]).concat([-1.05, 1.05].flatMap(x => [['s', [0.55, 0.12, 0.3, 7], [x * 0.92, 1.0, 0], 0x5cc251, [0, 0, x * 0.5]]]), [['b', [2.1, 0.09, 0.09], [0, 1.3, 0.1], WOOD]]),
  blockbridge: () => [...[-0.95, 0.95].flatMap((x, i) => [['r', [0.42, 0.62, 0.62, 0.06], [x, 0.31, 0], [RED, BLUE][i]], ['r', [0.42, 0.62, 0.62, 0.06], [x, 0.94, 0], [YEL, GRN][i]]]), ['r', [2.35, 0.42, 0.66, 0.07], [0, 1.47, 0], PUR], ['r', [0.6, 0.55, 0.6, 0.07], [-0.65, 1.96, 0], TEAL], ['r', [0.6, 0.55, 0.6, 0.07], [0.65, 1.96, 0], ORG], ['k', [0.45, 0.62, 4], [0, 2.0, 0], RED, [0, Math.PI / 4, 0]], ['star', [0.16, 0.7], [0, 1.47, 0], YEL]],
  bonearch: () => [...posts(RED, 2.5), ['c', [0.17, 0.17, 1.5, 10], [0, 1.5, 0], WHITE, [0, 0, Math.PI / 2]], ...[-0.78, 0.78].flatMap(x => [0.17, -0.17].map(y => ['s', [0.42, 0.42, 0.36, 9], [x, 1.5 + y, 0], WHITE])), ['r', [1.7, 0.42, 0.12, 0.04], [0, 2.22, 0], BLUE], ...[-0.42, 0, 0.42].flatMap(x => [['s', [0.2, 0.17, 0.06, 8], [x, 2.17, 0.07], WHITE], ...[-0.09, 0, 0.09].map((q, i) => ['s', [0.07, 0.08, 0.05, 6], [x + q, 2.3 + (i === 1 ? 0.03 : 0), 0.07], WHITE])])],
  limbo: () => [...posts(PUR, 2.2), ['c', [0.09, 0.09, 2.3, 10], [0, 1.3, 0.1], stripes(RED, WHITE, 0.23), [0, 0, Math.PI / 2]], ['b', [2.1, 0.05, 0.05], [0, 2.12, 0], INK], ...[-0.84, -0.42, 0, 0.42, 0.84].map((x, i) => ['y', [0.36, 0.56, 0.05], [x, 2.12, 0], [YEL, TEAL, PINK, ORG, BLUE][i], [0, 0, Math.PI]])],
  icebranch: () => [['c', [0.16, 0.26, 2.7, 8], [-1.05, 1.35, 0], WOOD2], ['c', [0.09, 0.13, 2.6, 7], [0.12, 2.35, 0], WOOD2, [0, 0, Math.PI / 2 - 0.09]], ['s', [2.3, 0.3, 0.42, 10], [0.1, 2.5, 0], 0xffffff, [0, 0, -0.09]], ['s', [0.7, 0.4, 0.6, 9], [-1.05, 2.75, 0], 0xffffff], ...[[-0.7, 1.0], [-0.35, 0.7], [0, 1.05], [0.35, 0.75], [0.7, 0.95], [1.05, 0.6]].map(([x, h]) => ['k', [0.13, h, 6], [x, 2.36 - h / 2 - x * 0.09, 0], 0x9fd8fa, [Math.PI, 0, 0]])],
  tarp: () => [...posts(WOOD2, 2.4), ['b', [2.1, 0.06, 1.5], [0, 1.95, 0], bands([ORG, 0xffb35a], 0.42, 0), [0.62, 0, 0]], ['b', [2.1, 0.3, 0.05], [0, 1.4, 0.62], ORG], ['s', [0.36, 0.42, 0.36, 9], [0.5, 1.5, 0.1], YEL], ['c', [0.13, 0.13, 0.09, 8], [0.5, 1.74, 0.1], INK], ['c', [0.13, 0.13, 0.09, 8], [0.5, 1.28, 0.1], INK]],
  // the spooky yard: friendly, not scary
  webarch: () => [...posts(0x5a3a78, 2.8), ['r', [2.6, 0.24, 0.3, 0.08], [0, 2.7, 0], 0x5a3a78], ...[[0.95, 0], [0.62, 0.5], [0.62, -0.5], [0, 0.72], [0, -0.72], [1.02, 0.78], [1.02, -0.78]].map(([l, a]) => ['b', [l > 1 ? 1.02 : 2.0, 0.035, 0.035], [l > 1 ? Math.sign(a) * 0.55 : 0, l > 1 ? 2.3 : 2.05, 0], WHITE, [0, 0, l > 1 ? a : a]]), ...[0.28, 0.52].map(q => ['t', [q, 0.02, Math.PI * 2, 8], [0, 2.02, 0], WHITE]), ['b', [0.03, 0.5, 0.03], [0.1, 1.72, 0.12], WHITE], ['s', [0.52, 0.46, 0.46], [0.1, 1.42, 0.14], 0x3a2a5a], ...[-1, 1].flatMap(x => [['s', [0.17, 0.19, 0.1], [0.1 + x * 0.1, 1.48, 0.36], WHITE], ['s', [0.08, 0.1, 0.05], [0.1 + x * 0.09, 1.47, 0.41], INK], ...[0.35, 0, -0.35].map(a => ['b', [0.42, 0.05, 0.05], [0.1 + x * 0.38, 1.42 + a * 0.4, 0.14], 0x3a2a5a, [0, 0, x * a * 1.6]])])],
  batline: () => [...posts(ORG, 2.6), ['b', [2.1, 0.05, 0.05], [0, 2.42, 0], INK], ...[-0.7, 0, 0.7].flatMap((x, i) => { const y = [1.72, 1.5, 1.72][i], c = [0x7a55c8, 0x4a3a78, 0x7a55c8][i]; return [['b', [0.03, 2.4 - y, 0.03], [x, (2.4 + y) / 2, 0], INK], ['s', [0.36, 0.4, 0.34, 9], [x, y, 0.05], c], ...[-1, 1].flatMap(q => [['k', [0.09, 0.2, 4], [x + q * 0.1, y + 0.23, 0.05], c], ['b', [0.3, 0.2, 0.04], [x + q * 0.27, y + 0.05, 0], c, [0, 0, q * 0.45]], ['b', [0.17, 0.13, 0.04], [x + q * 0.42, y + 0.02, 0], c, [0, 0, -q * 0.5]], ['s', [0.11, 0.13, 0.06], [x + q * 0.08, y + 0.05, 0.21], WHITE], ['s', [0.05, 0.07, 0.04], [x + q * 0.07, y + 0.04, 0.245], INK]])]; })],
  candlerow: () => [[-0.86, 0.42, 0.05], [-0.55, 0.62, -0.1], [-0.15, 0.36, 0.12], [0.14, 0.66, -0.08], [0.52, 0.44, 0.1], [0.84, 0.58, -0.06]].flatMap(([x, h, z], i) => [['c', [0.13, 0.17, h, 9], [x, h / 2, z], i % 2 ? 0xfff4e0 : 0xe9d9ff], ['s', [0.2, 0.34, 0.2, 7], [x, h + 0.14, z], ORG], ['s', [0.1, 0.18, 0.12, 6], [x, h + 0.12, z + 0.06], YEL]]),
  slime: () => [['s', [2.1, 0.22, 1.3], [0, 0.06, 0], 0x5fc43a], ['s', [1.3, 0.95, 0.95], [-0.1, 0.32, 0], 0x86e04a], ['s', [0.62, 0.5, 0.55], [0.68, 0.18, 0.12], 0x86e04a], ...[-1, 1].flatMap(x => [['s', [0.3, 0.34, 0.16], [-0.1 + x * 0.2, 0.52, 0.4], WHITE], ['s', [0.14, 0.18, 0.08], [-0.1 + x * 0.18, 0.51, 0.475], INK]]), ['s', [0.3, 0.08, 0.08], [-0.1, 0.26, 0.47], INK], ['s', [0.2, 0.2, 0.2], [-0.62, 0.62, 0.05], 0xb8f27a]],
  ghost: () => ghosty(0),
  cauldron: () => [['s', [1.9, 1.7, 1.8], [0, 0.95, 0], 0x3d3560], ['t', [0.74, 0.14, Math.PI * 2, 18], [0, 1.62, 0], 0x554a80, [Math.PI / 2, 0, 0]], ['c', [0.7, 0.7, 0.14, 16], [0, 1.76, 0], 0x86e04a], ...[[0.2, 1.86, 0.1, 0.42], [-0.28, 1.84, 0.12, 0.32], [0, 2.15, -0.1, 0.24], [0.42, 1.8, -0.25, 0.26]].map(([x, y, z, k]) => ['s', [k, k, k, 8], [x, y, z], 0xb8f27a]), ['s', [0.24, 0.62, 0.12], [0.62, 1.4, 0.55], 0x86e04a], ...[-0.55, 0.55].map(x => ['c', [0.1, 0.13, 0.4, 7], [x, 0.18, 0.4], 0x3d3560]), ...[-0.4, 0, 0.4].map((x, i) => ['k', [0.2, 0.55, 6], [x, 0.25, 0.5 - (i % 2) * 0.1], i % 2 ? YEL : ORG]), ...[-1, 1].map(x => ['t', [0.2, 0.05, Math.PI * 2, 10], [x * 0.95, 1.2, 0], YEL, [0, Math.PI / 2, 0]])],
  spook: () => [...ghosty(0.3), ['r', [1.5, 0.12, 0.8, 0.06], [0, 0.3, 0], RED], ...[-0.5, 0.5].map(x => ['c', [0.15, 0.15, 0.9, 10], [x, 0.15, 0], YEL, [Math.PI / 2, 0, 0]])],
  // and a third thing to jump
  flowerpots: () => [-0.65, 0, 0.65].flatMap((x, i) => [['c', [0.27, 0.2, 0.36, 10], [x, 0.18, 0], 0xd9703c], ['c', [0.3, 0.3, 0.09, 10], [x, 0.38, 0], 0xe98a52], ['s', [0.46, 0.4, 0.46, 8], [x, 0.55, 0], 0x55b548], ...[[-0.1, 0.12], [0.12, 0.05], [0, -0.1]].map(([a, b]) => ['s', [0.17, 0.15, 0.17, 6], [x + a, 0.72, b], [RED, YEL, PINK][i]])]),
  flamingo: () => [['t', [0.6, 0.24, Math.PI * 2, 18], [0, 0.26, 0], 0xff9ecb, [Math.PI / 2, 0, 0]], ...[-1, 1].map(x => ['s', [0.24, 0.4, 0.62, 8], [x * 0.78, 0.44, -0.05], 0xff7fb4, [0.4, 0, -x * 0.3]]), ['c', [0.1, 0.14, 0.6, 8], [-0.5, 0.66, 0.35], 0xff8fc0], ['t', [0.2, 0.1, Math.PI, 9], [-0.3, 0.95, 0.35], 0xff8fc0], ['s', [0.32, 0.3, 0.3, 9], [-0.08, 0.93, 0.35], 0xff8fc0], ['k', [0.1, 0.26, 7], [0.1, 0.82, 0.35], INK, [0, 0, -2.4]], ['s', [0.07, 0.08, 0.05, 6], [-0.03, 0.99, 0.5], INK]],
  watercan: () => [['c', [0.32, 0.38, 0.6, 12], [-0.1, 0.32, 0], TEAL], ['c', [0.26, 0.26, 0.06, 12], [-0.1, 0.63, 0], 0x0e8a74], ['c', [0.07, 0.1, 0.75, 7], [0.48, 0.48, 0], TEAL, [0, 0, -0.85]], ['c', [0.17, 0.1, 0.1, 9], [0.78, 0.74, 0], YEL, [0, 0, -0.85]], ['t', [0.26, 0.05, Math.PI * 1.1, 10], [-0.44, 0.36, 0], 0x0e8a74, [0, 0, Math.PI / 2 - 0.15]]],
  crayons: () => [[-0.3, 0.17, RED], [0, 0.17, BLUE], [0.3, 0.17, YEL], [-0.15, 0.43, GRN], [0.15, 0.43, PUR], [0, 0.69, ORG]].flatMap(([z, y, c]) => [['c', [0.145, 0.145, 1.5, 8], [-0.1, y, z], c, [0, 0, Math.PI / 2]], ['c', [0.15, 0.15, 0.9, 8], [-0.1, y, z], stripes(WHITE, c, 0.3), [0, 0, Math.PI / 2]], ['k', [0.12, 0.28, 8], [0.78, y, z], c, [0, 0, -Math.PI / 2]]]),
  tennis: () => [['r', [1.5, 0.42, 0.8, 0.1], [0, 0.21, 0], stripes(BLUE, 0x6aa8ff, 0.25)], ...[[-0.5, 0.1], [-0.15, -0.12], [0.2, 0.12], [0.52, -0.08], [0, 0.15]].map(([x, z], i) => ['s', [0.38, 0.38, 0.38, 9], [x, i === 4 ? 0.66 : 0.48, z], 0xd6f04a])],
  presents: () => [[-0.55, 0.5, PINK, YEL], [0.05, 0.62, TEAL, WHITE], [0.62, 0.46, ORG, PUR]].flatMap(([x, h, c, k]) => [['r', [0.5, h, 0.5, 0.05], [x, h / 2, 0], c], ['b', [0.12, h + 0.02, 0.53], [x, h / 2, 0], k], ['b', [0.53, h + 0.02, 0.12], [x, h / 2, 0], k], ['s', [0.22, 0.14, 0.12, 7], [x - 0.09, h + 0.06, 0], k, [0, 0, 0.5]], ['s', [0.22, 0.14, 0.12, 7], [x + 0.09, h + 0.06, 0], k, [0, 0, -0.5]]]),
  penguins: () => [-0.6, 0, 0.6].flatMap((x, i) => [['s', [0.42, 0.6, 0.42, 10], [x, 0.32, 0], INK], ['s', [0.3, 0.42, 0.2, 9], [x, 0.29, 0.14], 0xffffff], ['k', [0.06, 0.14, 5], [x, 0.35, 0.28], ORG, [Math.PI / 2, 0, 0]], ['s', [0.07, 0.09, 0.05, 6], [x - 0.08, 0.42, 0.225], INK], ['s', [0.07, 0.09, 0.05, 6], [x + 0.08, 0.42, 0.225], INK], ['c', [0.12, 0.19, 0.16, 8], [x, 0.66, 0], [RED, TEAL, YEL][i]], ['s', [0.1, 0.1, 0.1, 6], [x, 0.77, 0], 0xffffff], ['s', [0.36, 0.08, 0.3, 7], [x, 0.04, 0.1], ORG]]),
  marshmallows: () => [[-0.62, 0.32, 0], [0.02, 0.32, 0.05], [0.64, 0.32, 0], [-0.3, 0.72, 0]].flatMap(([x, y], i) => [['r', [0.52, 0.42, 0.5, 0.17], [x, y - 0.06, 0], i % 2 ? 0xffe3ee : 0xffffff], ['b', [0.3, 0.05, 0.3], [x, y + 0.14, 0], 0xd9a066]]).concat([['c', [0.035, 0.035, 2.1, 5], [0, 0.26, 0.05], WOOD2, [0, 0, Math.PI / 2]]]),
  hammock: () => [...posts(WOOD, 2.5), ...[-3, -2, -1, 0, 1, 2, 3].map(i => ['b', [0.32, 0.1, 0.9], [i * 0.3, 1.36 + i * i * 0.055, 0], i % 2 ? TEAL : WHITE, [0, 0, i * 0.17]]), ['c', [0.03, 0.03, 0.5, 4], [-1.0, 2.05, 0], WHITE, [0, 0, 0.2]], ['c', [0.03, 0.03, 0.5, 4], [1.0, 2.05, 0], WHITE, [0, 0, -0.2]], ['r', [0.6, 0.3, 0.6, 0.12], [-0.55, 1.65, 0], RED]],
  snowball: () => [['s', [2.0, 2.0, 2.0], [0, 0, 0], (x, y, z) => Math.sin(x * 5 + y * 3) * Math.sin(z * 5) > 0.35 ? 0xc3ddf6 : 0xffffff]],
  // the Moon Yard
  moonrocks: () => [['s', [1.0, 0.85, 0.9, 7], [-0.6, 0.36, 0], 0x6b5f9e], ['s', [0.8, 0.95, 0.8, 7], [0.15, 0.42, 0.05], 0x584d8a], ['s', [0.8, 0.6, 0.8, 7], [0.78, 0.26, 0], 0x7d72b0], ['s', [0.24, 0.1, 0.24, 7], [-0.55, 0.76, 0.12], 0x443a70], ['s', [0.2, 0.2, 0.1, 7], [0.2, 0.6, 0.42], 0x443a70]],
  rover: () => [['r', [1.5, 0.28, 0.95, 0.1], [0, 0.45, 0], WHITE], ['r', [0.7, 0.2, 0.7, 0.06], [-0.3, 0.66, 0], gold], ['b', [0.72, 0.05, 0.9], [0.42, 0.66, 0], 0x3d5bff], ['c', [0.03, 0.03, 0.34, 5], [-0.5, 0.85, 0], INK], ['r', [0.3, 0.2, 0.22, 0.05], [-0.5, 1.02, 0.03], WHITE], ['s', [0.14, 0.14, 0.1, 7], [-0.5, 1.02, 0.16], INK], ...[-0.55, 0, 0.55].flatMap(x => [-0.5, 0.5].map(z => ['c', [0.21, 0.21, 0.2, 9], [x, 0.21, z], INK, [Math.PI / 2, 0, 0]]))],
  peeker: () => [['t', [0.78, 0.24, Math.PI * 2, 14], [0, 0.12, 0], 0xb9b4d6, [Math.PI / 2, 0, 0]], ['c', [0.75, 0.75, 0.1, 14], [0, 0.08, 0], 0x4a4470], ['s', [0.85, 0.72, 0.72, 11], [0, 0.42, 0], 0x7be36a], ...[-1, 1].flatMap(x => [['s', [0.24, 0.3, 0.12, 7], [x * 0.18, 0.52, 0.32], INK], ['s', [0.08, 0.09, 0.05, 5], [x * 0.18 + 0.04, 0.58, 0.38], WHITE], ['c', [0.025, 0.025, 0.24, 5], [x * 0.2, 0.84, 0], 0x5cc251, [0, 0, -x * 0.4]], ['s', [0.13, 0.13, 0.13, 6], [x * 0.25, 0.96, 0], YEL]])],
  lasers: () => [...[-1, 1].flatMap(x => [['r', [0.3, 2.7, 0.4, 0.1], [x * 1.05, 1.35, 0], 0x5a6478], ['r', [0.36, 0.3, 0.46, 0.08], [x * 1.05, 2.75, 0], gold], ...[1.4, 1.85, 2.3].map(y => ['s', [0.22, 0.22, 0.3, 7], [x * 0.9, y, 0], WHITE])]), ...[1.4, 1.85, 2.3].map((y, i) => ['c', [0.06, 0.06, 1.8, 7], [0, y, 0], [PINK, 0xff5ab8, PINK][i], [0, 0, Math.PI / 2]])],
  solar: () => [...posts(0x8f98ad, 2.6), ['r', [2.3, 0.12, 0.16, 0.05], [0, 2.5, 0], WHITE], ...[-0.7, 0, 0.7].flatMap(x => [['b', [0.64, 1.0, 0.08], [x, 1.86, 0], 0x2f55d8], ['b', [0.6, 0.04, 0.1], [x, 1.62, 0], 0x9fc0ff], ['b', [0.6, 0.04, 0.1], [x, 1.86, 0], 0x9fc0ff], ['b', [0.6, 0.04, 0.1], [x, 2.1, 0], 0x9fc0ff], ['b', [0.04, 0.96, 0.1], [x, 1.86, 0], 0x9fc0ff]])],
  lander: () => [['c', [0.8, 0.95, 0.75, 8], [0, 1.05, 0], gold], ['c', [0.55, 0.75, 0.75, 8], [0, 1.8, 0], 0xdfe3ee], ['s', [0.5, 0.5, 0.2, 9], [0, 1.85, 0.6], 0x5ab8ff], ['c', [0.05, 0.05, 0.5, 5], [0.2, 2.4, 0], INK], ['s', [0.5, 0.2, 0.5, 9], [0.2, 2.65, 0], WHITE], ['k', [0.42, 0.4, 9], [0, 0.55, 0], 0x5a6478], ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([x, z]) => [['c', [0.05, 0.05, 1.2, 5], [x * 0.78, 0.6, z * 0.62], INK, [z * -0.35, 0, x * 0.4]], ['c', [0.22, 0.26, 0.1, 8], [x * 0.95, 0.06, z * 0.78], 0xdfe3ee]])],
  cardrocket: () => [['c', [0.62, 0.7, 1.5, 10], [0, 1.05, 0], 0xd2a56c], ['k', [0.66, 0.9, 10], [0, 2.25, 0], RED], ['c', [0.68, 0.68, 0.12, 10], [0, 1.78, 0], WHITE], ['c', [0.28, 0.28, 0.12, 12], [0, 1.35, 0.62], WHITE, [Math.PI / 2, 0, 0]], ['c', [0.2, 0.2, 0.14, 12], [0, 1.35, 0.64], 0x5ab8ff, [Math.PI / 2, 0, 0]], ['star', [0.2, 0.06], [0, 0.72, 0.68], YEL], ...[0, 1, 2].map(i => i * 2.094 + 1.047).map(a => ['b', [0.1, 0.8, 0.55], [Math.sin(a) * 0.85, 0.42, Math.cos(a) * 0.85], RED, [0, a, 0]]), ['k', [0.4, 0.4, 8], [0, 0.14, 0], ORG]],
  alien: () => [['s', [1.35, 1.5, 1.15], [0, 0.85, 0], 0x7be36a], ['s', [0.85, 0.95, 0.4], [0, 0.8, 0.42], 0xc4f7b2], ['s', [1.6, 1.25, 1.25], [0, 1.85, 0], 0x7be36a], ['s', [0.55, 0.62, 0.26, 10], [0, 1.95, 0.56], WHITE], ['s', [0.32, 0.38, 0.16, 9], [0, 1.95, 0.67], INK], ['s', [0.5, 0.12, 0.1, 8], [0, 1.5, 0.56], 0x3f8a3a], ...[-1, 1].flatMap(x => [['c', [0.04, 0.04, 0.45, 5], [x * 0.38, 2.55, 0], 0x5cc251, [0, 0, -x * 0.35]], ['s', [0.24, 0.24, 0.24, 7], [x * 0.47, 2.8, 0], PINK], ['s', [0.3, 0.9, 0.3], [x * 0.85, x > 0 ? 1.45 : 0.85, 0.1], 0x7be36a, [0, 0, x > 0 ? -0.7 : -0.4]], ['s', [0.55, 0.34, 0.75], [x * 0.36, 0.16, 0.15], 0x5cc251]])],
  // the Pirate Sandbox
  sandcastle: () => [['r', [1.9, 0.42, 0.95, 0.08], [0, 0.2, 0], SAND], ...[-0.75, 0, 0.75].flatMap((x, i) => [['c', [0.24, 0.32, i === 1 ? 0.62 : 0.46, 10], [x, i === 1 ? 0.62 : 0.52, 0], i === 1 ? SAND2 : SAND], ...[0, 1, 2, 3].map(q => ['b', [0.13, 0.13, 0.13], [x + Math.sin(q * 1.571 + 0.785) * 0.19, i === 1 ? 0.98 : 0.8, Math.cos(q * 1.571 + 0.785) * 0.19], SAND2])]), ['c', [0.02, 0.02, 0.4, 4], [0, 1.12, 0], INK], ['b', [0.26, 0.17, 0.03], [0.14, 1.24, 0], RED], ['r', [0.3, 0.32, 0.06, 0.02], [0, 0.18, 0.47], WOOD2], ['s', [0.24, 0.2, 0.1, 7], [-0.5, 0.2, 0.48], PINK], ['s', [0.24, 0.2, 0.1, 7], [0.5, 0.2, 0.48], TEAL]],
  treasure: () => [['s', [2.1, 0.34, 1.3, 12], [0, 0.06, 0], SAND2], ['r', [1.4, 0.5, 0.8, 0.06], [0, 0.34, 0], WOOD], ['b', [1.44, 0.09, 0.84], [0, 0.56, 0], gold], ...[-0.5, 0.5].map(x => ['b', [0.13, 0.5, 0.84], [x, 0.34, 0], gold]), ['s', [1.2, 0.42, 0.62, 10], [0, 0.62, 0.02], YEL], ...[[-0.3, 0.8, RED], [0.12, 0.84, TEAL], [0.42, 0.76, PINK]].map(([x, y, c]) => ['s', [0.22, 0.22, 0.22, 5], [x, y, 0.14], c]), ['r', [1.42, 0.16, 0.74, 0.07], [0, 0.92, -0.42], WOOD2, [-1.05, 0, 0]], ['r', [0.24, 0.26, 0.08, 0.03], [0, 0.42, 0.42], gold], ['s', [0.09, 0.12, 0.06, 6], [0, 0.42, 0.47], INK]],
  crab: () => [['s', [1.15, 0.62, 0.8, 12], [0, 0.42, 0], RED], ['s', [0.8, 0.26, 0.3, 9], [0, 0.28, 0.32], 0xffa394], ...[-1, 1].flatMap(x => [['c', [0.04, 0.04, 0.3, 5], [x * 0.2, 0.76, 0.16], RED], ['s', [0.22, 0.22, 0.2, 8], [x * 0.2, 0.93, 0.18], WHITE], ['s', [0.1, 0.12, 0.08, 6], [x * 0.2, 0.93, 0.28], INK], ['c', [0.07, 0.07, 0.4, 5], [x * 0.68, 0.5, 0.18], 0xe04850, [0, 0, x * -1]], ['s', [0.46, 0.36, 0.3, 9], [x * 0.9, 0.7, 0.22], RED], ['k', [0.1, 0.26, 5], [x * 0.8, 0.92, 0.22], RED, [0, 0, x * 0.3]], ['k', [0.09, 0.24, 5], [x * 1.02, 0.9, 0.22], RED, [0, 0, -x * 0.4]], ...[-0.2, 0.02, 0.24].map(z => ['c', [0.05, 0.03, 0.42, 5], [x * 0.62, 0.2, -z], 0xe04850, [0, 0, x * 0.7]])])],
  pirateflag: () => [...posts(WOOD, 2.6), ['c', [0.06, 0.06, 2.1, 6], [0, 2.52, 0], WOOD2, [0, 0, Math.PI / 2]], ['r', [1.8, 1.1, 0.06, 0.02], [0, 1.94, 0], INK], ...bunnyFlag(0, 1.78, 0.05, 1.7)],
  wheelarch: () => [...posts(WOOD2, 2.7), ['r', [2.3, 0.2, 0.3, 0.06], [0, 1.34, 0], WOOD], ['t', [0.5, 0.1, Math.PI * 2, 16], [0, 2.05, 0], WOOD], ['c', [0.17, 0.17, 0.16, 10], [0, 2.05, 0], gold, [Math.PI / 2, 0, 0]], ...[0, 1, 2, 3].map(i => ['c', [0.05, 0.05, 1.46, 5], [0, 2.05, 0], WOOD2, [0, 0, i * 0.785]]), ...[-0.8, 0.8].map(x => ['c', [0.07, 0.07, 1.1, 6], [x, 1.9, -0.05], 0xe8d2a0])],
  barrels: () => [...[[-0.52, 0, 0], [0.52, 0, 0], [0, 1.18, 0]].flatMap(([x, y], i) => barrelAt(x, y, 0, i === 2 ? 1.0 : 1.04)), ['s', [0.4, 0.4, 0.4, 8], [0, 2.42, 0], YEL], ['k', [0.1, 0.22, 5], [0, 2.68, 0], GRN]],
  cannon: () => [['b', [1.3, 0.5, 1.5], [0, 0.55, 0], WOOD], ['b', [1.5, 0.14, 1.6], [0, 0.82, 0], WOOD2], ...[-1, 1].flatMap(x => [-0.45, 0.45].flatMap(z => [['c', [0.36, 0.36, 0.18, 12], [x * 0.76, 0.36, z], INK, [0, 0, Math.PI / 2]], ['c', [0.14, 0.14, 0.22, 8], [x * 0.77, 0.36, z], gold, [0, 0, Math.PI / 2]]])), ['c', [0.46, 0.6, 1.9, 14], [0, 1.5, 0.15], 0x4a5068, [0.95, 0, 0]], ['t', [0.5, 0.12, Math.PI * 2, 14], [0, 2.02, 0.92], gold, [-0.62, 0, 0]], ['c', [0.34, 0.34, 0.1, 12], [0, 2.04, 0.95], 0x14101f, [0.95, 0, 0]], ['s', [0.8, 0.8, 0.8, 10], [0, 1.02, -0.72], 0x4a5068], ['c', [0.04, 0.04, 0.4, 4], [0, 1.6, -0.72], 0xe8d2a0], ['s', [0.24, 0.24, 0.24, 6], [0, 1.84, -0.72], ORG], ...[-0.62, 0.62].map(x => ['s', [0.42, 0.42, 0.42, 8], [x, 0.2, 0.95], INK])],
  parrot: () => [['c', [0.62, 0.7, 0.5, 12], [0, 0.25, 0], WOOD], ['c', [0.12, 0.12, 0.5, 6], [0, 0.6, 0], WOOD2], ['s', [1.3, 1.5, 1.15, 14], [0, 1.4, 0], RED], ['s', [0.8, 1.0, 0.4, 10], [0, 1.3, 0.42], YEL], ['s', [1.05, 0.95, 0.95, 13], [0, 2.3, 0.05], RED], ['k', [0.2, 0.46, 7], [0, 2.18, 0.62], ORG, [2.1, 0, 0]], ...[-1, 1].flatMap(x => [['s', [0.42, 0.46, 0.2, 9], [x * 0.24, 2.4, 0.42], WHITE], ['s', [0.34, 1.15, 0.8, 9], [x * 0.68, 1.4, -0.05], x > 0 ? BLUE : GRN, [0, 0, x * 0.12]], ['r', [0.26, 0.16, 0.34, 0.06], [x * 0.24, 0.74, 0.28], ORG]]), ['s', [0.17, 0.2, 0.1, 7], [-0.24, 2.4, 0.52], INK], ['s', [0.46, 0.44, 0.12, 9], [0.24, 2.4, 0.48], INK], ['r', [1.08, 0.12, 0.98, 0.04], [0, 2.58, 0.04], INK, [0, 0, -0.16]], ...[-0.18, 0, 0.18].map(x => ['k', [0.1, 0.42, 5], [x, 2.9, -0.1], [YEL, RED, BLUE][Math.round(x * 5.5) + 1], [-0.3, 0, -x * 1.6]])],
  // things that come at you
  barrelroll: () => [['c', [0.82, 0.82, 0.62, 14], [-0.62, 0, 0], WOOD, [0, 0, Math.PI / 2]], ['c', [0.82, 0.82, 0.62, 14], [0.62, 0, 0], WOOD, [0, 0, Math.PI / 2]], ['c', [0.98, 0.98, 0.64, 14], [0, 0, 0], (x, y, z) => Math.floor((Math.atan2(z, y) + 9.42) / 0.45) % 2 ? WOOD : 0xa86a34, [0, 0, Math.PI / 2]], ...[-0.86, -0.34, 0.34, 0.86].map(x => ['c', [Math.abs(x) > 0.5 ? 0.86 : 1.0, Math.abs(x) > 0.5 ? 0.86 : 1.0, 0.12, 14], [x, 0, 0], 0x5a6478, [0, 0, Math.PI / 2]]), ...[-1, 1].map(s => ['star', [0.42, 0.06], [s * 0.93, 0, 0], YEL, [0, Math.PI / 2, 0]])],
  saucer: () => [['s', [2.1, 0.62, 2.1, 14], [0, 0.95, 0], 0xb9c4e8], ['c', [1.06, 1.06, 0.12, 16], [0, 0.95, 0], PUR], ['s', [1.05, 1.1, 1.05], [0, 1.2, 0], 0xa8ecff], ['s', [0.66, 0.6, 0.56], [0, 1.35, 0.14], 0x7be36a], ...[-1, 1].map(x => ['s', [0.16, 0.2, 0.1, 6], [x * 0.14, 1.42, 0.42], INK]), ...Array.from({ length: 8 }, (_, i) => i * 0.785 + 0.39).map((a, i) => ['s', [0.2, 0.2, 0.2, 6], [Math.sin(a) * 1.02, 0.9, Math.cos(a) * 1.02], i % 2 ? YEL : PINK]), ['k', [0.75, 0.8, 10], [0, 0.4, 0], 0xfff0a8]],
  beachball: () => [['s', [2.0, 2.0, 2.0, 18], [0, 0, 0], (x, y, z) => { const a = Math.floor((Math.atan2(z, y) + 9.42) / (Math.PI / 3)) % 3; return Math.abs(x) > 0.9 ? WHITE : [RED, YEL, BLUE][a]; }]],
  windup: () => [['r', [1.5, 0.8, 2.0, 0.25], [0, 0.65, 0], TEAL], ['r', [1.2, 0.7, 1.0, 0.25], [0, 1.25, -0.1], YEL], ['s', [0.36, 0.36, 0.2], [-0.42, 0.75, 1.0], WHITE], ['s', [0.36, 0.36, 0.2], [0.42, 0.75, 1.0], WHITE], ['r', [0.9, 0.14, 0.1, 0.05], [0, 0.45, 1.0], INK], ...[-0.8, 0.8].flatMap(x => [-0.6, 0.65].map(z => ['c', [0.38, 0.38, 0.24, 12], [x, 0.38, z], INK, [0, 0, Math.PI / 2]])), ['c', [0.05, 0.05, 0.6, 6], [0, 1.85, -0.1], 0x8a8a96], ['t', [0.22, 0.08], [0, 2.3, -0.1], RED]],
  dog: () => [['r', [0.85, 0.8, 1.5, 0.34], [0, 0.95, -0.1], 0xd9a066], ['r', [0.86, 0.5, 0.6, 0.22], [0, 1.1, -0.5], 0x8a5230], ['r', [0.8, 0.76, 0.72, 0.28], [0, 1.65, 0.75], 0xd9a066], ['r', [0.46, 0.4, 0.46, 0.15], [0, 1.5, 1.2], WHITE], ['s', [0.2, 0.16, 0.16, 8], [0, 1.65, 1.42], INK], ['r', [0.2, 0.62, 0.34, 0.09], [-0.48, 1.7, 0.7], 0x8a5230, [0, 0, -0.2]], ['r', [0.2, 0.62, 0.34, 0.09], [0.48, 1.7, 0.7], 0x8a5230, [0, 0, 0.2]], ['s', [0.12, 0.16, 0.08, 8], [-0.2, 1.8, 1.1], INK], ['s', [0.12, 0.16, 0.08, 8], [0.2, 1.8, 1.1], INK], ['r', [0.2, 0.08, 0.34, 0.04], [0, 1.28, 1.34], PINK], ['t', [0.34, 0.08], [0, 1.3, 0.55], RED, [0.5, 0, 0]], ...[-0.27, 0.27].flatMap(x => [-0.6, 0.4].map(z => ['c', [0.13, 0.15, 0.6, 8], [x, 0.32, z], WHITE])), ['p', [0.09, 0.5], [0, 1.5, -0.95], 0xd9a066, [-0.6, 0, 0]]],
  pinata: () => [['r', [0.95, 0.9, 1.6, 0.2], [0, 1.15, 0], bands([RED, YEL, TEAL, PINK], 0.2)], ['r', [0.7, 0.9, 0.6, 0.18], [0, 1.95, 0.75], (x, y) => [PUR, YEL, TEAL, PINK][Math.floor((y + 9) / 0.2) % 4]], ['r', [0.5, 0.42, 0.6, 0.14], [0, 1.85, 1.2], YEL], ['k', [0.13, 0.5], [-0.22, 2.55, 0.65], PINK], ['k', [0.13, 0.5], [0.22, 2.55, 0.65], PINK], ...[-0.3, 0.3].flatMap(x => [-0.55, 0.55].map(z => ['c', [0.15, 0.18, 0.8, 8], [x, 0.42, z], (px, y) => [BLUE, PINK, YEL][Math.floor((y + 9) / 0.2) % 3]])), ['s', [0.12, 0.16, 0.08, 7], [-0.3, 2.1, 1.0], INK], ['s', [0.12, 0.16, 0.08, 7], [0.3, 2.1, 1.0], INK]],
};
// long things, in pieces 3 long with tops at 1.5, and a ramp to go with each
const LONG = {
  jetty: () => [...[-1, -0.33, 0.33, 1].map(z => ['b', [2.24, 0.16, 0.62], [0, 1.4, z * 1.12], Math.round(z * 3) % 2 ? WOOD : 0xc98a4f]), ...[-1, 1].flatMap(x => [['b', [0.18, 0.22, 2.98], [x * 0.86, 1.2, 0], WOOD2], ...[-1, 1].flatMap(z => [['c', [0.17, 0.19, 1.3, 8], [x * 0.92, 0.65, z * 1.1], WOOD2], ['t', [0.2, 0.05, Math.PI * 2, 8], [x * 0.92, 0.86, z * 1.1], 0xe8d2a0, [Math.PI / 2, 0, 0]]])]), ['b', [1.62, 1.2, 2.96], [0, 0.6, 0], bands([0x7a4b26, 0x8c5930], 0.3)]],
  table: () => [['r', [2.1, 0.16, 3.0, 0.05], [0, 1.42, 0], stripes(WOOD, 0xa86a34, 0.35)], ...[-1.0, 1.0].flatMap(z => [['b', [0.14, 1.5, 0.14], [-0.6, 0.7, z], WOOD2, [0, 0, 0.4]], ['b', [0.14, 1.5, 0.14], [0.6, 0.7, z], WOOD2, [0, 0, -0.4]], ['b', [2.0, 0.1, 0.12], [0, 0.72, z], WOOD2]]), ['b', [0.7, 0.03, 3.0], [0, 1.51, 0], stripes(RED, WHITE, 0.24)]],
  deck: () => [['r', [2.2, 0.2, 3.0, 0.04], [0, 1.4, 0], stripes(0xe0b27a, 0xc99a5f, 0.28)], ['b', [2.1, 1.3, 2.9], [0, 0.65, 0], stripes(0xb98650, 0xa87642, 0.28)], ['b', [2.24, 0.12, 3.0], [0, 1.2, 0], WHITE]],
  planter: () => [['b', [2.2, 1.3, 2.96], [0, 0.65, 0], bands([WOOD, 0xa86a34], 0.33)], ['b', [1.9, 0.2, 2.9], [0, 1.4, 0], 0x6b4226], ...[-1, 0, 1].flatMap(z => [-0.8, 0.8].map(x => ['s', [0.4, 0.3, 0.4, 7], [x, 1.5, z], 0x5cc251]))],
  train: () => [['r', [2.0, 1.0, 2.7, 0.12], [0, 0.95, 0], stripes(RED, 0xe54a50, 0.4)], ['r', [2.14, 0.14, 2.86, 0.05], [0, 1.43, 0], YEL], ...[-0.8, 0.8].flatMap(z => [-0.95, 0.95].map(x => ['c', [0.36, 0.36, 0.2, 14], [x, 0.36, z], BLUE, [0, 0, Math.PI / 2]])), ['b', [0.3, 0.2, 0.5], [0, 0.6, 1.4], INK], ['s', [0.5, 0.5, 0.06], [1.0, 1.0, 0], WHITE, [0, Math.PI / 2, 0]], ['s', [0.5, 0.5, 0.06], [-1.0, 1.0, 0], WHITE, [0, Math.PI / 2, 0]]],
  kennel: () => [['b', [2.1, 1.3, 2.96], [0, 0.65, 0], stripes(0x5b8def, 0x4b7bd8, 0.3)], ['r', [2.24, 0.18, 3.0, 0.05], [0, 1.41, 0], WHITE], ['s', [0.1, 1.0, 1.0, 9], [1.05, 0.6, 0], INK], ['s', [0.1, 1.0, 1.0, 9], [-1.05, 0.6, 0], INK]],
  buffet: () => [['r', [2.1, 1.35, 2.96, 0.05], [0, 0.68, 0], bands([PUR, 0x7f52e0], 0.37, 2)], ['r', [2.22, 0.14, 3.0, 0.05], [0, 1.43, 0], WHITE], ...[-1.1, 1.1].flatMap(x => [-1, 0, 1].map(z => ['s', [0.1, 0.5, 0.7, 8], [x, 1.2, z], YEL]))],
};
LONG.slipmat = () => [['b', [2.1, 0.06, 3.0], [0, 0.05, 0], 0x36a7ff], ...[-0.55, 0, 0.55].map(x => ['b', [0.14, 0.02, 3.0], [x, 0.09, 0], 0x8fd6ff]), ...[-1.05, 1.05].map(x => ['c', [0.13, 0.13, 3.0, 7], [x, 0.12, 0], YEL, [Math.PI / 2, 0, 0]]), ...[-1, 1].map(x => ['b', [0.72, 0.02, 0.2], [x * 0.25, 0.1, 0.1], WHITE, [0, x * -0.7, 0]])];
LONG.iceslide = () => [['b', [2.1, 0.06, 3.0], [0, 0.05, 0], 0x9fe3ff], ...[[-0.5, -0.8, 1.3], [0.35, 0.1, 1.7], [-0.2, 0.9, 1.0]].map(([x, z, l]) => ['b', [0.1, 0.02, l], [x, 0.09, z], 0xe8fbff, [0, 0.35, 0]]), ...[-1, 0, 1].flatMap(z => [-1.05, 1.05].map(x => ['s', [0.42, 0.34, 1.2, 7], [x, 0.08, z], 0xffffff]))];
LONG.snowwall = () => [['r', [2.1, 1.4, 2.96, 0.14], [0, 0.7, 0], bands([0xd6e8fb, 0xb9d6f2], 0.36)], ['r', [2.24, 0.22, 3.0, 0.1], [0, 1.4, 0], 0xffffff]];
LONG.cargo = () => [['b', [2.1, 1.3, 2.96], [0, 0.65, 0], bands([0xc9cfe2, 0xaab2cc], 0.44)], ['r', [2.24, 0.18, 3.0, 0.05], [0, 1.41, 0], WHITE], ...[-1, 1].flatMap(x => [['b', [0.06, 0.4, 2.98], [x * 1.05, 0.95, 0], ORG], ['b', [0.08, 0.7, 0.7], [x * 1.05, 0.6, 0], 0x3d5bff]])];
LONG.haybales = () => [['r', [2.1, 1.36, 2.92, 0.12], [0, 0.68, 0], bands([0xf0c04a, 0xe3ae38], 0.34)], ...[-0.75, 0.75].map(z => ['b', [2.16, 1.42, 0.12], [0, 0.69, z], RED]), ['r', [2.2, 0.14, 2.98, 0.05], [0, 1.4, 0], 0xf8d66a]];
LONG.biglog = () => [['c', [0.95, 0.95, 3.0, 14], [0, 0.55, 0], (x, y, z) => Math.floor((Math.atan2(y - 0.55, x) + 9.42) / 0.28) % 2 ? WOOD2 : 0x7d4a22, [Math.PI / 2, 0, 0]], ['c', [0.8, 0.8, 3.04, 14], [0, 0.55, 0], 0xf0cf9a, [Math.PI / 2, 0, 0]], ['b', [1.5, 0.1, 3.0], [0, 1.46, 0], 0x6fbf4a]];
const ramp = (a, b) => [['b', [2.0, 0.16, 3.36], [0, 0.72, 0], stripes(a, b, 0.4), [0.4636, 0, 0]], ['b', [0.14, 1.3, 0.14], [-0.85, 0.65, -1.3], a], ['b', [0.14, 1.3, 0.14], [0.85, 0.65, -1.3], a], ...[-0.9, -0.2, 0.5, 1.15].map(z => ['b', [1.8, 0.06, 0.12], [0, 0.86 - z * 0.5, z], WHITE, [0.4636, 0, 0]])];

// a trampoline: bounce off it
const tramp = () => [['t', [0.98, 0.11, Math.PI * 2, 18], [0, 0.48, 0], (x, y, z) => Math.floor((Math.atan2(z, x) + 9.42) / (Math.PI / 6)) % 2 ? BLUE : YEL, [Math.PI / 2, 0, 0]], ['c', [0.92, 0.92, 0.05, 18], [0, 0.47, 0], 0x2f2550], ['c', [0.3, 0.3, 0.06, 5], [0, 0.48, 0], WHITE], ...[0.8, 2.36, 3.93, 5.5].map(a => ['c', [0.06, 0.06, 0.46, 5], [Math.cos(a) * 0.95, 0.23, Math.sin(a) * 0.95], 0xb8bed0])];

// the scenery along the sides
const SIDE = {
  snowpine: () => [['c', [0.2, 0.26, 0.8, 6], [0, 0.4, 0], WOOD2], ...[[1.5, 1.5, 1.3], [1.15, 1.35, 2.2], [0.75, 1.2, 3.0]].flatMap(([w, h, y]) => [['k', [w, h, 8], [0, y, 0], 0x2f8f7a], ['k', [w * 0.72, h * 0.72, 8], [0, y + h * 0.17, 0], 0xffffff]])],
  drift: () => [['s', [2.4, 0.8, 1.6], [0, 0.1, 0], 0xeaf5ff], ['s', [1.4, 0.8, 1.2], [0.8, 0.15, 0.3], 0xcfe5fc]],
  sidefire: () => [...P.campfire(), ['c', [0.2, 0.2, 1.6, 8], [-1.5, 0.22, 0], WOOD2, [Math.PI / 2, 0, 0]], ['c', [0.2, 0.2, 1.6, 8], [1.5, 0.22, 0], WOOD2, [Math.PI / 2, 0, 0]]],
  house: () => [['r', [7, 5, 6, 0.08], [0, 2.5, 0], WHITE], ['b', [4.9, 0.3, 7], [-1.95, 6.1, 0], 0x8a4a5a, [0, 0, 0.7]], ['b', [4.9, 0.3, 7], [1.95, 6.1, 0], 0x7a3f50, [0, 0, -0.7]], ['b', [5, 2.4, 5.8], [0, 5.2, 0], WHITE].slice(0, 4), ['r', [1.2, 1.4, 0.2, 0.05], [-2, 3.4, 3.02], 0x4a6a8a], ['r', [1.2, 1.4, 0.2, 0.05], [2, 3.4, 3.02], 0x4a6a8a], ['r', [1.5, 1.6, 0.16, 0.05], [-2, 3.4, 2.98], 0xffffff], ['r', [1.5, 1.6, 0.16, 0.05], [2, 3.4, 2.98], 0xffffff], ['r', [1.4, 2.5, 0.2, 0.05], [0, 1.25, 3.02], 0x8a5230], ...[-1.7, 1.7].flatMap(z => [['r', [0.2, 1.4, 1.2, 0.05], [3.52, 3.3, z], 0x4a6a8a], ['r', [0.16, 1.7, 1.5, 0.05], [3.48, 3.3, z], 0xffffff], ['r', [0.2, 1.4, 1.2, 0.05], [-3.52, 3.3, z], 0x4a6a8a], ['r', [0.16, 1.7, 1.5, 0.05], [-3.48, 3.3, z], 0xffffff]]), ['b', [0.8, 2, 0.8], [2, 7, -1], 0xb5604a]],
  tree: () => [['c', [0.28, 0.42, 2.2, 8], [0, 1.1, 0], WOOD2], ['s', [3.2, 2.8, 3.2, 10], [0, 3.4, 0], 0x4aa840], ['s', [2.2, 2.0, 2.2, 9], [0.9, 4.3, 0.4], 0x5cc251], ['s', [2.0, 1.8, 2.0, 9], [-1.0, 4.0, -0.3], 0x3f9a3a]],
  poplar: () => [['c', [0.22, 0.3, 1.4, 7], [0, 0.7, 0], WOOD2], ['s', [1.9, 5.2, 1.9, 10], [0, 3.6, 0], 0x3f9a3a], ['s', [1.3, 3.4, 1.3, 9], [0.2, 4.0, 0.3], 0x55b548]],
  bush: () => [['s', [1.6, 1.2, 1.4, 9], [0, 0.5, 0], 0x4aa840], ['s', [1.1, 0.9, 1.1, 8], [0.7, 0.4, 0.3], 0x5cc251], ...[[0.2, 1.0, 0.5], [-0.5, 0.7, 0.5], [0.8, 0.8, 0.6]].map(a => ['s', [0.24, 0.24, 0.24, 6], a, WHITE])],
  flowers: () => [[-0.6, 0.2, RED], [0, -0.2, YEL], [0.6, 0.15, PINK], [0.2, 0.5, PUR], [-0.3, 0.55, WHITE]].flatMap(([x, z, c]) => [['c', [0.03, 0.04, 0.5, 5], [x, 0.25, z], GRN], ['s', [0.34, 0.2, 0.34, 7], [x, 0.55, z], c], ['s', [0.14, 0.2, 0.14, 6], [x, 0.6, z], YEL]]),
  rail: () => [0, 1, 2, 3, 4].map(i => ['y', [0.5, 1.12, 0.1], [0, 0, -1.6 + i * 0.8], WHITE, [0, Math.PI / 2, 0]]).concat([['b', [0.08, 0.14, 4], [0.06, 0.35, 0], 0xe6d8c0], ['b', [0.08, 0.14, 4], [0.06, 0.75, 0], 0xe6d8c0]]),
  cloud: () => [['s', [5, 2, 2.4, 10], [0, 0, 0], 0xffffff], ['s', [3, 2.2, 2.2, 10], [-1, 0.8, 0], 0xffffff], ['s', [2.6, 1.8, 2, 10], [1.4, 0.6, 0], 0xffffff]],
  // the Pirate Sandbox's
  palm: () => [...[0, 1, 2, 3, 4].map(i => ['c', [0.2 - i * 0.018, 0.25 - i * 0.018, 1.0, 7], [i * i * 0.075, 0.45 + i * 0.92, 0], i % 2 ? 0xb98a56 : 0xa87848, [0, 0, -0.14 * i]]), ...[0, 1, 2, 3, 4, 5, 6].flatMap(i => { const a = i * 0.898; return [['s', [2.1, 0.2, 0.62, 7], [1.35 + Math.cos(a) * 0.95, 4.72, Math.sin(a) * 0.95], i % 2 ? 0x3fae58 : 0x56c26a, [0, -a, -0.28]], ['s', [1.1, 0.18, 0.46, 6], [1.35 + Math.cos(a) * 2.0, 4.2, Math.sin(a) * 2.0], i % 2 ? 0x37a050 : 0x4db862, [0, -a, -0.85]]]; }), ...[0, 1, 2].map(i => ['s', [0.42, 0.42, 0.42, 7], [1.3 + Math.cos(i * 2.1) * 0.34, 4.4, Math.sin(i * 2.1) * 0.34], WOOD2])],
  sandpile: () => [['s', [2.6, 1.2, 2.0, 10], [0, 0.1, 0], SAND], ['s', [1.5, 0.9, 1.3, 9], [0.95, 0.05, 0.4], SAND2], ['c', [0.32, 0.24, 0.5, 10], [-1.25, 0.25, 0.9], BLUE], ['t', [0.32, 0.03, Math.PI, 8], [-1.25, 0.5, 0.9], WHITE], ['c', [0.05, 0.05, 1.0, 5], [0.2, 0.95, 0.35], YEL, [0, 0, -0.35]], ['r', [0.4, 0.46, 0.08, 0.03], [0.02, 0.5, 0.42], RED, [0, 0, -0.35]]],
  galleon: () => { const H = bands([WOOD, 0xa86a34], 0.5); return [['s', [8.6, 0.9, 5.4, 14], [0, 0.05, 0], 0x4fc3dd], ['b', [5.6, 1.9, 2.8], [0, 1.4, 0], H], ['b', [1.9, 3.1, 3.0], [-3.1, 2.0, 0], H], ['b', [2.2, 0.24, 3.3], [-3.1, 3.6, 0], RED], ['b', [5.8, 0.24, 3.0], [0.1, 2.4, 0], RED], ['k', [1.55, 2.6, 4], [3.5, 1.5, 0], WOOD, [0, 0.785, -1.35]], ['c', [0.09, 0.14, 2.6, 6], [4.9, 2.7, 0], WOOD2, [0, 0, -1.05]], ...[-3.7, -2.5].map(x => ['r', [0.6, 0.7, 0.16, 0.05], [x, 2.6, 1.5], 0xffe08a]), ...[-1.6, 0, 1.6].flatMap(x => [['c', [0.36, 0.36, 0.14, 12], [x, 1.5, 1.4], gold, [Math.PI / 2, 0, 0]], ['c', [0.26, 0.26, 0.2, 12], [x, 1.5, 1.42], INK, [Math.PI / 2, 0, 0]]]),
    ['c', [0.14, 0.2, 7.4, 8], [0.3, 5.6, 0], WOOD2], ['c', [0.09, 0.09, 4.8, 6], [0.3, 7.7, 0.1], WOOD2, [0, 0, 1.571]], ['c', [0.09, 0.09, 5.2, 6], [0.3, 4.2, 0.1], WOOD2, [0, 0, 1.571]], ['r', [4.6, 3.3, 0.5, 0.24], [0.3, 5.95, 0.3], bands([WHITE, WHITE, 0xff8a8f], 0.55, 0)], ...bunnyFlag(0.3, 5.8, 0.6, 2.4, INK, WHITE), ['c', [0.62, 0.5, 0.8, 9], [0.3, 8.7, 0], WOOD], ['b', [1.3, 0.8, 0.06], [0.95, 9.8, 0], INK], ['c', [0.05, 0.05, 1.6, 5], [0.3, 9.6, 0], WOOD2]]; },
  // the Moon Yard's
  crater: () => [['t', [1.0, 0.26, Math.PI * 2, 14], [0, 0.02, 0], 0xa59dca, [Math.PI / 2, 0, 0]], ['c', [1.0, 1.0, 0.04, 14], [0, 0.03, 0], 0x5a5482], ['s', [0.6, 0.5, 0.6, 7], [1.3, 0.12, 0.5], 0xb9b4d6]],
  crystal: () => [[0, 0, 1.7, 0.3, 0], [-0.45, 0.1, 1.1, 0.22, 0.35], [0.45, 0, 1.25, 0.24, -0.3], [0.1, 0.4, 0.8, 0.2, 0.05]].flatMap(([x, z, h, w, a], i) => [['c', [w, w * 0.8, h, 6], [x, h / 2, z], i % 2 ? 0x7fe6ff : 0xb99aff, [0, 0, a]], ['k', [w, w * 1.6, 6], [x - Math.sin(a) * (h / 2 + w * 0.75), h / 2 + Math.cos(a) * (h / 2 + w * 0.75), z], i % 2 ? 0xb8f3ff : 0xd8c6ff, [0, 0, a]]]),
  satdish: () => [['c', [0.7, 0.9, 0.4, 10], [0, 0.2, 0], 0x7a7f96], ['c', [0.14, 0.2, 2.2, 7], [0, 1.4, 0], WHITE], ['s', [3.2, 3.2, 0.9], [0, 3.1, 0.2], WHITE, [-0.5, 0, 0]], ['s', [2.8, 2.8, 0.7], [0, 3.2, 0.36], 0xaab2cc, [-0.5, 0, 0]], ['c', [0.05, 0.05, 1.3, 5], [0, 3.5, 0.95], INK, [1.07, 0, 0]], ['s', [0.36, 0.36, 0.36, 7], [0, 3.8, 1.5], RED]],
  dome: () => [['s', [7.4, 7.6, 7.4, 14], [0, 0.4, 0], 0xe4e8f6], ['t', [3.7, 0.24, Math.PI * 2, 20], [0, 0.35, 0], ORG, [Math.PI / 2, 0, 0]], ['r', [1.8, 2.4, 1.8, 0.3], [0, 1.2, 3.5], 0xc9cfe2], ['r', [1.1, 1.8, 0.2, 0.05], [0, 1.0, 4.36], 0x4a4f66], ...[-0.8, 0.8].map(a => ['s', [1.3, 1.3, 0.5, 10], [Math.sin(a) * 3.2, 2.2, Math.cos(a) * 3.2], 0x1a2f66, [0, a, 0]]), ['c', [0.07, 0.07, 1.6, 5], [0, 4.9, 0], INK], ['s', [0.4, 0.4, 0.4, 7], [0, 5.7, 0], RED]],
  // the yards' own big scenery
  waterslide: () => [['c', [0.2, 0.2, 5, 8], [-0.9, 2.5, -2], WHITE], ['c', [0.2, 0.2, 5, 8], [0.9, 2.5, -2], WHITE], ['r', [2.2, 0.3, 2.2, 0.1], [0, 5, -2], RED], ['r', [1.7, 0.3, 6.4, 0.12], [0, 2.7, 1.4], BLUE, [0.85, 0, 0]], ['c', [2.6, 2.6, 0.5, 20], [0, 0.25, 4.4], 0x58c7ee], ['t', [2.6, 0.3, Math.PI * 2, 20], [0, 0.4, 4.4], WHITE, [Math.PI / 2, 0, 0]]],
  corn: () => [-1.2, -0.4, 0.4, 1.2].flatMap((x, i) => [['c', [0.08, 0.1, 2.6, 6], [x, 1.3, (i % 2) * 0.5], GRN], ['s', [0.4, 1.0, 0.4, 7], [x + 0.12, 1.9, (i % 2) * 0.5 + 0.15], YEL], ['k', [0.14, 1.2, 5], [x - 0.3, 1.5, (i % 2) * 0.5], 0x5cc251, [0, 0, 0.7]], ['k', [0.14, 1.2, 5], [x + 0.3, 1.2, (i % 2) * 0.5], 0x4aa840, [0, 0, -0.7]]]),
  playset: () => [['c', [0.14, 0.14, 4.2, 7], [-1.6, 2, 0], ORG, [0.25, 0, 0]], ['c', [0.14, 0.14, 4.2, 7], [1.6, 2, 0], ORG, [0.25, 0, 0]], ['c', [0.14, 0.14, 4.2, 7], [-1.6, 2, 1], ORG, [-0.25, 0, 0]], ['c', [0.14, 0.14, 4.2, 7], [1.6, 2, 1], ORG, [-0.25, 0, 0]], ['c', [0.12, 0.12, 3.6, 8], [0, 4, 0.5], BLUE, [0, 0, Math.PI / 2]], ['r', [0.9, 0.12, 0.4, 0.05], [0, 1.1, 0.5], RED], ['c', [0.03, 0.03, 2.9, 4], [-0.4, 2.55, 0.5], INK], ['c', [0.03, 0.03, 2.9, 4], [0.4, 2.55, 0.5], INK]],
  bigbone: () => [['c', [0.35, 0.35, 3.4, 10], [0, 2.2, 0], WHITE, [0, 0, 1.1]], ['s', [1, 1, 0.8], [-1.6, 1.8, 0], WHITE], ['s', [1, 1, 0.8], [-1.3, 1.1, 0], WHITE], ['s', [1, 1, 0.8], [1.6, 2.6, 0], WHITE], ['s', [1, 1, 0.8], [1.3, 3.3, 0], WHITE], ['c', [1.4, 1.6, 0.5, 14], [0, 0.25, 0], RED]],
  lampposts: () => [['c', [0.1, 0.14, 4, 8], [0, 2, 0], INK], ['s', [1.0, 1.0, 1.0], [0, 4.2, 0], YEL], ['s', [0.7, 0.7, 0.7], [0.9, 3.3, 0], RED], ['s', [0.7, 0.7, 0.7], [-0.9, 3.3, 0], TEAL], ['c', [0.04, 0.04, 1.8, 5], [0, 3.7, 0], INK, [0, 0, Math.PI / 2]]],
};
// one big landmark for each yard, tall enough to spot from the fence before (front is +z)
const roofs = (w, h, d, y, a, b) => { const l = Math.hypot(w / 2, h) + 0.4, t = Math.atan2(h, w / 2); return [['b', [l, 0.3, d], [-w / 4, y + h / 2, 0], a, [0, 0, t]], ['b', [l, 0.3, d], [w / 4, y + h / 2, 0], b, [0, 0, -t]]]; };
const HERO = {
  launchpad: () => [['c', [2.6, 3, 0.8, 12], [0, 0.4, 0], 0x7a7f96], ['c', [2.7, 2.7, 0.1, 12], [0, 0.82, 0], YEL], ['c', [1.15, 1.3, 5.2, 14], [0, 4.2, 0], bands([WHITE, WHITE, RED], 0.95)], ['k', [1.15, 2.3, 14], [0, 7.95, 0], RED], ['s', [0.3, 0.3, 0.3, 7], [0, 9.1, 0], YEL], ['c', [0.55, 0.55, 0.2, 14], [0, 5.2, 1.18], gold, [Math.PI / 2, 0, 0]], ['c', [0.42, 0.42, 0.24, 14], [0, 5.2, 1.2], 0x5ab8ff, [Math.PI / 2, 0, 0]], ['k', [1.0, 1.1, 10], [0, 1.3, 0], 0x4a4f66],
    ...[0, 1, 2].map(i => i * 2.094 + 1.047).map(a => ['b', [0.22, 2.4, 1.5], [Math.sin(a) * 1.7, 2.1, Math.cos(a) * 1.7], RED, [0.25, a, 0]]), ...[0, 1, 2, 3, 4, 5].flatMap(i => [['b', [0.9, 0.12, 0.9], [-2.7, 1.4 + i * 1.15, -0.6], ORG], ['b', [0.12, 1.5, 0.12], [-2.7, 1.9 + i * 1.15, -0.2], ORG, [0, 0, i % 2 ? 0.6 : -0.6]]]), ...[[-3.1, -1], [-2.3, -1], [-3.1, -0.2], [-2.3, -0.2]].map(([x, z]) => ['c', [0.08, 0.08, 7.4, 5], [x, 4.1, z], ORG]), ['b', [1.6, 0.16, 0.5], [-1.7, 5.6, -0.6], ORG]],
  treehouse: () => [['c', [0.8, 1.2, 4.6, 9], [0, 2.3, 0], WOOD2], ['c', [0.3, 0.4, 2.6, 7], [-1.5, 4.0, -0.4], WOOD2, [0, 0, 0.9]], ['s', [4.6, 3.6, 4.4], [-2.4, 6.6, -1.2], 0x4aa840], ['s', [4.4, 3.4, 4.2], [2.6, 6.9, -1.4], 0x3f9a3a], ['s', [4.4, 3.4, 4], [0, 8.8, -1.4], 0x5cc251],
    ['r', [4.4, 0.3, 3.8, 0.1], [0, 4.6, 0.8], WOOD], ['b', [3, 2.4, 2.4], [0, 5.9, 0.7], stripes(0xe8b06a, 0xd99a54, 0.5)], ...roofs(3.6, 1.3, 3.2, 7.1, RED, 0xe0484f), ['r', [1, 1.5, 0.2, 0.05], [-0.7, 5.5, 1.92], WOOD2], ['r', [0.9, 0.9, 0.2, 0.05], [0.8, 6.1, 1.92], 0x8fd8ff], ...[0, 1, 2, 3, 4, 5].map(i => ['b', [1, 0.13, 0.16], [-0.7, 0.5 + i * 0.75, 1.95 + (5 - i) * 0.09], YEL]), ...[-1, 1].map(x => ['b', [0.13, 4.8, 0.13], [-0.7 + x * 0.5, 2.3, 2.15], WOOD, [-0.12, 0, 0]])],
  flume: () => [...[[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]].map(([x, z]) => ['c', [0.2, 0.2, 7.4, 7], [x, 3.7, z], WHITE]), ['r', [4.2, 0.35, 4.2, 0.1], [0, 7.2, 0], RED], ['k', [2.9, 2, 8], [0, 9.6, 0], (x, y, z) => Math.floor((Math.atan2(z, x) + 9.43) / 0.7854) % 2 ? YEL : WHITE], ['c', [0.1, 0.1, 2, 6], [0, 8, 0], WHITE],
    ...Array.from({ length: 22 }, (_, i) => { const a = i * 0.52 + 0.4, y = 6.9 - i * 0.29; return ['r', [1.7, 0.5, 1.9, 0.2], [Math.sin(a) * 2.8, y, Math.cos(a) * 2.8], i % 2 ? 0x3d8bff : 0x5aa9ff, [0.16, a + 1.57, 0]]; }), ['c', [3.6, 3.6, 0.6, 20], [-1.5, 0.25, 2.8], WHITE], ['c', [3.3, 3.3, 0.1, 20], [-1.5, 0.56, 2.8], 0x8fe3ff]],
  barn: () => [['b', [5.6, 4, 6], [0, 2, 0], stripes(0xd8443f, 0xc93a37, 0.7)], ['b', [4.1, 2.2, 5.8], [0, 4.7, 0], 0xd8443f], ...[-1, 1].flatMap(x => [['b', [2.2, 0.3, 6.6], [x * 2.45, 4.9, 0], 0x6a4a5a, [0, 0, -x * 1.05]], ['b', [2.5, 0.3, 6.6], [x * 1.05, 6.3, 0], 0x7d5868, [0, 0, -x * 0.42]], ['b', [0.22, 3.2, 0.2], [x * 1.35, 1.5, 3.05], WHITE]]),
    ['b', [2.9, 0.24, 0.2], [0, 3.1, 3.05], WHITE], ...[-0.8, 0.8].map(a => ['b', [0.2, 3.7, 0.16], [0, 1.5, 3.05], WHITE, [0, 0, a]]), ['b', [1.3, 1.2, 0.2], [0, 4.8, 2.95], WHITE], ['b', [0.9, 0.85, 0.24], [0, 4.8, 2.97], INK], ['c', [1.3, 1.3, 7, 14], [4.4, 3.5, -0.6], bands([0xdfe8ee, 0xc6d3dc], 0.9)], ['s', [2.6, 2.2, 2.6], [4.4, 7, -0.6], 0x8fa9ba]],
  fort: () => { const B = (x, y, z, c, m, q = 0) => [['r', [2.3, 2.3, 2.3, 0.22], [x, y, z], c, [0, q, 0]], ['r', [1.7, 1.7, 2.36, 0.12], [x, y, z], WHITE, [0, q, 0]], ['c', [0.55, 0.55, 2.5, 14], [x, y, z], m, [Math.PI / 2, 0, q]]];
    return [...B(-2.5, 1.15, 0, RED, YEL, 0.1), ...B(0, 1.15, 0, BLUE, RED, -0.08), ...B(2.5, 1.15, 0, GRN, BLUE, 0.06), ...B(-1.2, 3.45, 0, YEL, GRN, -0.12), ...B(1.3, 3.45, 0, PUR, ORG, 0.1), ...B(0, 5.75, 0, ORG, PUR, 0.2), ['k', [1.5, 2, 4], [0, 7.9, 0], RED, [0, 0.98, 0]],
      ['s', [2.3, 2.5, 2.0], [4.7, 1.5, 1.2], 0xb97745], ['s', [1.9, 1.7, 1.7], [4.7, 3.3, 1.3], 0xc98a56], ['s', [0.9, 0.7, 0.6], [4.7, 3.05, 2.1], 0xf0d0a0], ['s', [0.3, 0.24, 0.2], [4.7, 3.25, 2.4], INK], ...[-1, 1].flatMap(x => [['s', [0.7, 0.7, 0.4], [4.7 + x * 0.75, 4.05, 1.2], 0xb97745], ['s', [0.2, 0.24, 0.14], [4.7 + x * 0.36, 3.6, 2.05], INK], ['s', [0.85, 0.85, 1.4], [4.7 + x * 0.8, 0.45, 2.1], 0xb97745], ['s', [0.7, 0.7, 0.3], [4.7 + x * 0.8, 0.5, 2.8], 0xf0d0a0], ['s', [0.7, 1.4, 0.7], [4.7 + x * 1.2, 1.9, 1.5], 0xb97745, [0, 0, x * 0.5]]])]; },
  topdog: () => { const H = 0x4aa840, h2 = 0x5cc251, d = 0x3a8a34; return [['r', [5, 0.9, 4.6, 0.2], [0, 0.45, 0], 0xd9c7a6], ['s', [3.4, 4.2, 3.2], [0, 2.8, -0.4], H], ['s', [2.4, 2.6, 1.4], [0, 2.9, 0.8], h2], ['s', [2.9, 2.6, 2.6], [0, 6.0, 0.2], h2], ['s', [1.6, 1.2, 1.7], [0, 5.6, 1.6], H], ['s', [0.7, 0.55, 0.5], [0, 6.0, 2.4], INK], ['t', [1.15, 0.22], [0, 4.7, 0.2], RED, [Math.PI / 2, 0, 0]], ['c', [0.45, 0.45, 0.16, 12], [0, 4.2, 1.5], YEL, [1.35, 0, 0]],
    ...[-1, 1].flatMap(x => [['s', [0.9, 2.3, 1.3], [x * 1.45, 5.7, 0], d, [0, 0, x * 0.25]], ['s', [0.4, 0.46, 0.3], [x * 0.62, 6.45, 1.32], INK], ['s', [1.1, 2.8, 1.1], [x * 0.85, 1.9, 1.2], h2], ['s', [1.2, 0.8, 1.5], [x * 0.95, 1.1, 1.7], H], ['s', [1.8, 1.8, 2.4], [x * 1.4, 1.6, -0.2], d]]), ['s', [0.8, 2.2, 0.8], [1.5, 2.6, -1.8], h2, [0, 0, -0.8]]]; },
  chalet: () => [['b', [5.6, 3.4, 5], [0, 1.7, 0], bands([0xa8683a, 0x935a2b], 0.45)], ['b', [3.4, 1.7, 4.8], [0, 4.1, 0], 0xa8683a], ...[-1, 1].flatMap(x => [['r', [4.9, 0.7, 6.4, 0.3], [x * 1.75, 5.0, 0], WHITE, [0, 0, -x * 0.72]], ['r', [1.2, 1.2, 0.2, 0.05], [x * 1.7, 2.1, 2.52], 0xffe08a], ['b', [1.5, 0.2, 0.3], [x * 1.7, 1.4, 2.6], WHITE], ...[0, 1, 2].map(i => ['k', [0.13, 0.7, 5], [x * (1.4 + i * 1), 5.6 - i * 0.9 - 0.8, 3.1], 0xbfe6ff, [Math.PI, 0, 0]])]),
    ['r', [1.3, 2.3, 0.2, 0.05], [0, 1.15, 2.55], RED], ['t', [0.36, 0.11], [0, 1.6, 2.72], GRN], ['b', [0.9, 2.6, 0.9], [1.6, 6.2, -1], 0x8f8398], ['r', [1.2, 0.4, 1.2, 0.15], [1.6, 7.6, -1], WHITE], ['s', [8, 1, 7], [0, 0, 0.4], 0xeaf5ff]],
  camper: () => [['r', [6.4, 3.4, 3, 0.9], [0, 2.5, 0], (x, y) => y > 2.4 ? WHITE : TEAL], ['r', [1.5, 1.1, 0.2, 0.05], [-1.9, 3.0, 1.5], 0x8fd8ff], ['r', [1.5, 1.1, 0.2, 0.05], [1.9, 3.0, 1.5], 0x8fd8ff], ['r', [1.2, 2.5, 0.2, 0.05], [0, 2.1, 1.5], YEL], ['b', [0.2, 0.2, 0.2], [0.4, 2, 1.65], INK], ...[-1.5, 1.5].flatMap(x => [['c', [0.7, 0.7, 0.4, 14], [x, 0.7, 1.35], INK, [Math.PI / 2, 0, 0]], ['c', [0.35, 0.35, 0.46, 10], [x, 0.7, 1.36], WHITE, [Math.PI / 2, 0, 0]]]),
    ['b', [6, 0.12, 2.6], [0, 4.2, 2.7], stripes(RED, WHITE, 0.75), [0.2, 0, 0]], ...[-2.8, 2.8].map(x => ['c', [0.07, 0.07, 3.9, 6], [x, 1.95, 3.9], WHITE]), ['c', [0.1, 0.1, 1.5, 6], [3.8, 0.9, 0], INK, [0, 0, 1.57]], ...pineAt(-4.6, -1.4, 1.5), ...pineAt(4.8, -1.8, 1.8)],
  manor: () => { const W = 0x7a62b0, R2 = 0x3d2a63, win = (x, y, z = 2.05) => [['r', [1.0, 1.5, 0.16, 0.05], [x, y, z - 0.03], INK], ['r', [0.72, 1.2, 0.2, 0.05], [x, y, z], 0xffd35a]]; return [['b', [5.2, 4.6, 4], [0, 2.3, 0], bands([W, 0x6d56a2], 0.55)], ['b', [2.6, 3.4, 3.4], [-1.2, 6.2, -0.1], bands([W, 0x6d56a2], 0.55), [0, 0, 0.06]], ['k', [2.5, 3.2, 4], [-1.3, 9.4, -0.1], R2, [0, 0.785, 0.08]], ['k', [2.3, 2.4, 4], [1.6, 5.8, 0], R2, [0, 0.785, -0.05]],
    ['c', [0.9, 1, 6.6, 8], [3.1, 3.3, 0.6], W], ['k', [1.45, 2.8, 8], [3.1, 8, 0.6], R2], ...win(-1.6, 2.6), ...win(1.2, 2.6), ...win(-1.3, 6.4, 1.66), ['r', [1.2, 2.2, 0.2, 0.05], [-0.2, 1.1, 2.03], 0x3a2418], ['s', [0.18, 0.18, 0.14], [0.2, 1.1, 2.16], YEL], ['r', [0.5, 0.9, 0.2, 0.05], [3.1, 5.2, 1.5], 0xffd35a], ['c', [0.05, 0.05, 1.2, 5], [-1.42, 11.4, -0.1], INK], ['s', [2.0, 1.6, 1.9, 12], [-3.6, 0.7, 2.4], (x) => Math.floor((x + 10) / 0.32) % 2 ? 0xff8a2a : 0xf07a1a], ['c', [0.12, 0.16, 0.5, 6], [-3.6, 1.6, 2.4], GRN]]; },
  bouncy: () => [['r', [6.8, 1.1, 5.4, 0.5], [0, 0.55, 0], RED], ['r', [5.8, 0.4, 4.4, 0.2], [0, 1.15, 0.2], YEL], ...[[-2.8, 2], [2.8, 2], [-2.8, -2], [2.8, -2]].flatMap(([x, z], i) => [['c', [0.75, 0.8, 4.6, 10], [x, 2.8, z], bands([PUR, 0xffd35a], 0.8)], ['s', [1.8, 0.8, 1.8], [x, 5.1, z], WHITE], ['k', [1.05, 1.9, 10], [x, 6.2, z], [PINK, TEAL, TEAL, PINK][i]], ['s', [0.4, 0.4, 0.4], [x, 7.2, z], YEL]]),
    ['r', [4.6, 2.9, 0.8, 0.35], [0, 2.4, -2], BLUE], ...[-1, 1].map(x => ['r', [0.8, 2, 3.2, 0.35], [x * 2.8, 2, 0], TEAL]), ['t', [2.5, 0.42, Math.PI], [0, 3.8, 2], ORG], ['star', [0.8, 0.3], [0, 6.35, 1.9], YEL],
    ...[[-4.6, 5.4, RED], [-5.2, 6.3, BLUE], [-4.1, 6.6, YEL], [4.7, 5.8, TEAL], [5.2, 6.8, PINK], [4.2, 6.9, PUR]].flatMap(([x, y, c]) => [['s', [1.1, 1.3, 1.1], [x, y, 1.6], c], ['c', [0.03, 0.03, y - 0.8, 3], [x * 0.98, (y - 0.4) / 2, 1.6], WHITE]])],
};
const pineAt = (x, z, q) => [['c', [0.2 * q, 0.26 * q, 0.8 * q, 6], [x, 0.4 * q, z], WOOD2], ...[[1.4, 1.5, 1.3], [1.1, 1.35, 2.1], [0.72, 1.2, 2.9]].map(([w, h, y], i) => ['k', [w * q, h * q, 8], [x, y * q, z], i % 2 ? 0x2f8f5a : 0x37a066])];
export const YARD_HERO = { lawn: 'treehouse', pool: 'flume', veggie: 'barn', toys: 'fort', dogs: 'topdog', snow: 'chalet', camp: 'camper', spooky: 'manor', party: 'bouncy', moon: 'launchpad', pirate: 'galleon' };
export const YARD_LOOK = {
  lawn: { a: 0x7ed957, b: 0x6cc948, side: 0x5fb845, side2: ['bush', 'flowers'], big: ['picnic', 'playset'], rail: 0xffffff },
  pool: { a: 0x8fe3ee, b: 0x74d3e4, side: 0x6cc06a, side2: ['flowers', 'bush'], big: ['waterslide', 'fountain'], rail: 0xbfeaff, tile: 1 },
  veggie: { a: 0xa9713f, b: 0x97612f, side: 0x7bb04a, side2: ['corn', 'bush'], big: ['crates'], rail: 0xe8c690 },
  toys: { a: 0xffdc8a, b: 0xffcf6b, side: 0x86c95a, side2: ['flowers', 'bush'], big: ['playset'], rail: 0xffb3d1 },
  dogs: { a: 0xc9b06a, b: 0xb99f58, side: 0x8fae4a, side2: ['bush', 'bush'], big: ['bigbone'], rail: 0xc98a56 },
  snow: { a: 0xe2f1ff, b: 0xbfdaf8, side: 0xcfe5fc, side2: ['drift', 'snowpine'], big: ['snowpine', 'snowman'], rail: 0xffffff, dash: 'rgba(70,120,190,.45)' },
  camp: { a: 0x8fbf5a, b: 0x7fae4c, side: 0x4f9440, side2: ['bush', 'sidefire'], big: ['pinesS', 'tent', 'sidefire'], rail: 0xb9793f },
  spooky: { a: 0xe0a05a, b: 0xcf8d48, side: 0x8a9440, side2: ['jackS', 'bareTree'], big: ['autumn', 'lamp', 'jackS'], rail: 0x7a5aa8, dash: 'rgba(90,40,90,.5)' },
  moon: { a: 0xb7b0d8, b: 0xa59dca, side: 0x7d76a6, side2: ['crater', 'crystal'], big: ['crystal', 'crater', 'satdish'], rail: 0x9fc4ff, dash: 'rgba(255,240,150,.75)' },
  pirate: { a: 0xf4dba0, b: 0xe9c987, side: 0x7cc06a, side2: ['sandpile', 'flowers'], big: ['palm', 'sandpile', 'palm'], rail: 0xb9793f, dash: 'rgba(120,70,30,.5)' },
  party: { a: 0xb49aff, b: 0x9f82f5, side: 0x5f9a5a, side2: ['flowers', 'bush'], big: ['lampposts', 'lamp', 'picnic'], rail: 0xffd76a },
};

const cap = () => [['c', [0.36, 0.46, 0.13, 12], [0, 0, 0.03], (x, y, z) => z > 0.05 ? YEL : 0xe09a10, [Math.PI / 2, 0, 0]], ['c', [0.46, 0.36, 0.13, 12], [0, 0, -0.06], (x, y, z) => z < -0.08 ? YEL : 0xe09a10, [Math.PI / 2, 0, 0]], ['star', [0.27, 0.28], [0, 0, 0], WHITE]]; // a bottle cap with a star on it
// a party balloon, white so each can be tinted
const balloon = () => [['s', [1.15, 1.35, 1.15, 14], [0, 0, 0], WHITE], ['k', [0.13, 0.2, 7], [0, -0.74, 0], WHITE], ['c', [0.02, 0.02, 0.9, 4], [0, -1.2, 0], WHITE], ['s', [0.2, 0.32, 0.06, 7], [-0.3, 0.3, 0.42], 0xffffff, [0, -0.5, 0.4]]];
// a ring of stars to fly through on a Big Hop
const hoop = () => [['t', [1.3, 0.13, Math.PI * 2, 22], [0, 0, 0], YEL], ['t', [1.3, 0.05, Math.PI * 2, 22], [0, 0, 0.12], WHITE], ...[0, 1, 2, 3, 4, 5].map(i => i * 1.0472 + 0.5236).map((a, i) => ['star', [0.36, 0.2], [Math.cos(a) * 1.36, Math.sin(a) * 1.36, 0.02], i % 2 ? RED : TEAL])];
const jam = () => [['c', [0.42, 0.42, 0.7, 14], [0, 0, 0], 0xd6304a], ['c', [0.46, 0.46, 0.2, 14], [0, 0.44, 0], stripes(WHITE, RED, 0.18)], ['r', [0.6, 0.36, 0.5, 0.05], [0, 0, 0.2], WHITE], ['s', [0.24, 0.24, 0.1, 8], [0, 0, 0.46], RED]];
const bubble = () => [['c', [0.3, 0.36, 0.6, 12], [0, -0.1, 0], BLUE], ['c', [0.12, 0.12, 0.2, 8], [0, 0.28, 0], WHITE], ['t', [0.26, 0.06], [0, 0.6, 0], PINK], ['s', [0.3, 0.3, 0.05], [0, 0.6, 0], 0xcff4ff]];
const soda = () => [['c', [0.27, 0.3, 0.72, 12], [0, -0.08, 0], GRN], ['c', [0.3, 0.3, 0.3, 12], [0, -0.06, 0], WHITE], ['star', [0.2, 0.64], [0, -0.06, 0], RED], ['c', [0.1, 0.25, 0.22, 10], [0, 0.38, 0], GRN], ['c', [0.12, 0.12, 0.1, 8], [0, 0.53, 0], RED], ...[[0, 0.72, 0, 0.2], [0.14, 0.84, 0.05, 0.15], [-0.12, 0.9, 0, 0.17]].map(([x, y, z, k]) => ['s', [k, k, k, 6], [x, y, z], 0xffffff])];
const springs = () => [-0.27, 0.27].flatMap(x => [['r', [0.34, 0.36, 0.42, 0.12], [x, 0.3, 0], PUR], ['r', [0.36, 0.24, 0.62, 0.11], [x, 0.16, 0.08], PUR], ['b', [0.38, 0.07, 0.64], [x, 0.03, 0.08], WHITE], ...[0, 1, 2].map(i => ['t', [0.15, 0.04, Math.PI * 2, 9], [x, -0.08 - i * 0.13, 0.05], YEL, [Math.PI / 2, 0.16, 0]])]);
// k is its size; the tail streams out to one side, clear of the runner's face
const kiteAt = (y, k) => [...[[0, 0.3, RED], [0.3, 0, YEL], [0, -0.3, RED], [-0.3, 0, YEL]].map(([x, d, c]) => ['b', [0.425 * k, 0.425 * k, 0.07], [x * k, y + d * k, 0], c, [0, 0, Math.PI / 4]]), ['r', [0.07, 1.24 * k, 0.1, 0.02], [0, y, 0], WHITE], ['r', [1.24 * k, 0.07, 0.1, 0.02], [0, y, 0], WHITE], ...[[0.22, 0.72, BLUE], [0.5, 0.86, GRN], [0.8, 0.82, BLUE]].map(([x, d, c], i) => ['r', [0.24 * k, 0.12 * k, 0.07, 0.03], [x * k, y - d * k, 0.03], c, [0, 0, i % 2 ? 0.5 : -0.4]])];
const kite = () => kiteAt(0.15, 1), kiteHeld = () => [...kiteAt(3.95, 1.45), ...[-0.32, 0.32].map(x => ['r', [0.035, 0.75, 0.035, 0.01], [x * 0.55, 2.85, 0], WHITE, [0, 0, x * 0.9]]), ['r', [0.95, 0.1, 0.1, 0.04], [0, 2.5, 0], WOOD]];
const picket = () => [-0.96, -0.48, 0, 0.48, 0.96].flatMap(x => [['y', [0.42, 2.04, 0.14], [x, 0, 0], WHITE]]).concat([['b', [2.4, 0.2, 0.12], [0, 0.5, 0.12], 0xe6d8c0], ['b', [2.4, 0.2, 0.12], [0, 1.35, 0.12], 0xe6d8c0]]);
const post = () => [['r', [0.34, 4.0, 0.34, 0.08], [0, 2.0, -0.1], WOOD], ['s', [0.44, 0.44, 0.44], [0, 4.1, -0.1], RED]];

// little garden birds, white so each can be tinted: one sitting on the fence (facing you), one with its wings out
const birdy = wings => [['s', [0.4, 0.38, 0.5, 9], [0, 0.2, 0], WHITE], ['s', [0.32, 0.3, 0.3, 9], [0, 0.44, 0.14], WHITE], ['k', [0.06, 0.16, 5], [0, 0.42, 0.34], ORG, [Math.PI / 2, 0, 0]], ...[-1, 1].map(x => ['s', [0.06, 0.07, 0.05, 5], [x * 0.1, 0.49, 0.26], INK]), ['b', [0.2, 0.05, 0.3], [0, 0.22, -0.32], WHITE, [0.3, 0, 0]],
  ...[-1, 1].map(x => wings ? ['s', [0.72, 0.07, 0.3, 8], [x * 0.44, 0.44, -0.02], WHITE, [0, 0, x * 0.55]] : ['s', [0.1, 0.24, 0.36, 7], [x * 0.2, 0.2, -0.05], 0xe9dcc6])];

// Digby the mole, half out of his hole: miner's hat, pink nose, and a sack of caps on his back
const digby = () => { const F = 0x7a5a48; return [...[0, 1, 2, 3, 4, 5, 6, 7].map(k => ['s', [0.8, 0.5 + (k % 3) * 0.12, 0.8, 7], [Math.cos(k * 0.785) * 0.85, 0.08, Math.sin(k * 0.785) * 0.7], k % 2 ? 0x6b4226 : 0x82543a]), ['s', [1.15, 1.7, 1.0, 14], [0, 0.85, 0], F],
  ['s', [0.95, 1.0, 0.8, 12], [0, 1.0, 0.55], 0xd9b27c], ['c', [0.14, 0.24, 0.24, 9], [0, 1.6, 0.62], 0xc99a5f], ['c', [0.2, 0.2, 0.06, 10], [0.12, 1.72, 0.6], gold, [0.5, 0, 0.3]], ['c', [0.2, 0.2, 0.06, 10], [-0.14, 1.7, 0.66], gold, [1.1, 0, -0.4]], ['star', [0.24, 0.06], [0, 1.02, 0.94], gold],
  ['s', [0.6, 0.42, 0.5, 9], [0, 1.18, -0.5], 0xe9c9b0], ['s', [0.24, 0.2, 0.2, 8], [0, 1.26, -0.76], PINK], ...[-1, 1].flatMap(x => [['s', [0.15, 0.19, 0.12, 7], [x * 0.24, 1.42, -0.42], INK], ['s', [0.42, 0.26, 0.3, 8], [x * 0.7, 0.72, -0.2], 0xe9a08c]]),
  ['s', [1.05, 0.66, 1.0, 12], [0, 1.72, 0], YEL], ['c', [0.6, 0.62, 0.07, 14], [0, 1.66, -0.06], 0xe0a81e], ['c', [0.15, 0.15, 0.14, 10], [0, 1.86, -0.52], WHITE, [Math.PI / 2, 0, 0]]]; };

// CC0 models packed by tools/fence-kit.py (see CREDITS.txt)
function kit(...list) { // [name, x, y, z, turn, size]
  const uv = [], pos = [], nor = [], col = [], idx = [], un = (s, T) => new T(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer), m = new THREE.Matrix4(); let base = 0;
  for (const [name, x = 0, y = 0, z = 0, ry = 0, size = 1] of list) {
    const k = KIT[name], p = un(k.p, Int16Array), n = un(k.n, Int8Array), c = un(k.c, Uint8Array), t = un(k.i, Uint16Array); m.makeRotationY(ry);
    for (let i = 0; i < p.length; i += 3) { V.set(p[i], p[i + 1], p[i + 2]).multiplyScalar(k.k * size).applyMatrix4(m); pos.push(V.x + x, V.y + y, V.z + z); V.set(n[i], n[i + 1], n[i + 2]).normalize().applyMatrix4(m); nor.push(V.x, V.y, V.z); uv.push(...squares(...pos.slice(-3), V.x, V.y, V.z)); C.setRGB(c[i] / 255, c[i + 1] / 255, c[i + 2] / 255, THREE.SRGBColorSpace); col.push(C.r, C.g, C.b); }
    for (const i of t) idx.push(base + i); base += p.length / 3;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}
const FROM_KIT = {
  pumpkin: [['giantPumpkin']], burger: [['burger']], jacks: [['jack', -0.72, 0, 0.05, 0.3, 0.48], ['jack', 0.02, 0, -0.05, -0.1, 0.58], ['jack', 0.75, 0, 0.05, -0.35, 0.46]], bigjack: [['jack', 0, 0, 0, 0, 1.42]], // in the lanes
  shopA: [['shopA']], shopB: [['shopB']], shopD: [['shopD']], garage: [['garage']], pines: [['pines']], pinesTall: [['pinesTall']], wagon: [['wagon']], // behind the houses
  jackS: [['jack', 0, 0, 0, 0.2, 0.75], ['jack', 1.0, 0, 0.4, -0.4, 0.5]], bareTree: [['bareTree']], autumn: [['autumn']],
  pinesS: [['pines', 0, 0, 0, 0, 0.42]], fountain: [['fountain']], lamp: [['lamp']], crates: [['crateCarrots', 0, 0, 0, 0.3], ['giantPumpkin', 1.3, 0, 0.5, 1, 0.4], ['giantPumpkin', 1.1, 0, -0.4, 2, 0.3]], picnic: [['roundTable'], ['burger', 0, 0.87, 0, 0, 0.3], ['chair', -1.7, 0, 0.1, Math.PI / 2], ['chair', 1.7, 0, -0.1, -Math.PI / 2]], // in the yards
};
export const SCENERY = [...Object.keys(HERO), 'snowpine', 'drift', 'sidefire', 'snowman', 'tent', 'house', 'tree', 'poplar', 'bush', 'flowers', 'rail', 'waterslide', 'corn', 'playset', 'bigbone', 'lampposts', 'crater', 'crystal', 'satdish', 'dome', 'palm', 'sandpile', 'galleon', ...Object.keys(FROM_KIT).slice(4)];

// blocky: the scenery that matches the block runners. Without it, the older round pieces (?scenery=round)
export function makePools(scene, blocky) {
  const out = {};
  for (const [k, f] of Object.entries(P)) out[k] = new Pool(scene, () => build(f()), 24, k === 'candlerow' ? matFlame : UNDER.test(k) ? matThin : mat);
  for (const [k, f] of Object.entries(LONG)) out[k] = new Pool(scene, () => build(f()), 40);
  out.tramp = new Pool(scene, () => build(tramp()), 8);
  out.ramp = new Pool(scene, () => build(ramp(WOOD, 0xd2955a)), 10);
  for (const [k, f] of Object.entries(HERO)) out[k] = new Pool(scene, () => build(f(), { top: 4 }), 4);
  for (const [k, f] of Object.entries(SIDE)) out[k] = new Pool(scene, () => build(f(), { top: k === 'house' ? 5 : 3 }), k === 'rail' ? 120 : 40, k === 'house' ? matPane : k === 'lampposts' ? matBulb : SWAYS.test(k) ? matSway : mat, k !== 'rail' && k !== 'cloud');
  for (const [k, l] of Object.entries(FROM_KIT)) out[k] = new Pool(scene, () => kit(...l), 16, /jack/.test(k) ? matFlame : SWAYS.test(k) ? matSway : mat);
  out.cap = new Pool(scene, () => build(cap(), { ao: 1 }), 260, matSpin, false);
  out.jam = new Pool(scene, () => build(jam(), { ao: 1 }), 6, matSpin, false); out.bubble = new Pool(scene, () => build(bubble(), { ao: 1 }), 6, matSpin, false);
  out.soda = new Pool(scene, () => build(soda(), { ao: 1 }), 6, matSpin, false); out.springs = new Pool(scene, () => build(springs(), { ao: 1 }), 6, matSpin, false);
  out.kite = new Pool(scene, () => build(kite(), { ao: 1 }), 6, matSpin, false); out.kiteHeld = new Pool(scene, () => build(kiteHeld(), { ao: 1 }), 6);
  out.balloon = new Pool(scene, () => build(balloon(), { ao: 0.86, floor: -0.7 }), 40, mat, false);
  out.hoop = new Pool(scene, () => build(hoop(), { ao: 1 }), 12, mat, false);
  out.digby = new Pool(scene, () => build(digby(), { top: 0.6 }), 2);
  out.bird = new Pool(scene, () => build(birdy(false), { top: 0.5 }), 24); out.birdFly = new Pool(scene, () => build(birdy(true), { top: 0.5 }), 24, mat, false);
  out.picket = new Pool(scene, () => build(picket()), 60); out.post = new Pool(scene, () => build(post()), 16);
  if (blocky) {
    for (const [k, f] of Object.entries(BLOCKS)) { out[k].make = () => build(f(), { grain: true, top: HERO[k] ? 4 : k === 'house' ? 5 : /^bird/.test(k) ? 0.5 : SIDE[k] || FROM_KIT[k] ? 3 : 1.4 }); out[k].mesh.material = grainy(out[k].mesh.material); }
    for (const k of ['shopA', 'shopB', 'shopD', 'garage']) out[k].mesh.material = grainy(out[k].mesh.material); // square already, so they only need the paint
  }
  return out;
}

// ---------- the runners: six backyard critters (our own), seen mostly from behind ----------
export const PATTERNS = ['Stripes', 'Dots', 'Checks', 'Zigzag', 'Bars', 'Diamonds'];
const inPattern = [(u, v) => (u + v) % 3 === 0, (u, v) => u % 2 === 1 && v % 2 === 1, (u, v) => (u + v) % 2 === 0, (u, v) => (v + (u % 4 < 2 ? u % 4 : 4 - u % 4)) % 3 === 0, (u) => u % 2 === 0, (u, v) => Math.abs(u - 3) + Math.abs(v - 3) === 2 || (u === 3 && v === 3)];
export const RUNNERS = [
  { name: 'Biscuit', loves: ['veggie', 'veggies'], kind: 'Hare', icon: '🐰', color: '#ff5a5f', fur: 0xe2b27c, belly: 0xfff0d6, p: 0 },
  { name: 'Pogo', loves: ['pool', 'pools'], kind: 'Frog', icon: '🐸', color: '#3d8bff', fur: 0x6cc93f, belly: 0xf3f7a6, p: 1 },
  { name: 'Maple', loves: ['camp', 'camping'], kind: 'Fox', icon: '🦊', color: '#1fc7a9', fur: 0xf07a2a, belly: 0xfff0e0, p: 2 },
  { name: 'Nugget', loves: ['lawn', 'lawns'], kind: 'Hen', icon: '🐔', color: '#ffc83d', fur: 0xfff3e0, belly: 0xffffff, p: 3 },
  { name: 'Pockets', loves: ['party', 'parties'], kind: 'Raccoon', icon: '🦝', color: '#9a6bff', fur: 0x8d93a6, belly: 0xdfe3ee, p: 4 },
  { name: 'Thistle', loves: ['spooky', 'spooky'], kind: 'Hedgehog', icon: '🦔', color: '#ff8fc0', fur: 0xd9a878, belly: 0xffe6c8, p: 5 },
  { name: 'Puddles', loves: ['toys', 'toys'], kind: 'Duck', icon: '🦆', color: '#b6e34a', fur: 0x3f8f6a, belly: 0xe9ded0, p: 2, cost: 300 },
  { name: 'Clover', loves: ['dogs', 'dogs'], kind: 'Goat', icon: '🐐', color: '#ff9a3d', fur: 0xf2ece0, belly: 0xffffff, p: 0, cost: 700 },
  { name: 'Mochi', loves: ['snow', 'snow'], kind: 'Panda', icon: '🐼', color: '#58d0ff', fur: 0xfafafa, belly: 0xffffff, p: 1, cost: 1200 },
  { name: 'Rumble', loves: ['camp', 'camping'], kind: 'Dino', icon: '🦖', color: '#a8324a', fur: 0x45b5b0, belly: 0xf6efc4, p: 4, cost: 2000 },
  { name: 'Twinkle', loves: ['party', 'parties'], kind: 'Unicorn', icon: '🦄', color: '#e03ec8', fur: 0xfffaf5, belly: 0xffffff, p: 2, cost: 3000 },
];
function critter(i) {
  const R = RUNNERS[i], F = R.fur, B = R.belly, D = C.set(F).multiplyScalar(0.72).getHex(), col = new THREE.Color(R.color).getHex(), K = R.kind;
  const limb = K === 'Panda' ? INK : K === 'Hen' || K === 'Duck' ? ORG : K === 'Raccoon' ? 0x565c70 : F, hand = K === 'Hen' ? 0xffe0b8 : K === 'Duck' ? 0x2f6f52 : limb;
  const body = [['S', [0.86, 0.92, 0.74], [0, 0.42, 0], F], ['S', [0.62, 0.7, 0.3], [0, 0.4, -0.27], B], ['t', [0.3, 0.1, Math.PI * 2, 14], [0, 0.8, 0], col, [Math.PI / 2, 0, 0]]];
  // the cape: the player's colour with the player's pattern, on the back where everyone can see it
  const pat = inPattern[R.p], cells = 7, cw = 0.72 / cells;
  for (let u = 0; u < cells; u++) for (let v = 0; v < cells - 1; v++) { const wide = 0.62 + v * 0.045, x = (u - 3) * cw * wide * 1.25, y = 0.82 - v * cw * 0.8, a = x * 0.9; body.push(['b', [cw * wide * 1.3, cw * 0.92, 0.05], [x, y, 0.36 + v * 0.03 - x * x * 0.5], pat(u, v) ? 0xffffff : col, [-0.22, a, 0]]); }
  const head = [['S', [0.84, 0.76, 0.76], [0, 0.34, 0], F], ...(K === 'Raccoon' || K === 'Panda' ? [] : [-1, 1].map(x => ['s', [0.15, 0.1, 0.06, 7], [x * 0.29, 0.25, -0.24], 0xff9d9d, [0, x * 0.85, 0]]))];
  const eye = (x, y, z, s = 0.13) => { head.push(['s', [s, s * 1.3, s, 8], [x, y, z], INK], ['s', [s * 0.4, s * 0.4, s * 0.4, 6], [x + 0.02, y + 0.04, z - 0.05], 0xffffff]); };
  if (K !== 'Frog') { eye(-0.2, 0.42, -0.34); eye(0.2, 0.42, -0.34); }
  let tail = null;
  if (K === 'Hare') { head.push(['s', [0.2, 0.8, 0.14, 10], [-0.2, 0.98, 0.04], F, [0.15, 0, 0.18]], ['s', [0.2, 0.8, 0.14, 10], [0.2, 0.98, 0.04], F, [0.15, 0, -0.18]], ['s', [0.1, 0.56, 0.05, 8], [-0.2, 0.98, -0.04], PINK, [0.15, 0, 0.18]], ['s', [0.1, 0.56, 0.05, 8], [0.2, 0.98, -0.04], PINK, [0.15, 0, -0.18]], ['s', [0.4, 0.26, 0.24, 9], [0, 0.22, -0.32], B], ['s', [0.1, 0.08, 0.08, 6], [0, 0.3, -0.44], PINK]); tail = [['s', [0.36, 0.36, 0.34, 10], [0, 0, 0.1], 0xffffff]]; }
  if (K === 'Frog') { for (const x of [-0.25, 0.25]) head.push(['s', [0.32, 0.34, 0.32, 10], [x, 0.7, -0.05], F], ['s', [0.24, 0.26, 0.12, 9], [x, 0.72, -0.19], 0xffffff], ['s', [0.12, 0.15, 0.08, 7], [x, 0.72, -0.25], INK]); head.push(['S', [0.62, 0.28, 0.3], [0, 0.2, -0.25], B], ['t', [0.2, 0.018, 2.4, 10], [0, 0.31, -0.375], INK, [0.35, 0, Math.PI + 0.37]]); for (const [x, y] of [[-0.2, 0.5], [0.15, 0.38], [0.26, 0.6]]) head.push(['s', [0.16, 0.16, 0.06, 7], [x, y, 0.35], D]); }
  if (K === 'Fox') { head.push(['k', [0.2, 0.42, 6], [-0.27, 0.76, 0.02], F, [0, 0, 0.2]], ['k', [0.2, 0.42, 6], [0.27, 0.76, 0.02], F, [0, 0, -0.2]], ['k', [0.1, 0.2, 5], [-0.3, 0.92, 0.02], INK, [0, 0, 0.2]], ['k', [0.1, 0.2, 5], [0.3, 0.92, 0.02], INK, [0, 0, -0.2]], ['k', [0.22, 0.42, 9], [0, 0.24, -0.46], B, [-Math.PI / 2, 0, 0]], ['s', [0.12, 0.1, 0.1, 7], [0, 0.26, -0.67], INK]); tail = [['s', [0.4, 0.4, 0.8, 10], [0, 0.1, 0.36], F, [-0.5, 0, 0]], ['s', [0.32, 0.32, 0.4, 9], [0, 0.32, 0.72], 0xffffff, [-0.5, 0, 0]]]; }
  if (K === 'Hen') { head.push(['s', [0.14, 0.26, 0.26, 8], [0, 0.78, -0.12], RED], ['s', [0.14, 0.32, 0.28, 8], [0, 0.8, 0.06], RED], ['s', [0.12, 0.22, 0.24, 8], [0, 0.72, 0.22], RED], ['k', [0.14, 0.3, 6], [0, 0.32, -0.48], ORG, [-Math.PI / 2, 0, 0]], ['s', [0.12, 0.22, 0.1, 7], [0, 0.13, -0.4], RED]); tail = [['s', [0.14, 0.6, 0.34, 8], [0, 0.18, 0.16], F, [0.5, 0, 0]], ['s', [0.14, 0.52, 0.3, 8], [-0.15, 0.14, 0.14], B, [0.5, 0, 0.35]], ['s', [0.14, 0.52, 0.3, 8], [0.15, 0.14, 0.14], B, [0.5, 0, -0.35]]]; }
  if (K === 'Raccoon') { head.push(['s', [0.26, 0.28, 0.14, 9], [-0.3, 0.7, 0], F], ['s', [0.26, 0.28, 0.14, 9], [0.3, 0.7, 0], F], ['s', [0.14, 0.16, 0.08, 7], [-0.3, 0.7, -0.06], INK], ['s', [0.14, 0.16, 0.08, 7], [0.3, 0.7, -0.06], INK], ['S', [0.78, 0.25, 0.3], [0, 0.42, -0.25], 0x3a3f52], ['s', [0.34, 0.24, 0.3, 9], [0, 0.22, -0.34], 0xffffff], ['s', [0.1, 0.08, 0.08, 6], [0, 0.28, -0.5], INK]); tail = [0, 1, 2, 3, 4].map(k => ['s', [0.34 - k * 0.03, 0.34 - k * 0.03, 0.24, 9], [0, 0.04 + k * 0.1, 0.12 + k * 0.17], k % 2 ? 0x3a3f52 : F]); }
  if (K === 'Hedgehog') { for (let k = 0; k < 26; k++) { const a = (k * 2.4) % 6.283, q = 0.1 + (k / 26) * 0.9, up = 1 - q; const x = Math.cos(a) * 0.36 * Math.sqrt(1 - up * up * 0.6), y = 0.34 + up * 0.36 + Math.sin(a) * 0.2 * q, z = 0.12 + Math.abs(Math.sin(a * 1.7)) * 0.24; head.push(['k', [0.1, 0.34, 5], [x, y + 0.05, z], k % 2 ? 0x6b4630 : 0x8a5c3e, [0.95, 0, -x * 1.8]]); } head.push(['S', [0.86, 0.72, 0.5], [0, 0.4, 0.16], 0x6b4630], ['k', [0.17, 0.3, 8], [0, 0.26, -0.46], F, [-Math.PI / 2, 0, 0]], ['s', [0.13, 0.12, 0.12, 7], [0, 0.27, -0.62], INK], ['s', [0.2, 0.2, 0.1, 8], [-0.33, 0.62, -0.16], F], ['s', [0.2, 0.2, 0.1, 8], [0.33, 0.62, -0.16], F]); }
  if (K === 'Duck') { head.push(['S', [0.46, 0.13, 0.46], [0, 0.29, -0.42], YEL], ['S', [0.36, 0.1, 0.34], [0, 0.21, -0.4], 0xe89a1c], ['t', [0.3, 0.05, Math.PI * 2, 12], [0, 0.03, 0], 0xffffff, [Math.PI / 2, 0, 0]], ['s', [0.12, 0.2, 0.2, 7], [0, 0.74, 0.08], F, [0.6, 0, 0]]); tail = [['k', [0.2, 0.44, 7], [0, 0.1, 0.18], 0xffffff, [0.9, 0, 0]]]; }
  if (K === 'Goat') { for (const x of [-1, 1]) head.push(['c', [0.04, 0.09, 0.42, 7], [x * 0.18, 0.84, 0.08], 0xb99a6a, [0.45, 0, -x * 0.25]], ['s', [0.34, 0.14, 0.2, 8], [x * 0.48, 0.5, 0.05], F, [0, 0, -x * 0.35]]); head.push(['s', [0.36, 0.3, 0.34, 9], [0, 0.2, -0.34], B], ['k', [0.09, 0.3, 6], [0, -0.05, -0.34], 0xd8ccb4, [Math.PI, 0, 0]]); tail = [['k', [0.12, 0.34, 6], [0, 0.12, 0.12], F, [0.6, 0, 0]]]; }
  if (K === 'Panda') { for (const x of [-0.31, 0.31]) head.push(['s', [0.3, 0.3, 0.2, 9], [x, 0.68, 0.02], INK], ['s', [0.24, 0.28, 0.12, 8], [x * 0.66, 0.4, -0.31], INK]); head.push(['s', [0.3, 0.2, 0.2, 8], [0, 0.22, -0.34], 0xffffff], ['s', [0.12, 0.08, 0.08, 6], [0, 0.27, -0.44], INK]); tail = [['s', [0.26, 0.26, 0.22, 8], [0, 0, 0.08], INK]]; }
  if (K === 'Dino') { // spikes from the brow to the tip of a big tail
    head.push(['S', [0.62, 0.42, 0.5], [0, 0.24, -0.34], F], ['s', [0.5, 0.18, 0.44, 9], [0, 0.12, -0.34], B], ...[-1, 1].flatMap(x => [['s', [0.06, 0.06, 0.05, 5], [x * 0.11, 0.36, -0.57], D], ['k', [0.035, 0.09, 4], [x * 0.13, 0.09, -0.54], 0xffffff, [Math.PI, 0, 0]]]));
    for (const [y, z, q, a] of [[0.76, -0.1, 0.8, -0.2], [0.74, 0.14, 1, 0.5], [0.56, 0.33, 1, 1.05], [0.32, 0.4, 0.85, 1.5]]) head.push(['k', [0.15 * q, 0.34 * q, 4], [0, y, z], ORG, [a, 0, 0]]);
    tail = [0, 1, 2, 3].flatMap(k => [['s', [0.5 - k * 0.1, 0.44 - k * 0.085, 0.5 - k * 0.03, 10], [0, k * k * 0.03, 0.06 + k * 0.19], F, [-k * 0.16, 0, 0]], ['k', [0.13 - k * 0.018, 0.34 - k * 0.05, 4], [0, 0.27 + k * k * 0.03 - k * 0.045, 0.06 + k * 0.19], ORG, [0.25, 0, 0]]]);
  }
  if (K === 'Unicorn') { // a rainbow down the back of the head, and another for a tail
    const bow = [RED, ORG, YEL, 0x4ccf6a, BLUE, PUR];
    head.push(['k', [0.085, 0.46, 8], [0, 0.86, -0.24], gold, [-0.5, 0, 0]], ['s', [0.46, 0.34, 0.36, 10], [0, 0.18, -0.34], 0xffd9e6], ...[-1, 1].flatMap(x => [['k', [0.1, 0.26, 6], [x * 0.28, 0.76, 0], F, [0, 0, -x * 0.3]], ['s', [0.05, 0.05, 0.04, 5], [x * 0.09, 0.2, -0.52], 0xd98aa8]]));
    bow.forEach((c, k) => { const a = -0.25 + k * 0.42; head.push(['s', [0.26 - Math.abs(k - 2) * 0.015, 0.3, 0.26, 9], [(k % 2 - 0.5) * 0.1, 0.34 + Math.cos(a) * 0.42, 0.02 + Math.sin(a) * 0.4], c]); });
    tail = bow.map((c, k) => ['s', [0.15, 0.17, 0.62 - Math.abs(k - 2.5) * 0.05, 8], [(k - 2.5) * 0.085, 0.02 - Math.abs(k - 2.5) * 0.03, 0.3], c, [0.55, (k - 2.5) * 0.12, 0]]);
  }
  const leg = [['p', [0.12, 0.14], [0, -0.16, 0], limb], ['s', [0.26, 0.16, 0.42, 9], [0, -0.34, -0.06], K === 'Hen' || K === 'Duck' ? ORG : K === 'Panda' ? INK : D]];
  const arm = [['p', [0.095, 0.2], [0, -0.16, 0], hand], ['s', [0.2, 0.2, 0.2, 8], [0, -0.34, 0], K === 'Hare' || K === 'Fox' ? B : hand]];
  const o = { ao: 0.86, floor: 0, top: 0.8 };
  return { body: build(body, o), head: build(head.map(q => q[0] === 's' && Math.max(...q[1].slice(0, 3)) > 0.15 ? ['e', ...q.slice(1)] : q), o), leg: build(leg, { ao: 1 }), arm: build(arm, { ao: 1 }), tail: tail && build(tail, { ao: 1 }) };
}
const geoOf = new Map();
export class Critter {
  constructor(i) {
    if (!geoOf.has(i)) geoOf.set(i, critter(i));
    const g = geoOf.get(i), m = (geo, x, y, z, up) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; o.frustumCulled = false; (up || this.hips).add(o); return o; };
    this.root = new THREE.Group(); this.hips = new THREE.Group(); this.hips.position.y = 0.42; this.root.add(this.hips);
    this.body = m(g.body, 0, 0, 0); this.head = m(g.head, 0, 0.82, 0); this.legs = [m(g.leg, -0.2, 0.05, 0), m(g.leg, 0.2, 0.05, 0)]; this.arms = [m(g.arm, -0.42, 0.68, 0), m(g.arm, 0.42, 0.68, 0)];
    this.arms[0].rotation.z = -0.5; this.arms[1].rotation.z = 0.5; if (g.tail) this.tail = m(g.tail, 0, 0.18, 0.34); this.i = i; this.sq = 0; this.sqv = 0;
  }
  squash(v) { this.sqv += v; }
  // pose: run | air | tuck | slide | ride | dizzy | idle | cheer
  pose(kind, t, dt, o = {}) {
    const k = Math.min(1, dt * 16), L = this.legs, A = this.arms, mix = (obj, ax, v) => { obj.rotation[ax] += (v - obj.rotation[ax]) * k; };
    const ds = Math.min(dt, 0.03); this.sqv += (-this.sq * 260 - this.sqv * 16) * ds; this.sq += this.sqv * ds; const s = Math.max(-0.35, Math.min(0.4, this.sq)); this.hips.scale.set(1 - s * 0.6, 1 + s, 1 - s * 0.6);
    let hy = 0.42, hx = 0, hz = 0, roll = o.lean || 0;
    if (kind === 'run') { const w = Math.sin(t * 2), c = Math.cos(t * 2); L[0].rotation.x = w * 1.15; L[1].rotation.x = -w * 1.15; mix(A[0], 'x', -w * 1.1); mix(A[1], 'x', w * 1.1); A[0].rotation.z = -0.35; A[1].rotation.z = 0.35; hy = 0.42 + Math.abs(c) * 0.13; hx = -0.16; this.head.rotation.x = 0.1 + Math.abs(c) * 0.06; if (this.tail) this.tail.rotation.set(0.15 * c, 0.35 * w, 0); }
    else if (kind === 'air') { mix(L[0], 'x', -0.9); mix(L[1], 'x', 0.7); mix(A[0], 'x', -0.3); mix(A[1], 'x', -0.3); mix(A[0], 'z', o.hang ? -2.85 : -2.2); mix(A[1], 'z', o.hang ? 2.85 : 2.2); hx = -0.12; if (o.hang) { mix(L[0], 'x', Math.sin(t * 4) * 0.35); mix(L[1], 'x', -Math.sin(t * 4) * 0.35); hx = 0.12; } if (this.tail) mix(this.tail, 'x', -0.5); }
    else if (kind === 'star') { mix(L[0], 'x', 0.2); mix(L[1], 'x', -0.2); mix(L[0], 'z', -0.8); mix(L[1], 'z', 0.8); mix(A[0], 'z', -2.1); mix(A[1], 'z', 2.1); }
    else if (kind === 'fly') { mix(L[0], 'x', 0.35 + Math.sin(t * 5) * 0.15); mix(L[1], 'x', 0.35 - Math.sin(t * 5) * 0.15); mix(A[0], 'z', -1.6 + Math.sin(t * 7) * 0.25); mix(A[1], 'z', 1.6 - Math.sin(t * 7) * 0.25); mix(A[0], 'x', 0); mix(A[1], 'x', 0); hx = -1.05; this.head.rotation.x = 0.6; hy = 0.7; }
    else if (kind === 'belly') { const w = Math.sin(t * 9) * 0.18; mix(L[0], 'x', 0.25 + w); mix(L[1], 'x', 0.25 - w); mix(A[0], 'z', -2.5); mix(A[1], 'z', 2.5); mix(A[0], 'x', 0); mix(A[1], 'x', 0); hy = 0.32; hx = -1.3; this.head.rotation.x = 0.95; roll += Math.sin(t * 6) * 0.12; if (this.tail) this.tail.rotation.set(-0.3, Math.sin(t * 9) * 0.4, 0); }
    else if (kind === 'slide') { mix(L[0], 'x', -1.45); mix(L[1], 'x', -1.3); mix(A[0], 'x', 0.8); mix(A[1], 'x', 0.8); hy = 0.2; hx = 0.95; this.head.rotation.x = -0.5; }
    else if (kind === 'ride') { mix(L[0], 'x', -1.2); mix(L[1], 'x', -1.2); mix(A[0], 'x', 0); mix(A[1], 'x', 0); A[0].rotation.z = -1.4 - Math.sin(t * 6) * 0.5 - (o.reach < 0 ? 0.6 : 0); A[1].rotation.z = 1.4 + Math.sin(t * 6) * 0.5 + (o.reach > 0 ? 0.6 : 0); roll = -(o.reach || 0) * 0.7; hy = 0.3; }
    else if (kind === 'dizzy') { mix(L[0], 'x', 0.5); mix(L[1], 'x', -0.3); mix(A[0], 'z', -1.3); mix(A[1], 'z', 1.3); roll = Math.sin(t * 9) * 0.25; this.head.rotation.z = Math.sin(t * 9) * 0.3; }
    else { const w = Math.sin(t * (kind === 'cheer' ? 9 : 2.5)); mix(L[0], 'x', 0); mix(L[1], 'x', 0); hy = 0.42 + (kind === 'cheer' ? Math.abs(w) * 0.35 : w * 0.02); mix(A[0], 'z', kind === 'cheer' ? -2.6 : -0.3); mix(A[1], 'z', kind === 'cheer' ? 2.6 : 0.3); mix(A[0], 'x', 0); mix(A[1], 'x', 0); this.head.rotation.x = w * 0.04; }
    if (kind !== 'star') { mix(L[0], 'z', 0); mix(L[1], 'z', 0); } if (kind !== 'dizzy') this.head.rotation.z = roll * 0.5; if (kind === 'air' || kind === 'star') mix(this.head, 'x', 0.05);
    if (kind === 'run' || kind === 'slide') { mix(A[0], 'z', -0.35); mix(A[1], 'z', 0.35); }
    this.hips.position.y += (hy - this.hips.position.y) * Math.min(1, dt * 22); if (!o.flip && this.hips.rotation.x < -4) this.hips.rotation.x += Math.PI * 2; this.hips.rotation.x += (hx + (o.flip || 0) - this.hips.rotation.x) * (o.flip ? 1 : k); this.hips.rotation.z += (roll - this.hips.rotation.z) * k; this.hips.rotation.y = o.twist || 0;
  }
}

// The block runners, made in Blockbench and rounded a little in Blender (tools/3d/team.js): feet at 0, facing +z, moves named after what they do and shared
// by the whole team, and a part called 'team' that takes the player's colour and pattern. A code-built runner stands in until its model has loaded.
const MODELS = {}, CLIP = { run: 'run', air: 'hop', star: 'cheer', fly: 'fly', belly: 'fly', slide: 'slide', ride: 'ride', dizzy: 'stumble', idle: 'idle', cheer: 'cheer' };
export const dropModels = () => { for (const i in MODELS) delete MODELS[i]; };
const getGlb = async url => { const f = await fetch(url); if (!f.ok) throw new Error(url); return readGlb(await f.arrayBuffer()); }; let moves = null;
// let the cape hang lower on a run, so more of it faces the camera
const calm = clip => { if (!clip || clip.calm) return; clip.calm = true; const q = new THREE.Quaternion(), rest = new THREE.Quaternion(); for (const t of clip.tracks) if (/^cape\d\.quaternion/.test(t.name)) for (let i = 0; i < t.values.length; i += 4) q.fromArray(t.values, i).slerp(rest, 0.2).toArray(t.values, i); };
export async function loadModel(i) { const [m, q] = await Promise.all([getGlb(`models/${RUNNERS[i].name.toLowerCase()}.glb`), moves || (moves = getGlb('models/moves.glb').catch(e => { moves = null; throw e; }))]); calm(q.clips.run); m.clips = q.clips; MODELS[i] = m; }
export const isModel = c => c instanceof ModelCritter;
export const retire = c => { for (const [free, m] of c.mats || []) free.push(m); c.mats = null; }; // the next runner of this kind takes over its materials, so nothing is compiled again
const patternTex = i => { const R = RUNNERS[i], pat = inPattern[R.p]; const t = canvas(140, 140, g => { g.fillStyle = R.color; g.fillRect(0, 0, 140, 140); g.fillStyle = '#fff'; for (let u = 0; u < 7; u++) for (let v = 0; v < 7; v++) if (pat(u, v)) g.fillRect(u * 20, v * 20, 20, 20); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
// A runner is nearly always seen from behind, so the cape is the player's flag: this makes it wider and longer than the model's own
const bigCape = (g, bones) => {
  const cape = bones.map(b => +(/^cape(\d)$/.exec(b.name) || [0, 0])[1]), P = g.attributes.position, I = g.attributes.skinIndex, W = g.attributes.skinWeight;
  for (let k = 0; k < P.count; k++) { let w = 0; for (let q = 0; q < 4; q++) { const c = cape[I.getComponent(k, q)], u = W.getComponent(k, q); if (c) w += u; } if (w) { P.setX(k, P.getX(k) * (1 + 0.5 * w)); P.setY(k, P.getY(k) - 0.42 * w * Math.max(0, 0.64 - P.getY(k))); } }
};
// Every corner of a block follows exactly one bone, so a runner's bones go to the graphics chip as a short list of plain numbers. Three's own skinning sends
// them as a picture every frame and looks up four bones a corner.
const jointed = (mat, joints, lit) => {
  const was = mat.onBeforeCompile, key = mat.customProgramCacheKey(), n = joints.value.length / 16, jm = 'mat4 jm = joints[int(skinIndex.x + 0.5)];';
  mat.onBeforeCompile = sh => {
    was(sh); sh.uniforms.joints = joints;
    sh.vertexShader = `uniform mat4 joints[${n}]; attribute vec4 skinIndex;\n` + (lit ? sh.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${jm} objectNormal = mat3(jm) * objectNormal;`) : sh.vertexShader)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${lit ? '' : jm} transformed = (jm * vec4(transformed, 1.0)).xyz;`);
  };
  mat.customProgramCacheKey = () => key + 'joints' + n; return mat;
};
export const trial = { flat: false, still: false }; // for ?look=test only: block runners without their paint, or without moving, to see what costs the most
export class ModelCritter {
  constructor(i) {
    const M3 = MODELS[i], n = M3.nodes(); this.i = i; this.mats = []; this.sq = this.sqv = 0; this.root = new THREE.Group(); this.hips = new THREE.Group(); this.hips.position.y = 0.42; this.root.add(this.hips);
    this.body = new THREE.Group(); this.body.rotation.y = Math.PI; this.body.position.y = -0.42; this.body.scale.setScalar(1.72); this.hips.add(this.body); this.body.add(n.root); n.root.updateMatrixWorld(true);
    for (const p of M3.parts) {
      const team = p.name === 'team'; if (team && !p.uvs) /* one whole pattern across the cape */ { const a = p.g.attributes.position, uv = new Float32Array(a.count * 2); for (let k = 0; k < a.count; k++) { uv[k * 2] = a.getX(k) * 1.7 + 0.5; uv[k * 2 + 1] = (a.getY(k) - 0.48) * 1.9 + 0.5; } p.g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); p.uvs = true; }
      if (!p.caped) { p.caped = true; bigCape(p.g, n.skeleton.bones); }
      if (!p.free) { p.free = []; p.g.deleteAttribute('skinWeight'); if (team) p.map = patternTex(i); }
      let m = p.free.pop(); if (!m) { const joints = { value: new Float32Array(n.skeleton.bones.length * 16) }; m = jointed(curved(new THREE.MeshLambertMaterial({ vertexColors: !!p.g.attributes.color && !team, map: trial.flat ? null : p.map, side: team ? THREE.DoubleSide : THREE.FrontSide })), joints, true); m.joints = joints; m.shade = jointed(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), joints); }
      const s = new THREE.Mesh(p.g, m); s.customDepthMaterial = m.shade; s.castShadow = true; s.frustumCulled = false; s.updateMatrixWorld = () => {}; this.body.add(s); this.mats.push([p.free, m]); // the bones already place it in the world
    }
    const { bones, boneInverses } = n.skeleton, lists = this.mats.map(q => q[1].joints.value), up = this.root.updateMatrixWorld;
    this.root.updateMatrixWorld = function (force) { up.call(this, force); for (let k = 0; k < bones.length; k++) M.multiplyMatrices(bones[k].matrixWorld, boneInverses[k]).toArray(lists[0], k * 16); for (let q = 1; q < lists.length; q++) lists[q].set(lists[0]); };
    this.mixer = new THREE.AnimationMixer(n.root); this.acts = {}; for (const k in M3.clips) { const a = this.mixer.clipAction(M3.clips[k]); a.play(); a.weight = 0; this.acts[k] = a; }
  }
  squash(v) { this.sqv += v; }
  pose(kind, t, dt, o = {}) {
    if (trial.still && this.fresh) return; const k = Math.min(1, dt * 14), want = this.acts[CLIP[kind]] ? CLIP[kind] : 'run'; let total = 0;
    if (want !== this.at) { this.at = want; if (want === 'hop' || want === 'slide' || want === 'stumble') this.acts[want].time = 0; }
    for (const q in this.acts) { const a = this.acts[q]; a.weight += ((q === want ? 1 : 0) - a.weight) * (this.fresh ? k : 1); if (a.weight < 0.01) a.weight = 0; a.enabled = a.weight > 0; total += a.weight; } this.fresh = true;
    for (const q in this.acts) this.acts[q].setEffectiveWeight(this.acts[q].weight / (total || 1)); if (kind === 'run') this.acts.run.time = (t / Math.PI % 1) * this.acts.run.getClip().duration; this.mixer.update(kind === 'run' ? 0 : dt);
    const ds = Math.min(dt, 0.03); this.sqv += (-this.sq * 260 - this.sqv * 16) * ds; this.sq += this.sqv * ds; const s = Math.max(-0.35, Math.min(0.4, this.sq)), roll = kind === 'ride' ? -(o.reach || 0) * 0.7 : (o.lean || 0); this.hips.scale.set(1 - s * 0.6, 1 + s, 1 - s * 0.6);
    if (!o.flip && this.hips.rotation.x < -4) this.hips.rotation.x += Math.PI * 2; this.hips.rotation.x += ((o.flip || 0) - this.hips.rotation.x) * (o.flip ? 1 : k); this.hips.rotation.z += (roll - this.hips.rotation.z) * k; this.hips.rotation.y = o.twist || 0;
  }
}
export const makeCritter = i => MODELS[i] ? new ModelCritter(i) : new Critter(i);

// Hats, bought with caps. Each sits on the crown of the head (y 0), with the face towards -z.
const gold = 0xffc83d;
export const HATS = [
  { name: 'No hat', icon: '✖️' },
  { name: 'Party hat', icon: '🥳', cost: 80, parts: () => [['k', [0.23, 0.56, 14], [0, 0.26, 0], bands([PINK, YEL, TEAL], 0.1)], ['s', [0.16, 0.16, 0.16, 8], [0, 0.56, 0], WHITE]] },
  { name: 'Sun hat', icon: '👒', cost: 120, parts: () => [['c', [0.56, 0.6, 0.05, 18], [0, 0.02, 0], 0xf4d58a], ['s', [0.58, 0.5, 0.56, 14], [0, 0.08, 0], 0xf7dd9b], ['c', [0.3, 0.31, 0.1, 16], [0, 0.09, 0], RED], ['s', [0.16, 0.16, 0.1, 7], [0.2, 0.12, -0.24], WHITE], ['s', [0.08, 0.08, 0.08, 6], [0.2, 0.12, -0.29], YEL]] },
  { name: 'Spinner cap', icon: '🧢', cost: 200, spin: true, parts: () => [['s', [0.64, 0.5, 0.62, 14], [0, 0, 0], (x, y, z) => [RED, YEL, BLUE, GRN][Math.floor((Math.atan2(z, x) + 6.2832) / 1.5708) % 4]], ['s', [0.5, 0.05, 0.44, 12], [0, 0.03, -0.36], BLUE], ['c', [0.025, 0.025, 0.16, 6], [0, 0.31, 0], INK]] },
  { name: 'Flower crown', icon: '🌼', cost: 260, parts: () => [['t', [0.33, 0.05, Math.PI * 2, 16], [0, -0.01, 0], 0x46a83c, [Math.PI / 2, 0, 0]], ...Array.from({ length: 8 }, (_, i) => { const a = i * 0.785; return [Math.sin(a) * 0.34, Math.cos(a) * 0.34, i]; }).flatMap(([x, z, i]) => [['s', [0.2, 0.18, 0.2, 7], [x, 0.03, z], [PINK, YEL, WHITE, PUR][i % 4]], ['s', [0.09, 0.09, 0.09, 6], [x * 1.22, 0.05, z * 1.22], i % 4 === 1 ? ORG : YEL]])] },
  { name: 'Cowboy hat', icon: '🤠', cost: 350, parts: () => [['s', [1.15, 0.09, 0.8, 16], [0, 0.03, 0], 0xa8683a], ...[-1, 1].map(x => ['s', [0.16, 0.24, 0.74, 9], [x * 0.52, 0.1, 0], 0xb97745, [0, 0, x * -0.5]]), ['s', [0.56, 0.72, 0.6, 14], [0, 0.13, 0], 0xb97745], ['c', [0.285, 0.29, 0.09, 16], [0, 0.12, 0], INK], ['star', [0.09, 0.05], [0, 0.14, -0.3], gold]] },
  { name: 'Chef hat', icon: '👨‍🍳', cost: 450, parts: () => [['c', [0.29, 0.27, 0.3, 16], [0, 0.12, 0], WHITE], ...[[0, 0], [0.2, 0.05], [-0.2, 0.05], [0.08, 0.2], [-0.08, -0.2], [0.12, -0.17], [-0.12, 0.17]].map(([x, z]) => ['s', [0.38, 0.34, 0.38, 9], [x, 0.36, z], 0xffffff])] },
  { name: 'Wizard hat', icon: '🧙', cost: 600, parts: () => [['c', [0.56, 0.6, 0.05, 18], [0, 0.02, 0], 0x4b35a8], ['k', [0.31, 0.62, 14], [0, 0.32, 0], 0x5a43c4], ['k', [0.13, 0.34, 10], [0.05, 0.7, 0.05], 0x5a43c4, [0.35, 0, -0.35]], ['c', [0.29, 0.31, 0.08, 14], [0, 0.08, 0], gold], ['star', [0.09, 0.04], [0.02, 0.32, -0.19], gold, [-0.4, 0, 0]], ['star', [0.07, 0.04], [-0.12, 0.46, 0.13], gold, [0.4, 0, 0]], ['star', [0.09, 0.04], [0.08, 0.28, 0.21], gold, [0.4, 0, 0]]] },
  { name: 'Pirate hat', icon: '🏴‍☠️', cost: 800, parts: () => [['s', [0.62, 0.5, 0.58, 14], [0, 0.05, 0], INK], ...[-1, 1].flatMap(z => [['s', [1.1, 0.5, 0.1, 14], [0, 0.14, z * 0.26], 0x2a2140], ['s', [1.16, 0.1, 0.12, 12], [0, -0.02, z * 0.28], gold]]), ...[-1, 1].flatMap(z => [['s', [0.2, 0.18, 0.06, 9], [0, 0.2, z * 0.32], WHITE], ['s', [0.05, 0.06, 0.04, 5], [-0.045, 0.21, z * 0.35], INK], ['s', [0.05, 0.06, 0.04, 5], [0.045, 0.21, z * 0.35], INK], ['b', [0.3, 0.04, 0.03], [0, 0.1, z * 0.32], WHITE, [0, 0, 0.35]], ['b', [0.3, 0.04, 0.03], [0, 0.1, z * 0.32], WHITE, [0, 0, -0.35]]])] },
  { name: 'Gold crown', icon: '👑', cost: 1500, parts: () => [['c', [0.33, 0.3, 0.2, 16], [0, 0.08, 0], gold], ...Array.from({ length: 8 }, (_, i) => i * 0.785).flatMap((a, i) => [['k', [0.11, 0.24, 6], [Math.sin(a) * 0.3, 0.27, Math.cos(a) * 0.3], gold], ['s', [0.09, 0.09, 0.09, 6], [Math.sin(a) * 0.3, 0.4, Math.cos(a) * 0.3], WHITE], ['s', [0.1, 0.1, 0.1, 6], [Math.sin(a) * 0.32, 0.08, Math.cos(a) * 0.32], [RED, TEAL][i % 2]]]), ['s', [0.5, 0.34, 0.5, 12], [0, 0.1, 0], 0xb8323a]] },
  { name: 'Horned helm', icon: '🛡️', cost: 1900, parts: () => [['s', [0.7, 0.62, 0.68, 14], [0, 0.04, 0], 0xaab4c8], ['t', [0.33, 0.05, Math.PI * 2, 18], [0, 0.02, 0], gold, [Math.PI / 2, 0, 0]], ['b', [0.09, 0.34, 0.05], [0, 0.18, 0.31], gold, [-0.5, 0, 0]], ...[-1, 1].flatMap(x => [['c', [0.1, 0.13, 0.22, 9], [x * 0.38, 0.14, 0], 0xfff0d6, [0, 0, -x * 1.2]], ['c', [0.07, 0.1, 0.22, 9], [x * 0.52, 0.27, 0], 0xfff0d6, [0, 0, -x * 0.5]], ['k', [0.07, 0.26, 9], [x * 0.55, 0.48, 0], 0xe8d2a8, [0, 0, x * 0.15]]])] },
  { name: 'Cake hat', icon: '🎂', cost: 2600, parts: () => [['c', [0.52, 0.52, 0.04, 18], [0, 0.0, 0], WHITE], ['c', [0.38, 0.4, 0.26, 16], [0, 0.15, 0], bands([PINK, 0xffd9ea], 0.13)], ['c', [0.25, 0.26, 0.22, 14], [0, 0.38, 0], 0xb9743f], ...Array.from({ length: 8 }, (_, i) => i * 0.785).map(a => ['s', [0.13, 0.12, 0.13, 7], [Math.sin(a) * 0.36, 0.28, Math.cos(a) * 0.36], WHITE]), ...Array.from({ length: 6 }, (_, i) => i * 1.047).map(a => ['s', [0.1, 0.1, 0.1, 6], [Math.sin(a) * 0.23, 0.49, Math.cos(a) * 0.23], RED]), ...[[-0.1, 0.05, BLUE], [0.1, 0.05, TEAL], [0, -0.1, YEL]].flatMap(([x, z, c]) => [['c', [0.025, 0.025, 0.2, 6], [x, 0.58, z], c], ['s', [0.07, 0.12, 0.07, 6], [x, 0.73, z], 0xffa51f]])] },
  { name: 'Rocket hat', icon: '🚀', cost: 3600, parts: () => [['c', [0.42, 0.46, 0.07, 16], [0, 0.0, 0], 0x5a6478], ['s', [0.4, 0.16, 0.4, 9], [0, 0.07, 0], 0xffa51f], ['c', [0.19, 0.15, 0.5, 12], [0, 0.38, 0], WHITE], ['k', [0.19, 0.34, 12], [0, 0.8, 0], RED], ['c', [0.2, 0.2, 0.06, 12], [0, 0.6, 0], RED], ...[-1, 1].flatMap(z => [['c', [0.1, 0.1, 0.04, 12], [0, 0.45, z * 0.18], 0x5a6478, [Math.PI / 2, 0, 0]], ['c', [0.07, 0.07, 0.05, 12], [0, 0.45, z * 0.185], 0x8fd8ff, [Math.PI / 2, 0, 0]]]), ...[0, 1, 2, 3].map(i => i * 1.5708 + 0.785).map(a => ['b', [0.05, 0.28, 0.22], [Math.sin(a) * 0.23, 0.22, Math.cos(a) * 0.23], RED, [0.35, a, 0]])] },
  { name: 'Rainbow', icon: '🌈', cost: 5000, parts: () => [...[RED, ORG, YEL, GRN, BLUE, PUR].map((c, i) => ['t', [0.62 - i * 0.055, 0.032, Math.PI, 18], [0, 0.08, 0], c]), ...[-1, 1].flatMap(x => [['s', [0.38, 0.26, 0.3, 9], [x * 0.48, 0.1, 0], WHITE], ['s', [0.26, 0.22, 0.26, 8], [x * 0.62, 0.06, 0.06], WHITE], ['s', [0.26, 0.22, 0.26, 8], [x * 0.34, 0.05, -0.04], WHITE]])] },
  { name: 'Star halo', icon: '🌟', cost: 8000, turn: true, parts: () => [['t', [0.44, 0.045, Math.PI * 2, 20], [0, 0.3, 0], gold, [Math.PI / 2, 0, 0]], ...[0, 1, 2, 3, 4, 5].map(i => i * 1.047).map((a, i) => ['star', [0.17, 0.07], [Math.sin(a) * 0.46, 0.34, Math.cos(a) * 0.46], i % 2 ? 0xfff0a8 : YEL, [0, a, 0]])] },
  { name: 'Snow day hat', icon: '🎅', cost: 150, parts: () => [['c', [0.4, 0.4, 0.14, 16], [0, 0.04, 0], WHITE], ['k', [0.34, 0.56, 14], [0, 0.34, 0], RED], ['s', [0.18, 0.18, 0.18, 8], [0.05, 0.64, 0], WHITE]] },
];
const hatGeo = [], blockHats = {};
// how high each head goes, and how much to shrink the hat to sit between the ears
// the same for a block runner, in metres above the ground and forward of the middle of its flat head
const BLOCK_CROWN = { Hare: [1.03, 0, 0.84], Frog: [1.03, -0.05, 0.84], Fox: [1.03, 0, 0.84], Hen: [1.04, 0, 0.92], Raccoon: [1.03, 0, 0.86], Hedgehog: [1.09, -0.03, 0.98], Duck: [1.03, 0.01, 0.92], Goat: [1.05, 0.05, 0.84], Panda: [1.03, 0, 0.88], Dino: [1.05, 0.03, 0.94], Unicorn: [1.05, -0.02, 0.88] };
const CROWN = { Dino: [0.74, 1, 0.02], Unicorn: [0.76, 0.86, 0.14], Hare: [0.7, 0.86, -0.06], Frog: [0.8, 0.8, 0.12], Goat: [0.7, 0.84, -0.1], Hen: [0.76, 0.9, 0.02], Hedgehog: [0.76, 1, -0.02] };
export function wearHat(c, k) { // on either kind of runner
  if (c.hat) { c.hat.parent.remove(c.hat); c.hat = null; } const H = HATS[k]; if (!H || !H.parts) return;
  const bone = c.body.getObjectByName && c.body.getObjectByName('head'), own = bone && BLOCK_HATS[H.name];
  const g = own ? blockHats[k] || (blockHats[k] = build(own(), { ao: 0.86, top: 0.5 })) : hatGeo[k] || (hatGeo[k] = build(H.parts(), { ao: 0.86, top: 0.5 })), [y, s, z] = CROWN[RUNNERS[c.i].kind] || [0.71, 0.95, 0], o = c.hat = new THREE.Group(), m = new THREE.Mesh(g, mat); m.castShadow = true; m.frustumCulled = false; o.add(m);
  o.slow = H.turn ? 0.12 : 1; if (H.turn) o.spin = m;
  if (H.spin) { const q = c.hat.spin = new THREE.Mesh(own ? blockHats.spin || (blockHats.spin = build(BLOCK_ROTOR(), { ao: 1 })) : hatGeo.spin || (hatGeo.spin = build([['s', [0.72, 0.03, 0.13, 10], [0, 0, 0], YEL], ['s', [0.09, 0.09, 0.09, 6], [0, 0.02, 0], RED]], { ao: 1 })), mat); q.position.y = own ? 0.64 : 0.4; q.frustumCulled = false; o.add(q); }
  if (bone) { const [h, f, k] = BLOCK_CROWN[RUNNERS[c.i].kind] || [1.03, 0, 0.9]; o.position.set(0, h - 0.665, f); o.rotation.y = Math.PI; o.scale.setScalar(k / 1.72 * (own ? 0.72 : 1)); bone.add(o); } else if (c.head) { o.position.set(0, y, z); o.rotation.x = z * 0.8; o.scale.setScalar(s); c.head.add(o); }
}

// ---------- Clipper, the runaway robot mower ----------
export class Mower {
  constructor() {
    this.root = new THREE.Group();
    const add = (g, x, y, z) => { const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.castShadow = true; m.frustumCulled = false; this.root.add(m); return m; };
    // it drives toward -z, so its back is what we see most: a stuffed grass bag with a stitched grin
    this.body = add(build([['r', [2.6, 0.7, 2.4, 0.3], [0, 0.75, -0.3], ORG], ['r', [2.7, 0.2, 2.5, 0.09], [0, 0.45, -0.3], INK], ['s', [1.7, 1.1, 1.5, 14], [0, 1.15, -0.7], 0xf07a1a], ['s', [0.8, 0.8, 0.5, 14], [0, 1.35, -1.35], WHITE], ['s', [0.42, 0.46, 0.2, 12], [0, 1.35, -1.6], INK], ['b', [1.1, 0.16, 0.3], [0, 1.78, -1.3], INK, [0.3, 0, 0]],
      ['r', [2.1, 1.35, 1.1, 0.35], [0, 1.35, 1.15], 0x3f9a3a], ['s', [1.7, 0.6, 0.9], [0, 2.0, 1.1], 0x7ed957], ['r', [2.2, 0.16, 1.14, 0.06], [0, 1.9, 1.15], INK], ['s', [0.3, 0.36, 0.1, 9], [-0.45, 1.55, 1.7], YEL], ['s', [0.3, 0.36, 0.1, 9], [0.45, 1.55, 1.7], YEL], ['b', [0.36, 0.09, 0.06], [-0.45, 1.8, 1.7], INK, [0, 0, -0.35]], ['b', [0.36, 0.09, 0.06], [0.45, 1.8, 1.7], INK, [0, 0, 0.35]], ...[-0.5, -0.25, 0, 0.25, 0.5].map((x, i) => ['b', [0.2, 0.2, 0.05], [x, 1.08 + (i % 2) * 0.09, 1.7], WHITE, [0, 0, 0.78]]),
      ['c', [0.05, 0.05, 1.2, 6], [-0.9, 2.1, 0.3], INK], ['s', [0.26, 0.26, 0.26, 9], [-0.9, 2.75, 0.3], RED]], { top: 1.6 }), 0, 0, 0);
    const w = build([['c', [0.52, 0.52, 0.36, 16], [0, 0, 0], INK, [0, 0, Math.PI / 2]], ['c', [0.26, 0.26, 0.4, 10], [0, 0, 0], YEL, [0, 0, Math.PI / 2]], ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => ['b', [0.36, 0.14, 0.14], [0, Math.cos(i * 0.785) * 0.52, Math.sin(i * 0.785) * 0.52], 0x453a66, [i * 0.785, 0, 0]])], { ao: 1 });
    this.wheels = [[-1.35, -1.1], [1.35, -1.1], [-1.35, 0.8], [1.35, 0.8]].map(([x, z]) => add(w, x, 0.52, z));
    this.blade = add(build([['b', [3.4, 0.08, 0.28], [0, 0, 0], 0xd8dcea], ['b', [0.28, 0.08, 3.4], [0, 0, 0], 0xb8bed0]], { ao: 1 }), 0, 0.28, -0.6);
  }
  update(t, v, dt) { for (const w of this.wheels) w.rotation.x -= v * dt * 1.9; this.blade.rotation.y += dt * 26; this.body.position.y = Math.sin(t * 31) * 0.03; this.body.rotation.z = Math.sin(t * 5) * 0.03; }
}

// ---------- drawn textures ----------
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const css = h => '#' + new THREE.Color(h).getHexString();
export function trackTexture(k, blocky) { // three lanes with their own stripes, 8 units long
  const L = YARD_LOOK[k];
  const t = canvas(384, 256, (g, w, h) => {
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { g.fillStyle = css((i + j) % 2 ? L.a : L.b); g.fillRect(i * w / 3, j * h / 2, w / 3 + 1, h / 2 + 1); }
    if (blocky) for (let i = 0; i < 150; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.2)' : 'rgba(30,20,60,.11)'; g.fillRect((rnd() * w / 8 | 0) * 8, (rnd() * h / 8 | 0) * 8, 8, 8); } // square tufts
    if (L.tile) { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3; for (let x = 0; x <= w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }
    else if (!blocky) for (let i = 0; i < 260; i++) { const x = rnd() * w, y = rnd() * h; g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.16)' : 'rgba(30,20,60,.10)'; if (k === 'lawn' || k === 'dogs') g.fillRect(x, y, 3, 9); else { g.beginPath(); g.arc(x, y, 2 + rnd() * 3, 0, 7); g.fill(); } }
    if (k === 'veggie') for (let y = 0; y < h; y += 32) { g.fillStyle = 'rgba(60,30,10,.22)'; g.fillRect(0, y, w, 10); }
    g.fillStyle = L.dash || 'rgba(255,255,255,.75)'; for (const x of [w / 3, 2 * w / 3]) g.fillRect(x - 3, 20, 6, h * 0.42); // lane dashes, like chalk
    g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(0, 0, 6, h); g.fillRect(w - 6, 0, 6, h);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// the signs over a fence: what's in the yard behind this lane
const SIGN = {
  pirate(g) { g.strokeStyle = '#1b1230'; g.lineWidth = 6; g.lineJoin = 'round'; g.fillStyle = '#fff'; for (const x of [-1, 1]) { g.beginPath(); g.ellipse(x * 19, -42, 11, 27, x * 0.16, 0, 7); g.fill(); g.stroke(); } g.beginPath(); g.ellipse(0, 14, 45, 40, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#ff5a5f'; g.beginPath(); g.moveTo(-43, 2); g.quadraticCurveTo(0, -52, 43, 2); g.quadraticCurveTo(0, -14, -43, 2); g.fill(); g.stroke(); g.fillStyle = '#1b1230'; g.beginPath(); g.ellipse(17, 14, 15, 14, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(8, 6); g.lineTo(-38, -4); g.stroke(); g.beginPath(); g.ellipse(-17, 16, 7, 10, 0, 0, 7); g.fill(); g.fillStyle = '#ff8fc0'; g.beginPath(); g.ellipse(0, 29, 7, 5, 0, 0, 7); g.fill(); g.lineWidth = 4; g.beginPath(); g.arc(0, 32, 11, 0.4, 2.7); g.stroke(); },
  moon(g) { g.strokeStyle = '#1b1230'; g.lineWidth = 6; g.lineJoin = 'round'; g.save(); g.rotate(0.5); g.fillStyle = '#ff5a5f'; for (const x of [-1, 1]) { g.beginPath(); g.moveTo(x * 20, 6); g.lineTo(x * 44, 44); g.lineTo(x * 16, 36); g.fill(); g.stroke(); } g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, -66); g.quadraticCurveTo(34, -30, 20, 38); g.lineTo(-20, 38); g.quadraticCurveTo(-34, -30, 0, -66); g.fill(); g.stroke(); g.fillStyle = '#5ab8ff'; g.beginPath(); g.arc(0, -16, 13, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#ffc83d'; g.beginPath(); g.moveTo(-14, 42); g.lineTo(0, 68); g.lineTo(14, 42); g.fill(); g.restore(); },
  spooky(g) { g.strokeStyle = '#1b1230'; g.lineWidth = 6; g.fillStyle = '#46a83c'; g.beginPath(); g.roundRect(-9, -62, 18, 28, 5); g.fill(); g.stroke(); g.fillStyle = '#ff8a2a'; for (const x of [-34, 34, 0]) { g.beginPath(); g.ellipse(x, 6, 34, 44, 0, 0, 7); g.fill(); g.stroke(); } g.fillStyle = '#1b1230'; for (const x of [-26, 26]) { g.beginPath(); g.moveTo(x - 14, 2); g.lineTo(x, -20); g.lineTo(x + 14, 2); g.fill(); } g.beginPath(); g.moveTo(-40, 14); g.quadraticCurveTo(0, 26, 40, 14); g.quadraticCurveTo(26, 42, 0, 42); g.quadraticCurveTo(-26, 42, -40, 14); g.fill(); g.fillStyle = '#ff8a2a'; g.fillRect(-14, 16, 11, 9); g.fillRect(6, 32, 11, 11); },
  snow(g) { g.strokeStyle = '#3d8bff'; g.lineWidth = 11; g.lineCap = 'round'; for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -58); g.moveTo(-17, -50); g.lineTo(0, -34); g.lineTo(17, -50); g.stroke(); g.restore(); } g.lineCap = 'butt'; },
  camp(g) { g.strokeStyle = '#1b1230'; g.lineWidth = 6; g.lineJoin = 'round'; g.fillStyle = '#ff8a2a'; g.beginPath(); g.moveTo(-64, 46); g.lineTo(0, -52); g.lineTo(64, 46); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#5a3a2a'; g.beginPath(); g.moveTo(-22, 46); g.lineTo(0, -8); g.lineTo(22, 46); g.closePath(); g.fill(); g.stroke(); },
  lawn(g) { g.fillStyle = '#46a83c'; for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(-70 + i * 20, 50); g.lineTo(-60 + i * 20 + (i % 2 ? 6 : -6), -20 - (i % 3) * 14); g.lineTo(-48 + i * 20, 50); g.fill(); } g.fillStyle = '#ffc83d'; g.beginPath(); g.arc(44, -44, 22, 0, 7); g.fill(); },
  pool(g) { g.lineWidth = 26; for (let i = 0; i < 8; i++) { g.strokeStyle = i % 2 ? '#ff5a5f' : '#fff'; g.beginPath(); g.arc(0, -4, 44, i * Math.PI / 4, (i + 1) * Math.PI / 4); g.stroke(); } g.lineWidth = 5; g.strokeStyle = '#1b1230'; for (const r of [57, 31]) { g.beginPath(); g.arc(0, -4, r, 0, 7); g.stroke(); } },
  veggie(g) { g.save(); g.rotate(0.5); g.fillStyle = '#46a83c'; for (const a of [-0.5, 0, 0.5]) { g.save(); g.translate(0, -26); g.rotate(a); g.beginPath(); g.ellipse(0, -24, 9, 26, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = '#ff8a2a'; g.strokeStyle = '#1b1230'; g.lineWidth = 5; g.beginPath(); g.moveTo(-27, -24); g.quadraticCurveTo(0, -44, 27, -24); g.quadraticCurveTo(22, 26, 0, 62); g.quadraticCurveTo(-22, 26, -27, -24); g.fill(); g.stroke(); g.restore(); },
  toys(g) { g.strokeStyle = '#1b1230'; g.lineWidth = 5; for (const [x, y, c] of [[-34, 22, '#ff5a5f'], [34, 22, '#3d8bff'], [0, -40, '#ffc83d']]) { g.fillStyle = c; g.beginPath(); g.roundRect(x - 30, y - 30, 60, 60, 8); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); } },
  dogs(g) { g.fillStyle = '#8a5230'; g.beginPath(); g.ellipse(0, 22, 34, 28, 0, 0, 7); g.fill(); for (const [x, y] of [[-42, -8], [-16, -34], [16, -34], [42, -8]]) { g.beginPath(); g.ellipse(x, y, 13, 18, x / 90, 0, 7); g.fill(); } },
  party(g) { g.strokeStyle = '#1b1230'; g.lineWidth = 5; for (const [x, y, c] of [[-38, 0, '#ff5a5f'], [38, 0, '#1fc7a9'], [0, 14, '#ffc83d']]) { g.beginPath(); g.moveTo(x, -62); g.lineTo(x, y - 30); g.stroke(); g.fillStyle = c; g.beginPath(); g.ellipse(x, y, 24, 30, 0, 0, 7); g.fill(); g.stroke(); } },
};
export const faces = new Image(); faces.src = 'icons/faces.webp'; // every runner's face in a row, drawn by tools/fence-faces.mjs
export function signTexture(k, pay, fans = []) { // fans: the runners who love this yard
  return canvas(256, 224, (g, w, h) => {
    g.fillStyle = '#1b1230'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 34); g.fill();
    g.fillStyle = pay > 1 ? '#ffe08a' : '#fff4e0'; g.beginPath(); g.roundRect(16, 16, w - 32, h - 32, 24); g.fill();
    g.save(); g.translate(pay > 1 ? 84 : w / 2, h / 2); g.scale(pay > 1 ? 0.95 : 1.2, pay > 1 ? 0.95 : 1.2); SIGN[k](g); g.restore();
    if (pay > 1) { g.fillStyle = '#b3202c'; g.font = '900 92px "HH Round", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('×2', 188, h / 2 + 4); }
    fans.slice(0, 2).forEach((f, i) => { g.save(); g.translate(w - 58 - i * 84, 56); g.scale(1.55, 1.55); g.fillStyle = '#ff5a8a'; g.strokeStyle = '#1b1230'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 34); g.bezierCurveTo(-56, -4, -31, -46, 0, -20); g.bezierCurveTo(31, -46, 56, -4, 0, 34); g.closePath(); g.stroke(); g.fill(); g.font = '34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; if (faces.naturalWidth) { const q = faces.naturalHeight; g.drawImage(faces, f * q, 0, q, q, -22, -27, 44, 44); } g.restore(); });
  });
}
export const signIcon = k => { const c = document.createElement('canvas'); c.width = c.height = 160; const g = c.getContext('2d'); g.translate(80, 84); SIGN[k](g); return c; };
