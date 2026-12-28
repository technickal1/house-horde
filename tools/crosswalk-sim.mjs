// Crosswalk Crew rules check, no browser:  node tools/crosswalk-sim.mjs [runs]
// Robots play whole walks with a guard who presses late, and the rules are checked on every step.
import assert from 'assert/strict';
import { Walk, WALKS, HALF } from '../crosswalk-crew/rules.js';
const runs = +process.argv[2] || 12, DT = 1 / 30;
/** late: seconds between the guard being needed and the press */
function play({ walk, seed, late, crew = 3 }) {
  const w = new Walk({ walk, seed, crew: Array.from({ length: crew }, (_, i) => ({ id: i, bot: true })) }); let wait = late, taps = 0;
  while (!w.over && w.time < 1500) {
    const g = w.guard.r; w.step(DT); assert.ok(Math.abs(w.guard.r - g) < 0.1, 'the guard walks, never jumps'); w.ev.length = 0; const s = w.street;
    // nobody is ever touched: no car in the crossing while a hopper or the guard is in the road
    const out = w.crew.some((h) => !w.safeRow(h.r)) || (w.guard.r > s.base - 0.5 && w.guard.r < s.base + s.n - 0.5);
    if (out) for (const l of s.traffic) for (const c of l.cars) assert.ok(c.u + c.len / 2 < -HALF - 1.7 || c.u - c.len / 2 > HALF + 1.7, `car on the crossing (${WALKS[walk].name}, street ${s.i}, u ${c.u})`);
    for (const l of s.traffic) for (let i = 1; i < l.cars.length; i++) assert.ok(l.cars[i - 1].u - l.cars[i - 1].len / 2 >= l.cars[i].u + l.cars[i].len / 2 - 0.05, 'cars overlap');
    if (w.phase === 'play' && !w.sign.go) { wait -= DT; if (wait <= 0) { assert.ok(w.press()); taps++; wait = late; } }
  }
  assert.ok(w.over, 'every walk can be finished'); assert.equal(taps, 2 * w.streets.length, 'two presses a street'); return { time: w.time, found: w.found / w.lost };
}
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
for (const late of [0.6, 2, 6]) {
  const all = []; for (let walk = 0; walk < WALKS.length; walk++) for (let seed = 1; seed <= runs; seed++) all.push(play({ walk, seed, late, crew: 1 + (seed % 6) }));
  console.log(`presses ${late}s late: ${mean(all.map((r) => r.time / 60)).toFixed(1)} min, found ${(mean(all.map((r) => r.found)) * 100).toFixed(0)}%`);
}
// nobody steps out until the guard has: not with the sign down, and not with it only up
{ const w = new Walk({ crew: [{ id: 0 }, { id: 1, bot: true }] }), push = () => { for (let i = 0; i < 1500; i++) { w.step(DT); w.input(0, 0, 1); } assert.ok(w.crew.every((h) => h.r < w.street.base)); }; push(); w.press(); push(); assert.equal(w.sign.state, 'up'); assert.ok(w.guard.r < w.street.base - 1); w.press(); for (let i = 0; i < 120; i++) w.step(DT); assert.equal(w.input(0, 0, 1), 'hop'); }
// both presses straight away: the guard still waits for the cars
{ const w = new Walk({ crew: [{ id: 0 }] }); for (let i = 0; i < 300; i++) w.step(DT); assert.ok(w.press()); assert.ok(w.press()); assert.ok(!w.press()); w.step(DT); assert.equal(w.sign.state, 'up'); for (let i = 0; i < 300; i++) w.step(DT); assert.ok(w.sign.clear); }
// a player who puts the phone down is walked across
{ const w = new Walk({ crew: [{ id: 0 }] }); w.press(); w.press(); for (let i = 0; i < 1800 && !w.at; i++) w.step(DT); assert.equal(w.at, 1, 'an idle hopper is helped across'); }
// a hopper who only wanders is brought over in the end, and helpers leave the lost things to people
{ const w = new Walk({ crew: [{ id: 0 }, { id: 1, bot: true }] }); w.press(); w.press(); let k = 0; for (let i = 0; i < 2600 && !w.at; i++) { w.step(DT); if (i % 15 === 0 && w.open < 60) { w.input(0, k++ % 2 ? 1 : -1, 0); assert.equal(w.found, 0); } } assert.equal(w.at, 1); }
// once a street is done its cars leave and it stays empty
{ const w = new Walk({ crew: [{ id: 0, bot: true }] }); while (!w.at) { if (!w.sign.go) w.press(); w.step(DT); } for (let i = 0; i < 720; i++) w.step(DT); assert.equal(w.streets[0].traffic.reduce((n, l) => n + l.cars.length, 0), 0); }
// a press while the crew is crossing calls them over: helpers hurry, and it is never a wasted press
{ const over = (call) => { const w = new Walk({ crew: [{ id: 0, bot: true }, { id: 1, bot: true }] }); w.press(); w.press(); for (let i = 0; !w.at; i++) { w.step(DT); if (call && w.sign.clear && w.phase === 'play' && i % 30 === 0) assert.ok(w.press()); } return w.time; }, a = over(false), b = over(true); assert.ok(b < a - 1, `called over: ${b.toFixed(1)}s against ${a.toFixed(1)}s`); }
console.log('ok: rules hold');
