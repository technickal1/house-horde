// Home Run Crew flicker check: plays 30 s of a home run in One Button, and 30 s of Teamwork batting and 30 s of catching on the TV view with six players, and counts how often any patch of the picture swings between light and dark.
// A patch is a 16th of the width by a 9th of the height, about one player. In smaller spots a line of players passing by can reach 3.
// WCAG 2.3.1 allows 3 flashes in a second; this fails above 2 in One Button, and above 3 in Teamwork, where six people may run in a bunch. It is a check, not a medical promise.
// Serve the repo first:  python3 -m http.server 8765   then:  node tools/homerun-flash.mjs
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch();
async function watch(url, mode) {
  const p = await b.newPage({ viewport: { width: 480, height: 270 } }); await p.goto('http://localhost:8765/home-run-crew/' + url); await p.waitForFunction(() => window.hrReady);
  const [worst, seen] = await p.evaluate(async mode => {
  const D = hrDebug, c = document.createElement('canvas'), W = 16, H = 9, n = W * H, F = 12; c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high';
  const end = new Float32Array(n).fill(-1), way = new Int8Array(n), turns = Array.from({ length: n }, () => []); let worst = 0; D.pick(mode === 'one' ? 1 : 0); if (mode !== 'one') for (let i = 1; i < 6; i++) D.seat(i); D.pick(0); const G = D.game, seen = new Set(), where = [];
  const play = () => { if (G.half ? G.phase === 'pitch' && G.t >= G.flight - 0.02 : G.isFull()) D.act(G.bat); if (G.phase === 'run' && G.t > 0.8) G.crew().forEach(r => D.act(r.i)); if (G.phase === 'lob') for (const b of G.balls) if (G.t >= b.at - 0.02) b.who.forEach(i => { if (G.runners[i].grab === null) D.act(i); }); seen.add(G.phase); };
  if (mode === 'one') G.pips = 2; D.blank = true; while (mode === 'catch' && G.half !== 'field') { D.tick(1 / 30); play(); } D.blank = false;
  for (let k = 0; k < 30 * F; k++) {
    D.blank = true; for (let i = 0; i < 4; i++) { D.tick(1 / 60); play(); } D.blank = false; D.tick(1 / 60); g.drawImage(document.getElementById('c'), 0, 0, W, H); const q = g.getImageData(0, 0, W, H).data;
    for (let i = 0; i < n; i++) {
      const v = 0.2126 * (q[i * 4] / 255) ** 2.2 + 0.7152 * (q[i * 4 + 1] / 255) ** 2.2 + 0.0722 * (q[i * 4 + 2] / 255) ** 2.2; if (end[i] < 0) end[i] = v;
      if (way[i] >= 0 && v > end[i]) { end[i] = v; way[i] = way[i] || 1; } else if (way[i] <= 0 && v < end[i]) { end[i] = v; way[i] = way[i] || -1; } else if (Math.abs(v - end[i]) > 0.1) { way[i] = v > end[i] ? 1 : -1; end[i] = v; turns[i].push(k); }
      while (turns[i].length && turns[i][0] <= k - F) turns[i].shift(); if (turns[i].length > 4) { const w = `${G.phase} ${G.t.toFixed(1)}s ${i % W},${Math.floor(i / W)}`; if (!where.length || where[where.length - 1].split(' ')[0] !== G.phase || where.length < 6) where.push(w + ' ' + turns[i].length / 2); } worst = Math.max(worst, turns[i].length / 2);
    }
  }
  return [worst, [...seen].join(' ') + (where.length ? `; too much at ${where.slice(0, 12).join(', ')} (phase, seconds into it, patch, swings)` : '')];
  }, mode);
  console.log(`${mode}, saw ${seen}: most light-dark swings in one second, any patch: ${worst}`); return worst;
}
const all = await Promise.all([watch('#still', 'one'), watch('?tv#still', 'team'), watch('?tv#still', 'catch')]); await b.close(); process.exit(all[0] > 2 || Math.max(...all) > 3 ? 1 : 0);
