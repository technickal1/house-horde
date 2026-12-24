// Draws the Home Run Crew icons from the rendered art:  node tools/homerun-icons.mjs
import { createRequire } from 'module'; import { readFileSync } from 'fs'; const { chromium } = createRequire(import.meta.url)('playwright');
const at = f => new URL('../home-run-crew/' + f, import.meta.url), url = (f, t) => `data:${t};base64,${readFileSync(at(f)).toString('base64')}`, SPOTS = JSON.parse(/SPOTS = (\{.*?\});/.exec(readFileSync(at('art/sprites.js'), 'utf8'))[1]);
const b = await chromium.launch();
for (const size of [192, 512]) {
  const p = await b.newPage({ viewport: { width: size, height: size } }); await p.setContent(`<body style="margin:0"><canvas id="c" width="${size}" height="${size}" style="display:block"></canvas>`);
  await p.evaluate(async ({ size, sheet, SPOTS }) => {
    const i = new Image(); i.src = sheet; await i.decode(); const g = document.getElementById('c').getContext('2d'), k = size / 512, put = (n, x, y, h) => { const [a, b, w, t] = SPOTS[n]; g.drawImage(i, a, b, w, t, x * k - w / t * h * k / 2, y * k - h * k / 2, w / t * h * k, h * k); };
    g.imageSmoothingQuality = 'high'; g.fillStyle = '#6fae62'; g.fillRect(0, 0, size, size); g.fillStyle = '#e0bb95'; g.beginPath(); g.ellipse(256 * k, 420 * k, 210 * k, 70 * k, 0, 0, 7); g.fill(); put('bat0-0', 236, 262, 330); put('ball', 372, 318, 130);
  }, { size, sheet: url('art/crew.webp', 'image/webp'), SPOTS });
  await p.screenshot({ path: at(`icons/icon-${size}.png`).pathname });
}
await b.close();
