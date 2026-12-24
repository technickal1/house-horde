// Fence Hoppers link test: a TV page and a phone page pair for real through link.js (code, encryption, WebRTC), with a
// pretend message relay in the middle so nothing leaves this computer. Then the phone plays, drops out and comes back.
// Serve the repo first:  python3 -m http.server 8765   then:  node tools/fence-link.mjs [relay]
// Plain, the two talk straight to each other, as on home Wi-Fi. With 'relay' the direct way is blocked, so it checks the fallback.
import { createRequire } from 'module'; import assert from 'assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = 'http://localhost:8765/fence-hoppers/', errors = [], clients = new Set();
const b = await chromium.launch(process.argv[2] === 'relay' ? { args: ['--disable-features=WebRtcHideLocalIpsWithMdns'] } : {});
// just enough of an MQTT broker: connect, subscribe, publish, ping
function broker(ws) {
  const me = { ws, topics: [] }; clients.add(me); let buf = Buffer.alloc(0); const say = (...x) => ws.send(Buffer.from(x));
  ws.onMessage(m => {
    buf = Buffer.concat([buf, Buffer.isBuffer(m) ? m : Buffer.from(m)]);
    for (;;) {
      if (buf.length < 2) return; let n = 0, k = 1, mul = 1, c; do { c = buf[k++]; n += (c & 127) * mul; mul *= 128; } while (c & 128 && k < buf.length); if (buf.length < k + n) return;
      const kind = buf[0] >> 4, body = buf.subarray(k, k + n), whole = Buffer.from(buf.subarray(0, k + n)); buf = buf.subarray(k + n);
      if (kind === 1) say(0x20, 2, 0, 0); else if (kind === 12) say(0xd0, 0);
      else if (kind === 8) { let i = 2, q = 0; while (i < body.length) { const l = body.readUInt16BE(i); me.topics.push(body.subarray(i + 2, i + 2 + l).toString()); i += 3 + l; q++; } ws.send(Buffer.from([0x90, 2 + q, body[0], body[1], ...Array(q).fill(0)])); }
      else if (kind === 3) { const t = body.subarray(2, 2 + body.readUInt16BE(0)).toString(); for (const o of clients) if (o.topics.includes(t)) o.ws.send(whole); }
    }
  });
  ws.onClose(() => clients.delete(me));
}
const open = async (url, w, h, who) => { const cx = await b.newContext({ viewport: { width: w, height: h } }); cx.setDefaultTimeout(15000); await cx.routeWebSocket(/mqtt/, broker); const p = await cx.newPage(); p.on('pageerror', e => errors.push(who + ': ' + e.message)); await p.goto(BASE + url); return p; };
const tv = await open('index.html?tv&seed=4#lo', 960, 540, 'tv'); await tv.waitForSelector('#join:not([hidden])'); const code = await tv.textContent('#joinCode'); assert.match(code, /^\d{4}$/);
const t0 = Date.now(), phone = await open('controller.html#' + await tv.evaluate(() => hhTicket), 390, 780, 'phone'); await phone.waitForSelector('#who:not([hidden])'); console.log(`paired in ${Date.now() - t0} ms, over ${await phone.evaluate('ws.via')}, ${await phone.evaluate('ws.tvAt')}`);
await phone.click('.mem[data-f="3"]'); await phone.click('#whoDone'); await tv.waitForFunction(() => fhDebug.seats[1].m === 3);
await phone.click('.m.go'); await tv.waitForFunction(() => fhDebug.mode === 'play'); await phone.waitForSelector('#swipe:not([hidden])');
// how long from the finger to the runner
const r = await phone.locator('#swipe').boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2, lags = [];
for (let i = 0; i < 6; i++) {
  await tv.evaluate(() => { const R = fhDebug.run; R.obs.length = 0; R.gap = 100; window.__at = 0; if (!window.__own) { window.__own = R.input; } R.input = function (id, a) { window.__at = Date.now(); return window.__own.call(this, id, a); }; });
  await phone.evaluate(() => addEventListener('pointermove', () => { window.__sent = window.__sent || Date.now(); }, true)); await phone.evaluate(() => { window.__sent = 0; });
  await phone.mouse.move(x, y); await phone.evaluate(() => { window.__sent = 0; }); await phone.mouse.down(); await phone.mouse.move(x + (i % 2 ? -70 : 70), y); await phone.mouse.up(); await tv.waitForFunction(() => window.__at > 0); lags.push(await tv.evaluate(() => window.__at) - await phone.evaluate(() => window.__sent)); await phone.waitForTimeout(160);
}
console.log('finger to runner, ms:', lags.join(' '));
// the phone's page reloads mid-run: it finds the TV again by itself with the long secret
await phone.goto(BASE + 'controller.html'); await phone.waitForSelector('#swipe:not([hidden]), #menu:not([hidden])'); await phone.waitForFunction(() => window.fhPad.shown && window.fhPad.shown.player); assert.ok(await tv.evaluate(() => fhDebug.seats.length <= 2)); console.log('came back by itself');
assert.deepEqual(errors, []); console.log('ok: link test passed'); await b.close();
