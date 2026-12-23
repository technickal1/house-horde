// Looks for flashing in Leap Street's one-button mode: NODE_PATH=$(npm root -g) node tools/calm/check.cjs [still|Stroll|Journey|Dare|original|selftest ...]
// It moves the game's clock itself, 60 steps a second, looks at every third picture, and splits it into spots the size of 12 x 12 pixels on a 1080p screen.
// One flash = a spot gets lighter and darker again (or the reverse) by more than a tenth of full brightness, with less than a second between the two.
//   still     the pointer goes round with the traffic parked, in the menu and at a choice: no spot may flash at all
//   levels    a whole street, everything moving: no spot may flash more than 3 times in any second (the usual limit, but here for a spot of any size), and spots that
//             flash more than once in the same second may not cover more than 1 part in 100 of the picture (WCAG 2.3.1 allows more than twice that, for more than 3 flashes)
//   original  the normal game with its train: must fail, or this script isn't seeing anything.   selftest: a plain page that is still, blinks, or has one slow car
// It is a check, not a medical promise. Words and menus are ordinary web page parts, which only fade (see index.html); it measures the drawn street behind them.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../../leap-street'), TYPE = { js: 'text/javascript', html: 'text/html' };
const HOOK = '\nwindow.__orig={renderer,step(){update(1/60)},draw(){renderer.render(scene,camera)},rails(){for(let i=4;i<9;i++){const r=rows.get(i);dropRow(r);plan=["rails"];makeRow(i);}}};';
const server = http.createServer((q, a) => { let f = path.join(ROOT, q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) { a.statusCode = 404; return a.end(); } let d = fs.readFileSync(f); if (f === path.join(ROOT, 'game.js')) d += HOOK; a.setHeader('content-type', TYPE[f.split('.').pop()] || 'application/octet-stream'); a.end(d); });

/** In the page. next() moves one step and says false at the end; look() draws and gives the picture's pixels. */
function watcher() {
  window.watch = (gl, W, H, next, draw, shade = () => 0) => {
    const N = 3, cw = Math.floor(W / N), ch = Math.floor(H / N), n = cw * ch, px = new Uint8Array(W * H * 4), hi = new Float32Array(n), lo = new Float32Array(n), dir = new Int8Array(n), when = new Float32Array(n).fill(-9), hits = Array.from({ length: n }, () => []), lin = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2);
    let t = 0, worst = 0, where = null, k = 0; const perSecond = new Map();
    for (; next(t); t += 1 / 60) {
      if (k++ % 3) continue; draw(); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); const s = shade(); if (s) for (let o = 0; o < px.length; o += 4) { px[o] += (126 - px[o]) * s; px[o + 1] += (200 - px[o + 1]) * s; px[o + 2] += (80 - px[o + 2]) * s; } // the grass-coloured fade lies over the picture
      for (let y = 0, c = 0; y < ch; y++) for (let x = 0; x < cw; x++, c++) {
        let v = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = ((y * N + j) * W + x * N + i) * 4; v += 0.2126 * lin[px[o]] + 0.7152 * lin[px[o + 1]] + 0.0722 * lin[px[o + 2]]; } v /= N * N;
        if (k === 1) { hi[c] = lo[c] = v; continue; }
        let turn = 0; if (dir[c] >= 0) { if (v > hi[c]) hi[c] = v; else if (hi[c] - v > 0.1) turn = -1; } if (!turn && dir[c] <= 0) { if (v < lo[c]) lo[c] = v; else if (v - lo[c] > 0.1) turn = 1; }
        if (!turn) continue; dir[c] = turn; hi[c] = lo[c] = v;
        if (t - when[c] <= 1) { const h = hits[c]; h.push(t); while (h[0] < t - 1) h.shift(); if (h.length > worst) { worst = h.length; where = [x / cw, 1 - y / ch, t].map(q => +q.toFixed(2)); } const s = Math.floor(t * 2) / 2; if (h.length < 2) { when[c] = t; continue; } if (!perSecond.has(s)) perSecond.set(s, new Set()); perSecond.get(s).add(c); }
        when[c] = t;
      }
    }
    let area = 0; for (const s of perSecond.values()) area = Math.max(area, s.size / n); return { seconds: +t.toFixed(1), worst: Math.ceil(worst / 2), where, area: +(area * 100).toFixed(2) };
  };
}
async function run(what, port, browser) {
  const W = 480, H = 270, p = await browser.newPage({ viewport: { width: W, height: H } }), errors = []; p.on('pageerror', e => errors.push(e.message)); await p.addInitScript(watcher);
  let r, ok;
  if (what === 'selftest') {
    await p.goto('about:blank');
    r = await p.evaluate(([W, H]) => { const out = {}; for (const kind of ['still', 'blink', 'car']) { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('webgl', { preserveDrawingBuffer: true }); let t = 0; const paint = (x, w, v) => { g.enable(g.SCISSOR_TEST); g.scissor(x, 100, w, 30); g.clearColor(v, v, v, 1); g.clear(g.COLOR_BUFFER_BIT); };
      out[kind] = watch(g, W, H, q => { t = q; return q < 6; }, () => { g.disable(g.SCISSOR_TEST); g.clearColor(0.4, 0.4, 0.4, 1); g.clear(g.COLOR_BUFFER_BIT); if (kind === 'blink') paint(200, 30, Math.floor(t * 4) % 2 ? 1 : 0.4); if (kind === 'car') paint(Math.floor(20 + t * 41), 41, 1); }); } return out; }, [W, H]);
    ok = !r.still.worst && r.blink.worst >= 2 && r.car.worst <= 1;
  } else if (what === 'original') {
    await p.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await p.goto(`http://localhost:${port}/#lo`); await p.waitForFunction(() => window.__orig);
    r = await p.evaluate(([W, H]) => { __orig.rails(); const g = __orig.renderer.getContext(); for (let i = 0; i < 60; i++) __orig.step(); return watch(g, W, H, t => { __orig.step(); return t < 14; }, () => __orig.draw()); }, [W, H]); ok = r.worst > 3 && r.area > 0.5;
  } else {
    const level = what === 'still' ? 'Stroll' : what;
    await p.addInitScript(l => { localStorage.setItem('ls1-ready', 1); localStorage.setItem('ls1-street', 3); localStorage.setItem('ls1-set', JSON.stringify({ level: l, wait: l === 'Dare' ? 2 : 3 })); }, level);
    await p.goto(`http://localhost:${port}/one/#test`); await p.waitForFunction(() => window.__one);
    r = await p.evaluate(([W, H, still]) => {
      const O = __one, g = O.renderer.getContext(); let wrong = 0;
      if (still) { O.freeze(); const menu = watch(g, W, H, t => { O.tick(1 / 60); return t < 6; }, O.draw); O.press(); for (let i = 0; i < 70; i++) O.tick(1 / 60); O.freeze(); while (!O.state.point) O.tick(1 / 60); const pick = watch(g, W, H, t => { O.tick(1 / 60); return t < 10; }, O.draw); return { worst: Math.max(menu.worst, pick.worst), area: Math.max(menu.area, pick.area), where: pick.where, seconds: 16 }; }
      for (let i = 0; i < 150; i++) O.tick(1 / 60); O.press(); for (let i = 0; i < 70; i++) O.tick(1 / 60);
      let end = 0; const out = watch(g, W, H, () => { O.tick(1 / 60); const s = O.state; if (s.mode === 'card') return end++ < 60; if (s.point && s.point.age > 2.1) { const right = O.segs()[s.at].right, miss = s.at === 1 && !wrong; if ((s.point.i === right) !== miss) { if (miss) wrong++; O.press(); } } return true; }, O.draw, () => O.state.shade); return { ...out, stars: O.state.stars };
    }, [W, H, what === 'still']);
    ok = what === 'still' ? r.worst === 0 : r.worst <= 3 && r.area <= 1;
  }
  await p.close(); console.log(ok && !errors.length ? 'ok  ' : 'FAIL', what, JSON.stringify(r), errors.join(' ')); return ok && !errors.length;
}
server.listen(0, async () => {
  const b = await chromium.launch(), jobs = process.argv.slice(2), all = await Promise.all((jobs.length ? jobs : ['selftest', 'original', 'still', 'Stroll', 'Journey', 'Dare']).map(w => run(w, server.address().port, b)));
  await b.close(); server.close(); process.exit(all.every(Boolean) ? 0 : 1);
});
