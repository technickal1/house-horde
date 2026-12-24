// Home Run Crew balance test:  node tools/homerun-sim.mjs   Plays whole games with no browser. Fails if a game sticks, drags on, or the goals are out of reach.
import { readFileSync } from 'node:fs';
const m = { exports: {} }; new Function('module', readFileSync(new URL('../home-run-crew/rules.js', import.meta.url), 'utf8'))(m);
const { Game, Team, SPEEDS, T } = m.exports, N = 300, avg = a => a.reduce((x, y) => x + y, 0) / a.length, bad = [];
// batter: full = how often the press lands on a full ball, off = near it, the rest far too early or no press at all
// hands: 'helper' (nobody there), 'quick', 'slow', 'greedy' (never stops running), 'gone' (a person who never presses); field: 'press' (one button) or 'stick'
function play({ team = false, real = false, speed = 0, people = 1, crew = 4, full = 0.6, off = 0.25, hands = 'quick', field = 'press' }) {
  const seats = Array.from({ length: 6 }, (_, i) => ({ on: i < Math.max(crew, people), human: i < people })), g = new (team ? Team : Game)({ real, speed, seats });
  const dt = 1 / 30, sp = SPEEDS[speed], leg = T.leg * sp.run, late = hands === 'quick' ? 0.5 : 1.4, wait = {}; let was = '', plan = 99, tot = 0;
  while (!g.over && tot < 3000) {
    if (g.phase !== was) { was = g.phase; for (let i = 0; i < 6; i++) wait[i] = late * (0.7 + Math.random() * 0.6); if (was === 'pitch') { const r = Math.random(); plan = r < full ? sp.grow + sp.full * Math.random() : r < full + off ? sp.grow * (0.76 + 0.17 * Math.random()) : r < full + off + 0.08 ? sp.grow * 0.4 : 99; } }
    if (hands !== 'gone') for (let i = 0; i < people; i++) {
      if (g.phase === 'pitch') { if (i === g.bat && g.t >= plan) { g.press(i); plan = 99; } continue; }
      if ((wait[i] -= dt) > 0) continue; const r = g.runners[i];
      if (g.phase === 'run' && i !== g.bat) { const need = r.k < 1 ? (1 - r.k) * leg + leg : leg; if (hands === 'greedy' || g.len - g.t > need) { g.press(i); wait[i] = late; } }
      if (g.phase === 'lob') { if (field === 'press') g.press(i); else { const b = g.near(r, g.balls); g.steer(i, g.far(r, b) < 0.4 ? 0 : b.x - r.x, g.far(r, b) < 0.4 ? 0 : b.y - r.y); wait[i] = 0.2; } }
    }
    g.step(dt); tot += dt;
  }
  return { runs: g.runs, caught: g.caught || 0, win: g.runs >= g.goal(), min: tot / 60, stuck: !g.over };
}
function row(name, o, ok) {
  const r = Array.from({ length: N }, () => play(o)), s = { runs: avg(r.map(x => x.runs)), caught: avg(r.map(x => x.caught)), win: 100 * avg(r.map(x => +x.win)), min: avg(r.map(x => x.min)), stuck: r.filter(x => x.stuck).length }, fine = !s.stuck && ok(s); if (!fine) bad.push(name);
  console.log(`${fine ? 'ok  ' : 'FAIL'} ${name.padEnd(46)} runs ${s.runs.toFixed(1).padStart(5)}${o.team ? `  of them catches ${s.caught.toFixed(1).padStart(4)}` : o.real ? `  goal met ${s.win.toFixed(0).padStart(3)}%` : ''}  minutes ${s.min.toFixed(1)}`); return s;
}
const good = { full: 0.75, off: 0.2 }, usual = { full: 0.55, off: 0.25 }, hard = { full: 0.36, off: 0.2 }, len = s => s.min > 1.5 && s.min < 6.5;
console.log('One Button, player 1 bats, Slow');
row('Calm, typical batter, helpers run', { ...usual }, len); row('Calm, misses half, helpers run', { ...hard }, s => len(s) && s.runs > 8);
row('Real, steady batter, helpers run', { ...good, real: true }, s => s.win > 90); row('Real, typical batter, helpers run', { ...usual, real: true }, s => s.win > 60 && s.win < 97);
row('Real, typical batter, 3 people run', { ...usual, real: true, people: 4 }, s => s.win > 70); row('Real, misses half, helpers run', { ...hard, real: true }, s => s.win > 8 && s.win < 60);
for (const v of [1, 2]) row(`Real, typical batter, 5 helpers, ${SPEEDS[v].name}`, { ...usual, real: true, speed: v, crew: 6 }, s => s.win > 50);
console.log('Teamwork');
for (const speed of [0, 1, 2]) for (const people of [1, 2, 4, 6]) row(`${people} playing, ${SPEEDS[speed].name}`, { ...usual, team: true, people, speed }, s => len(s) || (speed === 0 && s.min < 8));
const best = row('4 good players, Medium', { ...good, team: true, people: 4, speed: 1 }, len), slow = row('4 slow players, Medium', { ...hard, team: true, people: 4, speed: 1, hands: 'slow' }, len), gone = row('4 seats, nobody presses, Medium', { team: true, people: 4, speed: 1, hands: 'gone' }, () => true);
row('4 who never stop running, Medium', { ...usual, team: true, people: 4, speed: 1, hands: 'greedy' }, s => s.runs < best.runs); row('4 with the stick, Medium', { ...usual, team: true, people: 4, speed: 1, field: 'stick' }, len);
if (best.runs < slow.runs * 1.2) bad.push('playing well should show in the total');
console.log(bad.length ? 'FAILED: ' + bad.join('; ') : 'ok: balance test passed'); process.exit(bad.length ? 1 : 0);
