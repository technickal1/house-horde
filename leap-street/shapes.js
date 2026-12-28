// Reads models.js (blocks made in Blockbench, corners rounded in Blender) and joins many shapes into one mesh, so a whole strip of street is one draw call.
import * as THREE from './three.module.min.js';
import { COLOURS, MODELS } from './models.js';

const C = new THREE.Color(), N = new THREE.Vector3(), raw = new Map();
function model(name) {
  if (raw.has(name)) return raw.get(name);
  const [n, text] = MODELS[name], bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0)), v = new DataView(bytes.buffer);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), ink = new Uint8Array(n), index = new Uint16Array(bytes.buffer.slice(n * 10));
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) { pos[i * 3 + k] = v.getInt16(i * 10 + k * 2, true) / 2000; nor[i * 3 + k] = v.getInt8(i * 10 + 6 + k) / 127; }
    ink[i] = v.getUint8(i * 10 + 9);
  }
  const m = { pos, nor, ink, index }; raw.set(name, m); return m;
}
export const hasModel = (name) => name in MODELS;
const unit = new THREE.BoxGeometry(1, 1, 1);

/** Joins shapes into one mesh. Each is a plain box [w, h, d, x, y, z, colour, turn], or a model { is, x, y, z, turn, size, paint, swap }
 *  (swap gives some of its colours another: { '#ffd23f': '#414bc1' }).
 *  Corners near the ground are a touch darker: cheap fake shade. low = the height that counts as the ground for that shade. */
export function join(shapes, low = 0) {
  let nv = 0, ni = 0;
  for (const s of shapes) { if (s.is) { const m = model(s.is); nv += m.ink.length; ni += m.index.length; } else { nv += 24; ni += 36; } }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
  let v = 0, q = 0;
  for (const s of shapes) {
    const from = v;
    if (s.is) {
      const m = model(s.is), { x = 0, y = 0, z = 0, turn = 0, size = 1 } = s, c = Math.cos(turn), n = Math.sin(turn);
      const inks = COLOURS.map((h) => { const k = h === 'paint' || h === 'paint2'; C.set(k ? s.paint ?? 0xffffff : s.swap?.[h] ?? h); if (h === 'paint2') C.multiplyScalar(0.7); return [C.r, C.g, C.b]; });
      for (let i = 0; i < m.ink.length; i++, v++) {
        const a = i * 3, b = v * 3, px = m.pos[a], py = m.pos[a + 1], pz = m.pos[a + 2], nx = m.nor[a], nz = m.nor[a + 2];
        pos[b] = (px * c + pz * n) * size + x; pos[b + 1] = py * size + y; pos[b + 2] = (pz * c - px * n) * size + z;
        nor[b] = nx * c + nz * n; nor[b + 1] = m.nor[a + 1]; nor[b + 2] = nz * c - nx * n;
        const k = 0.8 + 0.2 * Math.min(1, Math.max(0, (py - low) / 0.4)), t = inks[m.ink[i]];
        col[b] = t[0] * k; col[b + 1] = t[1] * k; col[b + 2] = t[2] * k;
      }
      for (const i of m.index) index[q++] = from + i;
    } else {
      const [w, h, d, x, y, z, color, turn] = s, p = unit.attributes.position.array, n = unit.attributes.normal.array, c = Math.cos(turn || 0), r = Math.sin(turn || 0);
      C.set(color);
      for (let i = 0; i < 72; i += 3, v++) {
        const b = v * 3, px = p[i] * w, pz = p[i + 2] * d, k = n[i + 1] < -0.5 ? 0.6 : p[i + 1] < 0 ? 0.88 : 1;
        pos[b] = px * c + pz * r + x; pos[b + 1] = p[i + 1] * h + y; pos[b + 2] = pz * c - px * r + z;
        N.set(n[i] * c + n[i + 2] * r, n[i + 1], n[i + 2] * c - n[i] * r); nor[b] = N.x; nor[b + 1] = N.y; nor[b + 2] = N.z;
        col[b] = C.r * k; col[b + 1] = C.g * k; col[b + 2] = C.b * k;
      }
      for (const i of unit.index.array) index[q++] = from + i;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(new THREE.BufferAttribute(index, 1)); geo.computeBoundingSphere();
  return geo;
}
