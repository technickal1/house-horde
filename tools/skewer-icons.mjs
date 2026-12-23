// Draws the Skewer Crew icons from the game's own sprites (run tools/skewer-art/build.sh first if the models changed):  node tools/skewer-icons.mjs
import { createRequire } from 'module';
import { mkdirSync, readFileSync } from 'fs';
const require = createRequire(import.meta.url), { chromium } = require('playwright'), dir = new URL('../skewer-crew/', import.meta.url), read = (f, as = 'utf8') => readFileSync(new URL(f, dir), as);
const css = ['food', 'things', 'scene'].map(a => `.a-${a}{background-image:url(data:image/webp;base64,${read(`art/${a}.webp`, 'base64')})}`).join('');
mkdirSync(new URL('icons/', dir), { recursive: true });
const b = await chromium.launch();
for (const s of [192, 512]) {
  const p = await b.newPage({ viewport: { width: s, height: s } });
  await p.setContent(`<style>body{margin:0;overflow:hidden;background:linear-gradient(#0b1238,#3a3070 75%)}.pic{position:absolute;display:block;background-repeat:no-repeat}${css}</style>`);
  await p.addScriptTag({ content: read('art/sprites.js') }); await p.addScriptTag({ content: read('art.js') });
  await p.evaluate(() => { // places are percent of the icon: left, top, width, height
    const at = (name, x, y, w, h) => SCArt.pic(name, '', `left:${x}vw;top:${y}vw;width:${w}vw;height:${h}vw`);
    document.body.innerHTML = at('moon', 40.5, 7, 19, 19) + at('lantern', 1, -5, 37, 37) + at('lantern', 62, -5, 37, 37) + at('counter', -80, 73, 260, 78)
      + at('stick', 0.5, 45.5, 99, 8) + at('chicken-2', 8, 32, 34, 34) + at('corn-2', 32, 32, 34, 34) + at('mushroom-2', 56, 32, 34, 34);
  });
  await p.waitForTimeout(300); await p.screenshot({ path: new URL(`icons/icon-${s}.png`, dir).pathname });
}
await b.close();
