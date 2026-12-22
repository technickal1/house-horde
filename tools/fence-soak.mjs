// Fence Hoppers soak: bots and random button mashing play long runs in a browser (logic and scene, few frames drawn).
// Looks for page errors, NaN positions, leaked objects, and reports draw calls and triangles. Serve the repo on 8765 first.
// node tools/fence-soak.mjs [players] [seconds of play] [hi|lo] [blocks|paper]
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
const [,, n = '6', secs = '240', q = 'lo', look = 'blocks'] = process.argv, b = await chromium.launch(), p = await b.newPage({ viewport: { width: 640, height: 360 } }), errs = [];
p.on('pageerror', e => errs.push(e.stack.slice(0, 300))); await p.goto(`http://localhost:8765/fence-hoppers/index.html?play&seed=5&look=${look}#still,${q}`); await p.waitForFunction(() => window.fhDebug);
const r = await p.evaluate(async ([n, secs]) => {
  const D = fhDebug, out = { runs: 0, calls: 0, tris: 0, sumC: 0, sumT: 0, k: 0, nan: 0, yards: {}, fences: 0, ms: 0 }; for (let i = 1; i < n; i++) D.newSeat(); D.save.skill = 'normal'; D.begin(); D.setBots({ slip: 0.05, wob: 0.1 });
  for (let t = 0; t < secs; t += 0.5) {
    if (D.mode === 'end') { out.fences += D.run.fences; D.begin(); D.setBots({ slip: 0.05, wob: 0.1 }); out.runs++; }
    if (Math.random() < 0.3) D.key(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'][Math.random() * 4 | 0], D.seats[Math.random() * n | 0].n);
    const a = performance.now(); D.advance(0.5); out.ms += performance.now() - a; const i = D.info(); out.calls = Math.max(out.calls, i.calls); out.tris = Math.max(out.tris, i.tris); out.sumC += i.calls; out.sumT += i.tris; out.k++; out.pools = i.pools; const y = D.run.yardNow(); if (y) out.yards[y.yard] = (out.yards[y.yard] || 0) + 1;
    for (const q of D.run.players) if (!isFinite(q.x + q.y + D.run.dist)) out.nan++;
    if (t % 20 === 0) await new Promise(r => setTimeout(r));
  }
  out.avgCalls = Math.round(out.sumC / out.k); out.avgTris = Math.round(out.sumT / out.k); return out;
}, [+n, +secs]);
console.log(JSON.stringify(r)); console.log(errs.length ? errs.slice(0, 3).join('\n') : 'no errors'); await b.close(); if (errs.length || r.nan) process.exit(1);
