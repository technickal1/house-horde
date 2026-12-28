// Fire Truck Crew, the Teamwork version: rules only, no drawing, so tools/fire-sim.mjs can play thousands of streets.
// Everybody on foot has a hose. Walk to a house, hold for water, and the lowest fire there goes out. A fire needs as many
// hoses at once as it has drops drawn on it. The truck is one more hose: it drives itself to where it is missed, and one
// press is one spray, so somebody with a single button has a full job. Nobody can lose and nothing runs out.
// Places along the street are in houses: 0 to 4, and halves are in between.
export const COLS = 5, WALK = 1, DRIVE = 1.03, SPRAY = 3, REST = 0.8, SLIP = 1, PER = 6;
/** Seconds of water with just enough hoses, by the number of drops. Every hose more makes it quicker, up to twice as quick. */
export const NEED = [0, 2, 2, 3];
/** A fire waits with its last bit for somebody who is one step away, so nobody walks there for nothing. For a moment only. */
const KEEP = 0.15, WAITS = 1.5;
// fires burning at once and how many of those are big, by the number of people on foot
const AT_ONCE = [[2, 1], [2, 1], [3, 1], [4, 1], [5, 2], [6, 2], [7, 2]];
export const TEAM = [
  { floors: 2, big: false }, { floors: 2, big: true }, { floors: 3, big: true, stack: true }, { floors: 3, big: true, pairs: true }, { floors: 3, big: true, giant: true },
];

export function makeTeam({ random = Math.random, on = () => {} } = {}) {
  const T = { lv: 0, t: 0, goal: 0, out: 0, done: 0, fires: [], crew: [], truck: { x: -2, to: 0, f: 0, spray: 99, early: false, last: -9, person: false, ready: 0, hit: null }, next: 0, serial: 0 };
  const pick = (a) => a[Math.floor(random() * a.length)], near = (v, w) => Math.abs(v - w) < 0.02;
  const people = () => T.crew.filter((w) => !w.bot && !w.gone && T.t - w.used < 30), feet = () => Math.max(1, T.crew.filter((w) => !w.gone && (w.bot || T.t - w.used < 30)).length);
  const burning = () => T.fires.filter((f) => f.left > 0), at = (c) => burning().filter((f) => f.c === c && T.t > f.born + 0.6).sort((a, b) => a.f - b.f)[0];
  const spraying = () => T.truck.spray < SPRAY, busy = () => T.truck.spray < SPRAY + REST;
  const wet = (w) => w.flow >= 1 && w.on, hoses = (f) => T.crew.filter((w) => w.on === f && w.flow > 0).length + (spraying() && T.truck.hit === f ? 1 : 0);

  function light(n, giant = false) {
    const g = TEAM[T.lv], taken = new Set(T.fires.filter((f) => f.left > 0 || T.t - f.gone < 4.6).map((f) => f.c + ',' + f.f)), all = []; for (let c = 0; c < COLS; c++) for (let f = 0; f < g.floors; f++) if (!taken.has(c + ',' + f)) all.push([c, f]);
    if (!all.length) return false; const live = burning(), count = (c) => live.filter((f) => f.c === c).length, big = live.filter((f) => f.n > 1);
    // spread along the street; "stack" likes a house that is already burning, "pairs" puts big fires next door to each other
    const score = ([c]) => random() * 0.8 + (g.stack && n === 1 ? -count(c) * 0.5 : count(c)) + (g.pairs && n > 1 && big.length ? Math.abs(Math.abs(big[0].c - c) - 1) : 0) + (n > 1 ? count(c) * 0.5 : 0);
    const [c, f] = all.map((p) => [score(p), p]).sort((a, b) => a[0] - b[0])[0][1]; T.fires.push({ id: ++T.serial, c, f, n, giant, left: 1, born: T.t, gone: 0, alone: 0 }); return true;
  }
  /** Keeps the street as busy as the crew is large, and never more fires than the street still has to give. */
  function stoke() {
    const g = TEAM[T.lv], live = burning(), n = feet(), [want, bigs] = AT_ONCE[Math.min(6, n)], room = T.goal - T.out - live.length; if (room <= 0 || live.length >= want) return;
    if (T.t < T.next) return; T.next = T.t + (T.out ? 0.5 : 0.15);
    if (g.giant && room === 1 && T.out + live.length === T.goal - 1) { if (live.length) return; light(n >= 2 ? 3 : 2, true); return; }
    const bigNow = live.filter((f) => f.n > 1).length, small = live.length - bigNow; light(g.big && bigNow < bigs && (small > 0 || want < 2) ? 2 : 1);
  }
  const api = {
    T, at, hoses, way, ready: () => !busy() && !T.truck.early && T.truck.ready > 0 && !T.done, spraying, live: burning, feet,
    start(lv) { T.lv = lv; T.out = T.done = 0; T.fires = []; T.next = T.t + 0.6; Object.assign(T.truck, { x: -2.2, to: 0, f: 0, spray: 99, early: false, leaving: false, ready: 0, hit: null }); T.crew = T.crew.filter((w) => !w.bot && !w.gone); T.crew.forEach((w, i) => { w.x = w.to = i % COLS; /* already spread out: a crowd walking in past the same wall makes it flicker */ w.dir = 0; w.hold = false; w.used = Math.max(w.used, T.t - 10); }); helper(); T.goal = PER * (1 + Math.min(6, feet())); T.crew.forEach((w) => { w.fresh = true; }); },
    join(id, more = {}) { let w = T.crew.find((q) => q.id === id); if (w) { if (w.gone) { w.gone = 0; w.to = Math.min(COLS - 1, Math.max(0, Math.round(w.x))); } w.used = T.t; return Object.assign(w, more); } w = { id, x: -1.2, to: 0, dir: 0, hold: false, flow: 0, on: null, face: 1, used: T.t, gone: 0, bot: false, wait: 0, fresh: true, ...more }; T.crew.push(w); return w; },
    leave(id) { const w = T.crew.find((q) => q.id === id); if (w && !w.gone) { w.gone = T.t; w.dir = 0; w.hold = false; w.to = w.x < 2 ? -2 : 6; } },
    /** dir: -1, 0 or 1, for as long as the arrow is held. A short tap still walks one whole house. */
    walk(id, dir) { const w = T.crew.find((q) => q.id === id); if (!w || w.gone) return; w.used = T.t; w.fresh = false; const c = Math.min(COLS - 1, Math.max(0, w.x)); if (dir) w.to = Math.min(COLS - 1, Math.max(0, dir > 0 ? Math.floor(c + 0.02) + 1 : Math.ceil(c - 0.02) - 1)); w.dir = dir; },
    water(id, hold) { const w = T.crew.find((q) => q.id === id); if (!w || w.gone) return; w.used = T.t; w.fresh = false; w.hold = hold; if (hold) w.min = T.t + 0.5; },
    /** The truck's one button. A second press within a second is a slip; an early press waits for the truck. */
    press() { const k = T.truck; if (T.done || T.t - k.last < SLIP || spraying() || k.early) return false; k.last = T.t; k.early = true; k.since = T.t; k.used = T.t; return true; },
    step,
  };
  // A helper on foot comes when nobody on foot is playing: somebody alone on the truck, or everybody else has put the phone down.
  // It also comes for a big fire that has gone 15 seconds without its other hose, and goes home when it isn't needed.
  function helper() {
    const busy = T.crew.some((w) => !w.bot && !w.gone && T.t - w.used < 20), bot = T.crew.find((w) => w.bot && !w.gone), stuck = burning().some((f) => f.alone > 15);
    if (!bot && (!busy || stuck) && !T.crew.some((w) => w.bot)) api.join('helper', { bot: true, fresh: false }); else if (bot && busy && !stuck && !bot.hold) { bot.gone = T.t; bot.to = bot.x < 2 ? -2 : 6; }
  }
  /** What somebody on foot could do that helps most: 'h' water right here, 'l' or 'r' walk that way, or '' nothing new. */
  function way(w) {
    if (T.done || w.gone) return ''; if (w.moving) return w.way || ''; const c = Math.round(w.x), here = at(c), short = (f) => f.n > 1 && hoses(f) > 0 && hoses(f) < f.n; if (here && (w.hold || here.n === 1 || short(here) || !burning().some(short))) return (w.way = w.hold ? '' : 'h');
    const cost = (f) => Math.abs(f.c - c) - (short(f) ? 6 : 0) + T.crew.filter((q) => q !== w && !q.gone && Math.round(q.to) === f.c).length * (f.n > 1 ? 0.2 : 2), f = burning().filter((q) => q.c !== c).sort((a, b) => cost(a) - cost(b) || a.id - b.id)[0];
    return (w.way = f ? (f.c < c ? 'l' : 'r') : here ? 'h' : '');
  }
  /** Where the truck is wanted: first a fire with too few hoses on it, oldest first; then the nearest one nobody is at. */
  function wanted() {
    const live = burning().filter((f) => T.t > f.born + 0.3), k = T.truck, short = live.filter((f) => f.n > 1 && hoses(f) > 0 && hoses(f) < f.n).sort((a, b) => a.since - b.since)[0]; if (short) return short;
    const free = live.filter((f) => !T.crew.some((w) => !w.gone && Math.round(w.to) === f.c)), by = (a, b) => Math.abs(a.c - k.x) - Math.abs(b.c - k.x) || a.f - b.f; return free.filter((f) => f.n === 1).sort(by)[0] || live.filter((f) => f.n === 1).sort(by)[0] || live.sort(by)[0];
  }
  function think(w, dt) { // a helper on foot: one unhurried thing at a time
    if (w.gone) return; const here = near(w.x, w.to) && at(w.to); w.wait -= dt;
    if (here && (here.n === 1 || w.stay === here.id || here.n <= 2)) { w.hold = true; w.stay = here.id; return; } w.hold = false; if (w.wait > 0 || !near(w.x, w.to)) return;
    const go = burning().sort((a, b) => (hoses(b) > 0 && b.n > 1) - (hoses(a) > 0 && a.n > 1) || Math.abs(a.c - w.x) - Math.abs(b.c - w.x))[0]; if (go) { w.to = go.c; w.wait = 1.2; }
  }
  function step(dt) {
    T.t += dt; const k = T.truck;
    for (const w of T.crew) {
      if (w.hold || w.dir) w.used = T.t;
      if (w.bot && !T.done) think(w, dt); if (w.dir && !w.gone && near(w.x, w.to)) w.to = Math.min(COLS - 1, Math.max(0, w.to + w.dir));
      const gap = w.to - w.x, go = WALK * dt * (w.fresh || w.gone ? 1.3 : 1); w.moving = !near(w.x, w.to); if (w.moving) { w.face = Math.sign(gap); w.x = Math.abs(gap) <= go ? w.to : w.x + Math.sign(gap) * go; } else w.x = w.to;
      const run = !w.moving && !w.gone && !T.done && (w.hold || T.t < (w.min || 0)); w.flow = Math.max(0, Math.min(1, w.flow + (run ? dt / 0.3 : -dt / 0.2))); const c = Math.round(w.x), f = run && c >= 0 && c < COLS ? at(c) : null; w.on = f || (w.flow > 0 && !w.moving && w.on && w.on.left <= 0 ? w.on : null); if (f && !(f.since >= 0)) f.since = T.t;
    }
    T.crew = T.crew.filter((w) => !w.gone || T.t - w.gone < 4);
    if (T.done) { // the truck drives away; after the last street it first parks in the middle, for the salute
      k.spray = Math.min(99, k.spray + dt); const gap = T.lv === TEAM.length - 1 && !spraying() ? 2 - k.x : 0; k.v = k.leaving ? 1 : Math.abs(gap) < 0.01 ? 0 : Math.sign(gap); k.x += k.leaving ? DRIVE * dt : Math.sign(gap) * Math.min(Math.abs(gap), DRIVE * dt); return;
    }
    helper(); stoke();
    // the truck
    if (!spraying()) {
      k.hit = null; const f = wanted(); if (f && !(k.early && near(k.x, k.to) && at(k.to))) { if (k.to !== f.c && (!at(k.to) || hoses(f) || !near(k.x, k.to))) k.to = f.c; }
      const gap = k.to - k.x, go = DRIVE * dt; k.v = near(k.x, k.to) ? 0 : Math.sign(gap); k.x = Math.abs(gap) <= go ? k.to : k.x + Math.sign(gap) * go; const mine = near(k.x, k.to) ? (f && f.c === k.to ? f : at(k.to)) : null; if (mine) k.f = mine.f; k.ready = mine && !busy() ? k.ready + dt : 0;
      if (k.early && mine && !busy()) { k.early = false; k.spray = 0; k.hit = mine; k.ready = 0; if (!(mine.since >= 0)) mine.since = T.t; }
      // nobody on the button: a helper works the truck, a little slower than a person would
      else if (!k.person && k.ready > 1.5) { k.early = true; }
    } else k.v = 0;
    k.spray = Math.min(99, k.spray + dt); if (k.hit && k.hit.left <= 0 && spraying()) k.hit = at(k.to) || k.hit;
    // water on fires
    for (const f of burning()) {
      const n = T.crew.filter((w) => w.on === f && wet(w)).length + (k.hit === f && spraying() && k.spray > 0.4 ? 1 : 0); f.hoses = n; if (n && n < f.n) f.alone += dt;
      if (n >= f.n) {
        const was = f.left; f.left -= (dt / NEED[f.giant ? 3 : f.n]) * Math.min(2, n / f.n);
        if (f.left < KEEP && !(f.kept > WAITS) && at(f.c) === f && T.crew.some((w) => w.moving && !w.bot && !w.gone && w.to === f.c && Math.abs(w.x - f.c) < 1.05)) { f.kept = (f.kept || 0) + dt; f.left = Math.min(KEEP, was); }
        if (f.n > 1 && !f.joined) { f.joined = true; on('joined', f, who(f)); } }
      if (f.left <= 0) { f.left = 0; f.gone = T.t; T.out++; on('out', f, who(f)); if (T.out >= T.goal) { T.done = T.t; on('done'); } }
    }
    T.fires = T.fires.filter((f) => f.left > 0 || T.t - f.gone < 5 || T.done);
  }
  const who = (f) => [...T.crew.filter((w) => w.on === f).map((w) => w.id), ...(T.truck.hit === f && spraying() ? ['truck'] : [])];
  return api;
}
