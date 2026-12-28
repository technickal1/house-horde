// Fence Hoppers: the rules of a run. No drawing and no sound in here, so tests and the balance bot use it too.
// Distances are world units along the run ("d"), times are seconds. Lanes are -1, 0, 1.
export const LANE = 2.4;             // width of a lane
const AWAY = 20;                     // seconds without a press: that player has put the remote or phone down, and the team stops waiting for them
export const DOWN = 5;               // caps a rider grabs to earn their way back down before the fence
export const HOP_AT = 0.30;          // the ideal press: this long before the fence
export const FENCE_H = 2.0;
export const PLAT_H = 1.5;           // height of things you can run on
const JUMP_H = 2.15, JUMP_T = 0.62;
const G = 8 * JUMP_H / (JUMP_T * JUMP_T), VY = 4 * JUMP_H / JUMP_T;
const SLIDE_T = 0.62, LANE_T = 0.13;
const YARD_T = 11.5;                 // seconds from one fence to the next
const CLOSE = 0.17;                  // leave a jump, slide or dodge this late and it's a close call: bonus caps and a little breathing room

export const SKILLS = {
  little: { name: 'Little ones', v0: 8.5, v1: 13.5, perfect: 0.17, good: 0.3, hit: 26, regen: 2.0, tire: 0, row: 1.7, rowMin: 1.3, help: true }, // everyone gets the helper
  easy: { name: 'Easy', v0: 10, v1: 17, perfect: 0.13, good: 0.27, hit: 24, regen: 2.6, tire: 0.08, row: 1.5, rowMin: 1.0 },
  normal: { name: 'Normal', v0: 12.5, v1: 23, perfect: 0.095, good: 0.21, hit: 32, regen: 1.9, tire: 0.11, row: 1.25, rowMin: 0.78 },
  wild: { name: 'Wild', v0: 16, v1: 29, perfect: 0.075, good: 0.17, hit: 38, regen: 1.4, tire: 0.09, row: 1.05, rowMin: 0.66 },
};
SKILLS.today = { ...SKILLS.normal, name: '📅 Today’s run', day: true }; // the same yards for everyone, and new ones tomorrow

// What each yard is made of: things to jump (low), slide under (high), go round (block), run on top of (plat), and
// things that come at you (mover). pay multiplies the bottle caps.
export const YARDS = {
  lawn: { name: 'Front Lawn', pay: 1, risk: 0, low: ['gnomes', 'sprinkler', 'flowerpots'], high: ['washing', 'arbor'], block: ['hedge', 'shed'], plat: 'table', mover: null },
  pool: { name: 'Pool Party', pay: 1, risk: 0, low: ['floaty', 'cooler', 'flamingo'], high: ['noodles', 'volley'], block: ['umbrella', 'lifeguard'], plat: 'deck', slick: 'slipmat', mover: 'beachball' },
  veggie: { name: 'Veggie Jungle', pay: 1, risk: 0, low: ['cabbages', 'carrots', 'watercan'], high: ['beanpoles', 'sunflowers'], block: ['pumpkin', 'scarecrow'], plat: 'planter', mover: null },
  toys: { name: 'Toy Box', pay: 1, risk: 0, low: ['blocks', 'ducky', 'crayons'], high: ['swingbar', 'blockbridge'], block: ['stackrings', 'toychest'], plat: 'train', mover: 'windup' },
  dogs: { name: 'Dog Yard', pay: 2, risk: 1, low: ['bowl', 'bone', 'tennis'], high: ['agility', 'bonearch'], block: ['doghouse', 'hydrant'], plat: 'kennel', mover: 'dog' },
  party: { name: 'Lantern Party', pay: 2, risk: 1, low: ['presents', 'drums', 'cooler'], high: ['lanterns', 'limbo'], block: ['grill', 'cake', 'burger'], plat: 'buffet', mover: 'pinata' },
};
// yards that turn up a little later in a run (after this many fences)
const LATER = { snow: 2, camp: 3, pirate: 4, spooky: 6, moon: 9 };
Object.assign(YARDS, {
  snow: { name: 'Snow Day', pay: 1, risk: 0, low: ['snowballs', 'sled', 'penguins'], high: ['candyarch', 'icebranch'], block: ['snowman', 'igloo'], plat: 'snowwall', slick: 'iceslide', mover: 'snowball' },
  camp: { name: 'Campout', pay: 1, risk: 0, low: ['campfire', 'logs', 'marshmallows'], high: ['hammock', 'tarp'], block: ['tent', 'backpack'], plat: 'biglog', mover: null },
  spooky: { name: 'Spooky Yard', pay: 2, risk: 1, low: ['jacks', 'candlerow', 'slime'], high: ['webarch', 'batline'], block: ['bigjack', 'ghost', 'cauldron'], plat: 'haybales', mover: 'spook' },
  moon: { name: 'Moon Yard', pay: 2, risk: 1, low: ['moonrocks', 'rover', 'peeker'], high: ['lasers', 'solar'], block: ['lander', 'cardrocket', 'alien'], plat: 'cargo', mover: 'saucer', float: 0.66 }, // everyone floats: gravity is two thirds
  pirate: { name: 'Pirate Sandbox', pay: 2, risk: 1, low: ['sandcastle', 'treasure', 'crab'], high: ['pirateflag', 'wheelarch'], block: ['barrels', 'cannon', 'parrot'], plat: 'jetty', mover: 'barrelroll' },
});
const SAFE_YARDS = Object.keys(YARDS).filter(k => !YARDS[k].risk), RISKY = Object.keys(YARDS).filter(k => YARDS[k].risk);

export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// where each seat runs inside the pack: a little ahead or behind, so six runners can share three lanes
const SEAT_D = [0, -1.0, 1.2, -1.8, 2.2, 0.1];

const ITEMS = ['jam', 'bubble', 'soda', 'springs', 'kite'];
const BOUNCE = { tu: 0.55, td: 0.62, h: 5 }, bounceY = t => t < BOUNCE.tu ? BOUNCE.h * (1 - (1 - t / BOUNCE.tu) ** 2) : BOUNCE.h * Math.max(0, 1 - ((t - BOUNCE.tu) / BOUNCE.td) ** 2);

export class Run {
  constructor({ seats = [0], skill = 'normal', seed = 1, rivals = false } = {}) {
    this.r = rng(seed); this.S = SKILLS[skill] || SKILLS.normal; this.skill = skill; this.rivals = rivals; this.seed = seed; this.grace = 0;
    this.dist = 0; this.time = 0; this.v = 0; this.boost = 0; this.slow = 0;
    this.fences = 0; this.caps = 0; this.score = 0; this.gap = 75; this.stars = 0; this.tog = this.togN = 0; this.big = null; this.over = false; this.overT = 0;
    this.magnet = 0; this.fizz = 0; this.charge = null; // power-ups the whole team shares, seconds left
    this.obs = []; this.coins = []; this.items = []; this.hoops = []; this.balloons = []; this.sections = []; this.events = [];
    this.players = seats.map((id, i) => this.newPlayer(id, i, seats.length));
    this.lastYard = 'lawn'; this.recent = ['lawn'];
    this.addYard('lawn', -14, 9.6 * this.S.v0 + 14, { first: true });
  }
  newPlayer(id, i, n) {
    return { id, i, off: n > 1 ? SEAT_D[i] || 0 : 0, lane: n > 1 ? [0, -1, 1, 0, -1, 1][i] : 0, x: 0, y: 0, vy: 0, act: 'run', t: 0, arc: null, safe: 0, dizzy: 0, buf: null, bufT: 0,
      hop: null, last: this.time || 0, rideHop: null, climb: 0, streak: 0, closeN: 0, lat: 0, bubble: false, spring: 0, kite: 0, glide: false, on: null, lean: 0, leanT: 0, floor: 0,
      stats: { caps: 0, perfect: 0, good: 0, stumble: 0, crash: 0, grabs: 0, bestStreak: 0, close: 0, bounce: 0, big: 0, risky: 0, smash: 0, slick: 0 } };
  }
  addPlayer(id) { // someone joins in the middle: they ride until the next fence
    const p = this.newPlayer(id, this.players.length, this.players.length + 1); this.players.push(p);
    p.off = SEAT_D[p.i] || 0; if (this.active().length) this.ride(p); return p;
  }
  removePlayer(id) {
    const k = this.players.findIndex(p => p.id === id); if (k < 0) return;
    const [gone] = this.players.splice(k, 1);
    for (const p of this.players) if (p.act === 'ride' && p.on === gone) { const c = this.active()[0]; if (c) p.on = c; else { p.act = 'run'; p.on = null; p.y = 0; p.safe = 2; } }
  }
  active() { return this.players.filter(p => p.act !== 'ride'); }
  here(p) { return this.time - p.last < AWAY; } // somebody is holding that remote or phone
  emit(k, o) { this.events.push(Object.assign({ k }, o)); }
  level() { return this.fences * 0.72; } // how far along, for speed and difficulty
  baseSpeed() { const S = this.S; return S.v1 - (S.v1 - S.v0) * Math.exp(-this.level() / 14); }
  yardNow() { return this.sections.find(s => this.dist < s.b) || this.sections[this.sections.length - 1]; }
  loves(p) { return !!p.loves && !this.big && this.yardNow().yard === p.loves; } // every runner has a favourite yard, where the caps they pick up count double
  gravity() { const s = this.yardNow(); return s && YARDS[s.yard].float || 1; }
  pay() { const s = this.yardNow(); return s ? YARDS[s.yard].pay : 1; }

  // ---------- building the track ----------
  addYard(yard, a, len, o = {}) {
    if (this.S.day) this.r = rng(this.seed + (this.made = (this.made || 0) + 1) * 7919 + Object.keys(YARDS).indexOf(yard) * 104729); // the same choices always lead to the same yards
    const s = { yard, a, b: a + len, sky: !!o.sky, choices: null, golden: false, passed: false, n: this.sections.length };
    this.sections.push(s);
    if (!o.skipFence) {
      // three different yards over the fence, one of them a risky one that pays double (not on the very first fence)
      const pool = SAFE_YARDS.filter(y => y !== yard && (LATER[y] || 0) <= this.fences), ch = [];
      while (ch.length < 3 && pool.length) ch.push(pool.splice(this.r() * pool.length | 0, 1)[0]);
      if (this.fences + (o.sky ? 1 : 0) >= 1) { const rk = RISKY.filter(y => y !== yard && (LATER[y] || 0) <= this.fences); ch[this.r() * 3 | 0] = rk[this.r() * rk.length | 0]; }
      s.choices = ch;
    }
    if (!o.sky && !o.first && this.fences % 6 === 5) { s.charge = 3; s.dashes = 0; } // every sixth yard Clipper goes wild
    if (!o.sky && !o.first && this.fences % 6 === 2) s.dig = { got: 0, all: 0, path: [] }; // and halfway between, Digby the mole runs off with a sack of caps
    if (!o.sky && !o.first && this.fences % 6 === 0 && this.fences) s.party = { got: 0, rows: 0 }; // and once he's been shaken off, a yard full of balloons to pop
    if (!o.sky) this.fill(s, o);
    this.lastYard = yard;
    this.emit('yard', { s });
    return s;
  }
  fill(s, o) {
    const r = this.r, S = this.S, Y = YARDS[s.yard], v = this.baseSpeed(), f = this.level();
    const hard = Math.min(1, f / 22) + (Y.risk ? 0.18 : 0);
    let d = Math.max(s.a, this.dist) + v * (o.first ? 3.2 : 2.5), lane = 0, n = 0;
    const end = s.b - v * 1.45;                      // a clear run-up to every fence
    const lock = [null, null, null];                 // lanes taken by something long, until this distance
    const step = () => Math.max(S.rowMin, S.row - f * 0.018 - (Y.risk ? 0.08 : 0)) * v * (0.92 + r() * 0.22) * (Y.float ? 1.38 : 1); // floaty jumps need more room
    const busy = [d, d, d], dull = L => d - busy[L + 1] > v * (S.help ? 3.6 : 2.6); // where each lane last had something in it: nobody should just run along for long
    let powered = false;
    if (s.charge) for (; d < end; d += v * 0.9) { const L = (r() * 3 | 0) - 1; for (let q = 0; q < 4; q++) this.coin(d + q * 1.7, L, 0.6); } // nothing in the way but Clipper
    if (s.party) for (let hi = false; d < end; d += v * 0.62) { // balloons low enough to run through, or high enough to jump for; more of them than one runner can reach
      s.party.rows++; if (r() < 0.62) lane = lane ? 0 : r() < 0.5 ? -1 : 1; hi = !hi && r() < 0.55;
      const all = [lane, ...[-1, 0, 1].filter(L => L !== lane && r() < 0.42)]; all.forEach((L, i) => this.balloons.push({ d: d + i * 0.4, lane: L, y: (i ? r() < 0.4 : hi) ? 3.0 : 1.25, s, got: false }));
    }
    if (s.dig) { // follow the trail: lane to lane, hopping what is in the way, with plenty to do in the lanes beside it too
      const P = s.dig.path, hops = [], idle = (L, q) => q - busy[L + 1] > v * 2.6; s.dig.a = d; P.push({ d, lane });
      while (d < end) {
        const len = v * (1.15 + r() * 0.5), mid = d + len * 0.55, was = P.length, calm = this.players.length === 1 && this.fences < 9; let shut = S.help || calm; // little ones, and anyone alone early on, never get a dead end here
        if (mid < end) for (const L of [-1, 0, 1]) if (L === lane ? !calm && was > 1 && (idle(L, mid) || r() < 0.3) : idle(L, mid) || r() < 0.55) { // in the trail itself, only things to hop
          const w = L === lane ? 0 : r(), t = w < 0.45 ? 'low' : w < 0.8 || shut ? 'high' : 'block'; if (t === 'block') shut = true;
          this.put(t, Y[t], L, mid, s); busy[L + 1] = mid; if (L === lane) hops.push(mid);
        }
        d += len; if (d < end) { lane = lane ? (r() < 0.7 ? 0 : lane) : r() < 0.5 ? -1 : 1; P.push({ d, lane }); }
      }
      s.dig.b = end; for (let q = s.dig.a; q < end; q += 1.75) { const c = this.coin(q, this.digX(s, q) / LANE, 0.6 + hops.reduce((y, m) => Math.max(y, 1.75 * (1 - ((q - m) / 4.4) ** 2)), 0)); c.dig = s.dig; s.dig.all++; }
    }
    while (d < end) {
      const free = L => !lock[L + 1] || lock[L + 1] < d;
      // the way through: every row has one lane that a runner can take
      let next = r() < 0.62 ? lane + (r() < 0.5 ? -1 : 1) : lane;
      if (next < -1 || next > 1) next = 0;
      if (!free(next)) next = free(lane) ? lane : [0, -1, 1].find(free) ?? lane;
      const early = o.first && n < 2, row = {}, stuck = !free(next);
      // beside something long there's nowhere to dodge to, so a lane with no open neighbour never gets a dead end
      const boxed = [-1, 0, 1].filter(L => ![L - 1, L + 1].some(q => Math.abs(q) < 2 && free(q)));
      // something long to run along the top of
      if (Y.slick && !early && r() < 0.24 && free(next) && d + v * 1.8 < end) { // something slippery: down you go, on your tummy, faster and faster
        const len = Math.max(9, Math.round(v * 1.05 / 3) * 3); this.obs.push({ t: 'slick', kind: Y.slick, lane: next, d: d + len / 2, len, h: 0, s });
        for (let q = 1; q < len; q += 1.4) this.coin(d + q, next, 0.5);
        lock[next + 1] = d + len + v * 0.8; row[next] = 1; // room to land after the splash
      } else if (!early && r() < 0.26 && free(next) && d + v * 2.0 < end) {
        const len = Math.max(9, Math.round(v * (1.1 + r() * 0.8) / 3) * 3), ramp = r() < 0.6; // built from pieces 3 long
        this.obs.push({ t: 'plat', kind: Y.plat, lane: next, d: d + len / 2, len, h: PLAT_H, ramp: ramp ? 3 : 0, s });
        for (let q = 1.2; q < len - 1; q += 1.7) this.coin(d + q, next, PLAT_H + 0.6);
        lock[next + 1] = d + len + v * 0.45;
        row[next] = 1;
      } else {
        const x = r(); let act = 'free'; if (stuck) { d += step(); n++; continue; }
        if (early) act = n === 0 ? 'low' : 'high'; else if (x < 0.32 + hard * 0.06) act = 'low'; else if (x < 0.56 + hard * 0.12) act = 'high';
        const tramp = act === 'free' && !early && n > 0 && d + v * 3.2 < end && r() < 0.42;
        if (act === 'free' && !tramp && !early && dull(next)) act = r() < 0.55 ? 'low' : 'high';
        if (act !== 'free') this.put(act, act === 'low' ? Y.low : Y.high, next, d, s);
        row[next] = 1;
        if (tramp) { // a trampoline, and the arc of caps it throws you through
          this.obs.push({ t: 'tramp', kind: 'tramp', lane: next, d, len: 1.8, h: 0.5, s });
          for (let q = 0; q < 9; q++) { const t = 0.16 + q * 0.115; this.coin(d + t * v, next, 0.7 + bounceY(t), 1, true); }
        } else if (r() < 0.8) { // caps show the way
          const y0 = 0.6, k = 5, gap = 1.7;
          for (let q = 0; q < k; q++) { const off = (q - (k - 1) / 2) * gap; this.coin(d + off, next, act === 'low' ? y0 + 1.75 * Math.max(0, 1 - (off / 4.4) ** 2) : y0 * (act === 'high' ? 0.75 : 1)); }
        }
      }
      // the other lanes
      let blocks = 0;
      for (const L of [-1, 0, 1]) {
        if (row[L] || !free(L)) continue;
        const x = r(), fill = 0.5 + hard * 0.38; if (x > fill && !dull(L)) continue;
        const w = r();
        if (early) { this.put(n === 0 ? 'low' : 'high', n === 0 ? Y.low : Y.high, L, d, s); continue; }
        if (w < 0.5 && blocks < 2 && !boxed.includes(L)) {
          blocks++;
          if (Y.mover && r() < 0.35 && d + v * 1.4 < end) {
            this.obs.push({ t: 'mover', kind: Y.mover, lane: L, d, d0: d, len: 1.6, h: 2.2, k: 0.32, s }); lock[L + 1] = d + v * 1.3;
          } else this.put('block', Y.block, L, d, s);
        } else this.put(w < 0.76 ? 'low' : 'high', w < 0.76 ? Y.low : Y.high, L, d, s);
      }
      if (!powered && !o.first && n >= 2 && r() < 0.2) { powered = true; this.items.push({ kind: ITEMS[r() * ITEMS.length | 0], d: d + step() * 0.5, lane: next, y: 1, got: false }); }
      for (const o of this.obs) if (o.s === s) busy[o.lane + 1] = Math.max(busy[o.lane + 1], o.d + o.len / 2);
      lane = next; n++; d += step();
    }
    // the reward for a perfect hop: an arc of caps only a high jump reaches, in every lane
    const vh = v * 1.12;
    for (const L of [-1, 0, 1]) for (let q = 0; q < 7; q++) {
      const t = 0.12 + q * 0.11, tu = 0.3;
      this.coin(s.b + t * vh, L, 0.5 + 4.8 * (t < tu ? 1 - ((tu - t) / (HOP_AT + tu)) ** 2 : 1 - ((t - tu) / 0.95) ** 2), 1, true);
    }
  }
  put(t, kinds, lane, d, s) {
    const kind = kinds[this.r() * kinds.length | 0];
    this.obs.push({ t, kind, lane, d, len: t === 'block' ? 2.0 : t === 'low' ? 0.9 : 0.5, h: t === 'low' ? 0.85 : 2.6, s });
  }
  coin(d, lane, y, n = 1, air = false) { const c = { d, lane, x: lane * LANE, y, n, air, got: false }; this.coins.push(c); return c; }
  digX(s, d) { // where the mole's trail is at this distance
    const P = s.dig.path; let i = P.length - 1; while (i > 0 && P[i].d > d) i--; if (!i) return P[0].lane * LANE;
    const u = Math.min(1, (d - P[i].d) / 5); return (P[i - 1].lane + (P[i].lane - P[i - 1].lane) * u * u * (3 - 2 * u)) * LANE;
  }

  // ---------- what a player does: 'l' 'r' 'u' 'd' ----------
  input(id, a) {
    const p = this.players.find(q => q.id === id); if (!p || this.over) return; p.last = this.time;
    if (p.act === 'ride') { // a rider leans out to grab caps from the next lane, and hops at the fence with everyone else
      if (a === 'l' || a === 'r') { p.lean = a === 'l' ? -1 : 1; p.leanT = 0.9; this.emit('lean', { p }); }
      else if (a === 'u' && !this.big) {
        const s = this.yardNow(), tau = this.toFence(p.on);
        if (tau >= 0 && tau < JUMP_T + 0.02 && !(p.rideHop && p.rideHop.s === s)) { const ok = Math.abs(tau - HOP_AT - p.lat) <= this.S.good; p.rideHop = { s, ok }; this.emit('ridehop', { p, ok }); }
      }
      return;
    }
    if (a === 'l' || a === 'r') {
      const to = p.lane + (a === 'l' ? -1 : 1);
      if (to < -1 || to > 1) { this.emit('edge', { p, dir: to }); return; }
      // running sideways into something solid: bounce back, and the mower gains a little
      const pd = this.dist + p.off;
      if (!this.big && p.safe <= 0 && this.obs.some(o => (o.t === 'block' || o.t === 'plat') && !o.smashed && this.fizz <= 0 && o.lane === to && Math.abs(o.d - pd) < o.len / 2 + 0.2 && p.y < (o.t === 'plat' ? this.topOf(o, pd) - 0.45 : o.h - 0.3))) {
        this.gap -= this.S.hit * 0.25 / Math.sqrt(this.players.length); p.safe = 0.35; this.emit('bump', { p, dir: to }); return;
      }
      const from = p.lane; p.lane = to; this.emit('lane', { p, dir: a === 'l' ? -1 : 1 });
      const c = this.charge; if (c && c.go && !c.hit && c.lanes.includes(from) && !c.lanes.includes(to) && c.z < p.off && c.z > p.off - 14) this.close(p, c);
      const o = !this.big && p.act !== 'hop' && p.safe <= 0 && this.obs.find(q => q.lane === from && !q['near' + p.id] && (q.t === 'block' || q.t === 'mover' || (q.t === 'plat' && !q.ramp && p.y < 1)) && q.d - q.len / 2 > pd && q.d - q.len / 2 - pd < this.v * (q.t === 'mover' ? 1 + q.k : 1) * 0.24 + 0.3);
      if (o) { o['near' + p.id] = true; this.close(p, o); }
      return;
    }
    if (this.big) return;
    if (a === 'u') {
      const s = this.yardNow(), tau = s && s.choices && !s.passed ? (s.b - this.dist - p.off) / Math.max(1, this.v) : 9;
      if (tau >= 0 && tau < JUMP_T + 0.02 && !p.hop) { if (p.act !== 'jump' || p.y < 0.5) return this.judge(p, tau, s); p.buf = 'u'; p.bufT = 0.2; return; }
      if (p.act === 'run' || p.act === 'slide') this.jump(p); else { p.buf = 'u'; p.bufT = 0.18; }
    } else if (a === 'd') {
      if (p.act === 'run') this.slide(p);
      else if (p.act === 'jump') { p.vy = Math.min(p.vy, -20); p.buf = 'd'; p.bufT = 0.4; }
      else if (p.arc && p.crossed) { p.act = 'jump'; p.arc = null; p.vy = -20; p.buf = 'd'; p.bufT = 0.6; }
    }
  }
  jump(p) {
    p.act = 'jump'; p.vy = p.spring > 0 || p.kite > 0 ? VY * 1.32 : VY; p.t = 0; this.emit('jump', { p });
    if (p.kite > 0 && this.toFence(p) > 1.7) { // a line of caps to float along
      const pd = this.dist + p.off, v = Math.max(1, this.v); for (let i = 0; i < 6; i++) this.coin(pd + v * (0.42 + i * 0.16), p.lane, 3.7 - i * 0.24, 1, true);
      this.coins.sort((a, b) => a.d - b.d);
    }
  }
  toFence(p) { const s = this.yardNow(); return s && s.choices && !s.passed ? (s.b - this.dist - p.off) / Math.max(1, this.v) : 9; } // seconds
  slide(p) { p.act = 'slide'; p.t = 0; this.emit('slide', { p }); }
  close(p, o) { p.closeN++; p.stats.close++; const n = 2 * this.pay(); this.caps += n; p.stats.caps += n; this.score += 20; this.gap = Math.min(100, this.gap + 3 / Math.sqrt(this.players.length)); this.emit('close', { p, o, n: p.closeN }); }
  // how good was that hop?
  judge(p, tau, s) {
    const S = this.S, raw = tau - HOP_AT, err = raw - p.lat, e = Math.abs(err);
    // TVs and phones add a delay; each player's own usual lateness is learned, a little at a time
    if (Math.abs(raw) < 0.3) p.lat = Math.max(-0.12, Math.min(0.12, p.lat + (raw - p.lat) * 0.2));
    const how = e <= S.perfect ? 'perfect' : e <= S.good ? 'good' : 'stumble';
    this.launch(p, how, tau, err > 0 ? 'early' : 'late');
  }
  launch(p, how, tau, side) {
    p.hop = { how, tau, at: this.time, side }; p.act = 'hop'; p.t = 0; p.crossed = false; p.buf = null;
    p.arc = how === 'perfect' ? { tu: tau + 0.3, td: 0.62, h: 4.8 } : how === 'good' ? { tu: Math.max(0.18, tau + 0.1), td: 0.5, h: 3.1 } : { tu: Math.max(0.14, tau), td: 0.48, h: 2.7 };
    p.arc.y0 = p.y;
    const n = Math.sqrt(this.players.length);
    if (how === 'perfect') {
      p.streak++; p.stats.perfect++; p.stats.bestStreak = Math.max(p.stats.bestStreak, p.streak);
      this.gap = Math.min(100, this.gap + 22 / n); this.boost = Math.max(this.boost, 2.2); this.score += 100 * Math.min(5, p.streak);
    } else if (how === 'good') { p.streak = 0; p.stats.good++; this.score += 40; this.gap = Math.min(100, this.gap + 4 / n); }
    else { p.streak = 0; p.stats.stumble++; this.gap -= this.S.hit * 0.5 / this.players.length; }
    this.emit('hop', { p, how, side, streak: p.streak });
  }
  ride(p) {
    const c = this.active().filter(q => q !== p).sort((a, b) => this.players.filter(z => z.on === a).length - this.players.filter(z => z.on === b).length || Math.abs(a.lane - p.lane) - Math.abs(b.lane - p.lane))[0];
    if (!c) return false;
    p.act = 'ride'; p.on = c; p.arc = null; p.lean = 0; p.climb = 0; p.t = 0; this.emit('ride', { p, on: c }); return true;
  }
  hopDown(p, hop) { // off a teammate's back and into a lane beside them: the one with the least in the way
    const c = p.on, pd = this.dist + p.off, v = Math.max(1, this.v), full = L => this.obs.filter(o => o.lane === L && (o.t === 'block' || o.t === 'plat' || o.t === 'mover') && o.d + o.len / 2 > pd + v * 0.6 && o.d - o.len / 2 < pd + v * 2.4).length + (L === c.lane ? 0.5 : 0);
    p.act = 'hop'; p.on = null; p.hop = hop; p.arc = { tu: 0.3, td: 0.5, h: Math.max(3.4, c.y + 1), y0: c.y }; p.t = 0; p.crossed = true; p.climb = 0; p.safe = 1.8;
    p.lane = [0, -1, 1].map(q => c.lane + q).filter(q => q >= -1 && q <= 1).sort((a, b) => full(a) - full(b))[0]; this.emit('back', { p, early: !hop });
  }
  crash(p, o) {
    if (p.bubble) { p.bubble = false; p.safe = 1.2; this.emit('pop', { p, o }); return; }
    p.stats.crash++; p.streak = 0; p.closeN = 0;
    const n = this.players.length;
    this.gap -= this.S.hit * (p.help ? 0.5 : 1) * (n > 1 ? 1.05 / n + 0.05 : 1);
    this.emit('crash', { p, o });
    p.arc = null; p.vy = 0;
    if (n > 1 && this.ride(p)) { for (const z of this.players) if (z.act === 'ride' && z.on === p) z.on = p.on; return; } // whoever was on their back comes along
    p.dizzy = 0.7; p.safe = p.blink = 1.7; p.act = 'run'; this.slow = 0.7;
  }
  topOf(o, pd) { // the height of a long thing under this distance (its ramp slopes up)
    const q = pd - (o.d - o.len / 2); return o.ramp && q < o.ramp ? Math.max(0, q / o.ramp) * o.h : o.h;
  }

  // ---------- one step ----------
  step(dt) {
    if (this.over) { this.overT += dt; this.v *= Math.exp(-3 * dt); this.dist += this.v * dt; return; }
    this.time += dt;
    this.boost = Math.max(0, this.boost - dt); this.slow = Math.max(0, this.slow - dt); this.magnet = Math.max(0, this.magnet - dt); this.fizz = Math.max(0, this.fizz - dt);
    if (this.fizz > 0) { const s = this.yardNow(); if (s.choices && !s.passed && s.b - this.dist < this.baseSpeed() * 1.9) { this.fizz = 0; for (const p of this.players) p.safe = Math.max(p.safe, 0.8); } } // calm down in time for the fence
    const want = this.baseSpeed() * (this.big ? 1.9 : this.fizz > 0 ? 1.55 : this.slow > 0 ? 0.55 : this.boost > 0 ? 1.18 : 1);
    this.v += (want - this.v) * Math.min(1, dt * (this.time < 1.5 ? 2.5 : 5));
    const before = this.dist; this.dist += this.v * dt; this.score += this.v * dt;
    if (!this.big) this.gap = Math.min(100, this.gap + Math.max(-3.2, this.S.regen - this.level() * 0.075 - Math.max(0, this.level() - 9) * this.S.tire) * dt);
    for (const p of this.players) this.stepPlayer(p, dt);
    for (const p of this.players) if (p.help || this.S.help) this.helpOut(p);
    this.stepCharge(dt);
    this.fenceCheck(before);
    this.pick(dt);
    if (this.big && this.dist >= this.big.end) { this.big = null; for (const p of this.players) { p.act = 'run'; p.arc = null; p.y = 0; p.hop = null; p.safe = 1; } this.emit('bigland', {}); }
    if (this.fences < this.grace) this.gap = Math.max(this.gap, 6); // a family's very first run: Clipper gets close, but not that close
    if (this.gap <= 0) { this.gap = 0; this.over = true; this.emit('over', {}); }
    // forget what is behind
    const b = this.dist - 14; let k = 0;
    while (k < this.obs.length && this.obs[k].d + this.obs[k].len < b - 8) k++;
    if (k) for (const o of this.obs.splice(0, k)) this.emit('drop', { o });
    for (const list of [this.coins, this.items]) { let j = 0; while (j < list.length && list[j].d < b) j++; if (j) for (const o of list.splice(0, j)) this.emit('drop', { o }); }
    while (this.sections.length > 1 && this.sections[0].b < b - 10) this.emit('dropyard', { s: this.sections.shift() });
  }
  stepPlayer(p, dt) {
    p.t += dt; p.safe = Math.max(0, p.safe - dt); p.blink = Math.max(0, (p.blink || 0) - dt); p.dizzy = Math.max(0, p.dizzy - dt); p.spring = Math.max(0, p.spring - dt); p.kite = Math.max(0, p.kite - dt); p.glide = false; p.bufT -= dt; if (p.bufT <= 0) p.buf = null;
    if (p.act === 'ride') { p.leanT -= dt; if (p.leanT <= 0) p.lean = 0; p.x = p.on.x; p.lane = p.on.lane; p.y = p.on.y; return; }
    const tx = p.lane * LANE, sp = LANE / LANE_T * dt; p.x += Math.max(-sp, Math.min(sp, tx - p.x));
    const pd = this.dist + p.off;
    if (this.big) { const u = (this.dist - this.big.a) / (this.big.end - this.big.a), up = Math.min(1, u / 0.12), dn = Math.min(1, (1 - u) / 0.1); p.y += ((8 * Math.sin(Math.min(up, dn) * Math.PI / 2)) - p.y) * Math.min(1, dt * 9); return; }
    // what's under this runner
    let floor = 0;
    for (const o of this.obs) {
      if (o.t !== 'plat' || o.d - o.len / 2 > pd + 0.4 || o.d + o.len / 2 < pd - 0.2 || Math.abs(p.x - o.lane * LANE) > 1.3) continue;
      const top = this.topOf(o, pd); if (p.y >= top - 0.45 || (o.ramp && pd < o.d - o.len / 2 + o.ramp)) floor = Math.max(floor, top);
      else if (p.safe > 0 && Math.abs(p.x - tx) < 1) floor = Math.max(floor, Math.min(top, p.y + dt * 12)); // bumped into the side or the front: scramble up on top, never run along inside it
    }
    p.floor = floor;
    if (p.arc) {
      const A = p.arc;
      p.y = p.t < A.tu ? A.y0 + (A.h - A.y0) * (1 - (1 - p.t / A.tu) ** 2) : A.h * (1 - ((p.t - A.tu) / A.td) ** 2);
      if (p.t > A.tu && p.y <= floor) { p.y = floor; const how = p.hop && p.hop.how; p.arc = null; p.act = 'run'; p.t = 0; this.emit('land', { p, how }); if (!how) p.safe = Math.max(p.safe, 0.5); if (how === 'stumble') { p.dizzy = 0.35; p.safe = 0.8; } this.useBuf(p); }
    } else if (p.act === 'jump') {
      p.vy -= G * this.gravity() * dt;
      if (p.vy < -1.7 && p.vy > -12 && (p.kite > 0 || p.floating) && this.toFence(p) > 0.75) { p.vy = -1.7; p.floating = true; } else if (p.vy < -1.7) p.floating = false; // the kite holds you up (press down to drop), and lets go in time for the fence
      p.glide = !!p.floating && p.vy <= 0; p.y += p.vy * dt;
      if (p.y <= floor && p.vy < 0) { p.y = floor; p.vy = 0; p.act = 'run'; p.t = 0; p.floating = p.glide = false; this.emit('land', { p }); this.useBuf(p); }
    } else {
      if (p.act === 'slide' && p.t > SLIDE_T) p.act = 'run';
      if (p.y > floor + 0.3) { p.act = 'jump'; p.vy = 0; } else p.y = floor;
    }
    // on something slippery
    const sl = p.y < 0.35 && (p.act === 'run' || p.act === 'slide') && this.obs.find(o => o.t === 'slick' && Math.abs(o.d - pd) < o.len / 2 && Math.abs(p.x - o.lane * LANE) < 1.1);
    if (sl) {
      p.act = 'slide'; p.t = 0; this.boost = Math.max(this.boost, 0.3);
      if (p.slick !== sl) { p.slick = sl; p.stats.slick++; this.gap = Math.min(100, this.gap + 5 / Math.sqrt(this.players.length)); this.emit('slick', { p, o: sl }); }
    } else if (p.slick) { if (p.act === 'slide') { p.act = 'jump'; p.vy = VY * 0.45; p.t = 0; this.emit('splash', { p, o: p.slick }); } p.slick = null; }
    // bumping into things
    if (p.safe > 0 || (p.act === 'hop')) return;
    for (const o of this.obs) {
      if (o.t === 'mover') o.d = o.d0 + Math.max(0, Math.min(60, o.d0 - this.dist)) * o.k;
      if (o.d - o.len / 2 > pd + 0.35 || o.d + o.len / 2 < pd - 0.25) { if (o.d - o.len > pd + 40) break; continue; }
      if (Math.abs(p.x - o.lane * LANE) > 1.25 || o.smashed || o.t === 'slick') continue;
      if (o.t === 'tramp') { if (!o['near' + p.id] && p.y < 1 && Math.abs(o.d - pd) < 0.8) { o['near' + p.id] = true; p.act = 'hop'; p.t = 0; p.crossed = true; p.buf = null; p.arc = { ...BOUNCE, y0: p.y }; p.stats.bounce++; this.emit('bounce', { p, o }); return; } continue; }
      let hit = false;
      if (o.t === 'low') hit = p.y < o.h - 0.25;
      else if (o.t === 'high') hit = p.act !== 'slide' && p.y < 2.2;
      else if (o.t === 'plat') hit = p.y < this.topOf(o, pd) - 0.65 && !(o.ramp && pd < o.d - o.len / 2 + o.ramp + 0.3);
      else hit = p.y < o.h - 0.3;
      if (hit && p.glide) { if (o.t !== 'high') p.y = Math.max(p.y, o.t === 'plat' ? this.topOf(o, pd) : o.h); p.safe = Math.max(p.safe, 0.25); continue; } // floating over
      if (hit && p.spring > 0 && p.act === 'jump' && p.vy < 0 && (o.t !== 'plat' || pd < o.d)) { p.y = Math.max(p.y, o.h); p.vy = VY * 1.1; p.t = 0; p.safe = Math.max(p.safe, 0.3); this.score += 10; this.emit('boing', { p, o }); continue; } // spring shoes boing off whatever they land on
      if (hit && this.fizz > 0) { if (o.t === 'plat') { p.y = Math.max(p.y, this.topOf(o, pd)); p.vy = 0; break; } o.hit = o.smashed = true; p.stats.smash++; this.gap = Math.min(100, this.gap + 2); this.emit('smash', { p, o }); continue; }
      if (hit) { o.hit = true; this.crash(p, o); break; }
      if (!o['near' + p.id]) { o['near' + p.id] = true; if (p.t < CLOSE && ((o.t === 'low' && p.act === 'jump' && p.vy > 0) || (o.t === 'high' && p.act === 'slide'))) this.close(p, o); }
    }
  }
  useBuf(p) { const b = p.buf; p.buf = null; if (b === 'u') this.input(p.id, 'u'); else if (b === 'd') this.slide(p); }
  // the helper, for the smallest players: hops and slides happen by themselves, they pick the lane (and can still press for a perfect hop)
  helpOut(p) {
    if (this.big || p.act === 'ride' || p.act === 'hop' || p.act === 'big') return;
    const s = this.yardNow(), v = Math.max(1, this.v), pd = this.dist + p.off, tau = s && s.choices && !s.passed ? (s.b - pd) / v : 9;
    if (tau < 0.14 && !p.hop) return this.launch(p, 'good', Math.max(0.05, tau), 'late');
    if (p.act !== 'run' || tau < 0.5 || this.fizz > 0) return;
    const o = this.obs.find(q => q.lane === p.lane && !q.smashed && (q.t === 'low' || q.t === 'high' || (q.t === 'plat' && !q.ramp)) && q.d - q.len / 2 > pd && q.d - q.len / 2 - pd < v * 0.2 && p.y < q.h - 0.45 + (q.t === 'high' ? 9 : 0));
    if (o) { if (o.t === 'high') this.slide(p); else this.jump(p); }
  }
  // Clipper's charge: a lane (later two) flashes, then the mower comes tearing down it from behind
  stepCharge(dt) {
    const s = this.yardNow(), v = Math.max(1, this.v); let c = this.charge;
    if (!c) {
      if (!s.charge || this.big || s.passed || s.dashes >= s.charge || this.dist < s.a + v * 1.5 || s.b - this.dist < v * 3.4) return;
      const act = this.active(), n = [0, 0, 0]; for (const p of act) n[p.lane + 1]++;
      const first = [-1, 0, 1].sort((a, b) => n[b + 1] - n[a + 1] || this.r() - 0.5), lanes = first.slice(0, this.fences >= 11 && s.dashes > 0 ? 2 : 1);
      s.dashes++; this.fizz = 0; this.charge = { s, lanes, t: 0, warn: Math.max(0.85, 1.3 - this.fences * 0.012), z: -16, last: s.dashes === s.charge, hit: false }; this.emit('warn', { c: this.charge, n: s.dashes }); return;
    }
    c.t += dt; if (c.t < c.warn) return; if (!c.go) { c.go = true; this.emit('dash', { c }); }
    const was = c.z; c.z += 42 * dt; // z is how far ahead of the leader it is
    for (const p of this.active()) if (c.lanes.includes(p.lane) && was - 1.6 < p.off && c.z + 1.6 > p.off && Math.abs(p.x - p.lane * LANE) < 1.5 && p.y < 1.7 && p.safe <= 0 && p.act !== 'hop') { c.hit = true; this.crash(p, { t: 'mower', lane: p.lane, kind: 'mower' }); }
    if (c.z > 70) { this.charge = null; if (c.last) { this.gap = 100; const n = 10 * this.active().length; this.caps += n; this.emit('phew', { n }); } }
  }
  // the fence at the end of this yard
  fenceCheck(before) {
    const s = this.sections.find(q => !q.passed && q.choices && q.b > before - 4); if (!s) return;
    if (!s.golden && this.stars >= 3 && !this.big) { s.golden = true; this.emit('golden', { s }); }
    if (!this.big) for (const p of this.active()) {
      const tau = (s.b - this.dist - p.off) / Math.max(1, this.v);
      if (tau < 0.05 && !p.hop && !p.crossed0) { this.launch(p, 'stumble', 0.05, 'late'); }
      if (tau <= 0) p.crossed = true;
    }
    if (this.dist < s.b) return;
    if (s.party && s.party.got >= s.party.rows * Math.min(1, 0.55 + 0.15 * this.players.length)) { const n = 30 * YARDS[s.yard].pay; this.caps += n; this.emit('popped', { n, got: s.party.got }); }
    if (s.dig && s.dig.got >= s.dig.all * 0.7) { const n = 30 * YARDS[s.yard].pay; this.caps += n; this.emit('dug', { n }); }
    s.passed = true; this.fences++; if (this.fences % 10 === 0) { const n = this.fences * 2; this.caps += n; this.gap = 100; this.emit('mile', { n }); } // a round number: a treat for everyone, and Clipper falls right back
    if (this.fences === 13 && this.S.tire) this.emit('turbo', {}); // from about here he gains ground on his own (see tire, above), so every run gets an ending
   
    if (this.big) { this.emit('fence', { s, sky: true }); return; }
    const act = this.active(), good = act.filter(p => p.hop && p.hop.how !== 'stumble'), perf = act.filter(p => p.hop && (p.hop.how === 'perfect' || ((p.help || this.S.help) && p.hop.how === 'good')));
    // which yard: the lane most runners are in; a tie goes to the best hopper's lane
    const votes = [0, 0, 0]; for (const p of act) votes[p.lane + 1] += 1 + (p.hop && p.hop.how === 'perfect' ? 0.1 : p.hop && p.hop.how === 'good' ? 0.05 : 0) - Math.abs(p.off) * 0.001;
    const lane = votes.indexOf(Math.max(...votes)) - 1, yard = s.choices[lane + 1];
    const on = act.filter(p => this.here(p)), at = on.map(p => p.hop ? p.hop.at : 0), spread = Math.max(...at) - Math.min(...at);
    const bigOk = s.golden && on.every(p => good.includes(p)) && good.length > 0 && (on.length > 1 ? spread < 0.42 : perf.length === 1);
    if (s.golden) this.stars = bigOk ? 0 : 2; // a missed Big Hop costs one star, not all three
    if (s.golden && !bigOk) this.emit('missed', { apart: on.length > 1 && on.every(p => good.includes(p)) });
    else if (!bigOk && perf.length) { this.stars = Math.min(3, this.stars + (act.length > 1 && perf.length === act.length ? 2 : 1)); this.emit('star', { n: this.stars }); }
    // everyone who is playing hopped cleanly, riders too: the pack hopped together, and it's worth more every time in a row
    if (this.players.length > 1 && !this.rivals) {
      const crew = this.players.filter(p => this.here(p));
      if (crew.length > 1 && crew.every(p => good.includes(p) || (p.act === 'ride' && p.rideHop && p.rideHop.s === s && p.rideHop.ok))) { this.tog++; this.togN++; const n = 2 * crew.length * Math.min(5, this.tog) * this.pay(); this.caps += n; this.gap = Math.min(100, this.gap + 6); if (!bigOk) this.emit('together', { n, row: this.tog, all: crew.every(p => perf.includes(p)) }); }
      else this.tog = 0;
    }
    // the riders are back on their feet (somebody who has put the phone down stays up there, safe, until they press something)
    for (const p of this.players) if (p.act === 'ride' && this.here(p)) this.hopDown(p, { how: 'good', tau: 0, at: this.time });
    this.emit('fence', { s, lane, yard, golden: s.golden, big: bigOk });
    const v = this.baseSpeed();
    if (bigOk) {
      // the Big Hop: over two whole yards at once, steering through a trail of caps in the sky
      const L = v * 1.9 * 2.1, others = Object.keys(YARDS).filter(y => y !== yard && y !== s.yard && (LATER[y] || 0) <= this.fences);
      this.big = { a: this.dist, end: s.b + L * 3 }; this.gap = 100; this.score += 500;
      for (const p of this.players) { p.act = 'big'; p.stats.big++; p.arc = null; p.t = 0; p.hop = null; }
      this.addYard(yard, s.b, L, { sky: true });
      this.addYard(others[this.r() * others.length | 0], s.b + L, L, { sky: true });
      this.hoops = []; this.hoopRow = 0; // star hoops to fly through, worth more each time in a row
      let lane2 = 0; for (let d = s.b + v * 1.9 * 0.9, k = 0; d < s.b + L * 3 - v * 1.6; d += 2.6, k++) { if (k % 9 === 8) { lane2 = Math.max(-1, Math.min(1, lane2 + (this.r() < 0.5 ? -1 : 1))); d += 3; } if (k % 9 === 5) this.hoops.push({ d, lane: lane2, y: 8.6, got: false, by: false }); this.coin(d, lane2, 8.6, 1, true); }
      const last = others.filter(y => y !== this.lastYard); this.addYard(last[this.r() * last.length | 0], s.b + L * 2, L + v * YARD_T, {});
      this.obs = this.obs.filter(o => o.d - o.len / 2 > s.b + L * 3 + v * 1.4 || o.d < this.dist);
      this.emit('big', {});
    } else {
      this.addYard(yard, s.b, v * YARD_T);
      if (YARDS[yard].risk) for (const p of this.players) p.stats.risky++;
      for (const p of this.players) if (p.act !== 'hop') p.hop = null;
    }
    for (const p of this.players) { p.hopDone = p.hop; }
    this.clearHop = s;
  }
  pick(dt) {
    // a hop belongs to one fence only: ready for the next one once it's well behind
    const s = this.clearHop; if (s && this.dist > s.b + 6) { for (const p of this.players) if (p.act !== 'hop') p.hop = null; if (this.players.every(p => !p.hop)) this.clearHop = null; }
    const pay = this.pay();
    const reach = this.magnet > 0 ? 9 : 0;
    for (const c of this.coins) {
      if (c.got) continue;
      if (c.d > this.dist + 14) break;
      for (const p of this.players) {
        const dd = c.d - this.dist - p.off; if (dd > (reach || 2.6) || dd < -1) continue;
        const rider = p.act === 'ride', px = rider ? p.x + p.lean * LANE : p.x, dy = Math.abs(c.y - p.y - 0.8);
        const ok = rider ? p.lean !== 0 && dd < 2.4 && Math.abs(c.x - px) < 1.3 && dy < 3 : dd < 0.7 && Math.abs(c.x - px) < 1.1 && dy < 1.5;
        if (!ok && !(reach && !rider && dd < reach && dy < 3.5)) continue;
        c.got = true; if (c.dig) c.dig.got++; const n = c.n * pay * (this.loves(p) ? 2 : 1); this.caps += n; this.score += 5 * n; p.stats.caps += n; if (rider) { p.stats.grabs++; p.climb++; this.gap = Math.min(100, this.gap + 1 / Math.sqrt(this.players.length)); } this.emit('cap', { c, p, n }); break;
      }
    }
    // a rider with enough caps hops down early, unless a fence or Clipper is about to come by
    if (!this.big && !this.charge) for (const p of this.players) if (p.act === 'ride' && p.climb >= DOWN && this.toFence(p.on) > 2.2) this.hopDown(p, null);
    if (this.balloons.length) { let j = 0; while (j < this.balloons.length && this.balloons[j].d < this.dist - 8) j++; if (j) for (const o of this.balloons.splice(0, j)) this.emit('drop', { o }); }
    for (const h of this.balloons) {
      if (h.got) continue; if (h.d > this.dist + 4) break;
      const p = this.active().find(p => Math.abs(h.d - this.dist - p.off) < 0.8 && Math.abs(h.lane * LANE - p.x) < 1.2 && (p.help || Math.abs(h.y - p.y - 0.9) < 1.15));
      if (p) { h.got = true; h.s.party.got++; const n = 2 * pay; this.caps += n; p.stats.caps += n; this.score += 15; this.emit('pip', { h, p, n, got: h.s.party.got }); }
    }
    for (const h of this.hoops) {
      if (h.got || h.by) continue; if (h.d > this.dist + 4) break;
      const p = this.players.find(p => p.act === 'big' && Math.abs(h.d - this.dist - p.off) < 0.9 && Math.abs(h.lane * LANE - p.x) < 1.25);
      if (p) { h.got = true; this.hoopRow++; const n = 2 * Math.min(6, this.hoopRow) * pay; this.caps += n; p.stats.caps += n; this.score += 30 * this.hoopRow; this.emit('hoop', { h, p, n, row: this.hoopRow, all: h === this.hoops[this.hoops.length - 1] && this.hoops.every(q => q.got) }); }
      else if (h.d < this.dist - 3) { h.by = true; this.hoopRow = 0; }
    }
    for (const o of this.items) {
      if (o.got) continue; if (o.d > this.dist + 4) break;
      for (const p of this.active()) if (Math.abs(o.d - this.dist - p.off) < 0.9 && Math.abs(o.lane * LANE - p.x) < 1.2 && p.y < 2.2) {
        o.got = true; if (o.kind === 'jam') this.magnet = 8; else if (o.kind === 'soda') this.fizz = 2.8; else if (o.kind === 'springs') p.spring = 9; else if (o.kind === 'kite') p.kite = 9; else p.bubble = true; this.emit('item', { o, p }); break;
      }
    }
  }
}

// ---------- a bot: looks ahead like a person would. slip is how often it gets a row wrong, wob its timing error ----------
export class Bot {
  constructor(id, { slip = 0.02, wob = 0.05, seed = 7, react = 0.55 } = {}) { this.id = id; this.slip = slip; this.wob = wob; this.r = rng(seed * 977 + id * 31 + 5); this.react = react; this.seen = new Map(); this.at = 0; this.fence = null; this.up = null; }
  think(run) {
    const p = run.players.find(q => q.id === this.id); if (!p || run.over || p.act === 'ride') {
      const s = p && p.act === 'ride' && !run.over && !run.big && run.yardNow(); if (s && s.choices && !s.passed) { if (this.up !== s) { this.up = s; this.aim = HOP_AT + (this.r() + this.r() + this.r() - 1.5) * 1.33 * this.wob * 1.4; } if (run.toFence(p.on) <= this.aim) run.input(this.id, 'u'); }
      if (p && p.act === 'ride' && run.time > this.at) { this.at = run.time + 0.8; run.input(this.id, this.r() < 0.5 ? 'l' : 'r'); } return; }
    if (run.time < this.at) return;
    const pd = run.dist + p.off, v = Math.max(1, run.v), s = run.yardNow();
    if (run.big) { const c = run.coins.find(q => !q.got && q.d > run.dist + 3); if (c && c.lane !== p.lane) { run.input(this.id, c.lane < p.lane ? 'l' : 'r'); this.at = run.time + 0.2; } return; }
    if (s && s.choices && !s.passed) { // the fence
      const tau = (s.b - pd) / v;
      if (this.fence !== s) { this.fence = s; this.aim = HOP_AT + (this.r() + this.r() + this.r() - 1.5) * 1.33 * this.wob * 1.4; this.want = this.r() < 0.5 ? p.lane : (this.r() * 3 | 0) - 1; }
      if (tau < 1.4) { if (tau > 0.7 && p.lane !== this.want) { run.input(this.id, this.want < p.lane ? 'l' : 'r'); this.at = run.time + 0.2; return; } if (tau <= this.aim && !p.hop) { run.input(this.id, 'u'); } return; }
    }
    if (s && s.party && !s.passed) { const h = run.balloons.find(q => !q.got && q.d > pd + v * 0.12 && q.d < pd + v * 0.9 && Math.abs(q.lane - p.lane) < 2); if (h && !this.miss(h)) { const t = (h.d - pd) / v; if (h.lane !== p.lane) { if (t > 0.25) { run.input(this.id, h.lane < p.lane ? 'l' : 'r'); this.at = run.time + 0.2; } return; } if (h.y > 2 && t < 0.3 && p.act === 'run') { run.input(this.id, 'u'); this.at = run.time + 0.2; } } return; }
    const ch = run.charge; if (ch) { if (ch.lanes.includes(p.lane) && ch.t > 0.35 + this.wob * 2 + (this.miss(ch) ? 0.9 : 0)) { const to = [p.lane - 1, p.lane + 1, 0].find(L => L >= -1 && L <= 1 && !ch.lanes.includes(L)) ?? 0; run.input(this.id, to < p.lane ? 'l' : 'r'); this.at = run.time + 0.17; } return; }
    const look = v * 1.5, lanes = [-1, 0, 1].map(L => {
      const ahead = run.obs.filter(o => o.t !== 'tramp' && o.t !== 'slick' && o.lane === L && o.d + o.len / 2 > pd + 0.3 && o.d - o.len / 2 < pd + look).sort((a, b) => a.d - b.d), o = ahead[0];
      const beside = o && (o.t === 'block' || o.t === 'plat') && o.d - o.len / 2 < pd + 0.8 && p.y < o.h - 0.4;
      const cost = !o ? 0 : o.t === 'block' || o.t === 'mover' ? 9 : o.t === 'plat' ? (p.y >= o.h - 0.45 && L === p.lane ? 0 : o.ramp ? 1 : 2) : 1;
      return { L, o, t: o ? (o.d - o.len / 2 - pd) / v : 9, beside, cost };
    });
    const here = lanes[p.lane + 1];
    const reach = lanes.filter(q => Math.abs(q.L - p.lane) <= 1 && !q.beside);
    if (here.cost >= 9 && here.t < this.react * 2.2) {
      const best = reach.filter(q => q !== here).sort((a, b) => a.cost - b.cost || b.t - a.t)[0], far = here.t > 0.5 && p.lane !== 0 && lanes[1].cost >= 9 && !lanes[1].beside && lanes[1].t > 0.35;
      if (best && best.t < 0.5 && best.t > -0.2 && here.t > best.t + 0.35) return; // let that one go by first, there's time
      if (best && (best.cost < 9 || far || best.t > here.t + 0.4)) { if (this.miss(here.o)) return; run.input(this.id, best.L < p.lane ? 'l' : 'r'); this.at = run.time + 0.17; return; }
    }
    if (here.o && here.cost < 9 && here.cost > 0 && (p.act === 'run' || (p.act === 'slide' && here.o.t === 'low'))) {
      const o = here.o, when = o.t === 'high' ? 0.2 : 0.2;
      if (here.t < when + (this.r() - 0.5) * this.wob && here.t > -0.1 && !(o.t === 'plat' && o.ramp)) { if (this.miss(o)) return; run.input(this.id, o.t === 'high' ? 'd' : 'u'); this.at = run.time + 0.12; }
    }
  }
  miss(o) { if (!this.seen.has(o)) this.seen.set(o, this.r() < this.slip); return this.seen.get(o); }
}
