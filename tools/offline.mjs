// Makes every game in a copy of the site playable offline: writes, into each game's sw.js, the list of files it needs.
//   node tools/offline.mjs <site folder>        (the publish workflow runs it on _site)
// A game is any folder with a manifest.webmanifest; the top folder is House Horde. Nobody keeps a list by hand: every file
// in the folder is saved, plus files it borrows from outside it (../fonts/...). It stops if a page, script or style asks
// for a file that isn't there. Tests: node tools/offline-test.mjs
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
const site = path.resolve(process.argv[2] || ''); if (!process.argv[2] || !fs.existsSync(path.join(site, 'offline.js'))) throw new Error('Give the folder of a built site');
const OLD = { '': 'hh', 'sprout-swap': 'ss', 'leap-street': 'ls', 'riff-pals': 'rp', 'fence-hoppers': 'fh', 'crosswalk-crew': 'cc', 'fire-truck-crew': 'ft' }; // what saved copies were called before Dec 23, to clear them
const SKIP = /(^|\/)(sw\.js|offline\.js|looktest\.js|\.nojekyll|[^/]*\.(txt|md)|tv-banner-[^/]*)$/;
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const hash = b => createHash('sha256').update(b).digest('hex').slice(0, 12);
const isGame = d => fs.existsSync(path.join(site, d, 'manifest.webmanifest'));
const games = ['', ...fs.readdirSync(site).filter(d => fs.statSync(path.join(site, d)).isDirectory() && isGame(d))];

for (const g of games) {
  const dir = path.join(site, g);
  const own = g ? walk(dir) : fs.readdirSync(dir).map(f => path.join(dir, f)).filter(f => fs.statSync(f).isFile()).concat(walk(path.join(dir, 'fonts')), walk(path.join(dir, 'icons')));
  const files = new Set(own.filter(f => !SKIP.test(f))), lost = [];
  for (const f of files) if (/\.(html|js|css|webmanifest)$/.test(f) && !/three[.\w]*\.js$/.test(f)) for (const m of fs.readFileSync(f, 'utf8').matchAll(/["'`(=]((?:\.\.\/)+(?:[\w.-]+\/)*[\w.-]+\.\w+)/g)) {
    // a script's own paths count from the page, so try both
    const at = [path.resolve(path.dirname(f), m[1]), path.resolve(dir, m[1])].find(x => x.startsWith(site + path.sep) && fs.existsSync(x));
    if (!at) lost.push(`${path.relative(site, f)} asks for ${m[1]}`); else if (!SKIP.test(at) && !/\.html$/.test(at)) files.add(at); // (a link to another game's page isn't part of this one)
  }
  if (lost.length) throw new Error('Not in the site:\n  ' + lost.join('\n  '));
  const list = {}; let bytes = 0; for (const f of [...files].sort()) { const b = fs.readFileSync(f); bytes += b.length; list[path.relative(dir, f).split(path.sep).join('/')] = hash(b); }
  const stamp = hash(JSON.stringify(list) + fs.readFileSync(path.join(site, 'offline.js'))), up = g ? '../' : '';
  fs.writeFileSync(path.join(dir, 'sw.js'), `// Written by tools/offline.mjs when the site is published. See offline.js.\nconst GAME = '${g || 'house-horde'}', OLD = '${OLD[g] || 'none'}', STAMP = '${stamp}', FILES = ${JSON.stringify(list)};\nimportScripts('${up}offline.js?v=${stamp}');\n`);
  console.log(`${(g || 'house-horde').padEnd(16)} ${String(files.size).padStart(3)} files, ${(bytes / 1e6).toFixed(1)} MB, ${stamp}`);
}
