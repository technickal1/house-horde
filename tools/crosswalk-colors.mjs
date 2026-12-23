// Checks the hopper colours as people with colour blindness see them (Machado 2009, full strength), as CIE Lab distance.
//   node tools/crosswalk-colors.mjs
import { readFileSync } from 'fs'; import assert from 'assert/strict';
const src = readFileSync(new URL('../crosswalk-crew/art.js', import.meta.url), 'utf8'), looks = [...src.matchAll(/name: '(\w+)', shape: '(\w+)', color: '(#\w+)', dark: '#\w+', hat: '(\w+)'/g)].map((m) => ({ name: m[1], shape: m[2], color: m[3], hat: m[4] }));
const SEES = { typical: [1, 0, 0, 0, 1, 0, 0, 0, 1], protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998], deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881], tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039] };
const lin = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)), f = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
const lab = ([r, g, b]) => { const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
assert.equal(looks.length, 6); assert.equal(new Set(looks.map((l) => l.shape)).size, 6); assert.equal(new Set(looks.map((l) => l.hat)).size, 6); assert.ok(!looks.some((l) => /star|heart/.test(l.shape)));
for (const [who, m] of Object.entries(SEES)) {
  const L = looks.map((l) => { const c = lin(l.color); return lab([0, 3, 6].map((i) => Math.min(1, Math.max(0, m[i] * c[0] + m[i + 1] * c[1] + m[i + 2] * c[2])))); }); let low = [1e9];
  for (let i = 0; i < 6; i++) for (let k = 0; k < i; k++) { const d = Math.hypot(...L[i].map((v, a) => v - L[k][a])); if (d < low[0]) low = [d, looks[i].name, looks[k].name]; }
  console.log(`${who.padEnd(8)} closest pair ${low[1]} and ${low[2]}: ${low[0].toFixed(0)}`); assert.ok(low[0] > 15, who + ': two hoppers look too alike');
}
console.log('ok: six colours, six shapes, six hats');
