// The paper look: every runner, fence and flower is a flat cut-out standing on the lawn. game.js loads it when it's the look in use, or blocks-view.js for the block one.
// The rules, the jumps and the timing are run.js's, the same for both.
import { LANE, HOP_AT } from '../run.js';
import { RUNNERS } from '../cast.js';
import { fx } from '../audio.js';
import { CALM, HQ, INTRO, SHARP, STILL, fans, mode, points, probe, run, sharp, shout, time, trim, view } from '../game.js';
import { Stage } from './gl.js';
import { Yard, back, fetchArt, here } from './yard.js';
import { drawDoll } from './doll.js';
const PI = Math.PI, INK = 0x1b1230, COLOR = RUNNERS.map(R => parseInt(R.color.slice(1), 16)), sizeOf = hi => hi ? 1 : 0.6, ORDER = ['lawn', 'pool', 'veggie', 'toys', 'dogs', 'party', 'snow', 'camp', 'pirate', 'spooky', 'moon'];
const ease = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }, RAINBOW = [0xff5a5f, 0xff9a3d, 0xffd84a, 0x5fd06a, 0x3d9bff, 0x9a6bff];
const SPOTS = { 1: [[0, 0]], 2: [[-0.95, 0], [0.95, 0]], 3: [[0, 0.3], [-1.75, -0.2], [1.75, -0.2]], 4: [[-0.95, 0.5], [0.95, 0.5], [-0.95, -1.8], [0.95, -1.8]], 5: [[0, 0.6], [-1.75, 0.4], [1.75, 0.4], [-0.95, -1.8], [0.95, -1.8]], 6: [[0, 0.6], [-1.75, 0.4], [1.75, 0.4], [0, -1.8], [-1.75, -1.8], [1.75, -1.8]] };
const PODIUM = { 2: [[-0.7, 0.7], [1.2, -0.5]], 4: [[0, 0.9], [-1.8, 0], [1.8, 0], [0, -1.8]], 5: SPOTS[5], 6: SPOTS[6] }; // the winner of a rivals run stands in front

export const load = hi => Promise.all(['base', 'ground', 'lawn'].map(k => fetchArt(k, sizeOf(hi)))); // what the title screen needs

export function make(canvas) {
const st = new Stage(canvas, { antialias: trim < 2, preserveDrawingBuffer: STILL }), Y = new Yard(st), size = sizeOf(HQ); let gone = false, tall = false, baseFov = 56, day = 0, born = 0;
st.fine = HQ;

// ---------- the pictures: the shared sheet first, then a sheet for each yard, one after another ----------
const up = new Set(), hang = (k, im) => { if (gone || up.has(k)) return; up.add(k); if (k === 'ground') Y.ground(im); else if (k === 'base') Y.sheet = st.texture(im); else Y.sheets[k] = st.texture(im); };
const hangAll = async () => { for (const k of ['base', 'ground', 'lawn']) if (here[k + size]) hang(k, here[k + size]); for (const k of ['base', 'ground', ...ORDER]) { for (let n = 0; n < 3 && !gone; n++) try { hang(k, await fetchArt(k, size)); break; } catch (e) { if (n > 1) console.warn('paper', k, e); await new Promise(r => setTimeout(r, 1500)); } if (gone) return; await new Promise(r => setTimeout(r, 0)); } };
const loaded = hangAll(), ready = loaded;
canvas.addEventListener('webglcontextlost', e => { if (!gone) e.preventDefault(); }); canvas.addEventListener('webglcontextrestored', () => { if (gone) return; Y.sheet = null; Y.sheets = {}; Y.tiles = {}; Y.at.fill(null); st.init(); up.clear(); hangAll(); });

function resize() {
  const w = innerWidth, h = innerHeight; tall = w / h < 0.9; baseFov = tall ? 74 : w / h < 1.4 ? 64 : 56; const fit = Math.min(1, Math.sqrt(9.3e5 / (w * h)));
  st.size(w, h, HQ ? Math.min(devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(2.2e6 / (w * h)))) : trim ? fit * [1, 0.84, 0.72, 0.6][trim] : Math.min(devicePixelRatio || 1, fit * SHARP[sharp]));
}
const sight = () => { Y.lite = HQ ? 0 : Math.max(1, trim); };

// ---------- confetti, stars and dust ----------
const BN = 240, bits = Array.from({ length: BN }, () => ({ t: 1, life: 0 })); let bitAt = 0;
function bit(name, x, y, z, vx, vy, vz, rgb, s, life, g = 13, drag = 0.8) { const b = bits[bitAt]; bitAt = (bitAt + 1) % BN; b.name = name; b.x = x; b.y = y; b.z = z; b.vx = vx; b.vy = vy; b.vz = vz; b.rgb = rgb; b.s = s; b.life = life; b.t = 0; b.g = g; b.drag = drag; b.r = Math.random() * 6; b.vr = (Math.random() - 0.5) * 14; b.f = Math.random() * 6; b.vf = 6 + Math.random() * 10; }
const some = n => Math.max(1, Math.round(n * (Y.lite > 1 ? 0.45 : Y.lite ? 0.7 : 1)));
const num = c => typeof c === 'string' ? parseInt(c.slice(1), 16) : c;
function burst(x, y, z, colors, n, sp = 4, up = 6, drag = 0.6) { n = n === 1 ? 1 : some(n); for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, v = sp * (0.3 + Math.random() * 0.7); bit('bit', x, y, z, Math.cos(a) * v, up * (0.5 + Math.random() * 0.6), Math.sin(a) * v, num(colors[k % colors.length]), 0.75 + Math.random() * 0.7, 0.6 + Math.random() * 0.6, 13, drag); } }
function throwCards(name, x, y, z, n, up, wide, s, life) { n = some(n); for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, v = wide * Math.random(); bit(name, x, y, z, Math.cos(a) * v, up * (0.5 + Math.random() * 0.6), Math.sin(a) * v, -1, s * (0.75 + Math.random() * 0.5), life * (0.7 + Math.random() * 0.6), name === 'puff' ? -1 : 13, 0.8); } }
const bo = {};
function drawBits(dt) {
  for (const b of bits) {
    if (b.t >= b.life) continue; b.t += dt; if (b.t >= b.life) continue; const puff = b.name === 'puff', pow = b.name === 'pow', soft = b.name === 'flake' || b.name === 'spark', u = b.t / b.life, d = Math.exp(-dt * (puff ? 4 : soft ? 0 : 1.6)); if (!pow) b.vy -= b.g * dt; b.vx *= d; b.vz *= d; b.x += b.vx * dt; b.y = Math.max(0.04, b.y + b.vy * dt); b.z += (b.vz + run.v * b.drag) * dt; b.r += b.vr * dt; b.f += b.vf * dt; if (b.z > 6) { b.t = b.life; continue; }
    bo.s = b.s * (pow ? back(u * 5) : puff ? 0.5 + u * 0.8 : 1) * Math.min(1, (1 - u) * 4); bo.w = puff || pow || soft ? 1 : b.name === 'star' ? 0.6 + 0.4 * Math.cos(b.f) : Math.cos(b.f); bo.rot = pow ? b.r * 0.02 : puff ? 0 : b.r; bo.mix = b.rgb < 0 ? 0 : 1; bo.rgb = b.rgb < 0 ? 0 : b.rgb; bo.glow = soft ? 1 : 0.8; bo.key = pow ? 0.8 : 0; Y.card(b.name, b.x, b.y, b.z, bo);
  }
}

// ---------- the team ----------
function critter(i, p, hat) { return { i, p, hat, root: { position: { x: p.x, y: p.y, z: -p.off }, visible: true }, sq: 0, sqv: 0, squash(k) { this.sqv += k * 0.55; }, ph: Math.random() * 6, turn: 0, lean: 0, air: 0, arms: 0, lift: 0, pitch: 0, dust: 0, ball: 9, spin: 0, trail: [], tw: 0 }; }
const dropCrit = () => {}, wearHat = (c, k) => { c.hat = k; };
function newView() { return { secs: [], crit: [], x: [], side: 0, houses: 0, air: [], camX: 0, camY: 0, shake: 0, kick: 0, mz: 14, mx: 0, off: [], intro: 1, moon: 0, sky: 0 }; }
const ring = (x, y, z, r, rgb, a = 1, up = 0) => Y.flat('ring', x, y, z, r, r * 0.78, { set: up > 0.1 ? 'cards' : 'deco', rgb, mix: 1, glow: 1, a });
const W = () => Y.S.white.in, rq = new Float32Array(12), ro = { glow: 1, mix: 1, a: 1, rgb: 0 };
function ribbon(c, on, x, y, d, off, dt, streak) { // a paper streamer behind anyone on a perfect hop, a boost or a Big Hop
  c.tw += ((on ? 1 : 0) - c.tw) * Math.min(1, dt * (on ? 12 : 5)); const T = c.trail; if (c.tw < 0.03) { T.length = 0; return; }
  if (T.length < 6 || T[2] - T[5] > 0.55) { T.unshift(x, y, d + off); if (T.length > 30) T.length = 30; } else { T[0] = x; T[1] = y; T[2] = d + off; }
  const n = T.length / 3, big = run.big, wide = big && run.players.length < 4 ? 0.62 : 0.3 + Math.min(5, streak || 0) * 0.05, w = i => wide * c.tw * (1 - i / 10);
  for (let i = 0; i < n - 1; i++) { const a = i * 3, b = a + 3, za = d - T[a + 2] + 0.35, zb = d - T[b + 2] + 0.35; for (let k = 0; k < (big ? 3 : 1); k++) { const f = big ? k / 1.5 - 1 : -1, g = big ? f + 2 / 3 : 1; rq[0] = T[b] + w(i + 1) * f; rq[3] = T[b] + w(i + 1) * g; rq[6] = T[a] + w(i) * g; rq[9] = T[a] + w(i) * f; rq[1] = rq[4] = T[b + 1] + 0.3; rq[7] = rq[10] = T[a + 1] + 0.3; rq[2] = rq[5] = zb; rq[8] = rq[11] = za; ro.rgb = big ? RAINBOW[k * 2] : i % 2 ? COLOR[c.i] : 0xffffff; ro.a = 1; st.quad('cards', za - 0.2, rq, W(), ro); } }
}
const dopt = {};
function team(dt, d) {
  const R = run, v = R.v, many = R.players.length > 1, byLane = [[], [], []], riders = new Map(), next = R.sections.find(s => s.choices && !s.passed); for (const p of R.players) if (p.act !== 'ride') byLane[p.lane + 1].push(p);
  for (const p of R.players) {
    const c = view.crit[p.i]; if (!c) continue; let x = p.x, y = p.y, z = -p.off; const ride = p.act === 'ride', act = R.over ? 'over' : R.big && !ride ? 'big' : p.act;
    if (!ride) { const m = byLane[p.lane + 1], k = m.indexOf(p), want = m.length > 1 ? (k - (m.length - 1) / 2) * Math.min(0.85, 1.7 / m.length) : 0; view.off[p.i] += (want - view.off[p.i]) * Math.min(1, dt * 9); x += view.off[p.i]; }
    else { const n = (riders.get(p.on) || 0) + 1, q = p.on; riders.set(q, n); x = q.x + (view.off[q.i] || 0); z = -q.off + 0.1 * n; y = q.y + 1.0 + (n - 1) * 0.95; const at = c.root.position, k = Math.min(1, dt * (26 - n * 3)); if (c.rode) { x = at.x + (x - at.x) * k; y = at.y + (y - at.y) * k; } } c.rode = ride; // a pile sways as it goes
    const lx = x - (c.lx === undefined ? x : c.lx), go = (k, to, sp) => { c[k] += (to - c[k]) * Math.min(1, dt * sp); }, running = act === 'run'; c.lx = x; c.root.position.x = x; c.root.position.y = y; c.root.position.z = z;
    c.ph += dt * (6.5 + v * 0.42) * (running ? 1 : 0.35); c.ball += dt; c.spin += dt * (6 + v);
    c.sqv += (-c.sq * 260 - c.sqv * 15) * dt; c.sq = Math.max(-0.35, Math.min(0.35, c.sq + c.sqv * dt));
    const hopping = act === 'hop' || act === 'jump'; go('lean', Math.max(-1, Math.min(1, lx / Math.max(dt, 0.004) * 0.07)), 16); go('air', hopping || ride ? 1 : 0, 14); go('arms', act === 'hop' || act === 'big' || ride || p.kite > 0 && act === 'jump' ? 1 : act === 'jump' ? 0.75 : 0, 13);
    go('lift', hopping && p.y < c.y0 ? 1 : act === 'big' ? 0.5 : act === 'slide' ? 0.3 : 0, 12); c.y0 = p.y; go('pitch', act === 'slide' ? -1.22 : act === 'big' ? -0.95 : running ? -0.16 : -0.05, 15);
    let yaw = view.intro < 1 ? PI * (1 - ease((view.intro - 0.3) / 0.55)) : 0, roll = -c.lean * 0.16; yaw += c.lean * 0.42; const sy = 1 + c.sq, sx = 1 - c.sq * 0.8;
    if (act === 'hop' && p.arc) { const u = Math.min(1, p.t / (p.arc.tu + p.arc.td)), how = p.hop ? p.hop.how : 'bounce'; if (how === 'perfect' || how === 'bounce') yaw += ease(u) * PI * 2; else if (how === 'stumble') roll += Math.sin(p.t * 22) * 0.28; else roll += Math.sin(u * PI) * 0.22 * (p.id % 2 ? 1 : -1); }
    if (p.dizzy > 0 || act === 'over') roll += Math.sin(time * 16) * 0.12; const floor = p.floor || 0, col = COLOR[c.i], h = y - floor;
    ribbon(c, !R.over && !ride && (R.big || R.boost > 0 || R.fizz > 0 || (p.act === 'hop' && p.hop && p.hop.how === 'perfect')), x, y, d, p.off, dt, p.streak);
    if (!ride && !R.big && view.intro > 0.5) { const a = h > 0.4 ? 0.5 : 1; ring(x, floor + 0.05, z, 0.92, INK, a, floor); ring(x, floor + 0.06, z, 0.86, col, a, floor); }
    if (next && !ride && !R.big && !p.hop && p.act !== 'hop' && mode !== 'title') { const t = (next.b - d - p.off) / Math.max(1, v), e = t - HOP_AT; if (t < (many ? 0.95 : 1.25) && t > 0) { const r = (1 + Math.max(-0.25, e) * (many ? 1.5 : 2.6)) * (many ? 0.8 : 1.05), hot = Math.abs(e) < R.S.perfect; ring(x, 0.07, z, r + 0.09, INK); ring(x, 0.08, z, r, hot ? 0xffd21f : 0xffffff); if (hot) ring(x, 0.075, z, r * 1.3, INK); /* a second ring says now without the colour */ } } // the ring closes on your runner: hop when it turns gold
    if (p.spring > 0) ring(x, y + 0.09, z, 0.5 + Math.abs(Math.sin(time * 12)) * 0.12, 0xffc83d, 1, y);
    if (c.ball < 0.46 && !ride) { const u = c.ball / 0.46; Y.card('ball', x, 0.5 + Math.abs(Math.sin(u * PI * 1.5)) * 0.8 + floor, z, { s: 1.15, rot: -u * 9, shadow: 1, glow: 0.5, key: 0.3 }); continue; } // crumpled up
    let k = 1; if (c.ball < 0.9 && !ride) k = back((c.ball - 0.46) / 0.4); // and unfolded again
    const flick = p.blink > 0 && !p.dizzy && p.act !== 'hop' && !R.big && mode === 'play' && Math.sin(time * 34) > 0.45; c.root.visible = !flick;
    const D = dopt; D.x = x + (ride ? (p.lean || 0) * 0.5 : 0); D.y = y + (act === 'slide' ? 0.42 : 0); D.z = z; D.floor = floor; D.yaw = yaw; D.roll = roll; D.sx = sx * (1.5 - 0.5 * k); D.sy = sy * Math.max(0.1, k); D.nod = 0; D.flop = 0; D.sway = 0; D.stand = 0; D.phase = c.ph; D.run = running ? 1 : act === 'slide' ? 0.15 : 0.1; D.air = c.air; D.arms = c.arms; D.lift = c.lift; D.pitch = c.pitch; D.scale = (many ? 1.06 : 1.2) * (ride ? 0.86 : 1); D.hat = c.hat; D.spin = c.spin; D.rgb = 0xffffff; D.mix = flick ? 0.6 : 0; D.noShadow = Y.lite > 2; drawDoll(st, Y.S, c.i, D);
    if ((p.dizzy > 0 || R.over) && c.ball > 0.5) for (let i = 0; i < 3; i++) { const a = time * 5 + i * 2.09; Y.card('star', x + Math.cos(a) * 0.7, y + 2.1 + Math.sin(a * 2) * 0.08, z + Math.sin(a) * 0.35, { s: 0.7, glow: 1, key: 0.5 + Math.sin(a) }); }
    if (p.bubble) { Y.card('ring', x, y + 0.98, z, { s: 1.36 + Math.sin(time * 5) * 0.03, w: 1 + Math.sin(time * 4) * 0.03, rgb: 0xbdeeff, mix: 1, glow: 1, key: 0.6 }); ring(x, floor + 0.09, z, 1.2, 0xbdeeff, 1, floor); }
    if ((p.kite > 0 || p.floating) && !ride) Y.card('kiteHeld', x, y - (act === 'slide' ? 0.7 : 0) - 0.1, z + 0.1, { s: (many ? 0.86 : 1) * Math.max(0.55, Math.min(1, R.toFence(p) / 2.6)), rot: Math.sin(time * 3 + c.i) * 0.09, glow: 0.8, shadow: 0.6, floor, key: -0.4 });
    if (mode === 'play') {
      if (running && h < 0.1 && (c.dust += dt * v) > (many ? 6 : 3.4)) { c.dust = 0; throwCards('puff', x + (Math.random() - 0.5) * 0.4, floor + 0.12, z + 0.3, 1, 0.7, 0.7, 0.5, 0.45); }
      if (act === 'slide' && y < 0.3 && Math.random() < dt * (R.players.length > 3 ? 10 : 24)) { if (p.slick) burst(x + (Math.random() - 0.5) * 1.6, 0.2, z + 0.5, [0xffffff, 0xbfeaff], 1, 2.5, 3.5, 0.6); else throwCards('puff', x, 0.12, z + 0.3, 1, 0.9, 2.2, 0.5, 0.4); }
    }
  }
}

// ---------- Clipper, Digby and the birds ----------
function mower(dt) {
  const R = run, lead = R.active()[0] || R.players[0], c = R.charge, shake = Math.sin(time * 46) * 0.03, GREEN = [0x7ed957, 0x46a83c];
  if (c) { view.mz = 9; if (c.go) for (const L of c.lanes) { if (-c.z < camZ - 1.6) Y.card('mower', L * LANE, Math.abs(Math.sin(time * 40)) * 0.06, -c.z, { rot: shake, shadow: 1, glow: 0.4 }); if (Math.random() < dt * 50) burst(L * LANE, 0.4, -c.z + 0.6, [...GREEN, 0xffffff], 2, 5, 4); } return; }
  const want = R.over ? 0.5 : R.big ? 16 : 3.4 - Math.min(0, ...R.players.map(p => p.off)) * 0.75 + Math.max(0, R.gap - 6) * 0.1 - Math.max(0, 1 - R.gap / 26) * 0.7 * Math.max(0, Math.sin(time * 4.2)) ** 3; // snapping at your heels, but never so close that he hides you
  if (view.intro > 0.4 || R.over) view.mz += (want - view.mz) * Math.min(1, dt * (R.over ? 6 : 2.4)); view.mx += ((lead ? lead.x : 0) * 0.85 - view.mx) * Math.min(1, dt * 2.2); if (view.mz > camZ - 2.1) return;
  Y.card('mower', view.mx, Math.abs(Math.sin(time * 31)) * 0.05, view.mz, { s: 0.92, rot: shake, shadow: 1, glow: 0.4 }); if (mode === 'play' && Math.random() < dt * 20) burst(view.mx + (Math.random() - 0.5) * 2.4, 0.3, view.mz - 0.3, GREEN, 1, 3, 5, 0.5);
}
function chase(d, v, dt) { // Digby pops along ahead of the runners, and waves from the end of his trail
  const s = run.sections.find(q => q.dig && !q.passed && q.a < d + 80); if (!s || run.over) { view.mole = null; return; } let m = view.mole; if (!m || m.s !== s) m = view.mole = { s, d: s.dig.a + 1, x: run.digX(s, s.dig.a) };
  const lead = Math.max(9, v * 0.85), want = Math.min(s.dig.b + 1.5, d + lead), going = m.d < s.dig.b + 1; if (want > m.d) m.d = Math.min(want, m.d + v * 1.6 * dt + 0.001);
  const off = d + lead > s.dig.a, x = run.digX(s, Math.min(m.d, s.dig.b)), on = off && going, tilt = (m.x - x) * 0.5 + (going ? 0 : Math.sin(time * 9) * 0.14); m.x = x; if (d - m.d < 5) Y.card(on ? 'digby' : 'digbyF', x, on ? Math.abs(Math.sin(time * 8)) * 0.4 : 0, d - m.d, { s: 1.05, rot: tilt, shadow: 1, glow: 0.5 });
  if (on && mode === 'play') { if (!m.told) { m.told = true; shout('Follow Digby!', 'good', 1100); fx.item(); } if (Math.random() < dt * 34) burst(x + (Math.random() - 0.5) * 1.6, 0.25, d - m.d + 0.6, [0x6b4226, 0x82543a, 0x9c6b48], 1, 3, 4.5, 0.6); }
}
const BIRDS = [0x3d8bff, 0xffc83d, 0xff5a5f, 0xffffff, 0x9a6bff, 0xff8a2a];
function flock(d, dt) { // birds sit on the fences, and flutter off when the runners come close
  for (const s of run.sections) {
    if (s.b > d + 76) continue; if (!s.birds) { s.birds = []; for (let n = Y.lite > 1 || Math.random() < 0.25 ? 0 : 2 + Math.random() * 4 | 0; n > 0; n--) s.birds.push({ x: (Math.random() < 0.5 ? -1 : 1) * (4.5 + Math.random() * 7.5), t: Math.random() * 9, s: 0.9 + Math.random() * 0.3, c: BIRDS[Math.random() * BIRDS.length | 0] }); }
    if (s.b - d < 8.5 && run.time > 0 && s.birds.length) { for (const b of s.birds) view.air.push({ ...b, y: 1.93, d: s.b, k: -Math.random() * 0.22, up: 3.5 + Math.random() * 3, vx: Math.sign(b.x) * (1.5 + Math.random() * 3.5), vd: 9 + Math.random() * 9 }); if (mode === 'play') fx.birds(s.birds.length); s.birds = []; }
  }
  for (let i = view.air.length - 1; i >= 0; i--) { const b = view.air[i]; b.k += dt; if (b.k > 2.4) { view.air.splice(i, 1); continue; } if (b.k > 0) { b.x += b.vx * dt; b.y += b.up * dt; b.d += b.vd * dt; } Y.card('birdFly', b.x, b.y, d - b.d, { s: b.s, h: 0.35 + Math.abs(Math.sin(b.k * 19)) * 1.1, rgb: b.c, mix: b.c === 0xffffff ? 0 : 0.42, glow: 0.4 }); }
}
function weather(R, yard, dt) {
  if (yard === 'snow' && !R.big && Math.random() < dt * (Y.lite ? 20 : 40)) bit('flake', Math.random() * 20 - 10, 5 + Math.random() * 3, -3 - Math.random() * 20, Math.random() - 0.5, -2.2, 0, -1, 0.8 + Math.random() * 0.7, 2.2, 0, 0.6);
  if (Y.night > 0.6 && yard !== 'moon' && Math.random() < dt * 9) bit('spark', (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 6), 0.8 + Math.random() * 2.6, -12 - Math.random() * 20, Math.random() * 2 - 1, 0.4, 0, 0xffe98a, 1.5, 2.4, 0, 1); // fireflies
  if (R.big && Math.random() < dt * 40) { const x = (Math.random() < 0.5 ? -1 : 1) * (2.5 + Math.random() * 7); view.wind = view.wind || []; if (view.wind.length < 16) view.wind.push([x, 5 + Math.random() * 8, -46]); }
  for (let i = (view.wind || []).length - 1; i >= 0; i--) { const w = view.wind[i]; w[2] += (R.v + 30) * dt; if (w[2] > 5) { view.wind.splice(i, 1); continue; } st.quad('cards', w[2], [w[0] - 0.04, w[1], w[2], w[0] + 0.04, w[1], w[2], w[0] + 0.04, w[1], w[2] - 3.6, w[0] - 0.04, w[1], w[2] - 3.6], W(), { rgb: 0xffffff, mix: 1, glow: 1, a: 0.7 }); }
}

// ---------- lined up for the camera: the title, and the end of a run ----------
function lineup(dt) { // someone new does a jump for joy, and now and then somebody else does too. After a run everyone is cheering, with the winner in front
  const cs = view.crit.filter(Boolean), won = mode === 'end', at = won && run.rivals && PODIUM[cs.length] || SPOTS[cs.length] || SPOTS[6]; if (won && run.rivals) cs.sort((a, b) => points(b.p) - points(a.p));
  if (cs.length > 3) { const y = 1.15, z = -1.2, w = 3; st.quad('cards', z - 2, [-w, y, z, w, y, z, w, y, z - 2, -w, y, z - 2], W(), { rgb: 0xe0a765, mix: 1, glow: 0.4 }); st.quad('cards', z - 0.02, [-w - 0.1, 0, z, w + 0.1, 0, z, w + 0.1, y + 0.1, z, -w - 0.1, y + 0.1, z], W(), { rgb: INK, mix: 1 }); st.quad('cards', z, [-w, 0.08, z + 0.02, w, 0.08, z + 0.02, w, y, z + 0.02, -w, y, z + 0.02], W(), { rgb: 0xc07f43, mix: 1, glow: 0.4 }); for (let i = -2; i < 3; i++) st.quad('cards', z + 0.01, [i - 0.03, 0.08, z + 0.03, i + 0.03, 0.08, z + 0.03, i + 0.03, y, z + 0.03, i - 0.03, y, z + 0.03], W(), { rgb: INK, mix: 1 }); } // a step for the back row
  cs.forEach((c, i) => {
    if (c.joy === undefined) c.joy = i === 0 || c.fresh || won ? 1.3 + (won ? i * 0.2 : 0) : 0; if (c.joy <= 0 && Math.random() < dt * (won ? i ? 0.35 : 1 : 0.09)) c.joy = 1.3; c.joy -= dt; c.ph += dt * 4; c.spin += dt * (c.joy > 0 ? 30 : 5);
    const [x, z] = at[i], up = c.joy > 0 ? Math.min(1, c.joy / 1.3) : 0, u = up * 2 % 1, h = c.joy > 0 ? Math.sin(u * PI) : 0, y = (z < -1 ? 1.15 : 0) + h * 0.75, sy = 1 + Math.sin(time * 3 + i * 1.7) * 0.02 + h * 0.06, P = c.root.position; P.x = x; P.y = y; P.z = z; c.root.visible = true;
    ring(x, (z < -1 ? 1.15 : 0) + 0.03, z, 0.95, INK, 1, z < -1 ? 1 : 0); ring(x, (z < -1 ? 1.15 : 0) + 0.04, z, 0.88, COLOR[c.i], 1, z < -1 ? 1 : 0);
    const D = dopt; D.x = x; D.y = y; D.z = z; D.floor = z < -1 ? 1.15 : 0; D.yaw = PI + Math.sin(time * 0.9 + i * 2) * 0.22 + (up > 0.5 && (won || i === 0) ? ease(1 - u) * PI * 2 : 0); D.roll = Math.sin(time * 1.6 + i) * 0.03; D.sx = 2 - sy; D.sy = sy; D.nod = Math.sin(time * 2.1 + i * 2.2) * 0.05; D.flop = Math.sin(time * 2.6 + i) * 0.06; D.stand = 1; D.phase = c.ph; D.run = 0; D.air = 0; D.arms = h > 0 ? 1 : i === 0 ? 0.12 : 0; D.lift = 0; D.pitch = 0; D.sway = 0; D.scale = cs.length > 3 ? 1.0 : 1.12; D.hat = c.hat; D.spin = c.spin; D.mix = 0; D.noShadow = false; drawDoll(st, Y.S, c.i, D);
  });
  Y.card('mowerF', cs.length > 3 ? 4.8 : 3.3, Math.abs(Math.sin(time * 30)) * 0.03, -7.5, { s: 1.25, shadow: 1, glow: 0.4, rot: Math.sin(time * 30) * 0.012 });
}

// ---------- the camera ----------
let camZ = 7.6;
function camera(dt, posed) {
  const R = run, V = view, act = R.players.filter(p => p.act !== 'ride'), n = R.players.length; let mx = 0, my = 0; for (const p of act) { mx += p.x; my = Math.max(my, p.y); } mx /= act.length || 1; const e = Math.min(1, dt * 7);
  V.camX += (mx * (tall ? 0.8 : 0.62) - V.camX) * e; V.camY += (my - V.camY) * Math.min(1, dt * 5); V.shake = Math.max(0, V.shake - dt * 2.4); V.kick += ((R.boost > 0 || R.big || R.fizz > 0 ? 1 : 0) - V.kick) * Math.min(1, dt * 4); V.sky += ((R.big ? 1 : 0) - V.sky) * Math.min(1, dt * 2); if (R.fizz > 0 && Math.random() < dt * 50) burst((act[0] ? act[0].x : 0) + Math.random() - 0.5, 0.5 + Math.random(), 0.4, [0xffffff, 0xcff4ff], 1, 2, 3, 1);
  const free = tall && mode === 'end' ? V.free || 0.5 : 0, far = ((tall ? 9.6 : 8.4) + Math.min(n - 1, 2) * (tall ? 1.5 : 1.25) + (n > 3 ? 1 : 0)) * (free ? Math.max(1, 0.55 / free) : 1); // on an upright screen the card is below them, and as tall as it needs to be
  const T = [Math.sin(time * 0.3) * 0.5, 2.5 + (n > 3 ? 0.9 : 0), far, 0, n > 3 ? 1.7 : 1.15, 0, tall ? 52 : 44, posed ? tall ? 0 : -0.48 : 0, posed ? 2 * (free ? 0.54 - free * 0.62 : tall ? 0.05 + Math.max(0, Math.min(0.15, 0.585 - (V.free || 0.585))) : -0.12) : 0];
  if (posed) { camZ = far; st.camera(...T); return; }
  const sh = CALM ? 0 : V.shake * V.shake * 0.45, many = [0, 0, 1.6, 2, 2.6, 3, 3.2][n] || 0, G = [V.camX + Math.sin(time * 71) * sh, (tall ? 6.9 : 5) + many * 0.6 + V.camY * 0.62 + V.sky * 2.5 + Math.cos(time * 63) * sh, (tall ? 9.2 : 7.6) + many - V.sky * 1.6, V.camX * 0.75, 1 - many * 0.35 + V.camY * (0.6 + V.sky * 0.28), -8.5, baseFov + V.kick * 7, 0, 0];
  if (V.intro < 1 && mode === 'play') V.intro = Math.min(1, V.intro + dt / (R.players.some(p => p.act !== 'run' || Math.abs(p.x - p.lane * LANE) > 0.4) ? 0.5 : INTRO)); // a run opens on everyone's faces, then they turn and go, before anything needs dodging
  if (V.intro < 1) { const u = ease((V.intro - 0.2) / 0.8); for (let i = 0; i < 9; i++) G[i] = T[i] + (G[i] - T[i]) * u; } camZ = G[2]; st.camera(...G);
}

// ---------- a frame ----------
Y.num = s => { if (mode === 'title' || mode === 'end') return 0; if (s.num === undefined) s.num = run.fences + run.sections.filter(q => !q.passed && q.choices && q.b < s.b).length + 1; return run.bestWas > 1 && s.num === run.bestWas + 1 ? -1 : s.num % 10 ? 0 : s.num; };
function draw(dt, show) {
  const R = run, d = R.dist, posed = mode === 'title' || mode === 'end', now = R.yardNow(), yard = now ? now.yard : 'lawn'; let tail = 0; for (const p of R.players) if (p.act !== 'ride') tail = Math.max(tail, -p.off);
  day += (R.fences / 6 - day) * Math.min(1, dt * 0.6); Y.fans = fans; Y.slots(R); if (born) { born = 0; dt = Math.max(dt, 2); } // a new view starts with its sky already up
  Y.drawSky(yard, day, dt, time, view.camX, st.asp > 1.1); dt = Math.min(dt, 0.1); Y.drawGround(R); flock(d, dt); Y.drawScenery(R, time);
  if (posed) lineup(dt); else { Y.drawObstacles(R, time, dt, tail); Y.drawTreats(R, time); chase(d, R.v, dt); team(dt, d); mower(dt); weather(R, yard, dt); }
  drawBits(dt); camera(dt, posed);
  if (probe) probe.mark('logic'); st.render(Y.sheet, show && !!Y.sheet); if (probe) probe.mark('gl');
}
// what only paper does when something happens; the bursts and shouts for both looks are in game.js
function saw(e) {
  const p = e.p, c = p && view.crit[p.i], a = c && c.root.position;
  if (e.k === 'crash' && c) { c.ball = 0; bit('pow', a.x, 1, a.z - 0.4, 0, 0, 0, -1, 1.15, 0.5, 0, 0.8); } else if (e.k === 'ride' && c) c.ball = 9;
  else if (e.k === 'land' && c) throwCards('puff', a.x, 0.15 + a.y, a.z, 4, 0.9, 3.6, 0.75, 0.45); else if (e.k === 'jump' && c) throwCards('puff', a.x, 0.2 + a.y, a.z, 3, 0.8, 2.6, 0.6, 0.4);
  else if (e.k === 'cap' && c && mode === 'play') bit('star', e.c.x, e.c.y, a.z - 0.2, Math.random() - 0.5, 3, 0, -1, 0.55, 0.4); else if (e.k === 'hoop' && c) throwCards('star', a.x, a.y + 0.9, a.z, 5, 5, 5, 0.6, 0.8); else if (e.k === 'hop' && e.how === 'perfect' && c) throwCards('star', a.x, a.y + 1, a.z, 4, 6, 4, 0.6, 0.8);
  else if (e.k === 'bounce') e.o.spring = 0.35;
}
const none = () => {};
const spot = (x, y, z) => { const M = st.M, w = M[3] * x + M[7] * y + M[11] * z + M[15]; return [0.5 + (M[0] * x + M[4] * y + M[8] * z + M[12]) / w / 2, 0.5 - (M[1] * x + M[5] * y + M[9] * z + M[13]) / w / 2]; }; // where on the screen that is, 0 to 1
return {
  spot, gl: st.gl, pools: {}, ready, loaded, resize, quality() { sight(); resize(); }, sight() { sight(); }, newView, critter, dropCrit, wearHat, draw, burst, warm: none, preload: none, title: none, signs: none, words: none, saw,
  newDay() { day = 0; born = 1; }, stats: () => ({ calls: st.calls, tris: st.count * 2, geo: 1, texs: st.texs }),
  dispose() { gone = true; const x = st.gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); },
};
}
