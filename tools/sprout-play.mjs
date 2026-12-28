// Sprout Swap on one screen, played by remote and by touch: hints, pausing while pieces fall, a lifted piece that moves,
// lost tries that earn moves, the start card's pictures, and turning the map's pages.
// Serve the repo first:  python3 -m http.server 8765   then:  node tools/sprout-play.mjs [http://localhost:8765/]
// Screenshots go to /tmp/sprout-play-*.png.
import { createRequire } from 'module';
import assert from 'assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = (process.argv[2] || 'http://localhost:8765/') + 'sprout-swap/index.html';
const b = await chromium.launch(), errors = [];
const open = async (q, viewport) => {
  const p = await (await b.newContext({ viewport, serviceWorkers: 'block' })).newPage();
  p.on('pageerror', e => errors.push(q + ': ' + e.message));
  await p.goto(BASE + q); await p.waitForFunction(() => window.ssDebug && ssDebug.mode === 'map');
  return p;
};
const mode = (p, m) => p.waitForFunction(m => ssDebug.mode === m, m, { timeout: 20000 });
// the remote makes the swap [a, b]
const swap = (p, m) => p.evaluate(m => { const v = ssDebug.views[0], c = v.COLS, d = m[1] - m[0]; v.cur = { r: Math.floor(m[0] / c), c: m[0] % c }; onRemoteKey(1, 'Enter', true); onRemoteKey(1, d === 1 ? 'ArrowRight' : 'ArrowDown', true); }, m);
const lose = async p => { await p.evaluate(() => { const g = ssDebug.game; g.movesUsed = g.moves - 1; }); await swap(p, await p.evaluate(() => ssDebug.game.findMove())); await mode(p, 'lose'); };

async function remote() {
  const p = await open('?tv', { width: 1280, height: 720 });
  await p.evaluate(() => onRemoteKey(1, 'Enter', true)); await mode(p, 'intro');
  assert.ok(await p.isVisible('canvas.how'), 'level 1 shows how to swap');
  await p.screenshot({ path: '/tmp/sprout-play-tv-first.png' });
  await p.evaluate(() => onRemoteKey(1, 'Enter', true));
  await p.waitForFunction(() => ssDebug.views[0].hintMove, null, { timeout: 4000 }); // the first hint of all comes soon
  assert.ok(await p.evaluate(() => { const g = ssDebug.game, h = ssDebug.views[0].hintMove, w = g.allMoves().map(m => g.worth(m[0], m[1])); return g.worth(h[0], h[1]) === Math.max(...w); }), 'and it is the most helpful swap');
  // Back while the pieces are falling pauses (it used to tell the TV app to close), and the pieces wait
  await swap(p, await p.evaluate(() => ssDebug.game.findMove()));
  await p.waitForTimeout(120);
  assert.equal(await p.evaluate(() => ssBack()), true, 'Back in the middle of a match is used by the game');
  assert.equal(await p.evaluate(() => ssDebug.mode), 'pause');
  await p.waitForTimeout(1200); assert.ok(await p.evaluate(() => ssDebug.busy()), 'nothing moves while paused');
  await p.evaluate(() => ssBack()); await p.waitForFunction(() => !ssDebug.busy());
  // a lifted piece that comes down stays in hand; the arrow then swaps that piece
  await p.evaluate(() => {
    const D = ssDebug, v = D.views[0], g = D.game, top = c => g.grid[c].id;
    for (const m of g.allMoves()) for (let c = 0; c < v.COLS; c++) { // a swap that brings down the piece at the top of column c
      const sim = Object.assign(Object.create(SSBoard.Game.prototype), structuredClone({ ...g, level: null })); sim.level = g.level; Object.setPrototypeOf(sim.rng, SSBoard.Rng.prototype);
      const id = top(c); sim.trySwap(m[0], m[1]);
      if (m[0] < v.COLS || sim.grid.findIndex(x => x && x.id === id) < v.COLS) continue;
      v.cur = { r: 0, c }; onRemoteKey(1, 'Enter', true); window.__id = id;
      D.phones.open(50); D.phones.say(50, 'W ' + m[0] + ' ' + m[1]); return;
    }
  });
  await p.waitForFunction(() => ssDebug.game.movesUsed === 2 && !ssDebug.busy());
  const now = await p.evaluate(() => { const v = ssDebug.views[0], i = v.cur.r * v.COLS + v.cur.c; return { lifted: v.lifted, same: ssDebug.game.grid[i].id === window.__id, down: v.cur.r > 0, held: ssDebug.seats[0].hold === i || ssDebug.seats[0].hold < 0 }; });
  assert.deepEqual(now, { lifted: true, same: true, down: true, held: true }, 'the cursor came down with the piece it lifted');
  await p.evaluate(() => { ssDebug.phones.gone(50); onRemoteKey(1, 'Enter', true); });
  // two lost tries in a row: the next go has 3 more moves, a win takes them away again
  await p.evaluate(() => { ssDebug.save.stars[1] = 1; ssDebug.startLevel(2); ssDebug.act('go'); });
  await lose(p); assert.equal(await p.locator('.more').count(), 0, 'nothing extra after one lost try');
  await p.evaluate(() => { ssDebug.act('again'); ssDebug.act('go'); }); await lose(p);
  assert.equal(await p.textContent('.more'), '+3 ⇄'); await p.screenshot({ path: '/tmp/sprout-play-tv-lose.png' });
  await p.evaluate(() => ssDebug.act('again')); assert.equal(await p.evaluate(() => ssDebug.game.moves), 21);
  await p.screenshot({ path: '/tmp/sprout-play-tv-extra.png' });
  await p.evaluate(() => { ssDebug.act('go'); const g = ssDebug.game; g.goals.forEach(x => { x.got = x.n; }); g.movesUsed = 17; });
  await swap(p, await p.evaluate(() => ssDebug.game.findMove())); await mode(p, 'win');
  assert.deepEqual(await p.evaluate(() => [ssDebug.views[0].stars, Object.keys(ssDebug.save.tries).length]), [1, 0], 'the extra moves earn no stars, and winning starts the count again');
  // the second page of the map opens after level 12, and Right and Left turn the page
  await p.evaluate(() => ssDebug.act('map'));
  assert.ok(await p.isDisabled('#areaNext'), 'the Veggie Patch is locked at first');
  await p.evaluate(() => { for (let n = 1; n <= 12; n++) ssDebug.save.stars[n] = 1 + n % 3; ssDebug.startLevel(12); ssBack(); });
  await p.screenshot({ path: '/tmp/sprout-play-tv-map1.png' });
  const at = () => p.evaluate(() => [document.getElementById('areaName').textContent, document.querySelector('.stone.sel b').textContent]);
  assert.deepEqual(await at(), ['Front Yard', '12']);
  await p.evaluate(() => onRemoteKey(1, 'ArrowRight', true)); assert.deepEqual(await at(), ['Veggie Patch', '13']);
  await p.evaluate(() => { for (let n = 13; n <= 23; n++) ssDebug.save.stars[n] = 1 + n % 3; onRemoteKey(1, 'ArrowLeft', true); }); assert.deepEqual(await at(), ['Front Yard', '12']);
  await p.evaluate(() => onRemoteKey(1, 'ArrowRight', true)); await p.screenshot({ path: '/tmp/sprout-play-tv-map2.png' });
  await p.evaluate(() => onRemoteKey(1, 'Enter', true)); await mode(p, 'intro'); assert.equal(await p.evaluate(() => ssDebug.game.goals[0].k), 'rock');
  await p.screenshot({ path: '/tmp/sprout-play-tv-rock.png' });
  await p.evaluate(() => { ssDebug.act('map'); ssDebug.startLevel(23); ssDebug.act('go'); }); await p.waitForTimeout(200); await p.screenshot({ path: '/tmp/sprout-play-tv-23.png' });
}
async function hand() {
  const p = await open('?play', { width: 390, height: 780 });
  for (const n of [1, 2, 3, 5, 6, 10, 13, 15]) { // each start card with a picture fits
    await p.evaluate(n => ssDebug.startLevel(n), n);
    const c = await p.locator('#card').boundingBox(), h = await p.locator('canvas.how').boundingBox();
    assert.ok(c.x >= 0 && c.y >= 0 && c.x + c.width <= 390 && c.y + c.height <= 780 && h.x >= c.x && h.x + h.width <= c.x + c.width, `level ${n}'s start card fits`);
  }
  await p.screenshot({ path: '/tmp/sprout-play-hand-rock2.png' });
  await p.evaluate(() => { for (let n = 1; n <= 16; n++) ssDebug.save.stars[n] = 1 + n % 3; ssDebug.act('map'); });
  await p.click('#areaPrev'); assert.equal(await p.textContent('#areaName'), 'Front Yard'); await p.screenshot({ path: '/tmp/sprout-play-hand-map1.png' });
  await p.click('#areaNext'); assert.equal(await p.textContent('#areaName'), 'Veggie Patch'); await p.screenshot({ path: '/tmp/sprout-play-hand-map2.png' });
  // a drag with a finger or mouse makes the swap
  await p.evaluate(() => { ssDebug.startLevel(1); ssDebug.act('go'); });
  const [x0, y0, x1, y1] = await p.evaluate(() => { const v = ssDebug.views[0], m = ssDebug.game.findMove(), k = Math.min(devicePixelRatio, 2), at = i => [(v.BX + (i % v.COLS + 0.5) * v.S) / k, (v.BY + (Math.floor(i / v.COLS) + 0.5) * v.S) / k]; return [...at(m[0]), ...at(m[1])]; });
  await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move(x1, y1, { steps: 4 }); await p.mouse.up();
  assert.equal(await p.evaluate(() => ssDebug.game.movesUsed), 1, 'a drag swaps');
}
await Promise.all([remote(), hand()]);
assert.deepEqual(errors, [], 'no page errors');
console.log('ok: remote and touch (hints, pausing, a lifted piece, lost tries, start cards, map pages)');
await b.close();
