// Home Run Crew balance test:  node tools/homerun-sim.mjs   Plays whole games with no browser. Fails if a game sticks, drags on, or the goals are out of reach.
import { readFileSync } from 'node:fs';
const m = { exports: {} }; new Function('module', readFileSync(new URL('../home-run-crew/rules.js', import.meta.url), 'utf8'))(m);
const { Game, Team, SPEEDS, T, HIT } = m.exports, N = 300, avg = a => a.reduce((x, y) => x + y, 0) / a.length, bad = [];
// One Button. batter: full = how often the press lands on a full ball, off = near it, the rest far too early or no press at all
// Teamwork. aim = how far a press usually lands from the perfect moment, in seconds (about two thirds of them are closer), skip = how often there is no press at all
// hands (running): 'quick', 'slow', 'greedy' (never stops running), 'gone' (a person who never presses)
const wobble = s => s * Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
function play({ team = false, real = false, speed = 0, people = 1, crew = 4, full = 0.6, off = 0.25, hands = 'quick', aim = 0.2, skip = 0.05, asleep = 0, set = 0.7 }) {
  const seats = Array.from({ length: 6 }, (_, i) => ({ on: i < Math.max(crew, people), human: i < people })), up = people - asleep, g = new (team ? Team : Game)({ real, speed, seats });
  const dt = 1 / 30, sp = SPEEDS[speed], leg = T.leg * sp.run, late = hands === 'quick' ? 0.5 : 1.4, wait = {}, last = Array(6).fill(0), turns = Array(6).fill(0); let was = '', plan = 99, tot = 0, ready = [], grabs = [], idle = 0; const gaps = [];
  while (!g.over && tot < 3000) {
    if (g.phase !== was) {
      was = g.phase; for (let i = 0; i < 6; i++) wait[i] = late * (0.7 + Math.random() * 0.6);
      if (was === 'pitch') { const r = Math.random(); plan = team ? (r < skip || g.bat >= up ? 99 : g.flight + wobble(aim)) : r < full ? sp.grow + sp.full * Math.random() : r < full + off ? sp.grow * (0.76 + 0.17 * Math.random()) : r < full + off + 0.08 ? sp.grow * 0.4 : 99; }
      if (was === 'lob') grabs = seats.map((_, i) => { const b = g.ballOf(i); return b && i < up && Math.random() > skip ? b.at + wobble(aim) : 99; });
      if (team && (was === 'swap' || (was === 'settle' && !g.tries))) ready = seats.map((_, i) => i < up && i !== g.bat && Math.random() < set ? late * (0.7 + Math.random() * 1.5) : 99); // getting set to run
    }
    if (hands === 'eager' && (g.phase === 'run' || g.phase === 'homer')) { for (let i = 0; i < up; i++) if ((wait[i] -= dt) <= 0) { g.press(i); wait[i] = 0.5; } }
    else if (hands !== 'gone') for (let i = 0; i < up; i++) {
      const did = ok => { if (ok) { idle = Math.max(idle, tot - last[i]); gaps.push(tot - last[i]); last[i] = tot; } };
      if (team && (g.phase === 'swap' || g.phase === 'settle' || g.phase === 'pitch') && g.half === 'bat' && (ready[i] -= dt) <= 0) { ready[i] = 99; did(g.press(i)); }
      if (g.phase === 'pitch') { if (i === g.bat && g.t >= plan) { did(g.press(i)); turns[i]++; plan = 99; } continue; }
      if (g.phase === 'lob') { if (g.t >= grabs[i]) { did(g.press(i)); grabs[i] = g.runners[i].grab === null ? g.t + (0.62 + Math.random() * 0.25) * sp.ease : 99; } continue; }
      if ((wait[i] -= dt) > 0) continue; const r = g.runners[i];
      if (g.phase === 'run' && (i !== g.bat || g.hit)) { const need = (r.k < 1 ? 2 - r.k : 1) * leg / (r.set ? T.set : 1); if (hands === 'greedy' || g.len - g.t > need) { did(g.press(i)); wait[i] = late; } }
    }
    g.step(dt); tot += dt;
  }
  return { runs: g.runs, caught: g.caught || 0, win: team ? g.stars() : +(g.runs >= g.goal()), min: tot / 60, stuck: !g.over, swings: turns[0], idle, plays: g.hits, gap: gaps.length ? avg(gaps) : 0 };
}
function row(name, o, ok) {
  const r = Array.from({ length: N }, () => play(o)), s = { runs: avg(r.map(x => x.runs)), caught: avg(r.map(x => x.caught)), win: (o.team ? 1 : 100) * avg(r.map(x => x.win)), swings: avg(r.map(x => x.swings)), idle: avg(r.map(x => x.idle)), gap: avg(r.map(x => x.gap)), min: avg(r.map(x => x.min)), stuck: r.filter(x => x.stuck).length }, fine = !s.stuck && ok(s); if (!fine) bad.push(name);
  console.log(`${fine ? 'ok  ' : 'FAIL'} ${name.padEnd(46)} runs ${s.runs.toFixed(1).padStart(5)}${o.team ? `  catches ${s.caught.toFixed(1).padStart(4)}  stars ${s.win.toFixed(1)}  usual wait ${s.gap.toFixed(0).padStart(2)} s, longest ${s.idle.toFixed(0).padStart(2)} s` : o.real ? `  goal met ${s.win.toFixed(0).padStart(3)}%` : ''}  minutes ${s.min.toFixed(1)}`); return s;
}
const good = { full: 0.75, off: 0.2 }, usual = { full: 0.55, off: 0.25 }, hard = { full: 0.36, off: 0.2 }, len = s => s.min > 1.5 && s.min < 6.5;
console.log('One Button, player 1 bats, Slow');
row('Calm, typical batter, helpers run', { ...usual }, len); row('Calm, misses half, helpers run', { ...hard }, s => len(s) && s.runs > 8);
row('Real, steady batter, helpers run', { ...good, real: true }, s => s.win > 90); row('Real, typical batter, helpers run', { ...usual, real: true }, s => s.win > 60 && s.win < 97);
row('Real, typical batter, 3 people run', { ...usual, real: true, people: 4 }, s => s.win > 70); row('Real, misses half, helpers run', { ...hard, real: true }, s => s.win > 8 && s.win < 60);
for (const v of [1, 2]) row(`Real, typical batter, 5 helpers, ${SPEEDS[v].name}`, { ...usual, real: true, speed: v, crew: 6 }, s => s.win > 50);
console.log('Teamwork');
const steady = { aim: 0.12, skip: 0 }, typical = { aim: 0.2 }, shaky = { aim: 0.4, skip: 0.2, hands: 'slow' }, team = (name, o, ok) => row(name, { team: true, speed: 1, people: 4, ...o }, ok);
for (const speed of [0, 1, 2]) for (const people of [1, 2, 4, 6]) team(`${people} playing, ${SPEEDS[speed].name}`, { ...typical, aim: 0.2 * SPEEDS[speed].ease, people, speed }, s => s.min > 2 && s.min < (speed ? 5.25 : 8) && s.win > 0.9 && (people > 1 || s.swings >= 10));
const best = team('4 steady players', steady, s => s.win > 2.2), mid = team('4 typical players', typical, s => s.win > 1.4 && s.win < 2.8), low = team('4 shaky, slow players', shaky, s => s.win > 0.4 && s.win < 2);
team('4 who never stop running', { ...typical, hands: 'greedy' }, s => s.runs < mid.runs); team('4 seats, nobody presses', { hands: 'gone' }, () => true);
if (!(best.runs > mid.runs * 1.1 && mid.runs > low.runs * 1.1)) bad.push('playing well should show in the total');
// the moment of the press decides where the ball goes and how far
const hit = e => { const g = new Team({ speed: 1, seats: Array.from({ length: 6 }, (_, i) => ({ on: i < 4, human: i < 4 })) }); while (g.phase !== 'pitch') g.step(1 / 60); g.t = g.flight + e; g.press(g.bat); return g.last && { ...g.last, far: Math.hypot(g.last.x, g.last.y) }; }, [l, c, r, w, miss] = [-0.25, 0, 0.25, 0.45, 0.6].map(hit);
if (!(l.x < -3 && Math.abs(c.x) < 0.1 && r.x > 3 && c.far > r.far && r.far > w.far && !miss)) bad.push('timing and direction');
// getting set is worth something, and a phone put down costs the others little: every turn still ends in a hit
const lazy = team('4 typical, nobody gets set', { ...typical, set: 0 }, () => true), nap = team('4 seats, one phone put down', { ...typical, asleep: 1 }, s => s.win > 1.2 && s.min < 4); if (!(mid.runs > lazy.runs + 2)) bad.push('getting set should show in the total');
{ const r = Array.from({ length: N }, () => play({ team: true, speed: 1, people: 4, asleep: 1, aim: 0.2, skip: 0.3 })); if (r.some(x => x.plays !== 12)) bad.push('a turn ended without a hit'); }
// somebody who presses all the time must not keep a game from ending (a step off a base in the very moment the dog was back once did, in 6 games of 100)
let stuck = 0; for (let n = 0; n < 600; n++) stuck += play({ team: true, speed: 1, people: 4, aim: 0.2, hands: 'eager' }).stuck; if (stuck) bad.push(`${stuck} of 600 games with eager players never end`);
console.log(bad.length ? 'FAILED: ' + bad.join('; ') : 'ok: balance test passed'); process.exit(bad.length ? 1 : 0);
