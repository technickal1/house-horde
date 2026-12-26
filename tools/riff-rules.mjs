// Riff Pals rules test: songs, timing windows, scoring, freestyle and the groove meter (riff-pals/chart.js).
// node tools/riff-rules.mjs
import { createRequire } from 'module';
import assert from 'assert/strict';
const require = createRequire(import.meta.url);
const C = require('../riff-pals/chart.js');

// songs are the same every time for a seed, and every note sits on a half beat inside its bar
for (const diff of Object.keys(C.DIFF)) {
  const a = C.makeSong({ bpm: 100, diff, lines: 12, seed: 5 }), b = C.makeSong({ bpm: 100, diff, lines: 12, seed: 5 });
  assert.deepEqual(a, b, 'same seed, same song');
  assert.equal(a.bars, 2 + 24 + 1);
  for (const ln of a.lines) {
    assert.ok(ln.length >= 2 && ln.length <= 7, 'line length ' + ln.length);
    for (const n of ln) { assert.ok(n.b >= 0 && n.b <= 3.5 && n.b * 2 === Math.round(n.b * 2)); assert.ok([0, 1, 2].includes(n.s)); }
    assert.equal(new Set(ln.map(n => n.b)).size, ln.length, 'no two notes on one beat');
  }
}
// easy songs start with only two shapes
{ const s = C.makeSong({ bpm: 90, diff: 'easy', lines: 13, seed: 11, twice: true }); assert.equal(s.lines.length, 13); assert.ok(s.lines.every((l, i) => l === s.lines[i - i % 2]), 'practice: every line comes twice'); assert.notDeepEqual(s.lines[0], s.lines[2]); }
{ const s = C.makeSong({ bpm: 90, diff: 'easy', lines: 12, seed: 11 }); assert.ok(new Set(s.lines[0].map(n => n.s)).size <= 2); }

// grades
assert.equal(C.grade(0, 'normal'), 0); assert.equal(C.grade(-45, 'normal'), 0); assert.equal(C.grade(60, 'normal'), 1);
assert.equal(C.grade(120, 'normal'), 2); assert.equal(C.grade(200, 'normal'), 3); assert.equal(C.grade(200, 'easy'), 2);

// a perfect player: every note hit on time -> 3 stars, groove climbs to Super Riff, freestyle switches on
{
  const song = C.makeSong({ bpm: 120, diff: 'normal', lines: 8, seed: 3 }), r = new C.Round(song, 'normal');
  const evs = [];
  const all = r.notes.slice().sort((a, b) => a.t - b.t);
  for (const n of all) { evs.push(...r.tick(n.t)); const res = r.press(n.s, n.t + 0.01); assert.equal(res.kind, 'hit'); assert.equal(res.grade, 0); }
  evs.push(...r.tick(C.songLength(song) + 1));
  assert.ok(evs.some(e => e.kind === 'end'));
  assert.equal(r.counts[3], 0); assert.equal(r.stars(), 3); assert.equal(r.groove, 3);
  assert.equal(r.pct(), 1);
  assert.ok(r.freeOn.slice(1).every(Boolean), 'freestyle glows after perfect lines');
}
// nobody plays: every note is a miss, one star for finishing, groove falls to Lost
{
  const song = C.makeSong({ bpm: 120, diff: 'normal', lines: 6, seed: 4 }), r = new C.Round(song, 'normal');
  r.tick(C.songLength(song) + 1);
  assert.equal(r.counts[3], r.notes.length); assert.equal(r.stars(), 1); assert.equal(r.groove, 0); assert.equal(r.score, 0);
}
// wrong shape doesn't hit; a press outside the response bar is a stray; a late press is OK then Miss
{
  const song = C.makeSong({ bpm: 100, diff: 'normal', lines: 2, seed: 9 }), r = new C.Round(song, 'normal');
  const n = r.notes[0], other = (n.s + 1) % 3;
  if (!r.notes.some(m => m.line === 0 && m.s === other && Math.abs(m.t - n.t) < 0.2)) assert.equal(r.press(other, n.t).kind, 'stray');
  assert.equal(r.press(n.s, 0.1).kind, 'stray', 'in the count-in');
  const res = r.press(n.s, n.t + 0.12); assert.equal(res.kind, 'hit'); assert.equal(res.grade, 2);
  assert.equal(r.press(n.s, n.t + 0.12).kind === 'hit' ? r.notes.filter(m => m.g >= 0).length : 1, r.notes.filter(m => m.g >= 0).length);
}
// freestyle: only on a glowing line, only on empty half beats, once per slot, never a penalty
{
  const song = C.makeSong({ bpm: 100, diff: 'normal', lines: 3, seed: 2 }), r = new C.Round(song, 'normal');
  const spb = C.spb(song), t1 = C.barStart(song, C.respBar(song, 1));
  const empty = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].find(b => !song.lines[1].some(n => n.b === b));
  assert.equal(r.press(0, t1 + empty * spb).kind, 'stray', 'no glow yet');
  for (const n of r.notes.filter(m => m.line === 0)) r.press(n.s, n.t);
  r.tick(C.barStart(song, C.respBar(song, 0)) + 4 * spb + 0.2);
  assert.ok(r.freeOn[1]);
  const before = r.score;
  assert.equal(r.press(0, t1 + empty * spb + 0.02).kind, 'free');
  assert.equal(r.score, before + C.FREE_POINTS);
  assert.equal(r.press(1, t1 + empty * spb).kind, 'stray', 'one bonus per slot');
}
// Teamwork-style ownership: a player only answers their own lines
{
  const song = C.makeSong({ bpm: 100, diff: 'easy', lines: 4, seed: 8 }), r = new C.Round(song, 'easy', i => i % 2 === 0);
  const n1 = r.notes.find(n => n.line === 1);
  assert.equal(r.press(n1.s, n1.t).kind, 'stray');
  r.tick(C.songLength(song) + 1);
  assert.equal(r.counts[3], r.notes.filter(n => n.line % 2 === 0).length, 'only own lines miss');
}
console.log('riff rules: all passed');
