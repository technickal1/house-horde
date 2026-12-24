// Looks for flashing in Crosswalk Crew. Steps the game 15 frames for each second, takes the picture every time, and
// counts, in each 16 by 16 patch, how often it goes clearly lighter and darker again within a second.
// A single patch is a thousandth of the picture, so a bright hopper hopping past dark trim can swing one by itself. What
// must not happen is an area doing it together: the check fails when more than 4 patches (0.4% of the picture) swing more
// than three times in the same second. WCAG 2.3.1's own limit is about 2.8% of the picture.
// A check on our own work, not a medical promise.  Serve the repo on port 8765, then:  node tools/crosswalk-flash.mjs
import { createRequire } from 'module'; import assert from 'assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright'), b = await chromium.launch(), FPS = 15;
async function look(name, setup, secs) {
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); await p.goto('http://localhost:8765/crosswalk-crew/index.html?tv#still'); await p.waitForFunction(() => window.ccDebug);
  const r = await p.evaluate(async ([setup, secs, FPS]) => {
    const D = ccDebug, c = document.createElement('canvas'), W = 40, H = 23; c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }), n = W * H;
    const ext = new Float32Array(n).fill(-1), dir = new Int8Array(n), turns = Array.from({ length: n }, () => []); let worst = 0, spots = 0, share = 0; g.imageSmoothingQuality = 'high'; (0, eval)(setup)(D);
    for (let k = 0; k < secs * FPS; k++) {
      if (D.mode === 'play' && !D.team && D.w.phase === 'play' && !D.w.sign.go) D.press(); for (let i = 0; i < 3; i++) D.step(1 / FPS / 4, false); D.step(1 / FPS / 4); g.drawImage(document.getElementById('c'), 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data; let many = 0, fast = 0;
      for (let i = 0; i < n; i++) { const v = (((d[i * 4] / 255) ** 2.2) * 0.2126 + ((d[i * 4 + 1] / 255) ** 2.2) * 0.7152 + ((d[i * 4 + 2] / 255) ** 2.2) * 0.0722); if (ext[i] < 0) ext[i] = v;
        if (dir[i] >= 0 && v > ext[i]) { ext[i] = v; if (!dir[i]) dir[i] = 1; } else if (dir[i] <= 0 && v < ext[i]) { ext[i] = v; if (!dir[i]) dir[i] = -1; } else if (Math.abs(v - ext[i]) > 0.1) { dir[i] = v > ext[i] ? 1 : -1; ext[i] = v; turns[i].push(k); }
        while (turns[i].length && turns[i][0] <= k - FPS) turns[i].shift(); const f = turns[i].length / 2; worst = Math.max(worst, f); if (f > 3) fast++; if (f >= 2) many++; }
      share = Math.max(share, many / n); spots = Math.max(spots, fast);
    } return { worst, spots, share, at: D.w.at, mode: D.mode };
  }, [setup, secs, FPS]); await p.close();
  console.log(`${name.padEnd(22)} busiest patch ${r.worst} light-dark swings in a second; most patches over three at once: ${r.spots}; most of the picture swinging twice at once: ${(r.share * 100).toFixed(1)}% (reached street ${r.at + 1})`); assert.ok(r.spots <= 4, name); assert.ok(r.share < 0.05, name);
}
await Promise.all([look('title', '(D) => {}', 12), look('to school', '(D) => { D.choose(0); }', 60), look('the fair, six', '(D) => { D.save.walk = 3; for (let i = 0; i < 6; i++) D.join("p" + i); D.start(false); for (let i = 0; i < 40; i++) D.step(1 / 30, false); D.w.crew.forEach((h) => { h.bot = true; }); }', 60), look('Teamwork, two', '(D) => { D.start(true); }', 60), look('Teamwork, six, fair', '(D) => { D.save.walk = 3; for (let i = 0; i < 6; i++) D.join("p" + i); D.start(true); for (let i = 0; i < 40; i++) D.step(1 / 30, false); D.w.crew.forEach((h) => { h.bot = true; }); }', 60)]);
console.log('ok: no flashing found'); await b.close();
