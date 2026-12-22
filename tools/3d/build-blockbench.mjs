// Drives the real Blockbench web app in headless Chromium: node build-blockbench.mjs runner-spec.json outdir
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const [spec, out] = process.argv.slice(2), here = path.dirname(new URL(import.meta.url).pathname); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1 });
p.on('pageerror', e => console.log('page error:', e.message));
await p.goto('https://web.blockbench.net/', { waitUntil: 'load' }); await p.waitForFunction(() => window.Blockbench && window.Codecs?.gltf && window.Formats?.free); await p.waitForTimeout(2500);
console.log('Blockbench', await p.evaluate(() => Blockbench.version));
await p.evaluate(s => { window.S = s; }, JSON.parse(fs.readFileSync(spec))); await p.addScriptTag({ path: here + '/blockbench-page.js' });
console.log(await p.evaluate(() => buildRunner()));
const r = await p.evaluate(() => exportRunner()); fs.writeFileSync(out + '/biscuit-blockbench.glb', Buffer.from(r.glb, 'base64')); fs.writeFileSync(out + '/biscuit.bbmodel', r.bbmodel);
await p.evaluate(() => { Animation.all.find(a => a.name === 'run').select(); Timeline.setTime(.07); Animator.preview(); const v = Preview.selected; v.camPers.position.set(24, 20, 30); v.controls.target.set(0, 10, 0); v.controls.update(); v.render(); });
await b.close();
