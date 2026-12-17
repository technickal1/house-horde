// Draws the Riff Pals app icons from the game's own paper art: riff-pals/icons/icon-512.png and icon-192.png.
// Serve the repo first:  python3 -m http.server 8765   then:  node tools/riff-icons.mjs [http://localhost:8765/]
import { createRequire } from 'module';
import { writeFileSync, mkdirSync } from 'fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = (process.argv[2] || 'http://localhost:8765/') + 'riff-pals/';
const b = await chromium.launch();
const p = await b.newPage();
await p.goto(BASE + 'index.html');
await p.waitForFunction(() => window.RPArt);
mkdirSync(new URL('../riff-pals/icons/', import.meta.url), { recursive: true });
for (const n of [512, 192]) {
  const data = await p.evaluate(n => {
    const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), A = window.RPArt;
    const cols = ['#ffcf6b', '#ff9f7a', '#7fd6b5', '#8fb8ff', '#c7a6ff'];
    cols.forEach((col, i) => { x.fillStyle = col; x.fillRect(i * n / 5, 0, n / 5 + 1, n); x.fillStyle = A.INK; x.fillRect(i * n / 5, 0, Math.max(2, n / 160), n); });
    const f = A.character('frog', 'sing', n * 0.8);
    x.drawImage(f, n * 0.5 - f.width / 2, n * 0.98 - f.footY);
    [[0, 0.2, 0.2], [1, 0.5, 0.1], [2, 0.8, 0.2]].forEach(([s, cx, cy]) => { const im = A.shape(s, n * 0.2); x.drawImage(im, n * cx - im.width / 2, n * cy - im.height / 2 + n * 0.05); });
    return c.toDataURL('image/png');
  }, n);
  writeFileSync(new URL(`../riff-pals/icons/icon-${n}.png`, import.meta.url), Buffer.from(data.split(',')[1], 'base64'));
}
await b.close();
console.log('icons written');
