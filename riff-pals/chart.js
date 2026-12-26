// Riff Pals rules: songs, lines, timing windows and scoring. No drawing and no sound here, so the same code runs in the
// browser and in node (tools/riff-rules.mjs tests it).
//
// A song is a run of lines. Each line is two bars of four beats: the teacher's bar (the "call"), then the player's bar
// (the "response"), where the player presses the same shapes on the same beats. Beats inside a bar go 0, 0.5 ... 3.5.
// Times are in seconds from the song's beat 1 (the game turns the audio clock into these).
'use strict';
(function (root) {
  const SHAPES = ['left', 'up', 'right'];
  // Timing windows in ms for Perfect, Great, OK. Easy is wider for the kids, Hard is tighter.
  const DIFF = {
    easy: { name: 'Easy', win: [68, 135, 210] },
    normal: { name: 'Normal', win: [45, 90, 140] },
    hard: { name: 'Hard', win: [34, 68, 105] },
  };
  const GRADES = ['Perfect', 'Great', 'OK', 'Miss'];
  const POINTS = [100, 70, 40, 0];
  const FREE_POINTS = 50;
  const GROOVE = ['Lost', 'Shaky', 'Good', 'Super Riff'];
  const INTRO_BARS = 2, OUTRO_BARS = 1;

  // Rhythms per difficulty, easiest first. Each is the beats a line's notes land on.
  const RHYTHMS = {
    easy: [[0, 2], [0, 1, 2], [0, 2, 3], [0, 1, 3], [1, 2, 3], [0, 1, 2, 3], [0, 1, 2, 2.5], [0, 2, 2.5, 3]],
    normal: [[0, 1, 2], [0, 1, 2, 3], [0, 1, 1.5, 2], [0, 1, 2, 2.5, 3], [0, 0.5, 1, 2], [0, 1.5, 2, 3], [0, 0.5, 1, 2, 3], [0, 1, 2, 3, 3.5], [0, 1.5, 2, 2.5, 3]],
    hard: [[0, 1, 1.5, 2, 3], [0, 0.5, 1, 2, 3], [0, 0.5, 1, 1.5, 2, 3], [0, 0.5, 1, 2, 2.5, 3], [0.5, 1, 1.5, 2, 3], [0, 0.5, 1.5, 2, 3, 3.5], [0, 1, 1.5, 2, 2.5, 3, 3.5], [0, 0.5, 1, 1.5, 2, 2.5, 3]],
  };
  // Shape motifs: letters stand for shapes, so lines feel like little tunes instead of noise.
  const MOTIFS = {
    easy: ['AAB', 'ABA', 'AB', 'AAAB', 'ABAB', 'AABB'],
    normal: ['AAB', 'ABAB', 'ABC', 'AABC', 'ABCA', 'AABB', 'ABBA', 'ABCB'],
    hard: ['ABCAB', 'AABCC', 'ABACB', 'ABCBA', 'AABAC', 'ABBCA', 'ABCCB', 'ACBAB'],
  };

  // a small seeded random, so a stage always plays the same song and players can learn it
  const rng = seed => { let s = (seed >>> 0) || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296); };

  // One line: notes [{b, s}] with b = beat in the bar and s = shape index.
  function makeLine(rand, diff, level) {
    const rs = RHYTHMS[diff], ms = MOTIFS[diff];
    // level 0..1 picks from the easier or harder end of the lists
    const pick = (arr) => { const lo = Math.floor(level * (arr.length - 3)), i = Math.min(arr.length - 1, lo + Math.floor(rand() * 3)); return arr[i]; };
    const rhythm = pick(rs), motif = pick(ms);
    const order = [0, 1, 2].sort(() => rand() - 0.5); // which shape each letter stands for
    if (diff === 'easy' && level < 0.4) order[2] = order[0]; // the first easy lines use only two shapes
    return rhythm.map((b, i) => ({ b, s: order[motif.charCodeAt(i % motif.length) - 65] }));
  }

  // A whole song: lines come in pairs, the second line keeps the first one's rhythm with new shapes (like a verse).
  function makeSong(opts) {
    const { bpm, diff = 'normal', lines: n = 12, seed = 1, level: fixed, twice = false } = opts; // twice: every line comes two times, to practice it
    const rand = rng(seed * 7919 + (diff === 'easy' ? 1 : diff === 'hard' ? 3 : 2));
    const lines = [];
    for (let i = 0; i < n; i++) {
      const level = fixed != null ? fixed : n > 1 ? i / (n - 1) : 0;
      if (i % 2 === 1 && rand() < 0.75) {
        const prev = lines[i - 1], fresh = makeLine(rand, diff, level);
        const order = [0, 1, 2].sort(() => rand() - 0.5);
        lines.push(prev.map((nt, k) => ({ b: nt.b, s: k === prev.length - 1 ? fresh[fresh.length - 1].s : order[nt.s] })));
      } else lines.push(makeLine(rand, diff, level));
    }
    if (twice) lines.splice(0, n, ...lines.map((_, i) => lines[i >> 1]));
    return { bpm, diff, twice, lines, introBars: INTRO_BARS, outroBars: OUTRO_BARS, bars: INTRO_BARS + n * 2 + OUTRO_BARS };
  }

  const spb = song => 60 / song.bpm; // seconds per beat
  const barStart = (song, bar) => bar * 4 * spb(song);
  const callBar = (song, i) => song.introBars + i * 2;
  const respBar = (song, i) => song.introBars + i * 2 + 1;
  const songLength = song => song.bars * 4 * spb(song);

  // The grade for a press that is dtMs away from its note: 0 Perfect, 1 Great, 2 OK, 3 Miss.
  function grade(dtMs, diff) {
    const w = DIFF[diff].win, a = Math.abs(dtMs);
    return a <= w[0] ? 0 : a <= w[1] ? 1 : a <= w[2] ? 2 : 3;
  }

  // One player's run through a song. press() judges a press, tick() closes lines as time passes.
  // owns(i) says whether this player answers line i (Teamwork trades lines; solo answers them all).
  class Round {
    constructor(song, diff, owns) {
      this.song = song; this.diff = diff; this.owns = owns || (() => true);
      this.win = DIFF[diff].win;
      const s = spb(song);
      this.notes = [];
      song.lines.forEach((ln, i) => {
        const t0 = barStart(song, respBar(song, i));
        ln.forEach(nt => this.notes.push({ line: i, b: nt.b, s: nt.s, t: t0 + nt.b * s, g: -1, dt: 0 }));
      });
      this.lineDone = song.lines.map(() => false);
      this.lineResult = song.lines.map(() => null);
      this.freeOn = song.lines.map(() => false); // freestyle allowed on this line
      this.freeUsed = new Set();
      this.score = 0; this.bonus = 0; this.combo = 0; this.bestCombo = 0;
      this.groove = 2; this.counts = [0, 0, 0, 0]; this.free = 0;
      this.maxBase = 0;
      song.lines.forEach((ln, i) => { if (this.owns(i)) this.maxBase += ln.length * POINTS[0]; });
      this.done = false;
    }
    // the line whose response bar is open at time t (with the OK window either side), or -1
    lineAt(t) {
      const s = spb(this.song), slack = this.win[2] / 1000;
      for (let i = 0; i < this.song.lines.length; i++) {
        const a = barStart(this.song, respBar(this.song, i)), b = a + 4 * s;
        if (t >= a - slack && t <= b + slack) return i;
      }
      return -1;
    }
    press(shape, t) {
      const i = this.lineAt(t);
      if (i < 0 || this.lineDone[i] || !this.owns(i)) return { kind: 'stray' };
      // the closest open note of this shape in this line, inside the OK window
      let best = null, bd = 1e9;
      for (const n of this.notes) {
        if (n.line !== i || n.g >= 0 || n.s !== shape) continue;
        const d = Math.abs(t - n.t) * 1000;
        if (d < bd) { bd = d; best = n; }
      }
      if (best && bd <= this.win[2]) {
        best.dt = (t - best.t) * 1000; best.g = grade(best.dt, this.diff);
        this.counts[best.g]++; this.score += POINTS[best.g];
        this.combo++; this.bestCombo = Math.max(this.bestCombo, this.combo);
        return { kind: 'hit', note: best, grade: best.g };
      }
      // freestyle: a press on an empty half-beat of a glowing line earns a bonus (never a penalty)
      if (this.freeOn[i]) {
        const s = spb(this.song), t0 = barStart(this.song, respBar(this.song, i));
        const slot = Math.round((t - t0) / (s / 2)) / 2;
        const dt = (t - (t0 + slot * s)) * 1000;
        const key = i + ':' + slot;
        const taken = this.song.lines[i].some(n => n.b === slot);
        if (slot >= 0 && slot <= 3.5 && !taken && !this.freeUsed.has(key) && Math.abs(dt) <= this.win[1]) {
          this.freeUsed.add(key); this.bonus += FREE_POINTS; this.score += FREE_POINTS; this.free++;
          return { kind: 'free', line: i, slot };
        }
      }
      return { kind: 'stray', line: i };
    }
    // Close lines whose window has passed. Returns events: {kind:'miss', note} and {kind:'line', i, q, groove, free}.
    tick(t) {
      const out = [], s = spb(this.song), slack = this.win[2] / 1000;
      for (const n of this.notes) {
        if (n.g < 0 && this.owns(n.line) && t > n.t + slack) { n.g = 3; this.counts[3]++; this.combo = 0; out.push({ kind: 'miss', note: n }); }
      }
      for (let i = 0; i < this.song.lines.length; i++) {
        if (this.lineDone[i]) continue;
        const end = barStart(this.song, respBar(this.song, i)) + 4 * s + slack;
        if (t <= end) break;
        this.lineDone[i] = true;
        if (!this.owns(i)) continue;
        const ns = this.notes.filter(n => n.line === i);
        const q = ns.reduce((a, n) => a + POINTS[Math.max(0, n.g)], 0) / (ns.length * POINTS[0]);
        const target = q >= 0.85 ? 3 : q >= 0.6 ? 2 : q >= 0.35 ? 1 : 0;
        this.groove += Math.sign(target - this.groove);
        const misses = ns.filter(n => n.g === 3).length, perfects = ns.filter(n => n.g === 0).length;
        const glow = misses === 0 && (this.diff === 'easy' ? q >= 0.8 : perfects * 2 >= ns.length);
        // the glow carries to the next line this player answers
        let next = -1;
        for (let j = i + 1; j < this.song.lines.length; j++) if (this.owns(j)) { next = j; break; }
        if (next >= 0) this.freeOn[next] = glow;
        this.lineResult[i] = { q, groove: this.groove, glow };
        out.push({ kind: 'line', i, q, groove: this.groove, glow });
      }
      if (!this.done && t >= songLength(this.song)) { this.done = true; out.push({ kind: 'end' }); }
      return out;
    }
    // base score as a share of the most possible, and 1 to 3 stars (finishing the song is always worth one star)
    // how well the notes so far went, 0..1 (practice mode shows this)
    acc() { const j = this.notes.filter(n => n.g >= 0); return j.length ? j.reduce((a, n) => a + POINTS[n.g], 0) / (j.length * POINTS[0]) : 0; }
    pct() { return this.maxBase ? (this.score - this.bonus) / this.maxBase : 0; }
    stars() { const p = this.pct(); return p >= 0.88 ? 3 : p >= 0.7 ? 2 : 1; }
  }

  const api = { SHAPES, DIFF, GRADES, POINTS, FREE_POINTS, GROOVE, RHYTHMS, rng, makeLine, makeSong, spb, barStart, callBar, respBar, songLength, grade, Round };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.RPChart = api;
})(typeof window !== 'undefined' ? window : globalThis);
