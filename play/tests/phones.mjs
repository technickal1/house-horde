// node play/tests/phones.mjs [name ...]: a TV and a phone for each game that takes phones (the names are in CASES). The phone joins with the code,
// plays, reloads and comes back without it; a wrong code, a foreign page and a made-up path get nothing.
// Run node play/sync.mjs first, and one of these at a time: two at once take each other's ports.
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { compile, device, phone, launch, games, PLAY } from './kit.mjs';

const CASES = {
  sproutswap: { game: 'sprout-swap', on: '#pad:not([hidden])', seats: () => ssDebug.seats.some(s => s.phone != null) },
  fencehoppers: { game: 'fence-hoppers', on: '#who:not([hidden]), #menu:not([hidden])', seats: () => fhDebug.seats.some(s => s.phone != null) },
  clunkerdash: { game: 'clunker-dash', on: '#pad:not([hidden])', seats: () => /1 phone/.test(document.getElementById('phoneCount').textContent) },
  crosswalk: { app: 'gameroom', game: 'crosswalk-crew', on: '#on:not([hidden])', seats: () => ccDebug.phones.map.size > 0 },
  firetruck: { app: 'gameroom', game: 'fire-truck-crew', on: '#on:not([hidden])', seats: () => document.getElementById('joinWho').textContent !== 'Scan or type' },
  homerun: { app: 'gameroom', game: 'home-run-crew', press: 'Enter' /* the code is on the page where players are picked */, ready: () => window.hrReady && hrDebug.menu.age > 0.9, on: '#on:not([hidden])', seats: () => document.getElementById('joinWho').textContent !== 'Scan, or type the code' },
  skewer: { app: 'gameroom', game: 'skewer-crew', on: '#on:not([hidden])', seats: () => __skewer.party().phones.size > 0 },
  tinseltime: { app: 'gameroom', game: 'tinsel-time', on: '#on:not([hidden])', seats: () => document.querySelectorAll('#lobbyWho>div').length > 0 },
  riffpals: { game: 'riff-pals', on: '#on:not([hidden])', seats: () => rpDebug.phones.map.size > 0 },
  househorde: { game: 'house-horde', on: '#find[hidden]', seats: () => true },
};
const get = (base, path, headers = {}) => new Promise((ok, no) => { const u = new URL(base); http.get({ host: '127.0.0.1', port: u.port, path, headers: { Host: u.host, ...headers } }, r => { r.resume(); ok({ status: r.statusCode, to: r.headers.location }); }).on('error', no); });
const until = async (f, what, ms = 15000) => { for (const end = Date.now() + ms; Date.now() < end; await new Promise(r => setTimeout(r, 100))) if (await f()) return; assert.fail('never happened: ' + what); };

compile();
const SHOTS = path.join(PLAY, 'build/shots'); fs.mkdirSync(SHOTS, { recursive: true });
const browser = await launch(), want = process.argv.slice(2);
for (const [name, c] of Object.entries(CASES)) {
  if (want.length && !want.includes(name)) continue;
  const app = c.app || name;
  const { start, dir } = games[c.game], at = dir ? `/${dir}/` : '/';
  const tv = await device(browser, app, { tv: true }); await tv.open(start);
  await until(() => tv.base, 'the TV offers a place for phones');
  if (c.press) { if (c.ready) await tv.page.waitForFunction(c.ready); await tv.page.waitForTimeout(1500); await tv.key(c.press); }
  const code = await tv.page.waitForFunction(() => { const m = [...document.querySelectorAll('body *')].filter(e => e.offsetWidth && /^\d{4}$/.test(e.textContent.replace(/\s/g, ''))).pop(); return m && m.textContent.replace(/\s/g, ''); }).then(h => h.jsonValue());
  const ws = (k, origin = tv.base) => get(tv.base, `/ws?k=${k}`, { Connection: 'Upgrade', Upgrade: 'websocket', 'Sec-WebSocket-Key': 'AAAAAAAAAAAAAAAAAAAAAA==', 'Sec-WebSocket-Version': '13', Origin: origin });
  const shows = url => tv.page.evaluate(([url, short]) => { const g = document.querySelector('#joinQr path, #hhScan path'); return g.getAttribute('d') === hhQr(url).d && (!document.getElementById('hhScan') || document.getElementById('hhScan').innerText.includes(short)); }, [url, new URL(tv.base).host]);
  await until(() => shows(tv.base + at + 'controller.html#' + code), 'the code on screen leads here');
  // what a stranger gets
  assert.equal((await get(tv.base, '/')).to, at + 'controller.html');
  assert.equal((await get(tv.base, at + 'index.html')).status, 404, 'the game itself is not handed out');
  for (const p of [at + '../apps.json', at + '%2e%2e/index.html', at + 'music.mp3', '/ths-app.js/../../x', '//etc/passwd']) assert.equal((await get(tv.base, p)).status, 404, p);
  assert.equal((await get(tv.base, at + 'controller.html', { Host: 'evil.example:8787' })).status, 400);
  assert.equal((await ws(code, 'http://evil.example')).status, 403, 'another site cannot connect');
  const t = Date.now(); assert.equal((await ws(code === '1234' ? '1235' : '1234')).status, 403); assert.ok(Date.now() - t > 1400, 'a wrong code waits');
  // a phone that scanned the code
  const ph = await phone(browser, tv.base + at + 'controller.html#' + code);
  await ph.page.waitForSelector(c.on, { state: 'attached' }); await until(() => tv.page.evaluate(c.seats), 'the phone has a place');
  assert.equal(await ph.page.evaluate(() => isSecureContext), false, 'the page runs as plain http, as it will at home');
  await ph.page.waitForTimeout(1000); await tv.page.screenshot({ path: `${SHOTS}/${name}-tv.png` }); await ph.page.screenshot({ path: `${SHOTS}/${name}-phone.png` });
  // the same phone again, without the code
  await ph.page.goto('about:blank'); await ph.page.goto(tv.base + at + 'controller.html'); await ph.page.waitForSelector(c.on, { state: 'attached' });
  // the app goes off screen and comes back
  tv.tell('stop'); await ph.page.waitForTimeout(1500); tv.tell('start'); await ph.page.waitForSelector(c.on, { state: 'attached' });
  // another app takes the port while this one is away: it moves on, and what the screen shows moves with it
  const old = tv.base, other = http.createServer((q, r) => r.end('not a game')); tv.tell('stop'); await ph.page.waitForTimeout(500);
  await new Promise((ok, no) => other.on('error', no).listen(+new URL(old).port, ok)); tv.tell('start');
  await until(() => tv.base && tv.base !== old, 'the app moves to another port'); const fresh = tv.base + at + 'controller.html#' + code;
  await until(() => shows(fresh), 'the code on screen leads to the new port');
  const next = await phone(browser, fresh); await next.page.waitForSelector(c.on, { state: 'attached' }); await next.cx.close(); other.close();
  // a phone that typed a wrong code is told so
  const lost = await phone(browser, tv.base + at + 'controller.html#' + (code === '1234' ? '1235' : '1234')); await lost.page.waitForFunction(() => /No TV answered/.test(document.body.innerText), null, { timeout: 15000 });
  assert.deepEqual([tv.errors, tv.outside, tv.missing, ph.errors.filter(e => !/WebSocket|navigator.vibrate/.test(e))], [[], [], [], []]);
  console.log('ok', name); await Promise.all([tv.close(), ph.cx.close(), lost.cx.close()]);
}
await browser.close();
