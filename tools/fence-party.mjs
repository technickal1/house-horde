// Fence Hoppers party test: a TV page and real phone pages on a pretend link (a BroadcastChannel instead of link.js).
// Checks joining, picking runners, menus from a phone, swipes, buzzes, riding and coming back, pause, leaving, a full house.
// Serve the repo first:  python3 -m http.server 8765   then:  node tools/fence-party.mjs
import { createRequire } from 'module'; import assert from 'assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = 'http://localhost:8765/fence-hoppers/', errors = [];
const phoneLink = () => {
  const n = Number(new URLSearchParams(location.search).get('n'));
  const fake = (words, id, saved) => { const ch = new BroadcastChannel('fh-test'), s = { readyState: 0, stage: 'start', send(t) { if (t.startsWith('P ')) return setTimeout(() => s.onmessage && s.onmessage({ data: t })); ch.postMessage({ from: n, t }); }, close() { s.readyState = 3; ch.postMessage({ from: n, gone: 1 }); if (s.onclose) s.onclose(); } }; ch.onmessage = e => { if (e.data.to === n && s.onmessage) s.onmessage({ data: e.data.t }); }; setTimeout(() => { s.readyState = 1; saved({ secret: 'x', name: 'Test TV' }); if (s.onopen) s.onopen(); ch.postMessage({ from: n, open: 1 }); }, 40); return s; };
  Object.defineProperty(window, 'hhDial', { get: () => fake, set() {}, configurable: true });
};
const watch = (p, who) => { p.on('pageerror', e => errors.push(who + ': ' + e.stack)); };
const b = await chromium.launch(), cx = await b.newContext(); cx.setDefaultTimeout(10000); const tv = await cx.newPage(); watch(tv, 'tv');
await tv.setViewportSize({ width: 960, height: 540 }); await tv.goto(BASE + 'index.html?tv&seed=4#still,join,lo'); await tv.waitForFunction(() => window.fhDebug);
await tv.evaluate(() => { const ch = new BroadcastChannel('fh-test'), P = fhDebug.phones; P.hook = (n, t) => ch.postMessage({ to: n, t }); ch.onmessage = e => { const d = e.data; if (d.open) P.open(d.from); else if (d.gone) P.gone(d.from); else P.say(d.from, d.t); P.flush(); }; });
const on = (f, a) => tv.evaluate(f, a), flush = () => on(() => fhDebug.phones.flush());
const phone = async (n, w = 390, h = 780) => { const p = await cx.newPage(); watch(p, 'phone ' + n); await p.setViewportSize({ width: w, height: h }); await p.addInitScript(phoneLink); await p.goto(BASE + `controller.html?n=${n}#1234`); await p.waitForSelector('#pad:not([hidden])'); return p; };
const p1 = await phone(1); await p1.waitForSelector('#who:not([hidden])'); await p1.click('.mem[data-f="2"]'); await p1.screenshot({ path: '/tmp/fence-phone-who.png' }); await p1.click('#whoDone');
await on(() => localStorage.removeItem('fh-c-me')); // (the pages share one browser's storage)
const p2 = await phone(2, 780, 390); await p2.waitForSelector('#who:not([hidden])'); await p2.waitForSelector('.mem[data-f="2"]:disabled'); await p2.click('.mem[data-f="4"]'); await p2.click('#whoDone');
await tv.waitForFunction(() => fhDebug.seats.map(s => s.m).join() === '2,4'); await flush();
await p1.waitForFunction(() => document.querySelectorAll('#menu .row').length === 4); await p1.screenshot({ path: '/tmp/fence-phone-menu.png' }); await tv.screenshot({ path: '/tmp/fence-tv-title.png' });
await p1.click('[data-m="3 1"]'); await tv.waitForFunction(() => fhDebug.save.skill === 'wild'); await p1.click('[data-m="3 -1"]'); await tv.waitForFunction(() => fhDebug.save.skill === 'normal');
const look = async k => { await p1.click('[data-m="5 1"]'); await tv.waitForFunction(k => fhDebug.look === k && !fhDebug.changing, k); await flush(); await p1.waitForFunction(k => document.querySelector('#menu').textContent.includes(k), k === 'paper' ? 'Paper' : 'Blocks'); await tv.waitForTimeout(300); };
await look('paper'); await tv.screenshot({ path: '/tmp/fence-tv-paper.png' }); if (process.argv[2] !== 'paper') await look('blocks'); // the phone picks the look; `paper` plays the rest of this in paper
await p1.click('.m.go'); await tv.waitForFunction(() => fhDebug.mode === 'play'); await flush(); await p1.waitForSelector('#swipe:not([hidden])'); await p2.waitForSelector('#swipe:not([hidden])');
const swipe = async (p, dx, dy) => { const r = await p.locator('#swipe').boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x + dx / 2, y + dy / 2); await p.mouse.move(x + dx, y + dy); await p.mouse.up(); };
await on(() => { fhDebug.run.obs.length = 0; fhDebug.advance(0.5, false); }); const lane = i => on(i => fhDebug.run.players[i].lane, i);
await swipe(p1, 80, 0); await tv.waitForFunction(() => fhDebug.run.players[0].lane === 1); assert.equal(await lane(1), -1, 'only the first phone moved');
await p1.waitForTimeout(150); await swipe(p2, 0, -80); await tv.waitForFunction(() => fhDebug.run.players[1].act === 'jump'); await p1.screenshot({ path: '/tmp/fence-phone-pad.png' }); await p2.screenshot({ path: '/tmp/fence-phone-pad-wide.png' });
await on(() => { fhDebug.advance(1, false); fhDebug.run.crash(fhDebug.run.players[1], { t: 'low', lane: 0 }); fhDebug.advance(0.3); });
assert.equal(await on(() => fhDebug.run.players[1].act), 'ride', 'a crash means a ride'); assert.ok(await on(() => fhDebug.phones.sent(2).includes('H crash')), 'and a buzz'); await tv.screenshot({ path: '/tmp/fence-tv-ride.png' });
await swipe(p2, -80, 0); await tv.waitForFunction(() => fhDebug.run.players[1].lean === -1);
await on(() => { for (let i = 0; i < 400 && !fhDebug.run.fences; i++) fhDebug.advance(0.05, false); fhDebug.advance(0.1, false); }); assert.equal(await on(() => fhDebug.run.players[1].act), 'hop', 'back at the fence');
await p2.click('#back'); await tv.waitForFunction(() => fhDebug.mode === 'pause'); await flush(); await p2.waitForSelector('.m.go'); await p2.click('.m.go'); await tv.waitForFunction(() => fhDebug.mode === 'play');
await p2.click('#whoBtn'); await p2.click('#helpBtn'); await on(() => { fhDebug.save.caps = 100; fhDebug.phones.say(2, 'L 1'); }); await flush(); await p2.waitForFunction(() => window.fhPad.shown.caps === 100); await p2.click('[data-h="1"]'); await p2.waitForSelector('#hatBtn.buy'); await p2.click('#hatBtn'); await tv.waitForFunction(() => fhDebug.save.hat[4] === 1 && fhDebug.save.caps === 20); await flush(); await tv.waitForFunction(() => fhDebug.run.players[1].help === true); await flush(); await p2.waitForSelector('#helpBtn.on'); await p2.screenshot({ path: '/tmp/fence-phone-help.png' }); await p2.click('#whoDone');
await on(() => { fhDebug.phones.gone(2); fhDebug.advance(0.3); }); assert.equal(await on(() => fhDebug.run.players.length), 1, 'a phone can leave mid-run');
await on(() => { for (const n of [11, 12, 13, 14, 15, 16]) fhDebug.phones.open(n); fhDebug.advance(0.3); fhDebug.phones.flush(); }); assert.equal(await on(() => fhDebug.seats.length), 6); assert.equal(await on(() => new Set(fhDebug.seats.map(s => s.m)).size), 6, 'six different runners'); assert.ok(await on(() => JSON.parse(fhDebug.phones.sent(16).at(-1)).full), 'the seventh hears it is full');
await on(() => { fhDebug.run.grace = 0; fhDebug.run.gap = -5; fhDebug.advance(4); }); assert.equal(await on(() => fhDebug.mode), 'end'); await tv.screenshot({ path: '/tmp/fence-tv-end.png' }); await flush(); await p1.waitForSelector('#menu p'); await p1.click('.m.go'); await tv.waitForFunction(() => fhDebug.mode === 'play');
// a name is only ever shown as text, never read as part of the page
await on(() => { const D = fhDebug, was = D.save.names; D.save.names = Object.fromEntries(D.seats.map(s => [s.m, '<s>x</s>'])); D.advance(1); window.__u = []; const look = w => { if (document.querySelector('s')) window.__u.push(w); }; new MutationObserver(() => look('shout')).observe(document.body, { childList: true, subtree: true }); D.run.crash(D.run.players[1], { t: 'low', lane: 0 }); D.advance(0.2); for (const how of ['perfect']) { D.run.launch(D.run.players[0], how, 0.1, 'late'); D.advance(0.2); } look('play'); D.pause(); look('pause'); D.save.own.push(6); D.phones.flush(); });
await tv.waitForTimeout(100); assert.deepEqual(await on(() => window.__u), [], 'names are text on the TV'); assert.equal(await p1.locator('s').count(), 0, 'and on the phone');
await on(() => { fhBack(); fhDebug.run.grace = 0; fhDebug.run.gap = -5; fhDebug.advance(4); if (document.querySelector('s')) window.__u.push('end'); fhDebug.pause(); fhDebug.showMenu(); [...document.querySelectorAll('.row')].pop().click(); if (document.querySelector('s')) window.__u.push('title'); }); assert.deepEqual(await on(() => window.__u), [], 'names are text at the end and on the title'); assert.ok((await tv.textContent('#rows')).includes('<s>x</s>'), 'shown as typed');
await on(() => { fhDebug.save.names = {}; if (fhDebug.mode === 'title') onRemoteKey(0, 'Enter', true); });
// what the TV app leans on: remote keys, and Back, which says false only on the title screen (the app then closes)
assert.deepEqual(await on(() => { const k = x => { onRemoteKey(0, x, true); onRemoteKey(0, x, false); }, out = []; fhDebug.advance(1); out.push(fhBack(), fhDebug.mode); k('Enter'); out.push(fhDebug.mode); fhBack(); k('ArrowUp'); k('Enter'); out.push(fhDebug.mode, fhBack()); return out; }), [true, 'pause', 'play', 'title', false], 'the TV app hooks');
assert.deepEqual(errors, []); console.log('ok: party test passed'); await b.close();
