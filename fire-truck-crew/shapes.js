// Reads models.js: shapes made in Blender by tools/fire-art, each with its place in a texture that already holds light and shadow.
import * as THREE from './three.module.min.js';
import { MODELS } from './models.js';

const PLAIN = 0.8; // how bright the parts the game colors in were when they were baked
/** One model as a mesh shape. paints: a color for each part the game colors in. */
export function model(name, paints = {}) {
  const [n, count, scale, inks, normals, text] = MODELS[name], raw = Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer, geo = new THREE.BufferGeometry(); let at = 0;
  const take = (Kind, many) => { const a = new Kind(raw.slice(at, at + many * Kind.BYTES_PER_ELEMENT)); at += a.byteLength; return a; };
  const pos = Float32Array.from(take(Int16Array, n * 3), (v) => v * scale), uv = take(Uint16Array, n * 2), index = take(n > 65535 ? Uint32Array : Uint16Array, count), nor = normals ? take(Int8Array, n * 3) : null, ink = take(Uint8Array, n), col = new Float32Array(n * 3).fill(1), C = new THREE.Color();
  const tints = inks.map((k) => C.set(paints[k] ?? 0xffffff).toArray().map((v) => v / PLAIN)); ink.forEach((k, i) => { if (k) col.set(tints[k - 1], i * 3); });
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); if (nor) geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true));
  geo.setIndex(new THREE.BufferAttribute(index, 1)); geo.computeBoundingSphere(); geo.userData = { ink, inks }; return geo;
}
