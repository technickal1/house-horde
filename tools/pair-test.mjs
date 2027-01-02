// Pairing test for every game with phones: a TV page and phone pages pair for real through link.js, with a pretend
// message relay in the middle, so nothing leaves this computer. The QR code works with and without a direct link, the
// four digits only with one, and a phone that has been in comes back by itself.
// Serve the repo first:  python3 -m http.server 8765   then:  node tools/pair-test.mjs [game ...]
// For a game elsewhere, give its address:  node tools/pair-test.mjs http://localhost:8766/
import { createRequire } from 'module'; import assert from 'assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const GAMES = process.argv.length > 2 ? process.argv.slice(2) : ['sprout-swap', 'fence-hoppers', 'crosswalk-crew', 'fire-truck-crew', 'home-run-crew', 'skewer-crew', 'tinsel-time', 'riff-pals'];
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
// just enough of an MQTT broker: connect, subscribe, publish, ping
const broker = clients => ws => {
  const me = { ws, topics: [] }; clients.add(me); let buf = Buffer.alloc(0);
  ws.onMessage(m => {
    buf = Buffer.concat([buf, Buffer.from(m)]);
    for (;;) {
      if (buf.length < 2) return; let n = 0, k = 1, mul = 1, c; do { c = buf[k++]; n += (c & 127) * mul; mul *= 128; } while (c & 128 && k < buf.length); if (buf.length < k + n) return;
      const kind = buf[0] >> 4, body = buf.subarray(k, k + n), whole = Buffer.from(buf.subarray(0, k + n)); buf = buf.subarray(k + n);
      if (kind === 1) ws.send(Buffer.from([0x20, 2, 0, 0])); else if (kind === 12) ws.send(Buffer.from([0xd0, 0]));
      else if (kind === 8) { let i = 2, q = 0; while (i < body.length) { const l = body.readUInt16BE(i); me.topics.push(body.subarray(i + 2, i + 2 + l).toString()); i += 3 + l; q++; } ws.send(Buffer.from([0x90, 2 + q, body[0], body[1], ...Array(q).fill(0)])); }
      else if (kind === 3) { const t = body.subarray(2, 2 + body.readUInt16BE(0)).toString(); for (const o of clients) if (o.topics.includes(t)) o.ws.send(whole); }
    }
  });
  ws.onClose(() => clients.delete(me));
};
async function test(game) {
  const base = /^http/.test(game) ? game : `http://localhost:8765/${game}/`, clients = new Set(), errors = [], was = Date.now();
  // each device has storage of its own; blocked = it can't reach the TV directly
  const device = async (w, h, blocked) => {
    const cx = await b.newContext({ viewport: { width: w, height: h } }); cx.setDefaultTimeout(30000); await cx.routeWebSocket(/mqtt/, broker(clients));
    if (blocked) await cx.addInitScript(() => { const R = window.RTCPeerConnection; window.RTCPeerConnection = function (c) { return new R({ ...c, iceTransportPolicy: 'relay' }); }; window.RTCPeerConnection.prototype = R.prototype; });
    return { cx, async open(url) { const p = await cx.newPage(); p.on('pageerror', e => errors.push(e.message)); await p.goto(base + url); return p; } };
  };
  const screen = await device(960, 540), tv = await screen.open('index.html?tv');
  await tv.waitForFunction(() => window.hhTicket && (!document.getElementById('joinQr') || document.querySelector('#joinQr path').getAttribute('d')));
  const { ticket, code, right } = await tv.evaluate(() => ({ ticket: hhTicket, code: (document.getElementById('joinCode') || document.getElementById('code')).textContent.trim(), right: !document.getElementById('joinQr') || document.querySelector('#joinQr path').getAttribute('d') === hhQr(new URL('controller.html#' + hhTicket, location.href).href).d }));
  assert.match(code, /^\d{4}$/); assert.match(ticket, /^[\w-]{22}$/); assert.ok(right, 'the QR code holds the ticket');
  const joined = p => p.waitForFunction(() => document.getElementById('connect').hidden && ws && ws.readyState === 1).then(() => p.evaluate(() => ws.via));
  const [a, c, d, e] = await Promise.all([
    (async () => { const v = await device(390, 780), p = await v.open('controller.html#' + ticket), via = await joined(p); await p.waitForTimeout(500); await p.goto(base + 'controller.html'); await joined(p); await v.cx.close(); return via; })(),
    (async () => { const v = await device(390, 780, true), p = await v.open('controller.html#' + ticket), via = await joined(p); await v.cx.close(); return via; })(),
    (async () => { const v = await device(390, 780), p = await v.open('controller.html#' + code), via = await joined(p); await v.cx.close(); return via; })(),
    (async () => { const v = await device(390, 780, true), p = await v.open('controller.html#' + code); await p.waitForFunction(() => /needs the QR code/.test(document.getElementById('note').textContent)); const kept = await p.evaluate(() => Object.keys(localStorage).filter(k => /tv$/.test(k)).length); await v.cx.close(); return kept; })(),
  ]);
  assert.equal(a, 'wifi', 'QR code, direct'); assert.equal(c, 'relay', 'QR code, no direct link'); assert.equal(d, 'wifi', 'digits, direct'); assert.equal(e, 0, 'digits, no direct link: nothing handed over');
  // Tinsel Time: faces saved on a phone reach the TV over the direct link, and never go through the relay
  if (game === 'tinsel-time') for (const blocked of [true, false]) {
    const v = await device(390, 780, blocked), p = await v.open('controller.html'); await p.evaluate(() => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 320; for (let i = 0; i < 4000; i++) { g.fillStyle = `hsl(${i * 77 % 360} 60% 50%)`; g.fillRect(i * 37 % 320, i * 91 % 320, 24, 24); } const img = c.toDataURL('image/jpeg', .8).split(',')[1]; localStorage.setItem('tt-c-faces', JSON.stringify(Array.from({ length: 12 }, (_, i) => ({ name: 'Face ' + i, img })))); localStorage.setItem('tt-c-facetag', 'x1'); localStorage.setItem('tt-c-me', JSON.stringify({ img, tag: 'm1' })); });
    await p.goto('about:blank'); await p.goto(base + 'controller.html#' + ticket); assert.equal(await joined(p), blocked ? 'relay' : 'wifi'); await p.waitForSelector('#menu [data-m="1"]');
    if (blocked) { for (let i = 0; i < 2; i++) await p.click('#menu [data-m="1"]'); await tv.waitForFunction(() => /Nice List/.test(document.getElementById('lobbyMenu').textContent)); await p.waitForTimeout(1500); assert.match(await p.textContent('#faces'), /need the TV/); assert.equal(await tv.evaluate(() => document.querySelectorAll('.face, .ball .me').length), 0, 'no faces through the relay'); }
    else { await tv.waitForFunction(() => document.querySelector('#lobbyWho .ball .me')?.naturalWidth === 320); const t = Date.now(); await p.waitForFunction(() => /12 faces are on the TV/.test(document.getElementById('faces').textContent)); await tv.waitForFunction(() => [...document.querySelectorAll('#lobbyWho .face img')].filter(i => i.naturalWidth === 320).length === 12); console.log(`   12 faces of ${await p.evaluate(() => Math.round(faces[0].img.length / 1000))} KB in ${Date.now() - t} ms`); } await v.cx.close();
  }
  // a made-up phone that knows the digits and speaks through the relay anyway gets no answer; the same with the ticket does
  const odd = await device(390, 780, true), p = await odd.open('controller.html');
  const spoke = words => p.evaluate(async ([words, file]) => {
    // link.js with its two rooms' code opened up, so this page can talk to the relay as it likes
    const src = (await (await fetch(file)).text()).replace(/\}\)\(\);\s*$/, 'window.__link = { room, relay }; })();'); const s = document.createElement('script'); s.textContent = src; document.body.append(s);
    const r = await __link.room(words), tag = 'abcdef' + Math.random().toString(36).slice(2, 10); let got = 0;
    const mail = __link.relay([r.name + '/' + tag], async (t, body) => { if (await r.open(body)) got++; });
    mail.whenUp(async l => mail.post(r.name + '/tv', await r.lock({ id: tag, try: tag, q: 1, m: 'H', hello: 1 }), l));
    await new Promise(done => setTimeout(done, 3000)); mail.close(); return got;
  }, [words, base + 'link.js']);
  const [no, yes] = [await spoke(code), await spoke(ticket)]; assert.equal(no, 0, 'digits through the relay are not answered'); assert.ok(yes > 0, 'the ticket through the relay is');
  assert.deepEqual(errors, []); await odd.cx.close(); await screen.cx.close(); console.log(`ok: ${game} (${Math.round((Date.now() - was) / 1000)} s)`);
}
const bad = [], queue = GAMES.slice(); // three at a time: more and the pages wait for the computer instead of for each other
await Promise.all([1, 2, 3].map(async () => { while (queue.length) { const g = queue.shift(); await test(g).catch(e => bad.push(`FAIL ${g}: ${e.stack}`)); } }));
await b.close(); if (bad.length) { console.log(bad.join('\n')); process.exit(1); } console.log('all pairing checks pass');
