// Plays Leap Street's Hop and Relay with the remote's keys and with touch: node tools/leap-play.mjs
// The game's clock is moved by hand, so only the short waits for a card are real time. The one-button mode has its own test, tools/calm/play.cjs.
import assert from 'node:assert'; import { open } from './leap-page.mjs';
const ok = (v, m) => assert.ok(v, m), is = assert.equal;
const TESTS = {
  async 'every stretch of street can be crossed, and starts gently'() {
    const o = await open(); const r = await o.page.evaluate(() => {
      const G = __leap, bad = [], early = [];
      for (let n = 0; n < 25; n++) { G.start(); const P = G.P;
        for (let i = 1; i <= 120; i++) { P.r = i; P.x = 0; P.hop = P.ride = null; G.scroll = i - 2; for (const row of G.rows.values()) { row.movers.length = 0; if (row.train) { row.timer = 99; row.train.active = false; } if (row.type === 'river') row.type = 'test'; } G.step(); // (no traffic and no water: this looks at what stands in the way)
          const row = G.rows.get(i); if (!row) { bad.push('no row ' + i); break; } if (row.blocked.size > 4) bad.push('row ' + i + ' is shut'); if (i < 12 && row.train) early.push(i); }
        for (let i = 100; i <= 142; i++) if (!G.rows.has(i) && i > 113) bad.push('gap at ' + i); }
      return { bad, early }; });
    assert.deepEqual(r, { bad: [], early: [] }); assert.deepEqual(o.errors, []); await o.close();
  },
  async 'standing still: a warning comes first, then the run ends. Hopping on clears it'() {
    const o = await open({ url: 'index.html?tv' }), { page } = o; await page.keyboard.press('Enter');
    const r = await page.evaluate(() => { const G = __leap, warn = () => document.getElementById('band').classList.contains('warn') && !document.getElementById('band').classList.contains('off'); for (let i = 1; i < 9; i++) G.lay(i, 'grass'); let k = 0, first = null;
      while (G.state === 'play' && k++ < 60 * 40) { G.step(); if (warn() && first === null) first = k / 60; } const end = k / 60; G.start(); for (let i = 1; i < 9; i++) G.lay(i, 'grass'); G.act(0, 1); while (!warn()) G.step(); for (const row of G.rows.values()) row.blocked.clear(); G.act(0, 1); for (let i = 0; i < 12; i++) G.step(); G.act(0, 1); for (let i = 0; i < 12; i++) G.step(); return { first, end, why: 'slow', still: warn() }; });
    ok(r.end - r.first > 2.5 && r.end - r.first < 4.5, `warned ${(r.end - r.first).toFixed(1)} s before the end`); is(r.still, false); await o.close();
  },
  async 'log ends are kind, and the bank is never outside the street'() {
    const o = await open(); const r = await o.page.evaluate(() => {
      const G = __leap, out = []; const river = () => { G.start(); G.lay(4, 'grass'); G.P.r = 4; G.lay(5, 'river'); G.rows.get(5).speed = 0; const m = G.rows.get(5).movers; m.length = 1; return m[0]; };
      let m = river(); m.x = -m.len / 2 - 0.15; G.act(0, 1); for (let i = 0; i < 12; i++) G.step(); out.push(G.P.dead); // a toe over the end
      m = river(); m.x = -m.len / 2 - 0.5; G.act(0, 1); for (let i = 0; i < 12; i++) G.step(); out.push(G.P.dead);   // clearly in the water
      m = river(); m.x = 0; G.lay(6, 'grass'); G.act(0, 1); for (let i = 0; i < 12; i++) G.step(); m.x = 4.5; G.P.ride.off = 0; G.rows.get(6).blocked.clear(); G.rows.get(6).blocked.add(-4); G.P.x = 4.5; G.act(0, 1); for (let i = 0; i < 12; i++) G.step(); out.push(G.P.x); return out; });
    is(r[0], null); is(r[1], 'water'); is(r[2], 4); await o.close();
  },
  async 'Relay: six hoppers, one street; the next one starts on grass behind the crash'() {
    const o = await open({ url: 'index.html?tv', saves: { 'ls-best': '30' } }), { page } = o; await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter');
    for (let k = 0; k < 6; k++) {
      const at = await page.evaluate(() => { const G = __leap, P = G.P, from = P.r; for (let i = from + 1; i <= from + 9; i++) { const row = G.rows.get(i); row.movers.length = 0; if (row.type === 'river') { row.type = 'x'; } if (row.train) { row.timer = 99; row.train.active = false; row.warn = 0; } P.ride = null; P.hop = { t: 0.95, fx: 0, tx: 0, fr: i - 1, tr: i }; G.step(); } return { r: P.r, state: G.state }; });
      is(at.state, 'play'); await page.evaluate(() => __leap.kill('car')); is(await page.evaluate(() => __leap.state), k < 5 ? 'pass' : 'dead'); await page.keyboard.press('Enter'); is(await page.evaluate(() => __leap.state), k < 5 ? 'pass' : 'dead', 'a press meant as a hop does not start the next one');
      await page.waitForTimeout(1050); if (k === 5) break;
      ok((await page.textContent('#newbest')).includes(`Hopper ${k + 2} of 6`)); if (k === 1) { await page.keyboard.press('Escape'); is(await page.evaluate(() => __leap.state), 'pause'); await page.keyboard.press('Enter'); is(await page.evaluate(() => __leap.state), 'pass'); }
      await page.keyboard.press('Enter'); const s = await page.evaluate(() => { const G = __leap; G.step(); return { r: G.P.r, type: G.rows.get(G.P.r).type, blocked: G.rows.get(G.P.r).blocked.has(G.P.x), rows: [...Array(8)].every((_, i) => G.rows.has(G.P.r - i)), state: G.state }; });
      is(s.state, 'play'); is(s.type, 'grass'); is(s.blocked, false); ok(s.rows); ok(s.r <= at.r && s.r >= at.r - 7, `from ${at.r} back to ${s.r}`);
      await page.evaluate(() => { for (let i = 0; i < 60 * 20; i++) __leap.step(); }); is(await page.evaluate(() => __leap.state), 'play', 'nothing hurries a hopper who has not hopped yet');
    }
    const s = await page.evaluate(() => ({ score: __leap.score, best: localStorage.getItem('ls-best'), relay: localStorage.getItem('ls-relay'), today: JSON.parse(localStorage.getItem('ls-together')).hops, final: document.getElementById('final').textContent }));
    is(s.best, '30', "Hop's best is left alone"); is(+s.relay, s.score); is(s.today, s.score); is(+s.final, s.score); assert.deepEqual(o.errors, []); await o.close();
  },
  async 'Back: pauses, then the menu, then out. The run waits; sound stays off when switched off'() {
    const o = await open({ url: 'index.html?tv' }), { page } = o, st = () => page.evaluate(() => __leap.state), back = () => page.evaluate(() => window.lsBack());
    is(await back(), false); await page.evaluate(() => onRemoteKey(1, 'Enter', true)); is(await st(), 'play'); is(await back(), true); is(await st(), 'pause');
    const z = () => page.evaluate(() => { const m = [...__leap.rows.values()].find((r) => r.movers.length).movers[0].x; for (let i = 0; i < 600; i++) __leap.step(); return m; }); is(await z(), await z(), 'traffic stands still'); is(await st(), 'pause');
    await page.evaluate(() => onRemoteKey(1, 'ArrowDown', true)); await page.evaluate(() => onRemoteKey(1, 'Enter', true)); is(await page.textContent('#pSound'), 'Sound: off'); is(await page.evaluate(() => localStorage.getItem('ls-sound')), 'off');
    await page.evaluate(() => { onRemoteKey(1, 'ArrowUp', true); onRemoteKey(1, 'Enter', true); }); is(await st(), 'play'); await back(); is(await back(), true); is(await st(), 'title'); is(await back(), false);
    await page.reload(); await page.waitForFunction(() => window.__leap); await page.keyboard.press('Enter'); await page.keyboard.press('Escape'); is(await page.textContent('#pSound'), 'Sound: off'); await o.close();
  },
  async 'touch: the buttons do what they say, on a phone both ways round'() {
    for (const size of [[390, 844], [844, 390]]) {
      const o = await open({ size, hasTouch: true, isMobile: true, saves: { 'ls-best': '12' } }), { page } = o, st = () => page.evaluate(() => __leap.state);
      const inside = (where) => page.evaluate((where) => [...document.querySelectorAll('.card:not(.hide), .card:not(.hide) .tap, #pause, #crew, #band:not(.off)')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight); }).map((e) => where + ': ' + (e.id || e.className)), where);
      const bad = [...await inside('title')]; await page.tap('#mRelay'); is(await st(), 'play'); bad.push(...await inside('play')); ok(await page.evaluate(() => document.querySelectorAll('#crew svg').length === 6)); await page.tap('#pause'); is(await st(), 'pause'); bad.push(...await inside('pause'));
      await page.touchscreen.tap(10, size[1] - 10); is(await st(), 'pause', 'a tap beside the menu does nothing'); await page.tap('#pMenu'); is(await st(), 'title'); await page.tap('#mHop'); is(await st(), 'play');
      await page.evaluate(() => __leap.kill('water')); await page.waitForTimeout(1100); bad.push(...await inside('end')); ok(/12 more|for a new best|Best 12/.test(await page.textContent('#newbest'))); await page.tap('#games'); is(await st(), 'title'); await page.touchscreen.tap(20, 200); is(await st(), 'play');
      assert.deepEqual(bad, []); assert.deepEqual(o.errors, []); await o.close();
    }
  },
  async 'Together today: both modes add up, damaged and old saves start again'() {
    const old = await open({ saves: { 'ls-together': JSON.stringify({ day: 'long ago', hops: 900 }) } }); const read = (o) => o.page.evaluate(async () => { const { together } = await import('./together.js'); return [together(), together(45), together(10), together(0)]; });
    const [a, b, c, d] = await read(old); is(a.hops, 0); is(b.hops, 45); is(b.reached, 0); is(c.reached, 50); is(c.goal, 100); is(d.hops, 55); is(d.reached, 0);
    const one = await open({ url: 'one/index.html#test', saves: { 'ls-together': '{oops', 'ls1-ready': '1', 'ls1-set': JSON.stringify({ level: 'Stroll', wait: 2 }) } });
    const n = await one.page.evaluate(() => { const O = __one; for (let i = 0; i < 180; i++) O.tick(1 / 60); O.press(); for (let i = 0; i < 180; i++) O.tick(1 / 60); let k = 0; while (O.state.mode === 'play' && k++ < 60 * 600) { O.tick(1 / 60); const s = O.state; if (s.point && s.point.age > 2 && s.point.i === O.segs()[s.at].right) O.press(); } return [document.getElementById('note').textContent, JSON.parse(localStorage.getItem('ls-together')).hops]; });
    is(n[1], 64); ok(n[0].includes('64 hops'), n[0]); assert.deepEqual([...old.errors, ...one.errors], []); await old.close(); await one.close();
  },
  async 'a train: lamps lit and both gates down before it comes, and up again after'() {
    const o = await open(); const r = await o.page.evaluate(() => { const G = __leap; G.start(); const row = G.lay(4, 'rails'); row.timer = 0.02; const up = row.gates.map((g) => g.rotation.z > 1); for (let i = 0; i < 40; i++) G.step(); const down = row.gates.map((g) => g.rotation.z < 0.05), coming = !row.train.active, lit = row.lightMat.color.getHex(); while (row.timer <= 0 || row.train.active) G.step(); for (let i = 0; i < 30; i++) G.step(); return { up, down, coming, lit, after: row.gates.map((g) => g.rotation.z > 1) }; });
    assert.deepEqual(r, { up: [true, true], down: [true, true], coming: true, lit: 0xffb020, after: [true, true] }); await o.close();
  },
};
let bad = 0; const queue = Object.entries(TESTS);
await Promise.all([0, 1, 2].map(async () => { for (let t; (t = queue.shift());) try { await t[1](); console.log('ok  ', t[0]); } catch (e) { bad++; console.log('FAIL', t[0], '\n    ', e.message.split('\n').slice(0, 8).join('\n     ')); } }));
process.exit(bad ? 1 : 0);
