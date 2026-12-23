// node play/shots.mjs [game ...]: store screenshots of the real games, from the built apps. Out: play/build/store/<app>/.
// TV and tablet 1920x1080, phone 1080x1920. Run node play/sync.mjs first.
import fs from 'node:fs';
import path from 'node:path';
import { compile, device, launch, games, apps, PLAY } from './tests/kit.mjs';

compile();
const browser = await launch(), want = process.argv.slice(2);
const tap = (d, x, y) => d.page.touchscreen.tap(x, y), wait = (d, ms) => d.page.waitForTimeout(ms);
// How to get each game to a moment worth showing: on the TV with the remote, on a phone with a finger.
const PLAYS = {
  'sprout-swap': { async tv(d) { for (let i = 0; i < 2; i++) { await d.key('Enter'); await wait(d, 1500); } }, async phone(d) { await d.page.evaluate(() => ssDebug.startLevel(3)); await wait(d, 1500); for (let i = 0; i < 2 && await d.page.evaluate(() => ssDebug.mode !== 'play'); i++) { await tap(d, 180, 480); await wait(d, 900); } } },
  'fence-hoppers': { async tv(d) { await d.page.evaluate(() => { fhDebug.begin(); fhDebug.setBots({ skill: 1 }); }); await wait(d, 14000); }, async phone(d) { await this.tv(d); } },
  'leap-street': { async tv(d) { for (let i = 0; i < 5; i++) { await d.key('Enter'); await wait(d, 350); } }, async phone(d) { for (let i = 0; i < 4; i++) { await tap(d, 180, 420); await wait(d, 350); } } },
  'riff-pals': { async tv(d) { for (let i = 0; i < 2; i++) { await d.key('Enter'); await wait(d, 900); } await wait(d, 9000); }, async phone(d) { await d.page.click('[data-act="songs"]'); await wait(d, 900); await d.page.click('[data-act="song"]'); await wait(d, 9000); } },
  'clunker-dash': { async tv(d) { await d.key('Enter'); await wait(d, 1500); await d.page.evaluate(() => { onRemoteKey(1, 'Enter', true); }); await wait(d, 900); await d.page.evaluate(() => onRemoteKey(1, 'Enter', false)); await wait(d, 3500); }, async phone(d) { await this.tv(d); } },
  'house-horde': { async tv(d) { for (let i = 0; i < 2; i++) { await d.key('Enter'); await wait(d, 1500); } await wait(d, 6000); }, async phone(d) { await d.page.getByText('Play level 1').click(); await wait(d, 7000); } },
};
const out = [];
for (const [app, a] of Object.entries(apps)) if (a.games.length === 1 && (!want.length || want.includes(a.games[0]))) {
  const g = a.games[0];
  for (const [kind, o] of [['tv', { tv: true, w: 1920, h: 1080 }], ['phone', { w: 360, h: 640, dpr: 3, touch: true }]]) {
    const d = await device(browser, app, o); await d.open(games[g].start); await wait(d, 4000);
    if (kind === 'phone') await d.page.evaluate(() => document.querySelector('[aria-label="Privacy and credits"]')?.remove());
    const dir = path.join(PLAY, 'build/store', app); fs.mkdirSync(dir, { recursive: true });
    const shot = n => d.page.screenshot({ path: path.join(dir, `${kind}-${n}.jpg`), type: 'jpeg', quality: 88 }); await shot(1);
    try { await PLAYS[g][kind](d); } catch (e) { console.log(g, kind, e.message.split('\n')[0]); } await shot(2);
    if (d.errors.length) console.log(g, kind, d.errors); await d.close();
  }
}
await browser.close();
