// Builds one self-contained Skewer Crew page (scripts, fonts, pictures, sounds and icon inlined) for a playable Claude prototype.
// node tools/skewer-artifact.mjs /tmp/skewer-crew.html
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'fs';
import { dirname, resolve } from 'path';
const out = process.argv[2];
if (!out) { console.error('Say where the page should go:  node tools/skewer-artifact.mjs /tmp/skewer-crew.html'); process.exit(1); }
const dir = new URL('../skewer-crew/', import.meta.url);
const read = f => readFileSync(new URL(f, dir), 'utf8'), b64 = f => readFileSync(new URL(f, dir)).toString('base64');
let html = read('index.html');
const swap = (from, to) => { const next = html.replace(from, () => to); if (next === html) throw new Error('not found in index.html: ' + from); html = next; }; // stop when the page and this tool drift apart
swap('<link rel="stylesheet" href="style.css">', `<style>\n${read('style.css')}</style>`);
for (const f of ['grandstander', 'fredoka-numbers']) swap(`url(../fonts/${f}.woff2)`, `url(data:font/woff2;base64,${b64('../fonts/' + f + '.woff2')})`);
for (const f of ['food', 'folk', 'things', 'scene']) swap(`url(art/${f}.webp)`, `url(data:image/webp;base64,${b64('art/' + f + '.webp')})`);
swap(/<link rel="manifest"[^>]*><link rel="icon"[^>]*><link rel="apple-touch-icon"[^>]*>/, `<link rel="icon" href="data:image/png;base64,${b64('icons/icon-192.png')}">`);
swap('<title>Skewer Crew</title>', '<title>Skewer Crew</title>\n<meta name="claude:search" content="Skewer Crew, a cosy family teamwork game about one night at a night market food stall. Run one of four stations (chop, grill, sauce, serve) while friendly bots run the others, and pass each skewer along until every customer is happy. Watch the grill, because food left too long burns, but nobody leaves and no night is ever lost. A night takes three minutes. Plays with touch, mouse or keyboard.">');
const sounds = Object.fromEntries(readdirSync(new URL('sounds/', dir)).filter(f => f.endsWith('.mp3')).map(f => [f.slice(0, -4), b64('sounds/' + f)]));
swap(/<script src="link\.js"><\/script>\s*<script src="qr\.js"><\/script>\s*<script src="party\.js"><\/script>\s*/, ''); // a single page can't take phones: it has no page to give them
const scripts = ['rules.js', 'art/sprites.js', 'art.js', 'game.js'];
swap(new RegExp(scripts.map(f => `<script src="${f.replace('.', '\\.')}"></script>`).join('\\s*')), ['window.SC_SOLO = true; // no game room beside a single page', `window.SC_SOUNDS = ${JSON.stringify(sounds)};`, ...scripts.map(read)].map(t => `<script>\n${t.replace(/<\/script/g, '<\\/script')}\n</script>`).join('\n'));
swap(/<script>\s*if \('serviceWorker'[\s\S]*?<\/script>\n/, ''); // the offline copy is for the site; a single page has no sw.js beside it
const outside = html.match(/(?:src|href)="(?!data:|#)[^"$]+"|url\((?!data:|#)[^)]+\)/g); // nothing may be loaded from elsewhere
if (outside && outside.some(s => !s.includes('../games/'))) throw new Error('still loads from outside: ' + outside.join(', '));
mkdirSync(dirname(resolve(out)), { recursive: true }); writeFileSync(out, html);
console.log(`${out}: ${(html.length / 1024).toFixed(0)} KB`);
