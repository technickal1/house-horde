// Packs Home Run Crew into one page for a Claude artifact (one device, no phones):  node tools/homerun-artifact.mjs out.html
import { readFileSync, writeFileSync } from 'fs';
const at = f => new URL('../home-run-crew/' + f, import.meta.url), read = f => readFileSync(at(f), 'utf8'), swap = (s, a, b) => { if (!s.includes(a)) throw new Error('not found: ' + a); return s.replaceAll(a, () => b); }, pic = f => `data:image/webp;base64,${readFileSync(at('art/' + f + '.webp')).toString('base64')}`;
let page = read('index.html'), game = read('game.js');
game = swap(game, "crewPic.src = 'art/crew.webp';", 'crewPic.src = PICS.crew;'); game = swap(game, "if (!yard.src.endsWith(name + '.webp')) yard.src = `art/${name}.webp`;", 'if (yard.src !== PICS[name]) yard.src = PICS[name];'); game = swap(game, 'background-size:${', "background-image:url(${PICS.crew});background-size:${");
page = swap(page, 'background-image:url(art/crew.webp);', ''); page = swap(page, '<script src="qr.js"></script><script src="link.js"></script>\n', '');
page = swap(page, '<script src="rules.js"></script><script src="audio.js"></script><script src="art/sprites.js"></script><script src="game.js"></script>', `<script>\n${read('rules.js')}${read('audio.js')}${read('art/sprites.js')}const PICS = ${JSON.stringify({ crew: pic('crew'), wide: pic('wide'), tall: pic('tall') })};\n${game}</script>`);
page = page.replace(/@font-face\{[^}]*\}\n/g, '').replace(/<link rel="(manifest|icon|apple-touch-icon)"[^>]*>/g, ''); page = swap(page, '<style>', '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Grandstander:wght@700;800;900&display=swap">\n<style>');
writeFileSync(process.argv[2], page); console.log('packed', page.length);
