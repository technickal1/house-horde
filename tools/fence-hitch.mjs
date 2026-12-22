// Fence Hoppers stutter and leak check: nothing may be compiled in the middle of a run (each one is a visible stutter on
// a TV), and playing again and again may not pile things up. Serve the repo first:
//   python3 -m http.server 8765   then:  node tools/fence-hitch.mjs [hi|lo] [blocks|paper]
import { createRequire } from 'module'; import assert from 'assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright'), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 320, height: 180 } }), errors = [];
p.on('pageerror', e => errors.push(e.message));
await p.addInitScript(() => { const G = WebGL2RenderingContext.prototype; window.gl = { made: 0, programs: 0, buffers: 0, textures: 0 }; for (const [k, n] of [['programs', 'Program'], ['buffers', 'Buffer'], ['textures', 'Texture']]) { const c = G['create' + n], d = G['delete' + n]; G['create' + n] = function () { gl[k]++; if (n === 'Program') gl.made++; return c.call(this); }; G['delete' + n] = function (x) { if (x) gl[k]--; return d.call(this, x); }; } });
await p.goto(`http://localhost:8765/fence-hoppers/index.html?play&seed=6&look=${process.argv[3] || 'blocks'}#still,${process.argv[2] || 'lo'}`); await p.waitForFunction(() => window.fhDebug);
await p.evaluate(() => Promise.all([document.fonts.ready, fhDebug.looks])); await p.waitForTimeout(300);
const late = await p.evaluate(() => { const D = fhDebug, out = []; while (D.seats.length < 4) D.newSeat(); D.advance(0.5); let was = gl.made; D.begin(); D.setBots({ slip: 0.05, wob: 0.05 }); for (let i = 0; i < 110 && !D.run.over; i++) { D.advance(1.5); if (gl.made > was) { out.push(`${gl.made - was} at ${(i * 1.5).toFixed(0)} s, in ${D.run.yardNow().yard}`); was = gl.made; } } out.push('played ' + D.run.fences + ' fences'); return out; });
console.log(late.join('\n')); assert.equal(late.length, 1, 'something was compiled in the middle of a run');
const rounds = await p.evaluate(() => { const D = fhDebug, out = []; for (let r = 0; r < 4; r++) { D.begin(); D.advance(20); D.pause(); [...document.querySelectorAll('.row')].pop().click(); D.advance(1); out.push({ buffers: gl.buffers, textures: gl.textures, programs: gl.programs, dom: document.querySelectorAll('*').length }); } return out; });
console.log('after each game:', rounds.map(r => Object.values(r).join('/')).join('  ')); for (const k in rounds[0]) assert.ok(rounds[3][k] <= rounds[1][k] * 1.02 + 2, k + ' keeps growing');
assert.deepEqual(errors, []); console.log('ok: no stutters, no leaks'); await b.close();
