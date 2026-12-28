// Skewer Crew browser test: real mouse and touch play at every station, nothing outside the screen at five sizes, no emoji, no small
// words, not too many pictures, a hand that covers nothing, the
// helper, keys, pause, saves, coming back to a saved night, and sound: every recording loads, the music goes on and off, a night without the recordings.
// Serve the repo first:  python3 -m http.server 8765   then:  node tools/skewer-smoke.mjs [http://localhost:8765/]
// Give a page instead of a folder to test the single-file copy:  node tools/skewer-smoke.mjs file:///tmp/skewer.html
// Add "nights" to play one full three-minute night at each station and print a play log (about 3.5 minutes).
// Screenshots go to /tmp/skewer-*.png.
import { createRequire } from 'module';
import assert from 'assert/strict';
import { readFileSync, readdirSync } from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const args = process.argv.slice(2), NIGHTS = args.includes('nights'), base = args.find(a => a !== 'nights') || 'http://localhost:8765/';
const PAGE = /\.html$/.test(base) ? base : base + 'skewer-crew/', SOLO = PAGE !== base + 'skewer-crew/';
const ST = ['prep', 'grill', 'sauce', 'serve'], SIZES = [[390, 844], [844, 390], [768, 1024], [1024, 768], [1366, 768], [1920, 1080]];
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [];
const open = async (hash, [width, height], opts = {}) => {
  const ctx = await b.newContext({ viewport: { width, height }, hasTouch: !!opts.touch }); await ctx.routeWebSocket(/mqtt/, () => {}); const p = await ctx.newPage(); // (no phones here: nothing goes to the real relays)
  p.on('pageerror', e => errors.push(hash + ': ' + e.message));
  p.on('console', m => { if (m.type() === 'error' && !(opts.blocked && /Failed to load resource/.test(m.text()))) errors.push(hash + ': ' + m.text()); });
  if (opts.blocked) await p.route('**/sounds/**', r => r.abort());
  if (opts.init) await p.addInitScript(opts.init, opts.arg);
  await p.goto(PAGE + hash); await p.waitForFunction(() => window.__skewer); await p.evaluate(() => document.fonts.ready);
  p.cdp = opts.touch ? await ctx.newCDPSession(p) : null;
  return p;
};
// Pictures are sprites made from the models in tools/skewer-art: no emoji and no drawn SVG (only the ticket stubs, which are a shape with a number).
const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}|[\u20e3\ufe0f]/u;
const plain = async (p, what) => { const r = await p.evaluate(() => ({ text: document.body.innerText + [...document.querySelectorAll('*')].map(e => (e.getAttribute('aria-label') || '') + (e.title || '') + ['::before', '::after'].map(q => getComputedStyle(e, q).content).join('')).join(' '), svg: document.querySelectorAll('svg:not(.stub,.shape,#joinQr)').length, img: document.images.length }));
  return [...(EMOJI.test(r.text) ? [`${what}: shows the emoji ${EMOJI.exec(r.text)[0]}`] : []), ...(r.svg + r.img ? [`${what}: has a picture that is not a sprite`] : [])]; };
const snap = p => p.evaluate(() => __skewer.snapshot);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// --- a pair of hands: every move is a real mouse or touch event at a place on the screen ---
async function stroke(p, pts, ms = 0) { // press at the first point, slide through the others, let go
  if (p.cdp) {
    const send = (type, q) => p.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q[0], y: q[1] }] : [] });
    await send('touchStart', pts[0]); for (const q of pts.slice(1)) { await send('touchMove', q); if (ms) await sleep(ms); } await send('touchEnd');
  } else { await p.mouse.move(...pts[0]); await p.mouse.down(); for (const q of pts.slice(1)) { await p.mouse.move(...q); if (ms) await sleep(ms); } await p.mouse.up(); }
}
const middle = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
const tap = async (p, sel) => { const m = await middle(p, sel); if (m) await stroke(p, [m]); return !!m; };
// what a person at this station would do next, from what the page shows
const nextMove = (p, st) => p.evaluate(st => {
  const S = __skewer, n = S.night, R = S.rules, sel = s => ({ tap: s });
  if (st === 'prep') {
    const c = n.prep.board, f = document.querySelector('#dish .food'); if (!c) return n.prep.todo.length ? sel(`.tool[data-v="${R.itemOf(n, n.prep.todo[0]).food}"]`) : null;
    const r = f.getBoundingClientRect(); return { cut: [r.left + SCArt.CUT_X(c.cuts.indexOf(false)) / 240 * r.width, r.top, r.height] };
  }
  if (st === 'grill') { const i = n.grill.slots.findIndex(s => s && (s.burnt || s.cook >= R.MIDDLE)); return i >= 0 ? sel('#slot' + i) : document.querySelector('.slot.offer') ? sel('.slot.offer') : null; }
  if (st === 'sauce') {
    const c = n.sauce.cur; if (!c) return null; const want = R.itemOf(n, c.item).sauce; if (n.sauce.brush !== want) return sel(`.tool[data-v="${want}"]`);
    const r = document.querySelector('#dish .food').getBoundingClientRect(); return { swipe: [r.left - 4, r.right + 4, r.top + r.height / 2] };
  }
  const h = n.serve.hand;
  if (h) return h.plate ? sel(`.fig[data-v="${h.plate}"]`) : sel(`.plate[data-v="${n.customers.find(c => R.wants(n, c.ticket, R.itemOf(n, h.item))).ticket}"]`);
  const full = n.customers.find(c => c.ready !== null); if (full) return { tap: `.plate[data-v="${full.ticket}"]`, to: `.fig[data-v="${full.ticket}"]` };
  if (n.serve.tray.length) { const it = R.itemOf(n, n.serve.tray[0]); return { tap: '#strip .card', to: `.plate[data-v="${n.customers.find(c => R.wants(n, c.ticket, it)).ticket}"]` }; }
  const c = n.customers.find(R.canWave); return c ? { tap: `.fig[data-v="${c.ticket}"]`, wave: true } : null;
}, st);
async function doMove(p, m, i) {
  if (m.cut) { const [x, y, h] = m.cut; return i % 2 ? stroke(p, [[x, y + h / 2]]) : stroke(p, [[x, y - 16], [x, y + h / 2], [x, y + h + 14]], 16); } // a tap, or a slice through
  if (m.swipe) { const [a, z, y] = m.swipe, go = [...Array(9).keys()].map(k => a + (z - a) * k / 8); return stroke(p, [...go, ...go.reverse()].map(x => [x, y]), 26); } // there and back
  if (m.to && i % 2) { const from = await middle(p, m.tap), to = await middle(p, m.to); if (from && to) return stroke(p, [from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2], to], 40); } // dragged
  return tap(p, m.tap);
}
// play until the test says stop; pause = [shortest, longest] thinking time in ms. Returns a log.
async function play(p, st, pause, until) {
  const log = { moves: 0, gaps: [], mate: 0, looks: 0 }; let quiet = 0, seen = await snap(p), i = 0;
  for (;;) {
    const s = await snap(p); if (s.screen !== 'play' || until(s)) break;
    const m = await nextMove(p, st).catch(() => null);
    log.looks++; if (await p.evaluate(() => !!document.querySelector('#mate.on'))) log.mate++;
    const open = s.phase === 'open' && s.time < s.length - 6;
    if (!m) { if (open) quiet += s.time - seen.time; seen = s; await sleep(60); continue; }
    if (quiet > 0.5) log.gaps.push(quiet); quiet = 0;
    await sleep(pause[0] + Math.random() * (pause[1] - pause[0]));
    const again = await nextMove(p, st).catch(() => null); if (again) { await doMove(p, again, i++); log.moves++; }
    seen = await snap(p);
  }
  return log;
}

// 1. everything stays on the screen, and what is tapped is big enough
const fit = async (p, what) => { // somebody walking past under the hand is fine; covering something for longer is not
  const bad = await look(p, what), hand = b => b.includes('the hand covers'); if (!bad.some(hand)) return bad;
  await sleep(450); const again = await look(p, what); return bad.filter(b => !hand(b) || again.includes(b));
};
const look = (p, what) => p.evaluate(what => {
  const W = innerWidth, H = innerHeight, bad = [], over = !document.getElementById('home').hidden ? '#home' : !document.getElementById('card').hidden ? '#card' : null;
  if (document.documentElement.scrollWidth > W || document.documentElement.scrollHeight > H) bad.push('page scrolls');
  for (const e of document.querySelectorAll(over ? over + ' *' : '#panel .view *,#panel .tab *,.bubble,.bubble *,.fig,.fig .stub,#counter .zone *,.jarnum,.corner *,#hand.on *')) {
    const r = e.getBoundingClientRect(), c = getComputedStyle(e);
    if (!r.width || c.opacity === '0' || e.closest('.mate:not(.on),.puff,.wisp,.tossed,.coals,.away,.steam,.idle .slot,.at-serve .bubble') || e.closest('svg') !== null && e.tagName !== 'svg' || e.matches('.food .pic,.nine *,.meter u')) continue; // .meter u only carries the pointer, which is the b in it
    const walker = e.closest('.cust'); if (walker && walker.getAnimations().length) continue; // still walking up
    if (r.left < -1.5 || r.top < -1.5 || r.right > W + 1.5 || r.bottom > H + 1.5) bad.push(`${e.tagName}.${e.className.baseVal ?? e.className} is off the screen ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
  }
  for (const e of document.querySelectorAll(over ? over + ' button,' + over + ' a' : '#app button')) { const r = e.getBoundingClientRect(); if (r.width && (r.width < 55.5 || r.height < 55.5)) bad.push(`${e.id || e.className} is only ${Math.round(r.width)}x${Math.round(r.height)}`); }
  const row = document.getElementById('plates'), tray = document.querySelector('.tray'); // the plates may not hang over the tray under them
  if (over) document.querySelectorAll(over + ' .step .t').forEach(e => { if (e.scrollWidth > e.closest('.step').clientWidth) bad.push('a caption is wider than its card'); });
  if (!over && row) for (const e of row.querySelectorAll('.plate')) if (e.getBoundingClientRect().bottom > tray.getBoundingClientRect().top + 4) bad.push('a plate hangs over the tray');
  if (!over) for (const e of document.querySelectorAll('.plate .bit')) if (e.getBoundingClientRect().bottom > e.closest('.plate').getBoundingClientRect().bottom - 1) bad.push('a skewer hangs over its plate'); else if (e.offsetWidth < 0.25 * e.closest('.plate').offsetWidth) bad.push('a skewer is tiny on its plate');
  // words are never small: 16 px on a phone, 24 px on a big screen that is read from the couch
  const floor = W >= 1900 ? 24 : 16, words = document.createTreeWalker(over ? document.querySelector(over) : document.getElementById('app'), NodeFilter.SHOW_TEXT);
  for (let t; (t = words.nextNode());) { const e = t.parentElement, c = getComputedStyle(e), r = e.getBoundingClientRect(); if (!t.data.trim() || !r.width || c.visibility === 'hidden' || e.closest('.cust.away,.popt,.plus') || [...(function* () { for (let x = e; x; x = x.parentElement) yield x; })()].some(x => getComputedStyle(x).opacity === '0')) continue;
    const px = e.closest('svg') ? r.height / 1.2 : parseFloat(c.fontSize); if (px < floor - 0.1) bad.push(`"${t.data.trim()}" is only ${px.toFixed(1)} px`); }
  if (!over) { // every face is in the clear, all bubbles stand on one line and are the same size
    const still = [...document.querySelectorAll('.cust:not(.away)')].filter(e => !e.getAnimations().length), B = still.map(e => e.querySelector('.bubble')).filter(e => getComputedStyle(e).visibility !== 'hidden' && !e.getAnimations().length).map(e => e.getBoundingClientRect());
    if (B.some(b => Math.abs(b.bottom - B[0].bottom) > 1 || Math.abs(b.height - B[0].height) > 1)) bad.push('the bubbles are not in line');
    for (const e of still) { const f = e.querySelector('.fig').getBoundingClientRect(), b = e.querySelector('.bubble').getBoundingClientRect(); if (b.width && b.bottom > f.top + 1 && getComputedStyle(e.querySelector('.bubble')).visibility !== 'hidden') bad.push('a bubble is over a face'); if (f.bottom > document.getElementById('counter').getBoundingClientRect().top + 14) bad.push('a face is behind the counter'); }
  }
  // the guiding hand points from beside: it covers no button, no word and nothing that is to be touched
  const hand = document.querySelector('#hand.on span'), slot = document.querySelector('.slot.ring');
  if (!over && hand && getComputedStyle(hand.parentNode).opacity > 0.5) { const q = hand.getBoundingClientRect(), box = [q.left + q.width * 0.2, q.top + q.height * 0.14, q.right - q.width * 0.2, q.bottom - q.height * 0.14];
    for (const e of document.querySelectorAll('#app button,.now,.food,.stub,.slot .do')) { const r = e.getBoundingClientRect(); if (e !== slot && r.width && getComputedStyle(e).opacity !== '0' && !e.closest('.cust.away') && r.left < box[2] && r.right > box[0] && r.top < box[3] && r.bottom > box[1]) bad.push('the hand covers ' + (e.id || e.className.baseVal || e.className)); } }
  return bad.map(b => what + ': ' + b);
}, what);
// How many pictures there are to look at. A skewer is one picture, and so is the big food in the panel. Not counted: the scenery (sky, street, lanterns,
// the bare tools on the counter) and the two corner buttons. Pictures that have stepped back (the sauces while you chop or grill) are counted by themselves.
const pictures = p => p.evaluate(() => {
  const seen = e => { const r = e.getBoundingClientRect(); let o = 1; for (let x = e; x !== document.body; x = x.parentElement) { const c = getComputedStyle(x); if (c.visibility === 'hidden') return 0; o *= c.opacity; } return r.width > 4 && r.right > 0 && r.left < innerWidth ? o : 0; };
  const all = [...document.querySelectorAll('#app .pic,#app .ic,#app .food')].filter(e => !e.parentElement.closest('.ic,.food') && !e.closest('.a-scene,#moon,#lanterns,.bulb,.mark,.t-board,.t-knife,.t-grill,.t-tray,.t-plate,.corner,.cust.away,.coin,.popt,.blade,.brushy,.tossed')).map(seen).filter(o => o > 0.05);
  return [all.length, all.filter(o => o < 0.4).length];
});
if (!NIGHTS) {
  const dir = new URL('../skewer-crew/', import.meta.url), texts = readdirSync(dir, { recursive: true }).filter(f => /\.(js|html|css|txt|webmanifest|json)$/.test(f)); assert.ok(texts.length >= 6);
  for (const f of texts) { const hit = EMOJI.exec(readFileSync(new URL(f, dir), 'utf8')); assert.equal(hit && hit[0], null, 'an emoji in skewer-crew/' + f); }
  console.log('no emoji in', texts.join(', '));
  await Promise.all(SIZES.map(async size => {
    const p = await open('#fast', size), name = size.join('x'), bad = [...await fit(p, 'start'), ...await plain(p, 'start')];
    await p.screenshot({ path: `/tmp/skewer-${name}-start.png` });
    await p.click('#go'); await sleep(400); await p.click('#help'); await sleep(200); bad.push(...await fit(p, 'help'), ...await plain(p, 'help'));
    const t = (await snap(p)).time; await sleep(400); assert.equal((await snap(p)).time, t, 'help stops the clock'); await p.click('#go');
    for (let k = 0; k < 12; k++) { const st = ST[k % 4]; if ((await snap(p)).screen !== 'play') break; await p.click(`[data-tab=${st}]`); await sleep(1900); bad.push(...await fit(p, st), ...await plain(p, st)); if (k > 3 && k < 8) await p.screenshot({ path: `/tmp/skewer-${name}-${st}.png` }); }
    await p.waitForFunction(() => __skewer.snapshot.screen === 'card', null, { timeout: 60000 }); await sleep(3000);
    bad.push(...await fit(p, 'result'), ...await plain(p, 'result')); await p.screenshot({ path: `/tmp/skewer-${name}-result.png` });
    assert.deepEqual([...new Set(bad)], [], name); console.log('fits', name);
    await p.context().close();
  }));

  // 2. a short night at each station with a finger, and with a mouse
  await Promise.all(ST.flatMap(st => [true, false].map(async touch => {
    const p = await open('#fast', touch ? [390, 844] : [1366, 768], { touch });
    await tap(p, `[data-seat=${st}]`); await p.click('#go');
    const log = await play(p, st, [150, 350], () => false);
    await p.waitForFunction(() => __skewer.snapshot.screen === 'card', null, { timeout: 60000 });
    const { stats, tips } = await p.evaluate(() => __skewer.night), s = await snap(p);
    console.log(`${st} by ${touch ? 'touch' : 'mouse'}: ${log.moves} moves, ${stats[st].you} done, ${stats[st].perfect} perfect, ${s.served} served, ${tips} tips, ${s.stars} stars`);
    assert.ok(stats[st].you >= 4, st + ' player got work done'); assert.ok(stats[st].perfect >= 1, st + ' can be perfect');
    await p.click('#again'); assert.equal((await snap(p)).station, st, 'another night, same station');
    await p.context().close();
  })));

  // the grill: a perfect skewer, then one left on too long: smoke first, then burnt, tossed, made again and served
  for (const [size, touch] of [[[390, 844], true], [[844, 390], true], [[1366, 768], false]]) {
    const p = await open('', size, { touch }), bad = []; await tap(p, '[data-seat=grill]'); await p.click('#go');
    const slot = i => p.evaluate(i => { const n = __skewer.night, s = n.grill.slots[i]; return { now: n.t, look: __skewer.rules.slotLook(s), mid: !!s && __skewer.rules.inMiddle(s), ...s }; }, i);
    const until = async (i, f, why) => { for (let t = 0; t < 900; t++) { const s = await slot(i); if (f(s)) return s; await sleep(40); } assert.fail('waited too long for ' + why); };
    const putOn = async () => { await p.waitForSelector('.slot.offer', { timeout: 40000 }); const i = await p.evaluate(() => +document.querySelector('.slot.offer').id.slice(4)); await tap(p, '#slot' + i); const s = await until(i, s => s.item !== undefined, 'food on the grill'); assert.ok(!s.mate, 'the player put it on'); return [i, s.item]; };
    const check = async what => bad.push(...await fit(p, 'grill ' + what), ...await plain(p, 'grill ' + what));
    let [i] = await putOn(); await until(i, s => s.cook > 0.5, 'cooking'); await tap(p, '#slot' + i); assert.equal((await slot(i)).side, 0, 'too early does nothing');
    const early = await p.evaluate(() => { const e = document.querySelector('.popt'); return e && [e.textContent, parseFloat(getComputedStyle(e).fontSize)]; }); assert.ok(early && early[0].includes('Not yet') && early[1] >= 16, 'it says so in readable words ' + early); await check('raw');
    await until(i, s => s.mid, 'the middle'); await tap(p, '#slot' + i); await until(i, s => s.side === 1, 'the flip');
    await until(i, s => s.mid, 'the middle again'); await tap(p, '#slot' + i); await sleep(200);
    assert.equal(await p.evaluate(() => __skewer.night.stats.grill.perfect), 1, 'both in the middle is perfect');
    let item; [i, item] = await putOn(); const ticket = await p.evaluate(id => __skewer.rules.itemOf(__skewer.night, id).ticket, item);
    await until(i, s => s.look === 'right', 'just right'); await check('just right');
    const smoke = await until(i, s => s.look === 'smoke', 'smoke'); smoke.now -= smoke.cook - await p.evaluate(() => __skewer.rules.TUNE.cook + __skewer.rules.TUNE.right); // when it began, not when we looked
    await sleep(700); await check('smoke'); assert.ok((await p.evaluate(i => getComputedStyle(document.querySelector('#slot' + i + ' .wisps')).opacity, i)) > 0.5, 'smoke is seen');
    const burnt = await until(i, s => s.look === 'burnt', 'burnt'); assert.ok(burnt.now - smoke.now > 1.9, 'a warning of two seconds'); await sleep(300); await check('burnt');
    assert.ok(await p.evaluate(i => !!document.querySelector('#slot' + i + ' .bin'), i), 'the bin is there');
    assert.equal(await p.evaluate(() => document.querySelectorAll('.burst,.rays,[class*=burst]').length), 0, 'no burst');
    await tap(p, '#slot' + i); await sleep(150);
    const again = await p.evaluate(id => { const n = __skewer.night, it = __skewer.rules.itemOf(n, id); return { at: it.at, again: it.again, on: n.grill.slots.some(s => s && s.item === id), burnt: n.burnt }; }, item);
    assert.ok(again.again && !again.on && ['todo', 'board'].includes(again.at) && again.burnt === 1, 'tossed, and Chop makes it again ' + JSON.stringify(again));
    const start = (await snap(p)).time, gone = () => p.evaluate(t => !__skewer.night.customers.some(c => c.ticket === t), ticket);
    let back = false; for (let k = 0; !(await gone()); k++) { assert.ok((await snap(p)).time - start < 60, 'the customer is served'); const m = await nextMove(p, 'grill'); if (m) await tap(p, m.tap); back ||= await p.evaluate(id => __skewer.night.grill.slots.some(s => s && s.item === id && !s.burnt), item); await sleep(80); }
    assert.ok(back, 'the new one was grilled'); assert.deepEqual([...new Set(bad)], []);
    console.log(`grill by ${touch ? 'touch' : 'mouse'} at ${size.join('x')}: too early ignored, a perfect one, smoke ${(burnt.now - smoke.now).toFixed(1)} s before burnt, tossed, made again, customer served ${((await snap(p)).time - start).toFixed(0)} s later`);
    await p.context().close();
  }

  // 3. nobody touches the screen: the helper shows up at every station and the night still goes well
  await Promise.all(ST.map(async st => {
    const p = await open('#fast', [390, 844]); await tap(p, `[data-seat=${st}]`); await p.click('#go');
    await p.waitForSelector('#mate.on', { state: 'attached', timeout: 20000 });
    if (st !== 'serve') { await p.waitForSelector('#hand.on', { state: 'attached', timeout: 20000 }); }
    await p.waitForFunction(() => __skewer.snapshot.screen === 'card', null, { timeout: 70000 });
    const s = await snap(p); assert.ok(s.served >= 5, 'served ' + s.served); console.log(`resting at ${st}: helper came, ${s.served} served, ${s.tips} tips`);
    await p.context().close();
  }));

  // 4. keys: stations, food, cutting, the brush, sound and help
  const k = await open('', [1366, 768]); await k.click('#go');
  await k.evaluate(() => document.activeElement.blur());
  const key = async (x, n = 1) => { for (let i = 0; i < n; i++) { await k.keyboard.press(x === 'space' ? 'Space' : x); await sleep(60); } };
  await key(await k.evaluate(() => 'qwe'[__skewer.rules.FOODS.indexOf(__skewer.rules.itemOf(__skewer.night, __skewer.night.prep.todo[0]).food)])); await key('space', 3);
  assert.equal(await k.evaluate(() => __skewer.night.stats.prep.you), 1, 'chopped with keys');
  await key('3'); assert.equal((await snap(k)).station, 'sauce');
  await k.waitForFunction(() => __skewer.night.sauce.cur, null, { timeout: 20000 });
  await key(await k.evaluate(() => 'qwe'[__skewer.rules.SAUCES.indexOf(__skewer.rules.itemOf(__skewer.night, __skewer.night.sauce.cur.item).sauce)])); await key('space', 4);
  assert.equal(await k.evaluate(() => __skewer.night.stats.sauce.you), 1, 'four presses brush a skewer');
  assert.equal(await k.evaluate(() => __skewer.night.stats.sauce.perfect + __skewer.night.stats.prep.perfect), 2, 'a remote can earn a perfect too');
  await key('Escape'); assert.equal((await snap(k)).paused, true); await key('Escape'); assert.equal((await snap(k)).paused, false);
  if (!SOLO) { await key('m'); await k.reload(); await k.waitForFunction(() => window.__skewer); assert.equal(await k.getAttribute('#mute', 'aria-pressed'), 'true', 'sound choice is kept'); }
  console.log('keys work'); await k.context().close();

  // 5. bad saves are ignored, a real night comes back paused, and the way to the game room is there
  const junk = await open('', [390, 844], { init: () => { try { localStorage.setItem('sc-best', 'x'); localStorage.setItem('sc-taught', ',,zz,'); } catch (_) {} window.claude = { hot: { data: { game: 'skewer-crew', night: { v: 4, phase: 'open', items: 'no' }, choice: 9 }, snapshot(f) { window.kept = f; }, ready(f) { f(this.data); } } }; } });
  assert.equal((await snap(junk)).screen, 'home');
  await junk.click('#go'); await sleep(2500);
  const kept = await junk.evaluate(() => JSON.stringify(window.kept())), was = await snap(junk); await junk.context().close();
  const back = await open('', [390, 844], { init: d => { window.claude = { hot: { snapshot() {}, ready(f) { f(JSON.parse(d)); } } }; }, arg: kept });
  const now = await snap(back); assert.ok(now.paused && Math.abs(now.time - was.time) < 0.5, 'the night came back paused'); await back.context().close();
  const home = await open('', [390, 844]);
  if (SOLO) assert.equal(await home.locator('.allg').count(), 0); else { await home.click('.allg'); await home.waitForSelector('#games'); }
  console.log('saves and the way back work');
  await home.context().close();
  // calm: how much there is to look at on a phone, early in the night and when it is busy
  const most = { 'the first minute': 30, 'the busy part': 34 };
  for (const [when, wait] of [['the first minute', 18], ['the busy part', 80]]) {
    const c = Object.fromEntries(ST.map(s => [s, []]));
    await Promise.all([0, 1, 2, 3].map(async k => { const p = await open('', [390, 844]); await p.click('#go'); await sleep(wait * 1000);
      for (let i = 0; i < 12; i++) { const st = ST[(i + k) % 4]; await p.click(`[data-tab=${st}]`); await sleep(1300); for (let j = 0; j < 3; j++) { c[st].push(await pictures(p)); await sleep(400); } } await p.context().close(); }));
    const mid = a => a.sort((x, y) => x - y)[a.length >> 1];
    console.log(`pictures to look at in ${when}: ` + ST.map(s => `${s} ${mid(c[s].map(x => x[0]))}${mid(c[s].map(x => x[1])) ? ` (${mid(c[s].map(x => x[1]))} of them pale)` : ''}, most ${Math.max(...c[s].map(x => x[0]))}`).join(' | '));
    for (const s of ST) assert.ok(mid(c[s].map(x => x[0] - x[1])) <= most[when] && mid(c[s].map(x => x[0])) <= most[when] + 6, `too much to look at: ${s} in ${when}`);
  }
  // 6. sound. Nobody can hear it here: this checks that it loads, plays, stops and never gets too loud
  const LEN = { pick: [0.05, 0.45], chop: [0.05, 0.45], no: [0.05, 0.45], dab: [0.05, 0.45], sizzle: [0.5, 1.3], flip: [0.3, 1.3], ding: [0.5, 1.3], burnt: [0.3, 1.05], toss: [0.2, 1.3], perfect: [0.3, 1.3], coin: [0.5, 1.3], hello: [0.2, 1.3], star: [0.5, 1.3], rush: [1, 2.6], grill: [3, 5.5], music: [60, 101] };
  const heard = () => { const join = AudioNode.prototype.connect; window.loudest = 0; AudioNode.prototype.connect = function (to, ...x) { // listens in on everything that goes to the speaker
    if (to instanceof AudioDestinationNode) { const a = this.context.createAnalyser(), d = new Float32Array(a.fftSize = 32768); join.call(this, a); setInterval(() => { a.getFloatTimeDomainData(d); window.level = Math.max(...d.map(Math.abs)); window.loudest = Math.max(window.loudest, window.level); }, 300); } return join.call(this, to, ...x); }; };
  const heardState = p => p.evaluate(() => __skewer.sound.state());
  const a = await open('', [1366, 768], { init: heard }); assert.equal((await heardState(a)).audio, 'none', 'silent until the first tap');
  await a.click('[data-seat=grill]'); await a.waitForFunction(() => { const s = __skewer.sound.state(); return Object.keys(s.loaded).length + s.missing.length === s.all; }, null, { timeout: 30000 });
  const first = await heardState(a); assert.deepEqual(first.missing, [], 'every recording loads'); assert.deepEqual(Object.keys(first.loaded).sort(), Object.keys(LEN).sort());
  for (const [n, sec] of Object.entries(first.loaded)) assert.ok(sec >= LEN[n][0] && sec <= LEN[n][1], `${n} is ${sec} s long`);
  for (const [n, [, end]] of Object.entries(first.loops)) assert.ok(end + 0.05 < first.loaded[n], `${n} is long enough for its loop`);
  assert.equal(first.music.on, false, 'no music on the start screen');
  await a.click('#go'); await sleep(2500); let now2 = await heardState(a); assert.ok(now2.audio === 'running' && now2.music.on && now2.music.loop && now2.music.volume > 0.2, 'music plays and loops'); assert.ok(await a.evaluate(() => window.level) > 0.005, 'something comes out of the speaker');
  await a.waitForFunction(() => __skewer.sound.state().grill, null, { timeout: 40000 }); // food cooks: the under-sizzle runs, and only at the grill
  await a.click('[data-tab=serve]'); await sleep(100); assert.equal((await heardState(a)).grill, null, 'no sizzle away from the grill');
  await a.click('#help'); await sleep(600); now2 = await heardState(a); assert.ok(!now2.music.on && now2.music.at > 2, 'music waits while the game is paused'); const at = now2.music.at;
  await a.click('#go'); await sleep(600); now2 = await heardState(a); assert.ok(now2.music.on && now2.music.at >= at && now2.music.at < at + 3, 'and goes on from there');
  await a.click('#mute'); await sleep(1200); now2 = await heardState(a); assert.ok(now2.muted && now2.volume === 0 && !now2.music.on && await a.evaluate(() => window.level) < 1e-4, 'the sound button silences everything');
  await a.click('#mute'); await sleep(900); now2 = await heardState(a); assert.ok(now2.volume === 1 && now2.music.on, 'and brings it back');
  const hide = v => a.evaluate(v => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v);
  await hide(true); await sleep(400); assert.equal((await heardState(a)).audio, 'suspended', 'silent when the page is hidden'); await hide(false); await sleep(400); assert.equal((await heardState(a)).audio, 'running');
  await a.click('#mute'); if (!SOLO) { await a.reload(); await a.waitForFunction(() => window.__skewer); await a.click('#go'); await sleep(800); now2 = await heardState(a); assert.ok(now2.muted && now2.audio === 'none' && !now2.music.on, 'silence is remembered'); }
  await a.context().close();
  const [loud, bare] = await Promise.all([{ init: heard }, ...(SOLO ? [] : [{ blocked: true }])].map(async o => { // a short busy night at the grill, with the recordings and without them
    const p = await open('#fast', [390, 844], o); await tap(p, '[data-seat=grill]'); await p.click('#go'); await play(p, 'grill', [100, 250], () => false);
    await p.waitForFunction(() => __skewer.snapshot.screen === 'card', null, { timeout: 60000 }); await sleep(3500); const s = await heardState(p); s.loudest = await p.evaluate(() => window.loudest); await p.context().close(); return s; }));
  assert.ok(loud.music.on && loud.music.want === 0.5, 'softer music on the result card'); assert.ok(loud.loudest > 0.05 && loud.loudest < 0.95, 'loudest moment ' + loud.loudest);
  if (bare) assert.ok(bare.missing.length === bare.all && bare.audio === 'running' && !bare.music.on, 'a night without the recordings');
  console.log(`sound works: ${first.all} recordings, loudest moment ${loud.loudest.toFixed(2)} of 1${bare ? ', and a night without them' : ''}`);
  // 7. the bots alone finish a night
  const bots = await open('#bots', [1366, 768]); await sleep(1500); const s = await snap(bots); assert.equal(s.station, null); assert.ok(s.time > 0.5);
  assert.equal(await bots.evaluate(() => __skewer.late()), null, 'nothing is noted without #late'); await bots.context().close();
  // 8. #late notes a slow picture, here one held up on purpose, and says so when the night ends
  const slow = await open('#bots,fast,late', [1366, 768]), said = []; slow.on('console', m => said.push(m.text())); await sleep(3000);
  await slow.evaluate(() => new Promise(r => requestAnimationFrame(() => { const t = performance.now(); while (performance.now() - t < 180); requestAnimationFrame(() => requestAnimationFrame(r)); })));
  const notes = await slow.evaluate(() => __skewer.late()), held = notes.frames.find(x => x.ms >= 150);
  assert.ok(held && held.did.length && held.phase === 'open' && notes.late >= 1 && notes.pictures > 60, 'the slow picture was noted'); assert.equal(await slow.evaluate(() => __skewer.snapshot.length), 40);
  await slow.waitForFunction(() => __skewer.snapshot.screen === 'card', null, { timeout: 70000 }); await sleep(300);
  const lines = said.filter(x => /^SCLATE/.test(x)); for (const x of lines) JSON.parse(x.replace(/^SCLATE(-DONE)? /, ''));
  assert.ok(lines.filter(x => x.startsWith('SCLATE {')).length >= 2 && lines.some(x => x.startsWith('SCLATE-DONE {')), 'SCLATE lines'); assert.ok(lines.every(x => x.length < 4000), 'short enough for logcat'); console.log('#late works'); await slow.context().close();
} else {
  // one full night at each station, at the speed of a person who has got the hang of it
  await Promise.all(ST.map(async st => {
    const p = await open('', [390, 844], { touch: true }); await tap(p, `[data-seat=${st}]`); await p.click('#go');
    const log = await play(p, st, [300, 750], () => false);
    await p.waitForFunction(() => __skewer.snapshot.screen === 'card', null, { timeout: 60000 }); await sleep(2500);
    const n = await p.evaluate(() => __skewer.night), s = await snap(p), mine = n.stats[st], total = log.gaps.reduce((a, x) => a + x, 0);
    console.log(`${st.padEnd(5)}  ${log.moves} moves, you ${mine.you} + helper ${mine.bot}, ${(mine.you / 3).toFixed(1)} a minute, perfect ${Math.round(100 * mine.perfect / Math.max(1, mine.you))}%, `
      + `waiting ${Math.round(100 * total / (s.length - 6))}% (longest ${Math.max(0, ...log.gaps).toFixed(1)} s, ${log.gaps.length} waits), helper seen ${Math.round(100 * log.mate / log.looks)}% of the time, ${s.served} served, ${s.tips} tips, ${s.stars} stars`);
    await p.screenshot({ path: `/tmp/skewer-night-${st}.png` }); await p.context().close();
  }));
}
await b.close();
if (errors.length) { console.log(errors.join('\n')); process.exit(1); }
console.log(NIGHTS ? 'skewer nights: done, no errors' : 'skewer smoke: all passed');
