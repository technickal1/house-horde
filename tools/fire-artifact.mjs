// Packs Fire Truck Crew into one page for a Claude artifact (one device, no phones):  node tools/fire-artifact.mjs out.html
import { readFileSync, writeFileSync } from 'fs';
const read = (f) => readFileSync(new URL('../fire-truck-crew/' + f, import.meta.url), 'utf8'), swap = (s, a, b) => { if (!s.includes(a)) throw new Error('not found: ' + a); return s.replace(a, () => b); };
let page = read('index.html'); const game = swap(read('game.js'), "'./three.module.min.js'", "'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js'");
page = swap(page, '<script src="qr.js"></script><script src="link.js"></script>\n<script type="module" src="game.js"></script>', `<script type="module">\n${game}</script>`);
page = page.replace(/@font-face\{[^}]*\}\n/g, '').replace(/<link rel="(manifest|icon|apple-touch-icon)"[^>]*>/g, ''); page = swap(page, '<style>', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Grandstander:wght@700;800;900&display=swap">\n<style>');
writeFileSync(process.argv[2], page); console.log('packed', page.length);
