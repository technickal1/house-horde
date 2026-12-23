// Fire Truck Crew page test: bots that press one button, every screen size, a TV with real phone pages on a pretend link,
// and the packed Claude page.  Serve the repo first:  python3 -m http.server 8765   then:  node tools/fire-party.mjs
import { createRequire } from 'module'; import assert from 'assert/strict'; import { execFileSync } from 'child_process'; import { readFileSync } from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = 'http://localhost:8765/fire-truck-crew/', errors = [], b = await chromium.launch();
const watch = (p, who) => { p.on('pageerror', (e) => errors.push(who + ': ' + e.stack)); return p; };
const page = async (cx, url, w, h) => { const p = watch(await cx.newPage(), url); await p.setViewportSize({ width: w, height: h }); await p.goto(BASE + url); await p.waitForFunction(() => window.ftDebug); return p; };
// everything on show is inside the screen and no words are cut off
const spill = (p, sel) => p.evaluate((sel) => [...document.querySelectorAll(sel)].filter((e) => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).visibility !== 'hidden' && (r.left < 0 || r.top < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || e.scrollWidth > e.clientWidth + 2); }).map((e) => e.id || e.dataset.k || e.dataset.r || e.textContent), sel);
const crossed = (p, ids) => p.evaluate((ids) => { const R = ids.map((i) => document.getElementById(i)).filter((e) => e && e.getClientRects().length).map((e) => [e.id, e.getBoundingClientRect()]); return R.flatMap(([a, r], i) => R.slice(i + 1).filter(([, q]) => r.left < q.right && q.left < r.right && r.top < q.bottom && q.top < r.bottom).map(([c]) => a + '+' + c)); }, ids);

async function oneButton() {
  const p = await page(await b.newContext(), '#still', 320, 180);
  const out = await p.evaluate(() => {
    const D = ftDebug, S = D.S, out = {}, run = (name, every, again = 0) => {
      S.mode = 'title'; S.lit = 0; S.litAt = S.t; S.moved = false; S.lastPress = -9; D.step(0.05); D.press(); const from = S.t; let next = S.t + every, ended = false;
      for (let i = 0; i < 60 * 900 && !ended; i++) { D.step(1 / 60); if (S.t >= next) { D.press(); if (again) { D.step(again); D.press(); } next = S.t + every; } ended = S.mode === 'done' && S.lv === D.STREETS.length - 1; } out[name] = ended ? Math.round(S.t - from) : -1; };
    run('every 5 s', 5); run('every 10 s', 10); run('every 4 s', 4); run('mashing', 1.1); run('double presses', 5, 0.3);
    S.mode = 'title'; S.lastPress = -9; D.step(0.05); D.press(0); for (let i = 0; i < 60 * 180; i++) D.step(1 / 60); out.withoutWater = S.fires.filter((f) => f.left > 0).length; return out;
  });
  for (const [k, v] of Object.entries(out)) assert.ok(v > 0, k); console.log('one button, seconds for all three streets:', JSON.stringify(out)); await p.close();
}
// the promises that broke once: each line is one of them
async function rules() {
  const p = await page(await b.newContext(), '?tv#still', 320, 180), on = (f) => p.evaluate(f);
  await on(() => { const D = ftDebug, S = D.S; window.go = (s) => { for (let i = 0; i < s * 60; i++) D.step(1 / 60); }; window.until = (f, s = 60) => { let t = 0; while (!f() && t < s) { D.step(1 / 60); t += 1 / 60; } return t; }; window.fresh = (pick, lv = 0) => { if (S.mode !== 'title') { S.mode === 'fade' || ftBack(); go(4); } go(1.1); D.press(pick); go(1); while (S.lv < lv) { until(() => D.ready() || (S.mode === 'done' && S.t > S.end)); go(1.1); D.press(); go(0.1); } until(() => S.mode === 'play'); }; });
  assert.ok(await on(() => { ftDebug.act.right(); ftDebug.act.left(); fresh(0); return until(ftDebug.ready) < 7; }), 'an arrow on the title does not stall the truck');
  assert.ok(await on(() => { go(1); ftDebug.press(); go(4.1); until(ftDebug.ready); const { S } = ftDebug; ftDebug.press(); go(0.1); ftDebug.act.left(); ftDebug.act.left(); const c = S.col; go(3); return S.col === c - 2; }), 'presses during a spray are kept');
  assert.equal(await on(() => { let miss = 0; for (let k = 0; k < 12; k++) { fresh(0, 1); const { S } = ftDebug; until(() => !S.coming); until(() => S.x !== (S.col - 2) * 3.7 || ftDebug.ready()); go(k * 0.12); if (S.t - S.lastPress < 1) go(1); ftDebug.press(); until(() => S.spray < 1); if (!S.hit) miss++; } return miss; }), 0, 'an early press waits for the hose');
  assert.ok(await on(() => { fresh(1); const { S } = ftDebug; until(ftDebug.ready); ftDebug.press(); go(5); return until(() => S.mode === 'done', 120) < 100; }), 'the water helper comes back after somebody presses');
  assert.ok(await on(() => { const P = ftDebug.phones; P.open(9); P.say(9, 'R water'); fresh(1); until(ftDebug.ready); go(20); const { S } = ftDebug, kept = ftDebug.ready(); P.gone(9); return kept && until(() => S.spray < 1) < 8; }), 'and stands back for a Water phone until it leaves');
  assert.equal(await on(() => { fresh(0); const { S } = ftDebug; ftBack(); go(3); ftDebug.press(0); go(0.3); ftBack(); go(3); return S.mode; }), 'title', 'Back works during a fade');
  assert.ok(await on(() => { const { S } = ftDebug; fresh(0); for (let i = 0; i < 90 && !(S.mode === 'done' && S.lv === 2 && S.t > S.end); i++) { until(() => ftDebug.ready() || (S.mode === 'done' && S.t > S.end), 20); if (S.lv === 2 && S.mode === 'done') break; ftDebug.press(); go(1.2); } ftDebug.press(1); go(3); const seen = JSON.stringify(S.fires.map((f) => [f.c, f.f])); if (S.mode !== 'title' || S.plays !== 1) return false; ftDebug.press(0); go(1); return S.mode === 'play' && JSON.stringify(S.fires.map((f) => [f.c, f.f])) === seen; }), 'the start screen shows the street you then play'); await p.close();
}
async function screens(list) {
  for (const [w, h, u] of list) {
    const p = await page(await b.newContext(), u, w, h), look = async (what) => { await p.evaluate(() => { ftDebug.step(0.02); ftDebug.fit(); ftDebug.draw(); }); assert.deepEqual(await spill(p, '.box,.pick,[data-k]'), [], `${what} fits ${w}x${h}`); assert.deepEqual(await crossed(p, ['card', 'join']), [], `${what} ${w}x${h}`); await p.waitForTimeout(700); await p.screenshot({ path: `/tmp/ft-${w}x${h}-${what}.png` }); };
    await look('title'); await p.evaluate(() => { ftDebug.press(0); for (let i = 0; i < 1800 && !ftDebug.ready(); i++) ftDebug.step(1 / 60); }); await look('street');
    await p.evaluate(() => { const D = ftDebug, S = D.S; for (let i = 0; i < 60 * 900 && !(S.mode === 'done' && S.lv === 2); i++) { D.step(1 / 60); if (D.ready() || S.mode === 'done') D.press(); } for (let i = 0; i < 130; i++) D.step(1 / 60); }); await look('end'); await p.close();
  }
}
async function party() {
  const pretend = () => { const n = Number(new URLSearchParams(location.search).get('n')), fake = (words, id, saved) => { const ch = new BroadcastChannel('ft-test'), s = { readyState: 0, stage: 'start', send(t) { if (t.startsWith('P ')) return setTimeout(() => s.onmessage && s.onmessage({ data: t })); ch.postMessage({ from: n, t }); }, close() { s.readyState = 3; ch.postMessage({ from: n, gone: 1 }); if (s.onclose) s.onclose(); } }; ch.onmessage = (e) => { if (e.data.to === n && s.onmessage) s.onmessage({ data: e.data.t }); }; setTimeout(() => { s.readyState = 1; saved({ secret: 'x', name: 'TV' }); s.onopen(); ch.postMessage({ from: n, open: 1 }); }, 30); return s; }; Object.defineProperty(window, 'hhDial', { get: () => fake, set() {}, configurable: true }); };
  const cx = await b.newContext(); cx.setDefaultTimeout(10000); const tv = await page(cx, '?tv#still,join', 960, 540), on = (f, a) => tv.evaluate(f, a);
  await on(() => { const P = ftDebug.phones, ch = new BroadcastChannel('ft-test'); window.buzzed = []; window.run = (s) => { for (let i = 0; i < s * 60; i++) ftDebug.step(1 / 60); ftDebug.draw(); P.tell(); }; P.hook = (n, t) => { if (t.startsWith('H ')) buzzed.push(n + t); ch.postMessage({ to: n, t }); }; ch.onmessage = (e) => { const d = e.data; if (d.open) P.open(d.from); else if (d.gone) P.gone(d.from); else P.say(d.from, d.t); ftDebug.draw(); P.tell(); }; });
  const phone = async (n, w, h) => { const p = watch(await cx.newPage(), 'phone ' + n); await p.setViewportSize({ width: w, height: h }); await p.addInitScript(pretend); await p.goto(BASE + `controller.html?n=${n}#1234`); await p.waitForSelector('#who:not([hidden])'); await p.waitForTimeout(150); return p; };
  const all = 'button,#pSay,#status,#menu h1,#who h1,#water b,#water span', fine = async (p, name) => { assert.deepEqual(await spill(p, all), [], name); await p.screenshot({ path: `/tmp/ft-c-${name}.png` }); }, clear = (p) => p.evaluate(() => localStorage.clear());
  const water = await phone(1, 390, 780); await fine(water, 'who'); await water.click('[data-r=water]'); await water.waitForSelector('#water:not([hidden])'); await clear(water); await fine(water, 'water-menu');
  const drive = await phone(2, 780, 390); assert.ok(await drive.isDisabled('[data-r=water]'), 'one water player at a time'); await fine(drive, 'who-wide'); await drive.click('[data-r=drive]'); await drive.waitForSelector('#menu:not([hidden])'); await clear(drive); await fine(drive, 'menu-wide');
  const hose = await phone(3, 320, 568); await fine(hose, 'who-small'); await hose.click('[data-r=hose]'); await hose.waitForSelector('#menu:not([hidden])'); await clear(hose); await fine(hose, 'menu-small');
  await tv.waitForTimeout(700); await on(() => ftDebug.draw()); assert.match(await tv.textContent('#joinWho'), /Water/); await tv.screenshot({ path: '/tmp/ft-tv-join.png' });
  // the water player starts the game with the same one button
  await water.click('#water'); await tv.waitForFunction(() => ftDebug.S.mode !== 'title'); await on(() => run(2)); await drive.waitForSelector('#pad:not([hidden])'); await fine(drive, 'drive-wide'); await fine(hose, 'hose-small');
  // each phone moves only its own part, one step a press
  await on(() => { ftDebug.S.aim = 0; }); const now = () => on(() => [ftDebug.S.col, ftDebug.S.aim]), [c0, a0] = await now(), way = c0 < 4 ? 'r' : 'l';
  await drive.click(`[data-d=${way}]`); await tv.waitForFunction((c) => ftDebug.S.col !== c, c0); assert.deepEqual(await now(), [c0 + (way === 'r' ? 1 : -1), a0]); await hose.click('[data-d=u]'); await tv.waitForFunction(() => ftDebug.S.aim === 1); assert.equal((await now())[0], c0 + (way === 'r' ? 1 : -1));
  assert.ok(await on(() => { ftDebug.phones.say(3, 'D l'); ftDebug.phones.say(2, 'G'); ftDebug.phones.say(2, 'D u'); return ftDebug.S.aim === 1 && ftDebug.S.lastPress < ftDebug.S.t - 1; }), 'and nobody else\'s');
  // people go to the fire, then the big button sprays it
  for (let i = 0; i < 8 && !(await on(() => { run(2.5); return ftDebug.ready(); })); i++) { const m = await on(() => { const S = ftDebug.S, f = S.fires.filter((f) => f.left > 0).sort((a, b) => Math.abs(a.c - S.col) - Math.abs(b.c - S.col))[0]; return [Math.sign(f.c - S.col), Math.sign(f.f - S.aim)]; }); if (m[0]) await drive.click(`[data-d=${m[0] > 0 ? 'r' : 'l'}]`); else if (m[1]) await hose.click(`[data-d=${m[1] > 0 ? 'u' : 'd'}]`); await tv.waitForTimeout(40); }
  assert.ok(await on(() => ftDebug.ready()), 'the crew is lined up'); await on(() => ftDebug.phones.tell()); await water.waitForSelector('#water.now'); assert.equal(await water.textContent('#water span'), 'Press for water'); await water.waitForTimeout(600); await fine(water, 'water'); await on(() => { ftDebug.draw(); }); await tv.waitForTimeout(600); await tv.screenshot({ path: '/tmp/ft-tv-party.png' });
  const left = await on(() => ftDebug.S.fires.reduce((s, f) => s + f.left, 0)); await water.mouse.click(150, 20); await tv.waitForFunction(() => ftDebug.S.spray < 0.1); await on(() => run(4)); assert.ok(await on(() => ftDebug.S.fires.reduce((s, f) => s + f.left, 0)) < left, 'a tap beside the button counts too'); assert.ok(await on(() => buzzed.length && buzzed.every((t) => !t.startsWith('1'))), 'the water phone never buzzes');
  // a switch closes Swap jobs opened by accident
  await water.click('#swap'); await water.waitForSelector('#who:not([hidden])'); await water.evaluate(() => document.activeElement.blur()); await water.keyboard.press('Space'); await water.waitForSelector('#water:not([hidden])');
  // swapping: the water job frees up, and a phone that leaves gives its job to the helper
  await water.click('#swap'); await water.click('[data-r=both]'); await tv.waitForFunction(() => [...ftDebug.phones.map.values()].every((p) => p.role !== 'water')); await water.waitForSelector('#pad:not([hidden])'); await fine(water, 'both'); await water.setViewportSize({ width: 780, height: 390 }); await fine(water, 'both-wide');
  await drive.click('#swap'); await drive.waitForFunction(() => !document.querySelector('[data-r=water]').disabled); await drive.click('[data-r=water]'); await drive.waitForSelector('#water:not([hidden])'); await fine(drive, 'water-wide');
  await on(() => { ftDebug.phones.gone(1); ftDebug.phones.gone(3); run(0.1); }); assert.deepEqual(await on(() => [ftDebug.S.driveMine, ftDebug.S.hoseMine]), [0, 0], 'the helpers take over');
  // the remote plays beside the phones, and Back is only refused on the title
  const c1 = (await now())[0]; await on(() => { ftDebug.S.x = (ftDebug.S.col - 2) * 3.7; onRemoteKey(1, ftDebug.S.col > 2 ? 'ArrowLeft' : 'ArrowRight', true); }); assert.notEqual((await now())[0], c1); assert.deepEqual(await on(() => { const a = ftBack(); run(3); return [a, ftBack(), ftDebug.S.mode]; }), [true, false, 'title']);
}
async function packed() {
  execFileSync('node', [new URL('./fire-artifact.mjs', import.meta.url).pathname, '/tmp/ft-artifact.html']); const text = readFileSync('/tmp/ft-artifact.html', 'utf8'), three = readFileSync(new URL('../fire-truck-crew/three.module.min.js', import.meta.url), 'utf8');
  for (const touch of [false, true]) {
    const p = watch(await (await b.newContext({ hasTouch: touch, viewport: touch ? { width: 390, height: 780 } : { width: 480, height: 270 } })).newPage(), 'packed'); await p.route('**/*', (r) => { const u = r.request().url(); return u.includes('cdn.jsdelivr.net') ? r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: three }) : u === 'https://play.example/' ? r.fulfill({ contentType: 'text/html', body: text }) : r.abort(); });
    await p.goto('https://play.example/'); await p.waitForFunction(() => window.ftDebug); assert.ok(await p.isHidden('#join')); if (touch) await p.touchscreen.tap(195, 560); else await p.keyboard.press('Space'); await p.waitForFunction(() => ftDebug.S.mode === 'play'); if (touch) await p.tap('[data-k=right]'); else await p.keyboard.press('ArrowRight');
    await p.waitForFunction(() => ftDebug.ready(), null, { timeout: 90000 }); if (touch) await p.touchscreen.tap(195, 300); else await p.keyboard.press('Enter'); await p.waitForFunction(() => ftDebug.S.spray < 3); await p.close();
  }
}
const T = '?tv#still,join', L = '#still';
const parts = { oneButton, rules, party, packed, tv: () => screens([[1280, 720, T], [960, 540, T], [1920, 1080, T]]), hand: () => screens([[390, 844, L], [844, 390, L], [320, 568, L]]), tablet: () => screens([[820, 1180, L], [1180, 820, L], [1366, 768, '#still,join']]) };
const pick = process.argv.slice(2), done = await Promise.allSettled(Object.entries(parts).filter(([k]) => !pick.length || pick.includes(k)).map(async ([k, f]) => { const t = Date.now(); try { await f(); console.log('ok', k, Math.round((Date.now() - t) / 1000) + ' s'); } catch (e) { console.log('FAILED', k, e.stack); throw e; } }));
await b.close(); assert.deepEqual(errors, []); assert.ok(done.every((d) => d.status === 'fulfilled')); console.log('ok: page test passed');
