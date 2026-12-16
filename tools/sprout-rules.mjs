// Sprout Swap rules test: plays random games and checks the board never breaks, plus a few exact cases.
// node tools/sprout-rules.mjs
import { createRequire } from 'module';
import assert from 'assert/strict';
const require = createRequire(import.meta.url);
const B = require('../sprout-swap/board.js');
const { LEVELS } = require('../sprout-swap/levels.js');

function check(g, where) {
  const ids = new Set();
  for (let i = 0; i < g.grid.length; i++) {
    const p = g.grid[i];
    if (g.open(i)) {
      assert.ok(p, `${where}: empty open cell ${i}`);
      assert.ok(!ids.has(p.id), `${where}: id ${p.id} twice`); ids.add(p.id);
      assert.ok(p.sp === B.BLOOM ? p.t === -1 : p.t >= 0 && p.t <= B.ACORN, `${where}: bad type ${p.t}`);
    } else assert.equal(p, null, `${where}: piece in a closed cell ${i}`);
  }
  assert.equal(g.findGroups().length, 0, `${where}: matches left on a still board`);
  assert.ok(g.findMove(), `${where}: no move left`);
  for (const x of g.goals) assert.ok(x.got <= x.n && x.got >= 0, `${where}: goal count`);
}

let games = 0, moves = 0, specials = new Map();
for (const level of LEVELS) for (let s = 0; s < 25; s++) {
  const g = new B.Game(level, { seed: 77 + s * 131 });
  check(g, `L${level.n} start`);
  while (!g.won() && !g.lost()) {
    const all = g.allMoves(), m = all[g.rng.int(all.length)];
    const steps = g.trySwap(m[0], m[1]);
    assert.ok(steps && steps.length, 'listed move refused');
    for (const st of steps) for (const f of st.fx || []) specials.set(f.k, (specials.get(f.k) || 0) + 1);
    for (const st of steps) assert.ok(st.grid, 'step without a board');
    check(g, `L${level.n} seed ${s} move ${g.movesUsed}`);
    moves++;
  }
  if (g.won()) { g.finale(); check(g, `L${level.n} finale`); }
  games++;
}
// blockers that later areas use: rocks, mud, vines, acorns
{
  const lvl = { moves: 40, types: 5, goals: [{ k: 'rock' }, { k: 'mud' }, { k: 'vine' }, { k: 'acorn', n: 4 }],
    map: ['..r..R..', '.v....v.', '...mm...', 'r..mm..r', '.v....v.', '..R..r..', '#......#', '........'] };
  let won = 0;
  for (let s = 0; s < 40; s++) {
    const g = new B.Game(lvl, { seed: 900 + s });
    check(g, 'blockers start');
    while (!g.won() && !g.lost()) {
      const all = g.allMoves(), m = all[g.rng.int(all.length)];
      assert.ok(g.trySwap(m[0], m[1]));
      check(g, `blockers seed ${s} move ${g.movesUsed}`);
    }
    if (g.won()) won++;
  }
  console.log(`blockers level: random bot won ${won}/40`);
}
// a refused swap costs nothing
{
  const g = new B.Game(LEVELS[0], { seed: 5 });
  let bad = null;
  for (let a = 0; a < 63 && !bad; a++) if ((a % 8) < 7 && !g.swapWorks(a, a + 1)) bad = [a, a + 1];
  const before = JSON.stringify(g.snapshot());
  assert.equal(g.trySwap(bad[0], bad[1]), null);
  assert.equal(g.movesUsed, 0); assert.equal(JSON.stringify(g.snapshot()), before);
}
// four in a row makes a Sprinkler where the swap landed; five makes a Rainbow Bloom
{
  const lvl = { moves: 5, types: 5, goals: [{ k: 't', t: 0, n: 99 }], map: Array(8).fill('........') };
  const g = new B.Game(lvl, { seed: 9 });
  const set = (r, c, t) => { g.grid[g.idx(r, c)] = g.piece(t); };
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) set(r, c, (r * 2 + c + (r >> 1)) % 5 + (0));
  // clear any accidental matches by using a checker of 4 types, then plant a 4-line with a gap
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) set(r, c, 1 + ((r + c) % 2) + 2 * (r % 2 ? 1 : 0) % 4);
  assert.equal(g.findGroups().length, 0, 'test board starts still');
  set(7, 0, 0); set(7, 1, 0); set(7, 3, 0); set(6, 2, 0); set(7, 2, 4);
  const steps = g.trySwap(g.idx(6, 2), g.idx(7, 2));
  assert.ok(steps, '4-line swap works');
  const made = steps.flatMap(s => s.made || []);
  assert.ok(made.some(m => m.sp === B.ROW && m.i === g.idx(7, 2)), 'Sprinkler made at the swap: ' + JSON.stringify(made));
}
console.log(`ok: ${games} games, ${moves} moves; effects seen: ${[...specials].map(([k, n]) => k + ' ' + n).join(', ')}`);
