// Sprout Swap balance bot: plays every level many times and reports win rates and stars.
// node tools/sprout-sim.mjs [runs] [level]
//   "kid" picks a random working swap; "greedy" picks the swap that helps the goals most right now;
//   "mid" (the one the moves are tuned on, roughly a child who's getting the hang of it) mixes the two half and half.
//   "hint" makes the swap the game itself would hint at, every time.
//   Targets: mid wins about 95% early in the Front Yard and about 75% by its last levels and the Veggie Patch's.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const B = require('../sprout-swap/board.js');
const { LEVELS } = require('../sprout-swap/levels.js');
const runs = +(process.argv[2] || 60), only = +(process.argv[3] || 0);

const progress = g => g.goals.reduce((s, x) => s + Math.min(x.got, x.n) / Math.max(1, x.n), 0);
function play(level, seed, style) {
  const g = new B.Game(level, { seed });
  let guard = 0;
  while (!g.won() && !g.lost() && guard++ < 200) {
    const moves = g.allMoves();
    if (!moves.length) throw new Error('no moves on level ' + level.n);
    let pick;
    if (style === 'hint') pick = g.bestMoves()[0];
    else if (style === 'kid' || (style === 'mid' && g.rng.next() < 0.5)) pick = moves[Math.floor(g.rng.next() * moves.length)];
    else {
      let best = -1;
      for (const m of moves) {
        const sim = Object.assign(Object.create(B.Game.prototype), structuredClone({ ...g, level: null }));
        sim.level = g.level; sim.rng = new B.Rng(g.rng.s); Object.setPrototypeOf(sim.rng, B.Rng.prototype);
        const before = progress(sim); sim.trySwap(m[0], m[1]);
        const v = (progress(sim) - before) * 100 + sim.score / 1000 + Math.random() * 0.01;
        if (v > best) { best = v; pick = m; }
      }
    }
    const steps = g.trySwap(pick[0], pick[1]);
    if (!steps) throw new Error('refused a listed move');
  }
  return { won: g.won(), stars: g.won() ? g.stars() : 0, left: g.movesLeft() };
}
for (const level of LEVELS) {
  if (only && level.n !== only) continue;
  const out = {};
  for (const style of ['kid', 'mid', 'greedy', 'hint']) {
    let w = 0, st = 0, left = 0;
    const n = style === 'kid' ? runs : Math.ceil(runs / 2);
    for (let k = 0; k < n; k++) { const r = play(level, 1000 + k * 7919, style); if (r.won) { w++; st += r.stars; left += r.left; } }
    out[style] = `${Math.round(100 * w / n)}% win, ${(st / Math.max(1, w)).toFixed(1)}★, ${(left / Math.max(1, w)).toFixed(1)} left`;
  }
  console.log(`L${String(level.n).padStart(2)} moves ${level.moves}  mid ${out.mid}  |  kid ${out.kid}  |  greedy ${out.greedy}  |  hint ${out.hint}`);
}
