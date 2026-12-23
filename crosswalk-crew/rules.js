// Crosswalk Crew: the rules, with no drawing or sound, so tests and bots can run them too.
//
// One player is the crossing guard and has one button. A press raises the stop sign: cars stop at the line, the crew
// hops across, and after a while the arm gets tired and the sign comes down by itself. Nothing needs a quick press, a
// long hold or a double press. Hoppers can only step into the road while the sign is up, and no car ever touches anyone.
//
// Rows count away from the camera. A street is a few lanes between pavements three rows deep; the far pavement of one
// street is the near pavement of the next.

export const HALF = 5;            // the crossing is columns -HALF..HALF
export const GUARD_X = -(HALF + 1.3);
export const LINE = HALF + 2.3;   // cars stop this far from the middle, clear of the crossing and the guard
export const WORLD = 19;          // traffic runs from -WORLD to WORLD
export const WALK = 3;            // rows of pavement between streets
export const HOP = 0.2;           // seconds a hop takes
export const MAX = 6;             // hoppers
const BRAKE = 3.2, GRACE = 2.5;   // how hard cars brake; seconds from "arm is tired" to the sign being down

export const LEVELS = {
  stroll: { name: 'Stroll', line: 'Drivers wait for everyone', speed: 2.1, par: 2, extra: 0, hearts: 0, ambulance: false },
  journey: { name: 'Journey', line: 'More to find, fewer stops', speed: 2.5, par: 0, extra: 3, hearts: 0, ambulance: true },
  dare: { name: 'Dare', line: 'Three hearts, watch the sign', speed: 2.9, par: 0, extra: 3, hearts: 3, ambulance: true },
};
// A street: its lanes ('island' is a safe strip in the middle), then the neighbours who need the guard too:
// who they are, when they come round the corner (seconds), and which side they start from.
const D = 'ducks', G = 'granny', C = 'class', W = 'dog', near = 'near', far = 'far', island = 'island';
export const WALKS = [
  { id: 'school', name: 'To school', streets: [
    { lanes: [2], who: [[D, 0, near]] },
    { lanes: [2], who: [[G, 0, far], [D, 9, near]] },
    { lanes: [3], who: [[W, 0, near], [G, 11, near]] },
    { lanes: [2, island, 2], who: [[D, 0, far], [W, 12, near]] },
    { lanes: [3], who: [[C, 0, near], [C, 9, near], [G, 18, far]] }] },
  { id: 'park', name: 'To the park', streets: [
    { lanes: [2], who: [[W, 0, near], [D, 8, far]] },
    { lanes: [3], who: [[D, 0, near], [G, 10, far]] },
    { lanes: [2, island, 2], who: [[W, 0, far], [W, 7, near], [D, 16, near]] },
    { lanes: [3], who: [[C, 0, near], [G, 9, near]] },
    { lanes: [4], who: [[D, 0, near], [W, 10, far], [D, 18, far]] }] },
  { id: 'toys', name: 'To the toy shop', streets: [
    { lanes: [3], who: [[G, 0, near], [W, 8, far]] },
    { lanes: [3], who: [[C, 0, far], [D, 11, near]] },
    { lanes: [2, island, 2], who: [[D, 0, near], [G, 9, far], [W, 17, near]] },
    { lanes: [4], who: [[W, 0, near], [C, 10, near]] },
    { lanes: [2, island, 2], who: [[C, 0, near], [D, 9, far], [G, 18, near]] }] },
  { id: 'fair', name: 'To the fair', streets: [
    { lanes: [3], who: [[D, 0, near], [D, 9, far]] },
    { lanes: [2, island, 2], who: [[W, 0, near], [C, 9, far], [G, 18, near]] },
    { lanes: [4], who: [[C, 0, near], [G, 10, far]] },
    { lanes: [4], who: [[D, 0, far], [W, 9, near], [C, 17, near]] },
    { lanes: [2, island, 3], who: [[G, 0, near], [D, 8, near], [C, 16, far]] }] },
];
export const FOLK = { ducks: { n: 4, gap: 0.55, v: 1.3 }, granny: { n: 1, gap: 0, v: 0.95 }, class: { n: 5, gap: 0.6, v: 1.5 }, dog: { n: 2, gap: 0.7, v: 1.6 } };
// Later streets get two more, so the guard always has the next choice coming: stop the cars now, or wait for one more?
for (const w of WALKS) w.streets.forEach((s, i) => { const order = [D, W, G, C]; for (let k = 0; k < (i ? 2 : 1); k++) { const last = s.who[s.who.length - 1]; s.who.push([order[(order.indexOf(last[0]) + 1 + k) % 4], last[1] + 10, last[2] === near ? far : near]); } });
const SIDE = 8.5;                 // neighbours come round the corner this far out
export const ITEMS = ['ball', 'lunch', 'teddy', 'letter', 'hat'];

/** A repeatable random number source, so a walk is the same each time. */
export function seeded(a) {
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const key = (x, r) => x + ',' + r;

export class Walk {
  /** o = { walk, level, hold, rest, seed, crew: [{ id, bot }] } */
  constructor(o) {
    this.walk = WALKS[o.walk || 0]; this.level = LEVELS[o.level || 'stroll'];
    this.hold = o.hold || 12; this.rest = o.rest === undefined ? 2.5 : o.rest;
    this.rnd = seeded((o.seed || 7) * 7919 + (o.walk || 0) * 101 + 1);
    this.ev = []; this.time = 0; this.over = false; this.streets = []; this.kinds = [];
    const row = (kind) => this.kinds.push(kind);
    for (let i = 0; i < WALK; i++) row('walk');
    this.walk.streets.forEach((plan, i) => {
      const base = this.kinds.length;
      for (const p of plan.lanes) { if (typeof p === 'number') for (let k = 0; k < p; k++) row('lane'); else if (p === 'island') row('island'); }
      this.streets.push({ i, base, n: this.kinds.length - base, who: plan.who, stars: null, amb: this.level.ambulance && i % 2 === 0 && i > 0 });
      for (let k = 0; k < WALK; k++) row('walk');
    });
    this.blocked = new Set(); this.trees = [];
    this.crew = [];
    for (const c of o.crew || []) this.join(c.id, c.bot, true);
    for (const s of this.streets) this.furnish(s);
    this.guard = { r: this.streets[0].base - 1 };
    this.at = 0; this.begin();
  }
  get street() { return this.streets[this.at]; }
  kind(r) { return this.kinds[r] || 'walk'; }

  furnish(s) {
    // cones and puddles: at most three in a lane, never in a column the neighbours use
    const cols = [[2, -4, 0, 4, -2], [-2, 4, 0, -4, 2], [4, -2, 2, -4, 0]][Math.floor(this.rnd() * 3)]; s.cols = s.who.map((q, i) => cols[i]); s.things = [];
    const lanes = []; for (let r = s.base; r < s.base + s.n; r++) if (this.kind(r) === 'lane') lanes.push(r);
    for (const r of lanes) {
      const want = Math.min(3, Math.floor(this.rnd() * (1.4 + s.i * 0.5)));
      for (let k = 0; k < want; k++) { const x = Math.floor(this.rnd() * (2 * HALF + 1)) - HALF; if (s.cols.includes(x) || this.blocked.has(key(x, r))) continue; this.blocked.add(key(x, r)); s.things.push({ x, r, kind: this.rnd() < 0.5 ? 'cone' : 'puddle' }); }
    }
    // planters on the middle row of the pavement, so the two curbs are always open
    const mid = s.base + s.n + 1;
    for (let k = 0; k < 2; k++) { const x = Math.floor(this.rnd() * (2 * HALF + 1)) - HALF; if (this.blocked.has(key(x, mid))) continue; this.blocked.add(key(x, mid)); s.things.push({ x, r: mid, kind: 'planter' }); }
    s.lanes = lanes; s.spots = [];
    const n = Math.min(lanes.length * 3, 4 + Math.floor(s.i / 2) + this.level.extra);
    for (let k = 0, guard = 0; k < n && guard < 200; guard++) {
      const r = lanes[k % lanes.length], x = Math.floor(this.rnd() * (2 * HALF + 1)) - HALF;
      if (this.blocked.has(key(x, r)) || s.spots.some((q) => q.x === x && q.r === r) || this.shut(x, r)) continue;
      s.spots.push({ x, r, kind: ITEMS[(k + s.i) % ITEMS.length] }); k++;
    }
  }
  shut(x, r) { return [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => Math.abs(x + a) > HALF || this.blocked.has(key(x + a, r + b))); }

  /** Start (or, in Dare, start again) the street the crew is standing in front of. */
  begin() {
    const s = this.street; this.phase = 'play'; this.t = 0; this.doneT = 0; this.stops = 0; this.hearts = this.level.hearts;
    this.sign = { state: 'ready', t: 0, clear: false, queued: false }; this.idle = 0;
    this.items = s.spots.map((q) => ({ ...q, got: null, safe: false }));
    this.folk = s.who.map(([kind, at, side], i) => { const up = side === 'near', out = i % 2 ? 1 : -1; return { kind, at, up, x: s.cols[i], n: FOLK[kind].n, out, from: up ? s.base - 1 : s.base + s.n, to: up ? s.base + s.n : s.base - 1, state: 'away', d: 0, len: SIDE - s.cols[i] * out }; });
    this.par = Math.ceil(s.who.length / 2) + this.level.par;
    this.amb = s.amb ? { lane: s.lanes[Math.min(1, s.lanes.length - 1)], state: 'coming', t: 0, car: null } : null;
    this.stopped = false;
    if (!s.traffic) s.traffic = this.traffic(s);
    if (this.amb) s.traffic.find((l) => l.r === this.amb.lane).cars.length = 0;
    const next = this.streets[this.at + 1]; if (next && !next.traffic) next.traffic = this.traffic(next);
    this.ev.push({ k: 'street', i: s.i });
  }
  traffic(s) {
    return s.lanes.map((r, i) => {
      const dir = i % 2 ? -1 : 1, cars = [], count = 4 + Math.floor(this.rnd() * 2), gap = (2 * WORLD) / count;
      for (let k = 0; k < count; k++) cars.push(this.car(WORLD - k * gap - this.rnd() * 1.5));
      return { r, dir, cars, speed: this.level.speed * (0.9 + this.rnd() * 0.25) };
    });
  }
  car(u) { const q = this.rnd(), kind = q < 0.55 ? 'car' : q < 0.75 ? 'van' : q < 0.9 ? 'truck' : 'bus'; return { u, v: this.level.speed, kind, len: { car: 1.7, van: 2.1, truck: 2.7, bus: 3.5 }[kind], color: Math.floor(this.rnd() * 6), go: false }; }

  // ---------- the crew ----------
  join(id, bot, quiet) {
    if (this.crew.length >= MAX) return null;
    const cols = [0, 2, -2, 4, -4, 1], s = this.streets[this.at || 0], r = this.phase === 'done' ? s.base + s.n : s.base - 1;
    const h = { id, bot: !!bot, x: cols[this.crew.length % cols.length], r, hop: null, face: 0, still: 0, think: this.rnd() * 0.5, finds: 0, bump: 0 };
    h.safe = { x: h.x, r: h.r }; this.crew.push(h); if (!quiet) this.ev.push({ k: 'join', id }); return h;
  }
  leave(id) { this.crew = this.crew.filter((h) => h.id !== id); }
  who(id) { return this.crew.find((h) => h.id === id); }
  safeRow(r) { return this.kind(r) !== 'lane'; }
  across(h) { const s = this.street; return h.r >= s.base + s.n; }
  onRoad(h) { return !this.safeRow(h.r) || (h.hop && !this.safeRow(h.hop.fr)); }
  laneClear(r) { const s = this.street, l = s.traffic.find((q) => q.r === r); return this.stopped && !!l && !l.cars.some((c) => c.go && c.u - c.len / 2 < LINE); }

  /** A player's move. Returns what happened: 'hop', 'bump', 'wait' (needs the sign) or null (too soon). */
  input(id, dx, dz) { const h = this.who(id); if (!h) return null; h.still = 0; h.helped = false; return this.move(h, dx, dz); }
  move(h, dx, dz) {
    if (h.hop || this.over) return null;
    const s = this.street, x = h.x + dx, r = h.r + dz;
    h.face = dz > 0 ? 0 : dz < 0 ? 2 : dx < 0 ? 1 : 3;
    const no = (k) => { h.bump = 1; this.ev.push({ k, id: h.id }); return k; };
    if (Math.abs(x) > HALF || r < s.base - WALK || r > s.base + s.n + WALK - 1 || this.blocked.has(key(x, r))) return no('bump');
    if (!this.safeRow(r)) {
      if (this.phase !== 'play') return no('bump');
      if (this.safeRow(h.r) && this.sign.state !== 'up') return no('wait');
      if (!this.laneClear(r)) return no('wait');
    }
    h.hop = { t: 0, fx: h.x, fr: h.r, len: HOP }; h.x = x; h.r = r; this.ev.push({ k: 'hop', id: h.id }); return 'hop';
  }
  land(h) {
    h.hop = null;
    const it = this.items.find((q) => q.got === null && q.x === h.x && q.r === h.r);
    if (it) { it.got = h.id; it.by = h; h.finds++; this.ev.push({ k: 'find', id: h.id, kind: it.kind, x: it.x, r: it.r }); }
    if (this.safeRow(h.r)) { h.safe = { x: h.x, r: h.r }; for (const q of this.items) if (q.got === h.id) q.safe = true; }
  }

  // ---------- the guard ----------
  /** The one button. Returns true if it did something (or will, as soon as the arm has rested). */
  press() {
    if (this.over || this.phase !== 'play') return false;
    this.idle = 0; const g = this.sign;
    if (g.state === 'ready') { this.raise(); return true; }
    if (g.state === 'rest' && !g.queued) { g.queued = true; this.ev.push({ k: 'queued' }); return true; }
    return false;
  }
  raise() { this.sign = { state: 'up', t: 0, clear: false, queued: false }; this.stops++; this.ev.push({ k: 'raise' }); }
  /** 0..1: how much of the sign's time is left (up), or how rested the arm is (rest). */
  get meter() { const g = this.sign; return g.state === 'up' ? 1 - g.t / this.hold : g.state === 'low' ? 0 : g.state === 'rest' ? g.t / this.rest : 1; }

  // ---------- time ----------
  step(dt) {
    if (this.over) return;
    this.time += dt; this.t += dt; const s = this.street, g = this.sign;
    // everything that keeps the traffic waiting: the sign, or anyone still in the road
    const busy = this.crew.some((h) => this.onRoad(h)) || this.folk.some((f) => f.state === 'go') || !this.safeRow(Math.round(this.guard.r)) || this.phase === 'done';
    const stop = g.state === 'up' || g.state === 'low' || busy;
    if (stop && !this.stopped) for (const l of s.traffic) for (const c of l.cars) { const room = -LINE - (c.u + c.len / 2); c.go = room < (c.v * c.v) / (2 * BRAKE) + 0.05; }
    if (!stop) for (const l of s.traffic) for (const c of l.cars) c.go = false;
    this.stopped = stop;
    this.drive(dt, s);
    const next = this.streets[this.at + 1]; if (next && next.traffic) this.flow(dt, next, false, null);
    if (this.at > 0) this.flow(dt, this.streets[this.at - 1], false, null);

    if (this.phase === 'play') this.guarding(dt, s, g);
    for (const h of this.crew) {
      h.bump = Math.max(0, h.bump - dt * 5);
      if (h.hop) { h.hop.t += dt / h.hop.len; if (h.hop.t >= 1) this.land(h); }
      // someone who has put the phone down gets walked across, until they move again
      if (!h.bot && this.phase === 'play' && g.state === 'up' && g.clear && !this.across(h)) { h.still += dt; if (h.still > 8) h.helped = true; }
      if ((h.bot || h.helped) && !h.hop) { h.think -= dt; if (h.think <= 0) { h.think = h.helped ? 0.6 : 0.3 + this.rnd() * 0.3; this.bot(h); } }
    }
    this.waddle(dt, s);
    if (this.phase === 'play') {
      const all = this.crew.length > 0 && this.crew.every((h) => this.across(h) && !h.hop) && this.folk.every((f) => f.state === 'done' || f.state === 'off');
      this.doneT = all ? this.doneT + dt : 0;
      if (this.doneT > (this.items.every((q) => q.got !== null) ? 0.9 : 3)) this.finish(s);
    } else {
      this.t2 += dt; const to = s.base + s.n; if (s.lanes.every((r) => this.laneClear(r))) this.guard.r = Math.min(to, this.guard.r + dt * 2.4);
      if (this.t2 > 3.4 && this.guard.r >= to) { if (this.at + 1 >= this.streets.length) { this.over = true; this.ev.push({ k: 'over' }); } else { this.at++; this.guard.r = this.street.base - 1; for (const h of this.crew) h.safe = { x: h.x, r: h.r }; this.begin(); } }
    }
  }
  guarding(dt, s, g) {
    const curb = s.base - 1, mid = s.base + (s.n - 1) / 2;
    if (g.state === 'up') {
      if (!g.clear) { if (s.lanes.every((r) => this.laneClear(r))) { g.clear = true; this.ev.push({ k: 'clear' }); } }
      else { g.t += dt; if (g.t >= this.hold) { g.state = 'low'; g.t = 0; this.ev.push({ k: 'low' }); } }
    } else if (g.state === 'low') {
      g.t += dt; if (g.t >= GRACE) { g.state = 'rest'; g.t = 0; this.ev.push({ k: 'down' }); if (this.level.hearts) this.toot(); }
    } else if (g.state === 'rest') {
      g.t += dt; if (g.t >= this.rest) { const q = g.queued; g.state = 'ready'; g.t = 0; g.queued = false; if (q) this.raise(); else this.ev.push({ k: 'ready' }); }
    } else this.idle += dt;
    const to = this.sign.state === 'up' && this.sign.clear ? mid : curb, d = to - this.guard.r;
    this.guard.r += Math.sign(d) * Math.min(Math.abs(d), dt * 2.4);
  }
  /** Dare only: the drivers toot, and anyone still in the road is hurried back to where they last stood safely. */
  toot() {
    const late = this.crew.filter((h) => !this.safeRow(h.r)); if (!late.length) return;
    for (const h of late) { h.hop = { t: 0, fx: h.x, fr: h.r, len: 0.8 }; h.x = h.safe.x; h.r = h.safe.r; for (const q of this.items) if (q.got === h.id && !q.safe) { q.got = null; h.finds--; } }
    this.hearts--; this.ev.push({ k: 'toot', n: late.length, hearts: this.hearts });
    if (this.hearts <= 0) { for (const h of this.crew) { const x = h.x; h.finds -= this.items.filter((q) => q.got === h.id).length; h.hop = { t: 0, fx: h.x, fr: h.r, len: 1 }; h.x = x; h.r = s0(this) - 1; h.safe = { x, r: h.r }; } this.begin(); this.ev.push({ k: 'again' }); }
  }
  finish(s) {
    const all = this.items.every((q) => q.got !== null), quick = this.stops <= this.par && !(this.amb && this.amb.held);
    s.stars = [true, all, quick]; s.stops = this.stops; this.phase = 'done'; this.t2 = 0; this.ev.push({ k: 'done', i: s.i, stars: s.stars, stops: this.stops });
  }
  get stars() { return this.streets.reduce((n, s) => n + (s.stars ? s.stars.filter(Boolean).length : 0), 0); }

  // ---------- traffic ----------
  drive(dt, s) {
    const a = this.amb;
    if (a) {
      a.t += dt;
      if (a.state === 'coming' && a.t > 7) { const l = s.traffic.find((q) => q.r === a.lane); a.car = { u: -WORLD - 2, v: 3.4, kind: 'ambulance', len: 2.3, color: 0, go: false }; l.cars.push(a.car); a.state = 'here'; this.ev.push({ k: 'ambulance' }); }
      if (a.state === 'here' && a.car.v < 0.4 && !a.held) { a.held = true; this.ev.push({ k: 'held' }); }
      if (a.state === 'here' && a.car.u - a.car.len / 2 > LINE) { a.state = 'gone'; this.ev.push({ k: 'thanks', held: !!a.held }); const l = s.traffic.find((q) => q.r === a.lane); for (let k = 0; k < 4; k++) l.cars.push(this.car(-WORLD - 3 - k * 7)); }
    }
    this.flow(dt, s, this.stopped, a);
  }
  flow(dt, s, stop, a) {
    for (const l of s.traffic) {
      l.cars.sort((p, q) => q.u - p.u);
      for (let i = 0; i < l.cars.length; i++) {
        const c = l.cars[i], front = c.u + c.len / 2; let want = c.kind === 'ambulance' ? 3.4 : l.speed, room = Infinity;
        if (stop && c.go && c.u - c.len / 2 < LINE) want = 4;             // already past the line: roll on through
        if (i > 0) { const p = l.cars[i - 1]; room = p.u - p.len / 2 - 0.7 - front; }
        if (stop && !c.go && front <= -LINE + 0.1) room = Math.min(room, -LINE - front);
        want = Math.min(want, Math.sqrt(2 * BRAKE * 0.92 * Math.max(0, room)));
        c.v += Math.max(-BRAKE * 1.6 * dt, Math.min(1.8 * dt, want - c.v)); if (room < 0.02) c.v = 0;
        c.u += Math.max(0, Math.min(c.v * dt, Math.max(0, room)));
      }
      const out = l.cars.filter((c) => c.u > WORLD + 3);
      for (const c of out) {
        if (c.kind === 'ambulance') { l.cars.splice(l.cars.indexOf(c), 1); continue; }
        const last = Math.min(...l.cars.map((q) => q.u - q.len / 2)); c.u = Math.min(-WORLD - 3, last - 1.2 - this.rnd() * 3 - c.len / 2); c.go = false;
      }
      if (out.length) l.cars.sort((p, q) => q.u - p.u);
    }
  }

  /** The neighbours: round the corner, along the pavement to the curb, over when the sign is up, and away. */
  waddle(dt, s) {
    for (const f of this.folk) {
      const k = FOLK[f.kind], tail = (f.n - 1) * k.gap, road = Math.abs(f.to - f.from);
      if (f.state === 'away') { if (this.t >= f.at) { f.state = 'come'; this.ev.push({ k: 'coming', kind: f.kind }); } }
      else if (f.state === 'come') { f.d += dt * Math.max(1.5, k.v); if (f.d >= f.len) { f.d = f.len; f.state = 'wait'; this.ev.push({ k: 'here', kind: f.kind }); } }
      else if (f.state === 'wait') { if (this.phase === 'play' && this.sign.state === 'up' && this.sign.clear && this.hold - this.sign.t > Math.min(this.hold * 0.6, (road / k.v) * 0.8)) { f.state = 'go'; this.ev.push({ k: 'go', kind: f.kind }); } }
      else if (f.state === 'go') { f.d += dt * k.v; if (f.d >= f.len + road + tail) { f.state = 'done'; this.ev.push({ k: 'over1', kind: f.kind }); } }
      else if (f.state === 'done') { f.d += dt * k.v; if (f.d > f.len + road + tail + 14) f.state = 'off'; }
    }
  }
  /** Where the i-th of a group is: { x, r, face } (face as for hoppers), or null while out of sight. */
  spot(f, i) {
    if (f.state === 'away' || f.state === 'off') return null;
    const d = f.d - i * FOLK[f.kind].gap, road = Math.abs(f.to - f.from), dz = Math.sign(f.to - f.from), side = f.out < 0 ? 3 : 1;
    if (d <= f.len) return { x: f.x + f.out * (f.len - d), r: f.from, face: side, walk: f.state === 'come' || f.state === 'go' };
    if (d <= f.len + road) return { x: f.x, r: f.from + dz * (d - f.len), face: dz > 0 ? 0 : 2, walk: true };
    return { x: f.x + f.out * (d - f.len - road), r: f.to, face: side === 3 ? 1 : 3, walk: true };
  }

  // ---------- helpers played by the computer ----------
  bot(h) {
    const s = this.street, far = s.base + s.n; if (this.phase !== 'play') return;
    const road = !this.safeRow(h.r), g = this.sign, left = g.state === 'up' ? this.hold - g.t : 0;
    const mine = this.items.filter((q) => q.got === null), others = this.crew.filter((o) => o !== h && (o.bot || o.helped));
    const keep = h.want && h.want.got === null && mine.includes(h.want) ? h.want : null;   // stick with one thing, or two equally near ones pull back and forth
    const free = keep || mine.filter((q) => !others.some((o) => o.want === q)).sort((p, q) => Math.abs(p.x - h.x) + Math.abs(p.r - h.r) - Math.abs(q.x - h.x) - Math.abs(q.r - h.r))[0];
    h.want = null;
    if (!road && g.state !== 'up') { if (!this.across(h) && h.r < s.base - 1 && this.kind(h.r) === 'walk') this.walk1(h, (x, r) => r === s.base - 1); return; }
    const time = free ? (Math.abs(free.x - h.x) + Math.abs(free.r - h.r) + far - free.r) * 0.68 : 0;
    if (free && left > time) { h.want = free; return this.walk1(h, (x, r) => x === free.x && r === free.r); }
    if (this.across(h)) { if (h.r === far && this.crew.some((o) => o !== h && !this.across(o))) this.walk1(h, (x, r) => r === far + 1 + (this.crew.indexOf(h) % 2)); return; }
    if (!road && left < (far - h.r) * 0.62 + 0.3) return;                  // not enough time: wait for the next stop
    this.walk1(h, (x, r) => r >= far || (g.state !== 'up' && this.kind(r) !== 'lane'));
  }
  /** One hop along the shortest way to a square that passes the test. */
  walk1(h, goal) {
    const s = this.street, seen = new Set([key(h.x, h.r)]), line = [{ x: h.x, r: h.r, first: null }];
    while (line.length) {
      const q = line.shift(); if (q.first && goal(q.x, q.r)) return this.move(h, q.first[0], q.first[1]);
      for (const m of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const x = q.x + m[0], r = q.r + m[1], k = key(x, r); if (Math.abs(x) > HALF || r < s.base - WALK || r > s.base + s.n + WALK - 1 || this.blocked.has(k) || seen.has(k)) continue; seen.add(k); line.push({ x, r, first: q.first || m }); }
    }
    return null;
  }
}
const s0 = (w) => w.street.base;
