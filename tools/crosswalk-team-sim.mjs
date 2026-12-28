// Crosswalk Crew Teamwork rules check, no browser:  node tools/crosswalk-team-sim.mjs [runs]
// Robots, robots with made-up players, and players who do nothing or only get in the way all finish, and no car ever
// comes near anybody.
import assert from 'assert/strict';
import { WALKS, HALF } from '../crosswalk-crew/rules.js';
import { TeamWalk } from '../crosswalk-crew/team.js';
const runs = +process.argv[2] || 12, DT = 1 / 30;
function play({ walk, seed, bots = 0, folk = 0, act = () => {}, cap = 1500 }) {
  const crew = [...Array.from({ length: folk }, (_, i) => ({ id: 'p' + i })), ...Array.from({ length: bots }, (_, i) => ({ id: 'b' + i, bot: true }))], w = new TeamWalk({ walk, seed, crew }); let k = 0;
  while (!w.over && w.time < cap) {
    for (let i = 0; i < folk; i++) act(w, w.who('p' + i), k, i); w.step(DT); k++; w.ev.length = 0; assert.equal(typeof w.say(), 'string');
    for (const h of w.crew) { const p = w.part(h.r) || (h.hop && w.part(h.hop.fr)); if (!p || w.phase === 'done') continue; for (const l of w.street.traffic) if (l.part === p) for (const c of l.cars) assert.ok(c.u + c.len / 2 < -HALF - 1.7 || c.u - c.len / 2 > HALF + 1.7, `car on the crossing (${WALKS[walk].name}, street ${w.at}, u ${c.u})`); }
    for (const l of w.street.traffic) for (let i = 1; i < l.cars.length; i++) assert.ok(l.cars[i - 1].u - l.cars[i - 1].len / 2 >= l.cars[i].u + l.cars[i].len / 2 - 0.05, 'cars overlap');
  }
  assert.ok(w.over, `finished (${WALKS[walk].name}, seed ${seed}, street ${w.at}, ${w.say()}, ${JSON.stringify(w.crew.map((h) => [h.id, h.x, h.r]))})`); return { time: w.time, found: w.found / w.lost, who: w.crew.map((h) => h.finds) };
}
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
function table(name, o, n = runs) { const all = []; for (let walk = 0; walk < WALKS.length; walk++) for (let seed = 1; seed <= n; seed++) all.push(play({ walk, seed, ...(typeof o === 'function' ? o(seed) : o) })); console.log(`${name.padEnd(34)} ${mean(all.map((r) => r.time / 60)).toFixed(1)} min (longest ${Math.max(...all.map((r) => r.time / 60)).toFixed(1)}), found ${(mean(all.map((r) => r.found)) * 100).toFixed(0)}%`); return all; }
for (const r of table('helpers only, 2 to 6', (s) => ({ bots: 2 + (s % 5) }))) assert.equal(r.found, 1);
// a made-up player, with its own idea of how to play: fetch while a road is open, hold a sign when nobody else is
function sense(w, h) {
  const a = w.active, z = w.zone(h), near = (q) => Math.abs(q.x - h.x) + Math.abs(q.r - h.r), it = w.left(a).sort((p, q) => near(p) - near(q))[0], me = (list) => list.filter((o) => !o.bot)[0] === h, hold = (q) => (h.r !== q.r ? [0, Math.sign(q.r - h.r)] : h.x !== q.x ? [Math.sign(q.x - h.x), 0] : null), to = (q) => (q.x !== h.x ? [Math.sign(q.x - h.x), 0] : [0, Math.sign(q.r - h.r)]);
  if (z % 1) return it && w.part(h.r) === a ? to(it) : [0, 1];
  if (z > a.k) { const same = w.crew.filter((o) => w.zone(o) > a.k); return !same.some((o) => o !== h && w.on(a, o)) && me(same) ? hold(a.far) : null; }
  if (z < a.k) return [0, 1];
  if (!w.heldFor(a, h)) return me(w.crew.filter((o) => w.zone(o) === z)) || !w.crew.some((o) => o !== h && w.zone(o) === z) ? hold(a.near) : null;
  if (!a.quiet || (w.on(a, h) && w.crew.some((o) => o !== h && w.zone(o) <= a.k + 0.5 && !w.on(a, o)))) return null;
  return h.r < a.base - 1 ? [0, 1] : it && it.x !== h.x ? to(it) : [0, 1];
}
const keen = (w, h, k, i) => { if (k % 14 !== i * 3 || h.hop || w.phase !== 'play') return; const d = sense(w, h); if (d) w.input(h.id, ...d); };
table('one keen player and a helper', { folk: 1, bots: 1, act: keen }); table('four keen players', { folk: 4, act: keen });
// one who only ever hops forward, one who stands on the first sign for good, one who has put the phone down
const push = (w, h, k) => { if (k % 12 === 0) w.input(h.id, 0, 1); }; const quick = (rows, most) => { const t = mean(rows.map((r) => r.time / 60)); assert.ok(t < most, `takes ${t.toFixed(1)} minutes, more than ${most}`); return rows; };
quick(table('one who only hops forward', { folk: 1, bots: 1, act: push }), 3); quick(table('two who only hop forward', { folk: 2, act: push, cap: 3000 }), 3.5);   // (a remote that only presses OK, a phone that only taps)
// the one button in Teamwork (OK, Space or a tap): it hops wherever that player is needed, so one button plays all of it
const tap = (w, h, k, i) => { if (k % 24 === i * 5) w.useful(h.id); }; quick(table('one who only taps', { folk: 1, bots: 1, act: tap }), 3.2); for (const r of quick(table('two who only tap', { folk: 2, act: tap }), 3.5)) assert.equal(r.found, 1); quick(table('six who only tap', { folk: 6, act: tap }), 4);
table('nobody there', { folk: 2 }); table('one gone, one keen', { folk: 2, act: (w, h, k, i) => { if (i) keen(w, h, k, i); } });
const wander = (w, h, k, i) => { if (k % 11 === i) { const d = [[0, 1], [0, -1], [1, 0], [-1, 0]][Math.floor(w.rnd() * 4)]; w.input(h.id, ...d); } }; quick(table('two who wander, two helpers', { folk: 2, bots: 2, act: wander, cap: 6000 }, 6), 12); quick(table('one who wanders, three keen', { folk: 4, act: (w, h, k, i) => (i ? keen : wander)(w, h, k, i), cap: 3000 }), 6);
// nobody can leave the curb alone, not even off the sign itself
{ const w = new TeamWalk({ crew: [{ id: 'a' }, { id: 'b' }] }), a = w.who('a'), p = w.street.parts[0]; a.x = p.near.x; for (let i = 0; i < 200; i++) w.step(DT); assert.ok(p.quiet); assert.equal(w.input('a', 0, 1), 'wait'); assert.equal(w.input('b', 0, 1), 'hop'); }
// one sign is asked for at a time, and only the road being done shows its signs; somebody who joins late starts beside the others
{ const w = new TeamWalk({ crew: [{ id: 'a', bot: true }, { id: 'b', bot: true }], walk: 1 }), seen = new Set(); while (!(w.at === 1 && w.active.k === 1)) { w.step(DT); seen.add(w.need); assert.ok(w.phase !== 'play' || w.shown(w.active)); } assert.deepEqual([...seen].sort(), ['far', 'near', null]); assert.ok(!w.shown(w.street.parts[0]));
  const c = w.join('c'); assert.equal(c.r, w.active.base - 1); assert.equal(w.zone(c), 1); assert.equal(w.active.k, 1, 'nobody has to go back for them'); assert.equal(typeof w.sayTo('c'), 'string'); }
console.log('ok: Teamwork rules hold');
