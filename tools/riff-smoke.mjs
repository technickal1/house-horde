// Riff Pals browser test: a bot plays a quick song on time (expects 3 stars), the TV remote drives the menus, a song
// file loads and plays, practice mode runs, and the timing check measures a known delay.
// Serve the repo first:  python3 -m http.server 8765   then:  node tools/riff-smoke.mjs [http://localhost:8765/]
// Screenshots go to /tmp/riff-*.png.
import { createRequire } from 'module';
import assert from 'assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = (process.argv[2] || 'http://localhost:8765/') + 'riff-pals/';
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [];
const page = async (url, opts) => {
  const p = await b.newPage(opts);
  p.on('pageerror', e => errors.push(url + ': ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errors.push(url + ': ' + m.text()); });
  await p.routeWebSocket(/mqtt|wss:/, () => {}); // (no pairing here: tools/riff-party.mjs and tools/pair-test.mjs do that)
  await p.goto(BASE + url);
  await p.waitForFunction(() => window.rpDebug && rpDebug.mode === 'title');
  await p.evaluate(() => { rpDebug.save.lat = 0; });
  return p;
};
// the bot: presses each note when the song clock reaches it
const bot = () => { window.rpBot = setInterval(() => { const r = rpDebug.run; if (!r) return; const t = rpDebug.songTime(); for (const n of r.round.notes) if (n.g < 0 && !n.botted && t >= n.t - 0.003) { n.botted = true; rpDebug.press(n.s); } }, 3); };

// 1. TV: the remote picks Play, then the first song; the bot plays a fast made-in-code song and earns 3 stars
const tv = await page('index.html?tv', { viewport: { width: 1920, height: 1080 } });
await tv.evaluate(() => onRemoteKey(0, 'Enter', true));
assert.equal(await tv.evaluate(() => rpDebug.mode), 'songs');
await tv.evaluate(() => { onRemoteKey(0, 'Back', true); });
assert.equal(await tv.evaluate(() => rpDebug.mode), 'title');
await tv.evaluate(bot);
// the three play styles (Falling, Sliding, Copy me) share the rules; the bot gets every note in each
for (const style of ['fall', 'slide']) {
  await tv.evaluate(s => { rpDebug.setStyle(s); rpDebug.startSong({ id: 'test', name: 'Test', by: 'bot', bpm: 180, lines: 2, seed: 3, style: rpDebug.KITCHEN }); }, style);
  await tv.waitForTimeout(5200);
  await tv.screenshot({ path: `/tmp/riff-tv-${style}.png` });
  await tv.waitForFunction(() => rpDebug.mode === 'end', null, { timeout: 30000 });
  const c = await tv.evaluate(() => rpDebug.run.round.counts); console.log(style, c); assert.equal(c[3], 0);
}
await tv.evaluate(() => { rpDebug.setStyle('copy'); rpDebug.startSong({ id: 'test', name: 'Test', by: 'bot', bpm: 180, lines: 4, seed: 7, style: rpDebug.KITCHEN }); });
await tv.waitForTimeout(9000);
await tv.screenshot({ path: '/tmp/riff-tv-play.png' });
await tv.waitForFunction(() => rpDebug.mode === 'end', null, { timeout: 30000 });
const res = await tv.evaluate(() => ({ counts: rpDebug.run.round.counts, stars: rpDebug.run.round.stars(), groove: rpDebug.run.round.groove, best: rpDebug.save.best['test-normal'] }));
console.log('bot run', res);
assert.equal(res.counts[3], 0, 'no misses'); assert.equal(res.stars, 3); assert.ok(res.best > 0);
await tv.waitForTimeout(1200);
await tv.screenshot({ path: '/tmp/riff-tv-end.png' });
// Back from the end card goes home
await tv.evaluate(() => onRemoteKey(0, 'Back', true));
assert.equal(await tv.evaluate(() => rpDebug.mode), 'title');

// 2. a song file loads and plays in time (the bot keeps hitting)
await tv.evaluate(() => rpDebug.startSong(rpDebug.SONGS.find(s => s.id === 'funk')));
await tv.waitForFunction(() => rpDebug.run && rpDebug.run.buf, null, { timeout: 20000 });
await tv.waitForFunction(() => rpDebug.songTime() > 14, null, { timeout: 30000 });
const funk = await tv.evaluate(() => ({ lines: rpDebug.run.song.lines.length, counts: rpDebug.run.round.counts }));
console.log('funk', funk); assert.ok(funk.lines >= 12); assert.ok(funk.counts[0] > 0 && funk.counts[3] === 0);
await tv.screenshot({ path: '/tmp/riff-tv-funk.png' });
// pause freezes the clock, resume counts one bar and starts the line over
await tv.evaluate(() => onRemoteKey(0, 'Back', true));
const t1 = await tv.evaluate(() => rpDebug.songTime()); await tv.waitForTimeout(600);
assert.equal(await tv.evaluate(() => rpDebug.songTime()), t1, 'paused');
await tv.screenshot({ path: '/tmp/riff-tv-pause.png' });
await tv.evaluate(() => onRemoteKey(0, 'Enter', true));
await tv.waitForFunction(() => rpDebug.run.pt === null);
const t2 = await tv.evaluate(() => rpDebug.songTime()), bar = await tv.evaluate(() => 4 * rpDebug.run.spb);
assert.ok(t2 < t1 && t2 > t1 - 3.5 * bar, 'went back to the start of the line: ' + t1 + ' -> ' + t2);
await tv.waitForFunction(t => rpDebug.songTime() > t + 1, t1, { timeout: 20000 });
assert.equal(await tv.evaluate(() => rpDebug.run.round.counts[3]), 0, 'nothing is missed over a pause');
await tv.evaluate(() => clearInterval(window.rpBot));

// 3. practice on a phone: options card, Go, lines run with the click
const ph = await page('index.html', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
await ph.screenshot({ path: '/tmp/riff-phone-title.png' });
await ph.click('[data-act="practice"]');
await ph.screenshot({ path: '/tmp/riff-phone-practice.png' });
await ph.click('[data-act="p-faster"]');
assert.equal(await ph.evaluate(() => rpDebug.save.prac.bpm), 95);
await ph.click('[data-act="p-go"]');
await ph.waitForTimeout(5200);
await ph.evaluate(bot);
await ph.waitForTimeout(6000);
const pr = await ph.evaluate(() => ({ mode: rpDebug.mode, hits: rpDebug.run.round.counts[0] }));
console.log('practice', pr); assert.equal(pr.mode, 'practice'); assert.ok(pr.hits > 0);
await ph.screenshot({ path: '/tmp/riff-phone-play.png' });
await ph.evaluate(() => clearInterval(window.rpBot));

// 4. the timing check: taps 80 ms after every click -> about 80 ms measured
await ph.evaluate(() => rpDebug.key('Escape'));
await ph.click('[data-act="home"]');
assert.equal(await ph.evaluate(() => rpDebug.mode), 'title');
await ph.click('[data-act="calib"]');
await ph.evaluate(() => { const t0 = performance.now(); let i = 4; window.rpTap = setInterval(() => { const due = 600 + i * 600 + 80; if (performance.now() - t0 >= due && i < 16) { rpDebug.press(1); i++; } }, 2); });
await ph.waitForFunction(() => document.querySelector('[data-act="calib-save"]'), null, { timeout: 15000 });
const msg = await ph.evaluate(() => document.querySelector('.card h2').textContent);
console.log('timing', msg);
const ms = Number(msg.match(/-?\d+/)[0]); assert.ok(ms > 55 && ms < 110, msg);
await ph.screenshot({ path: '/tmp/riff-phone-timing.png' });

await b.close();
if (errors.length) { console.log(errors.join('\n')); process.exit(1); }
console.log('riff smoke: all passed');
