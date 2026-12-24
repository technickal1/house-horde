// Packs Home Run Crew into one page for a Claude artifact (one device, no phones):  node tools/homerun-artifact.mjs out.html
import { readFileSync, writeFileSync } from 'fs';
const read = f => readFileSync(new URL('../home-run-crew/' + f, import.meta.url), 'utf8'), swap = (s, a, b) => { if (!s.includes(a)) throw new Error('not found: ' + a); return s.replaceAll(a, () => b); };
/** a file becomes a function that returns the one thing it exports, so private names can't clash */
const pack = (file, name, code) => { code = swap(code, `export ${name === 'MODELS' ? 'const' : 'function'} ${name}`, `${name === 'MODELS' ? 'const' : 'function'} ${name}`); if (/^(import|export) /m.test(code)) throw new Error('left over in ' + file); return `const ${name} = (() => {\n${code}\nreturn ${name};\n})();\n`; };
const park = swap(swap(read('park.js'), "import * as THREE from './three.module.min.js';\n", ''), "import { MODELS } from './models.js';\n", ''), game = swap(read('game.js'), "import { makePark } from './park.js';\n", '');
const code = "import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';\n" + pack('models.js', 'MODELS', read('models.js')) + pack('park.js', 'makePark', park) + game;
let page = swap(read('index.html'), '<script src="qr.js"></script><script src="link.js"></script>\n', '');
page = swap(page, '<script src="rules.js"></script><script src="audio.js"></script><script type="module" src="game.js"></script>', `<script>\n${read('rules.js')}${read('audio.js')}</script>\n<script type="module">\n${code}</script>`);
page = page.replace(/@font-face\{[^}]*\}\n/g, '').replace(/<link rel="(manifest|icon|apple-touch-icon)"[^>]*>/g, ''); page = swap(page, '<style>', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Grandstander:wght@700;800;900&display=swap">\n<style>');
writeFileSync(process.argv[2], page); console.log('packed', page.length);
