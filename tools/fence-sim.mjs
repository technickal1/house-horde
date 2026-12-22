// Fence Hoppers balance: bots play many runs with no drawing. node tools/fence-sim.mjs [runs] [skill]
import { Run, Bot, SKILLS } from '../fence-hoppers/run.js';
const N = +process.argv[2] || 40;
const KIND = { ace: { slip: 0, wob: 0.03 }, good: { slip: 0.04, wob: 0.09 }, okay: { slip: 0.09, wob: 0.15 }, kid: { slip: 0.2, wob: 0.24 } };
const med = a => a.sort((x, y) => x - y)[a.length >> 1];
for (const skill of process.argv[3] ? [process.argv[3]] : Object.keys(SKILLS)) for (const [kind, o] of Object.entries(KIND)) for (const n of kind === 'okay' || kind === 'kid' ? [1, 2, 4, 6] : [1]) {
  const F = [], T = [], P = [], B = [], C = [], X = [], K = {}; let first = [];
  for (let i = 0; i < N; i++) {
    const ids = Array.from({ length: n }, (_, k) => k), run = new Run({ seats: ids, skill, seed: i + 1 }), bots = ids.map(k => new Bot(k, { ...o, seed: i + 1 }));
    let big = 0, fb = 0;
    while (!run.over && run.time < 420) { for (const b of bots) b.think(run); run.step(1 / 60); for (const e of run.events) { if (e.k === 'big') { big++; if (!fb) fb = run.time; } if (e.k === 'crash') K[e.o.t] = (K[e.o.t] || 0) + 1; } run.events.length = 0; }
    F.push(run.fences); T.push(run.time); P.push(run.players.reduce((s, p) => s + p.stats.perfect, 0) / n / Math.max(1, run.fences)); B.push(big); C.push(run.caps); X.push(run.players.reduce((s, p) => s + p.stats.close, 0) / n); if (fb) first.push(fb);
  }
  console.log(skill.padEnd(7), kind.padEnd(5), n + 'p', 'fences', String(med(F)).padStart(3), 'time', med(T).toFixed(0).padStart(4), 'perfect', med(P).toFixed(2), 'big', (B.reduce((a, b) => a + b) / N).toFixed(1), 'firstBig', first.length ? med(first).toFixed(0) : '-', 'caps', med(C), 'close', med(X).toFixed(0), JSON.stringify(K));
}
