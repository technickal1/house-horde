// Skewer Crew with phones: a TV page and real phone pages (controller.html) on a pretend link. The phones play a short night with
// real taps, each at its own station, while nobody touches the TV. Also: who may sit where, leaving and coming back, nonsense
// messages, a player at the TV joining in, and nothing outside the screen or too small to read.
// Serve the repo first:  python3 -m http.server 8765   then:  node tools/skewer-party.mjs       Pictures go to /tmp/skewer-party-*.png
import { createRequire } from 'module'; import assert from 'assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = 'http://localhost:8765/skewer-crew/', b = await chromium.launch(), errors = [], sleep = ms => new Promise(r => setTimeout(r, ms));
const watch = (p, who) => { p.on('pageerror', e => errors.push(`${who}: ${e.message}`)); p.on('console', m => { if (m.type() === 'error') errors.push(`${who}: ${m.text()}`); }); return p; };

/** A TV with a pretend link: what it sends to phone n goes to that phone's page, and the other way round. */
async function theTv(hash = '', size = { width: 1280, height: 720 }) {
  const cx = await b.newContext({ viewport: size }), phones = new Map(); await cx.routeWebSocket(/mqtt/, () => {});
  await cx.exposeBinding('toPhone', (_, n, t) => { const q = phones.get(n); if (q) { q.last = t; q.page.evaluate(t => window.fromTv && window.fromTv(t), t).catch(() => {}); } });
  const p = watch(await cx.newPage(), 'tv'); await p.goto(BASE + 'index.html?tv#join' + hash); await p.waitForFunction(() => window.__skewer && __skewer.party());
  await p.evaluate(() => { __skewer.party().test.hook = (n, t) => toPhone(n, t); });
  const test = (f, ...a) => p.evaluate(([f, a]) => { __skewer.party().test[f](...a); }, [f, a]);
  return { p, phones, test, snap: () => p.evaluate(() => ({ ...__skewer.snapshot, ...__skewer.look() })), night: () => p.evaluate(() => __skewer.night), shot: n => p.screenshot({ path: `/tmp/skewer-party-${n}.png` }),
    async phone(n, [width, height]) {
      const cx = await b.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true }), page = watch(await cx.newPage(), 'phone ' + n), q = { n, page, cx, last: '' };
      phones.set(n, q);
      await page.exposeFunction('toTv', (what, t) => (what === 'say' ? test('say', n, t) : test(what, n)).catch(() => {}));
      await page.addInitScript(() => { // stands in for link.js's hhDial
        const dial = (words, id, saved) => { const s = { readyState: 0, send(t) { if (s.readyState !== 1) return; if (t.startsWith('P ')) return setTimeout(() => s.onmessage({ data: t })); toTv('say', t); }, close() { if (s.readyState === 3) return; s.readyState = 3; window.fromTv = null; toTv('gone'); if (s.onclose) s.onclose(); } };
          setTimeout(async () => { await toTv('open'); s.readyState = 1; window.fromTv = t => s.onmessage({ data: t }); saved({ secret: 'pretend', name: 'TV' }); s.onopen(); }, 30); return s; };
        Object.defineProperty(window, 'hhDial', { get: () => dial, set() {} });
      });
      await page.goto(BASE + 'controller.html#1234'); await page.waitForSelector('#home [data-seat]', { state: 'attached' });
      q.look = () => page.evaluate(() => ({ me: SC_PHONE.me, seat: shown && shown.seat, screen: SC_PHONE.screen }));
      q.sit = async st => { await page.click(`#home:not([hidden]) [data-seat=${st}]`); await page.waitForFunction(st => shown.seat === st, st); };
      q.shot = w => page.screenshot({ path: `/tmp/skewer-party-phone${n}-${w}.png` });
      q.leave = async () => { await page.evaluate(() => { ws.onclose = null; ws.close(); }); await cx.close(); phones.delete(n); };
      return q;
    } };
}
/** Everything on show is inside the screen, no words are small, and what is pressed is big enough. */
const fit = (p, what) => p.evaluate(what => {
  const bad = [], W = innerWidth, H = innerHeight, seen = e => { for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x); if (c.visibility === 'hidden' || +c.opacity < 0.1) return false; } return true; };
  if (document.documentElement.scrollWidth > W || document.documentElement.scrollHeight > H) bad.push('the page scrolls');
  const top = [...document.querySelectorAll('#connect,#home,#card')].find(e => !e.hidden && e.getClientRects().length) || document.getElementById('app'), words = document.createTreeWalker(top, NodeFilter.SHOW_TEXT);
  for (let t; (t = words.nextNode());) { const e = t.parentElement, text = t.data.trim(); if (!text || e.closest('.popt,.plus,.away,.cust,.banner,style,script') || !seen(e)) continue; const g = document.createRange(); g.selectNodeContents(t); const r = g.getBoundingClientRect(); if (!r.width) continue;
    if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) bad.push(`"${text}" leaves the screen`); const px = e.closest('svg') ? r.height / 1.2 : parseFloat(getComputedStyle(e).fontSize); if (px < 15.9) bad.push(`"${text}" is ${px.toFixed(1)} px`); }
  for (const e of top.querySelectorAll('button,a')) { const r = e.getBoundingClientRect(); if (!r.width || !seen(e) || e.closest('.cust')) continue; if (r.width < 43.5 || r.height < 43.5) bad.push(`${e.id || e.className} is ${Math.round(r.width)}x${Math.round(r.height)}`); if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) bad.push(`${e.id || e.className} leaves the screen`); }
  for (const e of document.querySelectorAll('.plate .bit')) { const r = e.getBoundingClientRect(), a = e.closest('.plate').getBoundingClientRect(), s = e.closest('.plate').querySelector('.stub').getBoundingClientRect(); if (seen(e) && (r.bottom > a.bottom || r.top < s.bottom - 2)) bad.push(`a skewer hangs over its plate: ${[r.top - s.bottom, a.bottom - r.bottom].map(Math.round)}`); }
  const bar = document.getElementById('bar'), now = document.querySelector('.now'); if (top.id === 'app' && bar && now) for (const e of bar.children) { const a = e.getBoundingClientRect(), z = now.getBoundingClientRect(); if (a.left < z.right && z.left < a.right && a.top < z.bottom - 1 && z.top < a.bottom - 1) bad.push(`${e.id} is over the paper slip`); }
  return bad.map(x => what + ': ' + x);
}, what);
/** One thing that a person at this station would do now, from what the phone shows. */
async function move(page) {
  const at = await page.evaluate(() => {
    const n = __skewer.night, st = shown && shown.seat, R = SCRules, mid = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }; if (!n || !st || !document.getElementById('home').hidden) return null;
    if (st === 'prep') { const c = n.prep.board; if (!c) return n.prep.todo.length ? [mid(`.tool[data-v="${R.itemOf(n, n.prep.todo[0]).food}"]`)] : null; const r = document.querySelector('#dish .food').getBoundingClientRect(); return [[r.left + SCArt.CUT_X(c.cuts.indexOf(false)) / 240 * r.width, r.top + r.height / 2]]; }
    if (st === 'grill') { const i = n.grill.slots.findIndex(s => s && (s.burnt || s.cook >= R.MIDDLE)); return i >= 0 ? [mid('#slot' + i)] : document.querySelector('.slot.offer') ? [mid('.slot.offer')] : null; }
    if (st === 'sauce') { const c = n.sauce.cur; if (!c) return null; const want = R.itemOf(n, c.item).sauce; if (n.sauce.brush !== want) return [mid(`.tool[data-v="${want}"]`)]; const r = document.querySelector('#dish .food').getBoundingClientRect(), y = r.top + r.height / 2; return [0, 1, 2, 3, 4, 5, 6].map(k => [r.left + r.width * k / 6, y]); }
    const h = n.serve.hand; if (h) { const c = h.item && n.customers.find(c => R.wants(n, c.ticket, R.itemOf(n, h.item))); return h.plate ? [mid(`.fig[data-v="${h.plate}"]`)] : c ? [mid(`.plate[data-v="${c.ticket}"]`)] : null; }
    const full = n.customers.find(c => c.ready !== null); return full ? [mid(`.plate[data-v="${full.ticket}"]`)] : n.serve.tray.length ? [mid('#strip .card')] : null;
  }).catch(() => null);
  if (!at || !at[0]) return false; const cdp = page.cdp ||= await page.context().newCDPSession(page), go = (type, q) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q[0], y: q[1] }] : [] });
  await go('touchStart', at[0]); for (const q of at.slice(1)) { await go('touchMove', q); await sleep(18); } if (at.length > 1) for (const q of at.slice(0, -1).reverse()) { await go('touchMove', q); await sleep(18); } await go('touchEnd'); return true;
}

// 1. four phones play a short night; nobody touches the TV
async function aNight() {
  const T = await theTv(',fast'), bad = [], ST = ['prep', 'grill', 'sauce', 'serve'], SIZE = [[390, 844], [844, 390], [360, 640], [820, 1180]]; await T.shot('start');
  const P = await Promise.all(SIZE.map((s, i) => T.phone(i + 1, s))); bad.push(...(await Promise.all(P.map((q, i) => fit(q.page, `phone ${SIZE[i].join('x')} start`)))).flat());
  assert.equal(new Set((await Promise.all(P.map(q => q.look()))).map(x => x.me)).size, 4, 'four different looks'); await Promise.all(P.map((q, i) => q.sit(ST[i])));
  await P[2].page.click('#go'); await T.p.waitForFunction(() => __skewer.snapshot.screen === 'play'); let s = await T.snap(); assert.ok(s.crew && s.here === null, 'the TV shows the stall alone, and the untouched remote has no station');
  await Promise.all(P.map(q => q.page.waitForFunction(() => __skewer.night)));
  await P[0].page.click('#pause'); await P[1].page.waitForFunction(() => SC_PHONE.screen === 'pause'); assert.ok((await T.snap()).paused, 'a phone can pause'); await sleep(300); bad.push(...await fit(P[1].page, 'pause')); await T.shot('pause'); await P[3].page.click('#go'); await P[0].page.waitForFunction(() => SC_PHONE.screen === 'play');
  let done = false, shots = 0; const doing = P.map(async (q, i) => { while (!done) { const did = await move(q.page); await sleep(did ? 130 + Math.random() * 160 : 90); } });
  const looking = (async () => { while (!done) { await sleep(3500); if (done || (await T.snap()).screen !== 'play') break; bad.push(...(await Promise.all(P.map((q, i) => fit(q.page, `phone ${ST[i]}`)))).flat(), ...await fit(T.p, 'tv')); if (++shots === 4) { await T.shot('play'); await Promise.all(P.map((q, i) => q.shot(ST[i]))); } } })();
  await T.p.waitForFunction(() => __skewer.snapshot.screen === 'card', null, { timeout: 90000 }); done = true; await Promise.all([...doing, looking]); await sleep(3200);
  s = await T.snap(); const n = await T.night(); await T.shot('card'); await Promise.all(P.map((q, i) => q.shot('card'))); bad.push(...await fit(T.p, 'result on the TV'), ...(await Promise.all(P.map(q => fit(q.page, 'result on a phone')))).flat());
  for (const st of ST) assert.ok(n.stats[st].you >= 4 && n.stats[st].you > n.stats[st].bot, `${st}: the phone did the work, ${JSON.stringify(n.stats[st])}`);
  const said = await Promise.all(P.map(q => q.page.evaluate(() => shown.did))); said.forEach((d, i) => assert.deepEqual(d, [[ST[i], n.stats[ST[i]].you, n.stats[ST[i]].perfect]], `phone ${i + 1} hears what it did`));
  assert.ok(s.stars >= 2 && n.cheers >= 1, `four good players do well: ${s.stars} stars, ${n.cheers} cheers`); assert.equal(await T.p.locator('.row .by').count(), 4, 'every phone is named on the result');
  await P[1].page.click('#again'); await T.p.waitForFunction(() => __skewer.snapshot.screen === 'play'); await P[1].page.waitForFunction(() => shown.screen === 'play'); assert.deepEqual((await P[1].page.evaluate(() => shown.did)), [], 'a new night starts from nothing');
  assert.deepEqual([...new Set(bad)], []); console.log(`four phones, ${ST.map(k => k + ' ' + n.stats[k].you).join(', ')}: ${s.served} served, ${s.tips} tips, ${s.stars} stars, ${n.cheers} cheers`); await T.p.context().close(); for (const q of P) await q.cx.close();
}
// 2. six people and a seventh, two at one station, coming back, and somebody at the TV
async function seats() {
  const T = await theTv(''), P = []; for (const st of ['prep', 'prep', 'grill', 'grill', 'sauce']) { const q = await T.phone(P.length + 1, [390, 780]); P.push(q); await q.sit(st); }
  const six = await T.phone(6, [390, 780]); assert.ok(await six.page.isDisabled('[data-seat=prep]') && await six.page.isDisabled('[data-seat=grill]') && !(await six.page.isDisabled('[data-seat=sauce]')), 'a station with two people is full'); await six.sit('serve');
  assert.deepEqual((await Promise.all([...P, six].map(q => q.look()))).map(x => x.me).sort(), [0, 1, 2, 3, 4, 5]);
  await T.p.waitForFunction(() => document.getElementById('joinWho').textContent === '6 phones are in'); await T.shot('six'); assert.deepEqual(await fit(T.p, 'six on the start screen'), []);
  const seven = T.phone(7, [390, 780]).catch(() => null); await sleep(1500); assert.match(await T.phones.get(7).page.textContent('#note'), /Six people/);
  await six.page.click('#go'); await T.p.waitForFunction(() => __skewer.night); await sleep(700); await T.shot('six-play'); assert.equal((await T.night()).grill.slots.length, 3, 'a third place on the grill for a crew'); assert.deepEqual(await fit(T.p, 'six in the stall'), []);
  assert.ok(await T.p.evaluate(() => { const E = [...document.querySelectorAll('#counter .crew .badge')].map(e => e.getBoundingClientRect()); return E.length === 6 && E.every((a, i) => E.every((b, j) => i >= j || a.right <= b.left + 1 || b.right <= a.left + 1)); }), 'six names under the stall, none over another');
  // both at one board work on it
  const chopped = () => T.night().then(n => n.stats.prep.you); while (await chopped() < 1) { await move(P[0].page); await sleep(120); } const first = await chopped(); for (let k = 0; k < 200 && await chopped() < first + 1; k++) { await move(P[1].page); await sleep(120); } assert.ok(await chopped() > first, 'two people share a board');
  // one leaves: a bot takes the station over, and the seventh, who has waited, gets the place
  await six.leave(); await (await seven).page.waitForSelector('#home [data-seat=serve]:not([disabled])'); assert.equal(await T.p.evaluate(() => __skewer.party().who('serve').length), 0); await (await seven).leave();
  // a phone that comes back has its look and its station again
  const was = await P[4].look(); await P[4].page.reload(); await P[4].page.waitForFunction(() => shown && shown.seat && __skewer.night); assert.deepEqual(await P[4].look(), was, 'back in the same place'); 
  // changing station in the middle of a night
  await P[1].page.click('[data-tab=serve]'); await P[1].page.waitForFunction(() => shown.seat === 'serve'); await P[3].page.click('[data-tab=serve]'); await sleep(300); assert.equal((await P[3].look()).seat, 'grill', 'only one person serves');
  // somebody picks up the remote: the pause card, a station, and their part of the screen is there
  await T.p.keyboard.press('Escape'); await T.p.waitForSelector('#home:not([hidden])'); await T.p.click('[data-seat=sauce]'); let s = await T.snap(); assert.ok(s.here === 'sauce' && !s.crew && !s.paused, 'the TV player has a station: ' + JSON.stringify(s)); await sleep(500); await T.shot('with-tv'); assert.deepEqual(await fit(T.p, 'the TV player'), []);
  assert.deepEqual(errors, []); await T.p.context().close(); for (const q of P) await q.cx.close(); console.log('six people: seats, sharing, leaving, coming back and joining at the TV');
}
// 3. nonsense does nothing, and a slow link loses nothing
async function nonsense() {
  const T = await theTv(''); await T.test('open', 1); await T.test('open', 2); let got = await T.p.evaluate(async () => {
    const t = __skewer.party().test, say = m => t.say(1, m), out = [];
    for (const m of ['', 'S', 'S boss', 'S prep ', 'L 9', 'L -1', 'O', 'Z', 'K', 'D', 'D 1', 'D 1 constructor x', 'D 1 toString 1', 'D 1 tick 9', 'x'.repeat(9999), 'D 1 pick <img>', null, 5, {}]) say(m);
    out.push(__skewer.snapshot.screen, __skewer.party().seated()); say('S prep'); t.say(2, 'S serve'); say('O'); await new Promise(r => setTimeout(r, 300)); out.push(__skewer.snapshot.screen);
    const before = JSON.stringify(__skewer.night.stats); for (const m of ['D 2 pick chicken corn', 'D 3 chop 9 1', 'D 4 chop 0 2', 'D 5 tapSlot 0 1.5', 'D 6 dab 0 1', 'D 7 serve 1', 'D 8 take 1', 'D 9 chop 1e3 1', 'D 10 hold __proto__', 'S grill\n', 'D 11 pick mushroom; x']) say(m); t.say(2, 'D 1 place 99999'); t.say(2, 'D 2 hold 77'); t.say(2, 'D 3 serve 1'); t.say(2, 'D 4 wave 99');
    out.push(JSON.stringify(__skewer.night.stats) === before, __skewer.night.prep.board, __skewer.night.serve.hand); return out; });
  assert.deepEqual(got, ['home', 0, 'play', true, null, null]); await T.p.context().close(); console.log('nonsense from a phone does nothing');
}
await Promise.all([aNight(), seats(), nonsense()]);
assert.deepEqual(errors, []); await b.close(); console.log('all good');
