// Fence Hoppers chaos test: people join and leave mid-run, pause, change runners, press everything, in both modes, solo and team.
// Fails on page errors, broken positions, or a run that stops moving. Serve the repo on 8765 first. node tools/fence-chaos.mjs [seed] [rounds]
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
const [,, seed = '1', rounds = '400', look = 'blocks', scenery = ''] = process.argv, b = await chromium.launch(), p = await b.newPage({ viewport: { width: 480, height: 270 } }), errs = [];
p.on('pageerror', e => errs.push(e.stack.slice(0, 400))); await p.goto(`http://localhost:8765/fence-hoppers/index.html?play&look=${look}&scenery=${scenery}#still,lo`); await p.waitForFunction(() => window.fhDebug);
const out = await p.evaluate(async ([seed, rounds]) => {
  let a = seed * 7919; const r = n => { a = a * 48271 % 2147483647; return a % n; }, D = fhDebug, log = {}, bad = [], did = k => { log[k] = (log[k] || 0) + 1; }; await D.looks; let ph = 100, on = [], held = 0;
  for (let i = 0; i < rounds; i++) {
    const x = r(22);
    if (x === 0) { D.newSeat(); did('join'); } else if (x === 1 && D.seats.length > 1) { D.dropSeat(D.seats[1 + r(D.seats.length - 1)]); did('leave'); }
    else if (x === 2) { D.key('Back'); did('back'); } else if (x === 3 || (D.mode !== 'play' && x < 12)) { D.key('Enter'); did('ok'); } else if (x === 4) { D.key(['ArrowUp', 'ArrowDown'][r(2)]); D.key(['ArrowLeft', 'ArrowRight'][r(2)]); did('menu'); }
    else if (x === 5 && on.length < 4) { D.phones.open(++ph); on.push(ph); did('phone'); } else if (x === 6 && on.length) { D.phones.gone(on.shift()); did('hangup'); } else if (x === 7 && on.length) { D.phones.say(on[0], ['F ' + r(9), 'N Zed', 'M back', 'M 0 0', 'M 1 1', 'K Enter 1', 'junk', 'J x'][r(8)]); did('say'); }
    else if (x === 8) { D.setBots({ slip: 0.02, wob: 0.03 }); did('bots'); } else if (x === 9 && D.mode === 'play') { D.run.stars = 3; did('stars'); } else if (x === 10 && D.mode === 'play' && r(4) === 0) { D.run.gap = -5; did('caught'); }
    for (let k = 0; k < 4; k++) if (D.mode === 'play') D.run.input(D.seats[r(D.seats.length)].n, 'lrud'[r(4)]);
    const d0 = D.run.dist, m0 = D.waiting ? 'waiting' : D.mode; D.advance(0.7); D.phones.flush();
    const still = D.mode === 'play' && m0 === 'play' && !D.run.over && D.run.dist <= d0; held = still && D.holding ? held + 1 : 0; // the first lessons wait for the right move, 8 seconds at most
    if (still && (!held || held > 12)) bad.push('stuck ' + i);
    for (const q of D.run.players) if (!isFinite(q.x + q.y + q.lane) || q.lane < -1 || q.lane > 1 || (q.act === 'ride' && (!D.run.players.includes(q.on) || q.on.act === 'ride'))) bad.push(`player ${q.id} ${q.act} ${i}`);
    if (D.mode !== 'end' && !D.run.over && D.run.players.length !== D.seats.length) bad.push(`seats ${D.seats.length} players ${D.run.players.length} ${D.mode} ${i}`);
    if (D.seats.length > 6) bad.push('too many'); if (i % 25 === 0) await new Promise(q => setTimeout(q));
  }
  return { log, bad: bad.slice(0, 6), pools: D.info().pools, mode: D.mode };
}, [+seed, +rounds]);
console.log(JSON.stringify(out)); console.log(errs.length ? [...new Set(errs)].slice(0, 4).join('\n') : out.bad.length ? 'FAILED: ' + out.bad.join(', ') : 'no errors'); await b.close(); if (errs.length || out.bad.length) process.exit(1);
