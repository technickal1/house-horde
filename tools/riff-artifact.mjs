// Builds one self-contained Riff Pals page (scripts, fonts, icon and songs inlined) for a playable Claude prototype.
// Songs are squeezed to 80 kbps mono with ffmpeg so the page stays small.
// node tools/riff-artifact.mjs > /tmp/riff-pals-single.html
import { readFileSync } from 'fs';
import { execFileSync } from 'child_process';
const dir = new URL('../riff-pals/', import.meta.url);
const read = f => readFileSync(new URL(f, dir), 'utf8');
const b64 = f => readFileSync(new URL(f, dir)).toString('base64');
let html = read('index.html');
for (const f of ['grandstander', 'fredoka-numbers', 'baloo2']) html = html.replace(`url(../fonts/${f}.woff2)`, `url(data:font/woff2;base64,${b64('../fonts/' + f + '.woff2')})`);
html = html.replace(/<link rel="manifest"[^>]*>/, '')
  .replace(/<link rel="icon"[^>]*>/, `<link rel="icon" href="data:image/png;base64,${b64('icons/icon-192.png')}">`)
  .replace(/<link rel="apple-touch-icon"[^>]*>/, '')
  .replace('<title>Riff Pals</title>', '<title>Riff Pals</title>\n<meta name="claude:search" content="Riff Pals, a family call-and-response rhythm game in a paper cut-out style. A frog chef teacher plays a line of arrows on the beat, then you play it back in time. Six songs, practice mode with your own MP3, and a timing check. Plays with touch or the keyboard.">');
const files = {};
for (const f of ['music/holiday-bells-mickeyscat.mp3', 'music/funk-sub-clair.mp3', 'music/vibe-vibemode.mp3']) {
  const mp3 = execFileSync('ffmpeg', ['-v', 'error', '-i', new URL(f, dir).pathname, '-ac', '1', '-b:a', '80k', '-f', 'mp3', '-'], { maxBuffer: 64 << 20 });
  files[f] = 'data:audio/mpeg;base64,' + mp3.toString('base64');
}
const scripts = ['chart.js', 'audio.js', 'art.js', 'game.js'].map(f => `<script>\n${read(f).replace(/<\/script/g, '<\\/script')}\n</script>`).join('\n');
html = html.replace(/<script src="link\.js"><\/script>[\s\S]*<script src="chart\.js"><\/script>[\s\S]*<script src="game\.js"><\/script>/, `<script>window.RP_SOLO=true;window.RP_FILES=${JSON.stringify(files)}</script>\n${scripts}`);
process.stdout.write(html);
