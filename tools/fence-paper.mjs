// Draws the paper look's cut-outs (tools/paper/*.js) and bakes them into the pictures the game loads: fence-hoppers/paper/*.webp and sheets.js.
// Serve the repo on 8765, then: node tools/fence-paper.mjs
import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'), OUT = new URL('../fence-hoppers/paper/', import.meta.url);
const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', e => { throw e; }); await p.goto('http://localhost:8765/fence-hoppers/CREDITS.txt');
const { sheets, files } = await p.evaluate(async () => {
  document.fonts.add(await new FontFace('HH Round', 'url(/fence-hoppers/fonts/grandstander.woff2)', { weight: '100 900' }).load());
  const P = await import('/tools/paper/pen.js'); await import('/tools/paper/runners.js'); const T = await import('/tools/paper/things.js'), Y = await import('/tools/paper/yards.js');
  const yards = Object.keys(Y.YARD_PIECES), sheets = {}, files = {}, r = v => +v.toFixed(3);
  const save = async (name, c, q) => { const f = await new Promise(d => c.toBlob(d, 'image/webp', q)); files[name] = await new Promise(d => { const R = new FileReader(); R.onload = () => d(R.result.split(',')[1]); R.readAsDataURL(f); }); };
  for (const k of ['base', ...yards]) {
    const W = k === 'base' ? 4096 : 2048, A = P.makeSheet(k, W, 2048), H = Math.min(2048, Math.ceil(A.used * 2048 / 32) * 32), c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(A.canvas, 0, 0); await save(k, c, 0.86);
    sheets[k] = { w: W, h: H, s: Object.fromEntries(Object.entries(A.S).map(([n, e]) => [n, [...e.px, r(e.x0), r(e.x1), r(e.y0), r(e.y1), r((P.LIST[n].out + 3) * P.LIST[n].px / 100)]])) };
  }
  const c = document.createElement('canvas'); c.width = yards.length * 256; c.height = 512; const g = c.getContext('2d'); yards.forEach((y, i) => [0, 1].forEach(j => g.drawImage(T.groundTile(y, j), i * 256, j * 256))); await save('ground', c, 0.86); // the lanes on top, what's beside them below
  return { sheets, files };
});
for (const [k, d] of Object.entries(files)) { const f = Buffer.from(d, 'base64'); writeFileSync(new URL(k + '.webp', OUT), f); console.log(k, Math.round(f.length / 1024) + ' KB', sheets[k] ? `${sheets[k].w}x${sheets[k].h}` : ''); }
writeFileSync(new URL('sheets.js', OUT), `// Made by tools/fence-paper.mjs. Where each cut-out is on its sheet: x, y, width and height in pixels, then its left, right, bottom and top in metres from where it stands, then its margin in pixels.\nexport default {\n${Object.entries(sheets).map(([k, v]) => `${k}: { w: ${v.w}, h: ${v.h}, s: ${JSON.stringify(v.s)} },`).join('\n')}\n};\n`);
await b.close();
