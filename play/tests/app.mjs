// node play/tests/app.mjs [app ...] [game ...]: every app opens on a TV with only a remote, and on a phone and a tablet. On the TV,
// OK starts a game and Back leads home again: out of the round, out of the game, and never stuck.
// An app with many games can be split over several runs at once by naming games, such as gameroom riff-pals leap-street.
// Pictures land in play/build/shots/. Run node play/sync.mjs first.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { compile, device, launch, games, apps, origin, PLAY } from './kit.mjs';

compile();
const SHOTS = path.join(PLAY, 'build/shots'); fs.mkdirSync(SHOTS, { recursive: true });
const browser = await launch(), only = process.argv.slice(2).filter(g => games[g]), want = process.argv.slice(2).filter(g => !games[g]), clean = (d, who) => assert.deepEqual([d.errors, d.outside, d.missing], [[], [], []], who);
const shot = (d, name) => d.page.screenshot({ path: path.join(SHOTS, name + '.png') });
async function backHome(d, who) { let n = 0; while (await d.back()) { assert.ok(++n < 6, who + ': Back never gets home'); await d.page.waitForTimeout(700); } return n; }

for (const [app, a] of Object.entries(apps)) {
  if (want.length && !want.includes(app)) continue;
  const tv = await device(browser, app, { tv: true });
  for (const g of a.games) {
    if (only.length && !only.includes(g)) continue;
    if (a.start) { // from the picker, with the remote
      await tv.open(a.start); await tv.page.waitForTimeout(600);
      const hrefs = await tv.page.$$eval('a', l => l.filter(e => e.offsetWidth).map(e => e.href)); assert.equal(hrefs.length, a.games.length, 'one card per game');
      assert.equal(await tv.back(), false, 'Back in the picker closes the app');
      const to = origin + games[g].start.replace('index.html', '');
      const way = () => tv.page.evaluate(to => { // which arrow leads there: first the right row, then along it
        const at = document.activeElement.getBoundingClientRect(), b = [...document.querySelectorAll('#games a')].find(e => e.href.startsWith(to)).getBoundingClientRect();
        return Math.abs(b.y - at.y) > b.height / 2 ? (b.y > at.y ? 'Down' : 'Up') : b.x > at.x ? 'Right' : 'Left'; }, to);
      for (let n = 0; n < 12 && !(await tv.page.evaluate(() => document.activeElement.href || '')).startsWith(to); n++) await tv.key('Arrow' + await way());
      assert.ok((await tv.page.evaluate(() => document.activeElement.href || '')).startsWith(to), 'the remote reaches ' + g);
      await Promise.all([tv.page.waitForURL(u => u.href.startsWith(to)), tv.key('Enter')]);
    }
    await tv.open(games[g].start); await tv.page.waitForTimeout(3000); // the app adds ?tv itself
    assert.equal(await tv.back(), false, g + ': Back on the title leaves the game'); await tv.page.waitForTimeout(300);
    await tv.open(games[g].start); await tv.page.waitForTimeout(2500);
    for (let n = 0; n < 3; n++) { await tv.key('Enter'); await tv.page.waitForTimeout(900); }
    await tv.page.waitForTimeout(1500); if (!a.start) await shot(tv, app + '-tv-play');
    const hints = await tv.page.evaluate(() => __hints); assert.ok(hints.every(h => h === (g === 'riff-pals' ? 'interactive' : 'playback')), `${g} asks for the TV's roomier sound, Riff Pals for the quick one: ${hints}`);
    const n = await backHome(tv, g); if (g !== 'leap-street') assert.ok(n > 0, g + ': Back pauses first'); // (a Leap Street run is over in seconds and has no pause)
     console.log(app, g, 'Back presses to get out of a round:', n + 1);
  }
  if (a.family && (!only.length || only.includes('skewer-crew'))) { // Skewer Crew is made for touch: the ring reaches the food, the knife, and another station
    await tv.open(a.start); await tv.open(games['skewer-crew'].start); await tv.page.waitForTimeout(1500); await tv.key('Enter'); await tv.page.waitForTimeout(1500);
    const ringOn = () => tv.page.evaluate(() => { const r = [...document.body.children].at(-1).getBoundingClientRect(), t = __skewer.next.getBoundingClientRect(); return Math.hypot(r.x + r.width / 2 - t.x - t.width / 2, r.y + r.height / 2 - t.y - t.height / 2) < 4; });
    assert.ok(await ringOn(), 'the ring starts on the food the game asks for'); await shot(tv, 'skewer-remote-start');
    for (let n = 0; n < 3; n++) { await tv.key('Enter'); await tv.page.waitForTimeout(300); if (await tv.page.evaluate(() => !!__skewer.night.prep.board)) break; await tv.key('ArrowRight'); } // the food the order asks for
    assert.ok(await tv.page.evaluate(() => { const r = [...document.body.children].at(-1).getBoundingClientRect(), z = document.querySelector('[data-zone]').getBoundingClientRect(); return Math.hypot(r.x + r.width / 2 - z.x - z.width / 2, r.y + r.height / 2 - z.y - z.height / 2) < 4; }), 'after the right food the ring goes to the board by itself');
    const cut = await tv.page.evaluate(() => { const cuts = () => (__skewer.night.prep.board?.cuts || []).filter(Boolean).length, was = cuts(); thsKey(1, 'Enter', true); return cuts() - was; });
    assert.equal(cut, 1, 'OK cuts the food once'); await shot(tv, 'skewer-remote');
    for (const k of ['ArrowDown', 'ArrowDown', 'ArrowRight', 'Enter']) { await tv.key(k); await tv.page.waitForTimeout(200); }
    assert.notEqual(await tv.page.evaluate(() => __skewer.snapshot.station), 'prep', 'the remote changes station');
    // Sauce: the arrows pick the first pot, then OK alone does the rest. When the next skewer needs another sauce the ring goes to that pot
    // by itself, and nothing is brushed with the old one.
    await tv.key('3'); await tv.page.waitForTimeout(400);
    const look = () => tv.page.evaluate(() => {
      const r = [...document.body.children].at(-1).getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('button, [data-zone]');
      const n = __skewer.night, c = n.sauce.cur, sauce = c && n.items.find(i => i.id === c.item).sauce;
      return { at: e?.dataset.zone ? 'board' : e?.matches('.tool') ? e.dataset.v : 'other', c, sauce, brush: n.sauce.brush };
    });
    let turns = 0, wrong = 0, lost = 0, was = null, s = await look();
    for (const end = Date.now() + 120000; turns < 3 && Date.now() < end; s = await look()) {
      if (!s.c) { await tv.page.waitForTimeout(80); continue; }
      if (!s.brush && s.at !== s.sauce) { await tv.key(s.at === 'other' ? 'ArrowUp' : s.at === 'board' ? 'ArrowDown' : 'ArrowRight'); await tv.page.waitForTimeout(60); continue; }
      if (s.brush && s.brush !== s.sauce && was !== s.c.item) { was = s.c.item; turns++; await tv.page.waitForTimeout(400); if ((await look()).at !== s.sauce) lost++; } // time for the ring to move
      await tv.key('Enter'); await tv.page.waitForTimeout(60);
      const { c } = await look(); if (c && c.item === s.c.item && (c.missed || c.painted.some(p => p && p !== s.sauce))) wrong++;
    }
    assert.equal(turns, 3, 'three times the next skewer needed another sauce'); assert.deepEqual([lost, wrong], [0, 0], 'the ring was on the right pot each time, and nothing got the wrong sauce'); await shot(tv, 'skewer-remote-sauce');
    const ringAt = s => tv.page.evaluate(s => { const r = [...document.body.children].at(-1).getBoundingClientRect(), t = document.querySelector(s).getBoundingClientRect(); return Math.hypot(r.x + r.width / 2 - t.x - t.width / 2, r.y + r.height / 2 - t.y - t.height / 2); }, s);
    assert.ok(await tv.back(), 'Back opens the card'); await tv.page.waitForTimeout(1500); assert.ok(await ringAt('#go') < 4, 'the ring goes to the button on a card'); await tv.key('Enter'); await tv.page.waitForTimeout(500); assert.ok(await tv.page.evaluate(() => home.hidden), 'OK closes the card');
    await tv.page.evaluate(() => { location.hash = 'tv,noring'; }); await tv.page.waitForTimeout(400); assert.ok(await tv.page.evaluate(() => [...document.body.children].at(-1).hidden), 'noring hides the ring');
    // House Horde's Clone style is its own page, with the same remote and phones
    await tv.open('clone.html'); await tv.page.waitForTimeout(2500); await tv.key('Enter'); await tv.page.waitForTimeout(2500); await shot(tv, 'clone-tv'); assert.ok(tv.base, 'Clone takes phones'); console.log(app, 'clone', await backHome(tv, 'clone') + 1);
  }
  clean(tv, app + ' on a TV'); await tv.close();
  if (!only.length || only.includes(a.games[0])) for (const [name, w, h] of [['phone', 390, 844], ['wide', 844, 390], ['tablet', 1180, 820]]) {
    const d = await device(browser, app, { w, h, touch: true }); await d.open(a.start || games[a.games[0]].start); await d.page.waitForTimeout(2500);
    const over = await d.page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight]);
    assert.ok(over[0] <= 1 && over[1] <= 1, `${app} ${name} scrolls: ${over}`); await shot(d, `${app}-${name}`); 
    if (name === 'phone') { // the small i, and home again
      await d.page.getByLabel('Privacy and credits').click(); await d.page.waitForURL(/about/); assert.match(await d.page.textContent('body'), /collect nothing[\s\S]*Open Font License/i);
      await shot(d, app + '-about'); assert.equal(await d.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); await d.page.click('.home'); await d.page.waitForURL(u => !/about/.test(u.href));
    }
    clean(d, `${app} on a ${name}`); await d.close();
  }
  console.log('ok', app);
}
await browser.close();
