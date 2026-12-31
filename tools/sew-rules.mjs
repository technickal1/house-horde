// Sew Many's rules never break, and how long a quilt lasts:  node tools/sew-rules.mjs [quilts per bot]
// Plays whole quilts with three bots: one that sews any pair it sees, one like a person (a few good lines, not always the
// best) and one that hunts for long lines. Fails if a board ever breaks a rule or a quilt ends far too soon.
import assert from 'node:assert/strict'; import { Quilt, LEVELS, label } from '../sew-many/rules.js';
const seeded = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const RUNS = +process.argv[2] || 20, CAP = 900;

// ---- small boards worked out by hand ----
const board = (cells, level = 'medium') => { const q = new Quilt(level, { random: seeded(1) }); q.cells.fill(0); q.cells = q.cells.map((_, i) => cells[i] ?? (i % 2 ? 20 : 25) + Math.floor(i / 5) % 2); q.top = 30; return q; };
{ const q = board([1, 1, 2, 3, 1]);
  assert.equal(q.sew([0]), null, 'one patch is not a line'); assert.equal(q.sew([1, 2]), null, 'a line starts on two of the same'); assert.equal(q.sew([0, 4]), null, 'only patches that touch');
  assert.equal(q.sew([0, 1, 0]), null, 'no patch twice'); assert.equal(q.sew([0, 1, 3]), null, 'no jumping over'); assert.equal(q.makes([0, 1]), 2, '2 and 2 make 4'); assert.equal(q.makes([0, 1, 2, 3]), 4, '2, 2, 4 and 8 make 16');
  const score = q.score, r = q.sew([0, 1, 2]); assert.equal(r.e, 3); assert.equal(q.score - score, 8); assert.equal(q.cells[r.at], 3); assert.ok(q.undo()); assert.deepEqual(q.cells.slice(0, 5), [1, 1, 2, 3, 1]); assert.equal(q.score, score); assert.equal(q.undo(), false, 'one step back at a time'); }
{ const q = board([1, 20, 22, 24, 26, 20, 1]); assert.equal(q.sew([0, 6]).e, 2, 'corners touch'); }
{ const q = board([1, 1, 1]); assert.equal(q.makes([0, 1, 2]), 3, 'three 2s go up to 8'); }
{ const q = new Quilt('medium', { random: seeded(5) }), was = q.cells.slice(); q.sew(q.pair()); const mid = q.cells.slice(); q.turn(); assert.equal(q.w, 7); q.turn(); assert.deepEqual(q.cells, mid, 'turning twice changes nothing'); q.turn(); q.undo(); q.turn(); assert.deepEqual(q.cells, was, 'undo works after a turn'); }
{ const q = new Quilt('easy', { random: seeded(9) }); const s = JSON.parse(JSON.stringify(q.save())); assert.deepEqual(Quilt.from(s).cells, q.cells); assert.equal(Quilt.from(s).shakes, Infinity); for (const bad of [null, {}, { ...s, cells: [1] }, { ...s, level: 'constructor' }, { ...s, score: 'x' }]) assert.equal(Quilt.from(bad), null, 'a broken save is not used'); }
for (let e = 1; e < 60; e++) assert.ok(label(e).length <= 4, label(e)); assert.equal(new Set(Array.from({ length: 49 }, (_, i) => label(i + 1))).size, 49, 'every number reads differently');

// ---- whole quilts ----
function longest(q, tries, random) { let best = q.pair(); for (let t = 0; t < tries; t++) { const line = [Math.floor(random() * q.cells.length)]; for (;;) { const next = q.cells.map((_, i) => i).filter(i => q.canLink(line, i)); if (!next.length) break; line.push(next[Math.floor(random() * next.length)]); } if (line.length > 1 && line.length > best.length) best = line; } return best; }
const BOTS = { 'any pair': q => q.pair(), 'like a person': (q, r) => longest(q, 12, r), 'long lines': (q, r) => longest(q, 50, r) };
const mid = l => l.sort((a, b) => a - b)[l.length >> 1];
for (const level of Object.keys(LEVELS)) for (const [bot, think] of Object.entries(BOTS)) {
  const moves = [], tops = []; let shakes = 0, ended = 0;
  for (let s = 0; s < RUNS; s++) {
    const r = seeded(s * 77 + 3), q = new Quilt(level, { random: r }); let n = 0;
    for (; n < CAP; n++) {
      const st = q.state(); if (st === 'over') { ended++; break; } if (st === 'stuck') { shakes++; assert.ok(q.shake()); assert.ok(q.pair(), 'a shake always helps'); continue; }
      const line = think(q, r), was = q.cells.slice(), out = q.sew(line); assert.ok(out, 'a line the rules offer can be sewn');
      assert.equal(q.cells.length, 35); assert.ok(q.cells.every(e => Number.isInteger(e) && e >= q.floor), 'no patch under the smallest number'); assert.equal(q.cells[out.at], out.e); assert.ok(q.top - q.floor <= q.rule.span || q.floor === 1);
      out.from.forEach((f, i) => { if (f >= 0 && f !== out.was) assert.equal(was[f], q.cells[i], 'patches fall without changing'); });
    }
    moves.push(n); tops.push(q.top);
  }
  const m = mid(moves); console.log(`${level.padEnd(6)} ${bot.padEnd(13)} middle ${String(m).padStart(4)} moves${m >= CAP ? ' (stopped)' : ''}, shortest ${moves[0]}, ${ended} of ${RUNS} ended, biggest ${label(mid(tops))}, ${(shakes / RUNS).toFixed(1)} shakes`);
  if (level === 'easy') assert.equal(ended, 0, 'Easy never ends'); if (bot === 'like a person') assert.ok(m > 40, 'a quilt should last a while');
}
console.log('all good');
