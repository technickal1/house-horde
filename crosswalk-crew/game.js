// Crosswalk Crew: the page. Draws the walk (rules.js) and turns buttons, touches and phones into the guard's one press
// and the crew's hops. One button must be enough for everything here: every menu lights its choices one after another.
import * as THREE from './three.module.min.js';
import { Walk, WALKS, LEVELS, HALF, GUARD_X, LINE, MAX, FOLK, seeded } from './rules.js';
import * as art from './art.js';
import { fx, wake as wakeSound, volume } from './audio.js';

const NAME = 'Crosswalk Crew', SAVE = 'cc-';
const $ = (i) => document.getElementById(i), flags = new Set(location.hash.slice(1).split(/[,&]/)), query = new URLSearchParams(location.search);
const TV = query.has('tv') || flags.has('tv') || window.CC_TV === true, STILL = flags.has('still'), BOT = flags.has('bot');
const TOUCH = !TV && (flags.has('touch') || (matchMedia('(pointer:coarse)').matches && navigator.maxTouchPoints > 0));
const HOME = /\.github\.io$|^localhost$|^127\./.test(location.hostname) || !!window.hhApp;      // our own site or the TV app: phones can join, and there is a game list to go back to
const store = { get(k, d) { try { const v = localStorage.getItem(SAVE + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(SAVE + k, JSON.stringify(v)); } catch (e) {} } };
const save = { walk: 0, level: 'stroll', hold: 12, wait: 4, gap: 1, sound: 1, whole: 0, best: {}, ...store.get('save', {}) };
if (!WALKS[save.walk]) save.walk = 0; if (!LEVELS[save.level]) save.level = 'stroll';
const keep = () => store.set('save', save);
const HOLDS = [8, 12, 16, 20, 30], WAITS = [2, 3, 4, 6, 8, 10, 15], GAPS = [0.5, 1, 2, 3], SOUNDS = [['Off', 0], ['Quiet', 0.45], ['Normal', 1]];
const next = (list, v) => list[(list.indexOf(v) + 1) % list.length];
document.body.classList.toggle('tv', TV); document.body.classList.toggle('touch', TOUCH); volume(SOUNDS[save.sound][1]);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const shape = (i) => `<svg viewBox="-6 -6 112 112"><path d="${art.SHAPES[art.LOOKS[i].shape]}" fill="${art.LOOKS[i].color}" stroke="${art.LOOKS[i].dark}" stroke-width="8"/></svg>`;
const star = (on) => `<svg class="star${on ? '' : ' no'}" viewBox="0 0 100 100"><path d="${art.SHAPES.star}"/></svg>`, heart = (on) => `<svg class="heart${on ? '' : ' no'}" viewBox="0 0 100 100"><path d="${art.SHAPES.heart}"/></svg>`;

// ---------- the picture ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 120), CAM = new THREE.Vector3(1.9, 15, 11);
scene.add(new THREE.HemisphereLight(0xf2f8ff, 0x8b8a78, 1.75)); const sun = new THREE.DirectionalLight(0xfff1d9, 1.9); scene.add(sun, sun.target);
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 14, bottom: -14, near: 1, far: 50 });
let HQ = flags.has('hi') || (!TV && !flags.has('lo') && store.get('quality', 'hi') === 'hi'), dropQ = false;
function quality() { renderer.shadowMap.enabled = HQ; renderer.shadowMap.type = THREE.PCFSoftShadowMap; sun.castShadow = HQ; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); resize(); }
function resize() {
  const w = innerWidth, h = innerHeight, a = w / h; renderer.setPixelRatio(HQ ? Math.min(devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(2.2e6 / (w * h)))) : 1); renderer.setSize(w, h, false);
  // the whole crossing, from the guard to the far curb, always fits: by height on a wide screen, by width on a tall one
  const H = Math.max(6.3, 7.7 / a); camera.left = -H * a; camera.right = H * a; camera.top = H; camera.bottom = -H; camera.updateProjectionMatrix(); view.lift = a < 1 ? H * 0.06 : 0.9;
}
const view = { row: 4, from: 4, to: 4, t: 1, lift: 0.5 };
const people = [];                       // who is playing: { id, look }
let w = null, world = null, town = null, guard = null, disc = null, mode = 'title', meshes = new Map(), floats = [], armUp = 0;
const roadMid = (s) => s.base + (s.n - 1) / 2;
const cars = new Map(), folks = new Map(), things = new Map(), crew = new Map();

function build(walk, level, seed = 7) {
  if (town) art.clear(town); for (const m of [cars, folks, things, crew]) { for (const g of m.values()) g.removeFromParent(); m.clear(); } for (const f of floats) f.g.removeFromParent(); floats = [];
  const list = people.map((p) => ({ id: p.id })); for (let i = 0; list.length < 3; i++) list.push({ id: 'helper' + i, bot: true });
  w = new Walk({ walk, level, hold: save.hold, seed, crew: list }); for (const h of w.crew) h.look = lookFor(h.id);
  const pal = art.PALETTES[walk]; renderer.setClearColor(pal.grass); scene.fog = null; town = art.town(w, pal, seeded(walk + 3)); scene.add(town);
  if (!guard) { guard = art.guard(); disc = art.disc(); scene.add(guard, disc); }
  view.row = view.from = view.to = roadMid(w.street); view.t = 1; armUp = 0; quality();
}
function lookFor(id) { const p = people.find((q) => q.id === id); if (p) return p.look; const used = new Set([...people.map((q) => q.look), ...w.crew.filter((h) => h.id !== id && h.look !== undefined).map((h) => h.look)]); for (let i = 0; i < 6; i++) if (!used.has(i)) return i; return 0; }
function sync(map, want, make) { for (const [k, g] of map) if (!want.has(k)) { g.removeFromParent(); map.delete(k); } for (const [k, v] of want) if (!map.has(k)) { const g = make(v); map.set(k, g); scene.add(g); } }

function draw(dt) {
  // cars on this street, the last one and the next one
  const near = w.streets.filter((s) => Math.abs(s.i - w.at) < 2 && s.traffic), want = new Map(); for (const s of near) for (const l of s.traffic) for (const c of l.cars) want.set(c, l);
  sync(cars, new Map([...want.keys()].map((c) => [c, c])), (c) => art.car(c.kind, c.color));
  for (const [c, l] of want) { const g = cars.get(c); g.position.set(c.u * l.dir, -0.03, -l.r); g.rotation.y = l.dir > 0 ? 0 : Math.PI; }
  const fw = new Map(); for (const f of w.folk) for (let i = 0; i < f.n; i++) { const p = w.spot(f, i); if (p) { let q = f.keys || (f.keys = {}); q = q[i] || (q[i] = { f, i }); q.p = p; fw.set(q, q); } }
  sync(folks, fw, (q) => art.folk(q.f.kind, q.i));
  for (const q of fw.keys()) { const g = folks.get(q), p = q.p, b = g.userData.body; g.position.set(p.x, 0, -p.r); turn(g, p.face, dt); b.position.y = p.walk ? Math.abs(Math.sin(w.time * 7 + q.i * 1.7)) * 0.07 : 0; }
  sync(things, new Map(w.items.filter((q) => q.got === null).map((q) => [q, q])), (q) => { const g = art.thing(q.kind); g.position.set(q.x, 0, -q.r); return g; });
  for (const g of things.values()) { g.userData.body.position.y = 0.09 + Math.sin(w.time * 1.8 + g.position.x) * 0.04; }
  sync(crew, new Map(w.crew.map((h) => [h, h])), (h) => { const g = art.hopper(h.look); g.position.set(h.x, 0, -h.r); return g; });
  const here = new Map(); for (const h of w.crew) { const k = h.x + ',' + h.r; here.set(k, [...(here.get(k) || []), h]); }
  for (const h of w.crew) {
    const g = crew.get(h), b = g.userData.body, m = here.get(h.x + ',' + h.r), i = m.indexOf(h), off = m.length > 1 ? (i - (m.length - 1) / 2) * 0.42 : 0; let x = h.x + off, r = h.r, y = 0;
    if (h.hop) { const t = h.hop.t, e = t * t * (3 - 2 * t); x = h.hop.fx + (x - h.hop.fx) * e; r = h.hop.fr + (r - h.hop.fr) * e; y = Math.sin(Math.PI * t) * (h.hop.len > 0.5 ? 1.1 : 0.42); }
    else { x = g.position.x + (x - g.position.x) * Math.min(1, dt * 12); }
    g.position.set(x, 0, -r); g.userData.tag.position.y = 2.02 + y; b.position.y = y; b.rotation.z = Math.sin(h.bump * Math.PI * 2) * 0.12; const cheer = w.phase === 'done' && !h.hop ? Math.abs(Math.sin(w.t2 * 4 + h.look)) * 0.22 : 0; b.position.y += cheer; turn(g, w.phase === 'done' && w.t2 < 2.4 ? 2 : h.face, dt);
  }
  // the guard: the sign goes up at once, so a press always shows; then the guard steps out when the cars have stopped
  const up = w.sign.state === 'up' || w.phase === 'done' ? 1 : w.sign.state === 'low' ? 0.55 : 0; armUp += Math.sign(up - armUp) * Math.min(Math.abs(up - armUp), dt * 2.2); art.pose(guard, armUp * armUp * (3 - 2 * armUp));
  const gr = w.guard.r; guard.position.set(GUARD_X, 0, -gr); turn(guard, w.phase === 'done' ? 0 : 3, dt * 0.6); disc.position.set(GUARD_X, 0, -gr); disc.visible = w.phase === 'play'; const f = 0.32 + 0.66 * w.meter; disc.userData.fill.scale.setScalar(Math.max(0.01, f)); disc.scale.setScalar(1.05);
  floats = floats.filter((q) => { q.t += dt; q.g.position.y = 0.3 + q.t * 1.8; q.g.scale.setScalar(Math.max(0.01, 1 - Math.max(0, q.t - 0.6) * 2)); if (q.t > 1.1) { q.g.removeFromParent(); return false; } return true; });
  // the view glides from street to street and never creeps or jumps
  const to = roadMid(w.street); if (to !== view.to) { view.from = view.row; view.to = to; view.t = 0; } view.t = Math.min(1, view.t + dt / 2.6); const e = view.t * view.t * (3 - 2 * view.t); view.row = view.from + (view.to - view.from) * e;
  const tx = -0.75, tz = -view.row; camera.position.set(tx + CAM.x, CAM.y, tz + CAM.z); camera.lookAt(tx, 0, tz); camera.translateY(-view.lift); sun.position.set(tx - 7, 16, tz + 7); sun.target.position.set(tx, 0, tz);
  renderer.render(scene, camera);
}
function turn(g, face, dt) { const to = (face * Math.PI) / 2; let d = (to - g.rotation.y) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; g.rotation.y += d * Math.min(1, dt * 10); }

// ---------- words on the screen ----------
let newsT = 0, last = {};
function news(t, small, secs = 3) { $('news').innerHTML = esc(t) + (small ? `<small>${esc(small)}</small>` : ''); $('news').classList.add('on'); newsT = secs; }
const set = (id, v) => { if (last[id] !== v) { last[id] = v; $(id).innerHTML = v; } };
const PRESS = TOUCH ? 'Tap STOP to hold the cars' : TV ? 'Press OK to hold the cars' : 'Press Space to hold the cars';
function signWords() {
  const g = w.sign; if (w.phase === 'done') return ['Everyone is across!', ''];
  const wait = w.folk.filter((f) => f.state === 'wait').length, more = w.folk.filter((f) => f.state === 'come' || f.state === 'away').length, list = [wait ? wait + ' waiting to cross' : '', more ? more + ' still to come' : ''].filter(Boolean).join(', ');
  if (g.state === 'up') return [g.clear ? 'Cross now!' : 'Cars are stopping', list];
  if (g.state === 'low') return [w.level.hearts ? 'Out of the road!' : 'Arm is getting tired', w.level.hearts ? 'The sign is coming down' : 'Drivers wait for everyone'];
  if (g.state === 'rest') return [g.queued ? 'Going up again soon' : 'Resting the arm', list]; return [guardOnPhone() ? 'Ready for the guard' : PRESS, list];
}
function hud(dt) {
  const [a, b] = signWords(); set('say', esc(a)); set('more', esc(b)); if (last.s !== w.sign.state) { last.s = w.sign.state; $('sign').dataset.s = w.sign.state; } $('bar').firstElementChild.style.transform = `scaleX(${(w.phase === 'done' ? 1 : w.meter).toFixed(3)})`;
  set('dots', w.streets.map((s) => `<i class="${s.i < w.at || s.stars ? 'did' : s.i === w.at ? 'now' : ''}"></i>`).join('')); set('found', `Found ${w.items.filter((q) => q.got !== null).length} of ${w.items.length}`); set('starN', String(w.stars));
  if (w.level.hearts) { $('heartBox').hidden = false; set('heartBox', [0, 1, 2].map((i) => heart(i < w.hearts)).join('')); } else $('heartBox').hidden = true;
  if (newsT > 0 && (newsT -= dt) <= 0) $('news').classList.remove('on');
}
const WHO = { ducks: 'Ducks', granny: 'Granny', class: 'A class', dog: 'A dog walker' };
function events() {
  for (const e of w.ev) {
    if (e.k === 'street') { if (dropQ) { dropQ = false; HQ = false; store.set('quality', 'lo'); quality(); } news(`Street ${e.i + 1} of ${w.streets.length}`, w.amb ? 'An ambulance is coming. Let it through first.' : `Find ${w.items.length} lost things and get everyone across`, w.amb ? 9 : 4); }
    else if (e.k === 'find') { fx.find(); const g = art.thing(e.kind); g.userData.ring.visible = false; g.position.set(e.x, 0.3, -e.r); scene.add(g); floats.push({ g, t: 0 }); }
    else if (e.k === 'toot') { fx.toot(); news(e.hearts > 0 ? 'Too slow! Back to the curb' : 'Out of hearts', e.hearts > 0 ? `${e.hearts} heart${e.hearts === 1 ? '' : 's'} left` : 'This street starts again', 3.5); buzz('bump'); }
    else if (e.k === 'thanks') { fx.thanks(); news(e.held ? 'The ambulance had to wait' : 'The ambulance got through. Thank you!', '', 3); }
    else if (e.k === 'done') { fx.done(); const S = e.stars; news('Everyone is across!', `${S.filter(Boolean).length} of 3 stars. ${!S[1] ? 'Some things were left behind.' : !S[2] ? w.amb && w.amb.held ? 'The ambulance had to wait.' : `Try ${w.par} stop${w.par === 1 ? '' : 's'} or fewer.` : 'Perfect!'}`, 3.2); buzz('win'); }
    else if (e.k === 'over') finish();
    else if (e.k === 'coming') { if (w.t > 1) news(`${WHO[e.kind]} ${e.kind === 'ducks' ? 'are' : 'is'} coming to cross`, '', 2.4); }
    else if (fx[e.k]) fx[e.k](); if (e.k === 'clear') buzz('go'); if (e.k === 'wait' || e.k === 'bump') buzzOne(e.id, 'bump'); if (e.k === 'find') buzzOne(e.id, 'find');
  }
  if (w.ev.length) tell(); w.ev.length = 0;
}

// ---------- menus: one button is enough ----------
// The lit choice moves on by itself; a press takes it. Arrows, touch and phones can pick directly, which holds the light still for a while.
let menu = null;
function open(name) {
  mode = name; const M = MENUS[name](); menu = { name, rows: M.rows, at: M.at || 0, t: 0, held: 0 }; $('hud').hidden = true; $('menu').hidden = false;
  $('menuIn').innerHTML = M.head + M.rows.map((r, i) => `<button class="row" data-i="${i}"></button>`).join('') + '<p class="hint" id="hint"></p>'; paint(); showJoin(); fit(); tell();
}
/** Every menu fits its screen: shrink the type a little at a time until it does. */
function fit() { const m = $('menu'), r = () => { const s = getComputedStyle(m), H = m.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom), W = m.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), k = [...m.children].filter((q) => !q.hidden), row = s.flexDirection === 'row', g = parseFloat(s.columnGap) || 0, sum = (f) => k.reduce((n, q) => n + f(q), 0) + g * (k.length - 1); return (row ? Math.max(...k.map((q) => q.scrollHeight)) : sum((q) => q.scrollHeight)) > H - 8 || (row ? sum((q) => q.offsetWidth) : Math.max(...k.map((q) => q.scrollWidth))) > W + 1 || k.some((q) => q.scrollWidth > q.clientWidth + 1); }; m.style.removeProperty('--u'); let u = parseFloat(getComputedStyle($('menuIn')).fontSize) / 28; for (let i = 0; i < 40 && r(); i++) m.style.setProperty('--u', (u *= 0.96) + 'px'); }
function paint() { menu.rows.forEach((r, i) => { const b = $('menuIn').querySelector(`[data-i="${i}"]`), h = `<span>${esc(r.label)}</span>${r.value ? `<em>${esc(r.value())}</em>` : ''}`; if (b.innerHTML !== h) b.innerHTML = h; b.classList.toggle('on', i === menu.at); b.style.setProperty('--fill', 0); }); $('hint').textContent = TOUCH ? 'Tap one, or press your button when it lights up' : TV ? 'Press OK when the one you want lights up' : 'Press Space when the one you want lights up'; }
function choose(i) { if (!menu || !menu.rows[i]) return; menu.at = i; menu.t = 0; fx.pick(); const m = menu; m.rows[i].go(); if (menu === m) { paint(); tell(); } }
function scan(dt) {
  if (!menu) return; if (menu.held > 0) { menu.held -= dt; return; } menu.t += dt; const wait = save.wait;
  if (menu.t >= wait) { menu.t = 0; menu.at = (menu.at + 1) % menu.rows.length; menu.auto = true; fx.at(menu.at); paint(); tell(); }
  $('menuIn').querySelector('.row.on').style.setProperty('--fill', Math.min(1, menu.t / wait).toFixed(3));
}
const bestOf = (i) => { const b = save.best[WALKS[i].id + '/' + save.level]; return b === undefined ? '' : `, best ${b}/15`; };
const cycle = (label, k, list, word) => ({ label, value: () => word(save[k]), go: () => { save[k] = next(list, save[k]); keep(); } });
const settings = () => [cycle('Sign stays up', 'hold', HOLDS, (v) => v + ' seconds'), cycle('Menu light waits', 'wait', WAITS, (v) => v + ' seconds'), cycle('Ignore repeat presses', 'gap', GAPS, (v) => (v < 1 ? 'half a second' : v === 1 ? '1 second' : v + ' seconds')), { label: 'Sound', value: () => SOUNDS[save.sound][0], go: () => { save.sound = (save.sound + 1) % 3; volume(SOUNDS[save.sound][1]); keep(); } },
  ...(TOUCH ? [{ label: 'Touching the screen', value: () => (save.whole ? 'Stops the cars' : 'Hops'), go: () => { save.whole = save.whole ? 0 : 1; keep(); } }] : [])];
const crewLine = () => `<div class="crew">${w.crew.map((h) => `<span>${shape(h.look)}${h.finds || 0}</span>`).join('')}</div>`;
const MENUS = {
  title: () => ({ head: `<h1>Crosswalk <span>Crew</span></h1><p>One of you holds the stop sign. Everyone else hops across.</p>`, rows: [
    { label: 'Play', go: begin }, { label: 'Walk', value: () => WALKS[save.walk].name + bestOf(save.walk), go: () => { save.walk = (save.walk + 1) % WALKS.length; keep(); build(save.walk, save.level); } },
    { label: LEVELS[save.level].name, value: () => LEVELS[save.level].line, go() { save.level = next(Object.keys(LEVELS), save.level); keep(); this.label = LEVELS[save.level].name; } },
    { label: 'Settings', go: () => open('settings') }, ...(HOME ? [TOUCH ? { label: 'Be a controller for the TV', go: () => { location.href = 'controller.html'; } } : { label: 'Leave', go: () => { location.href = '../games/'; } }] : [])] }),
  settings: () => ({ head: '<h1>Settings</h1>', rows: [...settings(), { label: 'Back', go: () => open('title') }] }),
  pause: () => ({ head: '<h1>Paused</h1><p>Take your time.</p>', rows: [{ label: 'Keep going', go: resume }, { label: 'Start this walk again', go: begin }, { label: 'Stop here', go: title }] }),
  end: () => { const best = save.best[WALKS[save.walk].id + '/' + save.level] || 0, S = w.streets.map((s) => s.stars), n = (k) => S.filter((q) => q[k]).length; const m = { head: `<h1>You made it!</h1><div class="three">${[['Everyone across', 0], ['Found it all', 1], ['Few stops', 2]].map(([t, k]) => `<div>${star(n(k) > 0)}${n(k)} of 5<br>${t}</div>`).join('')}</div><p>${w.stars} of 15 stars${w.stars > best ? ', a new best!' : best ? `. Best: ${best}` : ''}</p>${crewLine()}`, rows: [{ label: 'Next walk', value: () => WALKS[(save.walk + 1) % WALKS.length].name, go: () => { save.walk = (save.walk + 1) % WALKS.length; keep(); begin(); } }, { label: 'Same walk again', go: begin }, { label: 'Stop here', go: title }] }; if (w.stars > best) { save.best[WALKS[save.walk].id + '/' + save.level] = w.stars; keep(); } return m; },
};
function swap(f) { $('fade').classList.add('on'); fading = 0.85; after = f; }                 // restarts fade; the picture never jumps
let fading = 0, after = null;
function begin() { menu = null; $('menu').hidden = true; mode = 'wait'; swap(() => { build(save.walk, save.level); play(); }); tell(); }
function title() { menu = null; $('menu').hidden = true; mode = 'wait'; swap(() => { build(save.walk, save.level); open('title'); }); }
function play() { mode = 'play'; menu = null; $('menu').hidden = true; $('hud').hidden = false; w.idle = 0; tips(); showJoin(); tell(); }
const resume = play;
function pause() { if (mode === 'play') open('pause'); }
function finish() { fx.over(); open('end'); }
function tips() { const kb = people.some((p) => p.id === 'k0'), two = people.some((p) => p.id === 'k1'); $('tips').hidden = TOUCH || kb || phones.size > 0; $('tips').innerHTML = TV ? 'Hop: arrows on the remote' : two ? '' : 'Hop: <b>▲</b> <b>◀</b> <b>▼</b> <b>▶</b><br>Player two: <b>W</b> <b>A</b> <b>S</b> <b>D</b>'; $('stop').hidden = !TOUCH; }

// ---------- the one button ----------
let pressed = -1e9;
function press(force) {
  const now = clock; if (now - pressed < save.gap) return; pressed = now; wakeSound();   // a shaky second press is dropped
  if (menu) { const i = menu.auto && menu.t < 0.35 && menu.held <= 0 ? (menu.at + menu.rows.length - 1) % menu.rows.length : menu.at; return choose(i); }   // just moved on: the press was meant for the one before
  if (mode === 'play') { w.press(); events(); tell(); }
}

// ---------- hoppers ----------
function join(id) {
  let p = people.find((q) => q.id === id); if (p) return p; if (people.length >= MAX) return null;
  const helper = w.crew.find((h) => h.bot); const used = new Set(people.map((q) => q.look)); let look = helper ? helper.look : [0, 1, 2, 3, 4, 5].find((i) => !used.has(i) && !w.crew.some((h) => h.look === i)); if (look === undefined) look = [0, 1, 2, 3, 4, 5].find((i) => !used.has(i));
  p = { id, look }; people.push(p);
  if (helper) { for (const q of w.items) if (q.got === helper.id) q.got = id; helper.id = id; helper.bot = false; helper.still = 0; helper.want = null; } else { const h = w.join(id, false); if (h) h.look = look; }
  tips(); showJoin(); tell(); return p;
}
function part(id) {
  const i = people.findIndex((q) => q.id === id); if (i < 0) return; people.splice(i, 1); const h = w.who(id); if (!h) return;
  if (w.crew.length <= 3) { const n = 'helper' + Math.floor(clock * 1000); for (const q of w.items) if (q.got === id) q.got = n; h.id = n; h.bot = true; } else { w.leave(id); } showJoin(); tell();
}
const DIR = { u: [0, 1], d: [0, -1], l: [-1, 0], r: [1, 0] };
function hopBy(id, k) { wakeSound(); if (mode !== 'play') return; join(id); if (!w.who(id)) return; w.input(id, ...DIR[k]); }
/** Arrows: the menu's light in a menu, a hopper on the street. */
function arrow(id, k) { wakeSound(); if (menu) { const n = menu.rows.length; menu.held = 20; menu.auto = false; if (k === 'u' || k === 'l') menu.at = (menu.at + n - 1) % n; else menu.at = (menu.at + 1) % n; menu.t = 0; fx.at(menu.at); paint(); tell(); return; } hopBy(id, k); }

const ARROWS = { ArrowUp: ['k0', 'u'], ArrowDown: ['k0', 'd'], ArrowLeft: ['k0', 'l'], ArrowRight: ['k0', 'r'], KeyW: ['k1', 'u'], KeyS: ['k1', 'd'], KeyA: ['k1', 'l'], KeyD: ['k1', 'r'], KeyI: ['k2', 'u'], KeyK: ['k2', 'd'], KeyJ: ['k2', 'l'], KeyL: ['k2', 'r'] };
const ONE = new Set(['Space', 'Enter', 'NumpadEnter', 'Select']);
function back() { if (mode === 'play') { open('pause'); return true; } if (mode === 'pause') { resume(); return true; } if (mode === 'settings') { open('title'); return true; } if (mode === 'end') { title(); return true; } return mode === 'wait'; }
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; const c = e.code || e.key, a = ARROWS[c] || ARROWS[e.key];
  if (ONE.has(c) || ONE.has(e.key) || e.key === ' ' || e.keyCode === 23) { e.preventDefault(); if (!e.repeat) press(); }
  else if (a) { e.preventDefault(); if (!e.repeat) arrow(a[0], a[1]); } else if (e.key === 'Escape' || e.key === 'Backspace' || e.key === 'p') { e.preventDefault(); if (!e.repeat) back(); }
});
// the TV app calls these: the remote's arrows are a hopper, its OK is the one button; ccBack says if the game used Back
window.onRemoteKey = (player, k, down) => { if (!down) return; if (ARROWS[k]) arrow('k0', ARROWS[k][1]); else if (k === 'Enter' || k === 'Select') press(); };
window.ccBack = () => back();
// A mouse click anywhere is the one button too (many switch boxes act as a mouse). On a touch screen a tap or swipe hops, and STOP is the button.
let finger = null;
addEventListener('pointerdown', (e) => {
  wakeSound(); const row = e.target.closest && e.target.closest('.row'); if (row) return; if (e.target.closest('#pauseBtn')) return;
  if (menu) return; if (e.pointerType === 'mouse' && !flags.has('touch')) { if (e.button === 0) press(); return; } if (e.target.closest('#stop') || save.whole) return press();
  finger = { id: e.pointerId, x: e.clientX, y: e.clientY, did: false };
});
const slide = (e) => { const dx = e.clientX - finger.x, dy = e.clientY - finger.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; finger.did = true; hopBy('k0', Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'l' : 'r') : dy < 0 ? 'u' : 'd'); finger.x = e.clientX; finger.y = e.clientY; };
addEventListener('pointermove', (e) => { if (finger && e.pointerId === finger.id && !finger.did) slide(e); });
addEventListener('pointerup', (e) => { if (!finger || e.pointerId !== finger.id) return; if (!finger.did) slide(e); if (!finger.did) hopBy('k0', 'u'); finger = null; }); addEventListener('pointercancel', () => { finger = null; });
// the browser also "clicks" a focused button for Space, so only real pointer clicks count here
$('menuIn').addEventListener('click', (e) => { const b = e.target.closest('.row'); if (b && e.detail > 0) { menu.held = 20; choose(+b.dataset.i); if (menu) menu.held = 20; } }); $('pauseBtn').addEventListener('click', (e) => { if (e.detail > 0) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); addEventListener('contextmenu', (e) => e.preventDefault());

const pads = new Map();
function pollPads() { // a pad's stick or arrows hop; its buttons are the one button, until it has hopped: then they hop too
  for (const p of navigator.getGamepads ? navigator.getGamepads() : []) { if (!p) continue; const b = (i) => !!(p.buttons[i] && p.buttons[i].pressed), ax = p.axes[0] || 0, ay = p.axes[1] || 0, was = pads.get(p.index) || { hops: false }, now = { hops: was.hops, u: b(12) || ay < -0.6, d: b(13) || ay > 0.6, l: b(14) || ax < -0.6, r: b(15) || ax > 0.6, start: b(9), x: p.buttons.some((q, i) => q.pressed && i !== 9 && (i < 12 || i > 15)) }; pads.set(p.index, now);
    for (const k of 'udlr') if (now[k] && !was[k]) { if (mode === 'play') now.hops = true; arrow('g' + p.index, k); } if (now.start && !was.start) back(); if (now.x && !was.x) { if (now.hops && mode === 'play') hopBy('g' + p.index, 'u'); else press(); } }
}

// ---------- phones as controllers (link.js), the party kit ----------
// Phone to TV:  R hop | R guard (who I am)   D u|d|l|r a hop   G the one button   M <row> a tap on its copy of the menu   M back   P t ping (link.js echoes)
// TV to phone:  JSON {v, mode, role, full, taken, me, menu, sign, say, more, hearts} and 'H kind' to buzz
const LINK_V = 1, phones = new Map(), fakes = new Set(), sent = new Map(); let host = null, fakeHook = null, tellDue = false, tellAt = -1e9;
const SITE = HOME && /^https?:$/.test(location.protocol) && !/\.invalid$|appassets/.test(location.hostname) ? new URL('.', location.href).href : 'https://technickal1.github.io/house-horde/crosswalk-crew/';
const roomCode = String(1000 + (crypto.getRandomValues(new Uint16Array(1))[0] % 9000)), secret = (() => { let s = store.get('secret', null); if (!s) { s = Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => b.toString(16).padStart(2, '0')).join(''); store.set('secret', s); } return s; })();
const guardOnPhone = () => [...phones.values()].some((p) => p.role === 'guard');
function sendTo(n, t) { if (fakes.has(n)) { if (!sent.has(n)) sent.set(n, []); sent.get(n).push(t); if (fakeHook) fakeHook(n, t); } else if (host) host.send(n, t); }
function buzz(k) { for (const n of phones.keys()) sendTo(n, 'H ' + k); if (TOUCH && navigator.vibrate && k === 'win') try { navigator.vibrate(30); } catch (e) {} }
function buzzOne(id, k) { const m = /^p(\d+)$/.exec(id || ''); if (m) sendTo(+m[1], 'H ' + k); }
function tell() { tellDue = true; }
function stateFor(n) {
  const p = phones.get(n), o = { v: LINK_V, mode, role: p.role, taken: p.role !== 'guard' && guardOnPhone(), full: p.role !== 'hop' && people.length >= MAX }; const q = people.find((z) => z.id === 'p' + n); if (q) { const L = art.LOOKS[q.look]; o.me = { name: L.name, shape: art.SHAPES[L.shape], color: L.color, dark: L.dark }; }
  if (menu) o.menu = { at: menu.at, title: $('menuIn').querySelector('h1').textContent, rows: menu.rows.map((r) => ({ label: r.label, value: r.value ? r.value() : '' })) };
  else if (mode === 'play') { const [a, b] = signWords(); Object.assign(o, { say: p.role === 'guard' && w.sign.state === 'ready' && w.phase === 'play' ? 'Press to hold the cars' : a, more: b, sign: w.phase === 'done' ? 'done' : w.sign.state, clear: w.sign.clear, meter: +w.meter.toFixed(2), time: w.sign.state === 'up' ? w.hold : w.sign.state === 'rest' ? w.rest : 0 }); }
  return o;
}
function flushPhones() { if (!phones.size || clock - tellAt < (tellDue ? 0.06 : 1)) return; tellDue = false; tellAt = clock; for (const n of phones.keys()) sendTo(n, JSON.stringify(stateFor(n))); }
const phoneLink = {
  open: (n) => { phones.set(n, { role: null }); tips(); showJoin(); tell(); },
  heard: (n, t) => {
    const p = phones.get(n); if (!p || typeof t !== 'string') return; let m;
    if (t === 'R guard') { if (p.role !== 'guard' && guardOnPhone()) return tell(); if (p.role === 'hop') part('p' + n); p.role = 'guard'; showJoin(); return tell(); }
    if (t === 'R hop') { if (join('p' + n)) p.role = 'hop'; showJoin(); return tell(); }
    if ((m = /^D ([udlr])$/.exec(t))) { if (p.role === 'hop') hopBy('p' + n, m[1]); return; }
    if (t === 'G') { if (p.role === 'guard') press(); return; } if (t === 'M back') { if (mode === 'play' || mode === 'pause') back(); return; }
    if ((m = /^M (\d)$/.exec(t)) && menu && menu.rows[+m[1]] && menu.rows[+m[1]].label !== 'Leave') { choose(+m[1]); if (menu) menu.held = 20; }
  },
  gone: (n) => { const p = phones.get(n); if (!p) return; phones.delete(n); if (p.role === 'hop') part('p' + n); if (p.role === 'guard' && mode === 'play') pause(); tips(); showJoin(); tell(); },
};
function showJoin() {
  const el = $('join'); el.hidden = !(host || flags.has('join')) || mode !== 'title' || (TOUCH && Math.min(innerWidth, innerHeight) < 500); if (el.hidden) return; $('joinCode').textContent = roomCode;
  if (window.hhQr && !$('joinQr').dataset.code) { const q = hhQr(SITE + 'controller.html#' + roomCode), g = $('joinQr'); g.setAttribute('viewBox', `0 0 ${q.s} ${q.s}`); g.firstElementChild.setAttribute('d', q.d); g.dataset.code = roomCode; }
  const hop = [...phones.values()].filter((p) => p.role === 'hop').length; $('joinWho').textContent = phones.size ? `${hop} hopping${guardOnPhone() ? ', guard ready' : ''}` : 'Scan, or type the code'; if (menu) fit();
}
if (HOME && window.hhHost && window.RTCPeerConnection && crypto.subtle && !STILL && !BOT && !TOUCH) hhHost({ code: roomCode, secret, name: NAME, address: () => { try { const a = window.hhApp; return a && a.address ? String(a.address()) : ''; } catch (e) { return ''; } }, ...phoneLink }).then((h) => { host = h; showJoin(); }).catch(() => {});

// ---------- the clock ----------
let clock = 0, acc = 0, was = performance.now(), fT = 0, fN = 0, slow = 0, botT = 0;
function step(dt, show = true) {
  clock += dt; if (fading > 0 && (fading -= dt) <= 0) { const f = after; after = null; f(); $('fade').classList.remove('on'); }
  scan(dt);
  if (mode === 'play') { acc += dt; while (acc >= 1 / 60 && mode === 'play') { acc -= 1 / 60; w.step(1 / 60); events(); } if (BOT && w.sign.state === 'ready' && (botT += dt) > 1.5) { botT = 0; w.press(); } if (mode === 'play' && w.idle > 45) open('pause'); if (mode === 'play') hud(dt); }
  else if (mode === 'title' || mode === 'settings') { for (const s of w.streets) if (s.traffic) w.flow(dt * 0.6, s, false, null); w.time += dt; }
  if (show) draw(dt); flushPhones();
}
function frame(now) {
  requestAnimationFrame(frame); const real = (now - was) / 1000; was = now; pollPads(); const t0 = performance.now(); step(Math.min(0.05, real)); fT += real; fN++; slow += performance.now() - t0;
  if (fT > 2) { const fps = fN / fT; window.__stats = { fps: Math.round(fps), ms: +(slow / fN).toFixed(1), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, hq: HQ, mode }; if (flags.has('fps')) { $('fps').hidden = false; $('fps').textContent = Object.values(window.__stats).join('  '); } if (HQ && !flags.has('hi') && mode === 'play' && fps < 45 && w.time > 4 && !document.hidden) dropQ = true; fT = fN = slow = 0; }
}
const ready = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('900 40px "HH Round"', 'STOP School'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {}) : Promise.resolve();
ready.then(() => {
  addEventListener('resize', () => { resize(); if (menu) fit(); }); build(save.walk, save.level); open('title'); $('load').hidden = true; if (BOT) begin();
  // for the checks in tools/
  window.ccDebug = { get w() { return w; }, get mode() { return mode; }, get menu() { return menu; }, get clock() { return clock; }, people, save, step, press, choose, open, pause, begin, build, play, join, draw, quality(hi) { HQ = hi; quality(); }, phones: { map: phones, open: (n) => { fakes.add(n); phoneLink.open(n); }, say: phoneLink.heard, gone: (n) => { phoneLink.gone(n); fakes.delete(n); }, sent: (n) => sent.get(n) || [], set hook(f) { fakeHook = f; }, flush: () => { tellDue = true; tellAt = -1e9; flushPhones(); } } };
  if (STILL) step(0.016); else requestAnimationFrame((n) => { was = n; frame(n); });
});
if ('serviceWorker' in navigator && HOME && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
