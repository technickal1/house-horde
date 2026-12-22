// Is there always a way through? A bot that never slips plays 30 long runs on each level; it should hardly ever crash.
// node tools/fence-fair.mjs [runs] [easy|normal|wild]
import { Run, Bot } from '../fence-hoppers/run.js';
const runs = +process.argv[2] || 30; let bad = false;
for (const skill of process.argv[3] ? [process.argv[3]] : ['easy', 'normal', 'wild']) {
  let crashes = 0, mins = 0;
  for (let i = 0; i < runs; i++) {
    const run = new Run({ seed: i + 100, skill }), bot = new Bot(0, { slip: 0, wob: 0.02, seed: i });
    while (!run.over && run.time < 300) {
      bot.think(run); run.step(1 / 60);
      for (const e of run.events) if (e.k === 'crash') { crashes++; console.log(`  ${skill} seed ${i + 100} at ${run.time.toFixed(1)}s: ${e.o.t} in lane ${e.o.lane}`); }
      run.events.length = 0;
    }
    mins += run.time / 60;
  }
  console.log(`${skill}: ${crashes} crashes in ${mins.toFixed(0)} minutes`); if (crashes > mins / 20) bad = true;
}
// and a clumsy pair must never end up running along inside a wagon or a bus
let inside = 0;
for (let i = 0; i < 25; i++) {
  const run = new Run({ seed: i + 1, skill: 'normal', seats: [0, 1] }), bots = [0, 1].map(k => new Bot(k, { slip: 0.3, wob: 0.2, seed: i + k }));
  while (!run.over && run.time < 200) {
    for (const b of bots) b.think(run); run.step(1 / 60); run.events.length = 0;
    for (const p of run.players) { const pd = run.dist + p.off; if (p.act !== 'ride' && p.act !== 'hop' && run.obs.some(o => o.t === 'plat' && !o.ramp && Math.abs(pd - o.d) < o.len / 2 - 1 && Math.abs(p.x - o.lane * 2.4) < 0.6 && p.y < run.topOf(o, pd) - 0.5) && !(p.y > p.wasY)) inside++; p.wasY = p.y; } // (climbing up on top is fine)
  }
}
if (inside) { console.log(`FAIL: ${inside} frames inside a long thing`); bad = true; }
console.log(bad ? 'FAIL: see above' : 'ok: there is always a way through'); process.exit(bad ? 1 : 0);
