// Drives the real Blockbench web app in headless Chromium: node build-blockbench.mjs runner-spec.json outdir [names from team.js]
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright');
const [spec, out, ...names] = process.argv.slice(2), here = path.dirname(new URL(import.meta.url).pathname); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1 });
p.on('pageerror', e => console.log('page error:', e.message));
await p.goto('https://web.blockbench.net/', { waitUntil: 'load' }); await p.waitForFunction(() => window.Blockbench && window.Codecs?.gltf && window.Formats?.free); await p.waitForTimeout(2500);
console.log('Blockbench', await p.evaluate(() => Blockbench.version));
await p.evaluate(s => { window.S = s; }, JSON.parse(fs.readFileSync(spec))); for (const f of ['team.js', 'blockbench-page.js']) await p.addScriptTag({ path: here + '/' + f });
for (const who of names.length ? names : await p.evaluate(() => Object.keys(TEAM))) {
  console.log(who, JSON.stringify(await p.evaluate(w => buildRunner(w), who)));
  const r = await p.evaluate(() => exportRunner()); fs.writeFileSync(`${out}/${who}-blockbench.glb`, Buffer.from(r.glb, 'base64')); fs.writeFileSync(`${out}/${who}.bbmodel`, r.bbmodel);
}
await b.close();
