// Makes Leap Street's models in the real Blockbench web app (SET=fire takes fire.js instead of street.js): node build-street.mjs outdir [names from street.js]
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const need = createRequire(import.meta.url), { chromium } = need('playwright'), STREET = need('./' + (process.env.SET || 'street') + '.js');
const [out, ...names] = process.argv.slice(2), here = path.dirname(new URL(import.meta.url).pathname); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1440, height: 860 } }); p.on('pageerror', e => console.log('page error:', e.message));
await p.goto('https://web.blockbench.net/', { waitUntil: 'load' }); await p.waitForFunction(() => window.Blockbench && window.Codecs?.gltf && window.Formats?.free); await p.waitForTimeout(2500);
await p.evaluate(s => { window.STREET = s; }, STREET); for (const f of ['blockbench-page.js', 'street-page.js']) await p.addScriptTag({ path: here + '/' + f });
for (const n of names.length ? names : Object.keys(STREET)) {
  console.log(n, JSON.stringify(await p.evaluate(w => buildStreet(w), n)));
  const r = await p.evaluate(() => exportRunner()); fs.writeFileSync(`${out}/${n}.glb`, Buffer.from(r.glb, 'base64')); fs.writeFileSync(`${out}/${n}.bbmodel`, r.bbmodel);
}
await b.close();
