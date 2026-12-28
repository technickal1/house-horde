// Opens Leap Street with its insides in reach (window.__leap), for the tests in tools/leap-*.mjs. The game itself carries nothing for this: the lines are added on the way.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(import.meta.dirname, '../leap-street'), TYPE = { js: 'text/javascript', html: 'text/html', png: 'image/png', mp3: 'audio/mpeg' };
const HOOK = `
window.__leap = { rows, scene, camera, step(dt = 1 / 60) { update(dt); }, draw() { renderer.render(scene, camera); }, act, makeRow, dropRow, get P() { return P; }, get state() { return state; }, get score() { return score; },
  get scroll() { return scrollRow; }, set scroll(v) { scrollRow = v; }, kill: die, lay(i, type) { const r = rows.get(i); dropRow(r); plan = [type]; return makeRow(i); }, start() { reset(); state = 'play'; } };
`;
/** clock: 'hand' (the test moves time) or 'real'. saves go into this browser's storage before the page starts. */
export async function open({ clock = 'hand', url = 'index.html', saves = {}, size = [1280, 720], ...more } = {}) {
  const server = http.createServer((q, a) => {
    let f = path.join(ROOT, q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) { a.statusCode = 404; return a.end(); }
    let d = fs.readFileSync(f); if (f === path.join(ROOT, 'game.js')) d += HOOK; a.setHeader('content-type', TYPE[f.split('.').pop()] || 'application/octet-stream'); a.end(d);
  });
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, ...more }), page = await ctx.newPage(), errors = [], at = `http://localhost:${server.address().port}/`;
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(([hand, saves]) => { if (hand) window.requestAnimationFrame = () => 0; if (sessionStorage.getItem('set')) return; sessionStorage.setItem('set', 1); for (const k in saves) localStorage.setItem(k, saves[k]); }, [clock === 'hand', saves]);
  await page.goto(at + url); await page.waitForFunction(() => window.__leap || window.__one);
  return { page, errors, at, close: async () => { await browser.close(); server.close(); } };
}
