// Home Run Crew: the rules. No drawing in here, so the page and the balance test (tools/homerun-sim.mjs) play the same game.
// Game is the One Button version: player 1 swings with one press, everybody else runs the bases with one tap a base.
// Team is the Teamwork version: the same batting and running, but the bat goes round, and between innings the whole crew catches.
// The dog fetching the ball is the only timer, and nobody is ever out.
(function (root) {
  const COLORS = ['#414bc1', '#a23304', '#fffe30', '#a1fffb', '#9689ff', '#b09928']; // the kit's player colors; tools/homerun-art paints the crew with them
  // seconds: the ball grows, stays full, shrinks. run stretches the bases and the dog, step is how long a menu choice stays lit, fly is a ball in the air, walk is units a second
  const SPEEDS = [
    { name: 'Slow', grow: 4, full: 2.5, shrink: 1.5, run: 1.5, step: 4, fly: 6, walk: 3 },
    { name: 'Medium', grow: 3, full: 1.8, shrink: 1, run: 1, step: 3, fly: 4.6, walk: 3.6 },
    { name: 'Quick', grow: 2, full: 1.2, shrink: 0.8, run: 0.75, step: 2, fly: 3.4, walk: 4.4 },
  ];
  const T = { leg: 1.5, big: 6.6, good: 3.6, settle: 2, again: 1, by: 1.4, beat: 2.2, rest: 0.6, balls: 12, goal: 4, real: 0.7, grace: 0.2, cap: 420, small: 0.14, pips: 3, jog: 0.9, gap: 0.9, rush: 3.5,
    innings: 3, tries: 3, waves: 3 /* 2 with a big crew */, swap: 3.2, dive: 1.6, reach: 1.15, rescue: 0.6 };
  // the field, in the units it was modelled in: home plate is 0, 0 and y runs away from the camera
  const BASES = [[0, 0], [3.7, 3.1], [0, 6.2], [-3.7, 3.1], [0, 0]], GRASS = { x: 3.9, y0: 1.8, y1: 8.4 };
  const STAND = [[0, 4.6], [-3.4, 6.2], [3.4, 6.2], [-2.4, 2.8], [2.4, 2.8], [0, 7.8]]; // where each player waits for the balls

  class Game {
    /** seats: six of {on, human}. A seat that is on but not human is played by a helper. say(what, runner) tells the page. */
    constructor({ real = false, speed = 0, seats, say = () => {}, rnd = Math.random }) {
      Object.assign(this, { real, sp: SPEEDS[speed], seats, say, rnd, runs: 0, left: T.balls, time: 0, hits: 0, pips: 0, idle: 0, bat: 0, swung: -9, phase: 'settle', t: 0, len: T.settle, last: null, over: false });
      this.runners = seats.map((_, i) => ({ i, at: 0, from: 0, k: 1, more: false, home: false, back: false, think: 0, tapped: -9, quiet: 0, moved: false }));
    }
    all() { return this.runners.filter(r => this.seats[r.i].on); }
    crew() { return this.runners.filter(r => r.i !== this.bat && this.seats[r.i].on); }
    goal() { return Math.round(T.goal * this.crew().length); }
    go(phase, len) { this.phase = phase; this.t = 0; this.len = len; this.say(phase); }
    /** how big the ball looks, 0 to 1 (1 fills the ring) */
    size() {
      const { grow, full, shrink } = this.sp, t = this.t, a = T.small;
      return t < grow ? a + (1 - a) * t / grow : t < grow + full ? 1 : Math.max(a, 1 - (1 - a) * (t - grow - full) / shrink);
    }
    isFull(g = 0) { const { grow, full } = this.sp; return this.phase === 'pitch' && this.t >= grow - g && this.t <= grow + full + g; }
    /** a press by player i, whatever is going on: the batter swings, a runner takes a base */
    press(i) { const r = this.runners[i]; r.quiet = 0; this.idle = 0; return i === this.bat ? this.swing() : this.tap(i); }
    awake(i) { this.runners[i].moved = true; }

    swing() {
      if (this.phase !== 'pitch' || this.time - this.swung < T.rest) return false;
      this.swung = this.time; this.awake(this.bat);
      const big = this.isFull(T.grace);
      if (!big && this.real && this.size() < T.real) { this.say('swing'); this.miss(); return true; }
      this.hits++; this.left--; this.last = { big, scored: [], x: this.rnd() * 6 - 3, homer: big && ++this.pips >= T.pips };
      for (const r of this.crew()) { r.home = r.more = r.moved = false; r.think = (0.5 + this.crew().indexOf(r) * 0.4) * this.sp.run; } // one after the other: a bunched-up crew passing by would flicker
      if (this.last.homer) { this.pips = 0; this.go('homer', 1); this.crew().forEach((r, n) => { r.think = n * T.gap * this.sp.run; }); return true; } // over the fence: everybody jogs home
      this.go('run', (big ? T.big : T.good) * this.sp.run); this.say(big ? 'big' : 'good'); return true;
    }
    miss() { if (this.real) this.left--; this.go('by', T.by); }

    tap(i) {
      const r = this.runners[i];
      if (this.phase !== 'run' || r.home || this.time - r.tapped < T.rest) return false;
      if (r.k < 1) { if (r.more || r.at === 4) return false; r.more = true; } // a tap on the way is the next base
      else this.leave(r);
      r.tapped = this.time; r.moved = true; return true;
    }
    leave(r) { r.from = r.at; r.at++; r.k = 0; this.say('off', r); }
    land(r) {
      r.k = 1;
      if (r.back) { r.back = false; return; }
      if (r.at === 4) { this.score(r); return; }
      if (this.phase === 'homer') return this.leave(r);
      this.say('base', r); r.think = 0.4 * this.sp.run;
      if (r.more && this.phase === 'run') { r.more = false; this.leave(r); }
    }
    score(r) { r.at = r.from = 0; r.k = 1; r.home = true; r.more = false; this.runs++; if (this.last) this.last.scored.push(r.i); this.say('home', r); }
    /** can anybody still start for another base? If not, the dog hurries home so nobody waits. */
    open(r) { const leg = T.leg * this.sp.run; return !r.home && (this.seats[r.i].human ? !this.real || this.len - this.t >= leg : this.len - this.t > leg * 1.04); }

    step(dt) {
      if (this.over) return;
      this.time += dt; this.t += dt;
      const leg = T.leg * this.sp.run, crew = this.crew();
      if (this.phase === 'run' && crew.every(r => r.k >= 1 && !this.open(r))) this.t += dt * T.rush;
      for (const r of crew) {
        if (r.k < 1) { r.k += dt / leg / (r.back ? 0.8 : this.phase === 'homer' ? T.jog : 1); if (r.k >= 1) this.land(r); }
        else if (this.phase === 'homer') { if (!r.home && (r.think -= dt) <= 0) this.leave(r); }
        // a helper waits a moment, then runs only when it can get there in time
        else if (this.phase === 'run' && !this.seats[r.i].human && !r.home && (r.think -= dt) <= 0 && this.len - this.t > leg * 1.04) this.leave(r);
      }
      if (this.phase === 'pitch') {
        const { grow, full, shrink } = this.sp;
        if (!this.seats[this.bat].human && this.t > this.aim()) this.swing();
        else if (this.t >= grow + full + shrink) { this.idle++; this.miss(); }
      } else if (this.phase === 'homer') { if (crew.every(r => r.home)) this.go('beat', T.beat); }
      else if (this.t >= this.len) this.next();
    }
    aim() { return this.sp.grow + this.sp.full * 0.4; } // when a helper swings
    next() {
      if (this.phase === 'settle') this.go('pitch', 0);
      else if (this.phase === 'run') this.fetched();
      else if (this.phase === 'by' || (this.phase === 'beat' && this.crew().every(r => r.k >= 1))) this.after(this.phase === 'by');
    }
    after(missed) {
      if (this.left <= 0 || (!this.real && this.time > T.cap)) this.end(); else this.go('settle', missed ? T.again : T.settle);
    }
    end() { this.over = true; this.say('over'); }
    /** the dog is home with the ball: the play is over */
    fetched() {
      this.go('beat', T.beat);
      for (const r of this.crew()) {
        r.more = false;
        if (r.k < 1 && this.real) { const a = r.at; r.at = r.from; r.from = a; r.k = 1 - r.k; r.back = true; }
        this.rest(r);
      }
    }
    /** a player who has gone quiet for two plays gets a helper again; the next press takes the seat back */
    rest(r) { const s = this.seats[r.i]; if (s.human) { r.quiet = r.moved ? 0 : r.quiet + 1; if (r.quiet >= 2) { s.human = false; r.quiet = 0; } } }
  }

  /** Teamwork: three innings. Everyone bats once an inning while the others run, then everyone catches. One total for the crew. */
  class Team extends Game {
    constructor(o) {
      super({ ...o, real: true });
      Object.assign(this, { inning: 1, half: 'bat', up: 0, tries: 0, wave: 0, balls: [], caught: 0, order: this.all().map(r => r.i) });
      this.runners.forEach((r, i) => { [r.x, r.y] = STAND[i]; r.vx = r.vy = 0; r.to = null; });
      this.bat = this.order[0]; this.go('swap', T.swap);
    }
    /** somebody joins in the middle: they run now and bat at the end of the line */
    join(i) { if (!this.seats[i].on) { this.seats[i].on = true; this.order.push(i); const r = this.runners[i]; r.at = r.from = 0; r.k = 1; r.home = true; } }
    aim() { const { grow, full } = this.sp; return this.tries || this.up % 2 ? grow + full * 0.4 : grow * 0.86; } // helpers hit every other ball fully
    press(i) { this.runners[i].moved = true; return this.half === 'bat' ? super.press(i) : (this.runners[i].quiet = this.idle = 0, this.chase(i)); }
    swing() { if (this.tries === T.tries - 1 && this.phase === 'pitch') this.real = false; const ok = super.swing(); this.real = true; return ok; } // the last try always hits
    miss() { this.tries++; this.go('by', T.by); }
    after(missed) {
      if (missed && this.tries < T.tries) return this.go('settle', T.again);
      if (missed) this.rest(this.runners[this.bat]);
      this.tries = 0;
      if (++this.up >= this.order.length) return this.field();
      this.batter(); this.go('settle', T.settle + 0.6 * this.sp.run);
    }
    /** the next player takes the bat. From a base they trot home first, and that is a run too. */
    batter() {
      this.bat = this.order[(this.up + this.inning - 1) % this.order.length]; const r = this.runners[this.bat]; r.moved = false;
      if (r.at) { this.last = null; this.score(r); } r.at = r.from = 0; r.k = 1; r.home = r.more = false;
    }

    // ---- the catching half
    field() {
      this.half = 'field'; this.wave = 0; this.balls = [];
      for (const r of this.runners) { r.at = r.from = 0; r.k = 1; r.home = r.more = r.back = false; [r.x, r.y] = STAND[r.i]; r.vx = r.vy = 0; r.to = null; }
      this.go('swap', T.swap);
    }
    lob() {
      const n = Math.max(1, Math.min(3, Math.ceil(this.all().length / 2) - (this.wave ? 0 : 1))); this.balls = []; // the first throw is an easy one
      for (let tries = 0; this.balls.length < n && tries < 200; tries++) {
        const b = { x: (this.rnd() * 2 - 1) * GRASS.x, y: GRASS.y0 + this.rnd() * (GRASS.y1 - GRASS.y0), by: null };
        if (this.balls.every(q => Math.hypot(q.x - b.x, q.y - b.y) > 2.6) && this.all().every(r => Math.hypot(r.x - b.x, r.y - b.y) > 1.5)) this.balls.push(b);
      }
      for (const r of this.all()) { r.to = null; r.moved = false; }
      this.wave++; this.go('lob', this.sp.fly);
    }
    far(r, b) { return Math.hypot(r.x - b.x, r.y - b.y); }
    near(r, list) { return list.reduce((a, b) => (!a || this.far(r, b) < this.far(r, a) ? b : a), null); }
    /** one press in the field: run to the nearest ball nobody else has called. A helper always lets a person have it. */
    chase(i) {
      const r = this.runners[i]; if (this.phase !== 'lob' || r.to) return false;
      const has = human => this.all().filter(q => q !== r && q.to && (!human || this.seats[q.i].human)).map(q => q.to), free = b => !has(false).includes(b), mine = b => !has(true).includes(b);
      const b = this.near(r, this.balls.filter(free)) || this.near(r, this.balls.filter(mine)) || this.near(r, this.balls);
      for (const q of this.all()) if (q !== r && q.to === b && !this.seats[q.i].human) q.to = null;
      r.to = b; this.say('off', r); return true;
    }
    /** steering: x and y from -1 to 1 */
    steer(i, x, y) {
      const r = this.runners[i], l = Math.hypot(x, y); if (l < 0.15) x = y = 0; else if (l > 1) { x /= l; y /= l; }
      r.vx = x; r.vy = y; if (x || y) { r.to = null; r.moved = true; r.quiet = 0; this.idle = 0; }
    }
    step(dt) {
      if (this.half === 'field' && this.phase === 'lob') {
        const left = this.len - this.t, crew = this.all(), people = crew.filter(r => this.seats[r.i].human), called = b => crew.some(r => r.to === b);
        // helpers start with the balls that are left over once every person has one; halfway they also go for a ball nobody is near
        const spare = Math.max(0, this.balls.length - people.length), taken = crew.filter(r => r.to && !this.seats[r.i].human).length;
        if (this.t > 0.7) for (const b of this.balls) {
          const late = this.t > this.len * 0.45 && people.every(r => this.far(r, b) > 2.2); if (called(b) || (!late && taken >= spare)) continue;
          const lone = this.balls.filter(q => !called(q)).sort((a, c) => Math.min(...people.map(r => this.far(r, c)), 99) - Math.min(...people.map(r => this.far(r, a)), 99))[0], go = late ? b : lone;
          const h = crew.filter(r => !this.seats[r.i].human && !r.to).sort((a, c) => this.far(a, go) - this.far(c, go))[0]; if (h) { h.to = go; h.slow = late && !!people.length; } break;
        }
        for (const r of crew) {
          let { vx, vy } = r, v = this.sp.walk;
          if (r.to) { const d = this.far(r, r.to); if (!this.seats[r.i].human && r.slow) v *= T.rescue; v = Math.min(v, d / dt); vx = d ? (r.to.x - r.x) / d : 0; vy = d ? (r.to.y - r.y) / d : 0; } else if (!this.seats[r.i].human) vx = vy = 0;
          r.x = Math.max(-GRASS.x - 0.6, Math.min(GRASS.x + 0.6, r.x + vx * v * dt)); r.y = Math.max(1.2, Math.min(GRASS.y1 + 0.6, r.y + vy * v * dt));
        }
        if (left <= dt) this.catches();
      }
      super.step(dt);
    }
    /** every ball comes down: whoever is nearest catches it, one ball each */
    catches() {
      const free = new Set(this.all()); this.last = { scored: [], dropped: [] };
      for (const b of this.balls) { const r = this.near(b, [...free].filter(q => this.far(q, b) <= T.reach)); if (r) { free.delete(r); b.by = r.i; this.runs++; this.caught++; this.last.scored.push(r.i); this.say('catch', r); } else this.last.dropped.push(b); }
    }
    next() {
      if (this.phase === 'swap') return this.half === 'field' ? this.lob() : this.go('settle', 0.4);
      if (this.phase === 'lob') { this.idle++; this.all().forEach(r => { r.to = null; this.rest(r); }); return this.go('dive', T.dive); }
      if (this.phase === 'dive') {
        if (this.wave < (this.order.length > 4 ? 2 : T.waves)) return this.lob();
        if (this.inning >= T.innings) return this.end();
        this.inning++; this.half = 'bat'; this.up = 0; this.balls = []; this.last = null; this.batter(); return this.go('swap', T.swap);
      }
      super.next();
    }
  }
  const api = { Game, Team, SPEEDS, T, COLORS, BASES, STAND, GRASS };
  if (typeof module !== 'undefined') module.exports = api; else root.Rules = api;
})(this);
