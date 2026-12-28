// Home Run Crew: the rules. No drawing in here, so the page and the balance test (tools/homerun-sim.mjs) play the same game.
// Game is the One Button version: player 1 swings with one press, everybody else runs the bases with one tap a base.
// Team is the Teamwork version: a real pitch, and the moment of the press decides how far and which way the ball goes. The bat goes
// round while everybody else runs, and between the batting rounds the whole crew catches. One press does everything in both.
// The dog fetching the ball is the only timer, and nobody is ever out.
(function (root) {
  const COLORS = ['#414bc1', '#a23304', '#fffe30', '#a1fffb', '#9689ff', '#b09928']; // the kit's player colors; tools/homerun-art paints the crew with them
  // seconds: the ball grows, stays full, shrinks. run stretches the bases and the dog, step is how long a menu choice stays lit.
  // Teamwork: flight is a pitch from the machine to the plate, lob a throw to the field, and ease stretches how exact a press has to be
  const SPEEDS = [
    { name: 'Slow', grow: 4, full: 2.5, shrink: 1.5, run: 1.5, step: 4, flight: 2.2, lob: 4.2, ease: 1.5 },
    { name: 'Medium', grow: 3, full: 1.8, shrink: 1, run: 1, step: 3, flight: 1.6, lob: 3.4, ease: 1 },
    { name: 'Quick', grow: 2, full: 1.2, shrink: 0.8, run: 0.75, step: 2, flight: 1.1, lob: 2.8, ease: 0.75 },
  ];
  const T = { leg: 1.5, big: 6.6, good: 3.6, settle: 2, again: 1, by: 1.4, beat: 2.2, rest: 0.6, balls: 12, goal: 4, real: 0.7, grace: 0.2, cap: 420, small: 0.14, pips: 3, jog: 0.9, gap: 0.9, rush: 3.5,
    rounds: 3, tries: 3, waves: 3, swap: 3, dive: 1.5, wind: 0.8 /* the machine winds up */, ready: 2, retry: 1.5, lag: 0.06 /* a phone's press arrives this late */,
    set: 1.25 /* a runner who got set runs this much faster on the next hit */, jump: 0.6 /* after a jump for the ball that came too soon, this long until the next press counts */ };
  // Teamwork batting. In seconds either side of the ball reaching the hoop: a press inside sweet, good or touch is that kind of hit.
  const HIT = { sweet: 0.12, good: 0.3, touch: 0.5, turn: 38 /* degrees, all the way left or right */, away: 1.5 /* the dog needs this much longer when the ball goes where it isn't */, early: 0.35 /* before this part of the flight a press does nothing */ };
  // the three throws of each catching half: a ball each, big balls for two, or one giant ball for the whole crew (two points for everybody who gets a hand on it)
  const WAVES = [['one', 'one', 'two'], ['one', 'two', 'all']], EXTRA = 1.3; // EXTRA: people get set, keep running after home and catch perfectly, and each adds to the others' hits, so what they add over helpers grows with the square of how many play
  const JOG = 0.6, FILE = 0.3; // Teamwork's home run: how long a base takes next to a normal one, and seconds between two runners
  const DOG = [0, 3.2, 3.6, 6.6], FAR = [0, [7, 5], [15, 11], [20, 17]], FASTER = [1, 0.9, 0.8], STARS = [0.5, 0.8, 1.1]; // by kind of hit: seconds, and how far when exact and when only just; then each round's flight; the part of a usual game's points that earns each star
  // the field: home plate is 0, 0 and y runs away from the camera
  const BASES = [[0, 0], [5.9, 5], [0, 9.9], [-5.9, 5], [0, 0]];

  class Game {
    /** seats: six of {on, human}. A seat that is on but not human is played by a helper. say(what, runner) tells the page. */
    constructor({ real = false, speed = 0, seats, say = () => {}, rnd = Math.random }) {
      Object.assign(this, { real, sp: SPEEDS[speed], seats, say, rnd, runs: 0, left: T.balls, time: 0, hits: 0, pips: 0, idle: 0, bat: 0, swung: -9, phase: 'settle', t: 0, len: T.settle, last: null, over: false });
      this.runners = seats.map((_, i) => ({ i, at: 0, from: 0, k: 1, more: false, home: false, back: false, think: 0, tapped: -9, quiet: 0, moved: false, set: false, pace: 1 }));
    }
    get jog() { return T.jog; }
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
    leave(r) { r.from = r.at; r.at++; r.k = 0; r.pace = r.set ? T.set : 1; this.say('off', r); }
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
    open(r) { const leg = T.leg * this.sp.run; return !r.home && (this.seats[r.i].human ? this.can(r) : this.len - this.t > leg * 1.04); }

    /** is there time for runner r to reach one more base? The cards and the phones say Stay when there isn't. */
    can(r) { return !this.real || this.len - this.t >= (r.k < 1 ? 2 - r.k : 1) * T.leg * this.sp.run / (r.set ? T.set : 1); }

    step(dt) {
      if (this.over) return;
      this.time += dt; this.t += dt;
      const leg = T.leg * this.sp.run, crew = this.crew();
      if (this.phase === 'run' && crew.every(r => r.k >= 1 && !this.open(r))) this.t += dt * T.rush;
      for (const r of crew) {
        if (r.k < 1) { r.k += dt / leg / (r.back ? 0.8 : this.phase === 'homer' ? this.jog : 1) * r.pace; if (r.k >= 1) this.land(r); }
        else if (this.phase === 'homer') { if (!r.home && (r.think -= dt) <= 0) this.leave(r); }
        // a helper waits a moment, then runs only when it can get there in time
        else if (this.phase === 'run' && !this.seats[r.i].human && !r.home && (r.think -= dt) <= 0 && this.len - this.t > leg * 1.04) this.leave(r);
      }
      if (this.phase === 'pitch') this.pitching();
      else if (this.phase === 'homer') { if (crew.every(r => r.home)) this.go('beat', T.beat); }
      else if (this.t >= this.len) this.next();
    }
    pitching() {
      const { grow, full, shrink } = this.sp;
      if (!this.seats[this.bat].human && this.t > this.aim()) this.swing();
      else if (this.t >= grow + full + shrink) { this.idle++; this.miss(); }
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
        if (r.k <= 0) { r.at = r.from; r.k = 1; } // only just stepping off: they stay. (Turned round here they would never arrive, and run on past home for ever.)
        else if (r.k < 1 && this.real) { const a = r.at; r.at = r.from; r.from = a; r.k = 1 - r.k; r.back = true; }
        this.rest(r);
      }
    }
    /** a player who has gone quiet for two plays gets a helper again; the next press takes the seat back */
    rest(r) { const s = this.seats[r.i]; if (s.human) { r.quiet = r.moved ? 0 : r.quiet + 1; if (r.quiet >= 2) { s.human = false; r.quiet = 0; } } }
  }

  /** Teamwork: bat, catch, bat, catch, bat. One total for the crew, and three stars to reach for. */
  class Team extends Game {
    constructor(o) {
      super({ ...o, real: true });
      Object.assign(this, { round: 1, half: 'bat', up: 0, tries: 0, wave: 0, balls: [], caught: 0, sweet: 0, order: this.all().map(r => r.i), hit: false, side: 0, high: false, folk: new Set(this.all().map(r => r.i).filter(i => this.seats[i].human)) });
      this.runners.forEach(r => { r.grab = null; r.did = { home: 0, caught: 0, sweet: 0 }; }); this.lineup(); this.batter(); this.go('swap', T.swap);
    }
    /** somebody joins in the middle: they run now, catch from the next throw and bat from the next round */
    join(i) { if (!this.seats[i].on) { this.seats[i].on = true; this.order.push(i); const r = this.runners[i]; r.at = r.from = 0; r.k = 1; r.home = true; r.grab = false; r.did ||= { home: 0, caught: 0, sweet: 0 }; } }
    crew() { return this.all().filter(r => r.i !== this.bat || this.hit); } // the batter runs too, once the ball is hit
    people() { return this.order.filter(i => this.folk.has(i)); } // everybody who has played, also while a helper covers for them
    /** the points for one, two and three stars: a usual crew this size catches 5 each, nearly everybody gets home on every hit, and people do better than helpers */
    goals() { const n = this.order.length, usual = n * 5 + this.folk.size ** 2 * EXTRA + T.rounds * Math.max(4, n) * n * 0.9; return STARS.map(q => Math.round(usual * q / 5) * 5); }
    stars() { return this.goals().filter(n => this.runs >= n).length; }
    /** who bats this round: everybody, or with three people or fewer only they do, four times between them */
    lineup() {
      for (const r of this.runners) { if (r.swung) { this.seats[r.i].human = true; r.quiet = 0; } r.swung = false; } // someone who bats but lets the catches go still gets their turns
      const p = this.people(), few = p.length && p.length < 4, list = few ? p : this.order;
      this.line = Array.from({ length: few ? 4 : list.length }, (_, n) => list[(n + this.round - 1) % list.length]); this.up = 0;
    }
    /** the next player takes the bat. From a base they trot home first, and that is a run too. */
    batter() {
      this.bat = this.line[this.up]; this.hit = false; this.tries = 0; const r = this.runners[this.bat];
      for (const q of this.runners) q.set = false; if (r.at) { this.last = null; this.score(r); } r.at = r.from = 0; r.k = 1; r.home = r.more = false; r.moved = false;
      this.side = this.round === 1 ? 0 : [-1, 0, 1].filter(d => d !== this.side)[Math.floor(this.rnd() * 2)]; // where the dog waits
    }
    /** who bats after this one, if anybody still does this round */
    get deck() { return this.half === 'bat' ? this.line[this.up + 1] ?? null : null; }
    score(r) { super.score(r); r.did.home++; if (this.round === T.rounds) this.runs++; } // the last round counts double
    press(i, lag = 0) {
      const r = this.runners[i]; r.quiet = 0; r.moved = true; this.idle = 0; this.folk.add(i); if (this.half === 'bat') r.swung = true;
      return this.half === 'field' ? this.grab(i, lag) : i === this.bat && !this.hit ? this.swing(lag) : this.hit ? this.tap(i) : this.ready(i);
    }
    /** before the hit, a press gets a runner set, and they run faster on this hit. Once is enough, also when it takes three balls. */
    ready(i) { const r = this.runners[i]; if (r.set || !this.seats[i].on || !['swap', 'settle', 'pitch', 'by'].includes(this.phase)) return false; r.set = true; this.say('set', r); return true; }
    /** is anybody else here pressing? */
    company(i) { return this.all().some(r => r.i !== i && this.seats[r.i].human && !r.quiet); }

    // ---- the home run: a press sets a runner off, and nobody has to press
    get jog() { return JOG; }
    tap(i) {
      const r = this.runners[i]; if (this.phase === 'run' && this.again(r) && this.time - (this.off ?? -9) >= FILE * this.sp.run) { r.home = false; this.off = this.time; } // home already, and there is time: off round again
      if (this.phase !== 'homer') return super.tap(i);
      if (r.home || r.k < 1 || this.time - (this.off ?? -9) < FILE * this.sp.run) return false;
      this.leave(r); return true;
    }
    /** a person who is home can go round again while there is time; helpers stay */
    again(r) { return r.home && r.k >= 1 && this.seats[r.i].human && this.can(r); }
    open(r) { return this.again(r) || super.open(r); }
    leave(r) { if (!r.gone) { r.gone = true; this.off = this.time; } super.leave(r); }

    // ---- the pitch and the swing
    /** seconds from the machine to the hoop */
    get flight() { return this.sp.flight * FASTER[this.round - 1] * (this.high ? 1.4 : 1); }
    swing(lag = 0, auto = false) {
      const F = this.flight, k = this.sp.ease, t = this.t - lag; if (this.phase !== 'pitch' || this.time - this.swung < T.rest || t < F * HIT.early) return false;
      const e = (t - F) / k, off = Math.abs(e), kind = off <= HIT.sweet ? 3 : off <= HIT.good ? 2 : off <= HIT.touch || this.tries === T.tries - 1 ? 1 : 0; // the last try always hits
      this.swung = this.time; this.t0 = e; if (!kind) { this.say('swing'); this.last = null; this.miss(); return true; }
      const turn = Math.max(-1, Math.min(1, e / HIT.good)) * HIT.turn, a = turn * Math.PI / 180, way = Math.abs(turn) < HIT.turn / 3 ? 0 : Math.sign(turn), homer = kind === 3 && this.pips + 1 >= T.pips;
      const [near, edge] = [0, [HIT.good, HIT.touch], [HIT.sweet, HIT.good], [0, HIT.sweet]][kind], [best, least] = FAR[kind], far = best - (best - least) * Math.min(1, (off - near) / (edge - near));
      const len = homer ? 32 : far; this.hits++; this.hit = true; this.sweet += kind === 3; if (kind === 3) this.runners[this.bat].did.sweet++; if (kind === 3) this.pips = homer ? 0 : this.pips + 1;
      this.last = { kind, e, auto, turn, way, away: way !== this.side, homer, scored: [], x: Math.sin(a) * len, y: Math.cos(a) * len, air: [0, 0.9, 1.4, 1.9][kind] * (homer ? 1.4 : 1) };
      this.crew().forEach((r, n) => { r.home = r.more = false; if (r.i !== this.bat) r.moved = false; r.gone = false; r.think = homer ? (0.6 + n * FILE) * this.sp.run : (0.5 + n * 0.4) * this.sp.run; });
      if (homer) this.go('homer', 1); else { this.go('run', (DOG[kind] + (this.last.away ? HIT.away : 0)) * this.sp.run); this.say('hit'); this.leave(this.runners[this.bat]); } // the batter runs to first alone
      return true;
    }
    miss() { this.tries++; this.go('by', 1.2); }
    pitching() {
      const F = this.flight, k = this.sp.ease;
      if (!this.seats[this.bat].human) { if (this.t >= F + this.plan * k) this.swing(); } // a helper hits well, never perfectly: a home run is up to the people
      else if (this.t >= F + HIT.touch * k) {
        const r = this.runners[this.bat]; this.idle++;
        if (this.tries === T.tries - 1 && (r.moved || this.company(this.bat))) return this.swing(0, true); // the last ball always goes, so the runners never lose their turn
        if (!r.moved && r.quiet && this.company(this.bat)) { this.seats[this.bat].human = false; r.quiet = 0; } // a phone put down: a helper takes the next ball
        this.last = null; this.miss();
      }
    }
    settle(first) { this.go('settle', first ? T.ready : T.retry); this.high = this.round === T.rounds && this.rnd() < 0.3; this.plan = (0.15 + this.rnd() * 0.12) * (this.rnd() < 0.5 ? -1 : 1); }
    after(missed) {
      if (missed && this.tries < T.tries) return this.settle();
      if (missed) this.rest(this.runners[this.bat]);
      if (++this.up < this.line.length) { this.batter(); return this.settle(true); }
      if (this.round === T.rounds) return this.end();
      this.half = 'field'; this.wave = 0; this.balls = []; this.hit = true; for (const r of this.runners) { r.at = r.from = 0; r.k = 1; r.home = r.more = r.back = false; r.grab = null; } this.go('swap', T.swap);
    }
    fetched() { super.fetched(); this.len = this.last.scored.length ? 1.6 : 1.1; }

    // ---- the catching half: a ball for everybody, and at the end one big ball for two
    lob() {
      this.wave++; const all = this.order.filter(i => this.seats[i].on), k = this.sp.ease, first = this.sp.lob * (this.round > 1 ? 0.85 : 1); this.balls = [];
      const kind = WAVES[Math.min(this.round, WAVES.length) - 1][this.wave - 1];
      if (kind === 'all') this.balls.push({ who: all, at: first + 0.6 * k, got: [], big: true, all: true });
      else if (kind === 'one') all.forEach((_, n) => { const i = all[(n + this.wave * 2) % all.length]; this.balls.push({ who: [i], at: first + n * 0.6 * k, got: [], big: false }); });
      else { const wake = i => this.seats[i].human ? this.runners[i].quiet ? 0 : 2 : 1, line = [...all].sort((a, b) => wake(b) - wake(a)); /* people who press share a ball; a phone put down shares with a helper */ for (let n = 0; line.length; n++) this.balls.push({ who: line.splice(0, line.length === 3 ? 3 : 2), at: first + n * 0.9 * k, got: [], big: true }); }
      for (const r of this.all()) { r.grab = null; r.jump = -9; r.fine = r.moved = false; r.sure = this.rnd() < 0.85; r.late = this.rnd() * 0.15 * k; } this.last = { scored: [], dropped: [], fine: 0 };
      this.go('lob', this.balls[this.balls.length - 1].at + HIT.good * k + 0.15);
    }
    ballOf(i) { return this.balls.find(b => b.who.includes(i)); }
    grab(i, lag = 0) {
      const r = this.runners[i], b = this.ballOf(i), k = this.sp.ease; if (this.phase !== 'lob' || r.grab !== null || !b) return false;
      const e = (this.t - lag - b.at) / k; if (e < -0.9 || this.time - r.jump < T.jump * k) return false; // far too soon, or still in the air: it doesn't count against anybody
      if (e < -HIT.good) { r.jump = this.time; this.say('jump', r); return true; } // too soon is a jump, and there is time for one more press
      r.grab = e <= HIT.good; if (!r.grab) { this.say('drop', r); return true; }
      r.fine = Math.abs(e) <= HIT.sweet && r.jump < 0 && this.seats[i].human; // a perfect catch is one point more, and up to the people like a home run
      b.got.push(i); this.caught++; r.did.caught++; r.did.sweet += r.fine; this.runs += (b.all ? 2 : !b.big || b.got.length === 1 ? 1 : 0) + r.fine; this.last.scored.push(i); if (r.fine) this.last.fine++;
      const full = b.big && b.got.length === b.who.length; if (full && !b.all) this.runs += 2; this.say(full ? 'both' : 'catch', r); return true;
    }
    step(dt) {
      if (this.phase === 'lob') for (const b of this.balls) for (const i of b.who) {
        const r = this.runners[i]; if (r.grab !== null) continue;
        if (!this.seats[i].human) { if (this.t >= b.at + r.late && (r.sure || (b.big && !b.all))) this.grab(i); }
        if (r.grab === null && this.t > b.at + (HIT.good + T.lag) * this.sp.ease) { r.grab = false; this.say('drop', r); }
      }
      if (this.phase === 'lob') for (const b of this.balls) if (!b.down && b.who.every(i => this.runners[i].grab !== null)) { b.down = true; if (!b.got.length) this.last.dropped.push(b); }
      super.step(dt);
    }
    next() {
      if (this.phase === 'swap') return this.half === 'field' ? this.lob() : this.settle(true);
      if (this.phase === 'lob') { this.idle++; this.all().forEach(r => this.rest(r)); return this.go('dive', T.dive); }
      if (this.phase === 'dive') {
        if (this.wave < T.waves) return this.lob();
        this.round++; this.half = 'bat'; this.balls = []; this.last = null; this.lineup(); this.batter(); return this.go('swap', T.swap);
      }
      super.next();
    }
  }
  const api = { Game, Team, SPEEDS, T, HIT, COLORS, BASES };
  if (typeof module !== 'undefined') module.exports = api; else root.Rules = api;
})(this);
