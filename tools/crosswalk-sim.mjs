// Crosswalk Crew rules check and balance, no browser:  node tools/crosswalk-sim.mjs [runs] [level]
// Robots play whole walks with a guard who presses late, and the rules are checked on every step.
import assert from 'assert/strict';
import { Walk, WALKS, LEVELS, LINE, HALF } from '../crosswalk-crew/rules.js';
const runs = +process.argv[2] || 12, DT = 1 / 30;
/** late: seconds between the sign being ready and the press; smart: waits until the ambulance has gone and every neighbour is at the curb */
function play({ walk, level, hold, seed, late, crew = 3, smart, bots = true }) {
  const w = new Walk({ walk, level, hold, seed, crew: Array.from({ length: crew }, (_, i) => ({ id: i, bot: bots })) });
  let wait = late, again = 0;
  while (!w.over && w.time < 1500) {
    w.step(DT);
    for (const e of w.ev) if (e.k === 'again') again++; w.ev.length = 0;
    const s = w.street;
    // nobody is ever touched: no car in the crossing on a lane where someone is standing
    for (const h of w.crew) if (!w.safeRow(h.r) && !h.hop) for (const l of s.traffic) if (l.r === h.r) for (const c of l.cars) assert.ok(c.u + c.len / 2 < -HALF - 0.6 || c.u - c.len / 2 > HALF + 0.6, `car on the crossing with a hopper (${WALKS[walk].name}, street ${s.i}, u ${c.u})`);
    if (!w.safeRow(Math.round(w.guard.r))) for (const l of s.traffic) for (const c of l.cars) assert.ok(c.u + c.len / 2 < -HALF - 1.7 || c.u - c.len / 2 > HALF + 1.7, 'car next to the guard');
    for (const l of s.traffic) for (let i = 1; i < l.cars.length; i++) assert.ok(l.cars[i - 1].u - l.cars[i - 1].len / 2 >= l.cars[i].u + l.cars[i].len / 2 - 0.05, 'cars overlap');
    if (w.phase === 'play' && w.sign.state === 'ready' && !(smart && ((w.amb && w.amb.state !== 'gone') || w.folk.some((f) => f.state === 'away' || f.state === 'come')))) { wait -= DT; if (wait <= 0) { w.press(); wait = late; } }
  }
  return { over: w.over, time: w.time, stars: w.stars, again, stops: w.streets.map((s) => s.stops).join() };
}
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
for (const level of process.argv[3] ? [process.argv[3]] : Object.keys(LEVELS)) for (const [late, hold, smart] of [[1, 12, true], [1, 12, false], [6, 12, true], [6, 12, false], [6, 8, false], [4, 20, false]]) {
  const all = []; for (let walk = 0; walk < WALKS.length; walk++) for (let seed = 1; seed <= runs; seed++) all.push(play({ walk, level, hold, seed, late, smart, crew: 1 + (seed % 6) }));
  assert.ok(all.every((r) => r.over), 'every walk can be finished: ' + level + ' ' + hold);
  console.log(`${level.padEnd(8)} presses ${late}s late, sign up ${hold}s: ${smart ? 'waits for all' : 'eager        '} ${mean(all.map((r) => r.time / 60)).toFixed(1)} min, ${mean(all.map((r) => r.stops.split(',').reduce((a, b) => a + +b, 0))).toFixed(1)} stops, ${mean(all.map((r) => r.stars)).toFixed(1)}/15 stars, street restarts ${mean(all.map((r) => r.again)).toFixed(2)}   stops e.g. ${all[1].stops}`);
}
// nobody gets across without the guard, and nothing is lost by waiting
{ const w = new Walk({ level: 'dare', crew: [{ id: 0 }, { id: 1, bot: true }] }); for (let i = 0; i < 3000; i++) { w.step(DT); w.input(0, 0, 1); } assert.equal(w.at, 0); assert.ok(w.crew.every((h) => !w.across(h))); assert.equal(w.hearts, 3); }
// a player who puts the phone down is walked across
{ const w = new Walk({ crew: [{ id: 0 }] }); for (let i = 0; i < 3600 && !w.at; i++) { w.step(DT); if (w.sign.state === 'ready') w.press(); } assert.equal(w.at, 1, 'an idle hopper is helped across'); }
// a press while the arm rests counts once it has rested; presses while the sign is up change nothing
{ const w = new Walk({ crew: [{ id: 0 }], hold: 10 }); assert.ok(w.press()); w.step(DT); assert.ok(!w.press()); assert.equal(w.stops, 1); while (w.sign.state !== 'rest') w.step(DT); assert.ok(w.press()); assert.ok(!w.press()); while (w.sign.state === 'rest') w.step(DT); assert.equal(w.sign.state, 'up'); assert.equal(w.stops, 2); }
console.log('ok: rules hold');
