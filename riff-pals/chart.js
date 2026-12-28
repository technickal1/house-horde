// Riff Pals rules: songs, lines, timing windows and scoring. No drawing and no sound here, so the same code runs in the
// browser and in node (tools/riff-rules.mjs tests it).
//
// A song is a run of lines. Each line is two bars of four beats: the teacher's bar (the "call"), then the player's bar
// (the "response"), where the player presses the same shapes on the same beats. Beats inside a bar go 0, 0.5 ... 3.5.
// Times are in seconds from the song's beat 1 (the game turns the audio clock into these).
'use strict';
(function (root) {
  const SHAPES = ['left', 'up', 'right'];
  // Timing windows in ms for Perfect, Great, OK. Easy is wider for the kids, Hard is tighter. Any arrow is for the
  // smallest hands and for one button: it plays Easy's lines, and only the beat counts, not which arrow.
  const DIFF = {
    any: { name: 'Any arrow', win: [68, 135, 210], any: true, lines: 'easy' },
    easy: { name: 'Easy', win: [68, 135, 210] },
    normal: { name: 'Normal', win: [45, 90, 140] },
    hard: { name: 'Hard', win: [34, 68, 105] },
  };
  const GRADES = ['Perfect', 'Great', 'OK', 'Miss'];
  const POINTS = [100, 70, 40, 0];
  const FREE_POINTS = 50;
  const GROOVE = ['Lost', 'Shaky', 'Good', 'Super Riff'];
  const STARS = [0.7, 0.88]; // the share of the most possible that earns the second and the third star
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
    diff = DIFF[diff].lines || diff;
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
    const { bpm, diff = 'normal', lines: n = 12, seed = 1, level: fixed, twice = false } = opts, table = DIFF[diff].lines || diff; // twice: every line comes two times, to practice it
    const rand = rng(seed * 7919 + (table === 'easy' ? 1 : table === 'hard' ? 3 : 2));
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
      this.done = false; this.keep();
    }
    // Remember how things stood when the last line closed, so a pause can go back to the start of the line it broke into.
    keep() { this.was = { score: this.score, bonus: this.bonus, combo: this.combo, bestCombo: this.bestCombo, groove: this.groove, free: this.free, counts: this.counts.slice() }; }
    // Take back whatever happened in the line that is still open, and say which line that is.
    rewind() {
      const at = this.lineDone.indexOf(false), i = at < 0 ? this.lineDone.length : at;
      Object.assign(this, this.was, { counts: this.was.counts.slice() });
      for (const n of this.notes) if (n.line >= i) { n.g = -1; n.dt = 0; }
      for (const k of [...this.freeUsed]) if (parseInt(k, 10) >= i) this.freeUsed.delete(k);
      return i;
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
    // seat and any are for a crew: whose press it is, and whether any arrow will do for that player
    press(shape, t, seat = null, any = DIFF[this.diff].any) {
      const i = this.lineAt(t);
      if (i < 0 || this.lineDone[i] || !this.owns(i, seat)) return { kind: 'stray' };
      // the closest open note of this shape in this line, inside the OK window
      let best = null, bd = 1e9;
      for (const n of this.notes) {
        if (n.line !== i || n.g >= 0 || (!any && n.s !== shape) || (seat !== null && n.seat !== seat)) continue;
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
        const key = i + ':' + slot + (seat === null ? '' : ':' + seat);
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
        const glow = misses === 0 && (this.diff === 'easy' || this.diff === 'any' ? q >= 0.8 : perfects * 2 >= ns.length);
        // the glow carries to the next line this player answers
        let next = -1;
        for (let j = i + 1; j < this.song.lines.length; j++) if (this.owns(j)) { next = j; break; }
        if (next >= 0) this.freeOn[next] = glow;
        this.lineResult[i] = { q, groove: this.groove, glow };
        this.keep();
        out.push({ kind: 'line', i, q, groove: this.groove, glow });
      }
      if (!this.done && t >= songLength(this.song)) { this.done = true; out.push({ kind: 'end' }); }
      return out;
    }
    // how well the notes so far went, 0..1 (practice mode shows this); of(note) can pick some of them
    acc(of = () => true) { const j = this.notes.filter(n => n.g >= 0 && of(n)); return j.length ? j.reduce((a, n) => a + POINTS[n.g], 0) / (j.length * POINTS[0]) : 0; }
    // How far off the beat the presses lean, in ms (more than 0: late), or 0 when they don't lean one way clearly.
    // Most of a steady lean is the speakers' delay, which the game can take off for the player.
    lean() {
      const d = this.notes.filter(n => n.g >= 0 && n.g < 3).map(n => n.dt).sort((a, b) => a - b);
      if (d.length < 12) return 0;
      const m = d[d.length >> 1], same = d.filter(x => x * m > 0).length / d.length;
      return Math.abs(m) >= 25 && same >= 0.75 ? Math.round(m) : 0;
    }
    // base score as a share of the most possible, and 1 to 3 stars (finishing the song is always worth one star)
    pct() { return this.maxBase ? (this.score - this.bonus) / this.maxBase : 0; }
    stars() { const p = this.pct(); return p >= STARS[1] ? 3 : p >= STARS[0] ? 2 : 1; }
    // percent still missing for the next star, 0 with all three
    toStar() { const s = this.stars(); return s > 2 ? 0 : Math.max(1, Math.ceil((STARS[s - 1] - this.pct()) * 100)); }
  }

  // Teamwork: the players trade lines and share one score. Lines are dealt one ahead, so people can come and go in the
  // middle of a song: up to three players take one line each in turn, more than that play in pairs, and every fourth
  // line and the last one are for everybody. Nobody sits out more than two lines in a row. Somebody who presses nothing for a whole
  // line has put the phone down: that line costs the others nothing, and they get no more until they press again.
  class Crew extends Round {
    constructor(song, diff) {
      super(song, diff);
      this.notes = []; this.maxBase = 0; this.who = song.lines.map(() => []); this.dealt = 0; this.now = -1;
      this.grace = 0; // seconds to wait for a press that is still on its way over the Wi-Fi, before a note counts as missed
      this.seats = new Map(); // seat -> { any, rest, last: the last line they pressed in, hits, perfects }
      this.owns = (i, seat) => seat === undefined || this.who[i].includes(seat);
    }
    join(seat, any = false) { const s = this.seats.get(seat); if (s) { s.any = any; return; } this.seats.set(seat, { any, rest: false, last: -1, hits: 0, perfects: 0 }); }
    // gone for good: what they had not played yet is taken off the most possible
    leave(seat) {
      this.seats.delete(seat);
      this.notes = this.notes.filter(n => { const out = n.seat === seat && !this.lineDone[n.line] && (n.g < 0 || n.g === 3); if (out) { this.maxBase -= POINTS[0]; n.twins.splice(n.twins.indexOf(n), 1); } return !out; });
      this.who = this.who.map((w, i) => this.lineDone[i] ? w : w.filter(s => s !== seat));
      if (this.seats.size) for (let i = 0; i < this.dealt; i++) if (!this.who[i].length && this.now < barStart(this.song, callBar(this.song, i))) this.give(i, this.pick(i)); // nobody left for a line that is still to come: somebody else takes it
    }
    awake() { const all = [...this.seats.keys()].sort((a, b) => a - b), up = all.filter(s => !this.seats.get(s).rest); return up.length ? up : all; }
    pick(i) {
      const up = this.awake(), n = up.length;
      if (n < 2 || i % 4 === 3 || i === this.song.lines.length - 1) return up;
      const size = n > 3 ? 2 : 1, block = i >> 2, first = i % 4 * size; // three lines go round everybody; starting one further each time changes the pairs
      return Array.from({ length: size }, (_, k) => up[(block + first + k) % n]).sort((a, b) => a - b);
    }
    give(i, who) {
      const s = spb(this.song), t0 = barStart(this.song, respBar(this.song, i)); this.who[i] = who;
      for (const nt of this.song.lines[i]) { const twins = []; for (const seat of who) { const n = { line: i, b: nt.b, s: nt.s, t: t0 + nt.b * s, g: -1, dt: 0, seat, twins }; twins.push(n); this.notes.push(n); } } // twins: the same note for each of them, drawn once
      this.maxBase += who.length * this.song.lines[i].length * POINTS[0];
    }
    // hand out the lines up to and with the one after the line that is on at time t
    // (the little wait lets the line before close first, so somebody who just put the phone down isn't dealt another)
    deal(t) { this.now = t; while (this.dealt < this.song.lines.length && this.seats.size && (!this.dealt || t >= barStart(this.song, callBar(this.song, this.dealt) - 2) + this.win[2] / 1000 + this.grace + 0.05)) this.give(this.dealt, this.pick(this.dealt++)); }
    press(shape, t, seat) {
      const s = this.seats.get(seat); if (!s) return { kind: 'stray' }; s.rest = false;
      const i = this.lineAt(t); if (i >= 0 && this.who[i].includes(seat)) s.last = Math.max(s.last, i);
      const r = super.press(shape, t, seat, s.any || DIFF[this.diff].any);
      if (r.kind === 'hit') { s.hits++; if (r.grade === 0) s.perfects++; }
      return r;
    }
    tick(t) {
      this.now = t; if (!this.dealt) this.deal(t);
      const out = [], s4 = 4 * spb(this.song), slack = this.win[2] / 1000 + this.grace;
      const late = () => { for (const n of this.notes) if (n.g < 0 && t > n.t + slack) { n.g = 3; const st = this.seats.get(n.seat); if (this.seats.size === 1 || (st && st.last === n.line)) this.combo = 0; out.push({ kind: 'miss', note: n }); } // (counted when the line closes: somebody who isn't playing breaks nothing)
      };
      late();
      for (let i = 0; i < this.song.lines.length; i++) {
        if (this.lineDone[i]) continue;
        if (t <= barStart(this.song, respBar(this.song, i)) + s4 + slack) break;
        if (this.dealt <= i) { this.deal(t); late(); } // (only after a very long hiccup)
        this.lineDone[i] = true;
        const up = this.awake(), mine = this.notes.filter(n => n.line === i), quiet = [], resting = [];
        for (const seat of this.who[i]) {
          const st = this.seats.get(seat); if (!st || st.last === i) continue;
          const others = up.filter(s => s !== seat);
          if (others.some(s => this.seats.get(s).last >= 0)) { quiet.push(seat); st.rest = true; resting.push(seat); } // (somebody else is playing: carry on without this one)
          else if (others.some(s => !this.who.some((w, k) => this.lineDone[k] && w.includes(s)))) quiet.push(seat); // (the very first line, and the others have not had a go yet: it just doesn't count)
        }
        for (const n of mine) if (quiet.includes(n.seat)) { n.waived = true; this.maxBase -= POINTS[0]; }
        const ns = mine.filter(n => !n.waived).sort((a, b) => a.t - b.t), misses = ns.filter(n => n.g === 3).length;
        if (resting.length) out.push({ kind: 'rest', i, seats: resting });
        if (!ns.length) { this.keep(); continue; }
        this.counts[3] += misses; if (misses) this.combo = ns.length - 1 - ns.map(n => n.g).lastIndexOf(3);
        const q = ns.reduce((a, n) => a + POINTS[n.g], 0) / (ns.length * POINTS[0]), target = q >= 0.85 ? 3 : q >= 0.6 ? 2 : q >= 0.35 ? 1 : 0;
        this.groove += Math.sign(target - this.groove);
        const glow = misses === 0 && (this.diff === 'easy' || this.diff === 'any' ? q >= 0.8 : ns.filter(n => n.g === 0).length * 2 >= ns.length);
        if (i + 1 < this.song.lines.length) this.freeOn[i + 1] = glow;
        this.lineResult[i] = { q, groove: this.groove, glow }; this.keep();
        out.push({ kind: 'line', i, q, groove: this.groove, glow, all: this.who[i].length > 2 || (this.who[i].length > 1 && this.who[i].length === up.length) });
      }
      this.deal(t); // (after the lines are closed, so somebody who just put the phone down isn't dealt another)
      if (!this.done && t >= songLength(this.song)) { this.done = true; out.push({ kind: 'end' }); }
      return out;
    }
    keep() { super.keep(); if (this.seats) this.wasSeats = new Map([...this.seats].map(([k, s]) => [k, { ...s }])); }
    rewind() { const i = super.rewind(); for (const [k, s] of this.wasSeats || []) if (this.seats.has(k)) Object.assign(this.seats.get(k), { last: s.last, hits: s.hits, perfects: s.perfects }); return i; }
  }

  const api = { SHAPES, DIFF, GRADES, POINTS, FREE_POINTS, GROOVE, RHYTHMS, rng, makeLine, makeSong, spb, barStart, callBar, respBar, songLength, grade, Round, Crew };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.RPChart = api;
})(typeof window !== 'undefined' ? window : globalThis);
