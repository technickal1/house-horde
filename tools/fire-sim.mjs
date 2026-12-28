// Fire Truck Crew, Teamwork version: bots play it at every crew size and it fails if somebody waits too long.  node tools/fire-sim.mjs [games]
import { makeTeam, TEAM, COLS } from '../fire-truck-crew/team.js';
const games = +process.argv[2] || 12, DT = 1 / 30; let bad = 0;
const rng = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Plays all five streets. feet: people on foot; slow: seconds each takes to decide; idle: how many of them never press; button: seconds between presses, 0 for the helper; flock: they all go to the nearest fire and don't spread out;
 *  follow: they only do what their phone lights up. */
function play({ feet, slow = 0.7, idle = 0, button = 0, flock = false, follow = false, seed }) {
  const random = rng(seed), waits = [], calls = [], secs = []; let together = 0, outs = 0, trips = 0, late = 0; const water = {};
  const G = makeTeam({ random, on: (k, f, ids) => { if (k === 'out') { outs++; if (f.n > 1) { together++; calls.push(f.alone); } for (const i of ids) water[i] = (water[i] || 0) + 1; } } }), T = G.T;
  const men = Array.from({ length: feet }, (_, i) => ({ id: 'p' + i, next: 0, wait: 0, idle: i < idle })); men.forEach((m) => G.join(m.id)); T.truck.person = button > 0;
  // nobody reacts in step with the others
  const pace = () => slow * (0.6 + 0.8 * random());
  for (let lv = 0; lv < TEAM.length; lv++) {
    G.start(lv); for (const m of men) m.next = T.t + pace(); const from = T.t; let press = T.t + 1;
    while (!T.done && T.t - from < 600) {
      G.step(DT); if (button && T.t > press) { G.press(); press = T.t + button; }
      for (const m of men) {
        if (m.idle) continue; const w = T.crew.find((q) => q.id === m.id), here = !w.moving && G.at(Math.round(w.x)); const useful = w.moving || here || G.live().some((f) => T.t > f.born + 0.6 && G.hoses(f) < f.n);
        if (T.t > from + 3 && T.goal - T.out > 1) { if (useful) { if (m.wait > 0.2) waits.push(m.wait); m.wait = 0; } else m.wait += DT; }
        // a walk to a fire that is out before they get there is a walk for nothing
        if (m.to && (m.to.left <= 0 || !w.moving)) { trips++; if (m.to.left <= 0) late++; m.to = null; }
        if (here) { if (!w.hold) { if (!m.see) m.see = T.t; if (T.t - m.see > slow) { G.water(m.id, true); m.see = 0; } } m.next = T.t + pace(); continue; }
        m.see = 0; if (w.hold) G.water(m.id, false); if (w.moving || T.t < m.next) continue; m.next = T.t + pace();
        if (follow) { const go = G.way(w); if (go === 'l' || go === 'r') { G.walk(m.id, go === 'l' ? -1 : 1); G.walk(m.id, 0); } continue; }
        const open = G.live().map((f) => [Math.abs(f.c - w.x) + (G.hoses(f) && f.n > 1 ? -2 : 0) + (flock ? 0 : T.crew.filter((q) => q !== w && Math.round(q.to) === f.c).length * (f.n > 1 ? 0.2 : 2)) + random(), f]).sort((a, b) => a[0] - b[0])[0]; if (open) { const d = Math.sign(open[1].c - w.x); if (d) { m.to = open[1]; G.walk(m.id, d); const steps = Math.abs(open[1].c - Math.round(w.x)); w.to = Math.min(COLS - 1, Math.max(0, Math.round(w.x) + d * steps)); w.dir = 0; } }
      }
    }
    secs.push(T.t - from); if (!T.done) { bad++; console.log('STUCK', { feet, slow, idle, button, seed, lv }); break; }
  }
  return { waits, calls, secs, together, outs, water, trips, late };
}
const at = (a, p) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : 0), row = (name, o, most) => {
  const R = Array.from({ length: games }, (_, i) => play({ ...o, seed: i * 977 + 5 })), W = R.flatMap((r) => r.waits), K = R.flatMap((r) => r.calls), S = [0, 1, 2, 3, 4].map((i) => R.reduce((s, r) => s + r.secs[i], 0) / R.length), long = Math.max(...R.flatMap((r) => r.secs)), n = R[0].outs;
  const share = R.map((r) => { const v = Object.entries(r.water).filter(([k]) => k !== 'helper').map(([, x]) => x); return Math.min(...v) / (v.reduce((a, c) => a + c, 0) / v.length); });
  const lost = R.reduce((n, r) => n + r.late, 0) / Math.max(1, R.reduce((n, r) => n + r.trips, 0));
  const ok = long < most && at(W, 0.95) <= 3.2 && Math.max(0, ...W) < 8 && lost <= 0.1; if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(34)} streets ${S.map((s) => s.toFixed(0).padStart(3)).join(' ')} s, longest ${long.toFixed(0)}; ${n} fires; waits: ${(W.length / games).toFixed(0)} a game, 95% under ${at(W, 0.95).toFixed(1)} s, longest ${Math.max(0, ...W).toFixed(1)}; second hose after ${at(K, 0.5).toFixed(1)} s, 95% ${at(K, 0.95).toFixed(1)}; smallest share ${Math.round(at(share, 0.5) * 100)}%; walks for nothing ${Math.round(lost * 100)}%`);
};
for (const feet of [1, 2, 3, 4, 5, 6]) row(`${feet} on foot, truck helper`, { feet }, 130);
for (const feet of [1, 3, 5]) row(`${feet} on foot, one button every 5 s`, { feet, button: 5 }, 140);
for (const button of [5, 10]) row(`one button alone, every ${button} s`, { feet: 0, button }, 260);
for (const feet of [3, 4, 6]) row(`${feet} on foot, all to the nearest fire`, { feet, flock: true }, 200);
for (const feet of [1, 3, 6]) row(`${feet} on foot, only the lit arrows`, { feet, follow: true }, 130);
row('2 on foot, both slow (3 s)', { feet: 2, slow: 3 }, 200); row('3 on foot, one never presses', { feet: 3, idle: 1 }, 200); row('1 who never presses, button every 5 s', { feet: 1, idle: 1, button: 5 }, 420);
process.exitCode = bad ? 1 : 0; console.log(bad ? bad + ' problems' : 'all good');
