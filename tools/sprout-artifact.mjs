// Builds one self-contained Sprout Swap page (scripts, font and icon inlined) for a playable Claude prototype.
// node tools/sprout-artifact.mjs > /tmp/sprout-swap-single.html
import { readFileSync, readdirSync } from 'fs';
const dir = new URL('../sprout-swap/', import.meta.url);
const read = f => readFileSync(new URL(f, dir), 'utf8');
let html = read('index.html');
const font = readFileSync(new URL('fonts/lilita-one.woff2', dir)).toString('base64');
const icon = readFileSync(new URL('icons/icon-192.png', dir)).toString('base64');
html = html.replace('url(fonts/lilita-one.woff2)', `url(data:font/woff2;base64,${font})`)
  .replace(/<link rel="manifest"[^>]*>/, '')
  .replace(/<link rel="icon"[^>]*>/, `<link rel="icon" href="data:image/png;base64,${icon}">`)
  .replace(/<link rel="apple-touch-icon"[^>]*>/, '')
  .replace('<title>Sprout Swap</title>', '<title>Sprout Swap</title>\n<meta name="claude:search" content="Sprout Swap, a family match-3 puzzle game in a backyard garden. Swap strawberries, carrots, sunflowers, leaves, raindrops and grapes to make lines, pull weeds and grow the garden across 12 levels on a stepping-stone map. Bright storybook art with chunky outlined pieces; plays with touch, mouse or arrow keys.">');
const scripts = ['board.js', 'levels.js', 'art.js', 'game.js'].map(f => `<script>\n${read(f).replace(/<\/script/g, '<\\/script')}\n</script>`).join('\n');
// sounds ride along as data: URIs
const audio = { music: 'data:audio/mpeg;base64,' + readFileSync(new URL('music.mp3', dir)).toString('base64') };
for (const f of readdirSync(new URL('sfx/', dir))) if (f.endsWith('.wav')) audio[f.slice(0, -4)] = 'data:audio/wav;base64,' + readFileSync(new URL('sfx/' + f, dir)).toString('base64');
html = html.replace(/<script src="board\.js"><\/script>.*<script src="game\.js"><\/script>/, `<script>window.SS_SOLO=true;window.SS_AUDIO=${JSON.stringify(audio)}</script>\n${scripts}`);
process.stdout.write(html);
