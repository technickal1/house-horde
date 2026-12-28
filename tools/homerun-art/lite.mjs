// Adds a lighter version of the big models to home-run-crew/models.js, for the TV: the same corners with fewer triangles (l, next to i).
//   node lite.mjs ../../home-run-crew/models.js      Needs meshoptimizer (npm install in tools/3d). build.sh runs it.
import { readFileSync, writeFileSync } from 'node:fs'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const { MeshoptSimplifier: S } = await import(pathToFileURL(createRequire(new URL('../3d/package.json', import.meta.url)).resolve('meshoptimizer')).href); await S.ready;
const KEEP = { body0: 0.6, body1: 0.6, body2: 0.6, body3: 0.6, body4: 0.6, body5: 0.6, dog: 0.6, machine: 0.6, ball: 0.4, hand: 0.5, yard: 0.75 }, file = process.argv[2]; // the part of the triangles that stays
const text = readFileSync(file, 'utf8'), at = text.indexOf('{"'), M = JSON.parse(text.slice(at, text.lastIndexOf('}') + 1)), raw = s => { const b = Buffer.from(s, 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
for (const [name, part] of Object.entries(KEEP)) {
  const m = M[name], P = Float32Array.from(new Int16Array(raw(m.p)), v => v / 32767), I = Uint32Array.from(new Uint16Array(raw(m.i))), N = new Int8Array(raw(m.n)), C = new Uint8Array(raw(m.c)), n = P.length / 3, A = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { A[i * 6 + k] = N[i * 3 + k] / 127; A[i * 6 + 3 + k] = C[i * 3 + k] / 255; } // bends and colours count too, so faces and signs keep their edges
  const lock = name.startsWith('body') ? Uint8Array.from({ length: n }, (_, i) => +(P[i * 3 + 1] * m.size < -0.2 && P[i * 3 + 2] * m.size > 0.2 && P[i * 3 + 2] * m.size < 1.4)) : null; // the bib just peeps out of the tummy, so the front stays exactly as it was
  const [l, off] = S.simplifyWithAttributes(I, P, 3, A, 6, [0.3, 0.3, 0.3, 1, 1, 1], lock, Math.floor(I.length * part / 3) * 3, name === 'ball' || name === 'hand' ? 0.05 : 0.009); m.l = Buffer.from(Uint16Array.from(l).buffer).toString('base64'); console.log('LITE', name, I.length / 3, 'to', l.length / 3, 'off by', off.toFixed(4));
}
writeFileSync(file, text.slice(0, at).replace(/( i: triangles)(?:, l: [^;]*)?;/, '$1, l: fewer triangles for the TV;') + JSON.stringify(M) + ';\n');
