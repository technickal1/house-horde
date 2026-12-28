// Fence Hoppers: the page. Plays the run (run.js) and its sounds, runs the menus and seats the phones. What it all looks like is up to blocks-view.js or paper/view.js.
import { Run, Bot, LANE, HOP_AT, DOWN, SKILLS } from './run.js';
import * as CAST from './cast.js';
import { wake, musicAfter, setSound, duck, tempo, mowerNear, suspend, fx, sound, tvMusic } from './audio.js';

const MAX = 6;
const $ = i => document.getElementById(i);
const flags = new Set(location.hash.slice(1).split(/[,&]/)), query = new URLSearchParams(location.search);
const LOOK = ['code', 'test'].find(k => k === query.get('look')) || 'blocks', SAVE = LOOK === 'test' ? 'fh-try-' : flags.has('bot') ? 'fh-bot-' : 'fh-'; // the speed test and the bots keep their own saves
const BLOCKY = query.get('scenery') !== 'round'; // the yards in the runners' block style; round shows the older pieces
const TV = query.has('tv') || flags.has('tv') || window.FH_TV === true, BOT = flags.has('bot'), STILL = flags.has('still');
const TOUCH = !TV && matchMedia('(pointer:coarse)').matches;
const store = { get(k, d) { try { const v = localStorage.getItem(SAVE + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(SAVE + k, JSON.stringify(v)); } catch (e) {} } };
const save = { caps: store.get('caps', 0), best: store.get('best', {}), own: store.get('own', [0, 1, 2, 3, 4, 5]), me: store.get('me', 0), skill: store.get('skill', 'normal'), play: store.get('play', 'team'), music: store.get('music', true), fx: store.get('fx', true), names: store.get('names', {}), hats: store.get('hats', [0]), hat: store.get('hat', {}), runs: store.get('runs', 0) };
const keep = k => store.set(k, save[k]);
if (TV) tvMusic(); setSound(save.music, save.fx);
// Two looks to choose from in the menu: blocks (blocks-view.js) or paper cut-outs (paper/view.js). ?look=blocks or ?look=paper shows one without changing what's saved
const LOOKS = { blocks: 'Blocks', paper: 'Paper' }, lookAsked = LOOKS[query.get('look')] ? query.get('look') : LOOK !== 'blocks' ? 'blocks' : null;
let look = lookAsked || (LOOKS[store.get('look', 'blocks')] ? store.get('look', 'blocks') : 'blocks'), lookNext = look;
const own = k => look === 'paper' ? k + '-paper' : k; // each look learns how much this screen can keep up with by itself
const FORCED = flags.has('hi') ? 'hi' : flags.has('lo') ? 'lo' : null;
let HQ, trim, sharp;
const INTRO = 1.7, CALM = matchMedia('(prefers-reduced-motion: reduce)').matches; // seconds the opening camera move takes; skipped for people who ask for less motion

// how much a slow screen has been let off (0 to 3): fewer dots first, then a shorter view and less along the sides
const trimOf = () => [1, 2, 3].find(k => flags.has('trim' + k)) || (HQ ? 0 : store.get(own('trim'), 0));
// A lighter screen that keeps up easily earns a sharper picture, one step per run. If a step turns out to be too much it goes back for good.
const SHARP = [1, 1.25, 1.5], sharpAsked = query.get('sharp'); let smooth = [];
const hqOf = k => (FORCED || store.get(k === 'paper' ? 'quality-paper' : 'quality', TV ? 'lo' : 'hi')) === 'hi';
function tune() { HQ = hqOf(look); trim = trimOf(); sharp = sharpAsked !== null ? Math.min(2, +sharpAsked || 0) : LOOK === 'test' ? 0 : store.get(own('sharp'), 0); smooth = []; }
tune();

// ---------- the look: how it's all drawn ----------
let L = null; // blocks-view.js or paper/view.js, whichever is in use. The other one's art is never loaded
let run = null, bots = [], view = null, mode = 'title', time = 0;
const PARTY = [0xff5a5f, 0xffc83d, 0x1fc7a9, 0x3d8bff, 0xff8fc0, 0x9a6bff], FACE_UP = [0xffc83d, 0xff5a5f, 0x1fc7a9, 0x3d8bff, 0xffffff];
let fans = {}; // yard: the faces of today's runners who love it
const burst = (...a) => L.burst(...a);
let changing = false, wordsIn = Promise.resolve();
const VIEWS = { blocks: () => import('./blocks-view.js'), paper: () => import('./paper/view.js') };
function putUp(k, m) { // take the old look down and put this one up in its place, on the title screen
  if (L) { L.dispose(); const old = $('c'); old.replaceWith(old.cloneNode()); } view = null; look = lookNext = k; tune();
  const mine = L = m.make($('c')); probe = flags.has('fps') ? watch() : null; quality(HQ); title(true); L.warm(); wordsIn.then(() => { if (L === mine) L.words(); });
  $('c').addEventListener('webglcontextlost', () => { if (L === mine) pause(); }); // a tablet can take the graphics away while it's busy; they come back by themselves
}
async function changeLook() { // everything the new look needs is here before the old one goes, so there's no empty screen
  if (changing) return; changing = true; const k = lookNext; let m = null;
  try { m = await VIEWS[k](); if (m.load) await m.load(hqOf(k)); } catch (e) { console.warn('look', e); lookNext = look; store.set('look', look); toast('That look didn’t load. Try again later.'); }
  changing = false; if (mode !== 'title') return; // somebody has started a run: title() comes back here
  if (lookNext !== k) return changeLook(); if (m && k !== look) { putUp(k, m); draw(0); } else showMenu();
}
function quality(hi) { HQ = hi; L.quality(); }
function newView() { const free = view && view.free; view = L.newView(); view.free = free; for (const p of run.players) addCrit(p); }
function addCrit(p) { const s = seats.find(q => q.n === p.id), mine = mode === 'title' && s === seats[0], i = mine && title.show !== undefined ? title.show : s ? s.m : p.id % 6; view.crit[p.i] = L.critter(i, p, mine && title.hat !== undefined ? title.hat : save.hat[i] || 0); view.off[p.i] = 0; }
function draw(dt, show = true) {
  time += dt; const R = run, v = R.v, now = R.yardNow(); L.draw(dt, show); placeCues();
  if (now && now.party && view.party !== now && mode === 'play' && R.dist > now.a + v * 1.9) { view.party = now; shout('Pop the balloons!', 'good', 1300, 2); fx.item(); }
  if (now && now !== view.loved && view.intro > 0.9 && mode === 'play' && !R.big && R.dist > now.a + v * 0.9) { // landed in somebody's favourite yard
    view.loved = now; if (now.yard === 'moon' && !R.over && mode === 'play') { if (!view.landed) shout('Moon Yard!<small>Everyone floats</small>', 'close', 1500); view.landed = true; fx.star(); }
    const p = R.players.filter(q => q.loves === now.yard); if (p.length && !R.over) { if (!p[0].shown) shout(`${esc(nameOf(p[0]))} loves this!<small>caps count ×2</small>`, 'love', 1300, 0); p[0].shown = true; fx.star(); for (const q of p) burst(q.x, 2.4, -q.off, [0xff5a8a, 0xff8fb8, 0xffffff], 16, 4, 7); }
  }
  const ch = R.charge, near = 1 - R.gap / 100; mowerNear(ch ? (ch.go && ch.z < 20 ? 1 : 0.5) : mode === 'play' && !R.big ? Math.max(0, near - 0.35) * 1.1 : 0);
}

// ---------- what happens, seen and heard ----------
let slowmo = 0, yell = null; // yell: a team hops within a moment of each other, so it gets one shout with the count in it, not six drawn on top of each other
// rank: 3 is something you must act on or a big moment, 2 a treat for the team, 1 the rest, 0 small talk. A lesser shout never wipes out a greater one that is still up
function shout(html, cls, ms = 1000, rank = 1) { const e = $('shout'), now = performance.now(); if (rank < shout.rank && now < shout.until) return false; shout.rank = rank; shout.until = now + ms; e.innerHTML = `<div class="${cls}">${html}</div>`; e.classList.toggle('low', /^(BIG HOP!|PERFECT)/.test(html) || cls === 'close' && run.toFence(run.players[0]) < 3); clearTimeout(shout.t); shout.t = setTimeout(() => { e.innerHTML = ''; }, ms); return true; }
const nameOf = p => { const s = seats.find(q => q.n === p.id); return s ? lookOf(s).name : CAST.RUNNERS[p.id % 6].name; };
const at = p => { const c = view.crit[p.i]; return c ? c.root.position : { x: p.x, y: p.y, z: -p.off }; };
// with #fps: what the page was busy with in any frame that came late, so a skip on the TV can be traced to its cause
const watch = () => {
  const gl = L.gl, P = { up: 0, n: 0, tex: 0, link: 0, at: {}, was: null, ev: [], fence: 0 }, size = d => d ? d.byteLength || d.length || (d.width || 0) * (d.height || 0) * 4 : 0, wrap = (k, f) => { const o = gl[k].bind(gl); gl[k] = (...a) => { f(a); return o(...a); }; };
  wrap('bufferData', a => { P.n++; P.up += typeof a[1] === 'number' ? a[1] : size(a[1]); }); wrap('bufferSubData', a => { P.n++; P.up += a[4] ? a[4] * a[2].BYTES_PER_ELEMENT : size(a[2]); }); wrap('texImage2D', a => { P.tex++; }); wrap('texSubImage2D', a => { P.tex++; }); wrap('linkProgram', () => { P.link++; });
  if (window.PerformanceObserver) try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (mode === 'play') console.log('LONG ' + Math.round(e.duration) + ' at ' + Math.round(e.startTime)); }).observe({ entryTypes: ['longtask'] }); } catch (e) {}
  P.mark = k => { P.at[k] = performance.now(); };
  P.done = (gap, now) => { // gap: how long the last frame took to come round; its parts were noted while it ran
    const w = P.was; if (w && gap > 24 && mode === 'play') console.log('SKIP ' + JSON.stringify({ gap: Math.round(gap), at: Math.round(now), fence: +((now - P.fence) / 1000).toFixed(2), ...w })); const a = P.at, d = (x, y) => +((a[y] || 0) - (a[x] || 0)).toFixed(1), i = L.stats(), m = performance.memory;
    P.next = () => { const o = P.was, was = o ? [[o.logic, o.gl, o.kb, o.tex, o.ev], ...o.was].slice(0, 2) : []; P.was = { step: d('go', 'step'), logic: d('step', 'logic'), gl: d('logic', 'gl'), page: d('gl', 'end'), kb: Math.round(P.up / 1024), bufs: P.n, tex: P.tex, link: P.link, geo: i.geo, texs: i.texs, calls: i.calls, tris: i.tris, mb: m ? +(m.usedJSHeapSize / 1048576).toFixed(1) : 0, ev: P.ev.join(' '), was }; P.up = P.n = P.tex = P.link = 0; P.ev = []; };
  }; return P;
}; let probe = null;
function events() {
  const live = mode === 'play';
  for (const e of run.events) {
    L.saw(e);
    const p = e.p, c = p && view.crit[p.i], solo = run.players.length === 1, a = p && at(p), buzz = k => live && feel(p.id, k);
    if (e.k === 'yard') { if (time > 0.5 && run.time > 0.5) e.s.born = time; }
    else if (e.k === 'fence') { $('fenceN').textContent = run.fences; if (live && run.bestWas > 1 && run.fences === run.bestWas + 1) { setTimeout(() => { if (mode === 'play') { shout('New record!', 'perfect', 1200, 2); fx.record(); burst(0, 3, -4, FACE_UP, 50, 9, 9); } }, 500); } if (live && e.sky) { fx.good(); } }
    else if (e.k === 'turbo') { if (live) setTimeout(() => { if (mode === 'play') { shout('Clipper’s speeding up!', 'bad', 1500, 2); fx.warn(); } }, 900); }
    else if (e.k === 'mile') { const n = run.fences; if (live && n !== run.bestWas + 1) setTimeout(() => { if (mode === 'play') { shout(`${n} fences!<small>+${e.n} caps</small>`, 'perfect', 1500, 2); fx.record(); burst(0, 3, -4, FACE_UP, 50, 9, 9); } }, 500); }
    else if (e.k === 'together') { for (const q of run.players) { const w = at(q); burst(w.x, w.y + 1.6, w.z, [CAST.RUNNERS[view.crit[q.i].i].color, 0xffc83d, 0xffffff], 9, 4, 6); } if (live) { fx.together(e.row); shout(`${e.all ? 'All perfect!' : 'All together!'}<small>${e.row > 1 ? e.row + ' in a row &nbsp; ' : ''}+${e.n} caps</small>`, 'perfect', 1300, 2); } }
    else if (e.k === 'missed') { if (live) shout(`${e.apart ? 'Hop closer together!' : 'So close!'}<small>You keep 2 stars</small>`, 'good', 1500, 3); }
    else if (e.k === 'pip') { const col = PARTY[(e.h.d * 7 | 0) % PARTY.length]; if (live) { fx.pip(e.got); buzz('good'); burst(e.h.lane * LANE, e.h.y, -(e.h.d - run.dist), [col, col, 0xffffff], 12, 6, 4); } }
    else if (e.k === 'popped') { if (live) setTimeout(() => { if (mode === 'play') { shout(`${e.got} popped!<small>+${e.n} caps</small>`, 'good', 1300); fx.star(); burst(0, 3, -4, PARTY, 40, 8, 9); } }, 550); }
    else if (e.k === 'hoop') { if (live) { fx.hoop(e.row); buzz('good'); burst(a.x, a.y + 0.9, a.z - 1, [0xffc83d, 0xff5a5f, 0x1fc7a9, 0xffffff], 16, 7, 4); if (e.all) setTimeout(() => { if (mode === 'play') { shout('Every hoop!', 'good', 1100); fx.record(); } }, 200); } }
    else if (e.k === 'dug') { if (live) setTimeout(() => { if (mode === 'play') { shout(`Digby’s treasure!<small>+${e.n} caps</small>`, 'good', 1300); fx.star(); burst(0, 3, -4, [0xffc83d, 0xffe08a], 40, 8, 9); } }, 550); }
    else if (e.k === 'golden') { if (live) { fx.golden(); setTimeout(() => { if (mode === 'play' && !run.big) shout(solo ? 'BIG HOP next!' : 'BIG HOP next!<small>Everyone hop together</small>', 'good', 1700, 3); }, solo ? 0 : 1100); } /* after the shout for hopping together */ }
    else if (e.k === 'yardname') {}
    else if (e.k === 'warn') { if (live) { fx.warn(); shout(e.n === 1 ? 'Clipper’s charging!<small>Get out of the red lane</small>' : e.c.lanes.length > 1 ? 'Two at once!' : 'Again!', 'bad', e.n === 1 ? 1300 : 700, 3); for (const q of run.active()) if (e.c.lanes.includes(q.lane)) feel(q.id, 'warn'); } }
    else if (e.k === 'dash') { view.shake = Math.max(view.shake, 0.4); if (live) fx.dash(); }
    else if (e.k === 'phew') { if (live) { fx.item(); burst(0, 2, -4, FACE_UP, 40, 8, 9); shout(`Shook him off!<small>+${e.n} caps</small>`, 'good', 1300); } }
    else if (e.k === 'edge') { if (c) c.squash(-1.5); }
    else if (e.k === 'slick') { c.squash(-6); if (live) { fx.slip(); buzz('good'); if (!run.slid) { run.slid = true; shout('Wheee!', 'close', 800, 0); } } }
    else if (e.k === 'splash') { c.squash(6); burst(a.x, 0.3, a.z, e.o.kind === 'slipmat' ? [0x8fd6ff, 0xffffff, 0x36a7ff] : [0xffffff, 0xd6f3ff], 14, 4, 5); if (live) fx.splash(); }
    else if (e.k === 'bounce') { c.squash(10); burst(a.x, 0.5, a.z, [0x3d8bff, 0xffc83d, 0xffffff], 12, 5, 6); if (live) { fx.bounce(); buzz('good'); } }
    else if (e.k === 'item') { burst(a.x, 1.4, a.z, [0xffffff, 0xffc83d], 14); if (live) { fx.item(); shout({ jam: 'Sticky Jam!', bubble: 'Bubble!', soda: 'FIZZ DASH!', springs: 'Spring boots!', kite: 'Kite!<small>hop to float</small>' }[e.o.kind], 'good', 800); if (e.o.kind === 'soda') fx.fizz(); buzz('good'); } }
    else if (e.k === 'boing') { c.squash(9); burst(a.x, a.y, a.z, [0xffc83d, 0xffffff], 9, 5, 5); if (live) { fx.bounce(); buzz('good'); shout('Boing!', 'good', 700, 0); } }
    else if (e.k === 'smash') { burst(a.x, 1, a.z, [0xffffff, 0xffc83d, 0x7ed957], 12, 6, 7, 0.3); view.shake = Math.max(view.shake, 0.35); if (live) { fx.smash(); buzz('good'); } }
    else if (e.k === 'pop') { burst(a.x, 1.2, a.z, [0xaee8ff, 0xffffff], 20, 6, 6); if (live) { fx.item(); buzz('bump'); } }
    else if (e.k === 'crash') { burst(a.x, 1, a.z, [0xffffff, 0xffc83d, 0xb9793f], 16, 5, 8, 0.3); c.squash(-7); view.shake = Math.max(view.shake, solo ? 1 : 0.55); if (live) { fx.crash(); buzz('crash'); if (solo) { const el = $('flash'); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); } } }
    else if (e.k === 'ride') { if (live) { fx.ride(); buzz('ride'); climb(p); if (!p.rode) p.rode = shout(`${esc(nameOf(p))} hitches a ride<small>Grab ${DOWN} caps to get down</small>`, 'bad', 1600); } } /* said once each: after that the badge at the bottom shows it */
    else if (e.k === 'ridehop') { c.squash(e.ok ? 9 : 4); if (live) { fx[e.ok ? 'good' : 'jump'](0); if (e.ok) buzz('good'); } }
    else if (e.k === 'back') { if (live) { fx.back(); buzz('back'); } }
    else if (e.k === 'bigland') { for (const q of view.crit) q.squash(-6); view.shake = 0.7; burst(0, 0.3, 0, FACE_UP, 40, 9, 9); if (live) { fx.land(); fx.crash(); } }
    else if (e.k === 'big') { slowmo = 0.3; burst(0, 2, 0, FACE_UP, 60, 9, 12); if (live) { fx.big(); shout('BIG HOP!', 'big', 1800, 3); for (const q of run.players) feel(q.id, 'big'); } }
    else if (e.k === 'hop') {
      c.squash(e.how === 'perfect' ? 9 : 5);
      if (e.how === 'perfect') { slowmo = Math.max(slowmo, solo ? 0.13 : 0.06); burst(a.x, 0.3, a.z, [CAST.RUNNERS[c.i].color, 0xffffff, 0xffc83d], solo ? 26 : 12, 6, 7); }
      p.said = { t: run.time, how: e.how, side: e.how === 'perfect' || p.help || run.S.help ? '' : e.side };
      if (live) { fx[e.how](e.streak); buzz(e.how); if (p.said.side) buzz(e.side); if (solo) shout(e.how === 'perfect' ? `PERFECT!${e.streak > 1 ? `<small>${e.streak} in a row</small>` : ''}` : e.how === 'good' ? 'Nice hop' : e.side === 'early' ? 'Too early!' : 'Too late!', e.how === 'stumble' ? 'bad' : e.how, 1000); else if (e.how === 'perfect') { if (!yell) yell = { run, t: run.time + 0.3 }; yell.p = p; } }
    }
    else if (live) {
      if (e.k === 'jump') { fx.jump(); c.squash(5); } else if (e.k === 'slide') { fx.slide(); c.squash(-4); } else if (e.k === 'lane') fx.lane(); else if (e.k === 'land') { c.squash(e.how === 'perfect' ? -6 : -3.5); fx.land(); const Y = CAST.YARD_LOOK[run.yardNow().yard] || {}, big = e.how === 'perfect' || e.how === 'good'; burst(a.x, a.y + 0.1, a.z, a.y < 0.4 && Y.b ? [0xffffff, Y.b, Y.side] : [0xffffff], big ? 12 : 5, big ? 4.5 : 3, big ? 4 : 2.4, 0.5); }
      else if (e.k === 'cap') { fx.cap(); if (p.act === 'ride') climb(p); } else if (e.k === 'close') { fx.close(e.n); burst(a.x, 0.7, a.z, [0xffffff, CAST.RUNNERS[c.i].color], 8, 5, 4); buzz('good'); if (solo) shout(`Close call!<small>+${2 * run.pay()} caps</small>`, 'close', 650, 0); } else if (e.k === 'bump') { fx.bump(); view.shake = 0.5; buzz('bump'); c.squash(-3); } else if (e.k === 'star') { fx.star(); stars(); } else if (e.k === 'over') { fx.over(); view.shake = 1; for (const q of run.players) feel(q.id, 'over'); }
    } else if (c && (e.k === 'jump' || e.k === 'land')) c.squash(e.k === 'jump' ? 5 : -3.5);
  }
  if (probe) for (const e of run.events) { if (e.k === 'fence') probe.fence = performance.now(); if (e.k !== 'cap') probe.ev.push(e.k); }
  run.events.length = 0;
  if (yell && yell.run !== run) yell = null;
  if (yell && run.time >= yell.t) { const k = run.players.filter(q => q.hop && q.hop.how === 'perfect').length; if (live && k && k < run.active().length) shout(k > 1 ? `PERFECT ×${k}!` : `PERFECT!<small>${esc(nameOf(yell.p))}</small>`, 'perfect', 1000); yell = null; } // when it's everyone, "All perfect!" is on its way
}
function stars() { [...$('stars').children].forEach((s, i) => s.classList.toggle('on', i < run.stars)); $('stars').classList.toggle('full', run.stars >= 3); }
let hudAt = 0, crewKey = '', powKey = '', capShown = -1, payShown = null;
let readyFor = null;
function getReady() { const s = run.yardNow(); if (!s || !s.choices || s.passed || run.big || readyFor === s || (s.b - run.dist) / Math.max(1, run.v) > 1.3) return; readyFor = s; for (const p of run.players) feel(p.id, 'ready'); } // phones light up their hop arrow
function hud(now) {
  if (now - hudAt < 90) return; hudAt = now; checkChores(); getReady();
  if (run.caps !== capShown) $('capN').textContent = capShown = run.caps;
  const pay = run.pay() > 1; if (pay !== payShown) { payShown = pay; $('pay').hidden = !pay; }
  const g = Math.round(100 - run.gap), ch = $('chase'); if (!(Math.abs(ch.g - g) < 2)) { ch.g = g; ch.children[0].style.width = g * 0.9 + '%'; ch.children[1].style.left = 4 + g * 0.86 + '%'; ch.classList.toggle('hot', g > 72); }
  const pw = [['🍓', run.magnet / 8], ['🥤', run.fizz / 2.8], ['🥾', Math.max(...run.players.map(p => p.spring)) / 9], ['🪁', Math.max(...run.players.map(p => p.kite)) / 9]].filter(e => e[1] > 0), pk = pw.map(e => e[0] + Math.ceil(e[1] * 20)).join(); if (pk !== powKey) { powKey = pk; $('power').innerHTML = pw.map(e => `<div class="pill">${e[0]}<i style="--f:${Math.ceil(e[1] * 100)}%"></i></div>`).join(''); }
  if ($('stars').n !== run.stars) { $('stars').n = run.stars; stars(); }
  if (run.players.length > 1) { // each badge is only drawn again when that player's own part changes: a whole team lands within half a second, and redrawing all six each time made the TV skip
    const top = run.rivals ? Math.max(...run.players.map(points)) : 0, list = run.players.map(p => { const s = seats.find(q => q.n === p.id), L = lookOf(s || { m: p.id % 6 }); return { p, L, who: p.id + L.name + L.m + (p.act === 'ride') + !!p.help, n: badge(p, top) }; }), k = list.map(q => q.who).join(), box = $('crew');
    if (k !== crewKey) { crewKey = k; box.innerHTML = list.map(({ p, L }) => `<div class="who${p.act === 'ride' ? ' ride' : ''}">${face(L)}<span>${esc(L.name)}${p.help ? ' 🐣' : ''}</span><b></b></div>`).join(''); }
    list.forEach((q, i) => { const b = box.children[i].lastChild; if (b.n !== q.n) { b.n = q.n; b.textContent = q.n; b.hidden = q.n === ''; } });
  } else if (crewKey) { crewKey = ''; $('crew').innerHTML = ''; }
}
// what a badge says after the name: put down, carried, how the last hop went, points (a crown for the most) or hops in a row
const badge = (p, top) => {
  if (!run.here(p) && !p.help) return '💤'; if (p.act === 'ride') return `🎒 ${Math.min(DOWN, p.climb)}/${DOWN}`;
  const h = p.said; if (h && h.side && run.time - h.t < 1.6) return h.side === 'early' ? 'early' : 'late';
  return run.rivals ? (top > 0 && points(p) === top ? '👑 ' : '') + points(p) : p.streak > 1 ? '×' + p.streak : '';
};
const climb = p => { const s = seats.find(q => q.n === p.id); if (s && s.phone != null) sendTo(s.phone, `H ride ${Math.min(DOWN, p.climb)} ${DOWN}`); }; // a carried runner's phone counts the caps
const points = p => p.stats.caps + p.stats.perfect * 25 + p.stats.good * 10 - p.stats.crash * 5;

// ---------- who's playing ----------
const PCSS = { Stripes: 'repeating-linear-gradient(45deg,#fffc 0 14%,transparent 0 34%)', Dots: 'radial-gradient(#fffc 28%,transparent 32%) 0 0/34% 34%', Checks: 'conic-gradient(#fffb 25%,transparent 0 50%,#fffb 0 75%,transparent 0) 0 0/50% 50%', Zigzag: 'linear-gradient(135deg,#fffb 25%,transparent 25%) 0 0/40% 40%,linear-gradient(225deg,#fffb 25%,transparent 25%) 0 0/40% 40%', Bars: 'repeating-linear-gradient(90deg,#fffc 0 14%,transparent 0 30%)', Diamonds: 'conic-gradient(from 45deg,#fffb 25%,transparent 0 50%,#fffb 0 75%,transparent 0) 0 0/36% 36%' };
const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const lookOf = s => { const R = CAST.RUNNERS[s.m]; return { m: s.m, name: save.names[s.m] || R.name, kind: R.kind, icon: R.icon, color: R.color, pattern: CAST.PATTERNS[R.p] }; };
const mug = m => `<b class="mug" style="--m:${m}"></b>`;
const face = L => `<i class="face" style="background:${CAST.markOn(L.color) === '#ffffff' ? PCSS[L.pattern] : PCSS[L.pattern].replace(/#fff[bc]/g, '#1b1230b0')},${L.color}">${mug(L.m)}</i>`;
const seats = [{ n: 0, m: CAST.RUNNERS[save.me] && save.own.includes(save.me) ? save.me : 0, phone: null, lat: Math.max(-0.12, Math.min(0.12, +store.get('lat', 0) || 0)) }];
const gone = i => run && run.left && run.left[i]; // a phone dropped out of this run while it had that runner
const freeRunner = () => { const free = save.own.filter(i => !seats.some(s => s.m === i)); return free.find(i => !gone(i)) ?? free[0] ?? 0; };
function newSeat(o = {}) { if (seats.length >= MAX) return null; let n = 1; while (seats.some(s => s.n === n)) n++; const s = Object.assign({ n, m: freeRunner(), phone: null }, o); if (s.n) seats.push(s); else seats.unshift(s); if (mode === 'title') attract(); else if ((mode === 'play' || mode === 'pause') && run && !run.over) { addCrit(run.addPlayer(s.n)); helpers(); } return s; }
// Seat 0 is whoever holds the remote (or the keyboard, or touches this screen). Every phone brings a seat of its own, so the
// two never steer the same runner. With phones playing, seat 0 can step out (the title's Remote row, or by not touching a
// move for IDLE seconds of a run) and its first move in a run brings it back.
const IDLE = 10, home = () => seats.find(s => s.n === 0); let homeMoved = false;
const recount = () => { if (run && (mode === 'play' || mode === 'pause')) { run.key = bestKey(); run.bestWas = bestNow(); } };
function homeIn() { if (home() || !newSeat({ n: 0, m: seats.some(s => s.m === save.me) || !save.own.includes(save.me) ? freeRunner() : save.me })) return !!home(); recount(); return true; }
function homeOut() { const s = home(); if (!s || !seats.some(q => q.phone != null)) return false; dropSeat(s); recount(); tell(); return true; }
function homeIdle() { if (mode === 'play' && !homeMoved && run.time > IDLE && !run.over && homeOut()) toast(`${TV ? 'Remote' : 'This screen'}: ${TOUCH ? 'swipe' : 'press an arrow'} to jump in`); }
// the helper hops and slides for someone small; they turn it on from their phone
function favourites(signs) { // tell the rules who loves what, and put their faces on the signs
  const f = {}; for (const p of run.players) { const s = seats.find(q => q.n === p.id), L = s && CAST.RUNNERS[s.m]; if (!L) continue; p.loves = L.loves[0]; (f[p.loves] = f[p.loves] || []).push(s.m); }
  if (signs && JSON.stringify(f) !== JSON.stringify(fans)) { fans = f; L.signs(fans); }
}
function helpers() { if (run) for (const p of run.players) { const s = seats.find(q => q.n === p.id); p.help = !!(s && s.help); } }
function dropSeat(s) { const i = seats.indexOf(s); if (i < 0 || seats.length < 2) return; seats.splice(i, 1); if (mode === 'title') attract(); else if (run) { const c = view.crit[run.players.findIndex(p => p.id === s.n)], old = view.crit.slice(); run.removePlayer(s.n); if (c) L.dropCrit(c); view.crit = []; run.players.forEach((p) => { const k = old.find(q => q && q.p === p); p.i = run.players.indexOf(p); view.crit[p.i] = k; }); if (!run.players.length) quit(); } }
function setRunner(s, i) { if (!save.own.includes(i) || seats.some(q => q !== s && q.m === i)) return false; s.m = i; if (s.n === 0) { save.me = i; keep('me'); } if (mode === 'title') attract(); else if (run) { const p = run.players.find(q => q.id === s.n), c = p && view.crit[p.i]; if (p) { if (c) L.dropCrit(c); addCrit(p); favourites(); crewKey = ''; } } return true; }
// a phone that dropped out in the middle of a run (it dozed off, or lost the Wi-Fi) and comes back as the same runner has everything it had before
function leave(s) { const p = run && (mode === 'play' || mode === 'pause') && run.players.find(q => q.id === s.n); if (p) (run.left = run.left || {})[s.m] = { stats: p.stats, lat: p.lat }; }
function claim(s) {
  const was = gone(s.m), p = was && run.players.find(q => q.id === s.n); if (!p) return; delete run.left[s.m]; p.lat = was.lat;
  for (const k in was.stats) p.stats[k] = k === 'bestStreak' || k === 'big' || k === 'risky' ? Math.max(p.stats[k], was.stats[k]) : p.stats[k] + was.stats[k];
}
function unlock(i) { const R = CAST.RUNNERS[i]; if (!R || save.own.includes(i) || mode !== 'title' || save.caps < R.cost) return false; save.caps -= R.cost; save.own.push(i); keep('caps'); keep('own'); fx.record(); return true; }
// hats: bought once for everyone, worn by whichever runners you like
function buyHat(k) { const H = CAST.HATS[k]; if (!H || save.hats.includes(k) || save.caps < H.cost) return false; save.caps -= H.cost; save.hats.push(k); keep('caps'); keep('hats'); fx.record(); return true; }
function setHat(s, k) { if (!save.hats.includes(k)) return; save.hat[s.m] = k; keep('hat'); const c = view.crit.find(q => q && q.p.id === s.n); if (c) { L.wearHat(c, k); c.joy = 1; } }
function newViewCrit() { for (const c of view.crit) if (c) L.dropCrit(c); view.crit = []; for (const p of run.players) addCrit(p); }

// ---------- chores: three little goals at a time, worth caps, shared by the whole team ----------
const sum = k => run.players.reduce((a, p) => a + p.stats[k], 0);
const CHORES = {
  perfect: { n: [3, 6, 10, 15], say: n => `Land ${n} perfect hops`, now: () => sum('perfect') }, streak: { n: [2, 3, 4, 6], say: n => `${n} perfect hops in a row`, now: () => Math.max(...run.players.map(p => p.stats.bestStreak)) },
  close: { n: [4, 8, 14, 22], say: n => `${n} close calls`, now: () => sum('close') }, big: { n: [1, 2, 3, 4], say: n => n > 1 ? `${n} Big Hops` : 'Do a Big Hop', now: () => Math.max(...run.players.map(p => p.stats.big)) },
  caps: { n: [80, 180, 350, 600], say: n => `Collect ${n} caps`, now: () => run.caps }, fences: { n: [5, 10, 18, 28], say: n => `Hop ${n} fences`, now: () => run.fences },
  slick: { n: [2, 4, 7, 10], say: n => `Go down ${n} slippery slides`, now: () => sum('slick') },
  bounce: { n: [2, 4, 7, 10], say: n => `Bounce on ${n} trampolines`, now: () => sum('bounce') }, risky: { n: [1, 2, 4, 6], say: n => n > 1 ? `Pick ${n} ×2 yards` : 'Pick a ×2 yard', now: () => run.players.length ? run.players[0].stats.risky : 0 },
};
const chores = store.get('chores', { on: ['perfect', 'close', 'fences'], lv: {} }); chores.on = chores.on.filter(k => CHORES[k]);
const choreN = k => CHORES[k].n[Math.min(3, chores.lv[k] || 0)], chorePay = k => 40 + 30 * Math.min(3, chores.lv[k] || 0);
const choreAt = k => CHORES[k].now() - (run.chores.from[k] || 0); // counted from when the goal was handed out
function pickChores() { // finished ones make way for others, and come back harder later
  const was = run.chores ? [...run.chores.done] : []; for (const k of was) chores.lv[k] = Math.min(3, (chores.lv[k] || 0) + 1);
  chores.on = chores.on.filter(k => !was.includes(k)); const left = Object.keys(CHORES).filter(k => !chores.on.includes(k) && !was.includes(k) && !(k === 'streak' && run.chores && !run.over && CHORES.streak.now() >= choreN(k)) /* already done this run */).sort((a, b) => (chores.lv[a] || 0) - (chores.lv[b] || 0) || Math.random() - 0.5);
  while (chores.on.length < 3 && left.length) chores.on.push(left.shift()); store.set('chores', chores);
}
function freshChores() { pickChores(); run.chores = null; }
function moreChores() { // all three done and still running: three more, starting from here
  pickChores(); const c = run.chores = { list: chores.on.slice(), done: new Set(), from: {} }; for (const k of c.list) c.from[k] = k === 'streak' ? 0 : CHORES[k].now(); // a streak can't be counted from halfway
  toast('🎯 3 new goals!');
}
function checkChores(last) { const c = run.chores; if (!c || (run.over && !last)) return; for (const k of c.list) if (!c.done.has(k) && choreAt(k) >= choreN(k)) { c.done.add(k); run.caps += chorePay(k); fx.star(); toast(`✔ ${CHORES[k].say(choreN(k))} <b>+${chorePay(k)}</b>`); } 
  if (!last && c.done.size === c.list.length) { if (!c.next) c.next = run.time + 6; else if (run.time > c.next) moreChores(); }
}
function toast(h) { const old = $('toast'), t = old.cloneNode(false); t.innerHTML = h; t.hidden = false; old.replaceWith(t); if (seats.length > 1) $('tip').hidden = true; /* a fresh one starts its animation by itself */ document.body.classList.add('note'); clearTimeout(toast.t); toast.t = setTimeout(() => { $('toast').hidden = true; document.body.classList.remove('note'); }, 2600); }
const choreList = () => run.chores ? '<ul class="chores">' + run.chores.list.map(k => { const d = run.chores.done.has(k), n = choreN(k); return `<li${d ? ' class="done"' : ''}><i>${d ? '✔' : ''}</i>${CHORES[k].say(n)} <b>${d ? '+' + chorePay(k) : Math.min(n, choreAt(k)) + '/' + n}</b></li>`; }).join('') + '</ul>' : '';

// ---------- modes and menus ----------
const HOWTO = TV ? '▲&nbsp;hop &nbsp; ▼&nbsp;slide &nbsp; ◀&nbsp;▶&nbsp;dodge' : TOUCH ? 'Swipe: ▲&nbsp;hop, ▼&nbsp;slide, ◀&nbsp;▶&nbsp;dodge' : '▲&nbsp;hop, ▼&nbsp;slide, ◀&nbsp;▶&nbsp;dodge';
function attract() { // the title: the team lined up in the garden, facing you, with the first fence behind them
  bots = []; if (view && run && run.lineup) { run.players = seats.map((s, i) => run.newPlayer(s.n, i, seats.length)); newViewCrit(); return; }
  run = new Run({ seats: seats.map(s => s.n), skill: 'easy', seed: Math.random() * 1e9 | 0 }); run.lineup = true; run.sections[0].b = 21; run.obs = []; run.coins = []; run.items = []; newView(); L.newDay();
}
function title(stay) { // stay: only the look changes, and whoever is in the menu keeps their place
  mode = 'title'; if (lookNext !== look) changeLook(); L.title(); if (!stay) { title.show = title.hat = undefined; menuAt = 0; } attract(); duck(0.75); showMenu();
}
function begin() {
  L.preload(true);
  if (run) freshChores(); const skill = save.skill; mode = 'play'; homeMoved = false; save.runs++; keep('runs'); bots = seats.filter(s => BOT || s.bot).map(s => new Bot(s.n, { slip: 0.05, wob: 0.1, seed: s.n }));
  wait = 0; run = new Run({ seats: seats.map(s => s.n), skill, seed: +query.get('seed') || (skill === 'today' ? +today() : Math.random() * 1e9 | 0), rivals: seats.length > 1 && save.play === 'rivals' }); run.chores = { list: chores.on.slice(), done: new Set(), from: {} }; const apart = mate() ? [[seats[0].n, -1], [mate().n, 1]] : LOOK === 'both' ? seats.slice(0, 3).map((s, i) => [s.n, [0, -1, 1][i]]) : []; for (const [n, l] of apart) { const p = run.players.find(p => p.id === n); p.lane = l; p.x = l * 2.4; } if (save.runs <= 2) run.grace = 3; run.key = bestKey(); run.bestWas = bestNow(); helpers(); favourites(true); for (const p of run.players) p.lat = seats.find(s => s.n === p.id).lat || 0; newView(); if (!CALM) { view.intro = 0; view.mz = 5.4; } L.newDay(); duck(1); acc = 0; crewKey = ''; stars();
  $('fenceN').textContent = 0; $('lead').innerHTML = seats.length > 1 ? '' : mug(seats[0].m); showMenu(); fx.click();
  const tip = $('tip'); const m2 = mate(); tip.innerHTML = m2 ? `${mug(seats[0].m)} swipe this side &nbsp; <b>|</b> &nbsp; swipe this side ${mug(m2.m)}` : run.S.help ? (TOUCH ? 'Swipe sideways to pick a lane' : '◀&nbsp;▶&nbsp;pick a lane') : HOWTO; tip.hidden = false; clearTimeout(begin.t); begin.t = setTimeout(() => { tip.hidden = true; }, seats.length > 1 ? 4400 : 5200);
}
function pause() { if (mode !== 'play' || run.over) return; mode = 'pause'; menuAt = 0; $('tip').hidden = true; mowerNear(0); duck(0.4); showMenu(); fx.click(); }
// played with phones, nobody touches the big screen, so ask it not to doze off
let lock = null; function awake() {
  const want = !document.hidden && (mode === 'play' || seats.some(s => s.phone != null)); if (!navigator.wakeLock) return;
  if (want && !lock) { lock = 'asking'; navigator.wakeLock.request('screen').then(l => { lock = l; l.addEventListener('release', () => { lock = null; }); }).catch(() => { lock = null; }); }
  else if (!want && lock && lock.release) lock.release();
}
function resume() { mode = 'play'; duck(1); showMenu(); wait = 1.8; } // three, two, one: time to find your thumbs
let wait = 0, waitN = 0;
function quit() { freshChores(); $('toast').hidden = true; fx.click(); title(); }
function sharpen() { // between runs, where a hiccup doesn't matter
  const n = smooth.length, ok = n >= 6 && smooth.filter(f => f > 56).length > n * 0.85 && Math.min(...smooth) > 51; smooth = [];
  if (ok && !trim && !HQ && sharpAsked === null && LOOK !== 'test' && sharp < store.get(own('sharpTop'), 2) && SHARP[sharp] < (devicePixelRatio || 1)) { sharp++; store.set(own('sharp'), sharp); L.resize(); }
}
function finish() {
  for (const p of run.players) { const s = seats.find(q => q.n === p.id); if (s) s.lat = p.lat; if (s && !s.n) store.set('lat', +p.lat.toFixed(3)); } // the TV's and the phone's delay won't have changed by the next run
  checkChores(true); sharpen(); taste(); mode = 'end'; menuAt = 0; mowerNear(0); $('shout').innerHTML = ''; $('tip').hidden = $('toast').hidden = true; duck(0.6); const key = run.key; run.bestWas = save.best[key] || 0; run.record = run.fences > run.bestWas;
  if (run.S.day) { run.gift = Object.keys(save.best).some(k => k.startsWith(key.slice(0, 14))) ? 0 : 50; run.caps += run.gift; for (const k in save.best) if (k.startsWith('today') && !k.startsWith(key.slice(0, 14))) delete save.best[k]; if (!run.record) { save.best[key] = run.bestWas; keep('best'); } }
  if (run.record) { save.best[key] = run.fences; keep('best'); fx.record(); } save.caps += run.caps; keep('caps'); podium(); showMenu(); if (BOT) setTimeout(begin, 4000); // #bot plays on by itself; ?players=6 for a full garden
}
function podium() { // the team lines up to celebrate right where the run ended, with the next fence behind them
  const s = run.yardNow() || run.sections.find(q => q.b > run.dist) || run.sections[0], d = run.dist = s.b - 21, moon = view.moon; s.a = Math.min(s.a, d - 30); run.sections = run.sections.slice(run.sections.indexOf(s)); run.obs = []; run.coins = []; run.items = []; run.balloons = []; run.hoops = []; run.v = 0;
  newView(); if (run.rivals && run.players.length > 1) L.wearHat(view.crit[[...run.players].sort((a, b) => points(b) - points(a))[0].i], CAST.HATS.findIndex(H => H.icon === '👑')); view.side += d; view.houses += d; view.moon = moon; if (run.fences) { fx.cheer(run.players.length); for (const x of [-2.4, 0, 2.4]) burst(x, 3, -1, FACE_UP, 22, 5, 9); }
}
function badges() { // something good to say about everyone
  const ps = run.players, out = new Map(), left = new Set(ps); const give = (f, t) => { const b = [...left].sort((a, c) => f(c) - f(a))[0]; if (b && f(b) > 0) { out.set(b, t(b)); left.delete(b); } };
  give(p => p.stats.perfect, p => `Perfect hopper (${p.stats.perfect})`); give(p => p.stats.grabs, p => `Best rider (${p.stats.grabs})`); give(p => p.stats.caps, p => `Cap collector (${p.stats.caps})`); give(p => p.stats.close, p => `Daredevil (${p.stats.close})`); give(p => p.stats.good, () => 'Steady hopper'); give(p => p.stats.crash, () => 'Bravest bonker'); for (const p of left) out.set(p, 'Good sport'); return out;
}
let menuAt = 0, rows = [];
// two short runs in a row, or one very long one: offer the next skill down or up on the end card
let short = 0, offer = null;
function taste() { const k = save.skill, next = { easy: 'little', normal: 'easy', wild: 'normal' }[k], up = { easy: 'normal', normal: 'wild' }[k]; short = run.fences < 3 ? short + 1 : 0; offer = short >= 2 && next ? next : run.fences >= 30 && up ? up : null; }
// how the run did against the best one, and how little was missing
const versus = () => { const day = run.S.day, best = run.bestWas, off = best - run.fences; return run.record ? day ? '🎉 Best today!' : '🎉 New family record!' : off >= 0 && run.fences > 2 && off <= Math.max(2, best * 0.15) ? `${off + 1} more for ${day ? 'today’s best' : 'the record'}!` : `${day ? 'Best today' : 'Best'}: ${best}`; };
const today = () => { const d = new Date(); return `${d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()}`; };
const bestKey = () => (save.skill === 'today' ? 'today ' + today() : save.skill) + (seats.length > 1 ? '-team' : ''); // today's best is only for today
const bestNow = () => save.best[bestKey()] || 0;
// what the saved caps could buy: the best thing they can pay for now, or else the next one to save up for
function prize() {
  const all = [...CAST.RUNNERS.map((R, i) => ({ i, of: 'show', icon: R.icon, name: save.names[i] || R.name, cost: R.cost || 0, got: save.own.includes(i) })), ...CAST.HATS.map((H, i) => ({ i, of: 'hat', icon: H.icon, name: H.name, cost: H.cost || 0, got: save.hats.includes(i) }))].filter(q => !q.got && q.cost).sort((a, b) => a.cost - b.cost);
  const can = all.filter(q => q.cost <= save.caps); return can.length ? { ...can[can.length - 1], can: true } : all[0] || null;
}
function menuRows() {
  const s0 = seats[0], sound = { id: 'sound', label: 'Sound', value: save.music ? 'All on' : save.fx ? 'Effects only' : 'Off', adj: true };
  if (mode === 'title') {
    const show = title.show ?? s0.m, R = CAST.RUNNERS[show], own = save.own.includes(show), r = [{ id: 'play', label: 'Hop!', go: true }];
    r.push({ id: 'runner', m: own ? show : undefined, label: own ? save.names[show] || R.name : `🔒 ${R.name}`, value: own ? 'loves ' + R.loves[1] : save.caps >= R.cost ? `buy ${R.cost}` : `${save.caps}/${R.cost}`, adj: true });
    const m2 = mate(); if (m2) r.push({ id: 'mate', m: m2.m, label: lookOf(m2).name, value: 'on the right', adj: true });
    const hk = title.hat ?? (save.hat[show] || 0), H = CAST.HATS[hk], got = save.hats.includes(hk); r.push({ id: 'hat', label: got ? hk ? `${H.icon} ${H.name}` : 'Hat' : `🔒 ${H.name}`, value: got ? hk ? '' : 'none' : save.caps >= H.cost ? `buy ${H.cost}` : `${save.caps}/${H.cost}`, adj: true });
    r.push({ id: 'skill', label: 'Skill', value: SKILLS[save.skill].name, adj: true }); if (seats.length > 1) r.push({ id: 'mode', label: 'Mode', value: save.play === 'rivals' ? '🏁 Rivals' : '🤝 Teamwork', adj: true }); if (TOUCH && Math.min(innerWidth, innerHeight) >= 600) r.push({ id: 'share', label: mate() ? 'Two' : 'One', value: mate() ? 'on one screen' : 'on this screen', adj: true });
    if (seats.some(s => s.phone != null)) r.push({ id: 'here', label: TV ? 'Remote' : 'This screen', value: home() ? 'is playing' : 'just menus', adj: true });
    if (LOOK === 'blocks') r.push({ id: 'look', label: 'Look', value: lookNext === look ? LOOKS[look] : LOOKS[lookNext] + '…', adj: true }); return r;
  }
  if (mode === 'pause') return [{ id: 'resume', label: 'Keep hopping', go: true }, sound, { id: 'again', label: 'Start over' }, { id: 'home', label: 'Quit to title' }];
  if (mode === 'end') return [{ id: 'again', label: 'Go again!', go: true }, offer ? { id: 'offer', label: `Try ${SKILLS[offer].name}` } : null, (q => offer ? { id: 'home', label: 'Home' } : q ? q.can ? { id: 'prize', m: q.of === 'show' ? q.i : undefined, label: `${q.of === 'show' ? '' : q.icon + ' '}Get ${q.name}`, value: `${q.cost} caps` } : { id: 'home', label: 'Home', value: `${q.name} in ${q.cost - save.caps} caps` } : { id: 'home', label: 'Home' })(prize())].filter(Boolean);
  return [];
}
function showMenu() {
  awake();
  const m = $('menu'), open = mode !== 'play'; m.hidden = !open; $('hud').hidden = mode === 'title' || mode === 'end'; $('crew').hidden = $('mid').hidden = mode !== 'play'; /* the pause card needs their room */ document.body.classList.toggle('many', seats.length > 1); $('logo').hidden = mode !== 'title'; document.body.classList.toggle('home', mode === 'title' || mode === 'end'); document.body.classList.toggle('won', mode === 'end'); $('bottom').style.margin = mode === 'title' ? '' : mode === 'end' ? 'auto 0 0' : 'auto 0'; tell();
  if (!open) return;
  rows = menuRows(); menuAt = Math.min(menuAt, rows.length - 1);
  $('rows').innerHTML = rows.map((r, i) => `<button class="row${r.go ? ' go' : ''}${(r.label + (r.value || '')).length > 19 ? ' long' : ''}${i === menuAt && (!TOUCH || r.go) ? ' on' : ''}" data-i="${i}">${r.adj ? '<i data-a="-1">◀</i>' : ''}<span>${r.m >= 0 ? mug(r.m) : ''}${esc(r.label)}${r.value ? ` <em>${esc(r.value)}</em>` : ''}</span>${r.adj ? '<i class="r" data-a="1">▶</i>' : ''}</button>`).join('');
  let h = '';
  if (mode === 'title') { const b = bestNow(); h = SKILLS[save.skill].help ? '<p id="best">Just pick a lane!</p>' : save.skill === 'today' && !b ? '<p id="best">New yards every day, same for all</p>' : b ? `<p id="best">${save.skill === 'today' ? 'Best today' : 'Best'}: ${b} fence${b === 1 ? '' : 's'} &nbsp; ${save.caps}&nbsp;caps</p>` : `<p id="best">${HOWTO}</p>`; }
  if (mode === 'pause') h = '<h2>Paused</h2>' + choreList();
  if (mode === 'end') {
    const n = run.fences, said = n ? `${n} fence${n === 1 ? '' : 's'} hopped` : 'Good try', top = run.rivals && run.players.length > 1 ? [...run.players].sort((a, c) => points(c) - points(a))[0] : null; h = `<h2>${top ? esc(nameOf(top)) + ' wins!' : said + '!'}</h2><p>${[top && said, run.togN && `All together: ${run.togN}`, versus(), `+${run.caps} caps${run.gift ? ' (50 daily treat)' : save.caps > run.caps ? ` (${save.caps} saved)` : ''}`].filter(Boolean).map(q => `<nobr>${q}</nobr>`).join(' &nbsp; ')}</p>`;
    if (run.players.length > 1) { const b = badges(), list = [...run.players]; if (run.rivals) list.sort((a, c) => points(c) - points(a)); h += `<div class="crew" style="--n:${Math.min(2, list.length)}">` + list.map((p, i) => { const L = lookOf(seats.find(s => s.n === p.id) || { m: 0 }); return `<div class="res">${face(L)}<span>${run.rivals && i === 0 ? '👑 ' : ''}${esc(L.name)}<small>${run.rivals ? points(p) + ' points' : b.get(p)}</small></span></div>`; }).join('') + '</div>'; }
    else { const p = run.players[0]; h += `<p>Perfect&nbsp;hops:&nbsp;${p.stats.perfect}${p.stats.bestStreak > 1 ? ` &nbsp; Best&nbsp;streak:&nbsp;${p.stats.bestStreak}` : ''}</p>`; }
  }
  if (mode === 'end' && !offer) h += choreList();
  $('card').classList.toggle('mid', mode === 'end' || mode === 'title'); $('head').innerHTML = h; showJoin(); $('bottom').style.setProperty('--fit', mode !== 'title' || $('join').hidden || rows.length < 6 ? 1 : rows.length > 6 ? 0.8 : 0.9); view.free = $('card').getBoundingClientRect().top / innerHeight;
}
function act(i, dir = 0) {
  const r = rows[i]; if (!r) return; menuAt = i; wake();
  if (r.id === 'play') return begin(); if (r.id === 'again') return begin(); if (r.id === 'offer') { save.skill = offer; keep('skill'); return begin(); } if (r.id === 'home') return quit(); if (r.id === 'prize') { const q = prize(); quit(); title[q.of] = q.i; attract(); menuAt = menuRows().findIndex(w => w.id === (q.of === 'hat' ? 'hat' : 'runner')); showMenu(); return; } if (r.id === 'resume') return resume();
  fx.click();
  if (r.id === 'sound') { const k = save.music ? 0 : save.fx ? 1 : 2, n = (k + (dir || 1) + 3) % 3; save.music = n === 0; save.fx = n < 2; keep('music'); keep('fx'); setSound(save.music, save.fx); }
  if (r.id === 'skill') { const k = Object.keys(SKILLS); save.skill = k[(k.indexOf(save.skill) + (dir || 1) + k.length) % k.length]; keep('skill'); }
  if (r.id === 'share') { const m = mate(); if (m) dropSeat(m); else newSeat({ side: true }); }
  if (r.id === 'here') { if (home()) homeOut(); else homeIn(); }
  if (r.id === 'mate') { const m = mate(), N = CAST.RUNNERS.length; let n = m.m; do { n = (n + (dir || 1) + N) % N; } while (!save.own.includes(n) || seats.some(q => q !== m && q.m === n)); setRunner(m, n); }
  if (r.id === 'look') { const k = Object.keys(LOOKS); lookNext = k[(k.indexOf(lookNext) + (dir || 1) + k.length) % k.length]; store.set('look', lookNext); changeLook(); }
  if (r.id === 'mode') { save.play = save.play === 'rivals' ? 'team' : 'rivals'; keep('play'); }
  if (r.id === 'hat') {
    const me = title.show ?? seats[0].m, cur = title.hat ?? (save.hat[me] || 0), N = CAST.HATS.length;
    if (!dir && !save.hats.includes(cur)) { if (buyHat(cur)) { setHat(seats[0], cur); title.hat = undefined; burst(0, 2, 0, FACE_UP, 50, 8, 10); } else fx.bump(); }
    else { const n = (cur + (dir || 1) + N) % N; if (save.hats.includes(n) && title.show === undefined) { title.hat = undefined; setHat(seats[0], n); } else { title.hat = n; attract(); } }
  }
  if (r.id === 'runner') {
    title.hat = undefined;
    const cur = title.show ?? seats[0].m, N = CAST.RUNNERS.length;
    if (!dir && !save.own.includes(cur)) { if (unlock(cur)) { title.show = undefined; setRunner(seats[0], cur); burst(0, 2, 0, FACE_UP, 50, 8, 10); } else fx.bump(); }
    else { let n = cur; do { n = (n + (dir || 1) + N) % N; } while (seats.some((s, k) => k && s.m === n)); if (save.own.includes(n)) { title.show = undefined; setRunner(seats[0], n); } else { title.show = n; attract(); } }
  }
  showMenu();
}
function menuKey(k) {
  if (k === 'ArrowUp' || k === 'ArrowDown') { menuAt = (menuAt + (k === 'ArrowUp' ? -1 : 1) + rows.length) % rows.length; fx.lane(); showMenu(); }
  else if (k === 'ArrowLeft' || k === 'ArrowRight') { if (rows[menuAt] && rows[menuAt].adj) act(menuAt, k === 'ArrowLeft' ? -1 : 1); }
  else if (k === 'Enter') act(menuAt); else if (k === 'Back') back();
}
function back() { if (mode === 'play') { pause(); return true; } if (mode === 'pause') { resume(); return true; } if (mode === 'end') { quit(); return true; } return false; }
const MOVE = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', Enter: 'u' };
function key(k, seat = 0) { wake(); if (!L) return; if (k === 'Back') return back(); if (mode === 'play') { if (run.over || !MOVE[k]) return; move(seat, MOVE[k]); } else if (mode !== 'end' || run.overT > 0.4) menuKey(k); }

// ---------- buttons, swipes, remotes and pads ----------
const KEYS = { ' ': 'Enter', Escape: 'Back', Backspace: 'Back', p: 'Back' }, WASD = { w: 'ArrowUp', a: 'ArrowLeft', s: 'ArrowDown', d: 'ArrowRight' };
addEventListener('keydown', e => {
  const k = KEYS[e.key] || e.key; if (e.repeat && mode === 'play') return;
  const w = WASD[e.key.toLowerCase()]; if (w) { // a second person on the same keyboard
    let s = seats.find(q => q.kbd); if (!s && mode === 'title' && w === 'ArrowUp') { s = newSeat({ kbd: true }); showMenu(); return; } return key(w, s ? s.n : 0); }
  if (MOVE[k] || k === 'Back') { e.preventDefault(); key(k); }
});
// Two people can share a tablet: the left half of the screen is player one's, the right half player two's.
const touches = new Map(), mate = () => seats.find(q => q.side), half = x => { const m = mate(); return m && x > innerWidth / 2 ? m.n : 0; };
const swiped = (t, k) => { if (mode === 'play') move(t.seat, k); };
addEventListener('pointerdown', e => { wake(); if (e.target.closest('button')) return; if (!mate()) touches.clear(); touches.set(e.pointerId, { x: e.clientX, y: e.clientY, seat: half(e.clientX), done: false, fired: 0 }); });
// one swipe is one move: after it goes, the finger gets a moment before the next
function swipe(e, end) {
  const t = touches.get(e.pointerId); if (!t) return; const now = performance.now(), dx = e.clientX - t.x, dy = e.clientY - t.y, far = Math.max(18, Math.min(innerWidth, innerHeight) * 0.045);
  if (!end && now - t.fired < 130) { t.x = e.clientX; t.y = e.clientY; return; }
  if (Math.max(Math.abs(dx), Math.abs(dy)) > far && now - t.fired >= 130) { swiped(t, Math.abs(dx) > Math.abs(dy) ? dx < 0 ? 'l' : 'r' : dy < 0 ? 'u' : 'd'); t.x = e.clientX; t.y = e.clientY; t.done = true; t.fired = now; }
  else if (end && !t.done) swiped(t, 'u');
  if (end) touches.delete(e.pointerId);
}
addEventListener('pointermove', e => swipe(e, false)); addEventListener('pointerup', e => swipe(e, true)); addEventListener('pointercancel', e => touches.delete(e.pointerId)); addEventListener('contextmenu', e => e.preventDefault());
$('card').addEventListener('click', e => { const b = e.target.closest('.row'); if (!b) return; const a = e.target.closest('[data-a]'); act(+b.dataset.i, a ? +a.dataset.a : 0); });
$('pauseBtn').addEventListener('click', () => (mode === 'play' ? pause() : resume()));
addEventListener('visibilitychange', () => { if (document.hidden) { pause(); suspend(true); } else { if (sound.ctx) suspend(false); awake(); } });
const padWas = new Map();
function pads() {
  const g = navigator.getGamepads ? navigator.getGamepads() : []; for (const q of g) { if (!q) continue; const b = i => q.buttons[i] && q.buttons[i].pressed, ax = q.axes[0] || 0, ay = q.axes[1] || 0, now = { ArrowLeft: b(14) || ax < -0.55, ArrowRight: b(15) || ax > 0.55, ArrowUp: b(12) || ay < -0.55, ArrowDown: b(13) || ay > 0.55, Enter: b(0) || b(2), Back: b(9) || b(1) }, was = padWas.get(q.index) || {}; padWas.set(q.index, now);
    for (const k in now) if (now[k] && !was[k]) { let s = seats.find(z => z.pad === q.index); if (!s) { if (!seats.some(z => z.pad !== undefined) && home()) s = home(), s.pad = q.index; else { s = newSeat({ pad: q.index }); showMenu(); continue; } } if (s) key(k, s.n); } }
}
// the TV app calls these: remote keys arrive as (player, name, down); fhBack says if the game used the Back press.
// The app always says player 1, whoever else is playing, so the number is no seat: the remote is always seat 0.
window.onRemoteKey = (player, k, down) => { if (down) key(k); };
window.fhBack = () => { wake(); return !!L && back(); };

// ---------- phones as controllers (link.js), the party kit ----------
// Phone to TV:  J l|r|u|d a move   M <row> <-1|0|1> a tap on its copy of the menu   M back   F i pick a runner   L 0|1 the helper for little ones   T i wear (or buy) a hat
//               N name rename my runner   K key 0|1 a remote key   P t ping (link.js echoes)
// TV to phone:  JSON {v, mode, full, me, player, runners, menu, best} and 'H kind' to buzz
const LINK_V = 1, phones = new Map(), fakes = new Set(), sent = new Map(); let host = null, fakeHook = null, tellDue = false, tellAt = 0;
const SITE = /^https?:$/.test(location.protocol) && !/\.invalid$|appassets/.test(location.hostname) ? new URL('.', location.href).href : 'https://technickal1.github.io/house-horde/fence-hoppers/';
const roomCode = String(1000 + crypto.getRandomValues(new Uint16Array(1))[0] % 9000), secret = (() => { let s = store.get('secret2', null); if (!s) { s = Array.from(crypto.getRandomValues(new Uint8Array(20)), b => b.toString(16).padStart(2, '0')).join(''); store.set('secret2', s); } return s; })();
function sendTo(n, t) { if (fakes.has(n)) { if (!sent.has(n)) sent.set(n, []); sent.get(n).push(t); if (fakeHook) fakeHook(n, t); } else if (host) host.send(n, t); }
function feel(id, k) { const s = seats.find(q => q.n === id); if (s && s.phone != null) sendTo(s.phone, 'H ' + k); if (s && s.n === 0 && s.phone == null && TOUCH && navigator.vibrate) try { navigator.vibrate({ perfect: [20, 30, 45], good: 18, stumble: [30, 30, 30], crash: 90, big: [40, 30, 40, 30, 120], over: 200, bump: 30, back: 25, ready: 0, ride: 0, warn: [40, 40, 40] }[k] || 0); } catch (e) {} }
function tell() { tellDue = true; }
function stateFor(s) {
  const o = { v: LINK_V, mode, play: save.play }; if (!s) return Object.assign(o, { full: true });
  o.me = s.m; o.help = !!s.help; o.player = Object.assign({ n: s.n + 1, many: seats.length > 1 }, lookOf(s)); o.runners = CAST.RUNNERS.map((R, i) => ({ m: i, name: save.names[i] || R.name, kind: R.kind, loves: R.loves[1], icon: R.icon, color: R.color, pattern: CAST.PATTERNS[R.p], taken: seats.some(q => q !== s && q.m === i), locked: !save.own.includes(i), cost: R.cost || 0 })); o.caps = save.caps; o.hat = save.hat[s.m] || 0; o.hats = CAST.HATS.map((H, i) => ({ name: H.name, icon: H.icon, cost: H.cost || 0, locked: !save.hats.includes(i) }));
  if (mode !== 'play') { o.menu = { at: menuAt, rows: rows.map((r, i) => ({ i, id: r.id, label: r.label, value: r.value || '', adj: !!r.adj, go: !!r.go })).filter(r => !['runner', 'hat', 'mate', 'share'].includes(r.id)), title: mode === 'end' ? run.fences ? `${run.fences} fence${run.fences === 1 ? '' : 's'} hopped!` : 'Good try!' : mode === 'pause' ? 'Paused' : 'Fence Hoppers' }; if (mode === 'end' && run.players.length > 1) { const p = run.players.find(q => q.id === s.n); if (p) o.badge = run.rivals ? points(p) + ' points' : badges().get(p); } }
  return o;
}
function flushPhones(now) { if (!tellDue || !phones.size || now - tellAt < 50) return; tellDue = false; tellAt = now; for (const [n, s] of phones) sendTo(n, JSON.stringify(stateFor(s))); }
const phoneLink = {
  open: n => { if (seats.length >= MAX && !homeMoved && (mode !== 'play' || run.time > IDLE)) homeOut(); /* full, but nobody is using the remote */ const s = newSeat(); phones.set(n, s); if (s) s.phone = n; fx.back(); if (mode !== 'play') showMenu(); tell(); },
  heard: (n, t) => {
    const s = phones.get(n); if (!s || typeof t !== 'string') return; wake(); let m;
    if (t[0] === 'J') { if (mode === 'play') { if (run.left) claim(s); move(s.n, t[2]); } return; }
    if (t === 'M back') return back(); if ((m = /^M (\d) (-1|0|1)$/.exec(t))) { if (mode !== 'play' && (mode !== 'end' || run.overT > 0.4)) act(+m[1], +m[2]); return; }
    if ((m = /^F (\d+)$/.exec(t))) { unlock(+m[1]); setRunner(s, +m[1]); if (mode !== 'play') showMenu(); return tell(); }
    if ((m = /^T (\d+)$/.exec(t))) { buyHat(+m[1]); setHat(s, +m[1]); if (mode !== 'play') showMenu(); return tell(); }
    if ((m = /^L ([01])$/.exec(t))) { s.help = m[1] === '1'; helpers(); crewKey = ''; return tell(); }
    if ((m = /^N (.{1,10})$/s.exec(t))) { save.names[s.m] = m[1].trim() || undefined; keep('names'); crewKey = ''; if (mode !== 'play') showMenu(); return tell(); }
    if ((m = /^K (Arrow(?:Left|Right|Up|Down)|Enter|Back) 1$/.exec(t))) key(m[1], s.n);
  },
  gone: n => { if (!phones.has(n)) return; const s = phones.get(n); phones.delete(n); if (s) { leave(s); if (seats.length < 2) { homeIn(); if (mode === 'play') pause(); } /* the last one left: over to the remote, when it's ready */ dropSeat(s); recount(); } if (mode !== 'play') showMenu(); tell(); },
};
// (the web version pairs phones over the internet, so with none there is nothing to join; the store apps don't need it)
addEventListener('online', () => showJoin()); addEventListener('offline', () => showJoin());
function showJoin() {
  const el = $('join'); el.hidden = !(host || flags.has('join')) || mode !== 'title' || (TOUCH && Math.min(innerWidth, innerHeight) < 500) || (!navigator.onLine && !window.thsApp && !phones.size); if (el.hidden) return;
  $('joinCode').textContent = roomCode; if (window.hhQr && !$('joinQr').dataset.code) { const q = hhQr(SITE + 'controller.html#' + (window.hhTicket || roomCode)), g = $('joinQr'); g.setAttribute('viewBox', `0 0 ${q.s} ${q.s}`); g.firstElementChild.setAttribute('d', q.d); g.dataset.code = roomCode; }
  $('joinWho').innerHTML = seats.length > 1 || !home() ? seats.map(s => face(lookOf(s))).join('') : '';
}
if (window.hhHost && window.RTCPeerConnection && crypto.subtle && !window.FH_SOLO && !STILL && !BOT) hhHost({ code: roomCode, secret, name: 'Fence Hoppers', address: () => { try { const a = window.hhApp; return a && a.address ? String(a.address()) : ''; } catch (e) { return ''; } }, ...phoneLink }).then(h => { host = h; showJoin(); }).catch(() => {});

// ---------- coaching: the first few times each move comes up, say what to do. The very first time, a runner on their own gets all the time they need: the yard stops and waits for the right move ----------
const learn = store.get('learn', { u: 0, d: 0, s: 0, f: 0 }), tries = { u: 0, d: 0, s: 0, f: 0 }; let coachNow = null, hold = null, waited = 0;
const DID = { u: p => p.act === 'jump', d: p => p.act === 'slide', s: (p, L) => p.lane !== L, f: p => p.hop || p.act === 'hop' || p.act === 'big' };
// the next thing in this runner's lane, if it's less than a second away: k is the move it needs (u, d, s to the side, f for the fence)
function ahead(p) {
  const s = run.yardNow(), v = Math.max(1, run.v), pd = run.dist + p.off, tau = s && s.choices && !s.passed ? (s.b - pd) / v : 9;
  if (tau < 1.7) return tau > 0 && tau < 0.75 && !p.hop ? { k: 'f', t: tau } : null;
  const o = run.obs.find(q => q.lane === p.lane && q.d - q.len / 2 > pd && q.t !== 'tramp' && q.t !== 'slick' && !(q.t === 'plat' && q.ramp)), t = o ? (o.d - o.len / 2 - pd) / v : 9; if (t >= 1) return null;
  const open = [-1, 1].filter(q => Math.abs(p.lane + q) < 2 && !run.obs.some(b => b.lane === p.lane + q && 'block mover plat'.includes(b.t) && b.d + b.len / 2 > pd - 1 && b.d - b.len / 2 < pd + v * 0.7));
  return { k: o.t === 'low' || o.t === 'plat' ? 'u' : o.t === 'high' ? 'd' : 's', t, boxed: !open.length, side: open.length === 1 ? (open[0] < 0 ? '◀' : '▶') : '◀ ▶' };
}
const onPhone = p => !!p && seats.some(s => s.n === p.id && s.phone != null);
function coach(dt) {
  const p = run.players[0], s = run.yardNow(), v = Math.max(1, run.v), pd = p ? run.dist + p.off : 0; let k = null, slow = 0, near = 9, side = '', boxed = false;
  if (p && !run.big && !run.over && p.act !== 'ride' && !BOT && !bots.length && !p.help && !run.S.help) {
    const tau = s && s.choices && !s.passed ? (s.b - pd) / v : 9, a = ahead(p);
    if (tau < 1.7 && tau > 0 && !p.hop) { if (learn.f < 3) { k = 'f'; near = tau - HOP_AT; slow = run.players.length === 1 && tau < 0.9 && learn.f < 2 ? 0.55 : 0; } }
    else {
      if (a && p.act === 'run' && p.y < 0.5) { if (learn[a.k] < 2 && tries[a.k] < 4) { k = a.k; near = a.t - 0.3; } boxed = k === 's' && a.boxed; side = a.side; }
    }
  }
  if (k !== (coachNow && coachNow.k)) {
    if (coachNow && p) { const c = coachNow; if (p.stats.crash === c.crash && DID[c.k](p, c.lane)) { learn[c.k]++; store.set('learn', learn); if (c.held && mode === 'play') shout('That’s it!', 'good', 800); } else tries[c.k]++; }
    coachNow = k && { k, crash: p.stats.crash, lane: p.lane }; waited = 0;
    const S = TOUCH || onPhone(p), t = $('tip'); clearTimeout(begin.t); t.hidden = !k; t.classList.remove('now');
    if (k) t.innerHTML = k === 'f' ? `${S ? 'Swipe up' : 'Press ▲'} when the ring turns gold!` : S ? { u: 'Swipe up to jump', d: 'Swipe down to slide', s: `Swipe ${side} to dodge` }[k] : { u: '▲ to jump', d: '▼ to slide', s: `${side} to dodge` }[k];
  }
  hold = null;
  const stuck = boxed || (p && p.act === 'jump' && p.y >= 0.5); // nowhere to go, or still in the air: don't stop and wait for a move that can't be made
  if (k && !stuck && near <= 0 && !learn[k] && run.players.length === 1 && waited < 8 && !DID[k](p, coachNow.lane)) { waited += dt; hold = { u: 'u', d: 'd', s: 'lr', f: 'ulr' }[k]; slow = 0.003; if (!coachNow.held) { coachNow.held = true; $('tip').classList.add('now'); if (k === 'f') $('tip').textContent = TOUCH || onPhone(p) ? 'Now! Swipe up!' : 'Now! Press ▲'; } }
  return slow;
}
// Everybody who joined on a phone, a pad or the other half of the keyboard gets the same help as the first runner had, without stopping the run:
// an arrow over their own head for the first two things to jump, slide under and dodge, and the first two fences. Four tries at each, then it lets them be.
const ARROW = { u: '▲', d: '▼', f: '▲' };
function cues() {
  const box = $('cues'); if (mode !== 'play' || BOT || run.over || run.big || run.S.help || run.players.length < 2) { if (box.firstChild) box.textContent = ''; for (const p of run.players) p.cue = null; return; }
  for (const p of run.players) {
    const s = seats.find(q => q.n === p.id); let k = null, say = '', was = p.cue;
    if (s && !p.help && !bots.some(b => b.id === p.id) && p.act !== 'ride' && !(coachNow && p === run.players[0])) {
      const n = s.learn = s.learn || { u: 0, d: 0, s: 0, f: 0 }, m = s.tries = s.tries || { u: 0, d: 0, s: 0, f: 0 }, a = run.time > 1 && p.act === 'run' && ahead(p);
      if (a && n[a.k] < 2 && m[a.k] < 4) { k = a.k; say = ARROW[k] || a.side; }
    }
    const did = was && DID[was.k](p, was.lane); if (was && (did || was.k !== k)) { if (s) s[did && p.stats.crash === was.crash ? 'learn' : 'tries'][was.k]++; was.e.remove(); p.cue = null; if (did) continue; }
    if (k && !p.cue) { const e = document.createElement('b'); e.textContent = say; box.append(e); p.cue = { k, e, crash: p.stats.crash, lane: p.lane }; }
  }
}
function placeCues() { for (const p of run.players) if (p.cue && view.crit[p.i]) { const q = view.crit[p.i].root.position, [x, y] = L.spot(q.x, q.y + 2.4, q.z); p.cue.e.style.transform = `translate(${(x * innerWidth).toFixed(1)}px,${(y * innerHeight).toFixed(1)}px) translate(-50%,-100%)`; } }
const move = (seat, k) => { if (seat === 0) { homeMoved = true; if (!home()) { homeIn(); return; } } if (!hold || hold.includes(k)) run.input(seat, k); };

// ---------- the clock ----------
let last = performance.now(), acc = 0, fT = 0, fN = 0, worst = 0, slowT = 0, drawMs = 0;
function step(dt) {
  if (mode === 'play' || mode === 'title') {
    const ease = mode === 'play' ? coach(dt) : 0; if (mode === 'play' && wait > 0) { wait -= dt; const n = Math.ceil(wait / 0.6); if (n !== waitN && n > 0) { shout(String(n), 'big', 580, 3); fx.tick(n === 1); } waitN = n; dt *= 0.02; } else if (slowmo > 0) { slowmo -= dt; dt *= 0.3; } else if (ease) dt *= ease; acc += dt; let n = 0;
    while (acc >= 1 / 60 && n++ < 5) { acc -= 1 / 60; if (mode === 'title') continue; for (const b of bots) b.think(run); run.step(1 / 60); } if (n > 5) acc = 0;
    events(); homeIdle(); cues(); if (mode === 'play') { tempo(1 + (run.baseSpeed() - run.S.v0) / run.S.v1 * 0.2 + (run.big ? 0.04 : 0)); if (run.over && run.overT > 1.3) finish(); }
  } else if (mode === 'end') { run.overT += dt; }
  return dt;
}
function frame(now) {
  if (mode === 'title') L.preload(); requestAnimationFrame(frame); const real = (now - last) / 1000, dt = Math.min(0.05, real); last = now; pads();
  if (probe) { probe.done(real * 1000, performance.now()); probe.mark('go'); } const t0 = performance.now(), d2 = step(dt); if (probe) probe.mark('step'); if (mode !== 'pause') draw(d2); if (mode === 'play') hud(now); flushPhones(now); drawMs += performance.now() - t0; if (probe) { probe.mark('end'); probe.next(); }
  fT += real; fN++; worst = Math.max(worst, real);
  if (fT >= 2) {
    const fps = fN / fT; window.__stats = { fps: Math.round(fps), worst: Math.round(1 / worst), ms: +(drawMs / fN).toFixed(1), trim, sharp, ...L.stats(), hq: HQ, mode, players: run.players.length };
    if (flags.has('fps')) { $('fps').hidden = false; $('fps').textContent = Object.entries(window.__stats).map(e => e.join(' ')).join('  '); } console.log('FPS ' + JSON.stringify(window.__stats));
    if (mode === 'play' && !HQ && run.time > 3 && !document.hidden) smooth.push(fps);
    if (LOOK === 'test' || sharpAsked !== null) slowT = 0; // measured as it is
    else if (mode === 'play' && !HQ && sharp && fps < 51 && run.time > 3 && !document.hidden) { if (++slowT >= 2) { sharp--; store.set(own('sharp'), sharp); store.set(own('sharpTop'), sharp); slowT = 0; smooth = []; L.resize(); } }
    else if (mode === 'play' && HQ && !FORCED && fps < 47 && !document.hidden) { if (++slowT >= 2) { store.set(own('quality'), 'lo'); quality(false); } } 
    else if (mode === 'play' && !HQ && trim < 3 && fps < 44 && run.time > 3 && !document.hidden) { if (++slowT >= 2) { trim++; store.set(own('trim'), trim); slowT = 0; L.sight(); L.resize(); } } else slowT = 0;
    fT = fN = worst = drawMs = 0;
  }
}
addEventListener('resize', () => { if (!L) return; L.resize(); if (mode !== 'play') showMenu(); });
let runnersIn; musicAfter(new Promise(r => { runnersIn = r; })); if (TV) wake();
if (document.fonts && document.fonts.load) wordsIn = document.fonts.load('900 40px "HH Round"', '×2').then(() => CAST.faces.decode()).catch(() => {});
async function boot() {
  const open = async k => { const m = await VIEWS[k](); if (m.load) await m.load(hqOf(k)); putUp(k, m); };
  try { await open(look); } catch (e) { if (look === 'blocks') throw e; console.warn('look', e); await open('blocks'); }
  try { sessionStorage.removeItem('fh-retry'); } catch (e) {}
  L.ready.then(runnersIn); window.fhDebug = DEBUG;
  console.log('READY ' + Math.round(performance.now())); // milliseconds from opening the page to a title screen you can use
  if (BOT) { while (seats.length < Math.min(MAX, +query.get('players') || 1)) newSeat(); L.loaded.then(begin, begin); }
  last = performance.now(); if (!STILL) requestAnimationFrame(frame);
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.FH_SOLO) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (LOOK === 'test') Promise.all([import('./looktest.js'), import('./art.js')]).then(([m, ART]) => m.default(DEBUG, ART));
}
// test hooks (tools/fence-*.mjs)
const DEBUG = { get looks() { return L.loaded; }, get pools() { return L.pools; }, get look() { return look; }, get changing() { return changing; }, get view() { return view; }, sharpen(list) { smooth = list; sharpen(); return sharp; }, info: () => ({ ...L.stats(), pools: Object.fromEntries(Object.entries(L.pools).map(([k, p]) => [k, p.list.length]).filter(e => e[1])) }), setYard(k) { for (const s of run.sections) if (s.choices && !s.passed) s.choices = [k, k, k]; }, get run() { return run; }, get mode() { return mode; }, get waiting() { return wait > 0; }, get holding() { return !!hold; }, get seats() { return seats; }, get bots() { return bots; }, save, begin, pause, back, act, key, newSeat, dropSeat, showMenu, title, quality, setBots(o) { bots = seats.map(s => new Bot(s.n, Object.assign({ seed: s.n + 1 }, o))); },
  advance(t, drawLast = true) { const n = Math.round(t * 60); for (let i = 0; i < n; i++) { const d = step(1 / 60); if (drawLast && (i > n - 25 || i % 6 === 0)) draw(i > n - 25 ? d : 0.1, i === n - 1); } hudAt = 0; if (mode === 'play') hud(1e9); },
  until(f, max = 90) { let i = 0; for (; i < max * 60 && !f(run); i++) { step(1 / 60); if (i % 6 === 0) draw(0.1, false); } return i / 60; }, // play on, not showing it, until something happens
  phones: { open: n => { fakes.add(n); phoneLink.open(n); }, say: phoneLink.heard, gone: n => { phoneLink.gone(n); fakes.delete(n); }, sent: n => sent.get(n) || [], set hook(f) { fakeHook = f; }, flush: () => { tellDue = true; tellAt = -1e9; flushPhones(performance.now()); } } };
// what the looks read; the shell is the only one that changes any of it
export { BLOCKY, CALM, HQ, INTRO, LOOK, MAX, SHARP, STILL, fans, flags, mode, nameOf, newViewCrit, points, probe, run, save, seats, sharp, shout, time, trim, view };
boot().catch(e => { console.error(e); dispatchEvent(new Event('error')); }); // index.html says so, or tries again
