// Casting from the Game Room: a phone page picks a TV, opens every game on the Cast page, and becomes its controller or its
// remote. Cast itself is pretend (messages are handed over here) and so is the pairing relay; the pages are the real ones, at
// their real addresses, served from this folder, so nothing leaves this computer. Needs no server.
//   node tools/cast-room.mjs [game ...]     Clunker Dash needs the clunker-dash-tv repo next to this one, or is skipped.
// Pictures go to OUT (default /tmp/cast-room).
import { createRequire } from 'module'; import assert from 'assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const REPO = path.dirname(path.dirname(fileURLToPath(import.meta.url))), CLUNKER = path.join(REPO, '../clunker-dash-tv'), OUT = process.env.OUT || '/tmp/cast-room'; fs.mkdirSync(OUT, { recursive: true });
const SITE = 'https://technickal1.github.io/house-horde/', KEYS = { 'house-horde': 'hh', 'sprout-swap': 'ss', 'leap-street': 'ls', 'riff-pals': 'rp', 'fence-hoppers': 'fh', 'clunker-dash': 'cd', 'skewer-crew': 'sc', 'crosswalk-crew': 'cc', 'fire-truck-crew': 'ft', 'home-run-crew': 'hr', 'tinsel-time': 'tt', 'sew-many': 'sm' };
const only = process.argv.slice(2), errors = [], TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', woff2: 'font/woff2', mp3: 'audio/mpeg', json: 'application/json', webmanifest: 'application/json' };
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
// just enough of an MQTT broker, as in pair-test.mjs
const broker = (clients, deaf) => ws => {
  if (deaf && deaf()) return;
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
const CAF = `{ let hear; const c = { sendCustomMessage: (ns, to, d) => __toPhone(to, JSON.stringify(d)), addCustomMessageListener: (ns, f) => { hear = f; }, start() {} };
  window.__hear = (from, d) => hear({ senderId: from, data: d }); window.cast = { framework: { CastReceiverContext: { getInstance: () => c }, CastReceiverOptions: function () {}, system: { MessageType: { JSON: 1 } } } }; }`;
const SENDER = `{ let s = null, heard = [], told; const session = () => ({ addMessageListener: (ns, f) => heard.push(f), sendMessage: async (ns, d) => { __toTv(d); } });
  const set = x => told({ sessionState: x }), c = { setOptions() {}, addEventListener: (t, f) => { told = f; }, getCurrentSession: () => s, async requestSession() { s = session(); sessionStorage.cast = 1; set('SESSION_STARTED'); }, endCurrentSession() { s = null; heard = []; delete sessionStorage.cast; set('SESSION_ENDED'); } };
  window.__say = d => { for (const f of heard) f('', d); }; window.chrome = { cast: { AutoJoinPolicy: { ORIGIN_SCOPED: 1 } } };
  window.cast = { framework: { CastContext: { getInstance: () => c }, CastContextEventType: { SESSION_STATE_CHANGED: 1 }, SessionState: { SESSION_STARTED: 'SESSION_STARTED', SESSION_RESUMED: 'SESSION_RESUMED', SESSION_ENDED: 'SESSION_ENDED' } } };
  setTimeout(() => { __onGCastApiAvailable(true); if (sessionStorage.cast) { s = session(); set('SESSION_RESUMED'); } }, 50); }`;
/** A TV with the Cast page, and phones in the Game Room. */
async function room() {
  const clients = new Set(), phones = new Map(), r = { deaf: false }; let tv;
  const device = async o => {
    const cx = await b.newContext({ serviceWorkers: 'block', ...o }); cx.setDefaultTimeout(40000); await cx.routeWebSocket(/mqtt/, broker(clients, () => o.isMobile && r.deaf));
    await cx.route(/^https?:/, r => {
      const u = new URL(r.request().url()); if (/cast_receiver_framework/.test(u.pathname)) return r.fulfill({ contentType: TYPES.js, body: CAF }); if (/cast_sender/.test(u.pathname)) return r.fulfill({ contentType: TYPES.js, body: SENDER });
      const home = u.href.startsWith(SITE) ? [REPO, u.pathname.slice('/house-horde/'.length)] : u.hostname === 'tv.clunkerdash.com' ? [CLUNKER, u.pathname.slice(1)] : null;
      if (!home) { errors.push('asked for ' + u.href); return r.abort(); } let f = path.join(home[0], decodeURIComponent(home[1])); if (f.endsWith('/') || home[1] === '') f = path.join(f, 'index.html');
      return fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ contentType: TYPES[f.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: '' });
    });
    return cx;
  };
  const tc = await device({ viewport: { width: 1280, height: 720 } }); tv = await tc.newPage(); tv.on('pageerror', e => errors.push('tv: ' + e.stack));
  await tc.exposeFunction('__toPhone', (to, d) => { const p = phones.get(to); if (!p) throw new Error('gone'); p.evaluate(d => window.__say && __say(d), d).catch(() => {}); });
  await tv.goto(SITE + 'cast/');
  const phone = async (id, w = 390, h = 780) => {
    const cx = await device({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }), p = await cx.newPage(); p.on('pageerror', e => errors.push('phone: ' + e.stack)); phones.set(id, p);
    await cx.exposeFunction('__toTv', d => tv.evaluate(([id, d]) => __hear(id, d), [id, d])); await p.goto(SITE + 'games/'); await p.waitForSelector('#castTo:not([hidden])'); return p;
  };
  const game = () => tv.frames().find(f => f.parentFrame() === tv.mainFrame()), shot = (p, n) => p.screenshot({ path: `${OUT}/${n}.png` });
  return Object.assign(r, { tv, phone, game, shot, end: async () => { await tc.close(); for (const p of phones.values()) await p.context().close(); } });
}
const fits = async (p, what) => assert.deepEqual(await p.evaluate(() => { const out = []; for (const e of document.querySelectorAll('button,h1 span,#tvSay,#playName,nav a b')) { const r = e.getBoundingClientRect(); if (!r.width || e.closest('nav') && document.getElementById('play').hidden === false) continue; if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || e.scrollWidth > e.clientWidth + 2 && e.clientWidth || parseFloat(getComputedStyle(e).fontSize) < 15.9) out.push(`${e.id || e.textContent} ${getComputedStyle(e).fontSize}`); } return out; }), [], what);
const joined = p => p.waitForFunction(() => { const f = document.querySelector('#play iframe'); return !!f; }).then(async () => {
  const f = await (await p.$('#play iframe')).contentFrame(); await f.waitForFunction(() => typeof ws !== 'undefined' && ws && ws.readyState === 1 && ![...document.querySelectorAll('#find')].some(e => e.offsetWidth)); return f;
});
const tap = (p, g) => p.click(`[data-k="${KEYS[g]}"]`);

/** Opens these games one after the other from one phone. */
async function play(list) {
  const r = await room(), p = await r.phone('a'); await p.click('#castTo'); await r.tv.waitForFunction(() => document.getElementById('game').src.includes('/games/'));
  for (const g of list) {
    const t = Date.now(); await tap(p, g);
    if (g === 'leap-street' || g === 'sew-many') { await p.waitForSelector('#pad:not([hidden])'); await p.waitForTimeout(700); await remote(r, p, g); }
    else { await p.waitForSelector('#play:not([hidden])'); await joined(p); }
    await fits(p, g); await p.waitForTimeout(1500); await r.shot(r.tv, g + '-tv'); await r.shot(p, g + '-phone'); console.log(`   ${g}: ${((Date.now() - t) / 1000).toFixed(1)} s`);
    await p.click('#toList'); await p.waitForSelector('#play', { state: 'hidden' }); assert.match(await p.textContent('#tvSay'), /^On the TV: /);
  }
  await r.end();
}
async function remote(r, p, g) { // the remote's presses reach the game
  await r.game().evaluate(() => { window.__keys = []; const was = onRemoteKey; window.onRemoteKey = (n, k, d) => { __keys.push(k + (d ? '+' : '-')); was(n, k, d); }; });
  await p.click('#pad [data-k="ArrowRight"]'); await p.click('#pad [data-k="Enter"]'); await p.waitForTimeout(300);
  assert.deepEqual(await r.game().evaluate(() => __keys), ['ArrowRight+', 'ArrowRight-', 'Enter+', 'Enter-'], g);
}
async function rules() { // what the Cast page takes and refuses, a second phone, the phone's Back, coming back, stopping
  const r = await room(), p = await r.phone('a'), say = d => r.tv.evaluate(d => __hear('a', d), d), src = () => r.tv.evaluate(() => document.getElementById('game').src);
  await fits(p, 'before casting'); await r.shot(p, '0-before'); await p.click('#castTo'); await r.tv.waitForFunction(() => document.getElementById('game').src.includes('/games/index.html?cast')); await p.waitForTimeout(900); await r.shot(r.tv, '1-list-tv'); await r.shot(p, '1-list-phone'); await fits(p, 'casting');
  assert.equal(await r.game().evaluate(() => document.getElementById('castTo').hidden && document.getElementById('onTv').hidden), true, 'the TV shows no cast button');
  for (const d of [{ do: 'open', game: 'https://example.com/' }, { do: 'open', game: 'constructor' }, { do: 'open' }, { do: 'key', key: 'x', down: true }, { do: 'back' }, {}]) await say({ want: 'room', ...d }); assert.match(await src(), /games\/index\.html\?cast$/);
  await tap(p, 'crosswalk-crew'); await joined(p); const q = await r.phone('b', 740, 360); await q.click('#castTo'); await q.waitForSelector('#tvPlay:not([hidden])'); assert.match(await src(), /crosswalk/, 'a second phone changes nothing by casting'); await q.click('#tvPlay'); await joined(q); await fits(q, 'sideways'); await r.shot(q, '2-sideways');
  await q.click('#swap'); await q.waitForSelector('#pad:not([hidden])'); await fits(q, 'sideways remote'); await r.shot(q, '2-sideways-remote'); await remote(r, q, 'crosswalk-crew'); await q.click('#toList'); await q.waitForSelector('#play', { state: 'hidden' });
  await r.shot(q, '2-sideways-list'); await fits(q, 'sideways list'); await tap(q, 'tinsel-time'); await joined(q); await p.waitForFunction(() => /tinsel/.test(document.querySelector('#play iframe').src)); await joined(p); // the first phone follows
  await p.goBack(); await p.waitForSelector('#play', { state: 'hidden' }); assert.match(p.url(), /games\/$/, 'the phone’s Back leads to the list');
  await p.reload(); await p.waitForSelector('#tvPlay:not([hidden])'); assert.match(await p.textContent('#tvSay'), /Tinsel Time/, 'a phone that comes back sees what is on');
  await r.tv.evaluate(() => { document.getElementById('game').contentWindow.location.href = '../games/'; }); await q.waitForSelector('#play', { state: 'hidden' }); assert.match(await q.textContent('#tvSay'), /Tap a game/, 'a game that is left leads to the list');
  await p.click('#tvStop'); await p.waitForSelector('#castTo:not([hidden])'); await r.end();
}
async function late() { // the phone's first try reaches nobody, as with a slow TV: it tries again by itself
  const r = await room(), p = await r.phone('a'); await p.click('#castTo'); r.deaf = true; await tap(p, 'riff-pals'); await p.waitForSelector('#play iframe'); await p.waitForTimeout(3000); r.deaf = false; await joined(p); await r.end();
}
const groups = [['house-horde', 'sprout-swap', 'leap-street'], ['riff-pals', 'fence-hoppers', 'skewer-crew'], ['fire-truck-crew', 'home-run-crew', 'sew-many'], ['crosswalk-crew', 'tinsel-time', 'clunker-dash']];
if (!fs.existsSync(CLUNKER)) { groups[3].pop(); console.log('SKIPPED clunker-dash: its repo is not here'); }
const jobs = only.length ? (only[0] === 'rules' ? [['rules', rules], ['late', late]] : [[only.join(' '), () => play(only)]]) : [['rules', rules], ['late', late], ...groups.map(g => [g.join(', '), () => play(g)])];
await Promise.all(jobs.map(async ([n, f]) => { try { await f(); console.log('ok ' + n); } catch (e) { process.exitCode = 1; console.log(`FAIL ${n}: ${e.stack}`); } }));
if (errors.length) { process.exitCode = 1; console.log('FAIL errors on the pages:\n' + [...new Set(errors)].join('\n')); } if (!process.exitCode) console.log('all casting checks pass'); await b.close();
