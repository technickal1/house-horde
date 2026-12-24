// Home Run Crew flicker check: plays 45 s of a home run in One Button, and 45 s of Teamwork from the catching half on the TV view, and counts how often any patch of the picture swings between light and dark.
// A patch is a 16th of the width by a 9th of the height, about one player. In smaller spots a line of players passing by can reach 3.
// WCAG 2.3.1 allows 3 flashes in a second; this fails above 2. It is a check, not a medical promise.
// Serve the repo first:  python3 -m http.server 8765   then:  node tools/homerun-flash.mjs
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch();
async function watch(url, mode) {
  const p = await b.newPage({ viewport: { width: 480, height: 270 } }); await p.goto('http://localhost:8765/home-run-crew/' + url); await p.waitForFunction(() => window.hrReady);
  const [worst, seen] = await p.evaluate(async mode => {
  const D = hrDebug, yard = document.getElementById('yard'), c = document.createElement('canvas'), W = 16, H = 9, n = W * H, F = 12; c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; await yard.decode();
  const end = new Float32Array(n).fill(-1), way = new Int8Array(n), turns = Array.from({ length: n }, () => []); let worst = 0; D.pick(mode === 'one' ? 1 : 0); if (mode === 'team') for (let i = 1; i < 6; i++) D.seat(i); D.pick(0); const G = D.game, box = yard.getBoundingClientRect(), k1 = W / innerWidth, seen = new Set();
  const play = () => { if (G.isFull()) D.act(G.bat); if (G.phase === 'lob' && G.t > 1) for (let i = 0; i < 6; i++) D.act(i); seen.add(G.phase); }; if (mode === 'one') G.pips = 2; else while (G.half !== 'field') { D.step(1 / 60); play(); }
  for (let k = 0; k < 45 * F; k++) {
    for (let i = 0; i < 5; i++) { D.step(1 / 60); play(); } D.tick(1 / 12); g.drawImage(yard, box.left * k1, box.top * k1, box.width * k1, box.height * k1); g.drawImage(document.getElementById('c'), 0, 0, W, H); const q = g.getImageData(0, 0, W, H).data;
    for (let i = 0; i < n; i++) {
      const v = 0.2126 * (q[i * 4] / 255) ** 2.2 + 0.7152 * (q[i * 4 + 1] / 255) ** 2.2 + 0.0722 * (q[i * 4 + 2] / 255) ** 2.2; if (end[i] < 0) end[i] = v;
      if (way[i] >= 0 && v > end[i]) { end[i] = v; way[i] = way[i] || 1; } else if (way[i] <= 0 && v < end[i]) { end[i] = v; way[i] = way[i] || -1; } else if (Math.abs(v - end[i]) > 0.1) { way[i] = v > end[i] ? 1 : -1; end[i] = v; turns[i].push(k); }
      while (turns[i].length && turns[i][0] <= k - F) turns[i].shift(); worst = Math.max(worst, turns[i].length / 2);
    }
  }
  return [worst, [...seen].join(' ')];
  }, mode);
  console.log(`${mode}, saw ${seen}: most light-dark swings in one second, any patch: ${worst}`); return worst;
}
const all = await Promise.all([watch('#still', 'one'), watch('?tv#still', 'team')]); await b.close(); process.exit(Math.max(...all) > 2 ? 1 : 0);
