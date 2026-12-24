// Packs Fire Truck Crew into one page for a Claude artifact (one device, no phones; pictures and sounds go inside as text):  node tools/fire-artifact.mjs out.html
import { readFileSync, writeFileSync } from 'fs';
const read = (f) => readFileSync(new URL('../fire-truck-crew/' + f, import.meta.url), 'utf8'), swap = (s, a, b) => { if (!s.includes(a)) throw new Error('not found: ' + a); return s.replace(a, () => b); };
const FILES = ['models', 'shapes', 'team', 'world', 'game'], id = (f) => 'mod_' + f;
/** Each file becomes a function that returns what it exports, so their private names can't clash. Three.js comes from the CDN. */
const pack = (f) => {
  const out = []; let code = read(f + '.js').replace(/^import \* as THREE from .*;\n/gm, '').replace(/^import \{([^}]*)\} from '\.\/(\w+)\.js';$/gm, (_, names, from) => { if (!FILES.includes(from)) throw new Error('unknown file: ' + from); return `const {${names}} = ${id(from)};`; });
  code = code.replace(/^export (const|function) ([^=(]+)([=(].*)$/gm, (line, kind, first, rest) => { if (kind === 'function') out.push(first.trim()); else for (const m of (first + rest).matchAll(/(?:^|, )([A-Za-z]\w*) = /g)) out.push(m[1]); return line.replace('export ', ''); }); if (/^(import|export) /m.test(code)) throw new Error('left over in ' + f); return `const ${id(f)} = (() => {\n${code}\nreturn { ${out.join(', ')} };\n})();`;
};
const pictures = (s) => s.replace(/'\.\/art\/(\w+)\.webp'/g, (_, n) => `'data:image/webp;base64,${readFileSync(new URL(`../fire-truck-crew/art/${n}.webp`, import.meta.url)).toString('base64')}'`).replace(/'\.\/sound\/(\w+)\.mp3'/g, (_, n) => `'data:audio/mpeg;base64,${readFileSync(new URL(`../fire-truck-crew/sound/${n}.mp3`, import.meta.url)).toString('base64')}'`);
const game = "import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';\n" + pictures(FILES.map(pack).join('\n'));
let page = swap(read('index.html'), '<script src="people.js"></script><script src="qr.js"></script><script src="link.js"></script>\n<script type="module" src="game.js"></script>', `<script>\n${read('people.js')}</script>\n<script type="module">\n${game}</script>`);
page = page.replace(/@font-face\{[^}]*\}\n/g, '').replace(/<link rel="(manifest|icon|apple-touch-icon)"[^>]*>/g, ''); page = swap(page, '<style>', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Grandstander:wght@700;800;900&display=swap">\n<style>');
writeFileSync(process.argv[2], page); console.log('packed', page.length);
