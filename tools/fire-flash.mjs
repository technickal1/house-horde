// Fire Truck Crew flicker check: plays 45 s from the start, and 45 s from the last street to the ending on the TV view, and counts how often any patch of the picture swings between light and dark.
// WCAG 2.3.1 allows 3 flashes in a second; this fails above 2. It is a check, not a medical promise.
// Serve the repo first:  python3 -m http.server 8765   then:  node tools/fire-flash.mjs
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch();
async function watch(url, from) {
  const p = await b.newPage({ viewport: { width: 480, height: 270 } }); await p.goto('http://localhost:8765/fire-truck-crew/' + url); await p.waitForFunction(() => window.ftDebug);
  const [worst, seen] = await p.evaluate((from) => {
  const D = ftDebug, c = document.createElement('canvas'), W = 30, H = 17, n = W * H, F = 12; c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high';
  const end = new Float32Array(n).fill(-1), way = new Int8Array(n), turns = Array.from({ length: n }, () => []); let worst = 0; D.fit(); D.press(0); while (D.S.lv < from || D.S.mode === 'fade') { D.step(1 / 60); if (D.ready() || D.S.mode === 'done') D.press(); } D.draw();
  for (let k = 0; k < 45 * F; k++) {
    for (let i = 0; i < 5; i++) D.step(1 / 60); if (D.ready() || (D.S.mode === 'done' && D.S.lv < 2)) D.press(); D.draw(); g.drawImage(document.getElementById('c'), 0, 0, W, H); const q = g.getImageData(0, 0, W, H).data;
    for (let i = 0; i < n; i++) {
      const v = 0.2126 * (q[i * 4] / 255) ** 2.2 + 0.7152 * (q[i * 4 + 1] / 255) ** 2.2 + 0.0722 * (q[i * 4 + 2] / 255) ** 2.2; if (end[i] < 0) end[i] = v;
      if (way[i] >= 0 && v > end[i]) { end[i] = v; way[i] = way[i] || 1; } else if (way[i] <= 0 && v < end[i]) { end[i] = v; way[i] = way[i] || -1; } else if (Math.abs(v - end[i]) > 0.1) { way[i] = v > end[i] ? 1 : -1; end[i] = v; turns[i].push(k); }
      while (turns[i].length && turns[i][0] <= k - F) turns[i].shift(); worst = Math.max(worst, turns[i].length / 2);
    }
  }
  return [worst, `street ${D.S.lv + 1} ${D.S.mode}`];
  }, from);
  console.log(`${url} from street ${from + 1} to ${seen}: most light-dark swings in one second, any patch: ${worst}`); return worst;
}
const all = await Promise.all([watch('#still', 0), watch('?tv#still', 2)]); await b.close(); process.exit(Math.max(...all) > 2 ? 1 : 0);
