// How long a run of Leap Street lasts, and what ends it, for three pretend players: node tools/leap-sim.mjs [runs]
// They play the real page with its clock moved by hand and nothing drawn, so 300 runs take seconds. They look, wait, press late and sometimes don't look
// at all; they are for comparing one version with the next, not for saying how long a real person lasts.
import { open } from './leap-page.mjs';
const RUNS = +process.argv[2] || 300;
/** think = seconds between landing and looking, late = seconds from looking to pressing, rash = how often they press without looking, blur = how far off they judge a gap. */
const PEOPLE = { child: { think: 0.55, late: 0.38, rash: 0.09, blur: 0.5 }, grownup: { think: 0.3, late: 0.27, rash: 0.03, blur: 0.3 }, keen: { think: 0.12, late: 0.2, rash: 0.008, blur: 0.15 } };
const { page, close } = await open();
for (const [who, m] of Object.entries(PEOPLE)) {
  const r = await page.evaluate(([m, RUNS]) => {
    const G = window.__leap, out = [], R = Math.random;
    const safe = (row, x) => {
      if (!row || row.blocked.has(Math.round(x))) return false;
      const off = (R() - 0.5) * 2 * m.blur, t = m.late + 0.13;
      if (row.type === 'road') return !row.movers.some((c) => [0, 0.25, 0.5].some((d) => Math.abs(c.x + row.dir * row.speed * (t + d) + off - x) < c.len / 2 + 0.35));
      if (row.type === 'river') return row.movers.some((c) => Math.abs(c.x + row.dir * row.speed * t + off - x) < c.len / 2 - 0.15);
      if (row.type === 'rails') return !row.train.active && row.warn <= 0;
      return true;
    };
    for (let n = 0; n < RUNS; n++) {
      G.start(); let t = 0, wait = m.think, go = null;
      while (G.state === 'play' && t < 600) {
        G.step(); t += 1 / 60; const P = G.P; if (P.hop || G.state !== 'play') continue;
        if ((wait -= 1 / 60) > 0) continue;
        if (go) { G.act(go[0], go[1]); go = null; wait = m.think * (0.6 + R() * 0.8); continue; }
        const x = P.x, next = G.rows.get(P.r + 1), here = G.rows.get(P.r), set = (a) => { go = a; wait = m.late * (0.7 + R() * 0.6); };
        if (R() < m.rash || safe(next, Math.round(x))) set([0, 1]);
        else if (next.blocked.has(Math.round(x))) { const d = x > 0 ? -1 : 1, s = [d, -d].find((d) => Math.abs(Math.round(x) + d) <= 4 && safe(here, Math.round(x) + d)); if (s) set([s, 0]); else wait = 0.1; }
        else wait = 0.1;
      }
      out.push([t, G.score, G.P.dead || 'still going']);
    }
    return out;
  }, [m, RUNS]);
  const mid = (i, q) => r.map((x) => x[i]).sort((a, b) => a - b)[Math.floor(r.length * q)], why = {}; for (const x of r) why[x[2]] = (why[x[2]] || 0) + 1;
  console.log(`${who.padEnd(8)} seconds ${[0.25, 0.5, 0.75].map((q) => mid(0, q).toFixed(0)).join(' / ')}   hops ${[0.25, 0.5, 0.75].map((q) => mid(1, q)).join(' / ')}   over in 10 s: ${Math.round(r.filter((x) => x[0] < 10).length / r.length * 100)}%   ${Object.entries(why).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${Math.round(n / r.length * 100)}%`).join(', ')}`);
}
await close();
