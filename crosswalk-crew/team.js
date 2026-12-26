// Crosswalk Crew, Teamwork: the same town with no fixed guard. Everybody is a hopper, and everybody gets to stop the cars.
//
// A flat stop sign lies on the curb on each side of a road. While somebody stands on one, the cars of that road wait and
// the others can cross. Whoever is standing there can't leave the curb alone, so somebody on the far side has to stand on
// the sign over there to bring them across. The goal is shared: find every lost thing and get everyone over. There is no
// clock and nothing to lose, and no car ever touches anyone.
import { Walk, HALF, LINE, ITEMS, THINK } from './rules.js';

// the roads of each street: [2, 2] is two lanes, a safe island, two more
const ROADS = {
  school: [[2], [2, 2], [3], [2, 2], [2, 3]], park: [[2], [2, 2], [3], [3, 2], [2, 2]],
  toys: [[2], [3], [2, 2], [2, 3], [3, 2]], fair: [[3], [2, 2], [2, 3], [2, 2], [3, 2]],
};
const REST = 12;                  // seconds before a player who has put the phone down is walked along
const STUCK = 30;                 // seconds with nothing getting done before a road opens by itself, and stays open until it's done
const ALONE = 15;                 // the same, when the only one left behind is the one holding the sign
const LEAD = 45;                  // seconds with nothing getting done before everybody is walked along
const KEEP = 0.5;                 // a sign stays up this long after the last foot leaves it

export class TeamWalk extends Walk {
  get team() { return true; }
  layout() { return ROADS[this.walk.id]; }
  /** One more lost thing than there are hoppers, shared out over the roads. Also lays the signs. */
  scatter(s, o) {
    const side = s.i % 2 ? -3 : 3, want = Math.max(3, Math.min(6, ((o.crew || []).length || 2) + 1));
    for (const p of s.parts) Object.assign(p, { near: { x: side, r: p.base - 1 }, far: { x: -side, r: p.base + p.n }, up: false, quiet: false, off: 0, by: null });
    for (let k = 0; s.items.length < want; ) {
      const p = s.parts[k % s.parts.length], r = p.base + Math.floor(this.rnd() * p.n), x = 2 * (Math.floor(this.rnd() * 5) - 2);
      if (s.items.some((q) => q.r === r && Math.abs(q.x - x) < 3)) { if (this.rnd() < 0.8) continue; if (s.items.some((q) => q.r === r && q.x === x)) continue; }
      s.items.push({ x, r, part: p, kind: ITEMS[(k + s.i) % ITEMS.length], got: null }); k++;
    }
  }
  begin() { this.idle = this.idle || 0; this.phase = 'play'; this.t = this.doneT = this.stuck = this.allOver = 0; this.best = 0; this.ev.push({ k: 'street', i: this.at }); }
  get sign() { return { state: 'down', go: false, quiet: false, clear: false }; }      // no guard here
  press() { return false; }

  // ---------- where everybody is ----------
  part(r) { return this.street.parts.find((p) => r >= p.base && r < p.base + p.n); }
  /** 0 on the near pavement, 1 past the first road, and so on; halves are in a road. */
  zone(h) { let z = 0; for (const p of this.street.parts) if (h.r >= p.base + p.n) z = p.k + 1; else if (h.r >= p.base) return p.k + 0.5; return z; }
  left(p) { return this.items.filter((q) => q.got === null && q.part === p); }
  /** The road that needs doing now: the first with something left in it or somebody still to cross it. */
  get active() { const ps = this.street.parts; return ps.find((p) => this.left(p).length || this.crew.some((h) => this.zone(h) < p.k + 1)) || ps[ps.length - 1]; }
  on(p, h) { return !h.hop && [p.near, p.far].some((q) => q.x === h.x && q.r === h.r); }
  /** Somebody other than h is standing on one of this road's signs. */
  heldFor(p, h) { return p.open || this.crew.some((o) => o !== h && this.on(p, o)); }
  inRoad(p) { return this.crew.some((h) => this.part(h.r) === p || (h.hop && this.part(h.hop.fr) === p)); }

  /** Seconds this road waits before it opens by itself. */
  patience(p) { const back = this.crew.filter((h) => this.zone(h) < p.k + 1); return !back.length || (back.length === 1 && this.on(p, back[0])) ? ALONE : STUCK; }

  move(h, dx, dz) {
    const to = this.part(h.r + dz), from = this.part(h.r);
    if (dz < 0 && to && !from && !h.hop && this.phase === 'play' && !this.left(to).length) { h.face = 2; h.bump = 1; this.ev.push({ k: 'bump', id: h.id }); return 'bump'; }   // that road is done: nobody has to be fetched twice
    if (to && !from && !h.hop && !this.over && Math.abs(h.x + dx) <= HALF && (this.phase !== 'play' || !to.up || !to.quiet || !this.heldFor(to, h))) {
      h.face = dz > 0 ? 0 : 2; h.bump = 1; const k = this.phase === 'play' ? 'wait' : 'bump'; this.ev.push({ k, id: h.id, alone: this.on(to, h) }); return k;
    }
    return super.move(h, dx, dz);
  }
  /** (the road was checked above) */
  safeRow() { return true; }
  input(id, dx, dz) { this.idle = 0; return super.input(id, dx, dz); }

  step(dt) {
    if (this.over) return;
    this.time += dt; this.t += dt; const s = this.street;
    if (this.phase === 'play') {
      this.idle += dt; this.stuck += dt;
      const best = this.found * 99 + this.crew.reduce((n, h) => n + this.zone(h), 0); if (best > this.best) {   // (going back is not progress)
        this.best = best; this.stuck = 0; }
    }
    for (const p of s.parts) {
      p.open = this.phase === 'play' && p === this.active && (p.open || this.stuck > this.patience(p)); const by = this.crew.find((h) => this.on(p, h)), want = !!by || p.open || this.inRoad(p);
      p.by = by || null; p.off = want ? 0 : p.off + dt;
      if (want && !p.up) { p.up = true; p.quiet = false; for (const l of s.traffic) if (l.part === p) this.brake(l); this.ev.push({ k: 'raise' }); }
      else if (p.up && p.off > KEEP) { p.up = p.quiet = false; }
      if (p.up && !p.quiet && !s.traffic.some((l) => l.part === p && l.cars.some((c) => c.go && c.u - c.len / 2 < LINE))) { p.quiet = true; this.ev.push({ k: 'clear' }); }
    }
    this.flow(dt, s, (l) => l.part.up); if (this.at) this.flow(dt, this.streets[this.at - 1], false);
    for (const h of this.crew) {
      h.bump = Math.max(0, h.bump - dt * 5); if (h.hop) { h.hop.t += dt / h.hop.len; if (h.hop.t >= 1) this.land(h); }
      if (!h.bot && this.phase === 'play' && !(this.on(this.active, h) && this.crew.some((o) => o !== h && this.part(o.r)))) { h.still += dt; if (h.still > REST) h.helped = true; }
      if (!h.bot && this.phase === 'play' && this.stuck > LEAD) h.helped = true;   // pressing, but not getting anywhere
      if ((h.bot || h.helped) && !h.hop) { h.think -= dt; if (h.think <= 0) { h.think = THINK + this.rnd() * 0.1; if (this.phase === 'play') this.bot(h); } }
    }
    if (this.phase === 'play') {
      const all = this.crew.length > 0 && this.crew.every((h) => this.across(h) && !h.hop); this.allOver = all ? this.allOver + dt : 0;
      this.doneT = all && (this.items.every((q) => q.got !== null) || this.allOver > 60) ? this.doneT + dt : 0;
      if (this.doneT > 0.4) { s.done = true; this.phase = 'done'; this.t2 = 0; this.ev.push({ k: 'done', i: s.i }); }
      return;
    }
    const last = this.at + 1 >= this.streets.length; this.t2 += dt; if (last && this.t2 > 0.9) this.home(dt);
    if (this.t2 > (last ? 5 : 1.6)) {
      if (last) { this.over = true; this.ev.push({ k: 'over' }); return; }
      for (const l of s.traffic) l.cars = l.cars.filter((c) => c.u > -LINE - 4.5); this.at++; this.begin();
    }
  }
  traffic(s) { const t = super.traffic(s); for (const l of t) l.part = s.parts.find((p) => l.r >= p.base && l.r < p.base + p.n); return t; }
  /** A helper leaves the lost things to people, unless they are the ones holding the cars (or nothing is getting done). */
  land(h) { const was = h.bot; if (this.fetches(h)) h.bot = false; super.land(h); h.bot = was; }
  fetches(h) { return !h.bot || this.stuck > 12 || this.active.open || !this.crew.some((o) => !o.bot && !o.helped && !this.street.parts.some((p) => this.on(p, o))); }

  // ---------- helpers: hold a sign for the others, cross when somebody holds it for them ----------
  bot(h) {
    const a = this.active, z = this.zone(h), things = this.left(a), mine = this.fetches(h) && !this.crew.some((o) => o !== h && o.want && o.want.got === null && things.length === 1 && o.want === things[0]) ? things : [];
    const go = (x, r) => { const dx = Math.sign(x - h.x), dr = Math.sign(r - h.r); if (dr && !(this.part(h.r + dr) && !this.part(h.r) && dx)) return this.move(h, 0, dr); if (dx) return this.move(h, dx, 0); return null; };
    h.want = null;
    if (z % 1) {                                                                    // in a road: pick up what's near, then carry on over
      const p = this.part(h.r), it = p === a && this.pick(h, mine); if (it) { h.want = it; return Math.abs(it.x - h.x) > Math.abs(it.r - h.r) ? this.move(h, Math.sign(it.x - h.x), 0) : this.move(h, 0, Math.sign(it.r - h.r)); }
      return this.move(h, 0, 1);
    }
    if (z > a.k) {                                                                  // already over: hold the sign here for whoever is left
      const need = things.length || this.crew.some((o) => this.zone(o) < a.k + 1), held = a.open || this.crew.some((o) => o !== h && this.zone(o) > a.k && this.on(a, o)), first = this.crew.find((o) => (o.bot || o.helped) && this.zone(o) === z);
      if (need && !held && first === h) { if (z === a.k + 1) return go(a.far.x, a.far.r); }
      else if (need && held && !this.crew.some((o) => o !== h && this.fetches(o) && this.zone(o) < a.k + 1) && mine.length && a.quiet) { const it = this.pick(h, mine); h.want = it; return it ? go(it.x, a.far.r - 1) : null; }   // go back for something left behind
      return null;
    }
    if (z < a.k) return this.move(h, 0, 1);
    const held = this.heldFor(a, h), others = this.crew.filter((o) => o !== h && this.zone(o) <= a.k + 0.5), first = this.crew.find((o) => (o.bot || o.helped) && this.zone(o) === a.k);
    if (held && a.quiet && !(this.on(a, h) && this.crew.every((o) => o === h || this.on(a, o)) && things.length && !mine.length)) {
      if (this.on(a, h) && others.some((o) => !this.on(a, o)) && !this.crew.some((o) => o !== h && this.on(a, o) && this.zone(o) > a.k)) return null;   // still needed here
      const it = this.pick(h, mine); h.want = it; if (h.r < a.base - 1) return this.move(h, 0, 1); return go(it ? it.x : h.x, a.base);
    }
    if (first === h && !held) return go(a.near.x, a.near.r);
    if (h.r < a.base - 1 && this.on(a, h) === false && h.x !== a.near.x) return this.move(h, 0, 1);
    return null;
  }
  pick(h, list) { const taken = this.crew.filter((o) => o !== h).map((o) => o.want), near = (q) => Math.abs(q.x - h.x) + Math.abs(q.r - h.r); return list.filter((q) => q.got === null && !taken.includes(q)).sort((p, q) => near(p) - near(q))[0] || null; }

  /** The one line on the screen. */
  say() {
    if (this.phase === 'done') return 'Everyone is across!';
    const a = this.active, n = this.left(a).length, back = this.crew.filter((h) => this.zone(h) < a.k + 1), over = this.crew.some((h) => this.zone(h) > a.k), needFar = over && back.length === 1 && this.on(a, back[0]);
    if (a.up && !a.quiet) return 'Cars are stopping'; if (needFar && !(a.by && this.crew.some((h) => h !== back[0] && this.on(a, h)))) return n && !over ? `${n} to find` : 'Far side: stand on the sign';
    if (!a.up) return over && back.length ? 'Far side: stand on the sign' : 'Stand on a stop sign';
    return n ? `Hop out! ${n} to find` : 'Everyone cross!';
  }
}
