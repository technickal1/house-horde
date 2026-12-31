// Opens every game at TV, phone and tablet size, starts it, and measures what a person would see.
// node tools/check-screens.mjs [game ...]     (tools/check.mjs runs this with everything else)
// Fails on: a page error, a file that is missing, anything loaded from another site, a page that scrolls or is wider than
// its screen, a blank screen, or a number that got worse than its limit in tools/targets.json.
// Measured: the smallest words on the page, words too close to a TV's edge, and how many drawing commands one picture takes. Words that a game paints
// inside its canvas can't be measured; look at the pictures for those. A computer can't tell how fast a TV will be.
// Add --small to list every word on the page under the goal, and where it is.
// Pictures go to OUT (default /tmp/check). Run with --numbers to print only the numbers, for setting new limits.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
const { chromium } = createRequire(import.meta.url)('playwright');
const REPO = path.resolve(import.meta.dirname, '..'), OUT = process.env.OUT || '/tmp/check', LIMITS = JSON.parse(fs.readFileSync(path.join(REPO, 'tools/targets.json'), 'utf8')).screens;
const args = process.argv.slice(2), numbers = args.includes('--numbers'), small = args.includes('--small'), want = args.filter(a => !a.startsWith('--'));

const SIZES = {
  tv: { viewport: { width: 1280, height: 720 } },
  phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  sideways: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
  tablet: { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true },
};
const ALL = Object.keys(SIZES), HAND = ['phone', 'sideways', 'tablet'];
// [page, sizes, how a game starts: true = press OK, or the button to click]
const PAGES = {
  'house-horde': [['start.html', ALL], ['index.html?play#tv', ['tv'], true], ['index.html?play', HAND, true], ['controller.html', ['phone']]],
  'sprout-swap': [['sprout-swap/start.html', HAND], ['sprout-swap/index.html?tv', ['tv'], true], ['sprout-swap/index.html?play', HAND, true], ['sprout-swap/controller.html', ['phone']]],
  'fence-hoppers': [['fence-hoppers/start.html', HAND], ['fence-hoppers/index.html?tv', ['tv'], true], ['fence-hoppers/index.html?play', HAND, true], ['fence-hoppers/controller.html', ['phone']]],
  'leap-street': [['leap-street/index.html?tv', ['tv'], true], ['leap-street/', HAND, true], ['leap-street/one/', ALL, true]],
  'riff-pals': [['riff-pals/index.html?tv', ['tv'], true], ['riff-pals/', HAND, true]],
  'skewer-crew': [['skewer-crew/index.html?tv', ['tv'], '#go'], ['skewer-crew/', HAND, '#go'], ['skewer-crew/controller.html', ['phone', 'sideways']]],
  'crosswalk-crew': [['crosswalk-crew/index.html?tv', ['tv'], true], ['crosswalk-crew/', HAND, true], ['crosswalk-crew/controller.html', ['phone']]],
  'fire-truck-crew': [['fire-truck-crew/index.html?tv', ['tv'], true], ['fire-truck-crew/', HAND, true], ['fire-truck-crew/controller.html', ['phone']]],
  'home-run-crew': [['home-run-crew/index.html?tv', ['tv'], true], ['home-run-crew/', HAND, true], ['home-run-crew/controller.html', ['phone']]],
  'tinsel-time': [['tinsel-time/start.html', ALL], ['tinsel-time/photos.html', HAND], ['tinsel-time/index.html', ['tv'], true], ['tinsel-time/controller.html', ['phone', 'sideways']]],
  'sew-many': [['sew-many/index.html?tv', ['tv'], true], ['sew-many/', HAND, true]],
  games: [['games/', ALL]],
};
for (const w of want) if (!PAGES[w]) { console.log(`No game called ${w}. Known: ${Object.keys(PAGES).join(', ')}`); process.exit(2); }

const TYPE = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', png: 'image/png', webp: 'image/webp', mp3: 'audio/mpeg', wav: 'audio/wav', woff2: 'font/woff2', glb: 'model/gltf-binary', webmanifest: 'application/manifest+json' };
const server = http.createServer((q, s) => {
  let f = path.join(REPO, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!f.startsWith(REPO) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); s.end(fs.readFileSync(f));
});
await new Promise(r => server.listen(0, '127.0.0.1', r)); const BASE = `http://localhost:${server.address().port}/`;

// Counts drawing commands between one animation frame and the next.
const counter = () => {
  let n = 0; const frames = window.__frames = [];
  const wrap = (P, names) => { if (P) for (const k of names) { const f = P[k]; if (f) P[k] = function (...a) { n++; return f.apply(this, a); }; } };
  for (const G of ['WebGLRenderingContext', 'WebGL2RenderingContext']) wrap(window[G]?.prototype, ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']);
  wrap(CanvasRenderingContext2D.prototype, ['drawImage', 'fill', 'stroke', 'fillRect', 'strokeRect', 'fillText', 'strokeText']);
  const raf = window.requestAnimationFrame.bind(window); const tick = () => { if (n) frames.push(n); n = 0; raf(tick); }; raf(tick);
};
const measure = p => p.evaluate(() => {
  const seen = e => { for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x); if (c.visibility === 'hidden' || c.display === 'none' || +c.opacity < 0.1) return false; } return true; };
  const words = [], edge = new Set(), w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t; (t = w.nextNode());) {
    const e = t.parentElement, text = t.data.trim(); if (!text || /^(SCRIPT|STYLE|NOSCRIPT|TITLE)$/i.test(e.tagName) || !/[\p{L}\p{N}]/u.test(text) || !seen(e)) continue;
    const r = document.createRange(); r.selectNodeContents(t); const b = r.getBoundingClientRect(); if (b.width < 2 || b.height < 2 || b.right < 0 || b.bottom < 0 || b.left > innerWidth || b.top > innerHeight) continue;
    // a page or card that is shrunk to fit draws its words smaller than their style says
    if (b.left < innerWidth * 0.05 - 1 || b.right > innerWidth * 0.95 + 1 || b.top < innerHeight * 0.05 - 1 || b.bottom > innerHeight * 0.95 + 1) edge.add(text.slice(0, 24));
    let o = e instanceof HTMLElement && e.offsetWidth ? e.getBoundingClientRect().width / e.offsetWidth : 1; if (Math.abs(o - 1) < 0.02) o = 1; // offsetWidth is a whole number, so a hair off is only rounding
    words.push([Math.round(parseFloat(getComputedStyle(e).fontSize) * o * 10) / 10, text.slice(0, 30), `${e.tagName.toLowerCase()}${e.id && '#' + e.id}${typeof e.className === 'string' && e.className && '.' + e.className.trim().replace(/ +/g, '.')} in ${e.parentElement?.id || e.parentElement?.className || e.parentElement?.tagName}`]);
  }
  words.sort((a, b) => a[0] - b[0]);
  const d = document.scrollingElement, can = (s) => !/hidden|clip/.test(s), root = getComputedStyle(document.documentElement), body = getComputedStyle(document.body);
  const over = [d.scrollWidth - innerWidth, d.scrollHeight - innerHeight], f = window.__frames.slice(-40).sort((a, b) => a - b);
  return { words, edge: [...edge], over, slides: [over[0] > 1 && can(root.overflowX) && can(body.overflowX), over[1] > 1 && can(root.overflowY) && can(body.overflowY)], draws: f.length ? f[f.length >> 2] : 0 }; // a low frame, not the middle one: a busy computer shows few frames, and some also load pictures
});

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), bad = [], got = {}, jobs = [];
for (const [game, pages] of Object.entries(PAGES)) if (!want.length || want.includes(game)) for (const [url, sizes, plays] of pages) for (const size of sizes) jobs.push({ game, url, size, plays });
fs.mkdirSync(OUT, { recursive: true });

async function look({ game, url, size, plays }) {
  const c = await browser.newContext({ ...SIZES[size], deviceScaleFactor: 1, serviceWorkers: 'block' }), p = await c.newPage(), errs = new Set(), who = `${url} ${size}`;
  p.on('pageerror', e => errs.add('error: ' + e.message)); p.on('response', r => { if (r.status() >= 400) errs.add('missing file: ' + new URL(r.url()).pathname); });
  await c.route(u => !u.href.startsWith(BASE) && /^https?:$/.test(u.protocol), r => { errs.add('asks another site: ' + r.request().url()); return r.abort(); });
  await c.route('https://www.gstatic.com/cv/js/sender/**', r => r.abort()); // the Cast button's script can only come from Google; the page works without it
  await c.routeWebSocket(/.*/, () => {}); // the phone pairing service: never answers here
  await p.addInitScript(counter);
  const name = who.replace(/\W+/g, '-'), mine = { text: null, draws: 0, edge: [] };
  const tiny = new Set(), step = async tag => {
    // count only settled frames: the first ones also bake pictures that are kept
    await p.evaluate(() => { window.__frames.length = 0; }); await p.waitForFunction(() => window.__frames.length >= 8, null, { timeout: 2500 }).catch(() => {});
    const m = await measure(p), pic = await p.screenshot({ path: path.join(OUT, `${name}-${tag}.png`) });
    for (const [px, text, at] of m.words) if (px < LIMITS.goal[size === 'tv' ? 'tv' : 'hand']) tiny.add(`       ${px} px "${text}" (${at}, ${tag})`);
    if (pic.length < 6000) errs.add(`blank screen (${tag})`); if (m.slides[0]) errs.add(`${m.over[0]} px wider than the screen (${tag})`); if (m.slides[1]) errs.add(`scrolls by ${m.over[1]} px (${tag})`);
    if (m.words.length && (!mine.text || m.words[0][0] < mine.text[0])) mine.text = m.words[0]; mine.draws = Math.max(mine.draws, m.draws); if (size === 'tv') mine.edge.push(...m.edge);
  };
  try {
    await p.goto(BASE + url, { waitUntil: 'load', timeout: 30000 }); if (url.endsWith('#tv')) await p.addStyleTag({ path: path.join(REPO, 'cast/tv.css') }); await p.waitForTimeout(2000); await step('open'); // (the TV app and Cast lay House Horde out with this)
    if (plays) { if (typeof plays === 'string') await p.click(plays); else for (let i = 0; i < 3; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(900); } await p.waitForTimeout(1500); await step('play'); }
  } catch (e) { errs.add(e.message.split('\n')[0]); }
  await c.close();
  const g = got[game] ||= {}, k = size === 'tv' ? 'tv' : 'hand', s = g[k] ||= { text: null, draws: 0, edge: new Set() }; for (const e of mine.edge) s.edge.add(e);
  if (mine.text && (!s.text || mine.text[0] < s.text[0])) s.text = [mine.text[0], mine.text[1], who]; s.draws = Math.max(s.draws, mine.draws);
  if (!numbers) console.log(`${errs.size ? 'FAIL' : 'ok  '} ${who}${errs.size ? ': ' + [...errs].join('; ') : ''}`); if (small && tiny.size) console.log(`small ${who}\n${[...tiny].join('\n')}`); for (const e of errs) bad.push(`${who}: ${e}`);
}
await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await look(jobs.shift()); }));

console.log('\nsmallest words on the page, and drawing commands in one picture (limit in brackets)');
for (const [game, g] of Object.entries(got)) for (const [k, s] of Object.entries(g)) {
  const L = LIMITS[game]?.[k] || {}, small = s.text && L.text && s.text[0] < L.text - 0.05, heavy = L.draws && s.draws > L.draws, goal = LIMITS.goal[k];
  console.log(`${small || heavy ? 'FAIL' : 'ok  '} ${game.padEnd(16)} ${k.padEnd(4)} ${s.text ? `${s.text[0]} px (${L.text ?? '-'}) "${s.text[1]}" on ${s.text[2]}${s.text[0] < goal ? `, goal ${goal}` : ''}` : 'no words on the page'}; ${s.draws} draws (${L.draws ?? '-'})${s.edge.size ? `; ${s.edge.size} words in the outer 5% of the TV: ${[...s.edge].slice(0, 3).join(', ')}` : ''}`);
  if (small) bad.push(`${game} ${k}: words got smaller`); if (heavy) bad.push(`${game} ${k}: more drawing than its limit`);
}
await browser.close(); server.close(); server.closeAllConnections();
console.log(bad.length ? `\n${bad.length} problems` : '\nall screens fine', `(pictures in ${OUT})`); process.exit(bad.length && !numbers ? 1 : 0);
