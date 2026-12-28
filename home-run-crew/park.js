// Everything Home Run Crew draws in 3D, for both games: the ballpark, the crew, the dog, the machine, the ball and the camera.
// It only reads the game (rules.js) and never changes it. Models: tools/homerun-art/models.py. Field units: home plate 0, 0, y runs away, z is up.
// calm (the One Button game): no hit-stop, no spin, no bursts, and the camera takes its time. Nothing here blinks or shakes in either game.
import * as THREE from './three.module.min.js';
import { MODELS } from './models.js';

const { BASES, HIT, T } = window.Rules, TAU = Math.PI * 2, HOOP = [0.25, 0.35, 1.2], MUZZLE = [0, 4.35, 1.05], MOUND = [0, 5], THROWER = [0, 4];
const clamp = (k, a = 0, b = 1) => Math.max(a, Math.min(b, k)), mix = (a, b, k) => a + (b - a) * k, ease = k => { k = clamp(k); return k * k * (3 - 2 * k); }, turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k, facing = (dx, dy) => Math.atan2(dx, -dy);
const QUIET = ['#dccbb6', '#d2bdb6', '#aeadc6', '#d8bfb6', '#b4c2ac'], GOLD = '#ffc02a', CREAM = '#fff8ea', INK = '#1f2a3a'; // the crowd wears no player's color (tools/colorblind.mjs)

function geometry(name, light) {
  const m = MODELS[name], tri = light && m.l || m.i, bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, g = new THREE.BufferGeometry(), C = new THREE.Color();
  const p = Float32Array.from(new Int16Array(bytes(m.p)), v => v / 32767 * m.size), n = Float32Array.from(new Int8Array(bytes(m.n)), v => v / 127), c = Float32Array.from(new Uint8Array(bytes(m.c)), v => v / 255);
  for (let i = 0; i < c.length; i += 3) C.setRGB(c[i], c[i + 1], c[i + 2], THREE.SRGBColorSpace).toArray(c, i);
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(tri)), 1)); return g;
}

// ---------- how a player stands. Hands are measured on the body, feet on the ground; the body faces -y. ----------
// [lean, twist, lift, squash, roll,  left hand x y z,  right hand x y z,  left foot x y z,  right foot x y z,  where the bat points x y z]
const POSE = {
  idle: [0, 0, 0, 1, 0, -0.64, -0.24, 0.62, 0.64, -0.24, 0.62, -0.25, 0, 0.14, 0.25, 0, 0.14, 0, 0, 1],
  cheer: [-0.06, 0, 0.1, 1.03, 0, -0.76, -0.14, 1.62, 0.76, -0.14, 1.62, -0.25, 0, 0.14, 0.25, 0, 0.14, 0, 0, 1],
  ready: [0.16, 0, -0.08, 0.97, 0, -0.5, -0.56, 0.74, 0.68, -0.38, 0.68, -0.4, 0, 0.14, 0.4, 0, 0.14, 0, 0, 1],
  watch: [-0.04, 0, -0.03, 1, 0, -0.6, -0.4, 0.9, 0.5, -0.5, 1.3, -0.36, 0, 0.14, 0.36, 0, 0.14, 0, 0, 1],
  got: [-0.1, 0, 0.16, 1.07, 0, -0.76, -0.1, 1.3, 0.42, -0.34, 1.86, -0.3, 0, 0.14, 0.3, 0, 0.14, 0, 0, 1],
  oops: [0.12, 0, -0.05, 0.95, 0, -0.42, -0.36, 1.56, 0.42, -0.36, 1.56, -0.25, 0, 0.14, 0.25, 0, 0.14, 0, 0, 1],
  // batting: the pitcher is on the player's +x side, the bat comes round from -x over the plate at -y
  stance: [0.1, -0.35, -0.05, 0.98, 0, -0.46, -0.52, 0.94, -0.32, -0.6, 1.02, -0.42, 0.02, 0.14, 0.42, -0.04, 0.14, -0.45, 0.2, 1],
  load: [0.1, -0.75, -0.09, 0.95, 0, -0.52, -0.46, 1.02, -0.38, -0.56, 1.1, -0.44, 0.02, 0.14, 0.34, -0.1, 0.24, -0.6, 0.45, 0.9],
  s1: [0.12, -0.2, -0.06, 0.97, 0, -0.3, -0.58, 1.0, -0.14, -0.64, 1.02, -0.42, 0.02, 0.14, 0.52, -0.06, 0.14, -1, -0.35, 0.2],
  s2: [0.08, 0.25, -0.03, 1.02, 0, -0.06, -0.72, 0.98, 0.1, -0.74, 1.0, -0.4, 0.02, 0.14, 0.55, -0.04, 0.14, -0.1, -1, 0.08],
  s3: [0, 0.7, 0, 1.04, 0, 0.18, -0.68, 1.06, 0.32, -0.62, 1.1, -0.36, -0.06, 0.18, 0.55, -0.02, 0.14, 1, -0.4, 0.25],
  s4: [-0.06, 0.95, 0, 1.03, 0, 0.36, -0.44, 1.24, 0.46, -0.36, 1.32, -0.34, -0.1, 0.2, 0.55, 0, 0.14, 0.75, 0.6, 0.75],
}, SWING = [[0, 'load'], [0.05, 's1'], [0.1, 's2'], [0.16, 's3'], [0.24, 's4']];
const blend = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
function swingPose(t) { for (let i = 1; i < SWING.length; i++) if (t < SWING[i][0]) return blend(POSE[SWING[i - 1][1]], POSE[SWING[i][1]], (t - SWING[i - 1][0]) / (SWING[i][0] - SWING[i - 1][0])); return POSE.s4; }
function runPose(k) { const s = Math.sin(TAU * k), c = Math.cos(TAU * k); return [0.21, 0.06 * s, 0.06 * Math.abs(c), 1, 0, -0.58, -0.42 * s - 0.12, 0.88 + 0.12 * Math.abs(s), 0.58, 0.42 * s - 0.12, 0.88 + 0.12 * Math.abs(s), -0.24, -0.5 * s, 0.14 + 0.3 * Math.max(0, -c), 0.24, 0.5 * s, 0.14 + 0.3 * Math.max(0, c), 0, 0, 1]; }

export function makePark({ canvas, TV, colors, hq = !TV }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, 0.5, 220); cam.up.set(0, 0, 1);
  const V = new THREE.Vector3(), V2 = new THREE.Vector3(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = new THREE.Vector3(), M = new THREE.Matrix4(), BODY = new THREE.Matrix4(), WORLD = new THREE.Matrix4(), E = new THREE.Euler(), C = new THREE.Color(), UP = new THREE.Vector3(0, 0, 1);
  const hemi = new THREE.HemisphereLight('#eaf3ff', '#b9ae90', 2.05), sun = new THREE.DirectionalLight('#fff0d2', 2.2), DAY = new THREE.Color('#fff0d2'), EVENING = new THREE.Color('#ffd09a'), SKY = new THREE.Color('#ffffff'), DUSK = new THREE.Color('#ffdcc0');
  hemi.position.set(0, 0, 1); sun.position.set(-16, -12, 24); scene.add(hemi, sun, sun.target); sun.target.position.set(0, 8, 0); sun.position.add(sun.target.position);
  // shadows: drawn live where there is power for it. The TV draws those of the park once, and puts a soft round one under everything that moves.
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = hq ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = hq; renderer.shadowMap.needsUpdate = true; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 24, bottom: -20, near: 1, far: 80 });
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), plain = new THREE.MeshLambertMaterial(), G = Object.fromEntries(Object.keys(MODELS).map(n => [n, geometry(n, !hq)]));
  // things painted on the ground go down before anything that stands on it, so they never flicker against it
  const paint = o => new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false, blending: THREE.CustomBlending, ...o });
  const solid = (name, parent = scene, cast = true) => { const m = new THREE.Mesh(G[name], mat); m.castShadow = cast; m.receiveShadow = cast; parent.add(m); return m; };
  const ground = new THREE.Mesh(G.ground, new THREE.MeshLambertMaterial({ vertexColors: true, depthTest: false, depthWrite: false })); ground.renderOrder = -5; ground.receiveShadow = true; scene.add(ground); const yard = solid('yard');
  const dome = new THREE.SphereGeometry(180, 24, 12).rotateX(Math.PI / 2), tint = []; { const top = new THREE.Color('#7dbdf2'), low = new THREE.Color('#fff1d0'), p = dome.attributes.position; for (let i = 0; i < p.count; i++) tint.push(...C.copy(low).lerp(top, clamp(p.getZ(i) / 180 / 0.24)).toArray()); } dome.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  const sky = new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthTest: false, depthWrite: false })); sky.renderOrder = -9; scene.add(sky);

  /** Many copies of one shape in a single draw: put() each frame, then done(). */
  function many(geo, material, most, { order = 0, cast = false } = {}) {
    const m = new THREE.InstancedMesh(geo, material, most); m.frustumCulled = false; m.renderOrder = order; m.castShadow = cast && hq; m.receiveShadow = cast && hq; scene.add(m); let n = 0;
    return { m, put(matrix, color) { if (n >= most) return; m.setMatrixAt(n, matrix); if (color) m.setColorAt(n, C.set(color)); n++; }, at(x, y, z, s, color, sy = s, sz = s) { this.put(M.compose(V.set(x, y, z), Q.identity(), S.set(s, sy, sz)), color); }, done() { m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } n = 0; } };
  }
  // a soft round shadow: the ground is multiplied by this picture
  const soft = document.createElement('canvas'); soft.width = soft.height = 64; { const g = soft.getContext('2d'), r = g.createRadialGradient(32, 32, 5, 32, 32, 31); r.addColorStop(0, '#93a5a0'); r.addColorStop(0.5, '#adbbb6'); r.addColorStop(1, '#ffffff'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); } const dim = new THREE.CanvasTexture(soft); dim.colorSpace = THREE.SRGBColorSpace;
  const LIMB = 0.3, shade = many(new THREE.PlaneGeometry(2, 2), paint({ map: dim, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor }), 24, { order: -3 }), rings = many(new THREE.RingGeometry(0.88, 1, 48), paint({}), 20, { order: -2 });
  const limbs = many(new THREE.CapsuleGeometry(0.115, LIMB, hq ? 2 : 1, hq ? 8 : 7).rotateX(Math.PI / 2), plain, 56, { cast: true }), hands = many(G.hand, mat, 12, { cast: true }), feet = many(G.foot, mat, 12, { cast: true }), gloves = many(G.glove, mat, 6, { cast: true }), bats = many(G.bat, mat, 2, { cast: true }), balls = many(G.ball, mat, 10, { cast: true }), bits = many(new THREE.IcosahedronGeometry(1, 1), plain, 60);
  const bodies = colors.map((_, i) => solid(`body${i}`)), dogMesh = solid('dog'), machine = solid('machine'); for (const m of [...bodies, dogMesh, machine]) { m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = hq; }
  const clouds = many(G.cloud, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#a9b0bd' }), 5); for (const [x, y, z, s] of [[-46, 120, 30, 5], [30, 130, 36, 6], [80, 110, 27, 5], [-95, 100, 34, 6], [-6, 140, 47, 5]]) clouds.at(x, y, z, s); clouds.done();
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(1, 0.055, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: CREAM })), edge = new THREE.Mesh(new THREE.TorusGeometry(1, 0.1, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: INK })), pane = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide })); edge.position.y = 0.05; pane.position.y = 0.06; const gate = new THREE.Group(); gate.add(hoop, edge, pane); gate.position.set(...HOOP); scene.add(gate);
  // the crowd sits on the two stands behind the fence (the same sums as models.py)
  const fence = a => 26.5 - 6.5 * Math.min(1.3, Math.abs(a) / 50) ** 2, fans = []; for (const s of [-1, 1]) for (let row = 0; row < 3; row++) for (let n = 0; n < 12; n++) { const a = s * (14.2 + n * 2.6 + (row % 2) * 1.1), r = fence(a) + 1.75 + row * 1.25, q = a * Math.PI / 180; fans.push({ x: Math.sin(q) * r, y: Math.cos(q) * r, z: 1 + row * 0.75, turn: -q, c: QUIET[(n * 7 + row * 3) % 5], w: (n * 13 + row * 29) % 17 / 17, s: 0.95 + (n * 5 + row) % 4 * 0.05 }); }
  const crowd = many(G.fan, mat, fans.length);

  // ---------- one puppet ----------
  const jointA = new THREE.Vector3(), jointB = new THREE.Vector3(), knee = new THREE.Vector3(), bend = new THREE.Vector3();
  function bone(a, b, color, thick = 1) { V2.copy(b).sub(a); const l = V2.length() || 0.001; Q2.setFromUnitVectors(UP, V2.multiplyScalar(1 / l)); limbs.put(M.compose(V.copy(a).add(b).multiplyScalar(0.5), Q2, S.set(thick, thick, Math.max(0.35, l / LIMB))), color); }
  /** two bones from a to b, with the joint pushed toward `bend` when the limb is not stretched */
  function limb(a, b, reach, color, thick) { const d = a.distanceTo(b), out = Math.sqrt(Math.max(0.0004, (reach / 2) ** 2 - (d / 2) ** 2)); knee.copy(a).add(b).multiplyScalar(0.5).addScaledVector(bend.normalize(), out); bone(a, knee, color, thick); bone(knee, b, color, thick); }
  function puppet(i, w, tool) {
    const p = w.pose, color = colors[i]; WORLD.compose(V.set(w.x, w.y, w.z || 0), Q.setFromAxisAngle(UP, w.turn + (w.spin || 0)), S.set(1, 1, 1)); const wide = 1 / Math.sqrt(p[3]);
    BODY.compose(V.set(0, 0, p[2] + 0.45), Q.setFromEuler(E.set(p[0], p[4], p[1], 'ZXY')), S.set(wide, wide, p[3])).multiply(M.makeTranslation(0, 0, -0.45)).premultiply(WORLD); const m = bodies[i]; m.matrix.copy(BODY); m.visible = true; m.matrixWorldNeedsUpdate = true;
    for (const [side, h, f] of [[-1, 5, 11], [1, 8, 14]]) {
      jointA.set(side * 0.5, -0.02, 0.98).applyMatrix4(BODY); jointB.set(p[h], p[h + 1], p[h + 2]).applyMatrix4(BODY); bend.set(side * 0.9, 0.25, -0.6).transformDirection(BODY); limb(jointA, jointB, 0.68, color, 0.95); hands.at(jointB.x, jointB.y, jointB.z, 1);
      jointA.set(side * 0.22, 0, 0.5).applyMatrix4(BODY); jointB.set(p[f], p[f + 1] + 0.04, p[f + 2] + 0.07).applyMatrix4(WORLD); bend.set(side * 0.2, -1, 0.1).transformDirection(WORLD); limb(jointA, jointB, 0.46, color, 1.15);
      feet.put(M.makeTranslation(p[f], p[f + 1], p[f + 2]).premultiply(WORLD));
    }
    if (tool === 'bat') { V2.set(p[17], p[18], p[19]).normalize(); bats.put(M.compose(V.set((p[5] + p[8]) / 2, (p[6] + p[9]) / 2, (p[7] + p[10]) / 2), Q.setFromUnitVectors(UP, V2), S.set(1, 1, 1)).premultiply(BODY)); }
    if (tool === 'glove') { gloves.put(M.compose(V.set(p[8], p[9] - 0.05, p[10]), Q.setFromEuler(E.set(-0.5 + clamp(p[10] - 0.8) * 0.5, 0, 0)), S.setScalar(1)).premultiply(BODY)); w.hand = V.set(p[8], p[9] - 0.2, p[10] + 0.12).applyMatrix4(BODY).toArray(); }
    if (w.z < 0.3 || !w.z) shade.at(w.x + 0.08, w.y + 0.06, 0, hq ? 0.62 : 0.9);
  }

  // ---------- who is where ----------
  const who = colors.map((_, i) => ({ x: (i - 2.5) * 1.5, y: -0.6, z: 0, turn: 0, stride: 0, pose: POSE.idle, go: 0, hop: 9, leg: [0, 0], at: 0 })), dog = { x: 3, y: 9, turn: 0, stride: 0, go: 0, from: null }, mach = { x: 0, y: 5, pop: 9 };
  let clock = 0, wide = 1.78, cheer = 9, cheerSize = 1, swing = 9, missed = 9, glow = 0, trail = [], trailColor = CREAM, dots = [], view = null, glide = null, shot = '', ballAt = null, ballFor = 0, last = '', idle = -1;
  /** where runner i waits at each base, so nobody hides anybody: before first base they line up beside the path, out of the batter's way */
  function spot(game, i, base) {
    const line = game.all().filter(r => r.at === base || base % 4 === 0), n = Math.max(0, line.filter(r => r.i !== game.bat || base % 4).findIndex(r => r.i === i)), [x, y] = BASES[base];
    if (game.phase === 'beat' && game.last && game.last.homer) { const all = game.all(), c = all.findIndex(r => r.i === i) - (all.length - 1) / 2; return wide > 1 ? [c * 1.35, -0.6 - Math.abs(c) * 0.12] : [((c + 9) % 3 - 1) * 1.3, c > 0 ? 0.6 : -0.9]; } // after a home run they all meet at the plate
    if (base === 4) return [0.2, 0.2]; if (!base) return wide > 1 ? [3.35 + n * 0.8, 1.35 + n * 0.68] : [1.9 + (n % 2) * 0.9, -0.6 + n * 0.7];
    if (line.length < 2) return [x, y]; const c = n - (line.length - 1) / 2, a = Math.atan2(y - 5, x) + c * 0.72; return [x + Math.cos(a) * 1.15, y + Math.sin(a) * 1.15]; // around the outside of the base
  }
  function fielder(game, i) {
    const all = game.order.filter(q => game.seats[q].on), N = all.length, n = all.indexOf(i), b = game.balls.find(q => q.who.includes(i)); if (n < 0) return [9, 12];
    if (game.phase !== 'swap' && b && b.all) { const c = n - (N - 1) / 2; return wide > 1 ? [c * 1.35, 13.6 - Math.abs(c) * 0.25] : [c * 1.0, 12.4 + (n % 2) * 1.1]; } // the whole crew under one ball
    if (game.phase !== 'swap' && b && b.big) { const g = game.balls.indexOf(b), k = b.who.indexOf(i) - (b.who.length - 1) / 2, c = g - (game.balls.length - 1) / 2; return wide > 1 ? [c * 4.6 + k * 1.5, 13.8 - Math.abs(c) * 0.5] : [c * 2.4 + k * 1.25, 12 + (g % 2) * 2.6]; }
    const c = n - (N - 1) / 2; return wide > 1 ? [c * 2.55, 14 - Math.abs(c) * 0.35] : [c * 1.15, 12.2 + (n % 2) * 2.4];
  }
  function place(s, i) {
    const g = s.game; if (!g || g.over) return wide > 1 ? [(i - 2.5) * 1.45, -1.1] : [((i % 3) - 1) * 1.5 + (i > 2 ? 0.35 : 0), i > 2 ? -0.4 : -1.9];
    if (g.half === 'field') return fielder(g, i); const r = g.runners[i]; if (i === g.bat && !g.hit) return [-1.12, 0.12];
    const b = spot(g, i, r.at); if (r.k >= 1) return b; const w = who[i]; if (w.at !== r.at || w.back !== r.back) { w.at = r.at; w.back = r.back; w.leg = [w.x, w.y]; w.k0 = r.k; } const k = clamp((r.k - w.k0) / (1 - w.k0 || 1)); return [mix(w.leg[0], b[0], k), mix(w.leg[1], b[1], k)];
  }
  function walk(w, to, dt, pace) { const dx = to[0] - w.x, dy = to[1] - w.y, d = Math.hypot(dx, dy), l = Math.min(d, pace * dt); if (d > 1e-4) { w.x += dx / d * l; w.y += dy / d * l; } w.go = dt ? l / dt : 0; w.stride += l * 0.42 * Math.min(1, (w === dog ? 3.4 : 3) / (w.go || 1)); if (w.go > 0.4) w.turn = turnTo(w.turn, facing(dx, dy), clamp(dt * 14)); return w.go > 0.4; }
  function burst(at, n, color, speed, size) { for (let i = 0; i < n; i++) { const a = i / n * TAU; dots.push({ x: at[0], y: at[1], z: at[2], vx: Math.cos(a) * speed, vy: -0.6, vz: Math.sin(a) * speed, t: 0, life: 0.5, s: size, c: color, fall: 2 }); } }
  const confetti = calm => { for (let i = 0; i < 44; i++) dots.push({ x: (Math.random() * 2 - 1) * 9, y: 6 + Math.random() * 12, z: 7 + Math.random() * 5, vx: 0, vy: 0, vz: -1.3 - Math.random() * 0.6, t: 0, life: calm ? 6 : 5, s: 0.1 + Math.random() * 0.05, c: colors[i % 6], fall: 0, sway: 1 }); };

  // ---------- the camera: a few places to stand, and a glide between them, never a cut ----------
  const CAMS = { title: [[0, -9.4, 3.1], [0, 3, 2.1], 36], bat: [[0.9, -6.1, 3.2], [0.1, 4.5, 1.1], 36], calm: [[0.7, -7.2, 4.1], [0.2, 4, 0.9], 36], run: [[0, -9.2, 9.4], [0, 4.7, 0], 38], catch: [[0, -1.4, 6], [0, 13, 1.35], 36], home: [[2.4, -8.4, 2.7], [0.1, 1, 1.6], 36] };
  const TALL = { title: [[0, -14, 4.4], [0, 0, 5.4], 44], bat: [[0.5, -7.4, 3.7], [-0.1, 3, 1.1], 52], run: [[0, -13, 15], [0, 4, 0], 52], catch: [[0, -1.5, 8], [0, 12, 1.6], 52], home: [[2, -12, 4.2], [0, 0, 1.4], 44] };
  function aim(s, dt) {
    const g = s.game, ph = g && g.phase; let want = 'title', slow = s.calm ? 2 : 1.1;
    if (g && !g.over) {
      want = g.half === 'field' ? (ph === 'swap' && g.t < 0.9 ? 'run' : 'catch') : 'bat';
      if (g.half !== 'field') { if (ph === 'homer') want = !s.calm && g.t < 2.2 ? 'ball' : 'run'; else if (ph === 'run') want = !s.calm && g.last.kind > 1 && g.t < g.last.air + 0.15 ? 'ball' : 'run'; else if (ph === 'beat') want = g.last && g.last.homer ? 'home' : 'run'; else if (ph === 'swap') want = g.t < 1.2 ? 'run' : 'bat'; }
    }
    if (g && ph === 'swap') slow = 2.2; else if (want === 'ball') slow = 0.8; const base = (wide > 1 ? CAMS : TALL)[want === 'ball' ? 'run' : want === 'bat' && s.calm && wide > 1 ? 'calm' : want], at = [...base[0]], to = [...base[1]]; let fov = base[2];
    if (want === 'ball') { if (wide > 1) at.splice(0, 3, 0, -8.6, 7.8); if (ballAt) { to[0] = ballAt[0] * (ph === 'homer' ? 0.85 : 0.4); to[1] = clamp(ballAt[1], 3, ph === 'homer' ? 99 : 11); to[2] = Math.max(0.6, ballAt[2] * 0.8); } }
    if (want !== shot) { glide = view && shot ? { from: view, t: 0, len: slow } : null; shot = want; }
    let now = [...at, ...to, fov]; if (glide) { glide.t += dt; const k = ease(glide.t / glide.len); now = glide.from.map((v, i) => mix(v, now[i], k)); if (glide.t >= glide.len) glide = null; }
    else if (want === 'ball' && view) now = now.map((v, i) => mix(view[i], v, 1 - Math.exp(-dt * 7)));
    view = now; cam.position.set(now[0], now[1], now[2]); cam.lookAt(now[3], now[4], now[5]); if (cam.fov !== now[6]) { cam.fov = now[6]; cam.updateProjectionMatrix(); }
  }

  /** one picture (look false: move everybody but skip the picture, for tests). s: { game, seats, calm, hide (the crew is on cards in the menu) }; dt 0 when the game is paused */
  function draw(s, dt, look = true) {
    clock += dt; cheer += dt; swing += dt; missed += dt; mach.pop += dt; ballFor += dt; const g = s.game, ph = g && !g.over ? g.phase : '', field = !!ph && g.half === 'field', calm = s.calm; ballAt = null; let size = 0.3, spin = clock * 5;
    const wind = ph === 'settle' ? clamp((g.t - (g.len - T.wind)) / T.wind) : 0, team = g && !!g.half;

    // the machine squats while it winds up and pops up as the ball leaves; for the field it rolls toward the plate
    const m = field ? THROWER : MOUND; walk(mach, m, dt, g ? 3 : 99); if (g && ph !== last && (ph === 'pitch' || ph === 'lob')) mach.pop = 0; last = ph;
    const pop = mach.pop < 0.5 ? Math.exp(-mach.pop * 7) * Math.cos(mach.pop * 14) : 0, tall = 1 - 0.15 * ease(wind) + (calm ? 0.05 : 0.14) * pop; machine.matrix.compose(V.set(mach.x, mach.y, 0), Q.setFromAxisAngle(UP, field ? Math.PI : 0), S.set(1 / Math.sqrt(tall), 1 / Math.sqrt(tall), tall)); machine.matrixWorldNeedsUpdate = true; shade.at(mach.x, mach.y, 0, 1.2);

    // the ball at bat
    if (ph === 'pitch' || (ph === 'by' && ballFor < 1.1)) {
      const one = !team, F = one ? g.sp.grow : g.flight, t = ph === 'pitch' ? g.t : (s.past || F) + ballFor * 1; if (ph === 'pitch') { s.past = F + (one ? g.sp.full + g.sp.shrink : HIT.touch * g.sp.ease); ballFor = 0; if (one) s.past = g.t; }
      const hang = one ? g.sp.full : 0, u = t < F ? t / F : t < F + hang ? 1 : 1 + (t - F - hang) / F, over = Math.max(0, u - 1), arch = team && g.high ? 2.3 : 0.4;
      ballAt = [mix(MUZZLE[0], HOOP[0], Math.min(1, u)), mix(MUZZLE[1], HOOP[1], u), mix(MUZZLE[2], HOOP[2], Math.min(1, u)) + arch * 4 * Math.min(1, u) * (1 - Math.min(1, u)) - over * over * 6 - (ph === 'by' && one ? ballFor * 0.6 : 0)]; ballAt[2] = Math.max(0.25, ballAt[2]);
      size = one ? 0.64 * (ph === 'by' ? Math.max(0, 0.3 - ballFor * 0.4) : g.size()) : mix(0.16, 0.45, Math.min(1, u) ** 2) * (ph === 'by' ? 1 - ballFor * 0.4 : 1); if (one) spin = clock * 1.2;
    }
    if (ph !== 'pitch' && ph !== 'by') ballFor = 0;
    // the ball in the air, the dog after it
    const L = g && g.last; let carry = false, dogTo = field ? [wide > 1 ? 6.6 : 3.2, wide > 1 ? 11.6 : 9.4] : team ? [g.side * 7, g.side ? 12.5 : 13.5] : [3.2, 8.6], chasing = false;
    if ((ph === 'run' || ph === 'homer') && L) {
      const air = team ? L.air : ph === 'homer' ? 3 : L.big ? 2.2 : 1.6, end = team ? [L.x, L.y] : ph === 'homer' ? [L.x * 2, 33] : [L.x * 1.8, L.big ? 17 : 11], kind = team ? L.kind : L.big ? 3 : 2, u = g.t / air, far = [0, 0.5, 3, 5][kind] * (ph === 'homer' ? 1.5 : 1);
      if (u < 1) { ballAt = [mix(HOOP[0], end[0], u), mix(HOOP[1], end[1], u), mix(HOOP[2], ph === 'homer' ? 4 : 0.25, u) + far * 4 * u * (1 - u)]; if (kind === 1) ballAt[2] = 0.28 + Math.abs(Math.cos(u * 9)) * (1 - u); size = mix(0.42, 0.26, clamp(g.t / 0.15)); }
      if (ph === 'run') {
        const q = clamp(g.t / g.len), there = Math.max(0.42, Math.min(0.7, air / g.len + 0.06)); chasing = true; if (!dog.from) dog.from = [dog.x, dog.y];
        if (q < there) { const k = clamp((q - 0.05) / (there - 0.05)); dogTo = [mix(dog.from[0], end[0], ease(k)), mix(dog.from[1], end[1], ease(k))]; if (u >= 1) ballAt = [end[0], end[1], 0.28 + Math.abs(Math.sin((u - 1) * 7)) * 0.5 * Math.exp(-(u - 1) * 5)]; }
        else { carry = true; const k = (q - there) / (1 - there); dogTo = [mix(end[0], 0.9, k), mix(end[1], 0.9, k)]; }
        if (u < 1.1) rings.at(end[0], end[1], 0, 0.75, CREAM);
      }
    } else dog.from = null;
    if (ph === 'beat' && L && !L.homer && g.t < 0.8) { carry = true; chasing = true; dogTo = [0.9, 0.9]; }

    // the field: one ball each, rings that close on the feet, and gloves going up
    if (field && (ph === 'lob' || ph === 'dive')) {
      const first = g.balls.length ? g.balls[0].at : 1; let lost = null;
      for (const b of g.balls) {
        const p = b.who.map(i => who[i]), x = p.reduce((a, w) => a + w.x, 0) / p.length, y = p[0].y - 0.35, u = ph === 'lob' ? 1 - (b.at - g.t) / first : 2, r = b.all ? 1.15 : b.big ? 0.56 : 0.29, open = b.who.some(i => g.runners[i].grab === null), kept = b.got.length === b.who.length;
        if (ph === 'lob' && open && b.at - g.t < 1.9 * g.sp.ease) { const near = 1 - clamp((b.at - g.t) / 1.9 / g.sp.ease), full = b.all ? 1 + p.length * 0.55 : b.big ? 1.5 : 0.8, flat = b.all ? 0.5 : 1, now = full * (1 + 1.3 * (1 - near)); rings.at(x, y + 0.3, 0, full, CREAM, full * flat); rings.at(x, y + 0.3, 0, now * 1.05, INK, now * 1.05 * flat); rings.at(x, y + 0.3, 0, now, b.at - g.t < HIT.good * g.sp.ease ? GOLD : CREAM, now * flat); }
        if (u > 0 && (ph === 'lob' ? open || u < 1 : false)) { const k = Math.min(1.06, u), z = mix(2.1, b.all ? 3 : b.big ? 2.0 : 1.7, k) + 3.1 * 4 * k * (1 - k); balls.put(M.compose(V.set(mix(THROWER[0], x, k), mix(THROWER[1], y, k), z), Q.setFromEuler(E.set(clock * 4, 0, 0)), S.setScalar(mix(0.6, 1, k) * r))); shade.at(mix(THROWER[0], x, k), mix(THROWER[1], y, k), 0, r * 1.3); }
        else if (u > 0 && (kept || (b.got.length && (!b.big || b.all))) && who[b.got[0]].hand) { const h = who[b.got[0]].hand, mid = b.got.reduce((a, i) => a + who[i].x, 0) / b.got.length; balls.at(b.big ? mid : h[0], h[1], h[2] + (b.all ? 0.95 : b.big ? 0.35 : 0), r * (b.big ? 1 : 0.8)); }
        else if (u > 0 && !(lost === null && ph === 'dive' && g.t > 0.7 && !b.got.length)) { balls.at(x + 0.5, y - 0.7, r); shade.at(x + 0.5, y - 0.7, 0, r * 1.3); }
        if (u > 0 && !b.got.length && lost === null && ph === 'dive') lost = [x + 0.5, y - 0.7];
      }
      if (lost) { dogTo = lost; carry = g.t > 0.75; }
    }

    // the crew
    for (const m of bodies) m.visible = false;
    who.forEach((w, i) => {
      if (!s.seats[i].on || s.hide) { w.set = false; return; } const to = place(s, i); if (!w.set || !g) { [w.x, w.y] = to; w.turn = 0; w.set = true; } w.hop += dt;
      const r = ph && g.runners[i], leg = r && !field && r.k < 1, bat = ph && !field && i === g.bat && !g.hit && !leg, hitter = ph && !field && i === g.bat && swing < 0.5; let want, rate = 14, tool = '';
      const held = hitter && g.hit; if (held) w.leg = [w.x, w.y]; const moving = !held && walk(w, to, dt, leg ? 30 : field && ph !== 'swap' ? 7 : calm ? 3 : ph === 'swap' ? 6 : 4.2); w.spin = 0;
      if (bat || held) {
        tool = 'bat'; w.turn = turnTo(w.turn, Math.PI / 2, clamp(dt * 12)); if (moving) { want = runPose(w.stride); w.turn = turnTo(w.turn, facing(to[0] - w.x, to[1] - w.y), 0.3); }
        else if (swing < 0.75) { want = swingPose(swing); rate = 60; if (missed < 0.75 && !calm) { w.spin = TAU * ease(swing / 0.6); } }
        else if (ph === 'pitch') want = blend(POSE.load, POSE.stance, 0.35); else if (wind) want = blend(POSE.stance, POSE.load, ease(wind)); else { want = POSE.stance.slice(); want[1] += Math.sin(clock * 1.8) * 0.06; want[17] += Math.sin(clock * 1.8) * 0.12; if (team && ph === 'settle' && g.t < 0.9 && !g.tries) w.turn = turnTo(w.turn, 0.25, clamp(dt * 18)); }
      } else if (moving) { want = runPose(w.stride); rate = 30; if (field) tool = 'glove'; }
      else if (field) {
        tool = 'glove'; w.turn = turnTo(w.turn, 0, clamp(dt * 9)); const b = g.balls.find(q => q.who.includes(i)), got = r.grab === true, near = b && ph === 'lob' ? clamp(1 - (b.at - g.t) / 1.1) : 0;
        want = got ? b && b.big && (b.all || b.got.length === b.who.length) ? POSE.cheer : POSE.got : r.grab === false && ph !== 'swap' ? POSE.oops : near ? blend(POSE.ready, POSE.watch, ease(near)) : POSE.ready; if (got) { if (w.was !== true) w.hop = 0; rate = 26; } w.was = r.grab;
      } else {
        const won = ph && (ph === 'beat' || ph === 'homer') && L && (L.homer || L.scored.includes(i)), happy = won || (g && g.over); want = happy ? POSE.cheer : team && r.set && !g.hit ? POSE.ready : POSE.idle; if (happy && w.happy !== true) w.hop = 0; w.happy = happy;
        w.turn = turnTo(w.turn, !ph || (ph === 'beat' && L && L.homer) ? 0.1 : r.at % 4 === 0 ? (wide > 1 ? -0.95 : -0.5) : facing(-w.x * 0.5, 1 - w.y), clamp(dt * 9));
      }
      const k = dt ? 1 - Math.exp(-dt * rate) : 0; w.pose = blend(w.pose, want, w.fresh ? k : 1); w.fresh = true;
      const up = w.hop < 0.45 ? Math.sin(w.hop / 0.45 * Math.PI) * 0.45 : 0; w.z = up; if (w.hop > 0.45 && w.hop < 0.62) { w.pose = w.pose.slice(); w.pose[3] *= 1 - 0.08 * Math.sin((w.hop - 0.45) / 0.17 * Math.PI); } puppet(i, w, tool);
    });

    // the dog: legs gallop, and the ball rides in its mouth
    if (chasing) walk(dog, dogTo, dt, 99); else walk(dog, dogTo, dt, g ? 8 : 99); const gallop = dog.go > 0.4 && dt, a = dog.stride * 1.5 * TAU; if (!gallop && !(ph === 'beat')) dog.turn = turnTo(dog.turn, ph && !field ? facing(-dog.x, -dog.y) : 0.4, clamp(dt * 6));
    WORLD.compose(V.set(dog.x, dog.y, gallop ? 0.12 * Math.abs(Math.sin(a / 2)) : 0), Q.setFromEuler(E.set(gallop ? 0.1 * Math.sin(a) : 0, 0, dog.turn, 'ZXY')), S.setScalar(0.95)); dogMesh.matrix.copy(WORLD); dogMesh.matrixWorldNeedsUpdate = true; shade.at(dog.x, dog.y, 0, 0.95);
    for (const [x, y, o] of [[-0.2, -0.38, 0], [0.2, -0.38, 0.7], [-0.2, 0.42, Math.PI], [0.2, 0.42, Math.PI + 0.7]]) { const q = gallop ? Math.sin(a + o) : 0; jointA.set(x, y, 0.55).applyMatrix4(WORLD); jointB.set(x, y - q * 0.34, 0.12 + (gallop ? 0.14 * Math.max(0, Math.cos(a + o)) : 0)).applyMatrix4(WORLD); bone(jointA, jointB, '#fffaf0', 0.9); }
    if (carry) { V.set(0, -1.18, 0.92).applyMatrix4(WORLD); balls.at(V.x, V.y, V.z, 0.24); }

    // the ball, its shadow and its trail
    if (ballAt && !carry) {
      balls.put(M.compose(V.set(...ballAt), Q.setFromEuler(E.set(spin, 0, 0.4)), S.setScalar(size))); if (ballAt[1] < 24) shade.at(ballAt[0], ballAt[1], 0, size * 1.35);
      if (dt && (ph === 'run' || ph === 'homer') && !calm) { trail.unshift([...ballAt]); trail.length = Math.min(trail.length, trailColor === CREAM ? 9 : 15); }
    } else if (dt && trail.length) trail.pop();
    if (ph !== 'run' && ph !== 'homer') trail.length = 0; trail.forEach((p, n) => n && bits.at(p[0], p[1], p[2], 0.17 * (1 - n / trail.length), trailColor));
    for (const d of dots) { d.t += dt; d.vz -= d.fall * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; const k = d.t / d.life; if (k < 1 && d.z > 0) bits.at(d.x + (d.sway ? Math.sin(d.t * 1.6 + d.x * 9) * 0.3 : 0), d.y, d.z, d.s * (d.sway ? Math.min(1, (1 - k) * 4) : 1 - k), d.c, undefined, d.s * (d.sway ? 0.25 : 1 - k)); } dots = dots.filter(d => d.t < d.life && d.z > 0);

    // the hoop over the plate
    const show = ph && !field && (ph === 'settle' || ph === 'pitch') ? 1 : 0; s.hoop = mix(s.hoop || 0, show, dt ? 1 - Math.exp(-dt * 8) : 0); gate.visible = s.hoop > 0.02; gate.scale.setScalar((team ? 0.52 : 0.72) * s.hoop);
    // the crowd: a slow sway, and a hop when something good happens
    if (hq || cheer < 2 || ++idle % 3 === 0) { for (const f of fans) { const q = cheer - f.w * 0.45, up = q > 0 && q < 1.35 ? Math.abs(Math.sin(q / 0.45 * Math.PI)) * 0.55 * cheerSize * (1 - q / 1.8) : 0; crowd.put(M.compose(V.set(f.x, f.y, f.z + up), Q.setFromEuler(E.set(0, Math.sin(clock * 1.1 + f.w * 9) * 0.05, f.turn)), S.setScalar(f.s)), f.c); } crowd.done(); } // the TV moves a quiet crowd in every third picture
    // the last round is played in the evening sun
    glow = mix(glow, team && g.round === T.rounds ? 1 : 0, dt ? 1 - Math.exp(-dt * 0.9) : 0); sun.color.copy(DAY).lerp(EVENING, glow); sky.material.color.copy(SKY).lerp(DUSK, glow);
    for (const q of [shade, rings, limbs, hands, feet, gloves, bats, balls, bits]) q.done(); aim(s, dt); if (look) renderer.render(scene, cam);
  }
  /** something happened in the game */
  function tell(what, r, g, calm) {
    if (what === 'swing') { swing = 0; missed = 0; } if (what === 'big' || what === 'good') swing = 0; if (what === 'homer') { if (!g.half) swing = 0; confetti(calm); }
    if (what === 'hit' || (what === 'homer' && g.half)) { swing = 0.09; trailColor = g.last.kind === 3 ? GOLD : g.last.kind === 2 ? colors[g.bat] : CREAM; trail.length = 0; if (!calm) burst(HOOP, 8, g.last.kind === 3 ? GOLD : CREAM, 2.6, 0.1); }
    if (what === 'both') confetti(calm); if (what === 'set' || what === 'jump') hop(r.i); if ((what === 'catch' || what === 'both') && r.fine && who[r.i].hand) burst(who[r.i].hand, 8, GOLD, 1.8, 0.08); // a perfect catch
    if (what === 'homer' || what === 'both' || what === 'over' || (what === 'hit' && g.last.kind === 3)) { cheer = 0; cheerSize = 1; } else if (what === 'catch' || what === 'home') { if (cheer > 1) { cheer = 0; cheerSize = 0.5; } }
    if ((what === 'home' || what === 'base') && !calm) who[r.i].hop = 0;
  }
  /** a press while there is nothing else to do: that player hops */
  const hop = i => { if (who[i].hop > 0.6) who[i].hop = 0; };
  function size(w, h) { wide = w / h; const most = TV ? 1280 / w : Math.min(2, devicePixelRatio || 1, Math.sqrt(3.2e6 / (w * h))); renderer.setPixelRatio(Math.max(0.5, TV ? Math.min(1, most) : most)); renderer.setSize(w, h, false); const low = Math.round(h * (TV ? 0 : wide > 1 ? 0.09 : 0.23)); cam.aspect = w / (h - low); cam.setViewOffset(w, h - low, 0, 0, w, h); shot = ''; // the players' buttons cover the bottom of a phone, so the view is centred above them
    view = null; }
  /** small pictures of the crew and the ball for the page, drawn once */
  function pictures() {
    const c = document.createElement('canvas'), r2 = new THREE.WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true }), w = 200, h = 240, s2 = new THREE.Scene(), eye = new THREE.PerspectiveCamera(24, w / h, 0.5, 30), out = []; eye.up.set(0, 0, 1); r2.setSize(w, h, false); const h2 = hemi.clone(), l2 = sun.clone(); l2.castShadow = false; l2.position.set(-3, -6, 7); s2.add(h2, l2);
    const keep = [limbs, hands, feet]; for (let i = 0; i <= 6; i++) {
      if (i < 6) { puppet(i, { x: 0, y: 0, z: 0, turn: 0.3, pose: POSE.idle }, ''); for (const q of keep) { q.done(); s2.add(q.m); } s2.add(bodies[i]); eye.position.set(0, -5.6, 1.7); eye.lookAt(0, 0, 0.96); }
      else { const b = new THREE.Mesh(G.ball, mat); s2.add(b); eye.position.set(0, -5.2, 0); eye.lookAt(0, 0, 0); }
      r2.render(s2, eye); out.push(c.toDataURL('image/png')); if (i < 6) { scene.add(bodies[i]); bodies[i].visible = false; for (const q of keep) scene.add(q.m); }
    }
    shade.done(); r2.dispose(); r2.forceContextLoss(); return out;
  }
  return { draw, tell, hop, size, pictures, renderer, who, dog, get shot() { return shot; }, get ball() { return ballAt; }, get view() { return view; }, cam };
}
