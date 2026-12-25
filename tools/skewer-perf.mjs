// How much work does Skewer Crew give a weak TV?  node tools/skewer-perf.mjs [bots|idle|grill] [seconds=N] [slow=N] [size=1280x720] [from=N] [why]
// Serve the repo first:  python3 -m http.server 8765
// Plays the same night every time (a fixed seed) in a browser slowed down 6 times, lets it settle, watches 40 seconds and counts the work:
// layouts, style updates, paints, picture decodes, layers and long frames. bots = the bots run every station, idle = somebody sits at Chop and
// never presses, grill = the same at the Grill. Without a name it runs all three (about 3 minutes) and fails when one is over its limit.
// "why" also prints what filled the long frames. page=<address> measures another copy of the game. from=105 starts watching at that second
// of the night (the busy part; the lantern rush starts at 150), and prints what the game's own #late notes blame. Run nothing else beside it. The numbers compare one version of the game with another: this machine draws without a graphics chip, so its frame
// rate says nothing about a TV. Only a real TV can measure that (tools/targets.json).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), opt = (k, d) => (args.find(a => a.startsWith(k + '=')) || '=' + d).split('=')[1];
const SECONDS = +opt('seconds', 40), SLOW = +opt('slow', 6), SIZE = opt('size', '1280x720').split('x').map(Number), WHY = args.includes('why'), PAGE = opt('page', 'http://localhost:8765/skewer-crew/');
// Counts on Dec 25, 2026 plus room. Before the drawing was made cheaper: 235, 580 and 1070 layouts; 1200, 2220 and 6080 paints; 93 to 96 layers; about 2 style updates a frame.
const LIMITS = { bots: { layouts: 270, stylesPerFrame: 1.25, paints: 850, tiles: 1300, layers: 60, over50ms: 100 }, idle: { layouts: 300, stylesPerFrame: 1.3, paints: 1200, tiles: 1700, layers: 66, over50ms: 100 }, grill: { layouts: 380, stylesPerFrame: 1.45, paints: 1650, tiles: 1900, layers: 66, over50ms: 140 } }; // long frames swing with whatever else the machine is doing, so their room is wide
const FROM = +opt('from', 0), LIMITED = !FROM && SECONDS === 40 && SLOW === 6 && SIZE.join('x') === '1280x720' && !WHY; // the limits are for this one way of measuring
const wanted = ['bots', 'idle', 'grill'].filter(k => args.includes(k)), runs = wanted.length ? wanted : ['bots', 'idle', 'grill'];
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); let bad = 0, tries = 0;
for (let at = 0; at < runs.length; at++) {
  const run = runs[at];
  const c = await b.newContext({ viewport: { width: SIZE[0], height: SIZE[1] } }), p = await c.newPage(), cdp = await c.newCDPSession(p), errors = [];
  p.on('pageerror', e => errors.push(e.message));
  await p.addInitScript(() => {
    let a = 7; Math.random = () => { a = (a * 48271) % 2147483647; return a / 2147483647; }; Date.now = () => 1766620800000; // the same night every time
    window.made = 0; const html = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML'); window.sets = 0;
    Object.defineProperty(Element.prototype, 'innerHTML', { get: html.get, set(v) { window.sets++; html.set.call(this, v); window.made += this.getElementsByTagName('*').length; } });
  });
  await p.goto(PAGE + '#' + [...(run === 'bots' ? ['bots'] : []), ...(FROM ? ['late'] : [])].join()); await p.waitForFunction(() => window.__skewer); await p.evaluate(() => document.fonts.ready);
  if (run !== 'bots') { await p.click(`[data-seat=${run === 'grill' ? 'grill' : 'prep'}]`); await p.click('#go'); await p.mouse.move(1, 1); }
  await cdp.send('Performance.enable'); let layers = [], most = 0, area = 0;
  cdp.on('LayerTree.layerTreeDidChange', e => { if (e.layers) { layers = e.layers.filter(l => l.drawsContent); most = Math.max(most, layers.length); area = Math.max(area, layers.reduce((s, l) => s + l.width * l.height, 0)); } }); await cdp.send('LayerTree.enable');
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOW }); await p.waitForTimeout(6000);
  if (FROM) await p.waitForFunction(t => __skewer.snapshot.time >= t, FROM, { timeout: 300000, polling: 200 });
  most = area = 0;
  const events = []; cdp.on('Tracing.dataCollected', e => events.push(...e.value));
  const cats = ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink.user_timing', 'toplevel', ...(WHY ? ['disabled-by-default-v8.cpu_profiler'] : [])];
  await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: cats, recordMode: 'recordAsMuchAsPossible' } });
  const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  const m0 = await metrics();
  const f = await p.evaluate(sec => new Promise(done => { const t = [], made = window.made, sets = window.sets, from = __skewer.snapshot.time; let first = 0; const go = now => { first ||= now; t.push(now); if (now - first < sec * 1000) requestAnimationFrame(go); else done({ t, made: window.made - made, sets: window.sets - sets, game: __skewer.snapshot.time - from }); }; requestAnimationFrame(go); }), SECONDS);
  const m1 = await metrics(); await new Promise(r => { cdp.once('Tracing.tracingComplete', r); cdp.send('Tracing.end'); });
  const gaps = f.t.slice(1).map((x, i) => x - f.t[i]), perSecond = {}; f.t.forEach(x => { const k = Math.floor((x - f.t[0]) / 1000); perSecond[k] = (perSecond[k] || 0) + 1; });
  const d = k => m1[k] - m0[k], k = 40 / SECONDS, n = name => events.filter(e => e.name === name && e.ph !== 'E').length, ms = name => events.filter(e => e.name === name && e.ph === 'X').reduce((s, e) => s + e.dur / 1000, 0);
  const paints = events.filter(e => e.name === 'Paint' && e.ph === 'X');
  const r = { frames: gaps.length * k, over50ms: gaps.filter(g => g > 50).length * k, slowestSecond: Math.min(...Object.values(perSecond).slice(0, -1)), layouts: d('LayoutCount') * k, styles: d('RecalcStyleCount') * k, stylesPerFrame: d('RecalcStyleCount') / gaps.length,
    paints: paints.length * k, tiles: n('RasterTask') * k, decodes: n('ImageDecodeTask') * k + n('Decode Image') * k, made: f.made * k, sets: f.sets * k, layers: most, layerMegapixels: area / 1e6,
    scriptMs: d('ScriptDuration') * 1000 * k, layoutMs: d('LayoutDuration') * 1000 * k, styleMs: d('RecalcStyleDuration') * 1000 * k, paintMs: ms('Paint') * k, prepaintMs: ms('PrePaint') * k, layerizeMs: ms('Layerize') * k, commitMs: ms('Commit') * k, tileMs: ms('RasterTask') * k, busyMs: d('TaskDuration') * 1000 * k };
  console.log(`${run.padEnd(5)} ${Object.entries(r).map(([k, v]) => k + ' ' + (v < 20 ? +v.toFixed(1) : Math.round(v))).join('  ')}  (game ran ${f.game.toFixed(1)} s)`);
  if (WHY) (await import('./skewer-perf-why.mjs')).why(events, layers);
  if (FROM) { // the notes for just these seconds
    const { frames, tasks } = await p.evaluate(() => __skewer.late()), mine = frames.filter(x => x.t >= FROM), by = {};
    for (const x of mine) for (const k of x.did) by[k] = (by[k] || 0) + 1;
    console.log(`  #late: ${mine.length} pictures over 50 ms, ${mine.filter(x => x.t >= 150).length} of them in the rush, ${tasks.filter(x => x.t >= FROM).length} long tasks. Seen in them: ${Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => k + ' ' + v).join(', ')}`);
    for (const x of mine.sort((a, b) => b.ms - a.ms).slice(0, 8)) console.log(`    ${x.ms} ms (script ${x.js}) at ${x.t} s, ${x.tips} tips, ${x.customers} customers, ${x.skewers} skewers, ${x.slots} on the grill: ${x.did.join(', ')}`);
  }
  if (errors.length) { console.log('  errors: ' + errors.join('; ')); bad++; }
  // Other work on this machine makes frames long too: when they are all that is wrong, look again, up to twice.
  const over = Object.entries(LIMITED ? LIMITS[run] : {}).filter(([name, most]) => r[name] > most); await c.close();
  if (over.length === 1 && over[0][0] === 'over50ms' && tries++ < 2) { console.log('  many long frames, looking again'); at--; continue; } tries = 0;
  for (const [name, most] of over) { console.log(`  over the limit: ${name} ${+r[name].toFixed(2)}, at most ${most}`); bad++; }
}
await b.close(); process.exit(bad ? 1 : 0);
