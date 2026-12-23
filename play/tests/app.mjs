// node play/tests/app.mjs [app ...]: every app opens on a TV with only a remote, and on a phone and a tablet. On the TV,
// OK starts a game and Back leads home again: out of the round, out of the game, and never stuck.
// Pictures land in play/build/shots/. Run node play/sync.mjs first.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { compile, device, launch, games, apps, origin, PLAY } from './kit.mjs';

compile();
const SHOTS = path.join(PLAY, 'build/shots'); fs.mkdirSync(SHOTS, { recursive: true });
const browser = await launch(), want = process.argv.slice(2), clean = (d, who) => assert.deepEqual([d.errors, d.outside, d.missing], [[], [], []], who);
const shot = (d, name) => d.page.screenshot({ path: path.join(SHOTS, name + '.png') });
async function backHome(d, who) { let n = 0; while (await d.back()) { assert.ok(++n < 6, who + ': Back never gets home'); await d.page.waitForTimeout(700); } return n; }

for (const [app, a] of Object.entries(apps)) {
  if (want.length && !want.includes(app)) continue;
  const tv = await device(browser, app, { tv: true });
  for (const [i, g] of a.games.entries()) {
    if (a.start) { // from the picker, with the remote
      await tv.open(a.start); await tv.page.waitForTimeout(600);
      const hrefs = await tv.page.$$eval('a', l => l.filter(e => e.offsetWidth).map(e => e.href)); assert.equal(hrefs.length, a.games.length, 'one card per game');
      assert.equal(await tv.back(), false, 'Back in the picker closes the app');
      const to = origin + games[g].start.replace('index.html', '');
      for (let n = 0; n < 18 && !(await tv.page.evaluate(() => document.activeElement.href || '')).startsWith(to); n++) await tv.key('Arrow' + ['Left', 'Left', 'Down', 'Right', 'Right', 'Up'][n % 6]);
      assert.ok((await tv.page.evaluate(() => document.activeElement.href || '')).startsWith(to), 'the remote reaches ' + g);
      await Promise.all([tv.page.waitForURL(u => u.href.startsWith(to)), tv.key('Enter')]);
    }
    await tv.open(games[g].start); await tv.page.waitForTimeout(3000); // the app adds ?tv itself
    assert.equal(await tv.back(), false, g + ': Back on the title leaves the game'); await tv.page.waitForTimeout(300);
    await tv.open(games[g].start); await tv.page.waitForTimeout(2500);
    for (let n = 0; n < 3; n++) { await tv.key('Enter'); await tv.page.waitForTimeout(900); }
    await tv.page.waitForTimeout(1500); if (!a.start) await shot(tv, app + '-tv-play');
    const n = await backHome(tv, g); if (g !== 'leap-street') assert.ok(n > 0, g + ': Back pauses first'); // (a Leap Street run is over in seconds and has no pause)
     console.log(app, g, 'Back presses to get out of a round:', n + 1);
  }
  clean(tv, app + ' on a TV'); await tv.close();
  for (const [name, w, h] of [['phone', 390, 844], ['wide', 844, 390], ['tablet', 1180, 820]]) {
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
