// node pack-street.mjs out.js name=file.glb ... : packs still .glb models into one small module for Leap Street (read by leap-street/shapes.js).
// Each corner is 10 bytes: place (3 x int16, 1/2000 of a square), direction (3 x int8), colour number. Drops what can never be seen: undersides (the camera
// looks down) and triangles buried inside another block of the same model.
import fs from 'fs'; import { createRequire } from 'module'; import { PNG } from 'pngjs'; import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const STREET = createRequire(import.meta.url)('./' + (process.env.SET || 'street') + '.js'), [dst, ...jobs] = process.argv.slice(2), io = new NodeIO().registerExtensions(ALL_EXTENSIONS), out = {}, colours = [];
const srgb = v => Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)), hex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
for (const job of jobs) {
  const [name, src] = job.split('='), d = await io.read(src), seen = new Map(), V = [], I = [], blocks = /blender/.test(src) ? [] : STREET[name].filter(b => !b[7]); let all = 0;
  const hidden = t => blocks.some(b => t.every(p => [0, 1, 2].every(i => Math.abs(p[i] - b[i]) < b[i + 3] / 2 - .02)));
  for (const n of d.getRoot().listNodes()) {
    const m = n.getMesh(); if (!m) continue; const w = n.getSkin() ? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] : n.getWorldMatrix(), mul = (v, k) => [0, 1, 2].map(i => w[i] * v[0] + w[4 + i] * v[1] + w[8 + i] * v[2] + k * w[12 + i]);
    for (const pr of m.listPrimitives()) {
      const P = pr.getAttribute('POSITION'), N = pr.getAttribute('NORMAL'), T = pr.getAttribute('TEXCOORD_0'), ix = pr.getIndices(), mt = pr.getMaterial(), tx = mt?.getBaseColorTexture(); let im;
      if (tx) { const b = Buffer.from(tx.getImage()); im = PNG.sync.read(b.subarray(0, b.indexOf('IEND') + 8)); }
      for (let t = 0; t < (ix ? ix.getCount() : P.getCount()); t += 3) {
        const id = [0, 1, 2].map(k => ix ? ix.getScalar(t + k) : t + k), p = id.map(i => mul(P.getElement(i, []), 1)), q = id.map(i => mul(N.getElement(i, []), 0)); all++;
        if (q.every(v => v[1] < -.6) || hidden(p)) continue;
        let c; if (im) { const s = id.map(i => T.getElement(i, [])), at = k => Math.min(im.width - 1, Math.floor((s[0][k] + s[1][k] + s[2][k]) / 3 * im.width)), o = 4 * (at(1) * im.width + at(0)); c = hex([...im.data.subarray(o, o + 3)]); } else c = hex(mt.getBaseColorFactor().slice(0, 3).map(srgb));
        c = { '#ff00ff': 'paint', '#b400b4': 'paint2' }[c] || c; if (!colours.includes(c)) colours.push(c);
        for (let k = 0; k < 3; k++) { const l = Math.hypot(...q[k]), v = [...p[k].map(x => Math.round(x * 2000)), ...q[k].map(x => Math.round(x / l * 127)), colours.indexOf(c)], key = v.join(); if (!seen.has(key)) { seen.set(key, V.length); V.push(v); } I.push(seen.get(key)); }
      }
    }
  }
  const b = Buffer.alloc(V.length * 10 + I.length * 2); V.forEach((v, i) => { for (let k = 0; k < 3; k++) { b.writeInt16LE(v[k], i * 10 + k * 2); b.writeInt8(v[3 + k], i * 10 + 6 + k); } b.writeUInt8(v[6], i * 10 + 9); }); I.forEach((v, i) => b.writeUInt16LE(v, V.length * 10 + i * 2));
  out[name] = [V.length, b.toString('base64')]; console.log(name.padEnd(7), 'made', all, 'drawn', I.length / 3, 'corners', V.length, 'bytes', b.length);
}
fs.writeFileSync(dst, `// Made by tools/3d/build-${process.env.SET || 'street'}.sh. Don't edit by hand: change tools/3d/${process.env.SET || 'street'}.js and build again.\nexport const COLOURS = ${JSON.stringify(colours)};\nexport const MODELS = ${JSON.stringify(out)};\n`.replaceAll('],"', '],\n"')); console.log(dst, (fs.statSync(dst).size / 1024).toFixed(1) + ' KB');
