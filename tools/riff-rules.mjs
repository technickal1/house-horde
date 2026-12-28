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
// any arrow: only the beat counts, and it plays Easy's lines
{
  const song = C.makeSong({ bpm: 90, diff: 'any', lines: 6, seed: 5 }), r = new C.Round(song, 'any');
  assert.deepEqual(song.lines, C.makeSong({ bpm: 90, diff: 'easy', lines: 6, seed: 5 }).lines);
  for (const n of r.notes) { r.tick(n.t); assert.equal(r.press((n.s + 1) % 3, n.t + 0.02).kind, 'hit', 'the wrong arrow on the beat is right'); }
  r.tick(C.songLength(song) + 1); assert.equal(r.stars(), 3); assert.equal(r.press(0, 0.1).kind, 'stray');
}
// presses that lean one way: the game knows by how much, and says nothing when they are spread or few
{
  const song = C.makeSong({ bpm: 100, diff: 'normal', lines: 6, seed: 5 }), play = f => { const r = new C.Round(song, 'normal'); r.notes.forEach((n, i) => r.press(n.s, n.t + f(i))); return r.lean(); };
  assert.equal(play(() => 0.06), 60); assert.equal(play(() => -0.04), -40); assert.equal(play(() => 0.01), 0); assert.equal(play(i => i % 2 ? 0.06 : -0.06), 0); assert.equal(play(i => i < 5 ? 0.06 : 9), 0);
}
// going back to the start of a line: that line's presses are taken back, the ones before it stay
for (const crew of [false, true]) {
  const song = C.makeSong({ bpm: 100, diff: 'normal', lines: 4, seed: 9 }), r = crew ? new C.Crew(song, 'normal') : new C.Round(song, 'normal'), p = (n, d = 0) => r.press(n.s, n.t + d, crew ? 0 : null);
  if (crew) r.join(0); r.tick(0); r.tick(C.barStart(song, C.callBar(song, 1)) - 0.5); const of = i => r.notes.filter(n => n.line === i);
  assert.equal(r.rewind(), 0); for (const n of of(0)) p(n); r.tick(C.barStart(song, C.callBar(song, 1)) + 0.5); const was = [r.score, r.combo, r.groove, r.counts.slice()];
  p(of(1)[0]); p(of(1)[1], 0.1); r.tick(of(1).at(-1).t + 0.2); assert.notDeepEqual([r.score, r.combo, r.groove, r.counts], was);
  assert.equal(r.rewind(), 1); assert.deepEqual([r.score, r.combo, r.groove, r.counts], was); assert.ok(of(1).every(n => n.g < 0) && of(0).every(n => n.g === 0));
  for (const i of [1, 2, 3]) { r.tick(C.barStart(song, C.callBar(song, i)) + 0.5); for (const n of of(i)) assert.equal(p(n).kind, 'hit'); } r.tick(C.songLength(song) + 1); assert.equal(r.pct(), 1); assert.equal(r.rewind(), 4);
}
// Teamwork: lines are traded, everybody has work, one shared score
for (let n = 1; n <= 6; n++) {
  const song = C.makeSong({ bpm: 100, diff: 'normal', lines: 16, seed: 8 }), r = new C.Crew(song, 'normal'), evs = [];
  for (let s = 0; s < n; s++) r.join(s, s === 5);
  const step = 0.01, end = C.songLength(song) + 0.1; for (let t = 0; t < end; t += step) { evs.push(...r.tick(t)); for (const x of r.notes) if (x.g < 0 && t >= x.t) assert.equal(r.press(x.seat === 5 ? 0 : x.s, t, x.seat).kind, 'hit'); }
  assert.equal(r.pct(), 1); assert.equal(r.stars(), 3); assert.equal(r.toStar(), 0); assert.equal(r.groove, 3); assert.equal(r.counts[3], 0); assert.equal(evs.filter(e => e.kind === 'line').length, 16); assert.ok(!evs.some(e => e.kind === 'rest'));
  for (let s = 0; s < n; s++) { const mine = r.who.map((w, i) => w.includes(s) ? i : -1).filter(i => i >= 0); let gap = mine[0]; for (let k = 1; k < mine.length; k++) gap = Math.max(gap, mine[k] - mine[k - 1] - 1); assert.ok(gap <= 2, `with ${n}, player ${s} waits ${gap} lines`); }
  if (n > 1) { assert.equal(r.who[3].length, n); assert.equal(r.who[15].length, n); assert.ok(r.who[0].length < n); }
  if (n === 4) assert.ok(new Set(r.who.filter(w => w.length === 2).map(String)).size > 2, 'pairs change partners');
  const hits = [...r.seats.values()].map(s => s.hits); assert.ok(Math.min(...hits) > Math.max(...hits) * 0.55, 'fair shares: ' + hits);
}
// a phone that was put down costs the others nothing, and gets no more lines until it is pressed; people come and go
{
  const song = C.makeSong({ bpm: 100, diff: 'normal', lines: 12, seed: 8 }), r = new C.Crew(song, 'normal'), at = i => C.barStart(song, C.callBar(song, i)); r.join(0); r.join(1); let t = 0;
  const run = (to, who) => { const evs = []; for (; t < to; t += 0.01) { evs.push(...r.tick(t)); for (const x of r.notes) if (x.g < 0 && t >= x.t && who.includes(x.seat)) r.press(x.s, t, x.seat); } return evs; };
  const evs = run(at(6), [0]); assert.equal(evs.filter(e => e.kind === 'rest').length, 1); assert.equal(r.pct(), r.score / r.maxBase); run(at(6) + 0.3, [0]);
  assert.equal(r.counts[3], 0, 'no misses for the one who plays'); assert.deepEqual(r.who.slice(3, 7), [[0], [0], [0], [0]]);
  r.press(2, t, 1); r.join(4, true); run(at(9) + 0.3, [0, 1, 4]); assert.ok(r.who.slice(7, 11).flat().includes(1) && r.who.slice(7, 11).flat().includes(4), 'back in, and somebody new: ' + JSON.stringify(r.who));
  r.leave(0); r.leave(1); run(C.songLength(song) + 0.1, [4]); assert.ok(r.done); assert.equal(r.counts[3], 0); assert.ok(r.pct() > 0.99, 'leaving costs nothing ' + r.pct()); assert.ok(r.who.slice(10).every(w => w.length === 1 && w[0] === 4), JSON.stringify(r.who));
  const alone = new C.Crew(song, 'normal'); alone.join(0); for (let s = 0; s < C.songLength(song) + 0.1; s += 0.01) alone.tick(s); assert.equal(alone.stars(), 1); assert.equal(alone.pct(), 0, 'one player who does nothing earns nothing'); assert.equal(alone.groove, 0);
}
console.log('riff rules: all passed');
