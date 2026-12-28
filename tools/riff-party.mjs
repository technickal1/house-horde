// Riff Pals with phones: a TV page and real phone pages on a pretend link. Joining, trading lines, the menu's copy on the
// phone, a press that is late on the Wi-Fi but on the beat, "Any arrow", a phone that is put down, leaving, the pause that starts a line over,
// the crew's end card, the practice card, late speakers, and every screen's size.
// Serve the repo first:  python3 -m http.server 8765   then:  node tools/riff-party.mjs     Pictures go to /tmp/riff-party-*.png. (Pairing itself: tools/pair-test.mjs)
import { createRequire } from 'module'; import assert from 'assert/strict';
const { chromium } = createRequire(import.meta.url)('playwright'), BASE = 'http://localhost:8765/riff-pals/', errors = [];
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const watch = (p, who) => { p.on('pageerror', e => errors.push(who + ': ' + e.stack)); return p; }, sleep = ms => new Promise(r => setTimeout(r, ms));
// The phones' side of the link: a channel between tabs. ?slow=1 holds every message up by 40 to 340 ms, in order, as bad Wi-Fi does.
const pretend = () => {
  const q = new URLSearchParams(location.search), n = Number(q.get('n')); if (!n) return; let last = 0;
  const later = f => { const at = Math.max(last, performance.now() + (q.has('slow') ? 40 + Math.random() * 300 : 0)); last = at; setTimeout(f, at - performance.now()); };
  const dial = () => { const ch = new BroadcastChannel('rp-test'), s = { readyState: 0, stage: 'start', send(t) { if (t.startsWith('P ')) return later(() => later(() => s.onmessage && s.onmessage({ data: t }))); later(() => ch.postMessage({ from: n, t })); }, close() { s.readyState = 3; ch.postMessage({ from: n, gone: 1 }); if (s.onclose) s.onclose(); } }; ch.onmessage = e => { if (e.data.to === n && s.onmessage) s.onmessage({ data: e.data.t }); }; setTimeout(() => { s.readyState = 1; s.onopen(); ch.postMessage({ from: n, open: 1 }); }, 50); return s; };
  Object.defineProperty(window, 'hhDial', { get: () => dial, set() {} });
};
const newTv = async (w = 1920, h = 1080) => {
  const cx = await b.newContext({ hasTouch: false }); cx.setDefaultTimeout(20000); await cx.routeWebSocket(/mqtt/, () => {});
  const tv = watch(await cx.newPage(), 'tv'); await tv.setViewportSize({ width: w, height: h }); await tv.goto(BASE + 'index.html?tv#join'); await tv.waitForFunction(() => window.rpDebug && rpDebug.mode === 'title');
  await tv.evaluate(() => {
    rpDebug.save.lat = 0; const P = rpDebug.phones, ch = new BroadcastChannel('rp-test'); window.buzzed = []; P.hook = (n, t) => { if (/^H/.test(t)) buzzed.push(n + t); ch.postMessage({ to: n, t }); };
    ch.onmessage = e => { const d = e.data; if (d.open) P.open(d.from); else if (d.gone) P.gone(d.from); else P.say(d.from, d.t); };
    window.quick = (o = {}) => rpDebug.startSong({ id: 'test', name: 'Test song', by: 'bot', bpm: 150, lines: 8, seed: 3, style: rpDebug.KITCHEN, ...o });
    // bots press for these pups, right on the beat
    window.bots = seats => { clearInterval(window.bot); window.bot = setInterval(() => { const r = rpDebug.run; if (!r || !r.round.seats) return; r.round.grace = 0.3; const t = rpDebug.songTime(); for (const n of r.round.notes) if (n.g < 0 && !n.botted && t >= n.t && seats.includes(n.seat)) { n.botted = true; rpDebug.press(n.s, performance.now() - (t - n.t) * 1000, n.seat); } }, 3); };
  });
  const phone = async (n, vw, vh, extra = '') => { const p = watch(await cx.newPage(), 'phone ' + n); await p.setViewportSize({ width: vw, height: vh }); await p.addInitScript(pretend); await p.addInitScript(() => localStorage.removeItem('rp-c-seat')); await p.goto(BASE + `controller.html?n=${n}${extra}#1234`); await p.waitForSelector('#who:not([hidden])'); return p; };
  return { cx, tv, phone, on: (f, a) => tv.evaluate(f, a), shot: (p, name) => p.screenshot({ path: `/tmp/riff-party-${name}.png` }) };
};
// everything on show is inside the screen, and no words are cut off or under 16 px
const fine = async (p, name) => {
  await sleep(150); await p.screenshot({ path: `/tmp/riff-party-${name}.png` });
  assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('button,#lanes,#lanes i,#say,h1,h2,.card,#join')].filter(e => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).visibility !== 'hidden' && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || e.scrollWidth > e.clientWidth + 2); }).map(e => (e.id || e.className) + ':' + e.textContent.slice(0, 30))), [], name + ': fits');
  assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => e.getClientRects().length && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && getComputedStyle(e).visibility !== 'hidden' && parseFloat(getComputedStyle(e).fontSize) < 15.99).map(e => e.textContent)), [], name + ': words');
};

async function crew() {
  const { cx, tv, phone, on, shot } = await newTv();
  await fine(tv, 'tv-title'); assert.ok(await tv.isVisible('#joinQr'));
  const one = await phone(1, 390, 780); await fine(one, 'who'); await one.click('[data-j="1"]'); await one.waitForSelector('#menu:not([hidden])'); await fine(one, 'menu');
  const two = await phone(2, 780, 390); assert.ok(await two.isDisabled('[data-j="1"]'), 'nobody is picked twice'); await fine(two, 'who-wide'); await two.click('[data-j="4"]'); await two.waitForSelector('#menu:not([hidden])'); await fine(two, 'menu-wide');
  const three = await phone(3, 320, 568); await fine(three, 'who-small'); await three.click('[data-j="5"]'); await three.waitForSelector('#menu:not([hidden])'); await fine(three, 'menu-small'); await three.click('#any');
  assert.match(await tv.textContent('#joinWho'), /3 phones/);
  await one.click('[data-m="0"]'); await tv.waitForFunction(() => rpDebug.mode === 'songs'); await two.waitForFunction(() => /Pick a song/.test(document.querySelector('#menu h1').textContent)); await fine(three, 'songs-small'); await fine(two, 'songs-wide'); await fine(tv, 'tv-songs');
  await on(() => quick()); await one.waitForSelector('#pad:not([hidden])'); await on(() => bots([0, 1, 4, 5])); assert.equal(await on(() => rpDebug.phones.remote.seat), 0, 'the remote is a player of its own');
  await fine(three, 'any-small'); assert.equal(await three.textContent('#lanes'), 'Tap!'); assert.equal(await one.evaluate(() => document.querySelectorAll('#lanes i').length), 3);
  await tv.waitForFunction(() => rpDebug.songTime() > rpDebug.run.spb * 4 * 3.6); await shot(tv, 'tv-fall'); await fine(two, 'pad-wide'); await fine(one, 'pad');
  // a pause starts the line over after one bar of counting
  await tv.waitForFunction(() => rpDebug.songTime() > rpDebug.run.spb * 4 * 5.5); await one.click('#stop'); await tv.waitForFunction(() => /Paused/.test(document.getElementById('card').textContent)); const was = await on(() => [rpDebug.songTime(), rpDebug.run.round.score]);
  await one.waitForSelector('#menu:not([hidden])'); await one.click('text=Resume'); await tv.waitForFunction(() => document.getElementById('card').hidden && rpDebug.run.pt === null); const now = await on(() => [rpDebug.songTime() / rpDebug.run.spb / 4, rpDebug.run.count, rpDebug.run.round.score]);
  assert.equal(now[1], 3, 'line 2 starts in bar 4, so bar 3 counts'); assert.ok(now[0] > 2.7 && now[0] < 3.7, 'the song went back: ' + was[0] + ' ' + now); await on(() => { for (const n of rpDebug.run.round.notes) n.botted = n.g >= 0; }); await sleep(500); await shot(tv, 'tv-count');
  await tv.waitForFunction(() => rpDebug.songTime() > rpDebug.run.spb * 4 * 9.4); await shot(tv, 'tv-all');
  assert.ok(await on(() => buzzed.includes('1H3') && buzzed.includes('2H3')), 'a phone buzzes when its line comes');
  await tv.waitForFunction(() => rpDebug.mode === 'end'); await fine(tv, 'tv-end');
  const end = await on(() => ({ counts: rpDebug.run.round.counts, who: rpDebug.run.round.who.map(w => w.join('')), hits: [...rpDebug.run.round.seats].map(([s, x]) => [s, x.hits]), best: Object.keys(rpDebug.save.best).filter(k => /crew/.test(k)), text: document.getElementById('card').textContent }));
  console.log('crew of four:', JSON.stringify(end)); assert.equal(end.counts[3], 0); assert.deepEqual(end.best, ['test-normal-crew4']); assert.match(end.text, /Berry.*Pepper.*Plum.*Olive/); assert.ok(end.who.every(w => w.length === 2 || w === '0145'));
  // six on every style
  for (const n of [11, 12]) await on(n => { rpDebug.phones.open(n); rpDebug.phones.say(n, `J ${n - 9} 0`); }, n); await on(() => bots([0, 1, 2, 3, 4, 5]));
  for (const style of ['fall', 'slide', 'copy']) { await on(s => { rpDebug.setStyle(s); quick({ bpm: 180 }); }, style); await tv.waitForFunction(() => rpDebug.songTime() > rpDebug.run.spb * 4 * 5.6); await shot(tv, 'tv-six-' + style); if (style === 'fall') { await tv.waitForFunction(() => rpDebug.songTime() > rpDebug.run.spb * 4 * 9.5); await shot(tv, 'tv-six-all'); } }
  // nonsense does nothing
  assert.deepEqual(await on(() => { const P = rpDebug.phones, r = rpDebug.run; P.open(30); for (const t of ['J 9 0', 'J 0 0', 'B 1 5 5', 'M 0', '<b>', 'B 7 1 1', 'C x', 'E 1', 'Q', 'x'.repeat(99)]) P.say(30, t); const out = [P.map.get(30).seat, rpDebug.run === r, rpDebug.mode]; P.gone(30); return out; }), [null, true, 'play']);
  await cx.close();
}
async function wifi() { // the bad Wi-Fi: every message is 40 to 340 ms late, and the presses are still judged by when the finger went down
  const { cx, tv, phone, on } = await newTv(960, 540), p = await phone(1, 390, 780, '&slow=1'); await p.click('[data-j="2"]'); await p.waitForSelector('#menu:not([hidden])'); await sleep(5000);
  await on(() => { rpDebug.save.remote = false; window.due = []; quick({ bpm: 100, lines: 6, seed: 5 }); }); await p.waitForSelector('#pad:not([hidden])');
  // the phone page presses by its own clock at the moments the TV's notes are due: both pages are on one computer, so their wall clocks agree
  const times = await on(() => { const r = rpDebug.run, now = Date.now(), t = rpDebug.songTime(), spb = r.spb; return r.song.lines.flatMap((l, i) => l.map(n => [n.s, now + ((i * 2 + 3) * 4 * spb + n.b * spb - t) * 1000])); });
  await p.evaluate(times => { for (const [s, at] of times) setTimeout(() => document.querySelector(`#lanes [data-s="${s}"]`).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })), at - Date.now()); }, times);
  await tv.waitForFunction(() => rpDebug.mode === 'end', null, { timeout: 60000 }); const r = await on(() => { const n = rpDebug.run.round.notes.filter(x => x.g < 3).map(x => Math.round(x.dt)).sort((a, b) => a - b); return { counts: rpDebug.run.round.counts, mid: n[n.length >> 1], from: n[0], to: n.at(-1), seats: [...rpDebug.run.round.seats.keys()] }; });
  console.log('bad Wi-Fi:', JSON.stringify(r)); assert.deepEqual(r.seats, [2], 'just phones'); assert.equal(r.counts[3], 0, 'no misses'); assert.ok(r.counts[0] >= 16 && Math.abs(r.mid) < 35, 'on the beat');
  // the last phone leaves in the middle of a song: it waits, and the remote can carry on
  await on(() => quick()); await sleep(2500); await p.close(); await on(() => rpDebug.phones.gone(1)); assert.match(await tv.textContent('#card'), /Paused/); await on(() => onRemoteKey(0, 'Enter', true)); await tv.waitForFunction(() => rpDebug.run.round.seats.has(rpDebug.phones.remote.seat)); await cx.close();
}
async function putDown() { // a phone nobody touches costs the others nothing; somebody can walk in halfway
  const { cx, tv, on, shot } = await newTv(1280, 720);
  await on(() => { const P = rpDebug.phones; P.open(1); P.say(1, 'J 0 0'); quick({ bpm: 180, lines: 12 }); bots([1]); }); assert.equal(await on(() => rpDebug.phones.remote.seat), 1);
  await tv.waitForFunction(() => rpDebug.run.round.seats.get(0).rest); await sleep(300); await shot(tv, 'tv-resting'); await tv.waitForFunction(() => rpDebug.run.round.lineDone[5]);
  await on(() => { rpDebug.phones.say(1, `B 1 ${Math.round(performance.now())} 5`); rpDebug.phones.open(2); rpDebug.phones.say(2, 'J 3 1'); bots([0, 1, 3]); }); await tv.waitForFunction(() => rpDebug.mode === 'end');
  const r = await on(() => [rpDebug.run.round.counts[3], rpDebug.run.round.stars(), rpDebug.run.round.who.map(w => w.join(''))]); console.log('put down, back, and a newcomer:', JSON.stringify(r)); assert.equal(r[0], 0); assert.equal(r[1], 3); assert.ok(r[2].slice(8).join('').includes('0') && r[2].slice(8).join('').includes('3')); await cx.close();
}
async function alone() { // one player: late speakers, "Any arrow", early and late, the timing offer, the practice card, the remote in the menus
  const { cx, tv, on, shot } = await newTv(1280, 720), key = k => on(k => onRemoteKey(0, k, true), k), lit = () => tv.evaluate(() => document.querySelector('#card .sel').textContent.trim());
  // arrows go to the button that lies that way
  for (const [k, to] of [['ArrowDown', /Practice|Timing/], ['ArrowDown', /Falling|Normal/], ['ArrowUp', /Practice|Timing/], ['ArrowUp', /^Play$/], ['ArrowUp', /^Play$/]]) { await key(k); assert.match(await lit(), to, k); }
  await key('Enter'); assert.match(await lit(), /Pancake/); await key('ArrowRight'); assert.match(await lit(), /Toast/); await key('ArrowDown'); assert.match(await lit(), /Upbeat|Vibe|Popcorn/); const low = await lit(); await key('ArrowUp'); assert.match(await lit(), /Toast/, 'back up from ' + low);
  await key('ArrowRight'); await key('ArrowRight'); await key('ArrowRight'); await key('ArrowRight'); await key('ArrowRight'); assert.match(await lit(), /Falling/, 'the row goes on into the next one');
  // presses that all come 70 ms late: said on the way, and offered to fix at the end
  await on(() => { quick({ lines: 6 }); window.bot = setInterval(() => { const r = rpDebug.run; if (!r) return; const t = rpDebug.songTime(); for (const n of r.round.notes) if (n.g < 0 && !n.botted && t >= n.t + 0.07) { n.botted = true; rpDebug.press(n.s); } }, 3); });
  await tv.waitForFunction(() => rpDebug.run.round.notes.some(n => n.g === 1)); await shot(tv, 'tv-late'); await tv.waitForFunction(() => rpDebug.mode === 'end'); assert.match(await tv.textContent('#card'), /a little late/); await fine(tv, 'tv-lean'); assert.match(await tv.textContent('#card'), /more for \d stars|New best/);
  await tv.click('[data-act="fix"]'); const lat = await on(() => rpDebug.save.lat); assert.ok(lat > 50 && lat < 110, 'takes the delay off: ' + lat); assert.match(await tv.textContent('#card'), /Fixed/); await on(() => { rpDebug.save.lat = 0; clearInterval(bot); });
  // late speakers: the player's notes are put on the beat ahead of time, and a press makes no sound of its own
  const sounds = await on(async () => { const A = RPAudio, real = A.shape, out = {}; for (const lat of [0, 380]) { const log = []; rpDebug.save.lat = lat; A.shape = (s, t, v, x, own) => log.push([own === true, t]); rpDebug.save.diff = 'normal'; quick({ lines: 2, bpm: 180 }); const r = rpDebug.run; await new Promise(ok => { const w = setInterval(() => { const t = rpDebug.songTime(); for (const n of r.round.notes) if (n.g < 0 && t >= n.t) rpDebug.press(n.s); if (rpDebug.mode === 'end') { clearInterval(w); ok(); } }, 4); }); const line = r.song.lines.flat().length, due = r.song.lines.flatMap((l, i) => l.map(n => r.t0 + ((i * 2 + 3) * 4 + n.b) * r.spb)); out[lat] = { all: log.length, notes: line, own: log.filter(l => l[0]).length, onBeat: log.filter(l => l[0]).every(l => due.some(d => Math.abs(d - l[1]) < 0.001)) }; } A.shape = real; rpDebug.save.lat = 0; return out; });
  console.log('sounds, quick and late speakers:', JSON.stringify(sounds)); assert.equal(sounds[0].own, 0); assert.equal(sounds[0].all, sounds[0].notes * 2); assert.equal(sounds[380].own, sounds[380].notes); assert.equal(sounds[380].all, sounds[380].notes * 2); assert.ok(sounds[380].onBeat);
  // any arrow: OK alone plays a whole song
  await on(() => { rpDebug.save.diff = 'any'; quick({ lines: 3, bpm: 170 }); window.bot = setInterval(() => { const r = rpDebug.run; if (!r) return; const t = rpDebug.songTime(); for (const n of r.round.notes) if (n.g < 0 && !n.botted && t >= n.t) { n.botted = true; onRemoteKey(0, 'Enter', true); } }, 3); }); await tv.waitForFunction(() => rpDebug.mode === 'end'); assert.equal(await on(() => rpDebug.run.round.stars()), 3); await on(() => { rpDebug.save.diff = 'normal'; });
  // practice ends with a card: the first and the second go, the next tempo, and the fastest so far. Finish from the pause works too
  await on(() => { Object.assign(rpDebug.save.prac, { back: 'click', bpm: 155, diff: 'easy', fast: {} }); while (rpDebug.mode !== 'title') rpBack(); document.querySelector('[data-act="practice"]').click(); document.querySelector('[data-act="p-go"]').click(); });
  await on(() => { clearInterval(bot); window.bot = setInterval(() => { const r = rpDebug.run; if (!r) return; const t = rpDebug.songTime(); for (const n of r.round.notes) if (n.g < 0 && !n.botted && t >= n.t) { n.botted = true; rpDebug.press(n.s); } }, 3); });
  await tv.waitForFunction(() => rpDebug.run && rpDebug.run.round.lineDone[7], null, { timeout: 40000 }); await key('Back'); await tv.click('text=Finish'); await fine(tv, 'tv-practice-done'); const card = await tv.textContent('#card'); console.log('practice:', card.replace(/\s+/g, ' ')); assert.match(card, /First try\s*\d+%.*Second try\s*\d+%/s); assert.match(card, /fastest Easy: 155 BPM/); await on(() => clearInterval(bot)); await tv.click('text=Faster: 160 BPM'); assert.equal(await on(() => rpDebug.save.prac.bpm), 160); await cx.close();
}
async function sizes() { // the title, the songs, a song and its end card on phones and a tablet, all at once
  await Promise.all([[390, 780, 'phone'], [780, 390, 'wide'], [320, 568, 'small'], [820, 1180, 'tablet']].map(async ([w, h, name]) => {
    const c2 = await b.newContext({ hasTouch: true, isMobile: true, viewport: { width: w, height: h } }), p = watch(await c2.newPage(), name); await p.goto(BASE); await p.waitForFunction(() => window.rpDebug); await fine(p, name + '-title'); assert.ok(await p.evaluate(() => document.getElementById('join').hidden)); await p.click('[data-act="songs"]'); await fine(p, name + '-songs');
    await p.evaluate(() => { rpDebug.save.lat = 0; rpDebug.save.best['test-normal'] = 0; rpDebug.startSong({ id: 'test', name: 'Test', by: 'bot', bpm: 200, lines: 3, seed: 3, style: rpDebug.KITCHEN }); window.bot = setInterval(() => { const r = rpDebug.run; if (!r) return; const t = rpDebug.songTime(); for (const n of r.round.notes) if (n.g < 0 && !n.botted && t >= n.t + 0.05) { n.botted = true; rpDebug.press(n.s); } }, 3); }); await p.waitForFunction(() => rpDebug.songTime() > 5.2); await p.screenshot({ path: `/tmp/riff-party-${name}-play.png` }); await p.waitForFunction(() => rpDebug.mode === 'end'); await fine(p, name + '-end'); await c2.close();
  }));
}
const parts = { crew, wifi, putDown, alone, sizes }, want = process.argv.slice(2), bad = (await Promise.allSettled((want.length ? want : Object.keys(parts)).map(k => parts[k]()))).filter(r => r.status === 'rejected').map(r => r.reason.stack);
await b.close(); if (errors.length || bad.length) { console.log([...errors, ...bad].join('\n')); process.exit(1); } console.log('riff party: all passed');
