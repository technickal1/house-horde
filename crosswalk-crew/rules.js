// Crosswalk Crew: the rules, with no drawing or sound, so tests and bots can run them too.
//
// One player is the crossing guard and has one button. Each street takes two presses: the first raises the stop sign and
// the cars stop, the second walks the guard forward into the road, and then the crew hops across. The guard follows by
// itself once everyone is over. There is no clock and nothing to lose, and no car ever touches anyone.
//
// Rows count away from the camera. A street is a few lanes between pavements three rows deep; the far pavement of one
// street is the near pavement of the next.

export const HALF = 5;            // the crossing is columns -HALF..HALF
export const GUARD_X = -(HALF + 1.3);
export const LINE = HALF + 2.3;   // cars stop this far from the middle, clear of the crossing and the guard
export const WORLD = 19;          // traffic runs from -WORLD to WORLD
export const WALK = 3;            // rows of pavement between streets
export const MAX = 6;             // hoppers
export const HOP = 0.2;                  // seconds a hop takes
const BACK = 1.6, EDGE = 0.9;     // where the guard waits, and where the second press brings them at once: rows short of the road
const CLEAR = 5;                  // how fast a car that is already past its line rolls off the crossing
const SPEED = 2.1, BRAKE = 3.2, STRIDE = 2.4;   // cars, how hard they brake, and the guard's walk

// where the crew is going, and how many lanes each street on the way has
export const WALKS = [
  { id: 'school', name: 'To school', streets: [2, 2, 3, 2, 3] },
  { id: 'park', name: 'To the park', streets: [2, 3, 2, 3, 3] },
  { id: 'toys', name: 'To the toy shop', streets: [2, 3, 3, 2, 4] },
  { id: 'fair', name: 'To the fair', streets: [3, 2, 3, 3, 4] },
];
export const ITEMS = ['ball', 'lunch', 'teddy', 'letter', 'hat'];
const LOST = 3;                   // lost things on a street
const CALL = 2;                   // seconds the crew hurries after the guard calls them over
export const THINK = 0.25;        // a helper's shortest pause between hops, seconds

/** A repeatable random number source, so a walk is the same each time. */
export function seeded(a) {
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export class Walk {
  /** o = { walk, seed, crew: [{ id, bot }] } */
  constructor(o) {
    this.walk = WALKS[o.walk || 0]; this.rnd = seeded((o.seed || 7) * 7919 + (o.walk || 0) * 101 + 1);
    this.ev = []; this.time = 0; this.over = false; this.streets = []; this.kinds = [];
    const row = (kind, n) => { for (let k = 0; k < n; k++) this.kinds.push(kind); };
    row('walk', WALK);
    this.layout().forEach((roads, i) => {   // the roads of a street, with a safe island between them; the one-button game has one road a street
      const base = this.kinds.length, parts = roads.map((n, k) => { if (k) row('isle', 1); const p = { k, base: this.kinds.length, n }; row('lane', n); return p; }), n = this.kinds.length - base; row('walk', WALK);
      const s = { i, base, n, parts, lanes: parts.flatMap((p) => Array.from({ length: p.n }, (_, k) => p.base + k)), done: false, items: [], traffic: null }; this.streets.push(s);
      this.scatter(s, o); s.traffic = this.traffic(s);
    });
    this.at = 0; this.crew = []; this.guard = { r: this.street.base - BACK }; this.begin();
    for (const c of o.crew || []) this.join(c.id, c.bot, true);
  }
  layout() { return this.walk.streets.map((n) => [n]); }
  /** The lost things lie on the dark squares, and not hidden behind the crew at the curb. */
  scatter(s) {
    while (s.items.length < LOST) { const k = s.items.length, r = s.lanes[Math.min(k, s.n - 1)], x = 2 * (Math.floor(this.rnd() * 5) - 2);
      if ((r > s.base || Math.abs(x) === 4) && !s.items.some((q) => q.x === x)) s.items.push({ x, r, kind: ITEMS[(k + s.i) % ITEMS.length], got: null }); }
  }
  get street() { return this.streets[this.at]; }
  get items() { return this.street.items; }
  get found() { return this.streets.reduce((n, s) => n + s.items.filter((q) => q.got !== null).length, 0); }
  get lost() { return this.streets.reduce((n, s) => n + s.items.length, 0); }
  kind(r) { return this.kinds[r] || 'walk'; }

  /** sign: 'down', then 'up' (the cars stop), then 'out' (the guard is walking into the road); clear: the crew may cross */
  begin() { this.phase = 'play'; this.t = 0; this.doneT = 0; this.idle = 0; this.stopped = false; this.sign = { state: 'down', go: false, quiet: false, clear: false }; this.open = this.hurry = 0; this.ev.push({ k: 'street', i: this.at }); }
  traffic(s) {
    return s.lanes.map((r, i) => {
      const cars = [];   // they drive in from off the screen, so only the street being crossed is ever busy; the first street already has some
      for (let k = 0; k < 4; k++) cars.push(this.car((s.i ? -HALF - 8 : HALF + 4) - k * 9 - this.rnd() * 3));
      return { r, dir: i % 2 ? -1 : 1, cars, speed: SPEED * (0.9 + this.rnd() * 0.25) };
    });
  }
  car(u) { const kind = ['sedan', 'hatch', 'wagon'][Math.floor(this.rnd() * 3)]; return { u, v: SPEED, kind, len: kind === 'hatch' ? 1.55 : 1.8, color: Math.floor(this.rnd() * 6), go: false }; }

  // ---------- the crew ----------
  join(id, bot, quiet) {
    if (this.crew.length >= MAX) return null;
    const cols = [0, 2, -2, 4, -4, 1], s = this.street, r = this.phase === 'done' ? s.base + s.n : s.base - 1;
    const h = { id, bot: !!bot, x: cols[this.crew.length], r, hop: null, face: 0, still: 0, think: this.rnd() * 0.5, finds: 0, bump: 0, holds: 0 };
    this.crew.push(h); if (!quiet) this.ev.push({ k: 'join', id }); return h;
  }
  leave(id) { this.crew = this.crew.filter((h) => h.id !== id); }
  who(id) { return this.crew.find((h) => h.id === id); }
  safeRow(r) { return this.kind(r) !== 'lane'; }
  /** Someone is really playing a hopper just now: the helpers leave the lost things to them. */
  get peopled() { return this.crew.some((o) => !o.bot && !o.helped); }
  across(h) { const s = this.street; return h.r >= s.base + s.n; }
  /** Every car is behind its line or has rolled on through. */
  get quiet() { return this.stopped && this.street.traffic.every((l) => !l.cars.some((c) => c.go && c.u - c.len / 2 < LINE)); }

  /** A player's move. Returns what happened: 'hop', 'bump', 'wait' (needs the guard) or null (too soon). */
  input(id, dx, dz) { const h = this.who(id); if (!h) return null; h.still = 0; h.helped = false; return this.move(h, dx, dz); }
  move(h, dx, dz) {
    if (h.hop || this.over) return null;
    const s = this.street, x = h.x + dx, r = h.r + dz;
    h.face = dz > 0 ? 0 : dz < 0 ? 2 : dx < 0 ? 1 : 3;
    const no = (k) => { h.bump = 1; this.ev.push({ k, id: h.id }); return k; };
    if (Math.abs(x) > HALF || r < s.base - WALK || r > s.base + s.n + WALK - 1) return no('bump');
    if (!this.safeRow(r) && !(this.phase === 'play' && this.sign.clear)) return no(this.phase === 'play' ? 'wait' : 'bump');
    h.hop = { t: 0, fx: h.x, fr: h.r, len: HOP }; h.x = x; h.r = r; this.ev.push({ k: 'hop', id: h.id, bot: h.bot }); return 'hop';
  }
  land(h) {
    h.hop = null; const it = this.items.find((q) => q.got === null && q.x === h.x && q.r === h.r);
    if (it && !(h.bot && this.peopled)) { it.got = h.id; h.finds++; this.ev.push({ k: 'find', id: h.id, kind: it.kind, x: it.x, r: it.r }); }
  }

  // ---------- the guard ----------
  /** The one button: sign up, then walk forward, then call the crew over, so there is always something worth pressing. A second press while cars are still stopping counts; the guard goes when it's clear. */
  press() {
    const g = this.sign; this.idle = 0; if (this.over) return false;
    if (this.phase === 'play' && g.clear) { this.hurry = CALL; this.ev.push({ k: 'call' }); return true; }
    if (this.phase !== 'play' || g.go) { this.ev.push({ k: 'nod' }); return false; }   // nothing to do, but the press is still answered
    if (g.state === 'down') { g.state = 'up'; this.ev.push({ k: 'raise' }); } else { g.go = true; this.ev.push({ k: 'forward' }); }
    return true;
  }

  // ---------- time ----------
  step(dt) {
    if (this.over) return;
    this.time += dt; this.t += dt; const s = this.street, g = this.sign, stop = g.state !== 'down';
    if (stop && !this.stopped) s.traffic.forEach(this.brake);
    this.stopped = stop;
    this.flow(dt, s, stop); if (this.at) this.flow(dt, this.streets[this.at - 1], this.t < 3.4);   // the last street's cars drive off once the view has moved on
    if (this.phase === 'play') {
      if (g.state === 'up' && !g.quiet && this.quiet) { g.quiet = true; this.ev.push({ k: 'stopped' }); }
      if (g.go && g.state === 'up' && g.quiet) g.state = 'out';
      if (g.go && g.state === 'up') this.guard.r = Math.min(s.base - EDGE, this.guard.r + dt * STRIDE);
      if (g.state === 'out') { const mid = s.base + (s.n - 1) / 2; this.guard.r = Math.min(mid, this.guard.r + dt * STRIDE); if (!g.clear && this.guard.r >= mid) { g.clear = true; this.ev.push({ k: 'clear' }); } }
      if (!g.go) this.idle += dt; if (g.clear) this.open += dt;
    }
    const pace = this.hurry > 0 ? 3 : 1; this.hurry = Math.max(0, this.hurry - dt);   // called over: helpers hop with hardly a pause
    for (const h of this.crew) {
      h.bump = Math.max(0, h.bump - dt * 5);
      if (h.hop) { h.hop.t += dt / h.hop.len; if (h.hop.t >= 1) this.land(h); }
      // someone who has put the phone down gets walked across, until they move again
      if (!h.bot && this.phase === 'play' && g.clear && !this.across(h)) { h.still += dt; if (h.still > 10 || this.open > 60) h.helped = true; }   // or after a minute, so nobody can hold the walk up for good
      if ((h.bot || h.helped) && !h.hop) { h.think -= dt * pace; if (h.think <= 0) { h.think = THINK + this.rnd() * 0.1; this.bot(h); } }
    }
    if (this.phase === 'play') {
      this.doneT = this.crew.length > 0 && this.crew.every((h) => this.across(h) && !h.hop) ? this.doneT + dt : 0;
      if (this.doneT > 0.4) { s.done = true; this.phase = 'done'; this.t2 = 0; this.ev.push({ k: 'done', i: s.i }); }
    } else {
      // the guard follows with the sign still up, right on to the next curb; after the last street the crew hops to the door
      const last = this.at + 1 >= this.streets.length, to = s.base + s.n + (last ? 0.5 : WALK - BACK); this.t2 += dt;
      if (last && this.t2 > 0.9) this.home(dt); this.guard.r = Math.min(to, this.guard.r + dt * STRIDE);
      if (this.t2 > (last ? 5 : 1.4) && this.guard.r >= to) {
        if (last) { this.over = true; this.ev.push({ k: 'over' }); return; }
        for (const l of s.traffic) l.cars = l.cars.filter((c) => c.u > -LINE - 4.5);   // the cars at the line drive off, and that street stays empty
        this.at++; this.begin();
      }
    }
  }
  /** After the last street the crew hops to the door. */
  home(dt) { const s = this.street; this.crew.forEach((h, i) => { if (h.hop || (h.think -= dt) > 0) return; h.think = 0.12; const x = [-1, 1, 0, 2, -2, 3][i], r = s.base + s.n + WALK - 1; if (h.r < r) this.move(h, 0, 1); else if (h.x !== x) this.move(h, Math.sign(x - h.x), 0); }); }
  /** Cars that are too close to the line to stop roll on through. */
  brake(l) { for (const c of l.cars) { const room = -LINE - (c.u + c.len / 2); c.go = room < (c.v * c.v) / (2 * BRAKE) + 0.05; } }
  flow(dt, s, halt) {
    for (const l of s.traffic) {
      const stop = halt === true || (halt && halt(l));
      l.cars.sort((p, q) => q.u - p.u);
      for (let i = 0; i < l.cars.length; i++) {
        const c = l.cars[i], front = c.u + c.len / 2; let want = l.speed, room = Infinity; if (!stop) c.go = false;
        if (stop && c.go && c.u - c.len / 2 < LINE) want = CLEAR;         // already past the line: roll on through
        if (i > 0) { const p = l.cars[i - 1]; room = p.u - p.len / 2 - 0.7 - front; }
        if (stop && !c.go && front <= -LINE + 0.1) room = Math.min(room, -LINE - front);
        want = Math.min(want, Math.sqrt(2 * BRAKE * 0.92 * Math.max(0, room)));
        c.v += Math.max(-BRAKE * 1.6 * dt, Math.min((want === CLEAR ? 3 : 1.8) * dt, want - c.v)); if (room < 0.02) c.v = 0;
        c.u += Math.max(0, Math.min(c.v * dt, Math.max(0, room)));
      }
      const out = l.cars.filter((c) => c.u > WORLD + 3);
      if (s !== this.street) { l.cars = l.cars.filter((c) => !out.includes(c)); continue; }
      for (const c of out) { const last = Math.min(...l.cars.map((q) => q.u - q.len / 2)); c.u = Math.min(-WORLD - 3, last - 2.5 - this.rnd() * 3 - c.len / 2); c.go = false; }
      if (out.length) l.cars.sort((p, q) => q.u - p.u);
    }
  }

  // ---------- helpers played by the computer: fetch the nearest lost thing, then cross; with people playing, just cross ----------
  bot(h) {
    const s = this.street, far = s.base + s.n; if (this.phase !== 'play') return;
    if (!this.sign.clear) { if (h.r < s.base - 1) this.move(h, 0, 1); return; }
    if (this.peopled) { h.want = null; if (!this.across(h)) this.move(h, 0, 1); return; }
    const taken = this.crew.filter((o) => o !== h).map((o) => o.want), near = (q) => Math.abs(q.x - h.x) + Math.abs(q.r - h.r);
    if (!h.want || h.want.got !== null || !this.items.includes(h.want)) h.want = this.items.filter((q) => q.got === null && !taken.includes(q)).sort((p, q) => near(p) - near(q))[0] || null;
    const to = h.want || { x: h.x, r: far }, dx = to.x - h.x, dr = to.r - h.r; if (!h.want && this.across(h)) return;
    if (Math.abs(dx) > Math.abs(dr)) this.move(h, Math.sign(dx), 0); else this.move(h, 0, Math.sign(dr));
  }
}
