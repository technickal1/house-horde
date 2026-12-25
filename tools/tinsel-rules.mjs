// Tinsel Trivia rules check, no browser:  node tools/tinsel-rules.mjs
import assert from 'node:assert/strict'; import { Quiz, deal, QUESTIONS, SPOTS } from '../tinsel-time/rules.js'; import { PACKS } from '../tinsel-time/packs.js';
let n = 1; const rnd = () => (n = n * 16807 % 2147483647) / 2147483647;
for (const p of PACKS) { // the questions themselves
  assert.ok(p.list.length >= QUESTIONS * 3, p.name); assert.equal(new Set(p.list.map(q => q.q)).size, p.list.length, 'no question twice');
  for (const q of p.list) { assert.equal(q.no.length, 2, q.q); assert.equal(new Set([q.a, ...q.no].map(x => x.toLowerCase())).size, 3, q.q); assert.ok(q.q.length <= 90 && q.more.length <= 90 && [q.a, ...q.no].every(a => a.length <= 26), 'too long: ' + q.q); }
  let seen = [], all = []; for (let i = 0; i < 4; i++) { const d = deal(p.list, seen, QUESTIONS, rnd); seen = d.seen; all.push(...d.picked.map(q => q.q)); } assert.equal(new Set(all).size, Math.min(40, p.list.length), 'four games before a question comes back');
}
// how often a tree fills, with every player right this often
const play = (people, skill, team = true) => { const ids = Array.from({ length: people }, (_, i) => 'p' + i), z = new Quiz({ questions: deal(PACKS[0].list, [], QUESTIONS, rnd).picked, team, who: () => ids, rnd }); let t = 0; while (z.phase !== 'end' && t < 2000) { if (z.phase === 'ask') for (const id of ids) if (rnd() < 0.1) z.answer(id, rnd() < skill ? z.q.right : (z.q.right + 1) % 3); z.step(0.5); t += 0.5; } assert.equal(z.phase, 'end'); assert.ok(z.hung.length <= SPOTS); return { z, t }; };
for (const people of [1, 2, 5, 12]) console.log(`${people} playing: ` + [0.33, 0.5, 0.6, 0.75].map(s => { let full = 0, hung = 0, mins = 0; for (let i = 0; i < 200; i++) { const { z, t } = play(people, s); full += z.full; hung += z.hung.length; mins += t / 60; } if (s === 0.75 && people > 1) assert.ok(full > 170, 'a family that knows most answers fills the tree'); if (s === 0.33) assert.ok(hung / 200 > 6, 'guessing still hangs some'); return `right ${s * 100}%: full ${full / 2}%, ${(hung / 200).toFixed(0)} up, ${(mins / 200).toFixed(1)} min`; }).join('; '));
// nobody waits for a phone that left, one answer each, and nobody at all still ends
const who = ['a', 'b'], z = new Quiz({ questions: PACKS[0].list.slice(0, 10), who: () => who, rnd }); assert.ok(z.answer('a', 0)); assert.ok(!z.answer('a', 1)); assert.ok(!z.answer('b', 3)); z.step(1); assert.equal(z.phase, 'ask'); who.pop(); z.step(1); assert.equal(z.phase, 'show'); assert.ok(!z.answer('b', 0), 'too late');
const none = new Quiz({ questions: PACKS[0].list.slice(0, 10), who: () => [], rnd }); for (let i = 0; i < 900; i++) none.step(1); assert.equal(none.phase, 'end'); assert.equal(none.hung.length, 0);
const r = play(3, 0.6, false).z; r.score = new Map([['p0', 4], ['p1', 7], ['p2', 7]]); assert.deepEqual(r.places(['p0', 'p1', 'p2', 'p3']).map(p => [p.id, p.place]), [['p1', 1], ['p2', 1], ['p0', 3], ['p3', 4]]);
console.log('all Tinsel Trivia rules pass');
