// The rules of Sew Many: no drawing and no sound, so the tests and the bot use them too.
// A patch is a whole number e, and the number on it is 2 to the power of e (1 is 2, 2 is 4, 3 is 8).
// A line starts on two of the same number; after that each next patch is the same as the last one or double it.
export const SIZE = [5, 7]; // columns and rows held upright; a wide screen turns the board on its side

/** kinds: how many different numbers fall in, the small ones most (even: how little that matters). span: how far the smallest number may lie under the biggest one made.
 *  shakes: mixes to start with (Infinity: the quilt never ends). */
export const LEVELS = {
  easy: { name: 'Easy', kinds: 6, even: 1, span: 9, shakes: Infinity },
  medium: { name: 'Medium', kinds: 9, even: 5, span: 15, shakes: 2 },
  hard: { name: 'Hard', kinds: 11, even: 50, span: 18, shakes: 1 },
};
export const MOST = 3; // undos or shakes in hand

/** The number on a patch, short enough to fit on it. */
export const label = e => { if (e < 14) return String(2 ** e); const n = Math.min(Math.floor(Math.log10(2 ** e) / 3), 4); return e >= 50 ? '2^' + e : Math.round(2 ** e / 1000 ** n) + ' KMBT'[n]; };

export class Quilt {
  constructor(level = 'medium', { random = Math.random, wide = false } = {}) {
    Object.assign(this, { level, random, w: SIZE[wide ? 1 : 0], h: SIZE[wide ? 0 : 1], score: 0, floor: 1, undos: MOST, shakes: LEVELS[level].shakes, before: null, over: false });
    this.cells = Array.from({ length: this.w * this.h }, () => this.fresh()); this.top = Math.max(...this.cells);
    while (!this.pair()) this.mix();
  }
  get rule() { return LEVELS[this.level]; }
  /** A new patch: small numbers come most. */
  fresh() { const { kinds: k, even } = this.rule; let n = this.random() * k * (even + (k + 1) / 2); for (let i = 0; i < k; i++) if ((n -= even + k - i) < 0) return this.floor + i; return this.floor; }
  touching(a, b) { const { w } = this; return a !== b && Math.abs(a % w - b % w) < 2 && Math.abs(Math.floor(a / w) - Math.floor(b / w)) < 2; }
  /** Can patch i be the next one on this line? */
  canLink(line, i) {
    if (!line.length) return true; if (line.includes(i)) return false;
    const a = this.cells[line.at(-1)], b = this.cells[i]; return this.touching(line.at(-1), i) && (b === a || line.length > 1 && b === a + 1);
  }
  /** What a line sews into: everything on it added up, then up to the next number there is. */
  makes(line) { return Math.ceil(Math.log2(line.reduce((s, i) => s + 2 ** (this.cells[i] - this.cells[line[0]]), 0)) - 1e-9) + this.cells[line[0]]; }
  /** Two of the same number that touch, or null when there are none. The biggest such pair, so a hint is worth following. */
  pair() {
    let best = null; for (let i = 0; i < this.cells.length; i++) for (const j of [i + 1, i + this.w - 1, i + this.w, i + this.w + 1])
      if (j < this.cells.length && this.cells[j] === this.cells[i] && this.touching(i, j) && (!best || this.cells[i] > this.cells[best[0]])) best = [i, j];
    return best;
  }
  /**
   * Sews a line together at its last patch. Returns null if the line isn't allowed, or what happened, for the screen:
   * at (where the new patch is), e, best (a number never made before), swept (small ones that retired) and
   * from: for each place, the place its patch came from, or -1 - n for the nth new one from above in that column.
   */
  sew(line) {
    if (this.over || line.length < 2 || line.some((c, i) => !(c >= 0 && c < this.cells.length) || !this.canLink(line.slice(0, i), c))) return null;
    this.before = this.save(true); const e = this.makes(line), at = line.at(-1), best = e > this.top; this.score += 2 ** e; this.cells[at] = e;
    const gone = new Set(line.slice(0, -1)); let swept = [];
    if (best) {
      this.top = e; this.undos = Math.min(MOST, this.undos + 1); if (this.shakes < MOST) this.shakes++;
      const floor = Math.max(1, e - this.rule.span); // the smallest number retires, so the quilt keeps moving up
      if (floor > this.floor) { this.floor = floor; swept = this.cells.flatMap((v, i) => v < floor && !gone.has(i) ? [i] : []); for (const i of swept) gone.add(i); }
    }
    const from = this.fall(gone); return { at: from.indexOf(at), was: at, e, best, swept, from };
  }
  fall(gone) {
    const { w, h } = this, cells = [], from = [];
    for (let x = 0; x < w; x++) { let y = h - 1, n = 0; for (let r = h - 1; r >= 0; r--) { const i = r * w + x; if (!gone.has(i)) { cells[y * w + x] = this.cells[i]; from[y * w + x] = i; y--; } } for (; y >= 0; y--) { cells[y * w + x] = this.fresh(); from[y * w + x] = -1 - n++; } }
    this.cells = cells; return from;
  }
  mix() { // where each patch came from
    const from = this.cells.map((_, i) => i), old = this.cells;
    for (let i = from.length - 1; i > 0; i--) { const j = Math.floor(this.random() * (i + 1)); [from[i], from[j]] = [from[j], from[i]]; }
    this.cells = from.map(i => old[i]); return from;
  }
  /** Shake the quilt: every patch lands somewhere else, always with a pair to sew. Returns where each came from, or null. */
  shake() {
    if (this.over || this.shakes < 1) return null; this.before = this.save(true); this.shakes--;
    const start = this.cells.slice(); let from; do { this.cells = start.slice(); from = this.mix(); } while (!this.pair()); return from;
  }
  /** After each move: 'go', 'stuck' (a shake would help) or 'over'. */
  state() { if (this.over) return 'over'; if (this.pair()) return 'go'; if (this.shakes >= 1) return 'stuck'; this.over = true; this.before = null; return 'over'; }
  undo() { if (!this.before || this.undos < 1 || this.over) return false; const n = this.undos - 1; this.load(this.before); this.undos = n; this.before = null; return true; }
  /** The board on its side. Neighbors stay neighbors, so nothing is lost or won by turning a phone. */
  turn() { const { w, h, cells } = this; this.cells = Array.from({ length: w * h }, (_, i) => cells[(i % h) * w + Math.floor(i / h)]); this.w = h; this.h = w; if (this.before) { const q = Object.assign(Object.create(Quilt.prototype), { random: this.random }); q.load(this.before); q.before = null; q.turn(); this.before = q.save(true); } }
  save(plain) { const { level, w, h, cells, score, top, floor, undos } = this; return { level, w, h, cells: cells.slice(), score, top, floor, undos, shakes: this.shakes === Infinity ? -1 : this.shakes, ...(!plain && this.before && { before: this.before }) }; }
  load(s) { Object.assign(this, s, { cells: s.cells.slice(), shakes: s.shakes < 0 ? Infinity : s.shakes, before: s.before || null, over: false }); }
  /** A saved quilt, or null if it doesn't look like one. */
  static from(s, random = Math.random) {
    const n = v => Number.isFinite(v) && v >= 0, good = s => s && Object.hasOwn(LEVELS, s.level) && String([s.w, s.h].sort()) === String([...SIZE].sort()) && Array.isArray(s.cells) && s.cells.length === s.w * s.h && s.cells.every(v => Number.isInteger(v) && v > 0 && v < 1000) && [s.score, s.top, s.floor, s.undos].every(n) && Number.isInteger(s.shakes);
    if (!good(s) || s.before && !good(s.before)) return null; const q = Object.assign(Object.create(Quilt.prototype), { random }); q.load(s); return q;
  }
}
