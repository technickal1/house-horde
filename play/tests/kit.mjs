// Opens a store app's pages the way GameActivity does, in Chromium on a computer: the same made-up address, the same
// window.thsApp, and the app's real PhoneServer.java running in plain Java. It is not Android: screens, remotes,
// Wi-Fi and speed still need a device.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

export const { chromium } = createRequire(import.meta.url)('playwright');
export const PLAY = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const { origin, games, apps } = JSON.parse(fs.readFileSync(path.join(PLAY, 'apps.json'), 'utf8'));
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', txt: 'text/plain', woff2: 'font/woff2', png: 'image/png', webp: 'image/webp', mp3: 'audio/mpeg', wav: 'audio/wav', glb: 'model/gltf-binary' };
const CLASSES = path.join(PLAY, 'build/.desk-' + process.pid);

export function compile() { // its own copy, so several tests can run at once
  process.on('exit', () => fs.rmSync(CLASSES, { recursive: true, force: true }));
  fs.mkdirSync(CLASSES, { recursive: true });
  const src = path.join(PLAY, 'android/app/src/main/java/app/thehenrystory'), stubs = path.join(PLAY, 'tests/stubs');
  execFileSync('javac', ['-d', CLASSES, path.join(src, 'PhoneServer.java'), path.join(src, 'Files.java'), ...['android/content/res/AssetManager', 'android/util/Log', 'android/util/Base64', 'app/thehenrystory/Desk'].map(f => path.join(stubs, f + '.java'))], { stdio: ['ignore', 'ignore', 'inherit'] });
}

/** A device with one store app on it. o: { tv, w, h, touch } */
export async function device(browser, app, o = {}) {
  const env = { ...process.env, JAVA_TOOL_OPTIONS: '', _JAVA_OPTIONS: '' }, root = path.join(PLAY, 'build', app), d = { errors: [], outside: [], missing: [], left: 0, base: '' };
  const cx = await browser.newContext({ viewport: { width: o.w || 1280, height: o.h || 720 }, deviceScaleFactor: o.dpr || 1, hasTouch: !o.tv, isMobile: !o.tv && !!o.touch });
  const p = d.page = await cx.newPage(); d.cx = cx;
  const desk = spawn('java', ['-XX:TieredStopAtLevel=1', '-cp', CLASSES, 'app.thehenrystory.Desk', root], { stdio: ['pipe', 'pipe', 'inherit'], env });
  d.tell = (...a) => desk.stdin.write(a.join('\t') + '\n');
  readline.createInterface({ input: desk.stdout }).on('line', l => {
    const [what, n, ...t] = l.split('\t');
    if (what === 'base') { d.base = n; p.evaluate(b => { window.__base = b; }, n).catch(() => {}); }
    else p.evaluate(([w, n, t]) => window.thsPhones && thsPhones[w](n, t), [what, +n, t.join('\t')]).catch(() => {});
  });
  await cx.exposeFunction('__tell', (...a) => d.tell(...a));
  await cx.exposeFunction('__leave', () => { d.left++; });
  await cx.addInitScript(([tv, ratio]) => {
    window.__base = '';
    window.thsApp = { tv: () => tv, ratio: () => ratio, base: () => window.__base, host: (...a) => __tell('host', ...a), send: (n, t) => __tell('send', n, t), drop: n => __tell('drop', n), closePhones: () => { window.__base = ''; __tell('end'); }, leave: () => __leave() };
  }, [!!o.tv, (o.w || 1280) / 1280]);
  await cx.addInitScript(() => { const A = window.AudioContext; window.__hints = []; window.AudioContext = class extends A { constructor(o) { super(o); __hints.push(o?.latencyHint); } }; }); // what each game asks of the sound
  await cx.route(u => /^(https?|wss?):/.test(u.protocol), r => {
    const u = r.request().url();
    if (!u.startsWith(origin)) { d.outside.push(u); return r.abort(); }
    let f = decodeURIComponent(new URL(u).pathname).slice(1); if (!f || f.endsWith('/')) f += 'index.html';
    const at = path.join(root, f);
    if (!fs.existsSync(at)) { d.missing.push(f); return r.fulfill({ status: 404, body: '' }); }
    return r.fulfill({ body: fs.readFileSync(at), contentType: TYPES[f.split('.').pop()] || 'application/octet-stream' });
  });
  p.on('pageerror', e => d.errors.push(e.message)); p.on('console', m => { if (m.type() === 'error') d.errors.push(m.text()); });
  d.open = f => p.goto(origin + f + (o.tv ? '?tv#tv' : '?play'));
  d.key = async (k, player = 1) => { await p.evaluate(([n, k]) => thsKey(n, k, true), [player, k]); await p.waitForTimeout(80); await p.evaluate(([n, k]) => thsKey(n, k, false), [player, k]); };
  d.back = () => p.evaluate(() => !!thsBack());
  d.close = async () => { await cx.close(); desk.stdin.end(); };
  return d;
}

/** A phone on the same Wi-Fi that opens an address in its browser. */
export async function phone(browser, url) {
  const cx = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const page = await cx.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url); return { page, errors, cx };
}

export const launch = () => chromium.launch({ args: ['--host-resolver-rules=MAP 10.9.9.9 127.0.0.1', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
