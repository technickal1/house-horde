// node play/art.mjs: draws every app's launcher icon, TV banner and store pictures from the games' own icons.
// Out: play/android/art/<app>/ (packed into the app) and play/store/<app>/ (uploaded to the store by hand).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.dirname(HERE);
const arg = process.argv.indexOf('--clunker'), CLUNKER = path.resolve(arg > 0 ? process.argv[arg + 1] : path.join(ROOT, '../clunker-dash-tv'));
const { apps } = JSON.parse(fs.readFileSync(path.join(HERE, 'apps.json'), 'utf8'));
const find = f => f.startsWith('clunker-dash/') ? path.join(CLUNKER, f.slice(13)) : path.join(ROOT, f);
const url = (f, type) => `data:${type};base64,${fs.readFileSync(f).toString('base64')}`;
const font = url(path.join(ROOT, 'fonts/grandstander.woff2'), 'font/woff2');
const single = game => Object.values(apps).find(a => a.games.length === 1 && a.games[0] === game);

const browser = await chromium.launch(), page = await browser.newPage({ deviceScaleFactor: 1 });
async function shoot(file, w, h, body) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<style>@font-face{font-family:G;src:url(${font});font-weight:100 900}*{box-sizing:border-box}body{margin:0;width:${w}px;height:${h}px;overflow:hidden;font-family:G;font-weight:900}</style>${body}`);
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map(i => i.decode())]));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file });
}
// A launcher cuts a circle or a rounded square out of the middle two thirds, so the art sits in the middle and its own
// edge pixels run on to the border.
const spread = async (src, size, scale) => page.evaluate(async ([src, size, scale]) => {
  const i = new Image(); i.src = src; await i.decode();
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), s = Math.round(size * scale), o = (size - s) >> 1, e = size - o - s, W = i.width;
  g.imageSmoothingQuality = 'high'; g.drawImage(i, o, o, s, s);
  const copy = (...a) => g.drawImage(c, ...a);
  copy(o, o, s, 1, o, 0, s, o); copy(o, o + s - 1, s, 1, o, o + s, s, e);
  copy(o, 0, 1, size, 0, 0, o, size); copy(o + s - 1, 0, 1, size, o + s, 0, e, size);
  return c.toDataURL();
}, [src, size, scale]);

for (const [key, app] of Object.entries(apps)) {
  const res = path.join(HERE, 'android/art', key), store = path.join(HERE, app.family ? 'build/art' : 'store', key); // a family app has no store page
  let icon, fit = .6;
  if (app.games.length > 1) {
    // The bundle's icon is its games, four at most, close enough together to survive a round mask.
    const tiles = app.games.slice(0, 4).map(g => `<img src="${url(find(single(g).icon), 'image/png')}" style="width:196px;height:196px;border-radius:40px;border:8px solid #1c1530">`).join('');
    await shoot(path.join(store, 'icon-512.png'), 512, 512, `<div style="width:512px;height:512px;background:#fff3df;display:grid;grid-template-columns:196px 196px;gap:16px;place-content:center">${tiles}</div>`);
    icon = url(path.join(store, 'icon-512.png'), 'image/png'); fit = .6;
  } else {
    fs.mkdirSync(store, { recursive: true }); fs.copyFileSync(find(app.icon), path.join(store, 'icon-512.png'));
    icon = url(find(app.icon), 'image/png');
  }
  await shoot(path.join(res, 'mipmap-xxxhdpi/icon_art.png'), 432, 432, `<img src="${await spread(icon, 432, fit)}">`);
  fs.mkdirSync(path.join(res, 'mipmap-anydpi-v26'), { recursive: true });
  fs.writeFileSync(path.join(res, 'mipmap-anydpi-v26/ic_launcher.xml'), `<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/icon_art" />
    <foreground android:drawable="@android:color/transparent" />
</adaptive-icon>
`);
  const sign = (w, h, u) => `<div style="width:${w}px;height:${h}px;background:radial-gradient(circle at 28% 45%,#ffffff40,#0000 65%),${app.color};display:flex;align-items:center;justify-content:center;gap:${u * .6}px;padding:0 ${u * .8}px">
    <img src="${icon}" style="height:${h * .7}px;border-radius:${h * .14}px;border:${u * .16}px solid #1c1530;flex:none">
    <div style="color:#fff;font-size:${u * 1.72}px;line-height:.98;-webkit-text-stroke:${u * .32}px #1c1530;paint-order:stroke fill">${app.name.split(' ').map(w => `<div>${w}</div>`).join('')}</div></div>`;
  await shoot(path.join(res, 'drawable-xxxhdpi/banner.png'), 1280, 720, sign(1280, 720, 100));
  await shoot(path.join(store, 'tv-banner-1280x720.png'), 1280, 720, sign(1280, 720, 100));
  await shoot(path.join(store, 'feature-1024x500.png'), 1024, 500, sign(1024, 500, 76));
  console.log(key);
}
await browser.close();
