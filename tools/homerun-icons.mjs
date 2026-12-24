// Draws the Home Run Crew icons from the game itself, with the repo served on port 8765:  node tools/homerun-icons.mjs
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch();
for (const size of [192, 512]) {
  const p = await b.newPage({ viewport: { width: 1200, height: 675 }, deviceScaleFactor: size / 400 }); await p.goto('http://localhost:8765/home-run-crew/#still'); await p.waitForFunction(() => window.hrReady);
  await p.addStyleTag({ content: 'body>*:not(#c){display:none!important}' });
  await p.evaluate(() => { const D = hrDebug; D.pick(0); D.pick(0); D.blank = true; const G = D.game, to = f => { while (!f()) D.tick(1 / 60); }; to(() => G.phase === 'pitch' && G.t > G.flight - 0.32); D.blank = false; D.tick(0.001); });
  await p.screenshot({ path: new URL(`../home-run-crew/icons/icon-${size}.png`, import.meta.url).pathname, clip: { x: 230, y: 235, width: 400, height: 400 } });
}
await b.close();
