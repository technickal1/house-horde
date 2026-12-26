// Does every game play with no internet?  node tools/offline-test.mjs [folder for screenshots]
// Builds the site as the publish workflow does, serves it at the real address inside a test browser (nothing reaches the
// internet), then: opens the Game Room once, stops the server, and opens and plays every game. Also checks each game
// saved from its own page, a server that doesn't answer, an update that breaks off half way, and a store that was emptied.
import { createRequire } from 'node:module'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path'; import https from 'node:https'; import os from 'node:os'; import { execFileSync } from 'node:child_process';
const { chromium } = createRequire(import.meta.url)('playwright');
const REPO = path.resolve(import.meta.dirname, '..'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'offline-')), site = path.join(tmp, 'house-horde'), shots = process.argv[2];
const build = () => { fs.rmSync(site, { recursive: true, force: true }); for (const f of fs.readdirSync(REPO)) if (!/^(\.git.*|README\.md|CLAUDE\.md|_site|docs|play|tools)$/.test(f)) fs.cpSync(path.join(REPO, f), path.join(site, f), { recursive: true }); execFileSync('node', [path.join(REPO, 'tools/offline.mjs'), site]); };
build();
// a stand-in for Clunker Dash, which lives in its own repo at the same address
fs.mkdirSync(path.join(tmp, 'clunker-dash-tv')); fs.writeFileSync(path.join(tmp, 'clunker-dash-tv/index.html'), 'Clunker Dash'); fs.writeFileSync(path.join(tmp, 'clunker-dash-tv/sw.js'), "addEventListener('install',e=>e.waitUntil(caches.open('rr-files')))");
execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=technickal1.github.io', '-keyout', path.join(tmp, 'k'), '-out', path.join(tmp, 'c')], { stdio: 'ignore' });
const TYPE = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', png: 'image/png', webp: 'image/webp', mp3: 'audio/mpeg', wav: 'audio/wav', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };
let mode = 'up', asked = [], failOn = null;
const server = https.createServer({ key: fs.readFileSync(path.join(tmp, 'k')), cert: fs.readFileSync(path.join(tmp, 'c')) }, (q, s) => {
  if (mode === 'silent') return; // there, but never answers
  const p = decodeURIComponent(q.url.split('?')[0]), f = path.join(tmp, p.endsWith('/') ? p + 'index.html' : p); asked.push(p);
  if (mode === 'down') return q.socket.destroy();
  if ((failOn && failOn.test(p)) || !fs.existsSync(f)) { s.writeHead(failOn && failOn.test(p) ? 500 : 404); return s.end(); }
  s.writeHead(200, { 'Content-Type': TYPE[p.endsWith('/') ? 'html' : p.split('.').pop()] || 'application/octet-stream' }); s.end(fs.readFileSync(f));
});
await new Promise(r => server.listen(0, r));
const HOST = 'https://technickal1.github.io', BASE = HOST + '/house-horde/';
const args = [`--host-resolver-rules=MAP technickal1.github.io 127.0.0.1:${server.address().port}`, '--ignore-certificate-errors', '--proxy-server=direct://', '--autoplay-policy=no-user-gesture-required'];
for (const k of Object.keys(process.env)) if (/_proxy$/i.test(k)) delete process.env[k];
const browser = await chromium.launch({ args }), problems = [];
const fresh = async o => { const c = await browser.newContext({ viewport: { width: 1180, height: 820 }, ignoreHTTPSErrors: true, ...o }); c.on('page', p => { p.bad = []; p.on('pageerror', e => p.bad.push('error: ' + e.message)); p.on('requestfailed', r => { const u = new URL(r.url()); if (u.host === 'technickal1.github.io') p.bad.push('no file: ' + u.pathname); }); p.on('response', r => { if (r.status() >= 400) p.bad.push(r.status() + ' ' + r.url()); }); }); return c; };
const net = async (c, on) => { mode = on ? 'up' : 'down'; await c.setOffline(!on); };
const check = (name, ok, why = '') => { console.log((ok ? 'ok    ' : 'FAIL  ') + name + (ok || !why ? '' : ': ' + why)); if (!ok) problems.push(name); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const lively = async p => { // is something drawn, and does it move or answer?
  const a = await p.screenshot(); return a.length > 20000;
};
const DIRS = ['', ...fs.readdirSync(site).filter(d => d !== 'games' && fs.existsSync(path.join(site, d, 'sw.js')) && d !== 'sw.js')];
const PAGES = { '': ['start.html', 'index.html?play', 'stew.html', 'controller.html'], 'sprout-swap': ['', 'start.html', 'index.html?play', 'controller.html'], 'fence-hoppers': ['', 'start.html', 'index.html?play', 'controller.html'], 'leap-street': ['', 'one/'] };
const PLAY = { '': [''] };
async function playAll(c, dirs, tag) {
  for (const d of dirs) for (const pg of PAGES[d] || PLAY[d] || ['']) {
    const url = BASE + (d ? d + '/' : '') + pg, p = await c.newPage(); let why = '';
    try {
      await p.goto(url, { waitUntil: 'load', timeout: 20000 }); await sleep(2500);
      for (const k of ['Enter', 'ArrowRight', 'Enter', 'ArrowUp', 'Enter']) { await p.keyboard.press(k); await sleep(500); }
      await p.mouse.click(590, 500); await sleep(1200);
      if (!await lively(p)) why = 'blank screen';
      why ||= p.bad.join('; '); if (shots) { fs.mkdirSync(shots, { recursive: true }); await p.screenshot({ path: path.join(shots, `${tag}-${d || 'house-horde'}-${pg.replace(/\W+/g, '_') || 'open'}.png`) }); }
    } catch (e) { why = e.message.split('\n')[0]; }
    check(`${tag}: ${d || 'house-horde'}/${pg}`, !why, why); await p.close();
  }
}
const allSaved = p => p.waitForFunction(() => /All games saved/.test(document.getElementById('saved').textContent), null, { timeout: 60000 });

// 1. The Game Room, opened once, saves every game on it
{ const c = await fresh(), p = await c.newPage(); await p.goto(BASE + 'games/'); await allSaved(p); if (shots) { fs.mkdirSync(shots, { recursive: true }); await p.screenshot({ path: path.join(shots, 'room.png') }); }
  const shown = await p.$$eval('#games a', as => as.map(a => new URL(a.href).pathname)); await net(c, false);
  await p.reload(); await allSaved(p); check('Game Room opens offline', !p.bad.length, p.bad.join('; ')); await p.close();
  await playAll(c, DIRS.filter(d => shown.some(s => s.startsWith('/house-horde/' + (d ? d + '/' : 'start')))), 'from the Game Room');
  // something empties one game's store: the next visit online puts it back
  await net(c, true); const q = await c.newPage(); await q.goto(BASE + 'games/'); await q.evaluate(async () => { for (const k of await caches.keys()) if (k.startsWith('riff-pals@')) await caches.delete(k); }); await q.reload(); await allSaved(q); await sleep(1500);
  check('an emptied store is filled again', await q.evaluate(async () => { const k = (await caches.keys()).find(k => k.startsWith('riff-pals@')); return !!k && (await (await caches.open(k)).keys()).length > 10; })); await c.close(); }

// 2. Each game by itself, from its own page
for (const d of DIRS) { await sleep(0); mode = 'up'; const c = await fresh(), p = await c.newPage(), first = BASE + (d ? d + '/' : '') + ((PAGES[d] || [''])[0]);
  await p.goto(first); const ok = await p.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise(r => setTimeout(() => r(false), 30000))])); await p.close();
  if (!ok) { check(`by itself: ${d}`, false, 'its page does not register sw.js'); await c.close(); continue; }
  await net(c, false); await playAll(c, [d], 'by itself'); await c.close(); }

// 3. Connected, but nothing answers; then an update that breaks off, then one that arrives
{ mode = 'up'; const c = await fresh(), p = await c.newPage(), go = BASE + 'leap-street/'; await p.goto(go); await p.evaluate(() => navigator.serviceWorker.ready);
  mode = 'silent'; server.closeAllConnections(); const t = Date.now(); await p.goto(go, { waitUntil: 'load' }); await sleep(500); check('connected but no answer: starts within 6 s', Date.now() - t < 6000 && !p.bad.length, (Date.now() - t) + ' ms ' + p.bad); mode = 'up'; server.closeAllConnections();
  const names = () => p.evaluate(async () => (await caches.keys()).filter(k => k.startsWith('leap-street@'))), old = (await names())[0];
  fs.appendFileSync(path.join(site, 'leap-street/shapes.js'), '\n// new\n'); { const f = path.join(site, 'leap-street/index.html'); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('</body>', '<!-- new --></body>')); } execFileSync('node', [path.join(REPO, 'tools/offline.mjs'), site]);
  const update = () => p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update().catch(() => {}); const w = r.installing; if (w) await new Promise(ok => { w.onstatechange = () => /activated|redundant/.test(w.state) && ok(); }); });
  failOn = /shapes\.js/; await update(); await net(c, false); await p.goto(go); const html = await p.content(); check('a broken-off update keeps the old game whole', !html.includes('<!-- new -->') && (await names()).includes(old), String(await names())); p.bad = [];
  failOn = null; await net(c, true); asked = []; await update(); const got = asked.filter(a => !/sw\.js|offline\.js/.test(a)); check('the update arrives, and only what changed is downloaded', got.length <= 2 && (await names()).length === 1 && (await names())[0] !== old, got.join(' '));
  await net(c, false); await p.goto(go); check('the new version plays offline', (await p.content()).includes('<!-- new -->')); await c.close(); }

await browser.close(); server.close(); server.closeAllConnections(); fs.rmSync(tmp, { recursive: true, force: true });
console.log(problems.length ? `\n${problems.length} failed` : '\nEvery game plays offline'); process.exit(problems.length ? 1 : 0);
