// Everything on the paper stage that isn't a runner: the ground, the sky, fences, scenery and the things in the way.
import { LANE, HOP_AT, YARDS, rng } from '../run.js';
import { RUNNERS } from '../cast.js';
import { CURVE } from './gl.js';
import SHEETS from './sheets.js';
const PI = Math.PI, RAIL_X = 4.15, FAR = 62, INK = 0x1b1230, CREAM = 0xfff4e0, KINDS = Object.keys(YARDS);
export const back = t => { t = Math.max(0, Math.min(1, t)); const u = t - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; }; // up a little too far, then settle
// the sky over each yard, when it isn't simply the time of day: [colour, how much of it, how dark it gets]
const MOOD = { party: [[0.17, 0.12, 0.36], 1, 1], spooky: [[0.36, 0.20, 0.48], 0.92, 0.75], moon: [[0.06, 0.05, 0.19], 1, 0.62], camp: [[0.96, 0.62, 0.42], 0.55, 0.12], pool: [[0.30, 0.80, 1], 0.6, 0], snow: [[0.62, 0.82, 0.97], 0.8, 0], pirate: [[0.25, 0.76, 0.93], 0.6, 0] };
const DAY = [[0.26, 0.72, 1], [0.98, 0.80, 0.46], [0.93, 0.50, 0.42], [0.15, 0.12, 0.36]], DARK = [0, 0, 0.3, 1]; // it gets later as you go
const NEAR = { lawn: ['flowers', 'bush', 'mailbox', 'flowers'], pool: ['lounger', 'flowers', 'bush'], veggie: ['bush', 'sunny', 'flowers'], party: ['flowers', 'lamp', 'bush'], toys: ['pinwheel', 'flowers', 'bush', 'pinwheel'], dogs: ['bush', 'bigbone', 'bush', 'flowers'], snow: ['drift', 'smallsnowman', 'drift'], camp: ['bush', 'sidefire', 'bush'], spooky: ['jackS', 'gravestone', 'jackS'], moon: ['crater', 'crystal', 'crater'], pirate: ['sandpile', 'flowers', 'sandpile'] };
const TALL = { lawn: ['tree', 'poplar', 'swing', 'tree', 'poplar'], pool: ['palm', 'palm', 'slide', 'palm'], veggie: ['corn', 'corn', 'sunny', 'tree', 'corn'], party: ['bigtent', 'poplar', 'tree', 'poplar'], toys: ['tree', 'playset', 'poplar', 'tree'], dogs: ['tree', 'poplar', 'tree'], snow: ['snowpine', 'snowpine', 'snowpine', 'smallsnowman'], camp: ['pines', 'pines', 'pines', 'tree'], spooky: ['bareTree', 'autumn', 'autumn', 'bareTree'], moon: ['crystal', 'satdish', 'crater', 'crystal'], pirate: ['palm', 'palm', 'tree'] };
const ROLLS = { beachball: 1, snowball: 1, barrelroll: 1 }, G35 = { glow: 0.35 }, dark = a => ({ rgb: INK, mix: 1, a });
const FENCE = [6.1, 11, 15.9], T1 = dark(1), T2 = { rgb: CREAM, mix: 1 };

const pull = async (url, k = 1) => { // a picture, made smaller for a screen that won't show the difference
  const im = new Image(); im.src = new URL(url, import.meta.url); await im.decode(); if (k === 1) return im;
  const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); return c;
};
const art = {}; // pictures on their way, or here and waiting for the graphics chip
export const here = {}; // and the ones that have come in, for drawing without a wait
export const fetchArt = (k, size) => art[k + size] || (art[k + size] = pull(k + '.webp', size).then(im => here[k + size] = im).catch(e => { delete art[k + size]; throw e; }));

// where everything is on its sheet
const places = (k, i) => { const { w, h, s } = SHEETS[k], out = {}; for (const n in s) { const [x, y, W, H, x0, x1, y0, y1, m] = s[n]; out[n] = { u0: x / w, u1: (x + W) / w, v0: y / h, v1: (y + H) / h, x0, x1, y0, y1, i, in: { u0: (x + m) / w, u1: (x + W - m) / w, v0: (y + m) / h, v1: (y + H - m) / h, i } }; } return out; };
const BASE = places('base', 0), OF = Object.fromEntries(KINDS.map(k => [k, places(k, 1)]));

export class Yard {
  constructor(st) { this.st = st; this.S = BASE; this.sheet = null; this.sheets = {}; this.tiles = {}; this.at = [null, null, null]; this.night = 0; this.sky = DAY[0].slice(); this.day = 0; this.moon = 0; this.lite = 0; this.q = new Float32Array(12); this.faces = RUNNERS.map(R => BASE[R.name.toLowerCase() + '.face']); }
  // ---------- which pictures are on the graphics chip ----------
  ground(img) { KINDS.forEach((y, i) => { const n = Object.keys(SHEETS).indexOf(y) - 1, s = img.height / 2; this.tiles[y] = [0, 1].map(j => { const c = document.createElement('canvas'); c.width = c.height = s; c.getContext('2d').drawImage(img, n * s, j * s, s, s, 0, 0, s, s); return this.st.texture(c, true); }); }); }
  slots(R) { // the yards in sight each get one of three places to be drawn from
    const at = this.at, want = []; for (const s of R.sections) if (s.b > R.dist - 12 && s.a < R.dist + 90 && this.sheets[s.yard] && !want.includes(s.yard) && want.length < 3) want.push(s.yard);
    for (let i = 0; i < 3; i++) if (!want.includes(at[i])) at[i] = null; for (const y of want) if (!at.includes(y)) at[at.indexOf(null)] = y;
    for (let i = 0; i < 3; i++) if (at[i]) { this.st.put(i + 1, this.sheets[at[i]]); const P = OF[at[i]]; if (P.slot !== i + 1) { Object.defineProperty(P, 'slot', { value: i + 1, writable: true, enumerable: false }); for (const n in P) P[n].i = P[n].in.i = i + 1; } }
  }
  find(name, yard) { return yard && this.at.includes(yard) && OF[yard][name] || BASE[name]; } // nothing at all if that yard's sheet isn't here yet
  // ---------- pieces ----------
  // a card standing on the ground; up 0..1 folds it out of the lawn, tip leans it back
  card(u, x, y, z, o = G35) {
    if (typeof u === 'string') u = BASE[u]; if (!u) return; const k = o.s || 1, w = k * (o.w === undefined ? 1 : o.w), h = k * (o.h || 1), up = o.up === undefined ? 1 : o.up, th = (1 - up) * PI / 2 + (o.tip || 0), c = Math.cos(th), s = Math.sin(th), a = Math.cos(o.yaw || 0), b = Math.sin(o.yaw || 0), r = o.rot || 0, cr = Math.cos(r), sr = Math.sin(r), q = this.q;
    for (let i = 0; i < 4; i++) { let X = (i === 1 || i === 2 ? u.x1 : u.x0) * w, Y = (i < 2 ? u.y0 : u.y1) * h; const p = X * cr - Y * sr; Y = X * sr + Y * cr; X = p; q[i * 3] = x + X * a + Y * s * b; q[i * 3 + 1] = y + Y * c + (Y < 0 ? 0 : Math.abs(s) * 0.02); q[i * 3 + 2] = z - X * b - Y * s * a; }
    this.st.quad(o.set || 'cards', z + (o.key || 0), q, u, o);
  }
  flat(u, x, y, z, sx, sz, o = G35) { if (typeof u === 'string') u = BASE[u]; if (!u) return; const t = o.turn || 0, a = Math.cos(t), b = Math.sin(t), q = this.q; for (let i = 0; i < 4; i++) { const X = i === 1 || i === 2 ? u.x1 : u.x0, Y = i < 2 ? u.y0 : u.y1; q[i * 3] = x + (X * a - Y * b) * sx; q[i * 3 + 1] = y; q[i * 3 + 2] = z - (X * b + Y * a) * sz; } this.st.quad(o.set || 'deco', z, q, u, o); }
  mat(u, x, y, z0, z1, w, o) { const q = this.q; q[0] = q[9] = x - w; q[3] = q[6] = x + w; q[1] = q[4] = q[7] = q[10] = y; q[2] = q[5] = z0; q[8] = q[11] = z1; this.st.quad('deco', 0, q, u, o); } // something painted on the ground
  // ---------- the sky, hung on strings ----------
  drawSky(yard, day, dt, time, camX, wide) {
    const st = this.st, e = Math.min(1, dt * 3.2), M = MOOD[yard], f = Math.floor(day), a = DAY[f % 4], b = DAY[(f + 1) % 4], k = day % 1, m = M ? M[1] : 0; let n = DARK[f % 4] + (DARK[(f + 1) % 4] - DARK[f % 4]) * k; if (M) n = Math.max(n * (yard === 'snow' || yard === 'pool' ? 0.8 : 1), M[2]);
    this.night += (n - this.night) * e; n = this.night; this.moon += ((yard === 'moon' ? 1 : 0) - this.moon) * e; for (let i = 0; i < 3; i++) { const c = a[i] + (b[i] - a[i]) * k; this.sky[i] += ((M ? c + (M[0][i] - c) * Math.max(m, 0) : c) - this.sky[i]) * e; }
    st.sky = this.sky; st.night[0] = 1 - 0.42 * n; st.night[1] = 1 - 0.46 * n; st.night[2] = 1 - 0.12 * n; const Z = -150, up = CURVE * 148 * 148, S = BASE, put = (name, x, y, s, o) => { o.set = 'back'; o.s = s; this.card(S[name], x, y + up, Z, o); };
    const string = (x, y) => st.quad('back', 0, [x - 0.25, y + up, Z, x + 0.25, y + up, Z, x + 0.25, 130 + up, Z, x - 0.25, 130 + up, Z], S.white.in, { rgb: INK, mix: 1, a: 0.5 });
    const sw = Math.sin(time * 0.6) * 0.05, sx = wide ? 62 : 24, o = this.moon;
    if (n > 0.35) for (let i = 0; i < 34; i++) { const x = (i * 71 % 300) - 150 - camX, y = 18 + (i * 47 % 74), q = Math.min(1, (n - 0.35) * 2.4) * (0.65 + 0.35 * Math.sin(time * 2 + i * 1.9)); put('spark', x, y, 2.2 + (i % 3) * 1.1, { glow: 1, a: q, rot: i }); }
    if (n < 0.95) { string(sx, 60 - n * 90); put('sky.sun', sx, 22 - n * 90, 7, { rot: sw, glow: 1 }); } if (n > 0.02 && o < 0.98) { string(-sx * 0.8, 124 - n * 80 + o * 90); put('sky.moon', -sx * 0.8, 110 - n * 82 + o * 90, 6.5, { rot: -sw, glow: 1 }); }
    if (o > 0.02) { string(sx * 0.9, 100 - o * 48); put('earth', sx * 0.9, 88 - o * 72, 8.5, { rot: sw * 0.6, glow: 1 }); } // home, from the Moon Yard
    if (o < 0.98) for (let i = 0; i < 5; i++) { const [x, y, s] = CLOUDS[i], X = ((x + time * (0.5 + i * 0.12) + 170) % 340) - 170 - camX * 2, Y = y + Math.sin(time * 0.7 + i) * 1.2 + o * 80; string(X - s * 1.2, Y + s * 2.4); string(X + s * 1.4, Y + s * 2.4); put('sky.cloud', X, Y, s, { glow: 0.35, rot: Math.sin(time * 0.5 + i * 2) * 0.02 }); }
    const tint = o > 0.02 ? { rgb: 0x9d94c8, mix: o * 0.92 } : yard === 'snow' ? this.snowy : undefined, hill = (name, x, base, s) => { const u = S[name], c = (u.in.u1 - u.in.u0) * 0.012, w = 11.7 * s, y0 = base + up - 2 * s, y1 = base + up + 6.2 * s, uv = { u0: u.in.u0 + c, u1: u.in.u1 - c, v0: u.in.v0, v1: u.in.v1, i: 0 }; for (const k of [-1, 0, 1]) { const f = k ? -1 : 1, X = x + k * w * 2; st.quad('back', 0, [X - w * f, y0, Z, X + w * f, y0, Z, X + w * f, y1, Z, X - w * f, y1, Z], uv, tint); } };
    hill('sky.far', -camX * 2.5, -26, 7.8); hill('sky.near', 60 - camX * 4, -27, 7);
  }
  // ---------- the ground ----------
  drawGround(R) {
    const st = this.st, D = R.dist, W = BASE.white.in, q = this.q, uv = this.uv || (this.uv = {}), ot = this.ot || (this.ot = {}), o = LANE * 1.5;
    const strip = (tex, x0, x1, a, b, sz, y = 0) => { ot.tex = tex; for (let d = Math.max(a, D - 14), end = Math.min(b, D + 132); d < end;) { const e = Math.min(b, d + (d - D < 40 ? 4 : 9)); q[0] = q[9] = x0; q[3] = q[6] = x1; q[1] = q[4] = q[7] = q[10] = y; q[2] = q[5] = D - d; q[8] = q[11] = D - e; const c = Math.floor(a / (sz * 2)) * sz * 2 / sz; uv.u0 = x0 / sz; uv.u1 = x1 / sz; uv.v1 = c - d / sz; uv.v0 = c - e / sz; st.quad('ground', 0, q, uv, ot); d = e; } };
    const secs = R.sections, last = secs[secs.length - 1];
    for (const s of secs) { const t = this.tiles[s.yard]; if (!t || s.b < D - 14) continue; const a = s.n ? s.a : s.a - 40, b = s === last ? s.b + 140 : s.b; strip(t[1], -70, -o - 0.5, a, b, 5.2); strip(t[1], o + 0.5, 70, a, b, 5.2); if (s === last && s.choices && !s.passed) { strip(t[0], -o, o, a, s.b, LANE * 2); for (let L = -1; L < 2; L++) { const n = this.tiles[s.choices[L + 1]]; strip(n[0], L * LANE - LANE / 2, L * LANE + LANE / 2, s.b, b, LANE * 2); } } else strip(t[0], -o, o, a, b, LANE * 2); } // over the fence, before anyone has chosen, each lane shows its own yard
    const tape = (x, w, c, dash) => { for (let d = Math.floor((D - 12) / 4) * 4; d < D + (dash ? 58 : 66); d += 4) { const z = D - d; this.mat(W, x, 0.008, z, z - (dash ? 2.2 : 4.03), w, c); } };
    for (const s of [-1, 1]) { tape(s * (o + 0.24), 0.27, T1); tape(s * (o + 0.22), 0.17, T2); tape(s * LANE / 2, 0.11, T1, 1); tape(s * LANE / 2, 0.055, T2, 1); }
  }
  pop(d, R, at = FAR, over = 9) { return back((at - (d - R.dist)) / over); }
  scenery(s) { // the same yard always grows the same way
    const r = rng(Math.round(s.a) * 77 + 5), out = [], y = s.yard, near = NEAR[y], far = TALL[y], a = s.n ? s.a : s.a - 12, side0 = r() < 0.5 ? -1 : 1, hero = [[side0, s.a + 24], [-side0, s.a + 24 + Math.min(46, (s.b - s.a) * 0.45)]].filter(h => h[1] < s.b - 9), clear = (x, d, w) => hero.some(h => h[0] * x > 0 && Math.abs(h[1] - d) < w);
    for (const [side, d] of hero) out.push({ k: 'hero.' + y, x: side * 12.4, d, j: 0.4, hero: 1 });
    for (const side of [-1, 1]) {
      for (let d = a + r() * 4; d < s.b - 1; d += 4 + r() * 5) out.push({ k: near[r() * near.length | 0], x: side * (5.5 + r() * 1.6), d, j: r() });
      for (let d = a + 3 + r() * 6; d < s.b - 2; d += 7.5 + r() * 6) if (!clear(side, d, 6)) out.push({ k: far[r() * far.length | 0], x: side * (9.3 + r() * 2.6), d, j: r() });
      for (let d = a + 4 + (side > 0 ? 13 : 0); d < s.b - 7; d += 23 + r() * 6) out.push(y === 'moon' ? { k: 'dome', x: side * (18 + r() * 2), d, j: r() } : { house: r() * 4 | 0, x: side * (17.6 + r() * 2), d, j: r() });
      for (let d = a + r() * 9; d < s.b; d += 9 + r() * 8) out.push({ k: far[r() * far.length | 0], x: side * (25 + r() * 9), d, j: r(), far: 1 });
    }
    s.sc = out;
  }
  drawScenery(R, time) {
    const st = this.st, S = BASE, D = R.dist, lite = this.lite, see = lite ? 66 : 84, sh = lite > 1 ? 0 : lite ? 30 : 56, o1 = this.o1 || (this.o1 = {}), q = this.q;
    for (const s of R.sections) {
      if (s.b < D - 12 || s.a > D + 90) continue; if (!s.sc) this.scenery(s);
      for (const o of s.sc) {
        const z = D - o.d; if (z > 9 || z < -see || (o.far && lite > 1)) continue; const up = this.pop(o.d, R, see - 4 - o.j * 9, 11);
        if (o.house === undefined) { if (up > 0.02) { o1.up = up; o1.shadow = z > -sh ? 1 : 0; o1.w = o.j > 0.5 && !o.hero ? -1 : 1; o1.s = o.hero ? 1.12 : 1; o1.rot = o.hero ? 0 : Math.sin(time * 1.3 + o.j * 20) * 0.018; o1.glow = o.k === 'lamp' || o.k === 'jackS' || o.k === 'sidefire' ? 0.9 : o.hero ? 0.3 : 0; this.card(this.find(o.k, s.yard), o.x, 0, z, o1); } continue; }
        // a house folded from one sheet: front, side wall, roof
        const i = o.house, h = Math.max(0.02, up), k = o.x > 0 ? -1 : 1, x = o.x, w = 3.0, L = 7, E = 3.4 * h, T = 6.1 * h, wx = x + k * w, rx = x + k * (w + 0.35), b = z - L; this.card(S['house' + i], x, 0, z, { h, key: 0.1 });
        st.quad('cards', b, [wx, 0, z, wx, 0, b, wx, E, b, wx, E, z], S['wall' + i].in); st.quad('cards', b + 0.1, [rx, E - 0.3 * h, z, rx, E - 0.3 * h, b, x, T, b, x, T, z], S['roof' + i].in);
        if (z > -sh) st.quad('deco', 0, [x - w, 0.01, z, x + w + 1.4, 0.01, z - 1.2, x + w + 2.6, 0.01, z - 5, x - w, 0.01, z - 5], S.white.in, dark(0.26));
      }
      // the low fence along both sides
      const u = this.find('rail.' + s.yard, s.yard), n = Math.floor((s.b - s.a) / 2.4), l = (s.b - s.a) / n; o1.rot = 0; o1.glow = 0; if (u) for (let i = Math.max(s.n ? 0 : -14, Math.floor((D - 9 - s.a) / l)); i < n; i++) { const d = s.a + (i + 0.5) * l, z = D - d; if (z < -70) break; const up = Math.min(1.05, this.pop(d, R, 72, 8)); if (up <= 0.02) continue; o1.shadow = z > -sh ? 0.8 : 0; for (const k of [-1, 1]) { q[0] = q[3] = q[6] = q[9] = k * RAIL_X; q[1] = q[4] = u.y0 * up; q[7] = q[10] = u.y1 * up; q[2] = q[11] = z + 1.2; q[5] = q[8] = z - 1.2; st.quad('cards', z - 1.2, q, u.in, o1); } }
      this.drawFence(s, R, time);
    }
  }
  drawFence(s, R, time) { // three gates of pickets: the badge says which yard is behind it
    const z = R.dist - s.b; if (z > 3 || z < -76) return; const lead = R.players.find(p => p.act !== 'ride'), many = R.players.length > 1, h = z > 0.8 ? 1 - ((z - 0.8) / 2.2) ** 2 : 1, up = this.pop(s.b, R, 76, 9), gold = s.golden ? { rgb: 0xffc83d, mix: 0.45 } : null, sh = z > -50 ? 1 : 0, S = BASE;
    const side = this.find('side.' + s.yard, s.yard); for (const k of [-1, 1]) for (const x of FENCE) this.card(side, k * x, 0, z - 0.05, { up, h, shadow: sh, ...gold });
    if (!s.choices || s.sky) { for (const k of [-1, 1]) this.card(side, k * 1.4, 0, z, { up, h, shadow: sh }); return; }
    for (let L = -1; L < 2; L++) {
      const y = s.choices[L + 1], x = L * LANE, on = !many && !R.lineup && lead && lead.lane === L && z < 0, hop = on ? Math.abs(Math.sin(time * 7)) * 0.07 : 0; this.card(S['fence.' + y], x, hop, z, { up, h, s: on ? 1.03 : 1, shadow: sh, glow: 0.5, ...gold, rot: s.golden ? Math.sin(time * 9 + L) * 0.02 : 0 });
      if (s.passed || up < 0.9 || h < 1) continue; if (YARDS[y].pay > 1) this.card(S.x2, x + 0.78, hop + 1.95, z + 0.05, { glow: 1, s: 1.05, rot: 0.14 + Math.sin(time * 5 + L) * 0.08 }); // caps count double in there
      const f = this.fans && this.fans[y]; if (f) f.slice(0, 2).forEach((m, i) => { this.card(S.heart, x - 0.74 + i * 0.6, hop + 2.2, z + 0.04, { glow: 1, s: 1.7 }); this.card(this.faces[m], x - 0.74 + i * 0.6, hop + 1.98, z + 0.06, { glow: 1, s: 0.46 }); }); // somebody's favourite
    }
    if (!R.lineup && !s.passed) { // the fence that beats the record wears a banner, and every tenth has bunting with its number
      const num = this.num(s); if (num) { const y = 3.9 + (1 - Math.min(1, up)) * 3; if (num < 0) this.card(S.record, 0, y, z + 0.1, { glow: 0.8, rot: Math.sin(time * 2) * 0.012 }); else { this.card(S.bunting, 0, y + 0.35, z + 0.08, { glow: 0.6 }); this.card(S.plaque, 0, y, z + 0.1, { glow: 0.8 }); const t = String(num); for (let i = 0; i < t.length; i++) this.card(S['n' + t[i]], (i - (t.length - 1) / 2) * 0.66, y + 0.18, z + 0.12, { glow: 1 }); } }
      if (!R.big && z > -60) { const v = Math.max(1, R.v), l = Math.max(1.3, 2 * R.S.perfect * v), m = z + HOP_AT * v, w = R.S.good * v; this.mat(S.white.in, 0, 0.01, m + w, m - w, LANE * 1.5, { rgb: 0xffffff, mix: 1, a: 0.35 }); for (let L = -1; L < 2; L++) this.mat(S.hopmat.in, L * LANE, 0.012, m + l / 2, m - l / 2, LANE / 2, { glow: 0.6, rgb: s.golden ? 0xffdf6a : 0, mix: s.golden ? 0.3 : 0 }); } // hop from here; the bright middle is a perfect hop
    }
    for (const b of s.birds || []) { const q = time * 5 + b.t * 7, up1 = b.fly === undefined ? Math.max(0, Math.sin(q)) * (Math.sin(time * 0.9 + b.t) > 0.55 ? 0.16 : 0) : 0; if (b.fly === undefined && up > 0.95 && h === 1) this.card(S.bird, b.x, 1.93 + up1, z + 0.03, { rgb: b.c, mix: b.c === 0xffffff ? 0 : 0.42, s: b.s, w: b.t > 4.5 ? -1 : 1, glow: 0.3 }); }
  }
  // ---------- things in the way ----------
  drawObstacles(R, time, dt, tail) {
    const S = BASE, D = R.dist, o1 = this.o2 || (this.o2 = {});
    for (const o of R.obs) {
      const x = o.lane * LANE, z = D - o.d, half = o.len / 2; if (z + half < -FAR) break; if (z - half > 8 + tail) continue; const past = z - half - 0.7 - tail, h = past > 0 && o.t !== 'plat' && o.t !== 'slick' ? 1 - (past / 1.7) ** 2 : 1; if (h < 0.03) continue; const up = this.pop(o.d - half, R), sh = z > (this.lite ? -32 : -46) ? 1 : 0, y0 = o.s && o.s.yard;
      if (o.t === 'plat') { this.platform(o, x, R, sh); continue; }
      if (o.t === 'slick') { const u = this.find(o.kind, y0); if (u) for (let d = o.d - half; d < o.d + half - 0.1; d += 3) { const a = D - d; if (a < -52) break; this.mat(u.in, x, 0.02, a, a - 3.01, 1.1, G35); } continue; }
      if (o.t === 'tramp') { const k = o.spring > 0 ? 1 + Math.sin((o.spring -= dt) * 40) * o.spring * 1.4 : 1; this.card(S.tramp, x, 0, z + 0.9, { up, shadow: sh, glow: 0.35 }); this.flat(S.trampTop, x, 0.52 * Math.max(0, up) * k, z, 1, 0.9, { set: 'cards', glow: 0.35 }); continue; }
      const u = this.find(o.kind, y0); o1.shadow = sh; o1.glow = 0.35; o1.h = h; o1.up = up; o1.s = 1; o1.tip = 0; o1.rot = 0; o1.w = 1;
      if (ROLLS[o.kind]) { o1.up = 1; o1.s = 1.05; o1.rot = o.hit ? 0 : o.d * 0.9; if (o.hit) { o.fl = (o.fl || 0) + dt; if (o.fl > 1.2) continue; } this.card(u, x + (o.fl || 0) * (o.lane || 0.6) * 8, 1.05 * Math.min(1, Math.max(0.1, up)) * h + (o.fl || 0) * 5, z, o1); continue; }
      let y = 0, fly = 0; if (o.smashed) { o.fl = (o.fl || 0) + dt; y = o.fl * 9 - o.fl * o.fl * 9; o1.rot = o.fl * 7; fly = o.fl * 14; if (y < -3) continue; } else if (o.hit) { o.fl = Math.min(1, (o.fl || 0) + dt * 3.4); o1.tip = (PI / 2 - 0.04) * (o.fl < 1 ? o.fl * o.fl : 1); } // knocked flat, like a card
      else if (o.t === 'mover') { o1.rot = Math.sin(time * 11 + o.lane) * 0.09; y = Math.abs(Math.cos(time * 11 + o.lane)) * 0.18; } else if (o.t !== 'high') o1.rot = Math.sin(time * 2.2 + o.d) * 0.012;
      this.card(u, x, y, z - fly, o1);
    }
  }
  platform(o, x, R, sh) {
    const st = this.st, D = R.dist, H = o.h, y = o.s && o.s.yard, top = this.find(o.kind + '.top', y); if (!top) return; const T = top.in, W = this.find(o.kind + '.side', y).in, F = this.find(o.kind + '.front', y).in, a0 = o.d - o.len / 2;
    for (let d = a0, k = 0; d < a0 + o.len - 0.1; d += 3, k++) {
      const z = D - d, e = z - 3; if (z < -FAR) break; if (e > 9) continue; const g = Math.max(0.01, Math.min(1.08, this.pop(d, R))), h = H * g, ramp = o.ramp && !k;
      for (const s of [-1, 1]) { const X = x + s * 1.1; st.quad('cards', e + 0.2, [X, 0, z, X, 0, e, X, h, e, X, ramp ? 0.02 : h, z], W, G35); }
      if (sh) st.quad('deco', 0, [x + 1.1, 0.01, z - (ramp ? 1.5 : 0), x + 1.95, 0.01, z - 0.7 - (ramp ? 1.2 : 0), x + 1.95, 0.01, e - 0.7, x + 1.1, 0.01, e], BASE.white.in, dark(0.28));
      if (ramp) st.quad('cards', e + 0.4, [x - 1.14, 0.02, z, x + 1.14, 0.02, z, x + 1.14, h, e, x - 1.14, h, e], BASE.ramp.in, G35);
      else { st.quad('cards', e + 0.4, [x - 1.12, h, z, x - 1.12, h, e, x + 1.12, h, e, x + 1.12, h, z], T, G35); if (!k) st.quad('cards', z + 0.05, [x - 1.14, 0, z + 0.02, x + 1.14, 0, z + 0.02, x + 1.14, h + 0.02, z + 0.02, x - 1.14, h + 0.02, z + 0.02], F, G35); }
    }
  }
  drawTreats(R, time) {
    const D = R.dist, G = 0.8, S = BASE, o = this.o3 || (this.o3 = { glow: G }), sh = this.lite > 1 ? 0 : 0.8;
    for (const c of R.coins) { if (c.d > D + 54) break; if (c.got) continue; const z = D - c.d; if (z > 2.5) continue; o.s = 1.12 * Math.min(1, (54 + z) / 5, (2.5 - z) / 1.5); o.yaw = time * 3.4 + c.d * 0.33; o.shadow = c.y < 2.2 && z > -38 ? sh : 0; this.card(S.coin, c.x, c.y, z, o); }
    for (const i of R.items) { if (i.got) continue; const z = D - i.d; if (z > 6 || z < -54) continue; this.card(S['item.' + i.kind], i.lane * LANE, 1.05 + Math.sin(time * 4) * 0.12, z, { s: 1.15, yaw: Math.sin(time * 2.2) * 0.6, shadow: 1, glow: G }); }
    for (const h of R.hoops) { const z = D - h.d; if (h.got || z > 6 || z < -84) continue; this.card(S.hoop, h.lane * LANE, h.y + 0.5, z, { s: 1.35 * Math.min(1, (84 + z) / 8), rot: Math.sin(time * 3 + h.d) * 0.1, glow: 1 }); }
    for (const b of R.balloons) { if (b.got) continue; const z = D - b.d; if (z > 8 || z < -FAR) continue; this.card(S['balloon' + (b.d * 7 | 0) % 5], b.lane * LANE, b.y + Math.sin(time * 2.4 + b.d) * 0.1 + Math.max(0, z - 0.4) * 1.4, z, { s: 1.25 * Math.min(1, (FAR + z) / 6), rot: Math.sin(time * 1.7 + b.d) * 0.08, shadow: 0.7, glow: G }); } // a missed one floats away
    const c = R.charge; if (c && !c.done && (c.go ? c.z < 4 : Math.sin(c.t * 22) > -0.35)) for (const L of c.lanes) for (let d = -4; d < 48; d += 2.2) { const z = -d + time * 9 % 2.2; this.mat(S.warn.in, L * LANE, 0.03, z, z - 2.21, 1.1, { glow: 1, a: 0.85 }); }
  }
}
const CLOUDS = [[-88, 40, 5.4], [-30, 52, 4.2], [22, 38, 3.6], [104, 46, 5.6], [-140, 30, 5]];
Yard.prototype.snowy = { rgb: 0xe4f0fb, mix: 0.75 };
