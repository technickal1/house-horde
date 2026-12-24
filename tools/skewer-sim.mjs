// Skewer Crew balance: plays many nights with the rules alone and prints tips, stars and how much a player has to wait.
// node tools/skewer-sim.mjs [nights] [fast]     (exit code 1 when a target below is missed)
//   "bots" nobody plays; "ideal" acts at once and perfectly; "ordinary" looks, thinks and moves like a person who has the hang
//   of it and now and then gets something wrong; "quick" is a sharp grown-up; "slow" is a small child; "resting" sits down at a station and does nothing.
//   Waiting = the player has no move to make at all (a grill that is only cooking counts as waiting). The longest wait is
//   measured until the last orders are in (new customers stop 6 s before the moon sets).
//   Targets: bots mostly 1 star and serving steadily; ordinary mostly 2; ideal mostly 3; ordinary waits under 40% of the night (45% on the short test night, where the calm
//   opening is a bigger share)
//   and hardly ever much over 6 s (9 nights in 10 no wait over 7 s); slow and resting players do no worse than the bots
//   (within 3%, or 12% on the short test night, where one plate more or less counts for a lot).
import { createRequire } from 'module';
const R = createRequire(import.meta.url)('../skewer-crew/rules.js');
const runs = +(process.argv[2] || 80), LEN = process.argv[3] === 'fast' ? 40 : 180, DT = 1 / 30;
const T = R.TUNE;

// Seconds a person needs before each kind of move, and how often it comes out clean. At the grill they aim for the middle of just right and are `react`
// late or early around it; `away` = how often they look away just then, for 3 to 8 seconds more. That is how food burns.
const PEOPLE = {
  ideal: { t: {}, neat: 1, stroke: 1, wrong: 0, react: 0, away: 0 },
  ordinary: { t: { pick: 0.95, chop: 0.6, drop: 0.75, off: 0.75, brush: 0.95, swipe: 0.95, take: 0.75, place: 0.95, hold: 0.7, serve: 0.85, wave: 0.8 }, neat: 0.88, stroke: 0.85, wrong: 0.04, react: 0.75, away: 0.04 },
  quick: { t: { pick: 0.55, chop: 0.4, drop: 0.5, off: 0.5, brush: 0.55, swipe: 0.95, take: 0.5, place: 0.55, hold: 0.5, serve: 0.55, wave: 0.55 }, neat: 0.97, stroke: 0.95, wrong: 0.01, react: 0.5, away: 0.01 },
  slow: { t: { pick: 2.2, chop: 1.4, drop: 1.8, off: 1.8, brush: 2.2, swipe: 2.2, take: 1.8, place: 2.2, hold: 1.7, serve: 2, wave: 2 }, neat: 0.6, stroke: 0.4, wrong: 0.15, react: 2, away: 0.1 },
};
// the next move a sensible player would make: [name, do it]
function nextMove(n, st, p, r) {
  const wrong = () => r() < p.wrong;
  if (st === 'prep') {
    if (n.prep.board) return ['chop', () => R.chop(n, n.prep.board.cuts.indexOf(false), r() < p.neat)];
    if (n.prep.todo.length) { const f = R.itemOf(n, n.prep.todo[0]).food; return ['pick', () => R.pick(n, wrong() ? R.FOODS[(R.FOODS.indexOf(f) + 1) % 3] : f)]; }
  }
  if (st === 'grill') {
    const i = n.grill.slots.reduce((b, s, k) => s && s.cook >= T.cook && (b < 0 || s.cook > n.grill.slots[b].cook) ? k : b, -1), s = n.grill.slots[i], early = s && !s.burnt ? Math.max(0, R.MIDDLE - s.cook) : 0;
    if (n.grill.queue.length && n.grill.slots.includes(null) && (!s || early > 0.4)) return ['drop', () => R.drop(n)];
    if (s) return [s.burnt ? 'toss' : s.side ? 'off' : 'flip', () => R.tapSlot(n, i), early, i];
  }
  if (st === 'sauce' && n.sauce.cur) {
    const w = R.itemOf(n, n.sauce.cur.item).sauce;
    if (n.sauce.brush !== w) return ['brush', () => R.brush(n, wrong() ? R.SAUCES[(R.SAUCES.indexOf(w) + 1) % 3] : w)];
    return ['swipe', () => { const one = r() < p.stroke, id = Math.floor(r() * 1e9); for (let k = 0; k < 4; k++) if (n.sauce.cur && n.sauce.brush) R.dab(n, k, one ? id : id + k); }];
  }
  if (st === 'serve') {
    const h = n.serve.hand;
    if (h && h.plate) return ['serve', () => R.serve(n, wrong() ? n.customers[0].ticket : h.plate)];
    if (h) { const it = R.itemOf(n, h.item), c = n.customers.find(c => R.wants(n, c.ticket, it)); return ['place', () => R.place(n, wrong() ? n.customers[0].ticket : c.ticket)]; }
    const c = n.customers.filter(c => c.ready !== null).sort((a, b) => b.ready - a.ready)[0];
    if (c) return ['hold', () => R.hold(n, c.ticket)];
    if (n.serve.tray.length) return ['take', () => R.take(n, n.serve.tray[0])];
    const w = n.customers.find(c => R.canWave(c) && c.wait > 1); if (w) return ['wave', () => R.wave(n, w.ticket)];
  }
  return null;
}
function play(who, st, seed) {
  const n = R.newNight({ len: LEN, seed, station: st }); let k = seed * 31 + 7;
  const r = () => (k = (k * 16807) % 2147483647) / 2147483647, p = PEOPLE[who];
  const o = { idle: 0, gap: 0, long: 0, over6: 0, dry: 0, last: 0, moves: 0 }; let key = '', wait = 0, served = 0;
  while (n.phase !== 'over') {
    R.tick(n, DT); n.events.length = 0;
    if (n.served !== served) { served = n.served; o.dry = Math.max(o.dry, n.t - o.last); o.last = n.t; }
    if (!p || n.phase === 'over') continue;
    let m = nextMove(n, st, p, r);
    if (!m || m[0] === 'wave') { if (n.t < LEN * (1 - T.lastCallPart)) { o.idle += DT; o.gap += DT; if (o.gap > o.long) o.long = o.gap; } } else { if (o.gap > 6) o.over6++; o.gap = 0; }
    for (let guard = 0; m && guard < 9; guard++) { // ideal players make every move they can at once
      if (who === 'ideal' && m[2] > 0) break; // they wait for the middle
      const id = m[0] + (st === 'grill' ? (m[3] ?? '') + '.' + n.grill.queue[0] : st === 'sauce' ? n.sauce.cur && n.sauce.cur.item + '.' + n.sauce.cur.side : ''); // a new situation takes a new look
      if (who !== 'ideal' && key !== id) { key = id; wait = m[0] === 'flip' || m[0] === 'off' ? m[2] + p.react * r() * 1.6 + (r() < p.away ? 3 + r() * 5 : 0) : (p.t[m[0]] ?? p.t.off) * (0.65 + r() * 0.7); }
      if (who !== 'ideal' && (wait -= DT) > 0) break;
      key = ''; m[1](); o.moves++;
      if (who !== 'ideal') break;
      m = nextMove(n, st, p, r);
    }
  }
  n.events.length = 0;
  return { ...o, tips: n.tips, stars: R.starsOf(n), served: n.served, t: n.t, perf: st ? n.stats[st].perfect : 0, did: st ? n.stats[st].you : 0, help: st ? n.stats[st].bot : 0, burnt: n.burnt };
}
const avg = a => a.reduce((x, y) => x + y, 0) / a.length, pct = x => Math.round(100 * x) + '%';
let bad = 0; const need = (ok, msg) => { if (!ok) { bad++; console.log('  MISSED: ' + msg); } };
let base;
console.log(`${runs} nights of ${LEN} s a row. Star goals ${R.starGoals({ len: LEN }).join(' / ')} tips.\n`);
console.log('who                 tips  (10%-90%)   1★ / 2★ / 3★       served  longest dry  waiting  longest wait (avg, 90%, worst)  >6 s a night  did+helped  perfect  burnt');
for (const [who, st] of [['bots', null], ...['resting', 'slow', 'ordinary', 'quick', 'ideal'].flatMap(w => R.STATIONS.map(s => [w, s]))]) {
  const o = Array.from({ length: runs }, (_, i) => play(who, st, 101 + i * 7919)), t = o.map(x => x.tips).sort((a, b) => a - b), L = o.map(x => x.long).sort((a, b) => a - b);
  const s = [1, 2, 3].map(k => o.filter(x => x.stars === k).length / runs), tips = avg(t), idle = avg(o.map(x => x.idle)) / LEN, people = !!PEOPLE[who];
  console.log(`${(who + (st ? ' ' + st : '')).padEnd(18)} ${tips.toFixed(0).padStart(5)}  ${(t[Math.floor(runs * 0.1)] + '-' + t[Math.floor(runs * 0.9)]).padStart(9)}  ${s.map(x => pct(x).padStart(4)).join(' / ')}  ${avg(o.map(x => x.served)).toFixed(1).padStart(7)}  ${Math.max(...o.map(x => x.dry)).toFixed(0).padStart(9)} s`
    + (people ? `  ${pct(idle).padStart(7)}  ${avg(L).toFixed(1).padStart(11)}, ${L[Math.floor(runs * 0.9)].toFixed(1)}, ${L[runs - 1].toFixed(1)} s  ${avg(o.map(x => x.over6)).toFixed(2).padStart(17)}` : ' '.repeat(55)) + (st ? `  ${avg(o.map(x => x.did)).toFixed(0).padStart(9)}+${avg(o.map(x => x.help)).toFixed(0)}  ${avg(o.map(x => x.perf)).toFixed(0).padStart(6)}  ${avg(o.map(x => x.burnt)).toFixed(2).padStart(5)}` : ''));
  if (who === 'bots') { base = tips; need(s[0] > 0.6, 'bots mostly 1 star'); need(Math.max(...o.map(x => x.dry)) < 25, 'bots serve steadily'); }
  if (who === 'resting' || who === 'slow') need(tips >= base * (LEN < 60 ? 0.88 : 0.97), `${who} at ${st} must not do worse than the bots`);
  if (who === 'ordinary') { need(s[1] > 0.5, 'ordinary mostly 2 stars at ' + st); need(idle < (LEN < 60 ? 0.45 : 0.4), 'ordinary waits under 40% at ' + st); need(L[Math.floor(runs * 0.9)] <= 7, 'ordinary hardly ever waits over 6 s at ' + st); }
  need(st === 'grill' || o.every(x => !x.burnt), `nothing burns when a bot has the grill (${who} at ${st})`); need(who !== 'resting' || o.every(x => !x.burnt), 'the helper burns nothing');
  if (who === 'ordinary' && st === 'grill') need(avg(o.map(x => x.burnt)) < 2, 'ordinary burns under 2 skewers a night');
  if (who === 'ideal') need(s[2] > 0.5, 'ideal mostly 3 stars at ' + st);
}
console.log(bad ? `\n${bad} targets missed` : '\nall targets met'); process.exitCode = bad ? 1 : 0;
