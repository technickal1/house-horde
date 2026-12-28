// Crosswalk Crew: the page. Draws the walk and turns buttons, touches and phones into the guard's one press and the
// crew's hops. Two ways to play: one button (rules.js), with a crossing guard, and Teamwork (team.js), where everybody
// hops and everybody stops the cars. One button must be enough for the first, and for every menu: a menu lights its
// choices one after another.
import * as THREE from './three.module.min.js';
import { Walk, WALKS, GUARD_X, HALF, MAX, seeded } from './rules.js';
import { TeamWalk } from './team.js';
import * as art from './art.js';
import { fx, wake as wakeSound, volume } from './audio.js';

const NAME = 'Crosswalk Crew', SAVE = 'cc-';
const $ = (i) => document.getElementById(i), flags = new Set(location.hash.slice(1).split(/[,&]/)), query = new URLSearchParams(location.search);
const TV = query.has('tv') || flags.has('tv') || window.CC_TV === true, STILL = flags.has('still'), BOT = flags.has('bot');
const TOUCH = !TV && (flags.has('touch') || (matchMedia('(pointer:coarse)').matches && navigator.maxTouchPoints > 0));
const HOME = /\.github\.io$|^localhost$|^127\./.test(location.hostname) || !!window.hhApp;      // our own site or the TV app: phones can join, and there is a game list to go back to
const store = { get(k, d) { try { const v = localStorage.getItem(SAVE + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(SAVE + k, JSON.stringify(v)); } catch (e) {} } };
const save = { walk: 0, team: false, wait: 6, gap: 0.5, sound: 1, done: [], ...store.get('save', {}) };
if (!WALKS[save.walk]) save.walk = 0; save.done = WALKS.map((q) => q.id).filter((id) => Array.isArray(save.done) && save.done.includes(id));
const keep = () => store.set('save', save);
const WAITS = [2, 3, 4, 6, 8, 10, 15], GAPS = [0.5, 1, 2, 3], SOUNDS = [['Off', 0], ['Quiet', 0.45], ['Normal', 1]];
const next = (list, v) => list[(list.indexOf(v) + 1) % list.length];
document.body.classList.toggle('tv', TV); document.body.classList.toggle('touch', TOUCH); volume(SOUNDS[save.sound][1]);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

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
  const H = Math.max(5.4, 7.7 / a); view.reach = H * 1.25 + 9; camera.left = -H * a; camera.right = H * a; camera.top = H; camera.bottom = -H; camera.updateProjectionMatrix(); view.lift = a < 1 ? H * 0.06 : team ? 1 : 0.1;   // Teamwork's streets are deeper, so they sit clear of the words
}
const view = { row: 4, from: 4, to: 4, t: 1, lift: 0.5, reach: 20 };
const HELP = 2;                          // helpers fill the crew up to this many
const people = [];                       // who is playing: { id, look }
let w = null, world = null, town = null, guard = null, mode = 'title', meshes = new Map(), floats = [], armUp = 0, nod = 0;
const roadMid = (s) => s.base + (s.n - 1) / 2;
const cars = new Map(), things = new Map(), crew = new Map();

let team = false;                        // Teamwork is on
const pads = [];                         // Teamwork's stop signs: { part, near, far, posts, up: the cars are stopped, on: worth showing, call: [near, far] needs somebody }
let heap = null;                         // what the crew found, beside the door at the end
function build(walk, seed = 7) {
  if (town) art.clear(town); for (const m of [cars, things, crew]) { for (const g of m.values()) g.removeFromParent(); m.clear(); } for (const f of floats) f.g.removeFromParent(); floats = []; if (heap) for (const g of heap) { g.removeFromParent(); g.geometry.dispose(); } heap = null;
  const list = people.map((p) => ({ id: p.id })); for (let i = 0; list.length < HELP; i++) list.push({ id: 'helper' + i, bot: true });
  w = new (team ? TeamWalk : Walk)({ walk, seed, crew: list }); for (const h of w.crew) h.look = lookFor(h.id);
  const pal = art.PALETTES[walk]; renderer.setClearColor(pal.grass); scene.fog = null; town = art.town(w, pal, seeded(walk + 3)); scene.add(town);
  if (!guard) { guard = art.guard(); scene.add(guard); }
  guard.visible = !team; for (const q of pads) for (const g of [q.near, q.far, ...q.posts]) g.removeFromParent(); pads.length = 0;
  if (team) for (const s of w.streets) for (const part of s.parts) {
    const q = { s, part, near: art.pad(false), far: art.pad(true), posts: [art.post(), art.post()], up: 0, on: 0, call: [0, 0] }; pads.push(q); scene.add(q.near, q.far, ...q.posts); q.near.position.set(part.near.x, 0.022, -part.near.r); q.far.position.set(part.far.x, 0.022, -part.far.r);
    q.posts.forEach((g, i) => g.position.set((i ? 1 : -1) * (HALF + 1.2), 0, -(part.base + (part.n - 1) / 2 + (i ? -0.5 : 0.5) * (part.n + 0.9))));
  }
  view.row = view.from = view.to = roadMid(w.street); view.t = 1; armUp = 0; quality();
}
function lookFor(id) { const p = people.find((q) => q.id === id); if (p) return p.look; const used = new Set([...people.map((q) => q.look), ...w.crew.filter((h) => h.id !== id && h.look !== undefined).map((h) => h.look)]); for (let i = 0; i < 6; i++) if (!used.has(i)) return i; return 0; }
function sync(map, want, make) { for (const [k, g] of map) if (!want.has(k)) { g.removeFromParent(); map.delete(k); } for (const [k, v] of want) if (!map.has(k)) { const g = make(v); map.set(k, g); scene.add(g); } }

const ease = (v, to, by) => v + Math.sign(to - v) * Math.min(Math.abs(to - v), by);
/** The view and the guard's arm keep time even when a picture is skipped (the checks in tools/ skip most of them). */
function glide(dt) {
  const up = w.sign.state === 'down' ? 0 : 1; armUp += Math.sign(up - armUp) * Math.min(Math.abs(up - armUp), dt * 2.2); nod = Math.max(0, nod - dt * 1.6);
  for (const q of pads) { const to = q.part.up && q.s === w.street ? 1 : 0; q.up = ease(q.up, to, dt * 2.2);
    const here = q.s === (w.phase === 'done' ? w.streets[w.at + 1] : w.street), need = here && w.phase === 'play' && q.part === w.active ? w.need : null; q.on = here ? ease(q.on, (w.phase === 'done' ? q.part.k === 0 : w.shown(q.part)) ? 1 : 0, dt * 2.2) : 0;
    q.call = q.call.map((v, i) => ease(v, need === (i ? 'far' : 'near') ? 1 : 0, dt * 2.2)); }
  // the view glides from street to street at one slow, even speed: faster, and the crew and curbs sliding by count as flicker
  const after = w.phase === 'done' && w.streets[w.at + 1], to = after ? roadMid(after) : w.phase === 'done' ? w.kinds.length - 0.5 : roadMid(w.street); if (to !== view.to) { view.from = view.row; view.to = to; view.t = 0; } view.t = Math.min(1, view.t + dt / 3.4); const t = view.t, e = t < 0.2 ? t * t * 3.125 : t > 0.8 ? 1 - (1 - t) * (1 - t) * 3.125 : (t - 0.1) * 1.25; view.row = view.from + (view.to - view.from) * e;
}
function draw(dt) {
  // cars on this street, and the last one while they drive off
  const near = w.streets.filter((s) => s.i === w.at || s.i === w.at - 1), want = new Map(); for (const s of near) for (const l of s.traffic) for (const c of l.cars) want.set(c, l);
  sync(cars, new Map([...want.keys()].map((c) => [c, c])), (c) => art.car(c.kind, c.color));
  for (const [c, l] of want) { const g = cars.get(c); g.position.set(c.u * l.dir, -0.03, -l.r); g.rotation.y = l.dir > 0 ? 0 : Math.PI; }
  sync(things, new Map(w.items.filter((q) => q.got === null).map((q) => [q, q])), (q) => { const g = art.thing(q.kind); g.position.set(q.x, 0, -q.r); return g; });
  for (const g of things.values()) { g.userData.body.position.y = 0.09 + Math.sin(w.time * 1.8 + g.position.x) * 0.04; }
  sync(crew, new Map(w.crew.map((h) => [h, h])), (h) => { const g = art.hopper(h.look, !h.bot); g.position.set(h.x, 0, -h.r); return g; });
  const here = new Map(); for (const h of w.crew) { const k = h.x + ',' + h.r; here.set(k, [...(here.get(k) || []), h]); }
  for (const h of w.crew) {
    const g = crew.get(h), b = g.userData.body; g.userData.tag.visible = !h.bot; const m = here.get(h.x + ',' + h.r), i = m.indexOf(h), off = m.length > 1 ? (i - (m.length - 1) / 2) * 0.42 : 0; let x = h.x + off, r = h.r, y = 0;
    if (h.hop) { const t = h.hop.t, e = t * t * (3 - 2 * t); x = h.hop.fx + (x - h.hop.fx) * e; r = h.hop.fr + (r - h.hop.fr) * e; y = Math.sin(Math.PI * t) * 0.42; }
    else { x = g.position.x + (x - g.position.x) * Math.min(1, dt * 12); }
    g.position.set(x, 0, -r); g.userData.tag.position.y = 2.02 + y; b.position.y = y; b.rotation.z = Math.sin(h.bump * Math.PI * 2) * 0.12; const cheer = w.phase === 'done' && !h.hop ? Math.abs(Math.sin(w.t2 * 4 + h.look)) * 0.22 : 0; b.position.y += cheer; turn(g, w.phase === 'done' && w.t2 < 2.4 ? 2 : h.face, dt);
  }
  const soft = (v) => v * v * (3 - 2 * v);
  for (const q of pads) {   // only the road being done, so there is never a sign that does nothing; the one that needs somebody is ringed and bigger
    for (const g of [q.near, q.far, ...q.posts]) { g.visible = q.on > 0; g.scale.setScalar(Math.max(0.01, soft(q.on))); } for (const g of q.posts) art.raise(g, soft(q.up));
    [q.near, q.far].forEach((g, i) => { const c = soft(q.call[i]); g.scale.multiplyScalar(1 + 0.35 * c); g.userData.ring.visible = c > 0.02; g.userData.ring.scale.setScalar(Math.max(0.01, c)); }); }
  if (w.phase === 'done' && w.at + 1 >= w.streets.length && w.found) { if (!heap) heap = gather(); const e = soft(Math.min(1, w.t2 / 1.2)); for (const g of heap) g.scale.setScalar(Math.max(0.01, e)); }
  // the guard: the first press lifts the sign, the second walks forward with it
  art.pose(guard, armUp * armUp * (3 - 2 * armUp) - Math.sin(nod * Math.PI) * 0.1);
  const gr = w.guard.r; guard.position.set(GUARD_X, 0, -gr); turn(guard, w.sign.clear && w.phase === 'play' ? 1 : 0, dt * 0.6);   // in the road they face the cars
  floats = floats.filter((q) => { q.t += dt; q.g.position.y = 0.3 + q.t * 1.8; q.g.scale.setScalar(Math.max(0.01, 1 - Math.max(0, q.t - 0.6) * 2)); if (q.t > 1.1) { q.g.removeFromParent(); return false; } return true; });
  const tx = -0.75, tz = -view.row; camera.position.set(tx + CAM.x, CAM.y, tz + CAM.z); camera.lookAt(tx, 0, tz); camera.translateY(-view.lift); sun.position.set(tx - 7, 16, tz + 7); sun.target.position.set(tx, 0, tz);
  for (const m of town.children) if (m.userData.row != null) m.visible = Math.abs(m.userData.row - view.row) < view.reach;
  renderer.render(scene, camera);
}
/** The things the crew found, half on each side of the door. */
function gather() {
  const kinds = w.streets.flatMap((s) => s.items.filter((q) => q.got !== null).map((q) => q.kind)), half = Math.ceil(kinds.length / 2), z = -(w.kinds.length - 1);
  return [kinds.slice(0, half), kinds.slice(half)].filter((k) => k.length).map((k, i) => { const g = art.pile(k); g.position.set(i ? 4 : -5.3, 0, z + 1.2); scene.add(g); return g; });
}
function turn(g, face, dt) { const to = (face * Math.PI) / 2; let d = (to - g.rotation.y) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; g.rotation.y += d * Math.min(1, dt * 10); }

// ---------- words on the screen ----------
const last = {}, set = (id, v) => { if (last[id] !== v) { last[id] = v; $(id).innerHTML = v; } };
const PRESS = TOUCH ? 'Tap' : TV ? 'Press OK' : 'Press Space';
/** The one line on the screen: what to do now. */
function say(guardHere = !guardOnPhone()) {
  if (team) return w.say();
  const g = w.sign; if (w.phase === 'done') return 'Everyone is across!'; if (g.clear) return guardHere && !people.length ? `${PRESS}: call them over` : 'Cross now!'; if (g.go) return g.quiet ? 'Walking out' : 'Cars are stopping';
  return guardHere ? `${PRESS}: ${g.state === 'down' ? 'lift the sign' : 'walk out'}` : 'Wait for the guard';
}
/** What the one button does next: 'stop' (sign up), 'walk' (forward), 'call' (the crew over) or 'rest' (nothing to press). */
const job = () => (!team && w.phase === 'play' && w.sign.clear ? 'call' : team || w.phase === 'done' || w.sign.go ? 'rest' : w.sign.state === 'down' ? 'stop' : 'walk');
function hud() {
  set('say', esc(say())); const j = job(); if (last.job !== j) { last.job = j; $('sign').dataset.job = $('stop').dataset.job = j; $('stop').setAttribute('aria-label', j === 'walk' ? 'Walk forward' : j === 'call' ? 'Call the crew over' : 'Raise the stop sign'); }
  if (last.at !== w.at || last.did !== w.phase) { last.at = w.at; last.did = w.phase; set('dots', w.streets.map((s) => `<i class="${s.done ? 'did' : s.i === w.at ? 'now' : ''}"></i>`).join('')); }
}
function events() {
  for (const e of w.ev) {
    if (e.k === 'street') { for (const [k, s] of seats) if (clock > s.until) { seats.delete(k); if (s.h && s.h.bot && w.crew.length > HELP && w.crew.includes(s.h)) w.leave(s.h.id); } if (dropQ) { dropQ = false; HQ = false; store.set('quality', 'lo'); quality(); } }
    else if (e.k === 'find') { fx.find(); buzzOne(e.id, 'find'); const g = art.thing(e.kind); g.userData.ring.visible = false; g.position.set(e.x, 0.3, -e.r); scene.add(g); floats.push({ g, t: 0 }); }
    else if (e.k === 'over') finish(); else if (e.k === 'nod') { if (!team) nod = nod || 1; fx.nod(); } else if (e.k === 'call') { nod = nod || 1; fx.call(); for (const h of w.crew) if (!h.bot && !w.across(h)) buzzOne(h.id, 'call'); } else if (e.k === 'hop' && e.bot) continue; else if (team && e.k === 'raise') fx.hold(); else if (fx[e.k]) fx[e.k]();
    if (e.k === 'clear') buzz('go'); if (e.k === 'done') buzz('win'); if (e.k === 'wait' || e.k === 'bump') buzzOne(e.id, 'bump');
  }
  if (w.ev.length) tell(); w.ev.length = 0;
}

// ---------- menus: one button is enough ----------
// The lit choice moves on by itself; a press takes it. Arrows, touch and phones can pick directly, which holds the light still for a while.
let menu = null;
function open(name) {
  mode = name; const M = MENUS[name](); menu = { name, rows: M.rows, at: M.at || 0, t: 0, held: 0, born: clock }; $('hud').hidden = true; $('menu').hidden = false;
  $('menuIn').innerHTML = M.head + M.rows.map((r, i) => `<button class="row" data-i="${i}"></button>`).join('') + '<p class="hint" id="hint"></p>'; paint(); showJoin(); fit(); tell();
}
/** Every menu fits its screen: shrink the type a little at a time until it does. */
function fit() { const m = $('menu'), r = () => { const s = getComputedStyle(m), H = m.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom), W = m.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), k = [...m.children].filter((q) => !q.hidden), row = s.flexDirection === 'row', g = parseFloat(s.columnGap) || 0, sum = (f) => k.reduce((n, q) => n + f(q), 0) + g * (k.length - 1); return (row ? Math.max(...k.map((q) => q.scrollHeight)) : sum((q) => q.scrollHeight)) > H - 8 || (row ? sum((q) => q.offsetWidth) : Math.max(...k.map((q) => q.scrollWidth))) > W + 1 || k.some((q) => q.scrollWidth > q.clientWidth + 1); }; m.style.removeProperty('--u'); let u = parseFloat(getComputedStyle($('menuIn')).fontSize) / 28; for (let i = 0; i < 40 && r(); i++) m.style.setProperty('--u', (u *= 0.96) + 'px'); }
function paint() { menu.rows.forEach((r, i) => { const b = $('menuIn').querySelector(`[data-i="${i}"]`), h = `<span>${esc(r.label)}</span>${r.value ? `<em>${esc(r.value())}</em>` : ''}`; if (b.innerHTML !== h) b.innerHTML = h; b.classList.toggle('on', i === menu.at); b.style.setProperty('--fill', 0); }); $('hint').textContent = TOUCH ? 'Tap one, or wait for the light and press' : TV ? 'Press OK when the one you want lights up' : 'Press Space when the one you want lights up'; }
function choose(i) { if (!menu || !menu.rows[i]) return; menu.at = i; menu.t = 0; fx.pick(); const m = menu; m.rows[i].go(); if (menu === m) { paint(); tell(); } }
function scan(dt) {
  if (!menu) return; if (menu.name === 'pause' && menu.laps > 1) { menu.auto = false; return; }   // left alone, Pause settles on Keep going, so a later press never ends the walk
  if (menu.held > 0) { menu.held -= dt; return; } menu.t += dt; const wait = save.wait;
  if (menu.t >= wait) { menu.t = 0; menu.at = (menu.at + 1) % menu.rows.length; if (!menu.at) menu.laps = (menu.laps || 0) + 1; menu.auto = true; fx.at(menu.at); paint(); tell(); }
  $('menuIn').querySelector('.row.on').style.setProperty('--fill', Math.min(1, menu.t / wait).toFixed(3));
}
const cycle = (label, k, list, word) => ({ label, value: () => word(save[k]), go: () => { save[k] = next(list, save[k]); keep(); } });
const settings = () => [cycle('Menu light waits', 'wait', WAITS, (v) => v + ' seconds'), cycle('Ignore repeat presses', 'gap', GAPS, (v) => (v < 1 ? 'half a second' : v === 1 ? '1 second' : v + ' seconds')), { label: 'Sound', value: () => SOUNDS[save.sound][0], go: () => { save.sound = (save.sound + 1) % 3; volume(SOUNDS[save.sound][1]); keep(); } }];
const MENUS = {
  title: () => ({ head: '<h1>Crosswalk <span>Crew</span></h1>', at: save.team ? 1 : 0, rows: [
    { label: 'One button', value: () => 'with a guard', go: () => start(false) }, { label: 'Teamwork', value: () => 'everyone helps', go: () => start(true) },
    { label: 'Walk', value: () => WALKS[save.walk].name, go: () => { save.walk = (save.walk + 1) % WALKS.length; keep(); const m = menu; swap(() => { build(save.walk); if (menu === m) paint(); }); } },
    { label: 'Settings', go: () => open('settings') }, ...(HOME ? [TOUCH ? { label: 'Be a controller for the TV', go: () => { location.href = 'controller.html'; } } : { label: 'Leave', go: () => { location.href = '../games/'; } }] : [])] }),
  settings: () => ({ head: '<h1>Settings</h1>', rows: [...settings(), { label: 'Back', go: () => open('title') }] }),
  pause: () => ({ head: '<h1>Paused</h1><p>' + (team ? (TOUCH ? 'Swipe to hop. A tap goes where you are needed.' : TV ? 'Hop with the arrows. OK goes where you are needed.' : 'Hop with the arrows. Space goes where you are needed.') : TOUCH ? 'Tap for the guard. Swipe to hop.' : 'Hop with the arrows. Player two: W A S D.') + '</p>', rows: [{ label: 'Keep going', go: resume }, { label: 'Start this walk again', go: begin }, { label: 'Stop here', go: title }] }),
  end: () => ({ head: `<h1>You made it!</h1><p>${team && w.found === w.lost ? `Together you found all ${w.lost} lost things.` : `You found ${w.found} of ${w.lost} lost things.`}<br>${walksDone()}</p>`, rows: [{ label: 'Next walk', value: () => WALKS[(save.walk + 1) % WALKS.length].name, go: () => { save.walk = (save.walk + 1) % WALKS.length; keep(); begin(); } }, { label: 'Same walk again', go: begin }, { label: 'Stop here', go: title }] }),
};
function swap(f) { $('fade').classList.add('on'); fading = 0.85; after = f; }                 // restarts fade; the picture never jumps
let fading = 0, after = null;
function start(t) { save.team = team = t; keep(); roles(); begin(); }
function begin() { menu = null; $('menu').hidden = true; mode = 'wait'; swap(() => { build(save.walk, STILL ? 7 : 1 + Math.floor(Math.random() * 9999)); play(); }); tell(); }   // the lost things lie somewhere new every time
function title() { menu = null; team = false; roles(); $('menu').hidden = true; mode = 'wait'; swap(() => { build(save.walk); open('title'); }); }
function play() { mode = 'play'; menu = null; $('menu').hidden = true; $('hud').hidden = false; w.idle = 0; $('stop').hidden = !TOUCH || team; $('sign').classList.toggle('mid', team); showJoin(); tell(); }
const resume = play;
function pause() { if (mode === 'play') open('pause'); }
function finish() { fx.over(); const id = WALKS[save.walk].id; if (!save.done.includes(id)) { save.done.push(id); keep(); } open('end'); }
const walksDone = () => (save.done.length >= WALKS.length ? `All ${WALKS.length} walks done!` : `${save.done.length} of ${WALKS.length} walks done.`);

// ---------- the one button ----------
let pressed = -1e9;
function press(force) {
  if (team && mode === 'play' && !menu) return help('k0');
  const now = clock; if (now - pressed < save.gap) return; pressed = now; wakeSound();   // a shaky second press is dropped
  if (menu && menu.name === 'end' && clock - menu.born < 1.5) return;   // a press meant for the street
  if (menu) { const i = menu.auto && menu.t < 0.35 && menu.held <= 0 ? (menu.at + menu.rows.length - 1) % menu.rows.length : menu.at; return choose(i); }   // just moved on: the press was meant for the one before
  if (mode === 'play') { w.press(); events(); tell(); }
}

// ---------- hoppers ----------
let helpers = 9;
function join(id) {
  let p = people.find((q) => q.id === id); if (p) return p; if (people.length >= MAX) return null;
  const kept = new Set([...seats.values()].filter((s) => clock <= s.until).map((s) => s.h)), helper = w.crew.find((h) => h.bot && !kept.has(h)) || (w.crew.length >= MAX ? w.crew.find((h) => h.bot) : null); const used = new Set(people.map((q) => q.look)); let look = helper ? helper.look : [0, 1, 2, 3, 4, 5].find((i) => !used.has(i) && !w.crew.some((h) => h.look === i)); if (look === undefined) look = [0, 1, 2, 3, 4, 5].find((i) => !used.has(i));
  p = { id, look }; people.push(p);
  if (helper) takeOver(helper, id); else { const h = w.join(id, false); if (h) h.look = look; }
  showJoin(); tell(); return p;
}
const rename = (h, id) => { for (const s of w.streets) for (const q of s.items) if (q.got === h.id) q.got = id; h.id = id; };
/** A player takes a helper's place, or their own back. */
function takeOver(h, id) { rename(h, id); h.bot = h.helped = h.led = false; h.still = 0; h.want = null; }
/** Somebody stops playing. A helper takes over if the crew would be too small, or if they may be back (away). Returns their hopper. */
function part(id, away) {
  const i = people.findIndex((q) => q.id === id); if (i < 0) return; people.splice(i, 1); const h = w.who(id); if (!h) return;
  if (away || w.crew.length <= HELP) { rename(h, 'helper' + ++helpers); h.bot = true; } else w.leave(id); showJoin(); tell(); return h;
}
const DIR = { u: [0, 1], d: [0, -1], l: [-1, 0], r: [1, 0] };
function hopBy(id, k) { wakeSound(); if (mode !== 'play') return; join(id); if (!w.who(id)) return; w.input(id, ...DIR[k]); }
/** The one button in Teamwork: a hop to wherever this player is needed. */
function help(id) { if (!team) return hopBy(id, 'u'); wakeSound(); if (mode !== 'play') return; join(id); if (w.who(id)) w.useful(id); }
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
// A mouse click anywhere is the one button too (many switch boxes act as a mouse). On a touch screen any tap is the button too, and a swipe hops.
let finger = null;
addEventListener('pointerdown', (e) => {
  wakeSound(); const row = e.target.closest && e.target.closest('.row'); if (row) return; if (e.target.closest('#pauseBtn')) return;
  if (menu) return; if (e.pointerType === 'mouse' && !flags.has('touch')) { if (e.button === 0) press(); return; } if (e.target.closest('#stop')) return press();
  finger = { id: e.pointerId, x: e.clientX, y: e.clientY, did: false };
});
const slide = (e) => { const dx = e.clientX - finger.x, dy = e.clientY - finger.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; finger.did = true; hopBy('k0', Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'l' : 'r') : dy < 0 ? 'u' : 'd'); finger.x = e.clientX; finger.y = e.clientY; };
addEventListener('pointermove', (e) => { if (finger && e.pointerId === finger.id && !finger.did) slide(e); });
addEventListener('pointerup', (e) => { if (!finger || e.pointerId !== finger.id) return; if (!finger.did) slide(e); if (!finger.did) press(); finger = null; }); addEventListener('pointercancel', () => { finger = null; });
// the browser also "clicks" a focused button for Space, so only real pointer clicks count here
$('menuIn').addEventListener('click', (e) => { const b = e.target.closest('.row'); if (b && e.detail > 0) { menu.held = 20; choose(+b.dataset.i); if (menu) menu.held = 20; } }); $('pauseBtn').addEventListener('click', (e) => { if (e.detail > 0) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); addEventListener('contextmenu', (e) => e.preventDefault());

const joypads = new Map();
function pollPads() { // a pad's stick or arrows hop; its buttons are the one button, until it has hopped: then they hop too
  for (const p of navigator.getGamepads ? navigator.getGamepads() : []) { if (!p) continue; const b = (i) => !!(p.buttons[i] && p.buttons[i].pressed), ax = p.axes[0] || 0, ay = p.axes[1] || 0, was = joypads.get(p.index) || { hops: false }, now = { hops: was.hops, u: b(12) || ay < -0.6, d: b(13) || ay > 0.6, l: b(14) || ax < -0.6, r: b(15) || ax > 0.6, start: b(9), x: p.buttons.some((q, i) => q.pressed && i !== 9 && (i < 12 || i > 15)) }; joypads.set(p.index, now);
    for (const k of 'udlr') if (now[k] && !was[k]) { if (mode === 'play') now.hops = true; arrow('g' + p.index, k); } if (now.start && !was.start) back(); if (now.x && !was.x) { if ((now.hops || team) && mode === 'play') help('g' + p.index); else press(); } }
}

// ---------- phones as controllers (link.js), the party kit ----------
// Phone to TV:  R hop | R guard (my job; Teamwork has no guard, so everybody hops)   F 0..5 (which hopper I am)   D u|d|l|r a hop, t a tap (in Teamwork: where I'm needed)   B <seat> I was here a moment ago   G the one button   M <row> a tap on its copy of the menu   M back   P t ping (link.js echoes)
// TV to phone:  JSON {v, mode, team, role, full, taken, seat, me, looks, menu, note, say, job} and 'H kind' to buzz
const LINK_V = 4, phones = new Map(), fakes = new Set(), sent = new Map(); let host = null, fakeHook = null, tellDue = false, tellAt = -1e9;
const SITE = HOME && /^https?:$/.test(location.protocol) && !/\.invalid$|appassets/.test(location.hostname) ? new URL('.', location.href).href : 'https://technickal1.github.io/house-horde/crosswalk-crew/';
const roomCode = String(1000 + (crypto.getRandomValues(new Uint16Array(1))[0] % 9000)), secret = (() => { let s = store.get('secret2', null); if (!s) { s = Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => b.toString(16).padStart(2, '0')).join(''); store.set('secret2', s); } return s; })();
const guardOnPhone = () => [...phones.values()].some((p) => p.role === 'guard');
function sendTo(n, t) { if (fakes.has(n)) { if (!sent.has(n)) sent.set(n, []); sent.get(n).push(t); if (fakeHook) fakeHook(n, t); } else if (host) host.send(n, t); }
function buzz(k) { for (const n of phones.keys()) sendTo(n, 'H ' + k); if (TOUCH && navigator.vibrate && k === 'win') try { navigator.vibrate(30); } catch (e) {} }
function buzzOne(id, k) { const m = /^p(\d+)$/.exec(id || ''); if (m) sendTo(+m[1], 'H ' + k); }
function tell() { tellDue = true; }
/** Teamwork turns the guard's phone into a hopper, and the title gives the job back. */
function roles() {
  for (const [n, p] of phones) if (team && p.role !== 'hop') { p.was = p.role; p.role = join('p' + n) ? 'hop' : null; } else if (!team && p.was !== undefined) { if (p.role === 'hop') part('p' + n); p.role = p.was === 'guard' && guardOnPhone() ? null : p.was; delete p.was; }
  tell();
}
/** A phone picks its hopper. Nobody can be picked twice; a helper who has that look swaps. */
function pick(n, i) {
  const q = people.find((z) => z.id === 'p' + n); if (!q || q.look === i || people.some((z) => z.look === i)) return; const h = w.who(q.id), o = w.crew.find((z) => z.look === i); if (o) { o.look = q.look; drop(o); } q.look = i; if (h) { h.look = i; drop(h); } fx.pick(); tell();
}
const drop = (h) => { const g = crew.get(h); if (g) { g.removeFromParent(); crew.delete(h); } };     // drawn again in its new look
/** What this player did, for their own phone at the end. */
function thanks(id) {
  const h = w.who(id); if (!h) return ''; const f = w.streets.reduce((n, s) => n + s.items.filter((q) => q.got === id).length, 0), t = h.holds, parts = [f ? `found ${f} lost thing${f > 1 ? 's' : ''}` : '', t ? `stopped the cars ${t > 1 ? t + ' times' : 'once'}` : ''].filter(Boolean);
  return parts.length ? `You ${parts.join(' and ')}.` : 'You got everyone across together.';
}
function stateFor(n) {
  const p = phones.get(n), o = { v: LINK_V, mode, team, seat: p.seat, role: p.role, taken: p.role !== 'guard' && guardOnPhone(), full: p.role !== 'hop' && people.length >= MAX }; const q = people.find((z) => z.id === 'p' + n); if (q) { const L = art.LOOKS[q.look]; o.me = { name: L.name, shape: art.SHAPES[L.shape], color: L.color, dark: L.dark }; }
  if (menu && o.me) o.looks = art.LOOKS.map((L, i) => ({ shape: art.SHAPES[L.shape], color: L.color, dark: L.dark, name: L.name, free: !people.some((z) => z.look === i && z !== q), mine: q.look === i }));
  if (menu) o.menu = { at: menu.at, title: $('menuIn').querySelector('h1').textContent, rows: menu.rows.map((r) => ({ label: r.label, value: r.value ? r.value() : '' })) };
  if (mode === 'end' && o.me) o.note = thanks('p' + n);
  if (mode === 'play') Object.assign(o, { say: p.role === 'guard' ? job() === 'call' ? 'Tap: call them over' : say(true).replace(PRESS, 'Tap') : team ? w.sayTo('p' + n) : w.phase === 'play' && w.who('p' + n) && w.across(w.who('p' + n)) ? 'You are across!' : say(false), job: job() });
  return o;
}
function flushPhones() { if (!phones.size || clock - tellAt < (tellDue ? 0.06 : 1)) return; tellDue = false; tellAt = clock; for (const n of phones.keys()) sendTo(n, JSON.stringify(stateFor(n))); }
// A phone that drops off (its screen went dark, the Wi-Fi hiccuped) keeps its seat for a minute and a half: a helper plays its
// hopper on, and when the phone is back it gets the same hopper, in the same place, with everything it found.
const AWAY = 90, seats = new Map();
function comeBack(n, seat) {
  const p = phones.get(n), s = seats.get(seat); if (!s) return; seats.delete(seat); if (clock > s.until) return; p.seat = seat;
  if (s.role === 'guard' || (s.was === 'guard' && team)) { if (!team && !guardOnPhone()) { if (p.role === 'hop') part('p' + n); p.role = 'guard'; if (s.paused && mode === 'pause') resume(); } else if (team) p.was = 'guard'; }
  if (s.role === 'hop' && (team || s.was === undefined)) {
    const id = 'p' + n, h = s.h; if (h && h.bot && w.crew.includes(h)) { if (p.role === 'hop') part(id); if (people.length < MAX) { people.push({ id, look: h.look }); takeOver(h, id); p.role = 'hop'; } }
    else if (join(id)) { p.role = 'hop'; pick(n, s.look); } }
  showJoin(); tell();
}
const phoneLink = {
  open: (n) => { phones.set(n, { role: null, seat: Math.random().toString(36).slice(2, 10) }); if (team) roles(); showJoin(); tell(); },
  heard: (n, t) => {
    const p = phones.get(n); if (!p || typeof t !== 'string') return; let m;
    if ((m = /^B ([a-z0-9]{1,8})$/.exec(t))) return comeBack(n, m[1]);
    if (t === 'R guard') { if (team) { p.was = 'guard'; return tell(); } if (p.role !== 'guard' && guardOnPhone()) return tell(); if (p.role === 'hop') part('p' + n); p.role = 'guard'; showJoin(); return tell(); }
    if (t === 'R hop') { if (team && p.was !== undefined && p.role === 'hop') p.was = 'hop'; if (join('p' + n)) p.role = 'hop'; showJoin(); return tell(); }
    if ((m = /^F ([0-5])$/.exec(t))) { if (p.role === 'hop') pick(n, +m[1]); return; }
    if ((m = /^D ([udlrt])$/.exec(t))) { if (p.role === 'hop') { if (m[1] === 't') help('p' + n); else hopBy('p' + n, m[1]); } return; }
    if (t === 'G') { if (p.role === 'guard') press(); return; } if (t === 'M back') { if (mode === 'play' || mode === 'pause') back(); return; }
    if ((m = /^M (\d)$/.exec(t)) && menu && menu.rows[+m[1]] && menu.rows[+m[1]].label !== 'Leave') { choose(+m[1]); if (menu) menu.held = 20; }
  },
  gone: (n) => { const p = phones.get(n); if (!p) return; phones.delete(n); const q = people.find((z) => z.id === 'p' + n), s = { role: p.role, was: p.was, look: q && q.look, until: clock + AWAY, h: null, paused: p.role === 'guard' && mode === 'play' }; if (p.role === 'hop') s.h = part('p' + n, true); if (s.paused) pause(); seats.set(p.seat, s); showJoin(); tell(); },
};
// (the web version pairs phones over the internet, so with none there is nothing to join; the store apps don't need it)
addEventListener('online', () => showJoin()); addEventListener('offline', () => showJoin());
function showJoin() {
  const el = $('join'); el.hidden = !(host || flags.has('join')) || mode !== 'title' || (TOUCH && Math.min(innerWidth, innerHeight) < 500) || (!navigator.onLine && !window.thsApp && !phones.size); if (el.hidden) return; $('joinCode').textContent = roomCode;
  if (window.hhQr && !$('joinQr').dataset.code) { const q = hhQr(SITE + 'controller.html#' + (window.hhTicket || roomCode)), g = $('joinQr'); g.setAttribute('viewBox', `0 0 ${q.s} ${q.s}`); g.firstElementChild.setAttribute('d', q.d); g.dataset.code = roomCode; }
  const hop = [...phones.values()].filter((p) => p.role === 'hop').length; $('joinWho').textContent = phones.size ? `${hop} hopping${guardOnPhone() ? ', guard ready' : ''}` : 'Scan, or type the code'; if (menu) fit();
}
if (HOME && window.hhHost && window.RTCPeerConnection && crypto.subtle && !STILL && !BOT && !TOUCH) hhHost({ code: roomCode, secret, name: NAME, address: () => { try { const a = window.hhApp; return a && a.address ? String(a.address()) : ''; } catch (e) { return ''; } }, ...phoneLink }).then((h) => { host = h; showJoin(); }).catch(() => {});

// ---------- the clock ----------
let clock = 0, acc = 0, was = performance.now(), fT = 0, fN = 0, slow = 0, botT = 0;
function step(dt, show = true) {
  clock += dt; if (fading > 0 && (fading -= dt) <= 0) { const f = after; after = null; f(); $('fade').classList.remove('on'); }
  scan(dt);
  if (mode === 'play') { acc += dt; while (acc >= 1 / 60 && mode === 'play') { acc -= 1 / 60; w.step(1 / 60); events(); } if (BOT && !team && !w.sign.go && (botT += dt) > 1.5) { botT = 0; w.press(); } if (mode === 'play' && w.idle > (team ? 75 : 45)) open('pause'); if (mode === 'play') hud(); }
  else if (mode === 'title' || mode === 'settings') { w.flow(dt * 0.6, w.street, false); w.time += dt; }
  glide(dt); if (show) draw(dt); flushPhones();
}
function frame(now) {
  requestAnimationFrame(frame); const real = (now - was) / 1000; was = now; pollPads(); const t0 = performance.now(); step(Math.min(0.05, real)); fT += real; fN++; slow += performance.now() - t0;
  if (fT > 2) { const fps = fN / fT; window.__stats = { fps: Math.round(fps), ms: +(slow / fN).toFixed(1), calls: renderer.info.render.calls, tris: renderer.info.render.triangles, hq: HQ, mode }; if (flags.has('fps')) { $('fps').hidden = false; $('fps').textContent = Object.values(window.__stats).join('  '); } if (HQ && !flags.has('hi') && mode === 'play' && fps < 45 && w.time > 4 && !document.hidden) dropQ = true; fT = fN = slow = 0; }
}
const ready = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('900 40px "HH Round"', 'STOP School'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {}) : Promise.resolve();
ready.then(() => {
  addEventListener('resize', () => { resize(); if (menu) fit(); }); build(save.walk); open('title'); $('load').hidden = true; if (BOT) start(flags.has('team'));
  // for the checks in tools/
  window.ccDebug = { get w() { return w; }, get mode() { return mode; }, get menu() { return menu; }, get clock() { return clock; }, people, save, start, get team() { return team; }, step, press, choose, open, pause, begin, build, play, join, draw, quality(hi) { HQ = hi; quality(); }, phones: { map: phones, open: (n) => { fakes.add(n); phoneLink.open(n); }, say: phoneLink.heard, gone: (n) => { phoneLink.gone(n); fakes.delete(n); }, sent: (n) => sent.get(n) || [], set hook(f) { fakeHook = f; }, flush: () => { tellDue = true; tellAt = -1e9; flushPhones(); } } };
  if (STILL) step(0.016); else requestAnimationFrame((n) => { was = n; frame(n); });
});
if ('serviceWorker' in navigator && HOME && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
