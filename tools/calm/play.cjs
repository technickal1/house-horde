// Plays Leap Street's one-button mode with one slow button: NODE_PATH=$(npm root -g) node tools/calm/play.cjs
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '../../leap-street'), TYPE = { js: 'text/javascript', html: 'text/html' };
const server = http.createServer((q, a) => { let f = path.join(ROOT, q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html'; if (!fs.existsSync(f)) { a.statusCode = 404; return a.end(); } a.setHeader('content-type', TYPE[f.split('.').pop()] || 'application/octet-stream'); a.end(fs.readFileSync(f)); });
const go = (p, s) => p.evaluate(s => { for (let i = 0; i < s * 60; i++) __one.tick(1 / 60); return __one.state; }, s);
const TESTS = {
  async 'a slow presser, 2 to 6 seconds late, finishes a street on every level'(open) {
    for (const level of ['Stroll', 'Journey', 'Dare']) {
      const p = await open({ ready: 1, set: JSON.stringify({ level, wait: 10 }) }); await go(p, 3); await p.evaluate(() => __one.press()); await go(p, 3);
      const r = await p.evaluate(() => { let late = null, k = 0, n = 0; const all = []; while (__one.state.mode === 'play' && k++ < 60 * 1200) { __one.tick(1 / 60); const s = __one.state; if (!s.point) { late = null; continue; } const right = __one.segs()[s.at].right; if (!late && s.point.i === right && s.point.t < 0.1) late = 2 + (n++ * 1.7) % 4; if (late && s.point.i === right && s.point.t >= late && s.point.age > 2) { all.push(+late.toFixed(1)); __one.press(); late = null; } } return { ...__one.state, all, minutes: +(k / 3600).toFixed(1) }; });
      assert.equal(r.mode, 'card'); assert.equal(r.stars, 8, level + ' stars'); assert.equal(r.street, 2); console.log('   ', level, r.minutes, 'minutes, presses late by', r.all.join(' ')); await p.close();
    }
  },
  async 'nobody presses for ten minutes: nothing is lost, and the choice is still there'(open) {
    const p = await open({ ready: 1 }); await go(p, 3); await p.evaluate(() => __one.press()); const r = await go(p, 600); assert.equal(r.mode, 'play'); assert.equal(r.at, 0); assert.ok(r.point); await p.close();
  },
  async 'wrong picks: Stroll never ends, Dare ends the street after three'(open) {
    for (const level of ['Stroll', 'Dare']) { const p = await open({ ready: 1, set: JSON.stringify({ level, wait: 2 }) }); await go(p, 3); await p.evaluate(() => __one.press());
      const r = await p.evaluate(() => { let n = 0, k = 0; while (n < 6 && k++ < 60 * 400 && __one.state.mode !== 'card') { __one.tick(1 / 60); const s = __one.state; if (s.point && s.point.age > 2 && s.mode === 'play' && s.point.i !== __one.segs()[s.at].right) { __one.press(); n++; } } return { ...__one.state, n }; });
      if (level === 'Stroll') { assert.equal(r.n, 6); assert.equal(r.mode, 'play'); assert.equal(r.at, 0); } else { assert.equal(r.n, 3); assert.equal(r.mode, 'card'); assert.equal(r.street, 1); } await p.close(); }
  },
  async 'a blocked path gets a cross, and the light starts on another path'(open) {
    const p = await open({ ready: 1, set: JSON.stringify({ level: 'Dare', wait: 2 }) }); await go(p, 3); await p.evaluate(() => __one.press()); await go(p, 3);
    const r = await p.evaluate(() => { const out = []; let k = 0; const O = __one, step = () => { O.tick(1 / 60); return k++ < 60 * 300; };
      while (step() && O.state.mode === 'play') { const s = O.state, seg = O.segs()[s.at]; if (!s.point || s.point.age < 2.1) continue; if (s.at < 2 && s.point.i === seg.right) { O.press(); continue; } if (s.at < 2) continue; // the first three-way choice
        const was = seg.shut.size; if (s.point.i === seg.right || seg.shut.has(s.point.i)) continue; const i = s.point.i; O.press(); while (step() && !O.state.point); out.push([i, O.state.point.i, seg.shut.has(i), seg.marks[i].x.visible]); if (was) break; } return out; });
    assert.equal(r.length, 2); for (const [i, next, shut] of r) { assert.ok(shut); assert.notEqual(next, i); } assert.ok(!r.slice(0, 1).some(([i]) => i === r[1][1]), 'both blocked paths are skipped'); await go(p, 1); await p.close();
  },
  async 'stray presses: early, held and shaky presses count once'(open) {
    const p = await open({ ready: 1 }); await go(p, 1); await p.keyboard.press('Space'); assert.ok((await go(p, 0.1)).point, 'a press in the first two seconds does nothing');
    await go(p, 3); await p.keyboard.down('Enter'); await p.keyboard.down('Enter'); await p.keyboard.down('Enter'); let r = await go(p, 0.05); assert.equal(r.point, null); r = await go(p, 2); assert.equal(r.mode, 'play'); await p.keyboard.up('Enter');
    await go(p, 4); await p.keyboard.press('Space'); const jobs = (await go(p, 0.05)).jobs; await go(p, 0.3); await p.keyboard.press('Space'); await p.keyboard.press('Space'); r = await go(p, 0.05); assert.ok(r.jobs > 0 && r.jobs <= jobs); await p.close();
  },
  async 'first start: three presses set the wait, then play begins. Then Enter alone reaches the original game, and it remembers the mode'(open) {
    const p = await open({}, 'index.html?tv'); await p.evaluate(() => localStorage.setItem('ls-best', '37'));
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await p.waitForURL(/\/one\/.*tv/); await p.goto(p.url().split('#')[0] + '#test'); await p.reload(); await p.waitForFunction(() => window.__one);
    for (const wait of [3, 5, 4]) { await p.evaluate(() => { while (!__one.state.point) __one.tick(1 / 60); }); await go(p, wait); await p.keyboard.press('Enter'); await go(p, 0.1); }
    let r = await go(p, 5); assert.equal(r.mode, 'play'); assert.equal(await p.evaluate(() => __one.set.wait), 8, 'slowest 5 s, times 1.5, rounded up');
    await p.goto(p.url().replace('one/index.html', '')); await p.waitForURL(/\/one\//); await p.waitForFunction(() => window.__one); assert.equal((await go(p, 0.1)).mode, 'title');
    await p.evaluate(() => { while (__one.state.point.i !== 4) __one.tick(1 / 60); for (let i = 0; i < 30; i++) __one.tick(1 / 60); }); await p.keyboard.press('Enter'); await go(p, 2).catch(() => {}); await p.waitForURL(/\/index\.html\?pick/); await p.waitForFunction(() => window.__game);
    assert.equal(await p.evaluate(() => localStorage.getItem('ls-best')), '37'); assert.equal(await p.evaluate(() => localStorage.getItem('ls-mode')), ''); await p.close();
  },
  async 'every menu line can be reached and nothing leaves the safe area'(open) {
    for (const [w, h] of [[1920, 1080], [960, 540], [390, 844], [844, 390], [1024, 768]]) { const p = await open({ ready: 1, street: 6 }); await p.setViewportSize({ width: w, height: h }); await go(p, 0.1);
      const fits = where => p.evaluate(([where, w, h]) => { const c = document.getElementById('card').getBoundingClientRect(), out = c.top < h * .02 || c.bottom > h * .98 || c.left < w * .04 || c.right > w * .96, f = parseFloat(getComputedStyle(document.querySelector('#items div')).fontSize); return out || f < 16 ? `${where} at ${w}x${h}: ${[c.top, c.bottom, f].map(Math.round)}` : ''; }, [where, w, h]);
      const bad = [await fits('title')]; await p.evaluate(() => { while (__one.state.point.i !== 2) __one.tick(1 / 60); __one.tick(2.1); __one.press(); __one.tick(1 / 60); }); bad.push(await fits('settings')); assert.deepEqual(bad.filter(Boolean), []); await p.close(); }
  },
  async 'the TV remote and Back'(open) {
    const p = await open({ ready: 1 }); const back = () => p.evaluate(() => window.lsBack()); await go(p, 3); await p.evaluate(() => { onRemoteKey(1, 'Enter', true); onRemoteKey(1, 'Enter', true); onRemoteKey(1, 'Enter', false); }); assert.equal((await go(p, 5)).mode, 'play');
    assert.equal(await back(), true); assert.equal((await go(p, 0.1)).mode, 'pause'); assert.equal(await back(), true); assert.equal((await go(p, 3)).mode, 'title'); assert.equal(await back(), false, 'Back on the title closes the app'); await p.close();
  },
};
server.listen(0, async () => {
  const b = await chromium.launch(); let bad = 0;
  await Promise.all(Object.entries(TESTS).map(async ([name, run]) => { const errors = [];
    const open = async (saves, page = 'one/index.html#test') => { const c = await b.newContext({ viewport: { width: 640, height: 360 } }), p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); await p.addInitScript(s => { if (sessionStorage.getItem('set')) return; sessionStorage.setItem('set', 1); for (const k in s) localStorage.setItem('ls1-' + k, s[k]); }, saves); await p.goto(`http://localhost:${server.address().port}/${page}`); await p.waitForFunction(() => window.__one || window.__game); return p; };
    try { await run(open); assert.deepEqual(errors, []); console.log('ok  ', name); } catch (e) { bad++; console.log('FAIL', name, '\n    ', e.message.split('\n').slice(0, 6).join('\n     ')); } }));
  await b.close(); server.close(); process.exit(bad ? 1 : 0);
});
