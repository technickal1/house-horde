// node glb-to-tris.mjs in.glb out.js NAME : a still model as flat-coloured triangles, for a renderer that takes one colour per triangle.
// Writes window.NAME = { p: [9 numbers per triangle, metres], c: [r, g, b per triangle, 0..255] }, wound counter-clockwise from outside.
// Colour = material colour x vertex colour x the texture's pixel at the triangle's middle, so small painted details are lost: model them instead.
import fs from 'fs'; import path from 'path'; import { PNG } from 'pngjs'; import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const [src, dst, name] = process.argv.slice(2), d = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(src), P = [], C = [];
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, srgb = v => Math.round(255 * Math.min(1, v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)), png = new Map();
for (const n of d.getRoot().listNodes()) {
  const m = n.getMesh(), w = n.getWorldMatrix(); if (!m) continue; const at = v => [0, 1, 2].map(i => w[i] * v[0] + w[4 + i] * v[1] + w[8 + i] * v[2] + w[12 + i]);
  for (const pr of m.listPrimitives()) {
    const pos = pr.getAttribute('POSITION'), col = pr.getAttribute('COLOR_0'), uv = pr.getAttribute('TEXCOORD_0'), ix = pr.getIndices(), mt = pr.getMaterial(), base = mt?.getBaseColorFactor() || [1, 1, 1, 1], tx = mt?.getBaseColorTexture();
    if (tx && !png.has(tx)) { const b = Buffer.from(tx.getImage()); png.set(tx, PNG.sync.read(b.subarray(0, b.indexOf('IEND') + 8))); } // (Blockbench pads its PNGs, which pngjs refuses)
    const im = tx && png.get(tx), N = ix ? ix.getCount() : pos.getCount();
    for (let t = 0; t < N; t += 3) {
      const id = [0, 1, 2].map(k => ix ? ix.getScalar(t + k) : t + k), c = base.slice(0, 3); let clear = false;
      if (col) { const s = id.map(i => col.getElement(i, [])); for (let k = 0; k < 3; k++) c[k] *= (s[0][k] + s[1][k] + s[2][k]) / 3; }
      if (im) { const s = id.map(i => uv.getElement(i, [])), wrap = (v, n) => Math.min(n - 1, Math.floor((v - Math.floor(v)) * n)), o = 4 * (wrap((s[0][1] + s[1][1] + s[2][1]) / 3, im.height) * im.width + wrap((s[0][0] + s[1][0] + s[2][0]) / 3, im.width)); clear = im.data[o + 3] < 128; for (let k = 0; k < 3; k++) c[k] *= lin(im.data[o + k] / 255); }
      if (clear) continue; for (const i of id) P.push(...at(pos.getElement(i, [])).map(v => +v.toFixed(3))); C.push(...c.map(srgb));
    }
  }
}
fs.writeFileSync(dst, `window.${name}=${JSON.stringify({ p: P, c: C })};\n`); console.log(path.basename(dst), C.length / 3, 'triangles', (fs.statSync(dst).size / 1024).toFixed(0) + ' KB');
