// Fence Hoppers balance: bots play many runs with no drawing. node tools/fence-sim.mjs [runs] [skill]
import assert from 'assert/strict'; import { Run, Bot, SKILLS, DOWN, LANE, HOP_AT } from '../fence-hoppers/run.js';
const N = +process.argv[2] || 40;
const KIND = { ace: { slip: 0, wob: 0.03 }, good: { slip: 0.04, wob: 0.09 }, okay: { slip: 0.09, wob: 0.15 }, kid: { slip: 0.2, wob: 0.24 } };
// a phone somebody put down: it stops standing in the team's way, and one press brings it back at the next fence
{ const run = new Run({ seats: [0, 1], skill: 'easy', seed: 3 }), bot = new Bot(0, { ...KIND.ace, seed: 3 }); let together = 0, back = 0;
  const go = t => { for (const end = run.time + t; run.time < end && !run.over;) { bot.think(run); run.step(1 / 60); for (const e of run.events) { if (e.k === 'together') together++; if (e.k === 'back') back++; } run.events.length = 0; run.gap = 100; run.stars = 0; } }; // (no Big Hop: that carries everyone)
  go(22); run.crash(run.players[1], { t: 'low', lane: 0 }); back = 0; go(30); assert.equal(run.players[1].act, 'ride', 'nobody there: they stay on a back'); assert.equal(back, 0);
  run.input(1, 'l'); go(14); assert.ok(back > 0, 'one press, and they are back at the next fence'); }
// a rider who hops at the fence counts: two who both hop are together even while one is carried
{ const run = new Run({ seats: [0, 1], skill: 'easy', seed: 5 }), bots = [0, 1].map(k => new Bot(k, { ...KIND.ace, seed: 5 })); let carried = 0;
  for (; run.time < 60 && !run.over; run.gap = 100) { const s = run.yardNow(); if (s && s.choices && !s.passed && run.toFence(run.players[0]) < 1.5 && run.toFence(run.players[0]) > 1 && run.players[1].act === 'run') run.ride(run.players[1]);
    for (const b of bots) b.think(run); const was = run.players[1].act; run.step(1 / 60); for (const e of run.events) if (e.k === 'together' && was === 'ride') carried++; run.events.length = 0; }
  assert.ok(carried > 0, 'a rider can hop with the team'); }
// a rider who grabs enough caps is down before the fence, in a lane, and not in the middle of something
{ const run = new Run({ seats: [0, 1], skill: 'easy', seed: 3 }), p = run.players[1]; run.time = 1; run.obs = []; run.ride(p); for (let i = 0; i < DOWN; i++) { assert.equal(p.act, 'ride'); run.coins.unshift(run.coins.pop()); Object.assign(run.coins[0], { d: run.dist + 1, x: p.on.x - LANE, y: p.on.y + 0.8, got: false, dig: null }); run.input(1, 'l'); p.x = p.on.x; run.pick(1 / 60); }
  assert.equal(p.climb, 0); assert.equal(p.act, 'hop', 'down again'); assert.ok(run.events.some(e => e.k === 'back' && e.early)); for (let i = 0; i < 90; i++) run.step(1 / 60); assert.equal(p.act, 'run'); assert.ok(Math.abs(p.lane) < 2 && p.y === 0); }
// a Big Hop that somebody misses costs one star, not all three
{ const run = new Run({ seats: [0, 1], skill: 'easy', seed: 3 }); run.stars = 3; for (; !run.fences;) { run.obs.length = 0; run.gap = 100; if (run.toFence(run.players[0]) < HOP_AT && !run.players[0].hop) run.input(0, 'u'); run.step(1 / 60); } assert.equal(run.stars, 2); assert.ok(run.events.some(e => e.k === 'missed' && !e.apart)); assert.ok(!run.big); }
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
