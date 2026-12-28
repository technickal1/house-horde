// Fire Truck Crew. Rules of the one-button version, menus, sound, the page and the phone link. The Teamwork rules are in team.js,
// everything drawn in 3D is in world.js, and the player colors are in people.js. The Claude artifact is these same files, packed by
// tools/fire-artifact.mjs. Nothing here blinks, pulses or shakes, ever (see README).
import { makeWorld, COLS, colX, floorY } from './world.js';
import { makeTeam, TEAM } from './team.js';
const flags = new Set(location.hash.slice(1).split(',')), TV = new URLSearchParams(location.search).has('tv') || !!window.hhApp, TOUCH = !TV && matchMedia('(pointer: coarse)').matches; document.body.classList.toggle('tv', TV);
const $ = (id) => document.getElementById(id), CALM = matchMedia('(prefers-reduced-motion: reduce)').matches, WHO = window.FT_PEOPLE, esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const store = (k, v) => { try { return v === undefined ? localStorage.getItem('ft-' + k) : localStorage.setItem('ft-' + k, v); } catch (e) { return null; } };
const world = makeWorld({ canvas: $('c'), TV, CALM, people: WHO });

// ---------- the one-button version ----------
// Three jobs. Driver: one press, one house along. Hose: one press, one floor. Water: one press, one spray, which stops
// by itself. Only the water player makes water, so the crew always needs them. Nobody can lose, and nothing runs out.
// The truck and the hose move with the water on, so a quick crew puts out two fires with one spray.
const SPRAY = 3, REST = 1, SLIP = 1, QUICK = 0.7, EASY = 1.8, WET = 2.25; // WET: how long one spray is strong enough to work
// fires: [house, floor, sprays needed]. The truck starts in the middle, so the first choice, left or right, is the driver's.
const STREETS = [
  { floors: 1, fires: [], sky: 0xcfe9f2, grass: 0x8ccf63, walls: [0xd5cfe0, 0xf1e6cf, 0xb9d3b0, 0xe3dcd2, 0xd9c2de] },
  { floors: 2, fires: [[0, 1, 1], [1, 1, 1], [1, 0, 1], [3, 0, 1], [4, 0, 1], [4, 1, 1]], sky: 0xf3ead2, grass: 0xaec96e, walls: [0xe3dcd2, 0xb9d3b0, 0xd9c2de, 0xf1e6cf, 0xc9d2c0] },
  { floors: 3, fires: [[0, 1, 1], [0, 2, 1], [1, 0, 2], [2, 2, 1], [3, 0, 1], [3, 1, 1], [4, 2, 2]], sky: 0xdcdff0, grass: 0x9cc7a4, walls: [0xb9d3b0, 0xf1e6cf, 0xd5cfe0, 0xe3dcd2, 0xc9d2c0] },
  { floors: 3, fires: [[0, 0, 2], [0, 1, 1], [1, 2, 1], [3, 0, 1], [3, 1, 2], [4, 1, 1]], sky: 0xf5dfc8, grass: 0xb5c58a, walls: [0xe3dcd2, 0xd5cfe0, 0xb9d3b0, 0xd9c2de, 0xf1e6cf] },
  { floors: 3, fires: [[0, 1, 1], [0, 2, 1], [1, 0, 1], [3, 0, 1], [4, 1, 1], [4, 2, 1]], giant: true, sky: 0xcfd9ee, grass: 0x86b98e, walls: [0xf1e6cf, 0xc9d2c0, 0xe3dcd2, 0xb9d3b0, 0xd5cfe0] },
];
/** The giant fire comes when the others are out, in the middle of the street, where nothing else burns. */
const GIANT = [2, 1, 3];
/** The first street has ground floors only, unless somebody's phone is the hose: then it gets an upstairs, so they have a job too. */
const FIRST = [[[0, 0, 1], [1, 0, 1], [3, 0, 1], [4, 0, 1]], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [3, 1, 1], [4, 1, 1]]];
const S = { game: 'one', mode: 'title', lv: 0, fires: [], x: 0, v: 0, col: 0, aim: 0, aimY: floorY(0), spray: 99, early: false, flow: 0, t: 0, lastPress: -9, driveIn: 2, hoseIn: 0.6, readyFor: 0, driveMine: 0, hoseMine: 0, plays: 0, leaving: false, waterMine: 0, coming: false, lit: 0, litAt: 0, end: 0, truckAt: -99, folk: [], who: 0, stars: Math.max(0, parseInt(store('stars'), 10) || 0) };
/** The giant fire that is still to come on this street. */
const giantDue = () => !team() && !!STREETS[S.lv].giant && !S.fires.some((f) => f.n === GIANT[2]), sprays = (f) => Math.ceil((f.left * EASY) / WET - 0.01);
const team = () => S.game === 'team', streets = () => (team() ? TEAM : STREETS), last = () => S.lv === streets().length - 1;
const still = () => S.x === colX(S.col) && S.aimY === floorY(S.aim), spraying = () => S.spray < SPRAY, busy = () => S.spray < SPRAY + REST;
const here = () => S.fires.filter((f) => f.c === S.col && f.left > 0), target = () => (still() ? here().find((f) => f.f === S.aim) : undefined), ready = () => S.mode === 'play' && !team() && !busy() && !S.early && !!target();
const myDrive = () => S.driveMine > 0, myHose = () => S.hoseMine > 0;
// a helper presses the water only for a crew of phones where nobody has the one button, and stands back for anybody who has pressed lately
const botWater = () => S.waterMine <= 0 && has('fire') && !has('water');

/** The first game uses the layouts above. Playing again moves the fires, still in pairs: next door, or one above the other. */
let rolled = ''; // the street behind the title is the one you then play
function layout(lv) {
  const T = STREETS[lv], id = [S.plays, lv, T.floors].join(); if (!S.plays) return T.fires; if (id === rolled) return S.fires.map((q) => [q.c, q.f, q.n]); rolled = id;
  const all = []; for (let c = 0; c < COLS; c++) for (let f = 0; f < T.floors; f++) if (!T.giant || c !== GIANT[0]) all.push([c, f]); const out = [], pick = (a) => a[Math.floor(Math.random() * a.length)], open = () => all.filter(([c, f]) => !out.some((q) => q[0] === c && q[1] === f) && out.filter((q) => q[0] === c).length < 2);
  while (out.length < T.fires.length) { const near = out.length % 2 ? open().filter(([c, f]) => { const q = out[out.length - 1]; return Math.abs(q[0] - c) + Math.abs(q[1] - f) === 1; }) : [], [c, f] = pick(near.length ? near : open()); out.push([c, f, T.fires[out.length][2]]); } return out;
}
function setStreet(lv, saved) {
  S.lv = lv; S.openAt = S.t; if (lv) for (const h of helps.values()) h[0] = 0; else helps.clear(); S.leaving = false; S.cheer = 0; S.folk = []; S.wasOn = false;
  if (team()) { S.fires = []; if (lv === 0) G.T.crew.length = 0; syncCrew(); if (S.tapped && lv === 0) local('key'); G.start(lv); S.aimY = floorY(0); world.setStreet({ ...STREETS[lv], floors: TEAM[lv].floors }); } else {
    const two = has('hose') ? 1 : 0; Object.assign(STREETS[0], { floors: 1 + two, fires: FIRST[two] }); S.fires = (saved || layout(lv)).map(([c, f, n, left = n], i) => ({ c, f, n, i, left, out: left ? 0 : -9, seen: left ? 0 : -9 }));
    Object.assign(S, { x: colX(2) - (S.mode === 'play' && !saved ? 11 : 0), v: 0, col: 2, aim: 0, aimY: floorY(0), spray: 99, early: false, coming: S.mode === 'play' && !saved, flow: 0, driveIn: 0.4, hoseIn: 0.3, readyFor: 0 }); world.setStreet(STREETS[lv]);
  }
  $('fade').style.background = world.sky(); drawFires(); words(); fit();
}
/** Fade to the next screen. After a cleared street the truck drives away first. */
function go(mode, lv) { const wait = S.mode === 'done' ? 1.3 : 0; S.leaving = !!wait; if (wait) G.T.truck.leaving = true; S.mode = 'fade'; S.then = { fade: S.t + wait, at: S.t + wait + 0.8, mode, lv }; }
function start(game, by) { S.game = game; store('last', game); S.driveMine = S.hoseMine = 0; S.waterMine = by === 'phone' ? 0 : 20; S.truckAt = by === 'key' ? S.t + 5 : -99; S.tapped = by === 'tap' && !phones.size; go('play', 0); }
const PICKS = [['Teamwork', (by) => start('team', by)], ['One button', (by) => start('one', by)], ['Sound', nextSound]];
const firstPick = () => (phones.size > 1 || store('last') !== 'one' ? 0 : 1);

// choices on the end card: the light moves between them just as it does on the title
const ENDS = [['Play again', () => { S.plays++; go('play', 0); }], ['Start screen', () => { S.plays++; go('title', 0); }]];
/** Back stops everything where it is. A press takes the lit choice, as in every menu; Back once more goes to the title. */
const PAUSE = [['Keep going', () => { S.mode = 'play'; S.lastPress = S.t; }], ['Start screen', () => go('title', 0)]];
function pause() { S.mode = 'pause'; for (const w of G.T.crew) { w.dir = 0; w.hold = false; } S.lit = 0; S.litAt = S.t; S.moved = false; }
const choices = () => (S.mode === 'title' ? PICKS : S.mode === 'pause' ? PAUSE : S.mode === 'done' && last() && S.t > S.end ? ENDS : null);
/** The one button. Always a tap, never a hold. A second tap within a second is taken as a slip and dropped. */
function press(pick, by = 'key') {
  wake(); if (S.t - S.lastPress < SLIP) return;
  const list = choices();
  // a press in the first half second after the light moves was meant for the choice before
  if (list) { S.lastPress = S.t; if (!list[pick]) pick = S.t - S.litAt < 0.5 && S.moved ? (S.lit + list.length - 1) % list.length : S.lit; S.lit = pick; S.litAt = S.t; S.moved = false; list[pick][1](by); return; }
  if (S.mode === 'done') { if (S.t < S.end) return; S.lastPress = S.t; go('play', S.lv + 1); return; }
  if (S.mode !== 'play') return; if (team()) { S.lastPress = S.t; if (by !== 'phone') S.truckAt = S.t; G.T.truck.person = true; G.press(); return; }
  // no water while the truck drives in, or in the rest after a spray unless this fire needs one more
  if (spraying() || S.coming || (busy() && !target())) return;
  S.lastPress = S.t; S.waterMine = 20; S.early = true; S.earlyAt = S.t; pour();
}
/** An early press waits for the truck to stop, and up to 5 seconds for the hose to find a fire at this house. With no fire here it waters the flowers. */
function pour() { if (S.early && !busy() && still() && (target() || !here().length || S.t - S.earlyAt > 5)) water(); }
function water() { S.early = false; S.spray = 0; S.wet = !!target(); }
const clamp = (v, n) => Math.min(n - 1, Math.max(0, v)), floors = () => STREETS[S.lv].floors;
/** Which arrows would do something, for the phones. */
const live = () => (S.mode !== 'play' ? '' : (S.col > 0 ? 'l' : '') + (S.col < COLS - 1 ? 'r' : '') + (S.aim < floors() - 1 ? 'u' : '') + (S.aim > 0 ? 'd' : ''));
function light(d) { const list = choices(); if (list) { S.lit = (S.lit + d + list.length) % list.length; S.litAt = S.t; S.moved = false; } }
function steer(d) { if (S.mode === 'play') { S.driveMine = 15; S.col = clamp(S.col + d, COLS); } else light(d); }
function aim(d) { if (S.mode === 'play') { S.hoseMine = 15; S.aim = clamp(S.aim + d, floors()); } else light(-d); }
/** An arrow going down (on) or up, from the keys, the pads or the remote. who: the walker it moves in Teamwork. */
const DIR = { left: -1, right: 1 };
function arrow(k, on, who = 'key') {
  if (team() && S.mode === 'play') { if (DIR[k]) { if (on || G.T.crew.some((w) => w.id === who)) { const w = local(who); if (on || w.dir === DIR[k]) G.walk(who, on ? DIR[k] : 0); } } else hold(on, who); return; }
  if (on) (DIR[k] ? steer(DIR[k]) : aim(k === 'up' ? 1 : -1));
}
function hold(on, who = 'key') { if (team() && S.mode === 'play' && (on || G.T.crew.some((w) => w.id === who))) { local(who); G.water(who, on); } }

function step(dt) {
  S.t += dt;
  if (S.then && S.t > S.then.fade) $('fade').classList.add('on');
  if (S.then && S.t > S.then.at) { const { mode, lv } = S.then; S.then = null; $('fade').classList.remove('on'); S.mode = mode; if (mode === 'title') S.game = 'one'; setStreet(lv); S.lit = mode === 'title' ? firstPick() : 0; S.litAt = S.t; S.moved = false; }
  // the title's light rests on the first choice for 6 seconds, then moves on every 4
  if (choices() && S.t - S.litAt > (S.moved ? 4 : 6)) { S.lit = (S.lit + 1) % choices().length; S.litAt = S.t; S.moved = true; }
  if (S.mode === 'pause') return; if (team()) return teamStep(dt);
  // the truck eases from house to house, the hose from floor to floor
  const gap = (S.leaving ? 40 : colX(S.col)) - S.x; if (Math.abs(gap) < 0.03) { S.x = colX(S.col); S.v = 0; } else { const want = Math.sign(gap) * Math.min(3.8, Math.abs(gap) * 6 + 0.4); S.v += (want - S.v) * Math.min(1, dt * 9); S.x += Math.abs(S.v * dt) > Math.abs(gap) ? gap : S.v * dt; S.hoseIn = 0.3; }
  const up = floorY(S.aim) - S.aimY; S.aimY = Math.abs(up) < dt * 2.4 ? floorY(S.aim) : S.aimY + Math.sign(up) * dt * 2.4;
  const was = S.spray; S.spray = Math.min(99, S.spray + dt); S.flow = spraying() ? Math.min(1, S.spray / 0.5, (SPRAY - S.spray) / 0.5) : 0;
  // the water works on whatever fire it lands on. With people driving or aiming, a small fire goes out fast enough to reach a second one.
  const hit = S.flow > 0.75 && S.fires.find((f) => f.left > 0 && Math.abs(S.x - colX(f.c)) < 0.9 && Math.abs(S.aimY - floorY(f.f)) < 0.5);
  if (hit) { S.wet = true; hit.left = Math.max(0, hit.left - dt / (hit.n < 2 && (myDrive() || myHose()) ? QUICK : EASY)); if (!hit.left) { hit.out = S.t; for (const p of phones.values()) if (p.role) helped(p.color); if (giantDue() && S.fires.every((f) => !f.left)) { const [c, f, n] = GIANT; S.fires.push({ c, f, n, i: S.fires.length, left: n, out: 0, seen: 0, born: S.t }); } world.puff(hit.c, hit.f, S.t); world.bloom(hit.c, hit.f); fx.out(Math.min(4, S.fires.filter((f) => !f.left).length - 1), true); buzz('out'); drawFires(); } }
  for (const f of S.fires) if (!f.left && !f.seen && (!S.flow || Math.abs(S.x - colX(f.c)) > 1.2 || Math.abs(S.aimY - floorY(f.f)) > 0.8)) f.seen = S.t;
  if (!S.wet && was < 1 && S.spray >= 1 && still()) { fx.bloom(); world.bloom(S.col, S.aim); }
  if (was < SPRAY && !spraying()) { if (S.wet) { S.driveIn = 0.4; S.hoseIn = 0.3; } if (S.fires.every((f) => !f.left)) done(); }
  if (S.mode !== 'play') return;
  const on = target(); if (!!on !== S.wasOn) { S.wasOn = !!on; if (on && S.mover) sendTo(S.mover, 'H on'); S.mover = 0; }
  if (S.coming && still()) S.coming = false; pour(); if (spraying()) return;
  // helpers do any job nobody has taken, one unhurried move at a time, and only with the water off
  const h = here(), there = S.x === colX(S.col);
  // a person keeps a job until that job has had something to do for 15 seconds; waiting for water never counts
  if (!h.length && there && !busy()) S.driveMine = Math.max(0, S.driveMine - dt); if (h.length && still() && !on) S.hoseMine = Math.max(0, S.hoseMine - dt);
  if (!myDrive() && !S.early && !h.length && there && (S.driveIn -= dt) <= 0) { const to = S.fires.filter((f) => f.left > 0).sort((a, b) => Math.abs(a.c - S.col) - Math.abs(b.c - S.col) || a.c - b.c)[0]; if (to) { S.col = to.c; S.driveIn = 0.6; } }
  if (!myHose() && h.length && still() && !on) { const near = h.sort((a, b) => Math.abs(a.f - S.aim) - Math.abs(b.f - S.aim) || a.f - b.f)[0].f; if ((S.hoseIn -= dt) <= 0) { S.aim = clamp(S.aim + Math.sign(near - S.aim), floors()); S.hoseIn = 0.4; } }
  if (ready() && !S.readyFor) fx.ready();
  S.readyFor = ready() ? S.readyFor + dt : 0; if (ready()) S.waterMine = Math.max(0, S.waterMine - dt); if (botWater() && S.readyFor > 5) water();
}
/** Every street cleared, in either version, is a crew star. At these many a new friend rides on the truck, and stays. */
const FRIENDS = [5, 15, 30, 50], friends = () => FRIENDS.filter((n) => S.stars >= n).length;
/** How many fires each color helped with: this street, this game. Only that person's own phone says it, so nobody is compared. */
const helps = new Map(), helped = (c) => { if (c >= 0) helps.set(c, (helps.get(c) || [0, 0]).map((n) => n + 1)); };
const mine = (p) => { const n = S.mode === 'done' ? (helps.get(p.color) || [0, 0])[last() ? 1 : 0] : 0; return n ? `You helped with ${n} fire${n > 1 ? 's' : ''}` : ''; };
function done() {
  const had = friends(); S.stars++; store('stars', S.stars); S.friend = friends() > had;
  S.mode = 'done'; S.end = S.t + (last() ? 4 : 2); S.cheer = S.t; S.lit = 0; S.litAt = S.end; S.moved = false; world.gather(S.plays * 5 + S.lv * 4, team() ? (last() ? 0 : colX(G.T.truck.x)) : S.x, S.t, !last() ? 5 : team() ? 8 : 12); fx.done(); buzz('win');
}

// ---------- the Teamwork version (rules in team.js) ----------
const G = makeTeam({ on: teamNews }), shift = () => S.t - G.T.t; // the two clocks run side by side
function teamNews(what, fire, ids) {
  const tell = (k) => { for (const id of ids) for (const [n, p] of phones) if (p.role === 'fire' && walkerId(p) === id) sendTo(n, 'H ' + k); };
  if (what === 'joined') { tell('two'); fx.joined(); }
  if (what === 'out') { for (const id of ids) helped(id === 'truck' ? [...phones.values()].find((p) => p.role === 'water')?.color ?? -1 : /^c\d$/.test(id) ? +id[1] : -1); world.puff(fire.c, fire.f, S.t); S.folk.push({ id: 'n' + fire.id, who: S.who++, c: fire.c, f: fire.f, since: S.t + 0.5, until: S.t + 4.6 }); world.bloom(fire.c, fire.f); fx.out(G.T.out % 5, fire.n > 1); tell('out'); drawFires(); }
  if (what === 'done') done();
}
function teamStep(dt) {
  G.T.truck.person = has('water') || S.t - S.truckAt < 22; if (S.mode !== 'play' && S.mode !== 'done' && !S.leaving) return; G.step(dt);
  const k = G.T.truck, y = floorY(k.f) - S.aimY; S.aimY = Math.abs(y) < dt * 5 ? floorY(k.f) : S.aimY + Math.sign(y) * dt * 5; S.folk = S.folk.filter((p) => S.t < p.until);
  for (const p of away) if (S.t > p.until) { away.delete(p); syncCrew(); }
}
const walkerId = (p) => 'c' + p.color, away = new Set(), held = () => new Set([...phones.values()].map((p) => p.color).concat(G.T.crew.filter((w) => !w.gone).map((w) => w.color))), spare = () => { const used = held(); return Math.max(0, WHO.colors.findIndex((c, i) => !used.has(i))); };
/** The firefighter moved by this device's own keys or pads, or by the TV's remote. */
function local(id) { return G.T.crew.find((w) => w.id === id && !w.gone) || G.join(id, { color: spare(), name: id === 'remote' ? 'Remote' : 'You' }); }
/** Every firefighter's phone has one walker in its color. A phone that drops out keeps its walker for 10 seconds. */
function syncCrew() {
  if (!team()) return; const want = new Map([...phones.values()].filter((p) => p.role === 'fire' && p.color >= 0).map((p) => [walkerId(p), p]));
  for (const w of [...G.T.crew]) if (w.id[0] === 'c' && !w.gone && !want.has(w.id) && ![...away].some((a) => a.id === w.id)) G.leave(w.id); else if (/^(key|remote)$/.test(w.id) && want.has('c' + w.color)) w.color = spare();
  for (const [id, p] of want) { for (const a of away) if (a.id === id) away.delete(a); const w = G.T.crew.find((q) => q.id === id); if (!w || w.gone || w.name !== p.name) G.join(id, { color: p.color, name: p.name }); }
}
/** After the last street the crew lines up on both sides of the truck and makes an arch of water over it, like real crews do. */
const saluting = () => team() && S.mode === 'done' && last() && S.t > S.cheer + 1, arch = () => (saluting() ? Math.max(0, Math.min(1, S.t - S.cheer - 4, S.cheer + 16 - S.t)) : 0);
function salute() {
  const all = [...G.T.crew].filter((w) => !w.gone).sort((a, b) => a.x - b.x || (a.id < b.id ? -1 : 1)), half = Math.ceil(all.length / 2);
  return all.map((w, i) => { const side = i < half ? -1 : 1, j = side < 0 ? half - 1 - i : i - half; return { ...w, color: w.bot ? -1 : w.color, name: w.name || '?', off: side * (3 + j) - colX(w.x), z: 3.7 + (j % 2) * 0.6, moving: false, hold: false, ready: false, glad: S.t > S.cheer + 16, high: false, hit: null, flow: arch(), salute: -side }; });
}
/** Side by side in front of a house: four in a row, more in a second row. */
function places() {
  if (saluting()) return salute();
  const by = {}; for (const w of G.T.crew) (by[Math.round(w.to)] ||= []).push(w);
  return Object.values(by).flatMap((all) => all.map((w, i) => { const two = all.length > 4, row = two ? i % 2 : 0, inRow = two ? Math.ceil((all.length - row) / 2) : all.length, j = two ? (i - row) / 2 : i, off = (j - (inRow - 1) / 2) * 0.95; return { ...w, color: w.bot ? -1 : w.color, name: w.name || '?', off, z: (S.mode === 'play' ? 5.15 : 4.6) + row * 0.8, glad: !!G.T.done, ready: !w.moving && !!G.at(Math.round(w.x)), nth: Math.sign(off), high: two && !row, hit: w.flow > 0 ? w.on : null }; }));
}
/** What is new on a street, shown while it opens. */
const OPENS = { one: ['Small fires first', 'Now with an upstairs', 'Big fires: 2 sprays', 'More big fires', 'A giant fire comes last'], team: ['Small fires first', 'Big fires: 2 hoses', 'Fires on top of fires', 'Big fires in pairs', 'A giant fire comes last'] };
const remoteOnly = () => TV && team() && !phones.size && !G.T.crew.some((w) => w.id === 'remote' && !w.gone);
const opening = () => (S.mode !== 'play' ? '' : remoteOnly() && !S.lv && S.t - S.openAt < 7 ? 'OK sprays, arrows walk' : team() ? (G.T.out || S.t - S.openAt > 3.5 ? '' : OPENS.team[S.lv]) : S.coming ? OPENS.one[S.lv] : '');
/** The one line on the TV: what the crew could do now. */
function teamHint() {
  const T = G.T, feet = T.crew.filter((w) => !w.bot && !w.gone), big = G.live().find((f) => f.n > 1 && G.hoses(f) < f.n), first = G.live()[0]; if (S.mode !== 'play' || !first || T.t - first.born < 0.3 && !T.out) return 'Get ready';
  const end = T.goal - T.out === 1; if (!feet.length) return truckReady() ? 'Press for water' : G.spraying() ? 'Water!' : T.truck.early ? 'Water is coming' : T.truck.v ? 'On the way' : 'Get ready'; if (big && (G.hoses(big) || big.n > 2)) return `${end ? 'Last' : 'Big'} fire: ${big.n} hoses`;
  if (feet.some((w) => !w.moving && !w.hold && G.at(Math.round(w.x)))) return 'Hold for water'; return feet.some((w) => w.flow > 0 && w.on) ? 'Water!' : end ? 'One more fire' : 'Walk to a fire';
}
const truckReady = () => S.mode === 'play' && team() && G.ready();
function walkerSays(p) {
  const w = G.T.crew.find((q) => q.id === walkerId(p)); if (S.mode !== 'play' || !w) return 'Get ready'; const f = !w.moving && G.at(Math.round(w.x)); if (!f) return w.moving ? 'Walking' : 'Walk to a fire';
  return !w.hold ? 'Hold for water' : f.n > 1 && G.hoses(f) < f.n ? `Big fire: ${f.n} hoses` : 'Water!';
}

// ---------- words ----------
const flame = (out) => `<svg viewBox="0 0 48 48"><path d="M25 3c2 9 14 14 14 27a15 15 0 0 1-30 0c0-7 4-10 6-15 2 3 3 5 5 6 1-6 1-12 5-18z" fill="${out ? '#fff' : '#e69f00'}" stroke="#26304a" stroke-width="3.500" stroke-linejoin="round"/>${out ? '<path d="M15 29l7 7 12-14" fill="none" stroke="#26304a" stroke-width="5.500" stroke-linecap="round" stroke-linejoin="round"/>' : ''}</svg>`;
function drawFires() {
  if (team()) { $('fires').style.setProperty('--full', (100 * G.T.out) / G.T.goal + '%'); $('fires').innerHTML = flame(false) + `<b>${G.T.out} of ${G.T.goal}</b>`; $('fires').setAttribute('aria-label', `${G.T.out} of ${G.T.goal} fires out`); return; }
  $('fires').style.setProperty('--full', '0%'); const all = S.fires.length + (giantDue() ? 1 : 0), n = S.fires.filter((f) => f.left > 0).length + all - S.fires.length; $('fires').innerHTML = Array.from({ length: all }, (_, i) => flame(i < all - n)).join(''); $('fires').setAttribute('aria-label', `${n} fires left`);
}
let shown = '', fitFor = '', toward = '', cardWas = '', menu = null, hintNow = '', hintAt = 0;
const HINTS = ['Drive to a fire', 'Aim the hose', 'Press for water', 'One more spray', '', 'Get ready', 'Water!', 'Water is coming', 'On the way', 'Aiming the hose'];
const bigSay = (f) => (f.left < f.n ? `${sprays(f)} more sprays` : `${f.n > 2 ? 'Giant' : 'Big'} fire: ${sprays(f)} sprays`);
const chip = (color, name, more = '') => `<span class="chip box ${more}">${color < 0 ? '' : `<i style="background:${WHO.css(color)}"></i>`}${esc(name)}</span>`;
const named = (job) => [...phones.values()].filter((p) => (job === 'water' ? p.role === 'water' : p.role === 'fire' && (p.job === job || p.job === 'both'))).map((p) => p.name);
function words() {
  { const w = team() && S.mode === 'play' && !phones.size && G.T.crew.find((q) => q.id === 'key'), go = w ? G.way(w) : ''; if (go !== toward) { toward = go; for (const [k, v] of [['left', 'l'], ['right', 'r'], ['up', 'h']]) document.querySelector(`#squad [data-k=${k}]`).classList.toggle('go', v === go); } }
  const play = S.mode === 'play', two = team(), now = two ? truckReady() && G.T.truck.person : ready(), on = target(), who = (job, mine) => named(job).slice(0, 2).join(', ') || (mine ? (TV ? 'Player' : 'You') : 'Helper'), d = who('drive', myDrive()), h = who('hose', myHose()), w = named('water')[0] || (botWater() ? 'Water helper' : 'Water');
  // only tell people to do a job that a person has
  let hint = opening() || (two ? teamHint() : HINTS[!play || S.coming ? 5 : spraying() ? 6 : S.early ? 7 : busy() ? 5 : on ? (botWater() ? 5 : on.n < 2 ? 2 : sprays(on) > 1 ? 4 : 3) : here().length && S.x === colX(S.col) ? (myHose() ? 1 : 9) : myDrive() && !here().length ? 0 : 8]);
  if (!hint && on) hint = bigSay(on);
  // with many people the Teamwork line could change very often: it stays at least 2 seconds
  if (two && play && hint !== hintNow && S.t - hintAt < 2) hint = hintNow; if (hint !== hintNow) { hintNow = hint; hintAt = S.t; }
  const crew = two ? G.T.crew.filter((q) => !q.bot && !q.gone).map((q) => q.color + q.name).join() : '', pads = !TV && !phones.size, key = [S.friend, !!host, remoteOnly(), S.game, S.mode, S.lit, loud, now, hint, d, h, w, crew, pads, S.lv, S.early, spraying(), S.t > S.end].join('|'); if (key === shown) return; const fits = fitFor !== S.game + pads; fitFor = S.game + pads; shown = key;
  document.body.classList.toggle('team', two); document.body.classList.toggle('pads', pads);
  $('water').classList.toggle('now', now); $('water').classList.toggle('took', play && (spraying() || S.early)); $('water').querySelector('b').textContent = w; $('hint').textContent = $('tip').textContent = hint;
  $('jDrive').querySelector('small').textContent = d; $('jHose').querySelector('small').textContent = h; $('where').lastElementChild.textContent = `Street ${S.lv + 1} of ${streets().length}`;
  if (two) { const p = [...phones.values()].find((q) => q.role === 'water'); $('crew').innerHTML = chip(p ? p.color : -1, 'Truck: ' + (p ? p.name : G.T.truck.person ? 'Player' : 'Helper'), now ? 'now' : 'truck') + G.T.crew.filter((q) => !q.bot && !q.gone).map((q) => chip(q.color, q.name)).join('') + (remoteOnly() ? chip(-1, 'Arrows: walk') : '') + (TV && (host || flags.has('join')) ? chip(-1, 'Join: ' + roomCode, 'code') : ''); }
  // a taken choice puts the card away at once, so it's clear the press was heard
  const card = S.mode === 'fade' ? cardWas : S.mode, low = two ? $('squad') : $('jobs'); $('squad').hidden = !two; $('jobs').hidden = two; low.style.visibility = card === 'play' ? '' : 'hidden'; low.style.pointerEvents = card === 'play' ? '' : 'none';
  $('top').style.visibility = card === 'title' ? 'hidden' : ''; $('card').hidden = card === 'play' || S.mode === 'fade'; $('card').className = 'box ' + card; cardWas = card; showJoin();
  const title = card === 'title' ? 'Fire Truck Crew' : card === 'pause' ? 'Paused' : last() ? 'All fires out!' : 'Street clear!', rows = card === 'title' ? [PICKS[0][0], PICKS[1][0], SOUNDS[loud]] : card === 'pause' ? PAUSE.map((e) => e[0]) : last() ? ENDS.map((e) => e[0]) : ['Next street'], wait = card === 'done' && S.t <= S.end, next = FRIENDS.find((n) => n > S.stars), stars = card !== 'done' ? '' : S.friend ? 'A new friend<br>rides along!' : !last() ? `${two ? G.T.out : S.fires.length} neighbors safe` : next ? `${S.stars} of ${next} stars<br>to a new friend` : `Crew stars: ${S.stars}`;
  menu = card === 'play' || S.mode === 'fade' ? null : { title, rows, at: S.lit, wait };
  if (menu) $('card').innerHTML = `<div><h1>${title}</h1>${stars && `<p>${stars}</p>`}</div><div id="picks">` + rows.map((r, i) => `<button class="pick${i === S.lit && !wait ? ' on' : ''}" data-i="${i}">${r}</button>`).join('') + '</div>';
  if (fits) fit();
}

// ---------- sound: everything swells in, nothing starts suddenly, no siren ----------
// The recordings and the music are made with ElevenLabs (see CREDITS.txt); the soft notes are made here, in the music's key.
// Each loop has a little extra at both ends, so it goes round without a gap whatever a browser adds to the start of an MP3.
const SOUND = { water: './sound/water.mp3', engine: './sound/engine.mp3', fire: './sound/fire.mp3', music: './sound/music.mp3', steam: './sound/steam.mp3', yay: './sound/yay.mp3', crowd: './sound/crowd.mp3' }, EDGE = 0.1;
const SOUNDS = ['Sound: off', 'Sound: no music', 'Sound: on'], VOLUME = 0.9, MUSIC = 0.3; // what the title's third choice goes through
let ac, master, tunes, loud = { 0: 0, 1: 1 }[store('sound')] ?? 2; const loops = {}, clips = {};
const bytes = async (url) => (url.startsWith('data:') ? Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0)).buffer : (await fetch(url)).arrayBuffer());
/** The sounds load after the first press, one at a time. One that can't load stays silent. */
async function loadSounds() {
  for (const [name, url] of Object.entries(SOUND)) try {
    const buffer = await ac.decodeAudioData(await bytes(url)); if (!/^(water|engine|fire|music)$/.test(name)) { clips[name] = buffer; continue; }
    const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = buffer; src.loop = true; src.loopStart = EDGE; src.loopEnd = buffer.duration - EDGE; g.gain.value = 0; src.connect(g).connect(name === 'music' ? tunes : master); src.start(0, EDGE); loops[name] = { src, g };
    if (name === 'music') g.gain.linearRampToValueAtTime(1, ac.currentTime + 3);
  } catch (e) { /* silent */ }
}
function wake() { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); tunes = ac.createGain(); master.gain.value = loud ? VOLUME : 0; tunes.gain.value = loud > 1 ? MUSIC : 0; tunes.connect(master); master.connect(ac.destination); loadSounds(); }
  if (ac.state === 'suspended' && !document.hidden) ac.resume().catch(() => {}); } catch (e) { ac = null; } }
function nextSound() { loud = (loud + 2) % 3; store('sound', loud); if (!ac) return; master.gain.setTargetAtTime(loud ? VOLUME : 0, ac.currentTime, 0.05); tunes.gain.setTargetAtTime(loud > 1 ? MUSIC : 0, ac.currentTime, 0.2); }
// no music from a page nobody is looking at
document.addEventListener('visibilitychange', () => { if (ac) (document.hidden ? ac.suspend() : ac.resume()).catch(() => {}); });
const level = (name, v, slow = 0.12) => loops[name]?.g.gain.setTargetAtTime(v, ac.currentTime, slow);
function clip(name, vol, at = 0, rate = 1) { if (!clips[name] || ac.state !== 'running') return; const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + at; s.buffer = clips[name]; s.playbackRate.value = rate; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.15); s.connect(g).connect(master); s.start(t); }
function note(f, at = 0, len = 0.35, vol = 0.2, type = 'triangle') { if (!ac || ac.state !== 'running') return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(master); o.start(t); o.stop(t + len + 0.05); }
const tune = (a, gap, len, vol) => a.forEach((f, i) => note(f, i * gap, len, vol));
const fx = { joined: () => tune([587, 784], 0.15, 0.9, 0.12), ready: () => note(659, 0, 1.1, 0.16, 'sine'), bloom: () => tune([784, 880], 0.25, 0.8, 0.1), done: () => { tune([392, 494, 587, 784], 0.4, 1.3, 0.18); clip('crowd', last() ? 0.8 : 0.5, 0.4); },
  /** A fire goes out: steam, two rising notes, and a neighbor's "yay" when it was a big one or the crew is small enough not to hear it all the time. */
  out: (k, yay) => { clip('steam', 0.5); tune([[392, 494], [440, 523], [494, 587], [523, 659], [587, 740]][Math.min(4, k)], 0.3, 1, 0.15); if (yay) clip('yay', 0.4, 0.7, 0.9 + 0.05 * (k % 5)); } };

// ---------- one frame ----------
const SIZE = [0, 1, 1.4, 1.75];
/** The loops follow the game: water flowing 0 to 1, the truck's speed 0 to 1, fires burning. */
const hum = (water, speed, fires) => { if (!ac) return; const on = S.mode === 'title' || S.mode === 'pause' ? 0 : 1; level('water', water * 0.5 * on); level('engine', speed * 0.4 * on, 0.25); level('fire', (fires ? 0.12 + 0.03 * Math.min(4, fires) : 0) * on, 0.5); };
function draw() {
  words(); const t = S.t, away = S.cheer || 0;
  if (team()) {
    const T = G.T, k = T.truck, dt = shift(), flow = k.spray < SPRAY ? Math.min(1, k.spray / 0.5, (SPRAY - k.spray) / 0.5) : 0, p = [...phones.values()].find((q) => q.role === 'water'), x = colX(k.x);
    world.draw({ t, truck: { x, z: 3.1, flow, seen: k.spray, to: [x, S.aimY], cheer: away, friends: friends(), tag: p && p.color >= 0 ? p : null }, walkers: places(), folk: S.folk,
      fires: T.fires.map((f) => ({ id: f.id, c: f.c, f: f.f, fresh: t - (f.born + dt) < 1, size: f.left > 0 ? SIZE[f.giant ? 3 : f.n] * (0.45 + 0.55 * f.left) * Math.min(1, t - (f.born + dt)) : 0, drops: f.n, full: f.left > 0 ? G.hoses(f) : 0 })) });
    hum(Math.min(1, flow + arch() * 0.5 + T.crew.reduce((s, w) => s + w.flow, 0) * 0.4), k.v || k.leaving ? 1 : 0, G.live().length); return;
  }
  // the ring steps aside while the truck drives, and once somebody is waving from that window
  const mark = S.mode === 'play' && S.x === colX(S.col) && !S.fires.some((f) => f.c === S.col && f.f === S.aim && !f.left) ? (world.hasBed(S.col, S.aim) ? 0.3 : 1) : 0;
  world.draw({ t, truck: { x: S.x, z: 3.4, flow: S.flow, seen: S.spray, to: [S.x, S.aimY], cheer: away, friends: friends() }, ring: [S.x, S.aimY, mark], badge: [S.x, S.aimY, ready() ? 1 : 0],
    fires: S.fires.map((f) => ({ id: f.i, c: f.c, f: f.f, drops: 0, fresh: t - f.born < 1, size: (f.left > 1 ? 1 + 0.4 * (f.left - 1) : f.left) * (f.born ? Math.min(1, t - f.born) : 1) })), folk: S.fires.filter((f) => f.seen).map((f) => ({ id: 'w' + f.i, who: S.plays * 5 + S.lv * 4 + f.i, c: f.c, f: f.f, since: f.seen + 0.2, until: away && last() ? away + 0.6 : 0, again: away ? away + 0.2 * f.i : 0 })) });
  hum(S.flow, Math.min(1, Math.abs(S.v) / 3.5), S.fires.filter((f) => f.left > 0).length);
}
/** The street fills what the words leave free. On the title that is above the card, until the screen has faded. On the TV the card at the end must fit below it too,
 * and a crew of five or more is drawn a little smaller: bigger people walking past in a line make a spot flicker (tools/fire-flash.mjs). */
const fit = () => { const top = (id) => $(id).getBoundingClientRect().top; if (cardWas === 'title') { if (S.mode === 'title' || !fitted) world.fit(top('card'), top('where'), 4.3); fitted = true; } else world.fit(Math.min(top(team() ? 'squad' : 'jobs'), innerHeight * (!TV ? 1 : team() && G.T.crew.filter((w) => !w.gone).length > 4 ? 0.68 : 0.75)), $('fires').getBoundingClientRect().bottom * 0.75, team() ? 6.1 : 4.3); };
let fitted = false;
addEventListener('resize', fit); document.fonts?.ready.then(() => { world.fonts(); if ($('fires').innerHTML) fit(); });

// ---------- buttons, keys, touch ----------
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
const mark = (k, on) => { for (const b of document.querySelectorAll(`[data-k=${k}]`)) b.classList.toggle('down', on); }, key = (e) => KEYS[e.key] || KEYS[e.key.toLowerCase()], one = (e) => e.key === ' ' || e.key === 'Enter';
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; const k = key(e); if (k || one(e)) e.preventDefault(); if (e.repeat) return; if (e.key === 'Escape') { ftBack(); return; } if (k) { wake(); arrow(k, true); mark(k, true); } else if (one(e)) press(); });
addEventListener('keyup', (e) => { const k = key(e); if (k) { arrow(k, false); mark(k, false); } if (one(e)) e.preventDefault(); });
const letGo = () => { for (const w of G.T.crew) if (w.id === 'key') { w.dir = 0; w.hold = false; } }; addEventListener('blur', letGo);
for (const b of document.querySelectorAll('[data-k]')) { const k = b.dataset.k; let on = false; b.addEventListener('pointerdown', (e) => { e.preventDefault(); wake(); on = true; arrow(k, true); mark(k, true); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => { if (on) arrow(k, false); on = false; mark(k, false); }); }
// a click or a tap anywhere else is the one button, so aim doesn't matter
addEventListener('pointerdown', (e) => { if (e.target.closest('.job')) return; e.preventDefault(); window.focus(); if (e.target.closest('#where') && S.mode === 'play') { ftBack(); return; } const p = e.target.closest('.pick'); press(p ? +p.dataset.i : undefined, 'tap'); });
addEventListener('contextmenu', (e) => e.preventDefault());

// the TV app: its remote plays beside the phones. One button: the arrows drive and aim, OK is the water. Teamwork: the arrows walk, and from then on OK is that
// firefighter's water, for as long as it is held; before any arrow it is the truck's one button.
window.onRemoteKey = (player, k, down) => { const ok = k === 'Enter' || k === ' ' || k === 'OK', walks = team() && S.mode === 'play' && G.T.crew.some((w) => w.id === 'remote' && !w.gone); if (KEYS[k]) arrow(KEYS[k], !!down, 'remote'); else if (ok && walks) hold(!!down, 'remote'); else if (ok && down) press(); };
/** Back: from a street to the pause card, from there or an end card to the title. False on the title, so the app can close. */
window.ftBack = () => { if (S.mode === 'title') return false; if (S.mode === 'play') pause(); else if (S.mode !== 'fade') { S.mode = 'play'; go('title', 0); } else Object.assign(S.then, { mode: 'title', lv: 0 }); return true; };

// ---------- phones as controllers (link.js, the party kit) ----------
// Phone to TV:  C 0-8 my color   N <name, 10 at most>   R water|fire my role   J other job please (Drive or Hose)   G the one button   M <row> a tap on its copy of the menu   P t ping (link.js echoes)
//               one-button version: D l|r|u|d one move      Teamwork: L -1|0|1 the arrow I hold   W 1|0 my water
// TV to phone:  JSON (see tellPhones) when it changes, and 'H on|out|two|win' to buzz. A one-button phone never buzzes: it may rest on somebody's hand.
const LINK_V = 4, phones = new Map(), fakes = new Set(); let host = null, fakeHook = null;
const HOME = /\.github\.io$|^localhost$|^127\./.test(location.hostname) || !!window.hhApp, SITE = HOME && /^https?:$/.test(location.protocol) && !/\.invalid$|appassets/.test(location.hostname) ? new URL('.', location.href).href : 'https://technickal1.github.io/house-horde/fire-truck-crew/';
const random = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join(''), roomCode = String(1000 + (crypto.getRandomValues(new Uint16Array(1))[0] % 9000));
const secret = (() => { try { let v = localStorage.getItem('ft-secret2'); if (!v) localStorage.setItem('ft-secret2', v = random(20)); return v; } catch (e) { return random(20); } })();
const JOB = { drive: 'lr', hose: 'ud', both: 'lrud' }, has = (kind) => [...phones.values()].some((p) => p.role === kind || (p.role === 'fire' && (p.job === kind || (p.job === 'both' && /^(drive|hose)$/.test(kind)))));
function sendTo(n, t) { const p = phones.get(n); if (!p || (t[0] === 'H' && p.role !== 'fire')) return; if (fakes.has(n)) { if (fakeHook) fakeHook(n, t); } else if (host) host.send(n, t); }
function buzz(k) { for (const n of phones.keys()) sendTo(n, 'H ' + k); }
function sayFor(p) {
  if (S.mode !== 'play') return 'Get ready'; if (team()) return p.role === 'water' ? (truckReady() ? 'Press for water' : G.spraying() ? 'Spraying' : G.T.truck.early ? 'Water is coming' : G.T.truck.v ? 'On the way' : 'Get ready') : walkerSays(p); const on = target(), h = here().length, there = S.x === colX(S.col);
  if (p.role === 'water') return ready() ? (on.n < 2 ? 'Press for water' : sprays(on) > 1 ? bigSay(on) : 'One more spray') : spraying() ? 'Spraying' : S.early ? 'Water is coming' : S.x !== colX(S.col) ? 'On the way' : 'Get ready';
  if (spraying()) return on ? 'Water!' : p.job === 'hose' ? 'Aim at a fire' : 'Move to a fire'; if (on) return 'Wait for the water'; if (p.job === 'hose') return h && there ? 'Aim at the fire' : 'Wait for the truck'; if (h) return p.job === 'both' && there ? 'Aim at the fire' : there ? 'Wait for the hose' : 'On the way'; return 'Drive to a fire';
}
let toldAt = 0;
function tellPhones() {
  if (!phones.size || S.t - toldAt < 0.1) return; toldAt = S.t; const inGame = S.mode !== 'title' && S.game;
  for (const [n, p] of phones) {
    const water = p.role === 'water', t = JSON.stringify({ v: LINK_V, game: inGame || '', role: p.role, job: p.job, color: p.color, name: p.name, used: [...phones].filter(([m, q]) => m !== n && q.color >= 0).map(([, q]) => q.color), taken: !water && has('water'), swap: S.game === 'one' && p.job !== 'both', menu, mine: mine(p), go: S.mode === 'play' && team() && !water ? G.way(G.T.crew.find((w) => w.id === walkerId(p)) || { gone: 1 }) : '', say: sayFor(p), now: water && (team() ? truckReady() : ready()), took: water && S.mode === 'play' && (team() ? G.spraying() || G.T.truck.early : spraying() || S.early), can: team() ? 'lrud' : live() });
    if (t !== p.told) { p.told = t; sendTo(n, t); }
  }
}
/** Drive and Hose go round the firefighters' phones: one phone has both, two have one each, more share. */
function jobs() {
  const all = [...phones.values()].filter((p) => p.role === 'fire'); for (const p of phones.values()) if (p.role !== 'fire') p.job = null; if (all.length === 1) all[0].job = 'both';
  if (all.length > 1) for (const p of all) { const n = (j) => all.filter((q) => q !== p && q.job === j).length; if (p.job !== 'drive' && p.job !== 'hose') p.job = n('drive') > n('hose') ? 'hose' : 'drive'; } for (const [a, b] of [['drive', 'hose'], ['hose', 'drive']]) if (all.length > 1 && !all.some((p) => p.job === a)) all.filter((p) => p.job === b).pop().job = a;
}
/** After any change among the phones. A job nobody holds any more goes straight back to the helper. */
function changed() { const was = [has('drive'), has('hose')]; jobs(); if (!has('drive')) S.driveMine = 0; else if (!was[0]) S.driveMine = 15; if (!has('hose')) S.hoseMine = 0; else if (!was[1]) S.hoseMine = 15; if (S.mode === 'title' && !S.moved && phones.size > 1) S.lit = 0; syncCrew(); showJoin(); shown += '~'; }
const phoneLink = {
  open: (n) => { phones.set(n, { role: null, job: null, color: -1, name: '' }); changed(); },
  gone: (n) => { const p = phones.get(n); if (!p) return; phones.delete(n); if (team() && p.role === 'fire') { const id = walkerId(p); G.walk(id, 0); G.water(id, false); away.add({ id, until: S.t + 10 }); } changed(); },
  heard: (n, t) => {
    const p = phones.get(n); if (!p || typeof t !== 'string' || t.length > 40) return; let m; if (S.mode !== 'title') wake();
    if ((m = /^C ([0-8])$/.exec(t))) { p.told = ''; const c = +m[1]; if ([...phones.values()].some((q) => q !== p && q.color === c)) return; if (team() && p.role === 'fire') { const w = G.T.crew.find((q) => q.id === walkerId(p) && !q.gone); if (w && !G.T.crew.some((q) => q !== w && q.id === 'c' + c)) { w.id = 'c' + c; w.color = c; } } if (helps.has(p.color)) { helps.set(c, helps.get(p.color)); helps.delete(p.color); } p.color = c; if (!p.named) p.name = WHO.names[c]; changed(); return; }
    if ((m = /^N (.{0,24})$/u.exec(t))) { const name = m[1].trim(); p.told = ''; p.named = WHO.okName(name); if (p.named) p.name = name; else p.name = WHO.names[p.color] || ''; changed(); return; }
    if (p.color < 0) return;
    if ((m = /^R (water|fire)$/.exec(t))) { p.told = ''; if (m[1] === 'water' && p.role !== 'water' && has('water')) return; p.role = m[1]; changed(); return; }
    if (t === 'J' && p.role === 'fire' && S.game === 'one' && JOB[p.job] && p.job !== 'both') { p.job = p.job === 'drive' ? 'hose' : 'drive'; const rest = [...phones.values()].filter((q) => q !== p && q.role === 'fire'), left = p.job === 'drive' ? 'hose' : 'drive'; if (!rest.some((q) => q.job === left)) rest[rest.length - 1].job = left; p.told = ''; changed(); return; }
    if ((m = /^D ([lrud])$/.exec(t))) { if (p.role === 'fire' && !team() && JOB[p.job].includes(m[1])) { S.mover = n; (/[lr]/.test(m[1]) ? steer : aim)(/[ru]/.test(m[1]) ? 1 : -1); } return; }
    if ((m = /^L (-1|0|1)$/.exec(t))) { if (p.role === 'fire' && team() && S.mode === 'play') G.walk(walkerId(p), +m[1]); return; }
    if ((m = /^W ([01])$/.exec(t))) { if (p.role === 'fire' && team() && S.mode === 'play') G.water(walkerId(p), m[1] === '1'); return; }
    if (t === 'G') { if (p.role === 'water') press(undefined, 'phone'); return; }
    if ((m = /^M (\d)$/.exec(t)) && menu && menu.rows[+m[1]] && p.role === 'fire') press(+m[1], 'phone');
  },
};
// (the web version pairs phones over the internet, so with none there is nothing to join; the store apps don't need it)
addEventListener('online', () => showJoin()); addEventListener('offline', () => showJoin());
function showJoin() {
  const el = $('join'); $('party').hidden = cardWas !== 'title'; el.hidden = !(host || flags.has('join')) || cardWas !== 'title' || (!navigator.onLine && !window.thsApp && !phones.size); if (el.hidden) return; $('joinCode').textContent = roomCode;
  if (window.hhQr && !el.dataset.code) { const q = hhQr(SITE + 'controller.html#' + (window.hhTicket || roomCode)), g = $('joinQr'); g.setAttribute('viewBox', `0 0 ${q.s} ${q.s}`); g.firstElementChild.setAttribute('d', q.d); el.dataset.code = roomCode; }
  const on = [...phones.values()].filter((p) => p.role); $('joinWho').textContent = on.length ? `${on.length} playing` : phones.size ? 'Pick a color' : 'Scan or type'; $('party').innerHTML = on.map((p) => chip(p.color, p.name)).join('');
}
if (HOME && window.hhHost && window.RTCPeerConnection && crypto.subtle && !flags.has('still') && !TOUCH) hhHost({ code: roomCode, secret, name: 'Fire Truck Crew', address: () => { try { const a = window.hhApp; return a && a.address ? String(a.address()) : ''; } catch (e) { return ''; } }, ...phoneLink }).then((h) => { host = h; showJoin(); }).catch(() => {});
if (HOME && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

// ---------- go ----------
function boot(d) {
  S.lit = firstPick(); if (d?.play && d.game === 'one' && STREETS[d.lv]) { S.plays = d.plays; S.mode = 'play'; const f = d.fires.map(([c, f, n, left]) => [c, f, n, Math.ceil(left)]); setStreet(d.lv, f.some((q) => q[3]) ? f : undefined); } else setStreet(0);
  let last = performance.now(); const held = flags.has('still'); let fpsN = 0, fpsT = 0;
  const loop = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; step(dt); draw(); tellPhones(); if (flags.has('fps') && ((fpsN++, (fpsT += dt) > 2))) { $('fps').hidden = false; $('fps').textContent = (fpsN / fpsT).toFixed(1); fpsN = fpsT = 0; } requestAnimationFrame(loop); }; if (!held) requestAnimationFrame(loop);
  window.ftDebug = { phones: { map: phones, open: (n) => { fakes.add(n); phoneLink.open(n); }, say: phoneLink.heard, gone: phoneLink.gone, set hook(f) { fakeHook = f; }, tell: () => { toldAt = -9; tellPhones(); } }, S, G, step, draw, press, arrow, hold, here, target, ready, truckReady, arching: () => arch() > 0.5, fit, STREETS, TEAM, info: world.info, shown: world.shown, sound: () => ({ ac, master, tunes, loops, clips }) };
}
window.claude?.hot?.snapshot(() => ({ game: S.game, lv: S.lv, play: S.mode === 'play', plays: S.plays, fires: S.fires.map((f) => [f.c, f.f, f.n, f.left]) }));
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data);
