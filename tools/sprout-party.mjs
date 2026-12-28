// Sprout Swap party test: a TV page and real phone controller pages, joined by a pretend link (a BroadcastChannel in
// place of link.js's relay and WebRTC), play Teamwork and Rivals. Checks the mode pick, the phone's board and menus,
// swaps from phones, grab locks, haptics, the team badges, Rivals' own boards, a phone leaving, and a full house.
// Serve the repo first:  python3 -m http.server 8765   then:  node tools/sprout-party.mjs [http://localhost:8765/]
// Screenshots go to /tmp/sprout-party-*.png.
import { createRequire } from 'module';
import assert from 'assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = (process.argv[2] || 'http://localhost:8765/') + 'sprout-swap/';

// The phone side of the pretend link: hhDial that talks over a BroadcastChannel (link.js can't replace it).
const phoneLink = () => {
  const n = Number(new URLSearchParams(location.search).get('n'));
  const fake = (words, id, onsaved) => {
    const ch = new BroadcastChannel('ss-test');
    const s = { readyState: 0, stage: 'start', send(t) { if (s.readyState !== 1) return; if (t.startsWith('P ')) return setTimeout(() => s.onmessage && s.onmessage({ data: t })); ch.postMessage({ from: n, t }); }, close() { s.readyState = 3; ch.postMessage({ from: n, gone: true }); ch.close(); if (s.onclose) s.onclose(); } };
    ch.onmessage = e => { if (e.data.to === n && s.onmessage) s.onmessage({ data: e.data.t }); };
    setTimeout(() => { s.readyState = 1; s.stage = 'open'; ch.postMessage({ from: n, open: true }); onsaved({ secret: 'test', name: 'Test TV' }); if (s.onopen) s.onopen(); }, 50);
    addEventListener('pagehide', () => ch.postMessage({ from: n, gone: true }));
    return s;
  };
  Object.defineProperty(window, 'hhDial', { get: () => fake, set() {}, configurable: true });
};

const errors = [];
const watch = (p, who) => { p.on('pageerror', e => errors.push(who + ': ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/WebSocket|ERR_|net::|Blocked call to navigator.vibrate/.test(m.text())) errors.push(who + ': ' + m.text()); }); };
const b = await chromium.launch();
const cx = await b.newContext();
const tv = await cx.newPage();
watch(tv, 'tv');
await tv.setViewportSize({ width: 1920, height: 1080 });
await tv.goto(BASE + 'index.html?tv');
await tv.waitForFunction(() => window.ssDebug && ssDebug.mode === 'map');
await tv.evaluate(() => {
  const ch = new BroadcastChannel('ss-test');
  ssDebug.phones.hook = (n, t) => ch.postMessage({ to: n, t });
  ch.onmessage = e => { const d = e.data; if (d.open) ssDebug.phones.open(d.from); else if (d.gone) ssDebug.phones.gone(d.from); else if (typeof d.t === 'string') ssDebug.phones.say(d.from, d.t); };
});
const phone = async n => {
  const p = await cx.newPage();
  await p.setViewportSize({ width: 390, height: 780 }); // a phone held upright
  watch(p, 'phone ' + n);
  await p.addInitScript(phoneLink);
  await p.goto(BASE + 'controller.html?n=' + n + '#1234');
  await p.waitForSelector('#pad:not([hidden])');
  return p;
};
const tvSays = (f, a) => tv.evaluate(f, a);
const settle = () => tv.waitForFunction(() => !ssDebug.busy(), null, { timeout: 15000 });
const wait = ms => new Promise(r => setTimeout(r, ms));

// 1. Two phones join and pick who they are
const p1 = await phone(1), p2 = await phone(2);
await p1.waitForSelector('#who:not([hidden])');
await p1.click('.mem[data-f="0"]'); await p1.click('#whoDone');
await p2.waitForSelector('#who:not([hidden])');
await p2.waitForSelector('.mem[data-f="0"]:disabled'); // Dad is taken
await p2.click('.mem[data-f="2"]'); await p2.click('#whoDone');
await wait(200);
assert.deepEqual(await tvSays(() => ssDebug.seats.map(s => s.m)), [-1, 0, 2], 'the remote has a seat of its own, and the phones picked Dad and Ava');
assert.ok(await tv.isVisible('#mapMode'), 'Teamwork/Rivals button on the map with two players');

// 2. A phone picks a level from its copy of the map: the group picks Teamwork first
await p1.waitForSelector('.lv button[data-m="lv 0"]');
await p1.click('.lv button[data-m="lv 0"]');
await tv.waitForFunction(() => ssDebug.mode === 'pick');
await p2.waitForSelector('.mode[data-m="a team"]');
await p2.screenshot({ path: '/tmp/sprout-party-phone-pick.png' });
await tv.screenshot({ path: '/tmp/sprout-party-tv-pick.png' });
// the remote's own piece and cursor stay its own: with three playing, only seat 0 moves with the remote
await p2.waitForSelector('.mode[data-m="a phones"]');
await p2.click('.mode[data-m="a team"]');
await tv.waitForFunction(() => ssDebug.mode === 'intro'); await tvSays(() => { ssDebug.act('go'); const v = ssDebug.views[0], m = v.game.findMove(), c = v.COLS; v.cur = { r: Math.floor(m[0] / c), c: m[0] % c }; const d = m[1] - m[0]; onRemoteKey(1, 'Enter', true); window.__k = d === 1 ? 'ArrowRight' : d === -1 ? 'ArrowLeft' : d > 0 ? 'ArrowDown' : 'ArrowUp'; });
assert.deepEqual(await tvSays(() => ssDebug.seats.map(s => s.hold >= 0)), [true, false, false], 'the remote holds a piece as itself');
await tv.screenshot({ path: '/tmp/sprout-party-tv-three.png' });
await tvSays(() => onRemoteKey(1, window.__k, true)); await tv.waitForFunction(() => ssDebug.game.movesUsed === 1); await settle();
assert.deepEqual(await tvSays(() => ssDebug.seats.map(s => s.stats.pieces > 0)), [true, false, false], 'and its swap counts for nobody else');
await tvSays(() => ssDebug.playOn(60)); await wait(200); assert.equal(await tvSays(() => ssDebug.seats.length), 3, 'a remote that is playing stays');
// Rivals with an idle remote: it steps out, so the round never waits for its board, and a press brings it back
await tvSays(() => { ssDebug.act('rivals'); ssDebug.act('go'); ssDebug.playOn(60); }); await tv.waitForFunction(() => ssDebug.seats.length === 2);
assert.deepEqual(await tvSays(() => ssDebug.views.map(v => v.state)), ['left', 'play', 'play']);
await tvSays(() => onRemoteKey(1, 'ArrowLeft', true)); assert.deepEqual(await tvSays(() => ssDebug.views.map(v => v.state + v.seat.n)), ['play0', 'play1', 'play2'], 'one press and it is back on its own board');
// the last phones leaving hands over to the remote; then "Just phones" on the pick card
assert.deepEqual(await tvSays(() => { const D = ssDebug, P = D.phones, out = []; ssBack(); D.act('map'); const ids = () => D.seats.map(s => s.n).join(); P.open(21); out.push(ids()); P.gone(21); out.push(ids()); return out; }), ['0,1,2,3', '0,1,2']);
await p1.waitForSelector('.lv button[data-m="lv 0"]'); await tvSays(() => { ssDebug.phones.open(22); ssDebug.phones.gone(22); }); await p1.click('.lv button[data-m="lv 0"]');
await p2.waitForSelector('.mode[data-m="a phones"]'); await p2.click('.mode[data-m="a phones"]'); await tv.waitForFunction(() => ssDebug.seats.length === 2); await p2.waitForSelector('.mode[data-m="a remote"]');
await p2.click('.mode[data-m="a team"]');
await tv.waitForFunction(() => ssDebug.mode === 'intro');
assert.equal(await tvSays(() => ssDebug.views[0].COLS), 10, 'Teamwork board is wider');
assert.equal(await tvSays(() => ssDebug.game.moves), 26, 'Teamwork moves grow with players');
await p1.waitForSelector('.big-btns button[data-m="a go"]');
await p1.click('.big-btns button[data-m="a go"]');
await tv.waitForFunction(() => ssDebug.mode === 'play');

// 3. Phone 1 drags a working swap on its board
await p1.waitForSelector('#board:not([hidden])');
await p1.waitForFunction(() => window.ssPad.cells.length === 160);
const dragOn = async (p, a, b2, cols) => {
  const box = await p.locator('#board').boundingBox(), cell = box.width / cols;
  const at = i => [box.x + (i % cols + 0.5) * cell, box.y + (Math.floor(i / cols) + 0.5) * cell];
  const [x0, y0] = at(a), [x1, y1] = at(b2);
  await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 3 }); await p.mouse.move(x1, y1, { steps: 3 }); await p.mouse.up();
};
const mv = await tvSays(() => ssDebug.game.findMove());
await dragOn(p1, mv[0], mv[1], 10);
await tv.waitForFunction(() => ssDebug.game.movesUsed === 1);
await settle();
await p1.screenshot({ path: '/tmp/sprout-party-phone-board.png' });
const hs = await tvSays(() => ssDebug.phones.sent(1).filter(t => t[0] === 'H'));
assert.ok(hs.includes('H swap'), 'phone 1 buzzed for its swap');
assert.ok((await tvSays(() => ssDebug.seats[0].stats.pieces)) >= 3, 'the swap counts for Dad');

// 4. A piece Ava holds on her phone can't be taken by Dad
const mv2 = await tvSays(() => ssDebug.game.findMove());
await tvSays(m => ssDebug.phones.say(2, 'C ' + m[0]), mv2);
await tvSays(m => ssDebug.phones.say(1, 'W ' + m[0] + ' ' + m[1]), mv2);
await wait(100);
assert.equal(await tvSays(() => ssDebug.game.movesUsed), 1, 'a held piece is locked');
assert.ok((await tvSays(() => ssDebug.phones.sent(1).slice(-3))).includes('H bad'), 'and Dad hears why');
await tvSays(m => { ssDebug.phones.say(2, 'C -1'); ssDebug.phones.say(2, 'W ' + m[0] + ' ' + m[1]); }, mv2);
await tv.waitForFunction(() => ssDebug.game.movesUsed === 2);
await settle();

// A swap names the pieces the phone saw. Pieces that have gone: refused, and no move spent. Pieces that came down together: made where they are now
const used = () => tvSays(() => ssDebug.game.movesUsed), tags = m => tvSays(m => { const g = ssDebug.game.grid, t = i => (g[i].id % 1296).toString(36).padStart(2, '0'); return t(m[0]) + ' ' + t(m[1]); }, m);
const before = await used(), mv6 = await tvSays(() => ssDebug.game.findMove()), t6 = await tags(mv6);
await tvSays(([m, t]) => ssDebug.phones.say(1, `W ${m[0]} ${m[1]} ${t}`), [mv6, 'zz zy']); await wait(100);
assert.equal(await used(), before, 'a swap on pieces that have gone spends no move'); assert.equal((await tvSays(() => ssDebug.phones.sent(1).filter(t => t[0] === 'H'))).at(-1), 'H bad');
const off = mv6[0] >= 10 ? -10 : 10; await tvSays(([m, t, o]) => ssDebug.phones.say(1, `W ${m[0] + o} ${m[1] + o} ${t}`), [mv6, t6, off]);
await tv.waitForFunction(n => ssDebug.game.movesUsed === n + 1, before); await settle();
// Ava holds a piece: Dad's phone shows it as hers, and can't take it
await tvSays(() => { ssDebug.views[0].round.clear(); ssDebug.phones.say(2, 'C 0'); }); await p1.waitForFunction(() => ssPad.others.length === 1);
assert.deepEqual(await p1.evaluate(() => ssPad.others[0][0]), 0); await p1.screenshot({ path: '/tmp/sprout-party-phone-held.png' }); await tv.screenshot({ path: '/tmp/sprout-party-tv-held.png' });
await tvSays(() => ssDebug.phones.say(2, 'C -1')); await p1.waitForFunction(() => ssPad.others.length === 0);
// Everybody has made a swap: a Ladybug lands. A player who has gone quiet isn't waited for
await tvSays(() => { const g = ssDebug.game, was = g.gift; window.__gifts = 0; g.gift = function () { window.__gifts++; return was.call(this); }; g.moves += 10; });
const go = async n => { const k = await used(), m = await tvSays(() => ssDebug.game.findMove()); await tvSays(([n, m]) => ssDebug.phones.say(n, 'W ' + m[0] + ' ' + m[1]), [n, m]); await tv.waitForFunction(k => ssDebug.game.movesUsed === k + 1, k); await settle(); };
const gifts = () => tvSays(() => window.__gifts);
await go(1); assert.equal(await gifts(), 0, 'not yet: Ava has not swapped'); await p2.waitForSelector('#crew .ok'); await p2.screenshot({ path: '/tmp/sprout-party-phone-crew.png' }); await tv.screenshot({ path: '/tmp/sprout-party-tv-crew.png' });
await go(1); assert.equal(await gifts(), 0, 'one player cannot do it alone'); await go(2); assert.equal(await gifts(), 1, 'everybody has: a Ladybug'); assert.equal(await tvSays(() => ssDebug.views[0].round.size), 0);

// A quick partner doesn't keep the hint from a slow one: Ava has been quiet for 8 seconds, Dad has just moved
await tvSays(() => { for (const s of ssDebug.seats) s.still = s.n === 2 ? 8 : 0; }); await tv.waitForFunction(() => ssDebug.seats[1].hint);
assert.equal(await tvSays(() => ssDebug.seats[0].hint), null, 'no hint for Dad'); await wait(400);
const boardOf = n => tvSays(n => JSON.parse(ssDebug.phones.sent(n).filter(t => t[0] === 'B').at(-1).slice(2)), n), tip = (await boardOf(2)).h;
assert.ok(await tvSays(m => ssDebug.game.swapWorks(m[0], m[1]), tip), "Ava's phone is shown a swap that works"); assert.equal((await boardOf(1)).h, undefined);
await p2.screenshot({ path: '/tmp/sprout-party-phone-hint.png' });
await tvSays(() => ssDebug.phones.say(2, 'C 3')); assert.equal(await tvSays(() => ssDebug.seats[1].hint), null, 'a touch puts it away'); await tvSays(() => ssDebug.phones.say(2, 'C -1'));

// 5. Pause from a phone, and resume
await p2.click('#back');
await tv.waitForFunction(() => ssDebug.mode === 'pause');
await p2.waitForSelector('.big-btns button[data-m="a resume"]');
await p2.click('.big-btns button[data-m="a resume"]');
await tv.waitForFunction(() => ssDebug.mode === 'play');

// 6. Win (goals met by hand), and the team card with a badge each
await tvSays(() => ssDebug.game.goals.forEach(g => { g.got = g.n; }));
const mv3 = await tvSays(() => ssDebug.game.findMove());
await tvSays(m => ssDebug.phones.say(2, 'W ' + m[0] + ' ' + m[1]), mv3);
await tv.waitForFunction(() => ssDebug.mode === 'win', null, { timeout: 20000 });
await p1.waitForSelector('.pp em');
const badges = await p1.$$eval('.pp em', e => e.map(x => x.textContent));
assert.equal(badges.length, 2, 'a badge for each player'); assert.notEqual(badges[0], badges[1], 'different badges');
await tv.screenshot({ path: '/tmp/sprout-party-tv-win.png' });
await p1.screenshot({ path: '/tmp/sprout-party-phone-win.png' });
assert.ok((await tvSays(() => ssDebug.phones.sent(2))).includes('H win'), 'everyone buzzes for the win');

// 7. Back to the map, switch to Rivals from a phone, play level 1: a board each
await p1.click('.big-btns button[data-m="a map"]');
await tv.waitForFunction(() => ssDebug.mode === 'map');
await p2.waitForSelector('.toggle');
await p2.click('.toggle');
await tv.waitForFunction(() => ssDebug.save.play === 'rivals');
await p2.waitForSelector('.lv button[data-m="lv 1"]:not(:disabled)');
await p2.click('.lv button[data-m="lv 1"]');
await tv.waitForFunction(() => ssDebug.mode === 'intro' && ssDebug.views.length === 2);
await tvSays(() => ssDebug.act('go'));
await p2.waitForFunction(() => window.ssPad.cells.length === 128);
const start = await tvSays(() => ssDebug.views.map(v => JSON.stringify(v.game.snapshot().map(p => p && p.t))));
assert.equal(start[0], start[1], 'Rivals boards start the same');
const mv4 = await tvSays(() => ssDebug.views[1].game.findMove());
await dragOn(p2, mv4[0], mv4[1], 8);
await tv.waitForFunction(() => ssDebug.views[1].game.movesUsed === 1);
assert.equal(await tvSays(() => ssDebug.views[0].game.movesUsed), 0, "Ava's move is only on her board");
await settle();
await tv.screenshot({ path: '/tmp/sprout-party-tv-rivals.png' });
await p2.screenshot({ path: '/tmp/sprout-party-phone-rivals.png' });

// A phone that was put down doesn't hold up the results: when the others are done it gets a countdown, and a touch stops it
await tvSays(() => { const D = ssDebug; D.act('rivals'); D.act('go'); D.views[0].state = 'lose'; D.seats[1].still = 25; }); await tv.waitForFunction(() => ssDebug.views[1].nap > 0);
await p2.waitForSelector('#over:not([hidden])'); await p2.screenshot({ path: '/tmp/sprout-party-phone-nap.png' }); await tv.screenshot({ path: '/tmp/sprout-party-tv-nap.png' });
await tvSays(() => ssDebug.phones.say(2, 'C 3')); await tv.waitForFunction(() => ssDebug.views[1].nap === null); assert.equal(await tvSays(() => ssDebug.views[1].state), 'play');
await tvSays(() => { ssDebug.phones.say(2, 'C -1'); ssDebug.seats[1].still = 25; ssDebug.views[1].napT = 9.5; }); await tv.waitForFunction(() => ssDebug.views[1].nap > 0); await tvSays(() => { ssDebug.views[1].napT = 9.8; });
await tv.waitForFunction(() => ssDebug.mode === 'rend'); await tvSays(() => { ssDebug.act('again'); ssDebug.act('go'); });

// 8. Ava leaves: her board stops; Dad finishes; the results come up
await p2.close();
await tv.waitForFunction(() => ssDebug.seats.length === 1);
assert.equal(await tvSays(() => ssDebug.views[1].state), 'left');
await tvSays(() => { ssDebug.views[0].game.movesUsed = ssDebug.views[0].game.moves - 1; });
const mv5 = await tvSays(() => ssDebug.views[0].game.findMove());
await tvSays(m => ssDebug.phones.say(1, 'W ' + m[0] + ' ' + m[1]), mv5);
await tv.waitForFunction(() => ssDebug.mode === 'rend', null, { timeout: 20000 });
await p1.waitForSelector('.pp.top');
await tv.screenshot({ path: '/tmp/sprout-party-tv-rend.png' });

// 9. A full house: phones 3 to 6 join; the sixth phone (fifth person) is told all seats are taken
await tvSays(() => { for (const n of [13, 14, 15, 16]) ssDebug.phones.open(n); ssDebug.phones.flush(); });
assert.equal(await tvSays(() => ssDebug.seats.length), 4);
const full = await tvSays(() => JSON.parse(ssDebug.phones.sent(16).filter(t => t[0] === '{').pop()));
assert.equal(full.full, true, 'the fifth phone is told the seats are full');
await tvSays(() => ssDebug.phones.gone(13));
assert.equal(await tvSays(() => ssDebug.seats.length), 3, 'a seat frees up when someone leaves');
assert.equal(await tvSays(() => { for (const s of ssDebug.seats.slice()) ssDebug.phones.gone(s.phone); return ssDebug.seats.map(s => s.n).join(); }), '0', 'when the last phone leaves, the remote plays on');

assert.deepEqual(errors, [], 'no page errors');
console.log('ok: party test passed (Teamwork, grab lock, moved pieces, the Ladybug, a put-down phone, pause, badges, Rivals, leaving, full house)');
await b.close();
