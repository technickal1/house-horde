// Sprout Swap: the board rules, with no drawing, so the game page, tests and the balance bot all share them.
//
// A board is W x H cells. A cell can be a hole (not part of the board), hold a rock or mud (blockers, no piece),
// or hold one piece. Weeds and vines sit on a cell with its piece. Pieces fall down their column past holes and
// blockers, and new ones drop in from the top. A move that makes no match is refused and costs nothing.
//
// Every move returns a list of steps for the page to play back: what was cleared, the effects that fired,
// the specials that were made, and the board after things fell.
(function (root) {
  'use strict';
  const TYPES = ['strawberry', 'carrot', 'sunflower', 'leaf', 'raindrop', 'grapes'];
  const ACORN = 6, NONE = 0, ROW = 1, COL = 2, BOMB = 3, BUG = 4, BLOOM = 5;
  const SPECIALS = ['', 'row', 'col', 'bomb', 'bug', 'bloom'];

  // A small seeded generator (xorshift32): the same level always starts from the same board.
  function Rng(seed) { this.s = (seed >>> 0) || 0x9e3779b9; }
  Rng.prototype.next = function () { let s = this.s; s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; this.s = s >>> 0; return this.s / 4294967296; };
  Rng.prototype.int = function (n) { return Math.floor(this.next() * n); };

  // Level layout letters: . plain   # hole   w weed   W double weed   r rock   R big rock   m mud   v vine
  function parse(level) {
    const rows = level.map, H = rows.length, W = rows[0].length, N = W * H;
    const t = { W, H, hole: new Uint8Array(N), weed: new Uint8Array(N), rock: new Uint8Array(N), mud: new Uint8Array(N), vine: new Uint8Array(N) };
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const ch = rows[r][c] || '.', i = r * W + c;
      if (ch === '#') t.hole[i] = 1;
      else if (ch === 'w') t.weed[i] = 1;
      else if (ch === 'W') t.weed[i] = 2;
      else if (ch === 'r') t.rock[i] = 1;
      else if (ch === 'R') t.rock[i] = 2;
      else if (ch === 'm') t.mud[i] = 1;
      else if (ch === 'v') t.vine[i] = 1;
    }
    return t;
  }

  function Game(level, opts) {
    opts = opts || {};
    const t = parse(level);
    Object.assign(this, t);
    this.level = level;
    this.ntypes = level.types || 5;
    this.rng = new Rng(opts.seed != null ? opts.seed : (level.seed || 1));
    this.nextId = 1;
    this.moves = level.moves;
    this.movesUsed = 0;
    this.score = 0;
    this.acornsLeft = 0;            // still to drop in
    this.goals = level.goals.map(g => {
      const o = { k: g.k, t: g.t, n: g.n || 0, got: 0 };
      if (g.k === 'weed') o.n = sum(this.weed);
      if (g.k === 'rock') o.n = sum(this.rock.map(x => x ? 1 : 0));
      if (g.k === 'mud') o.n = sum(this.mud);
      if (g.k === 'vine') o.n = sum(this.vine);
      if (g.k === 'acorn') this.acornsLeft = o.n;
      return o;
    });
    this.grid = new Array(this.W * this.H).fill(null);
    this.fill();
  }

  function sum(a) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s; }

  const G = Game.prototype;
  G.idx = function (r, c) { return r * this.W + c; };
  G.inside = function (r, c) { return r >= 0 && c >= 0 && r < this.H && c < this.W; };
  // A cell that can hold a piece right now.
  G.open = function (i) { return !this.hole[i] && !this.rock[i] && !this.mud[i]; };
  G.piece = function (t, sp) { return { id: this.nextId++, t, sp: sp || NONE }; };
  G.matchable = function (p) { return !!p && p.t >= 0 && p.t < ACORN && p.sp !== BLOOM; };
  G.typeAt = function (i) { const p = this.grid[i]; return this.matchable(p) ? p.t : -1; };

  // The starting board: no matches already made, and at least one move.
  G.fill = function () {
    for (let tries = 0; tries < 60; tries++) {
      for (let r = 0; r < this.H; r++) for (let c = 0; c < this.W; c++) {
        const i = this.idx(r, c);
        if (!this.open(i)) { this.grid[i] = null; continue; }
        let t, n = 0;
        do { t = this.rng.int(this.ntypes); n++; } while (n < 30 && this.wouldMatch(r, c, t));
        this.grid[i] = this.piece(t);
      }
      if (this.findGroups().length === 0 && this.findMove()) return;
    }
  };

  // Would type t at (r,c) make a line of 3 with the cells above or to the left, or a 2x2 square?
  G.wouldMatch = function (r, c, t) {
    const at = (rr, cc) => this.inside(rr, cc) ? this.typeAt(this.idx(rr, cc)) : -1;
    if (at(r, c - 1) === t && at(r, c - 2) === t) return true;
    if (at(r - 1, c) === t && at(r - 2, c) === t) return true;
    if (at(r - 1, c) === t && at(r, c - 1) === t && at(r - 1, c - 1) === t) return true;
    return false;
  };

  // Lines of 3+ and 2x2 squares, joined into groups where they share cells. Each group says what special it makes.
  G.findGroups = function () {
    const W = this.W, H = this.H, runs = [], squares = [];
    for (let r = 0; r < H; r++) {
      let c = 0;
      while (c < W) {
        const t = this.typeAt(this.idx(r, c)); let e = c + 1;
        if (t >= 0) while (e < W && this.typeAt(this.idx(r, e)) === t) e++;
        if (t >= 0 && e - c >= 3) { const cells = []; for (let k = c; k < e; k++) cells.push(this.idx(r, k)); runs.push({ dir: 'h', cells }); }
        c = e;
      }
    }
    for (let c = 0; c < W; c++) {
      let r = 0;
      while (r < H) {
        const t = this.typeAt(this.idx(r, c)); let e = r + 1;
        if (t >= 0) while (e < H && this.typeAt(this.idx(e, c)) === t) e++;
        if (t >= 0 && e - r >= 3) { const cells = []; for (let k = r; k < e; k++) cells.push(this.idx(k, c)); runs.push({ dir: 'v', cells }); }
        r = e;
      }
    }
    for (let r = 0; r < H - 1; r++) for (let c = 0; c < W - 1; c++) {
      const a = this.idx(r, c), t = this.typeAt(a);
      if (t >= 0 && this.typeAt(a + 1) === t && this.typeAt(a + W) === t && this.typeAt(a + W + 1) === t) squares.push({ cells: [a, a + 1, a + W, a + W + 1] });
    }
    if (!runs.length && !squares.length) return [];
    // union-find over cells
    const parent = new Map();
    const find = x => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
    const unite = (a, b) => { a = find(a); b = find(b); if (a !== b) parent.set(a, b); };
    const shapes = runs.concat(squares);
    for (const s of shapes) for (const i of s.cells) if (!parent.has(i)) parent.set(i, i);
    for (const s of shapes) for (let k = 1; k < s.cells.length; k++) unite(s.cells[0], s.cells[k]);
    const byRoot = new Map();
    for (const s of shapes) {
      const root = find(s.cells[0]);
      if (!byRoot.has(root)) byRoot.set(root, { cells: new Set(), runs: [], squares: [] });
      const g = byRoot.get(root);
      for (const i of s.cells) g.cells.add(i);
      (s.dir ? g.runs : g.squares).push(s);
    }
    const groups = [];
    for (const g of byRoot.values()) {
      const longest = g.runs.reduce((a, b) => (!a || b.cells.length > a.cells.length ? b : a), null);
      const hasH = g.runs.some(x => x.dir === 'h'), hasV = g.runs.some(x => x.dir === 'v');
      let make = NONE;
      if (longest && longest.cells.length >= 5) make = BLOOM;
      else if (hasH && hasV) make = BOMB;
      else if (longest && longest.cells.length === 4) make = longest.dir === 'h' ? ROW : COL;
      else if (g.squares.length) make = BUG;
      groups.push({ cells: Array.from(g.cells), make, longest, t: this.typeAt(Array.from(g.cells)[0]) });
    }
    return groups;
  };

  // Is there any swap that does something? Returns [a, b] cell indexes or null.
  G.findMove = function () {
    const W = this.W, H = this.H;
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const a = this.idx(r, c);
      for (const [dr, dc] of [[0, 1], [1, 0]]) {
        const rr = r + dr, cc = c + dc;
        if (!this.inside(rr, cc)) continue;
        const b = this.idx(rr, cc);
        if (this.canSwap(a, b) && this.swapWorks(a, b)) return [a, b];
      }
    }
    return null;
  };
  G.allMoves = function () {
    const out = [], W = this.W, H = this.H;
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const a = this.idx(r, c);
      for (const [dr, dc] of [[0, 1], [1, 0]]) {
        const rr = r + dr, cc = c + dc;
        if (!this.inside(rr, cc)) continue;
        const b = this.idx(rr, cc);
        if (this.canSwap(a, b) && this.swapWorks(a, b)) out.push([a, b]);
      }
    }
    return out;
  };

  // How much a working swap helps the goals, for hints: a quick look at what it clears, makes and knocks, with no playing out.
  G.worth = function (a, b) {
    const pa = this.grid[a], pb = this.grid[b], W = this.W, seen = new Set(), knocked = new Set();
    const need = (k, t) => this.goals.some(g => g.k === k && g.got < g.n && (k !== 't' || g.t === t));
    const weed = need('weed'), vine = need('vine'), block = { rock: need('rock'), mud: need('mud') };
    let v = 0;
    const cell = i => {
      if (i < 0 || seen.has(i) || this.hole[i]) return;
      seen.add(i);
      const p = this.grid[i];
      if (this.weed[i]) v += weed ? 4 : 0.5;
      if (this.vine[i]) v += vine ? 4 : 1;
      if (this.rock[i] || this.mud[i]) v += 3;
      if (p && p.t >= 0 && p.t < ACORN) v += need('t', p.t) ? 3 : 0.2;
      if (p && p.sp) v += 6;
      for (let k = i - W; k >= 0; k -= W) if (this.grid[k] && this.grid[k].t === ACORN) v += 2; // it lets an acorn down
    };
    const near = i => {
      const r = Math.floor(i / W), c = i % W;
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        if (!this.inside(r + dr, c + dc)) continue;
        const j = this.idx(r + dr, c + dc); if (knocked.has(j)) continue;
        if (this.rock[j] && block.rock) { knocked.add(j); v += 5; } else if (this.mud[j] && block.mud) { knocked.add(j); v += 5; }
      }
    };
    if (pa.sp && pb.sp) return 40 + (pa.sp === BLOOM ? 20 : 0) + (pb.sp === BLOOM ? 20 : 0);
    if (pa.sp === BLOOM || pb.sp === BLOOM) { const t = (pa.sp === BLOOM ? pb : pa).t; for (let i = 0; i < this.grid.length; i++) if (this.typeAt(i) === t) cell(i); return v; }
    this.grid[a] = pb; this.grid[b] = pa;
    for (const g of this.findGroups()) { for (const i of g.cells) { cell(i); near(i); } v += g.make === BLOOM ? 14 : g.make === BOMB ? 9 : g.make ? 7 : 0; }
    this.grid[a] = pa; this.grid[b] = pb;
    return v;
  };
  // The working swaps, the most helpful first.
  G.bestMoves = function () { return this.allMoves().map(m => [this.worth(m[0], m[1]), m]).sort((x, y) => y[0] - x[0]).map(x => x[1]); };

  // A present for the team: a Ladybug lands on a plain piece. Returns the steps to play, or null when there is no room.
  G.gift = function () {
    const spots = [];
    for (let i = 0; i < this.grid.length; i++) { const p = this.grid[i]; if (this.matchable(p) && !p.sp && !this.vine[i]) spots.push(i); }
    if (!spots.length) return null;
    const i = spots[this.rng.int(spots.length)], p = this.grid[i]; p.sp = BUG;
    return [{ gift: true, made: [{ i, sp: BUG, id: p.id }], clear: [], fx: [], tiles: this.tiles(), grid: this.snapshot() }];
  };

  G.canSwap = function (a, b) {
    if (!this.open(a) || !this.open(b)) return false;
    const pa = this.grid[a], pb = this.grid[b];
    if (!pa || !pb || this.vine[a] || this.vine[b]) return false;
    const ra = Math.floor(a / this.W), ca = a % this.W, rb = Math.floor(b / this.W), cb = b % this.W;
    return Math.abs(ra - rb) + Math.abs(ca - cb) === 1;
  };
  // Would this swap do something (a match, a combo, or a Rainbow Bloom)?
  G.swapWorks = function (a, b) {
    const pa = this.grid[a], pb = this.grid[b];
    if (pa.sp && pb.sp) return true;
    if (pa.sp === BLOOM && this.matchable(pb)) return true;
    if (pb.sp === BLOOM && this.matchable(pa)) return true;
    this.grid[a] = pb; this.grid[b] = pa;
    const ok = this.lineAt(a) || this.lineAt(b);
    this.grid[a] = pa; this.grid[b] = pb;
    return ok;
  };
  // A quick local test: does the piece at i sit in a line of 3 or a 2x2 square?
  G.lineAt = function (i) {
    const t = this.typeAt(i); if (t < 0) return false;
    const W = this.W, r = Math.floor(i / W), c = i % W;
    const at = (rr, cc) => this.inside(rr, cc) ? this.typeAt(this.idx(rr, cc)) : -1;
    let n = 1; for (let k = c - 1; at(r, k) === t; k--) n++; for (let k = c + 1; at(r, k) === t; k++) n++;
    if (n >= 3) return true;
    n = 1; for (let k = r - 1; at(k, c) === t; k--) n++; for (let k = r + 1; at(k, c) === t; k++) n++;
    if (n >= 3) return true;
    for (const [dr, dc] of [[-1, -1], [-1, 0], [0, -1], [0, 0]]) {
      const r0 = r + dr, c0 = c + dc;
      if (at(r0, c0) === t && at(r0, c0 + 1) === t && at(r0 + 1, c0) === t && at(r0 + 1, c0 + 1) === t) return true;
    }
    return false;
  };

  G.snapshot = function () {
    return this.grid.map(p => p ? { id: p.id, t: p.t, sp: p.sp, from: p.from } : null);
  };
  G.tiles = function () {
    return { weed: Array.from(this.weed), rock: Array.from(this.rock), mud: Array.from(this.mud), vine: Array.from(this.vine) };
  };
  G.goalsDone = function () { return this.goals.every(g => g.got >= g.n); };
  G.goalCount = function (k, t, n) {
    for (const g of this.goals) if (g.k === k && (k !== 't' || g.t === t)) g.got = Math.min(g.n, g.got + (n || 1));
  };

  // Try a move. Returns null when it's refused (not next to each other, locked, or no match), else the steps.
  G.trySwap = function (a, b) {
    if (this.moves - this.movesUsed <= 0 || !this.canSwap(a, b) || !this.swapWorks(a, b)) return null;
    const pa = this.grid[a], pb = this.grid[b];
    this.grid[a] = pb; this.grid[b] = pa;
    this.movesUsed++;
    const steps = [{ swap: [a, b], grid: this.snapshot() }];
    this.mudCleared = false;
    this.cascade = 0;
    // pa now sits at b, pb at a
    if (pa.sp && pb.sp) this.combo(b, a, steps);
    else if (pa.sp === BLOOM) this.bloomSwap(b, pb.t, steps, a);
    else if (pb.sp === BLOOM) this.bloomSwap(a, pa.t, steps, b);
    this.settle(steps, [a, b]);
    this.mudSpread(steps);
    this.ensureMove(steps);
    return steps;
  };

  // Clearing: one wave clears a set of cells, fires any specials it hits (which clear more), then pieces fall.
  G.wave = function (seed, made, fx, opts) {
    opts = opts || {};
    const W = this.W, queue = seed.slice(), cleared = [], hitBlock = new Set(), fired = new Set(opts.fired || []);
    const keep = new Set(made.map(m => m.i));
    let tilesScore = 0;
    const hit = i => {
      // rock and mud take one hit per wave
      if (this.rock[i] && !hitBlock.has(i)) { hitBlock.add(i); this.rock[i]--; tilesScore += 30; if (!this.rock[i]) this.goalCount('rock'); return true; }
      if (this.mud[i] && !hitBlock.has(i)) { hitBlock.add(i); this.mud[i] = 0; this.mudCleared = true; tilesScore += 30; this.goalCount('mud'); return true; }
      return false;
    };
    const seen = new Set();
    while (queue.length) {
      const i = queue.shift();
      if (i < 0 || i >= this.grid.length || this.hole[i]) continue;
      if (hit(i)) continue;
      if (seen.has(i)) continue;
      seen.add(i);
      const p = this.grid[i];
      if (this.weed[i]) { this.weed[i]--; tilesScore += 30; this.goalCount('weed'); }
      if (this.vine[i]) { this.vine[i] = 0; tilesScore += 30; this.goalCount('vine'); }
      if (!p || keep.has(i)) continue;   // a new special stays where it was made
      if (p.t === ACORN) continue;            // acorns can't be broken, only brought down
      this.grid[i] = null;
      cleared.push({ i, id: p.id, t: p.t, sp: p.sp });
      if (p.t >= 0 && p.t < ACORN) this.goalCount('t', p.t);
      if (p.sp && !fired.has(p.id)) { fired.add(p.id); this.fire(i, p, queue, fx); }
    }
    // matches knock the rocks and mud next to them
    if (opts.near) for (const i of opts.near) {
      const r = Math.floor(i / W), c = i % W;
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const rr = r + dr, cc = c + dc;
        if (this.inside(rr, cc)) hit(this.idx(rr, cc));
      }
    }
    for (const m of made) {
      const p = this.grid[m.i];
      if (p) { p.sp = m.sp; if (m.sp === BLOOM) p.t = -1; }
    }
    this.cascade++;
    this.score += cleared.length * 20 * Math.min(this.cascade, 6) + tilesScore + made.length * 50;
    return cleared;
  };

  // What a special does when it is cleared. It adds the cells it reaches to the queue.
  G.fire = function (i, p, queue, fx) {
    const W = this.W, H = this.H, r = Math.floor(i / W), c = i % W;
    if (p.sp === ROW) { fx.push({ k: 'row', r, c }); for (let k = 0; k < W; k++) queue.push(this.idx(r, k)); }
    else if (p.sp === COL) { fx.push({ k: 'col', r, c }); for (let k = 0; k < H; k++) queue.push(this.idx(k, c)); }
    else if (p.sp === BOMB) { fx.push({ k: 'bomb', r, c, n: 1 }); this.area(r, c, 1, queue); }
    else if (p.sp === BUG) { const to = this.bugTarget(i); fx.push({ k: 'bug', r, c, to }); if (to >= 0) queue.push(to); }
    else if (p.sp === BLOOM) {
      const t = this.commonType(); const cells = [];
      for (let k = 0; k < this.grid.length; k++) if (this.typeAt(k) === t) { cells.push(k); queue.push(k); }
      fx.push({ k: 'bloom', r, c, t, cells });
    }
  };
  G.area = function (r, c, n, queue) {
    for (let rr = r - n; rr <= r + n; rr++) for (let cc = c - n; cc <= c + n; cc++) if (this.inside(rr, cc)) queue.push(this.idx(rr, cc));
  };
  G.commonType = function () {
    const n = new Array(ACORN).fill(0);
    for (let k = 0; k < this.grid.length; k++) { const t = this.typeAt(k); if (t >= 0) n[t]++; }
    let best = 0; for (let t = 1; t < ACORN; t++) if (n[t] > n[best]) best = t;
    return best;
  };
  // The Ladybug flies to something the level wants: a blocker, a weed, or a piece of a type still to collect.
  G.bugTarget = function (from) {
    const want = [];
    const need = k => this.goals.some(g => g.k === k && g.got < g.n);
    for (let i = 0; i < this.grid.length; i++) {
      if (i === from || this.hole[i]) continue;
      let w = 0;
      if (this.rock[i] && need('rock')) w = 5;
      else if (this.mud[i] && need('mud')) w = 5;
      else if (this.weed[i] && need('weed')) w = 3 + this.weed[i];
      else if (this.vine[i] && need('vine')) w = 4;
      else { const t = this.typeAt(i); if (t >= 0 && this.goals.some(g => g.k === 't' && g.t === t && g.got < g.n)) w = 2; }
      if (w) want.push([w, i]);
    }
    if (!want.length) { for (let i = 0; i < this.grid.length; i++) if (i !== from && this.open(i) && this.grid[i]) want.push([1, i]); }
    if (!want.length) return -1;
    const top = Math.max(...want.map(x => x[0]));
    const best = want.filter(x => x[0] === top);
    return best[this.rng.int(best.length)][1];
  };

  // Two specials swapped together.
  G.combo = function (at, other, steps) {
    const W = this.W, H = this.H, r = Math.floor(at / W), c = at % W;
    const p = this.grid[at], q = this.grid[other];
    const fx = [], queue = [], kinds = [p.sp, q.sp].sort((x, y) => x - y);
    const fired = [p.id, q.id];
    const line = (sp, rr, cc) => {
      if (sp === ROW || sp === COL) {
        fx.push({ k: 'row', r: rr, c: cc }); fx.push({ k: 'col', r: rr, c: cc });
        for (let k = 0; k < W; k++) queue.push(this.idx(rr, k));
        for (let k = 0; k < H; k++) queue.push(this.idx(k, cc));
      } else if (sp === BOMB) { fx.push({ k: 'bomb', r: rr, c: cc, n: 1 }); this.area(rr, cc, 1, queue); }
      else if (sp === BUG) { const to = this.bugTarget(this.idx(rr, cc)); fx.push({ k: 'bug', r: rr, c: cc, to }); if (to >= 0) queue.push(to); }
    };
    const [x, y] = kinds;
    queue.push(at, other);
    if (y === BLOOM && x === BLOOM) {
      fx.push({ k: 'bloom', r, c, t: -1, cells: [] });
      for (let k = 0; k < this.grid.length; k++) queue.push(k);
    } else if (y === BLOOM) {
      // every piece of the other special's type becomes that special, then they all go off
      const sp = x, t = p.sp === BLOOM ? q.t : p.t, cells = [];
      for (let k = 0; k < this.grid.length; k++) {
        const pk = this.grid[k];
        if (this.matchable(pk) && pk.t === t && k !== at && k !== other) { pk.sp = sp === ROW || sp === COL ? (this.rng.next() < 0.5 ? ROW : COL) : sp; cells.push(k); queue.push(k); }
      }
      fx.push({ k: 'bloom', r, c, t, cells });
      steps.push({ grid: this.snapshot(), tiles: this.tiles(), fx: [], clear: [], made: [] });
    } else if ((x === ROW || x === COL) && (y === ROW || y === COL)) {
      line(ROW, r, c);
    } else if ((x === ROW || x === COL) && y === BOMB) {
      for (let k = -1; k <= 1; k++) {
        if (this.inside(r + k, c)) { fx.push({ k: 'row', r: r + k, c }); for (let j = 0; j < W; j++) queue.push(this.idx(r + k, j)); }
        if (this.inside(r, c + k)) { fx.push({ k: 'col', r, c: c + k }); for (let j = 0; j < H; j++) queue.push(this.idx(j, c + k)); }
      }
    } else if (x === BOMB && y === BOMB) {
      fx.push({ k: 'bomb', r, c, n: 2 }); this.area(r, c, 2, queue);
    } else if (x === BUG && y === BUG) {
      for (let k = 0; k < 3; k++) { const to = this.bugTarget(at); fx.push({ k: 'bug', r, c, to }); if (to >= 0) queue.push(to); }
    } else if (y === BUG || x === BUG) {
      // the Ladybug carries the other special to its target and sets it off there
      const carried = x === BUG ? y : x, to = this.bugTarget(at);
      fx.push({ k: 'bug', r, c, to });
      if (to >= 0) { line(carried, Math.floor(to / W), to % W); queue.push(to); }
    }
    const cleared = this.wave(queue, [], fx, { fired });
    steps.push({ clear: cleared, fx, made: [], tiles: this.tiles(), grid: null });
    this.fall(steps[steps.length - 1]);
  };

  // A Rainbow Bloom swapped with a plain piece clears every piece of that type.
  G.bloomSwap = function (bloomAt, t, steps, otherAt) {
    const W = this.W, r = Math.floor(bloomAt / W), c = bloomAt % W, queue = [bloomAt], cells = [];
    for (let k = 0; k < this.grid.length; k++) if (this.typeAt(k) === t) { cells.push(k); queue.push(k); }
    const fx = [{ k: 'bloom', r, c, t, cells }];
    const p = this.grid[bloomAt];
    const cleared = this.wave(queue, [], fx, { fired: [p.id] });
    steps.push({ clear: cleared, fx, made: [], tiles: this.tiles(), grid: null });
    this.fall(steps[steps.length - 1]);
  };

  // Clear matches until the board is still. `prefer` are the swapped cells, where new specials appear.
  G.settle = function (steps, prefer) {
    for (let guard = 0; guard < 60; guard++) {
      const groups = this.findGroups();
      if (!groups.length) break;
      const seed = [], made = [], near = [], fx = [];
      for (const g of groups) {
        for (const i of g.cells) { seed.push(i); near.push(i); }
        if (g.make) {
          let at = -1;
          for (const i of prefer || []) if (g.cells.includes(i) && !(this.grid[i] && this.grid[i].sp)) at = i;
          if (at < 0) {
            const line = g.longest ? g.longest.cells : g.cells;
            const free = line.filter(i => this.grid[i] && !this.grid[i].sp);
            const pool = free.length ? free : g.cells.filter(i => this.grid[i] && !this.grid[i].sp);
            if (pool.length) at = pool[Math.floor(pool.length / 2)];
          }
          if (at >= 0) made.push({ i: at, sp: g.make });
        }
      }
      const cleared = this.wave(seed, made, fx, { near });
      const step = { clear: cleared, fx, made: made.map(m => ({ i: m.i, sp: m.sp, id: this.grid[m.i] && this.grid[m.i].id })), tiles: this.tiles(), grid: null, cascade: this.cascade };
      steps.push(step);
      this.fall(step);
      prefer = null;
    }
  };

  // Pieces fall down their column past holes and blockers; new ones drop in from the top. Acorns that reach the
  // bottom of their column are collected.
  G.fall = function (step) {
    const W = this.W, H = this.H;
    for (let loop = 0; loop < 8; loop++) {
      for (let c = 0; c < W; c++) {
        const cells = [];
        for (let r = H - 1; r >= 0; r--) { const i = this.idx(r, c); if (this.open(i)) cells.push(i); }
        // vined pieces stay put; everything else in the column falls past them
        const stay = new Set(cells.filter(i => this.vine[i] && this.grid[i]));
        const pieces = [];
        for (const i of cells) if (!stay.has(i) && this.grid[i]) pieces.push(this.grid[i]);
        // new pieces start above the top row, the lowest one first (from = -1, -2, ...)
        let k = 0, fresh = 0;
        for (const i of cells) {
          if (stay.has(i)) continue;
          if (k < pieces.length) { this.grid[i] = pieces[k++]; delete this.grid[i].from; }
          else { const p = this.spawn(); p.from = -1 - fresh++; this.grid[i] = p; }
        }
      }
      // acorns at the bottom of their column are collected
      let got = 0;
      for (let c = 0; c < W; c++) {
        for (let r = H - 1; r >= 0; r--) {
          const i = this.idx(r, c);
          if (this.hole[i]) continue;
          if (!this.open(i)) break;
          const p = this.grid[i];
          if (p && p.t === ACORN) { this.grid[i] = null; this.goalCount('acorn'); this.score += 200; got++; (step.acorns = step.acorns || []).push({ i, id: p.id }); }
          break;
        }
      }
      if (!got) break;
    }
    step.grid = this.snapshot();
  };
  G.spawn = function () {
    if (this.acornsLeft > 0) {
      let on = 0; for (const p of this.grid) if (p && p.t === ACORN) on++;
      if (on < 2 && this.rng.next() < 0.12) { this.acornsLeft--; return this.piece(ACORN); }
    }
    return this.piece(this.rng.int(this.ntypes));
  };

  // Mud creeps: if no mud was cleared this move, one patch spreads to a plain piece next to it.
  G.mudSpread = function (steps) {
    if (this.mudCleared || !this.goals.some(g => g.k === 'mud' && g.got < g.n)) return;
    const W = this.W, spots = [];
    for (let i = 0; i < this.grid.length; i++) {
      if (!this.mud[i]) continue;
      const r = Math.floor(i / W), c = i % W;
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const rr = r + dr, cc = c + dc; if (!this.inside(rr, cc)) continue;
        const j = this.idx(rr, cc), p = this.grid[j];
        if (this.open(j) && p && !p.sp && p.t !== ACORN && !this.vine[j] && !this.weed[j]) spots.push(j);
      }
    }
    if (!spots.length) return;
    const j = spots[this.rng.int(spots.length)];
    const p = this.grid[j];
    this.grid[j] = null; this.mud[j] = 1;
    for (const g of this.goals) if (g.k === 'mud') g.n++;
    steps.push({ clear: [{ i: j, id: p.id, t: p.t, sp: 0, mud: true }], fx: [{ k: 'mud', i: j }], made: [], tiles: this.tiles(), grid: this.snapshot() });
  };

  // No moves left on the board: mix the plain pieces until there is one.
  G.ensureMove = function (steps) {
    if (this.findMove()) return;
    const spots = [];
    for (let i = 0; i < this.grid.length; i++) { const p = this.grid[i]; if (p && !p.sp && p.t !== ACORN && !this.vine[i]) spots.push(i); }
    for (let tries = 0; tries < 80; tries++) {
      const types = spots.map(i => this.grid[i].t);
      for (let k = types.length - 1; k > 0; k--) { const j = this.rng.int(k + 1); [types[k], types[j]] = [types[j], types[k]]; }
      if (tries > 40) for (let k = 0; k < types.length; k++) types[k] = this.rng.int(this.ntypes);
      spots.forEach((i, k) => { this.grid[i].t = types[k]; });
      if (!this.findGroups().length && this.findMove()) break;
    }
    if (this.findGroups().length) this.settle(steps, null);
    steps.push({ shuffle: true, grid: this.snapshot(), tiles: this.tiles(), clear: [], fx: [], made: [] });
  };

  G.movesLeft = function () { return this.moves - this.movesUsed; };
  G.won = function () { return this.goalsDone(); };
  G.lost = function () { return !this.goalsDone() && this.movesLeft() <= 0; };
  // Stars come from the moves left when the goals are met (extra moves after lost tries don't count towards them).
  G.stars = function () {
    const extra = this.level.extra || 0, left = this.movesLeft() - extra, m = this.moves - extra;
    return left >= Math.ceil(m * 0.25) ? 3 : left >= Math.ceil(m * 0.1) ? 2 : 1;
  };
  G.addMoves = function (n) { this.moves += n; };

  // The finish: each move left becomes a Sprinkler, and they all go off together, for points.
  G.finale = function () {
    const steps = [], left = this.movesLeft();
    if (left <= 0) return steps;
    const plain = [];
    for (let i = 0; i < this.grid.length; i++) { const p = this.grid[i]; if (this.matchable(p) && !p.sp) plain.push(i); }
    for (let k = plain.length - 1; k > 0; k--) { const j = this.rng.int(k + 1); [plain[k], plain[j]] = [plain[j], plain[k]]; }
    const picked = plain.slice(0, Math.min(left, 15)), made = [];
    for (const i of picked) { const p = this.grid[i]; p.sp = this.rng.next() < 0.5 ? ROW : COL; made.push({ i, sp: p.sp, id: p.id }); }
    this.score += (left - picked.length) * 100;
    this.movesUsed = this.moves;
    steps.push({ made, clear: [], fx: [], tiles: this.tiles(), grid: this.snapshot(), finale: true });
    this.cascade = 0;
    const fx = [], cleared = this.wave(picked, [], fx, {});
    const st = { clear: cleared, fx, made: [], tiles: this.tiles(), grid: null, finale: true };
    steps.push(st);
    this.fall(st);
    this.settle(steps, null);
    return steps;
  };

  // Shovel booster: dig out one cell (piece or blocker).
  G.dig = function (i) {
    if (this.hole[i]) return null;
    this.mudCleared = false; this.cascade = 0;
    const steps = [], fx = [{ k: 'dig', i }];
    const cleared = this.wave([i], [], fx, {});
    const st = { clear: cleared, fx, made: [], tiles: this.tiles(), grid: null };
    steps.push(st); this.fall(st);
    this.settle(steps, null);
    this.ensureMove(steps);
    return steps;
  };

  const api = { Game, Rng, TYPES, SPECIALS, ACORN, NONE, ROW, COL, BOMB, BUG, BLOOM };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SSBoard = api;
})(typeof self !== 'undefined' ? self : this);
