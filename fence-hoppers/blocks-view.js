// The block look: draws the run (run.js) with Three.js. game.js loads it when it's the look in use, or paper/view.js for the paper one.
import * as THREE from './three.module.min.js';
import { LANE, HOP_AT, YARDS } from './run.js';
import * as ART from './art.js';
import { fx } from './audio.js';
import { BLOCKY, HQ, INTRO, LOOK, MAX, SHARP, STILL, fans, flags, mode, newViewCrit, points, probe, run, save, seats, sharp, shout, time, trim, view } from './game.js';

export function make(canvas) {
ART.fineRunners(HQ);
let gone = false, titleIn; const ready = new Promise(r => { titleIn = r; }); // ready: your runner is on the title screen

// ---------- the scene ----------
const DRAW = { antialias: trim < 2, powerPreference: 'high-performance', preserveDrawingBuffer: STILL };
// #solid: a canvas the page needn't blend with what is behind it. Three always asks for a see-through one. To be timed on the TV before it is the default.
const solid = flags.has('solid') ? canvas.getContext('webgl2', { ...DRAW, alpha: false }) : null;
const renderer = new THREE.WebGLRenderer({ canvas: canvas, ...DRAW, ...(solid && { context: solid }) });
renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, 0.3, 170), world = new THREE.Group(); scene.add(world);
scene.fog = new THREE.Fog(0xbfe9ff, 48, 112);
const hemi = new THREE.HemisphereLight(0xffffff, 0xb4bfc4, 1.95), sun = new THREE.DirectionalLight(0xfffaf0, 2.1); scene.add(hemi, sun, sun.target);
sun.position.set(-7, 14, 6); sun.target.position.set(0, 0, -7);
sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 24, bottom: -12, near: 1, far: 50 });
const pools = ART.makePools(world, BLOCKY);
let tall = false;
function resize() {
  const w = innerWidth, h = innerHeight; tall = w / h < 0.9;
  renderer.setPixelRatio(HQ ? Math.min(devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(2.2e6 / (w * h)))) : trim ? Math.min(1, Math.sqrt(9.3e5 / (w * h))) * [1, 0.84, 0.72, 0.6][trim] : Math.min(devicePixelRatio || 1, Math.min(1, Math.sqrt(9.3e5 / (w * h))) * SHARP[sharp])); renderer.setSize(w, h, false);
  camera.aspect = w / h; baseFov = tall ? 74 : w / h < 1.4 ? 64 : 56;
}
let baseFov = 56;
function quality() { const hi = HQ; renderer.shadowMap.enabled = hi; sun.castShadow = hi; blobs.visible = !hi; scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); resize(); }

// the ground: one wide lawn that slides along, with a strip for each yard's three lanes on top
const lawnTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#e6eed8'; g.fillRect(0, 0, 128, 64); for (let i = 0; i < 90; i++) { g.fillStyle = i % 2 ? '#d6e2c4' : '#ffffff'; if (BLOCKY) g.fillRect((Math.random() * 32 | 0) * 4, (Math.random() * 32 | 0) * 4, 4, 4); else g.fillRect(Math.random() * 128, Math.random() * 128, 2, 5); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(16, 20); return t; })();
const lawnMat = ART.curved(new THREE.MeshLambertMaterial({ map: lawnTex })), lawn = new THREE.Mesh(new THREE.PlaneGeometry(128, 160, 1, 50).rotateX(-Math.PI / 2), lawnMat);
lawn.position.set(0, -0.03, -64); lawn.receiveShadow = true; lawn.frustumCulled = false; scene.add(lawn);
const trackMats = {}, signMats = {};
for (const k of Object.keys(YARDS)) trackMats[k] = ART.curved(new THREE.MeshLambertMaterial({ map: ART.trackTexture(k, BLOCKY) }));
const toSend = []; // new pictures go to the graphics chip one a frame, not all at once or in the middle of a hop
const makeSigns = () => { toSend.length = 0; for (const k of Object.keys(YARDS)) { const t = ART.signTexture(k, YARDS[k].pay, fans[k]); toSend.push(t); if (signMats[k]) { signMats[k].map.dispose(); signMats[k].map = t; signMats[k].needsUpdate = true; } else signMats[k] = ART.curved(new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: true })); } };
makeSigns();
const TW = LANE * 3 + 0.2;
function strip(yard, a, len, lane) { // a yard's ground (or one lane of it, seen over the fence before anyone has chosen)
  const w = lane === undefined ? TW : LANE, g = new THREE.PlaneGeometry(w, len, 1, Math.max(1, Math.round(len / 4))).rotateX(-Math.PI / 2), uv = g.attributes.uv, u0 = lane === undefined ? 0 : (lane + 1) / 3, uw = lane === undefined ? 1 : 1 / 3;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * uw, uv.getY(i) * len / 8);
  const m = new THREE.Mesh(g, trackMats[yard]); m.position.set(lane === undefined ? 0 : lane * LANE, lane === undefined ? 0 : -0.012, -(a + len / 2)); m.receiveShadow = true; m.frustumCulled = false; world.add(m); return m;
}
const drop = m => { if (m) { world.remove(m); m.geometry.dispose(); } };
const bannerMat = ART.curved(new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide })), bannerGeo = new THREE.PlaneGeometry(TW + 0.6, 1.25, 8, 1);
const mileMat = ART.curved(new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide })); // bunting with the number on it, over every tenth fence
mileMat.map = new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: 768, height: 128 })); mileMat.map.colorSpace = THREE.SRGBColorSpace;
function paintMile(n) {
  const g = mileMat.map.image.getContext('2d'); g.clearRect(0, 0, 768, 128); g.fillStyle = '#1b1230'; g.fillRect(0, 4, 768, 8);
  for (let i = 0; i < 12; i++) if (i < 4 || i > 7) { g.fillStyle = ['#ff5a5f', '#ffc83d', '#1fc7a9', '#3d8bff', '#9a6bff', '#ff8fc0'][i % 6]; g.beginPath(); g.moveTo(i * 64 + 5, 10); g.lineTo(i * 64 + 59, 10); g.lineTo(i * 64 + 32, 78); g.fill(); g.lineWidth = 5; g.strokeStyle = '#1b1230'; g.stroke(); }
  g.fillStyle = '#fff4e0'; g.fillRect(262, 4, 244, 118); g.lineWidth = 8; g.strokeRect(262, 4, 244, 118); g.fillStyle = '#1b1230'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 104px "HH Round",sans-serif'; g.fillText(n, 384, 70); mileMat.map.needsUpdate = true;
}
function paintBanner() { const c = document.createElement('canvas'); c.width = 768; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#1b1230'; g.fillRect(0, 0, 768, 128); for (let i = 0; i < 24; i++) for (const y of [0, 1]) { g.fillStyle = (i + y) % 2 ? '#fff' : '#1b1230'; g.fillRect(i * 32, y ? 104 : 0, 32, 24); } g.fillStyle = '#ffc83d'; g.fillRect(0, 22, 768, 84); g.fillStyle = '#1b1230'; g.font = '900 74px "HH Round", "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('NEW RECORD FENCE', 384, 68, 720); if (bannerMat.map) bannerMat.map.dispose(); bannerMat.map = new THREE.CanvasTexture(c); bannerMat.map.colorSpace = THREE.SRGBColorSpace; bannerMat.needsUpdate = true; }
paintBanner();
const signGeo = new THREE.PlaneGeometry(2.15, 1.88);

// where to hop: a painted mat in front of the fence (its bright middle is a perfect hop), and a ring round each runner
// that closes to fit when it's time
const matTex = (() => { const c = document.createElement('canvas'); c.width = 384; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 384, 128); g.fillStyle = '#ff5a5f'; for (let i = -2; i < 14; i++) { g.beginPath(); g.moveTo(i * 32, 128); g.lineTo(i * 32 + 16, 0); g.lineTo(i * 32 + 32, 0); g.lineTo(i * 32 + 16, 128); g.fill(); } g.fillStyle = '#1b1230'; for (let i = 0; i < 3; i++) { const x = i * 128 + 64; g.beginPath(); g.moveTo(x - 44, 104); g.lineTo(x, 26); g.lineTo(x + 44, 104); g.lineTo(x, 74); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const flat = (w, l) => new THREE.PlaneGeometry(w, l, 1, 4).rotateX(-Math.PI / 2);
const hopMat = new THREE.Mesh(flat(TW, 1), ART.curved(new THREE.MeshBasicMaterial({ map: matTex }))), hopGood = new THREE.Mesh(flat(TW, 1), ART.curved(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false })));
for (const m of [hopGood, hopMat]) { m.frustumCulled = false; m.visible = false; world.add(m); }
const ringGeo = new THREE.TorusGeometry(0.95, 0.075, 6, 28).rotateX(Math.PI / 2), ringMat = ART.curved(new THREE.MeshBasicMaterial());
const rings = new ART.Pool(scene, ringGeo, MAX * 4, ringMat, false);
const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 6, 32, 32, 31); r.addColorStop(0, 'rgba(20,10,50,.55)'); r.addColorStop(1, 'rgba(20,10,50,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), ART.curved(new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })), 48); blobs.frustumCulled = false; scene.add(blobs);

const bubGeo = new THREE.SphereGeometry(1.15, 18, 12), bubMat = ART.curved(new THREE.MeshLambertMaterial({ color: 0xaee8ff, transparent: true, opacity: 0.34, depthWrite: false }));

// confetti, grass clippings and stars
const PN = 150, parts = Array.from({ length: PN }, () => ({ life: 0 })), partMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.17, 0.17, 0.05), ART.curved(new THREE.MeshLambertMaterial()), PN); let partAt = 0;
partMesh.frustumCulled = false; partMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(partMesh);
const tc = new THREE.Color(), tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), te = new THREE.Euler(), tv = new THREE.Vector3(), ts = new THREE.Vector3();
for (let i = 0; i < PN; i++) { partMesh.setColorAt(i, tc.set(0xffffff)); partMesh.setMatrixAt(i, tm.makeScale(0, 0, 0)); }
function burst(x, y, z, colors, n, sp = 4, up = 6, drag = 0) { for (let k = 0; k < n; k++) { const i = partAt; partAt = (partAt + 1) % PN; const a = Math.random() * 6.283, s = sp * (0.3 + Math.random() * 0.7); Object.assign(parts[i], { x, y, z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: up * (0.4 + Math.random() * 0.7), g: 13, life: 0.6 + Math.random() * 0.6, r: Math.random() * 6, s: 0.7 + Math.random() * 0.9, drag }); partMesh.setColorAt(i, tc.set(colors[k % colors.length])); } partMesh.instanceColor.needsUpdate = true; }
let partsLive = false;
function stepParts(dt, v) {
  let any = false;
  for (let i = 0; i < PN; i++) { const p = parts[i]; if (p.life <= 0) { if (p.s) { p.s = p.long = 0; partMesh.setMatrixAt(i, tm.makeScale(0, 0, 0)); any = true; } continue; } any = true; p.life -= dt; p.vy -= (p.g ?? 13) * dt; p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.z += (p.vz + v * p.drag) * dt; const s = Math.min(1, p.life * 3) * p.s; partMesh.setMatrixAt(i, tm.compose(tv.set(p.x, p.y, p.z), p.long ? tq.identity() : tq.setFromEuler(te.set(p.r + p.life * 9, p.life * 7, 0)), p.long ? ts.set(s * 0.3, s * 0.3, s * p.long) : ts.set(s, s, s))); }
  if (any) partMesh.instanceMatrix.needsUpdate = true; partMesh.visible = any; partsLive = any;
}

// a ribbon behind anyone on a perfect hop, a boost or a Big Hop
const TRAIL = 9;
const ribbonT = cols => { const c = document.createElement('canvas'); c.width = cols.length * 8; c.height = 2; const g = c.getContext('2d'); cols.forEach((q, i) => { g.fillStyle = q; g.fillRect(i * 8, 0, 8, 2); }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; };
const plainT = ribbonT(['#fff']), rainbowT = ribbonT(['#ff5a5f', '#ff9a3d', '#ffd84a', '#5fd06a', '#3d9bff', '#9a6bff']); renderer.initTexture(rainbowT); // on a Big Hop everybody's ribbon is a rainbow
// everyone's ribbon is part of one mesh: one draw and one buffer to send, where six made the TV miss frames on every hop
const RP = (TRAIL + 1) * 2, ribbons = (() => {
  const g = new THREE.BufferGeometry(), idx = [], a = n => new THREE.BufferAttribute(new Float32Array(MAX * RP * n), n); for (let k = 0; k < MAX; k++) for (let i = 0; i < TRAIL; i++) { const o = k * RP + i * 2; idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
  g.setAttribute('position', a(3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', a(3)); g.setAttribute('uv', a(2)); g.setIndex(idx); for (let i = 0; i < MAX * RP; i++) g.attributes.uv.setX(i, i % 2);
  const m = new THREE.Mesh(g, ART.curved(new THREE.MeshBasicMaterial({ map: plainT, vertexColors: true, side: THREE.DoubleSide, transparent: true, opacity: 0.72, depthWrite: false }))); m.frustumCulled = false; m.visible = false; scene.add(m); return { m, slots: Array(MAX).fill(null), big: false };
})();
function newTrail(color) { const t = { k: ribbons.slots.indexOf(null), pts: [], w: 0, color }; if (t.k >= 0) { ribbons.slots[t.k] = t; paintTrail(t); } return t; }
function paintTrail(t) { const a = ribbons.m.geometry.attributes.color, c = new THREE.Color(ribbons.big ? 0xffffff : t.color); for (let i = 0; i < RP; i++) a.setXYZ(t.k * RP + i, c.r, c.g, c.b); a.needsUpdate = true; }
function flatten(t) { const a = ribbons.m.geometry.attributes.position; for (let i = 0; i < RP; i++) a.setXYZ(t.k * RP + i, 0, 0, 0); a.needsUpdate = true; t.pts.length = 0; }
function dropTrail(t) { if (t.k >= 0) { flatten(t); ribbons.slots[t.k] = null; } }
function stepTrail(t, on, x, y, d, off, dt, streak = 0) { // wider for every perfect hop in a row
  if (t.k < 0) return; const was = t.w; t.w += ((on ? 1 : 0) - t.w) * Math.min(1, dt * (on ? 12 : 5)); if (t.w < 0.03) { if (was >= 0.03) flatten(t); return; }
  const p = t.pts; if (p.length < 2 || p[0][2] - p[1][2] > 0.55) p.unshift([x, y, d + off]); else p[0] = [x, y, d + off]; /* the first point stays with the runner, and one is left behind every half metre */ if (p.length > TRAIL + 1) p.length = TRAIL + 1;
  const a = ribbons.m.geometry.attributes.position, o = t.k * RP; for (let i = 0; i <= TRAIL; i++) { const q = p[Math.min(i, p.length - 1)], /* it starts just behind, so a flip never goes through it */ w = (ribbons.big && run.players.length < 4 ? 0.62 : 0.3 + Math.min(5, streak) * 0.05) * t.w * (1 - i / TRAIL), z = Math.max(d - q[2], 1 - off); a.setXYZ(o + i * 2, q[0] - w, q[1] + 0.3, z); a.setXYZ(o + i * 2 + 1, q[0] + w, q[1] + 0.3, z); } a.needsUpdate = true;
}
function stepRibbons() { // on a Big Hop they are all rainbows, until they have faded
  const on = ribbons.slots.some(t => t && t.w >= 0.03), big = !!run.big; ribbons.m.visible = on; if (big !== ribbons.big && (big || !ribbons.slots.some(t => t && t.w > 0.1))) { ribbons.big = big; ribbons.m.material.map = big ? rainbowT : plainT; for (const t of ribbons.slots) if (t) paintTrail(t); }
}

// ---------- the time of day: it gets later as you go ----------
const DAY = [{ top: '#2f9ff0', low: '#c9efff', fog: 0xc4ecff, sun: 0xfffaf0, s: 2.1, hemi: 0xffffff, h: 1.95 }, { top: '#2a8be0', low: '#fff0c4', fog: 0xf3ecc8, sun: 0xffeccb, s: 2.2, hemi: 0xfffaf0, h: 1.8 }, { top: '#6a5bd0', low: '#ffb37a', fog: 0xffbd8e, sun: 0xffb070, s: 2.1, hemi: 0xffdcc8, h: 1.45 }, { top: '#231a5a', low: '#8f6fd6', fog: 0x7f68c4, sun: 0xb9a8ff, s: 1.5, hemi: 0xc9c0ff, h: 1.5 }];
const SKY = 64, skyT = new THREE.DataTexture(new Uint8Array(SKY * 4), 1, SKY); skyT.colorSpace = THREE.SRGBColorSpace; skyT.magFilter = skyT.minFilter = THREE.LinearFilter; scene.background = skyT; // 64 plain colours, bottom to top: nothing for a slow graphics chip to wait on when the light changes
let day = 0, dayShown = -1;
// after dark: stars and a moon, far behind everything (two draws, and none at all by day)
const stars3 = (() => { const p = new Float32Array(270); for (let i = 0; i < 90; i++) { p[i * 3] = (Math.random() - 0.5) * 260; p[i * 3 + 1] = 14 + Math.random() * 70; p[i * 3 + 2] = 0; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xfff4d8, size: 0.75, transparent: true, fog: false, depthWrite: false })); m.position.z = -128; m.frustumCulled = false; m.renderOrder = -2; return m; })();
const moon = new THREE.Mesh(new THREE.CircleGeometry(5.2, 28), new THREE.MeshBasicMaterial({ color: 0xfff0c2, transparent: true, fog: false, depthWrite: false })); moon.position.set(50, 24, -126); moon.renderOrder = -1; stars3.visible = moon.visible = false; scene.add(stars3, moon);
// and from the Moon Yard, home
const earth = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.beginPath(); g.arc(64, 64, 62, 0, 7); g.clip(); g.fillStyle = '#3d9bff'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#5fd06a'; for (const [x, y, w, h, a] of [[40, 40, 26, 18, 0.5], [52, 72, 14, 22, -0.3], [92, 48, 16, 24, 0.4], [100, 92, 20, 12, 0.2], [24, 92, 12, 8, 0]]) { g.beginPath(); g.ellipse(x, y, w, h, a, 0, 7); g.fill(); } g.fillStyle = 'rgba(255,255,255,.85)'; for (const [x, y, w] of [[64, 6, 34], [64, 124, 30], [30, 62, 18], [88, 74, 20]]) { g.beginPath(); g.ellipse(x, y, w, 6, 0.1, 0, 7); g.fill(); } g.fillStyle = 'rgba(20,14,60,.28)'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.arc(44, 48, 66, 0, 7, true); g.fill('evenodd'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, depthWrite: false })); m.position.set(56, 24, -128); m.renderOrder = -1; m.visible = false; scene.add(m); return m; })();
// rolling hills on the horizon, in two soft layers that drift past slowly (two draws, 160 triangles)
const hills = [[1, -140, 0], [0, -132, 1.7]].map(([far, z, off]) => {
  const n = 40, pos = [], ix = [], W = 420; for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * W, u = i / n * Math.PI * 2; pos.push(x, -70, 0, x, (far ? 7 : 2.5) + Math.sin(u * 3 + off) * (far ? 4 : 2.6) + Math.sin(u * 7 + off * 3) * (far ? 2.4 : 1.6), 0); if (i < n) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ fog: false, depthWrite: false })); m.position.set(0, 0, z); m.renderOrder = far ? -3 : -2; m.frustumCulled = false; m.far = far; scene.add(m); return m;
});
const MOON = { top: '#0d0b2e', low: '#5a4a9e', fog: 0x54469a, sun: 0xeaf0ff, s: 1.95, hemi: 0xc4c4ff, h: 1.75 };
function setDay(f, m = 0) { // m: how far into the Moon Yard's own sky
  const a = DAY[Math.floor(f) % 4], b = DAY[(Math.floor(f) + 1) % 4], k = f % 1, mix = q => new THREE.Color(a[q]).lerp(new THREE.Color(b[q]), k).lerp(new THREE.Color(MOON[q]), m);
  const top = mix('top').getHex(), low = mix('low').getHex(), px = skyT.image.data; for (let i = 0; i < SKY; i++) { const u = Math.max(0, (i / (SKY - 1) - 0.45) / 0.55); for (let c = 0; c < 3; c++) { const sh = 16 - c * 8, x = low >> sh & 255; px[i * 4 + c] = x + ((top >> sh & 255) - x) * u; } px[i * 4 + 3] = 255; } skyT.needsUpdate = true;
  scene.fog.color.copy(mix('fog')); sun.color.copy(mix('sun')); hemi.color.copy(mix('hemi')); sun.intensity = (a.s + (b.s - a.s) * k) * (1 - m) + MOON.s * m; hemi.intensity = (a.h + (b.h - a.h) * k) * (1 - m) + MOON.h * m;
  for (const h of hills) h.material.color.copy(scene.fog.color).lerp(tc.set(m > 0.5 ? 0xb7b0d8 : h.far ? 0x5b8fc4 : 0x3f9a6a), h.far ? 0.3 : 0.36).multiplyScalar(1 - 0.18 * (hemi.intensity < 1.4 ? 1 : 0));
  const D = [0, 0, 0.45, 1]; let n = D[Math.floor(f) % 4] + (D[(Math.floor(f) + 1) % 4] - D[Math.floor(f) % 4]) * k; n = Math.max(n, m); ART.night.value = n; const o = Math.max(0, n * 1.8 - 0.8); stars3.visible = moon.visible = o > 0.02; stars3.material.opacity = o * 0.9; moon.material.opacity = o * (1 - m); moon.visible = moon.visible && m < 0.98; earth.visible = m > 0.02; earth.material.opacity = m; earth.position.x = camera.aspect < 1 ? 16 : 56; pools.cloud.mesh.visible = m < 0.5; moon.position.y = 17 + 8 * o; moon.position.x = camera.aspect < 1 ? 20 : 50;
}

// ---------- the run on screen ----------
let awaiting = LOOK === 'blocks' && !ART.hasModel(seats[0].m), coldRunners = []; // the title keeps the garden empty for the moment it takes your runner to load
const mowerArt = new ART.Mower(), mowerTwin = new ART.Mower(); scene.add(mowerArt.root, mowerTwin.root); mowerTwin.root.visible = false;
const warnTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#ff5a5f'; g.fillRect(0, 0, 64, 128); g.fillStyle = '#fff'; for (const y of [0, 64]) { g.beginPath(); g.moveTo(8, y + 48); g.lineTo(32, y + 16); g.lineTo(56, y + 48); g.lineTo(56, y + 60); g.lineTo(32, y + 30); g.lineTo(8, y + 60); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 9); return t; })();
const warnLanes = [-1, 0, 1].map(L => { const m = new THREE.Mesh(new THREE.PlaneGeometry(LANE - 0.15, 48, 1, 16).rotateX(-Math.PI / 2), ART.curved(new THREE.MeshBasicMaterial({ map: warnTex, transparent: true, opacity: 0.75, depthWrite: false }))); m.position.set(L * LANE, 0.045, -18); m.frustumCulled = false; m.visible = false; scene.add(m); return m; });
const clouds = []; for (let i = 0; i < 7; i++) { const it = pools.cloud.add(0, 0, 0, { s: 1 + Math.random() }); clouds.push({ it, x: -60 + i * 20 + Math.random() * 8, y: 22 + Math.random() * 12, z: -96 - Math.random() * 10 }); }
const PARTY = [0xff5a5f, 0xffc83d, 0x1fc7a9, 0x3d8bff, 0xff8fc0, 0x9a6bff];
const ROLLS = { beachball: 1, snowball: 1, barrelroll: 1 }, CARS = [0xff6b6b, 0x5aa9ff, 0xffd35a, 0x5fd6b4, 0xfff4e0], NEAR = ['shopA', 'pines', 'shopB', 'garage', 'pinesTall', 'shopD', 'pines'], HOUSE = [0xffd9a0, 0xa8dcf0, 0xffb8b0, 0xc4e8b0, 0xe0c8ff, 0xfff0c0];
let SEE = 108; const sight = () => { SEE = [108, 108, 84, 72][trim]; scene.fog.near = SEE * 0.44; scene.fog.far = SEE * 1.03; }; sight();
function newView() { // clears the last one away and hands back an empty one
  if (view) { for (const s of view.secs) clearSec(s); for (const k in pools) if (k !== 'cloud') pools[k].clear(); for (const c of view.crit) if (c) dropCrit(c); if (view.banner) world.remove(view.banner); if (view.mile) world.remove(view.mile); rings.clear(); }
  return { secs: [], crit: [], x: [], side: -13, houses: -16, pops: [], air: [], coinAt: 0, camX: 0, camY: 0, shake: 0, kick: 0, mz: 14, off: [], intro: 1, moon: 0, moonShown: 0, fresh: 3 };
}
function critter(i, p, hat) { const c = ART.makeCritter(i); c.p = p; ART.wearHat(c, hat); c.trail = newTrail(ART.RUNNERS[c.i].color); c.root.scale.setScalar(run.players.length > 4 ? 0.98 : 1.08); scene.add(c.root); return c; }
const dropCrit = c => { ART.retire(c); scene.remove(c.root); dropTrail(c.trail); };
function clearSec(v) { drop(v.track); for (const m of v.peek || []) drop(m); for (const m of v.signs || []) world.remove(m); for (const i of v.pick || []) i.pool.remove(i); for (const i of v.birds || []) i.pool.remove(i); v.birds = null; }
const popIn = (it, delay) => { if (!it) return it; it.pop = 0.001; it.pool.put(it); view.pops.push({ it, t: -delay }); return it; };
function spawn(o) { // a thing in the yard
  const near = o.d - run.dist, delay = o.s && o.s.born !== undefined && time - o.s.born < 1.2 ? Math.max(0, near) / 130 : -1; let list = [];
  if (o.t === 'plat' || o.t === 'slick') { const a = o.d - o.len / 2; for (let q = 0; q < o.len / 3; q++) list.push(pools[q === 0 && o.ramp ? 'ramp' : o.kind].add(o.lane * LANE, 0, -(a + 1.5 + q * 3))); }
  else list.push(pools[o.kind].add(o.lane * LANE, ROLLS[o.kind] ? 1 : 0, -o.d, {}));
  list = list.filter(Boolean); if (delay >= 0) for (const i of list) popIn(i, delay); o.m = list;
}
// birds sit on the fences, and flutter off when the runners come close
const BIRDS = [0x3d8bff, 0xffc83d, 0xff5a5f, 0xffffff, 0x9a6bff, 0xff8a2a];
function flock(d, dt) {
  for (const w of view.secs) if (w.birds && w.birds.length) {
    if (w.s.b - d < 8.5 && run.time > 0) { for (const i of w.birds) { const f = pools.birdFly.add(i.x, i.y, i.z, { s: i.sx, ry: Math.sign(i.x) * (0.6 + Math.random() * 1.2) + Math.PI, color: i.color }); pools.bird.remove(i); if (f) view.air.push({ i: f, s: i.sx, t: -Math.random() * 0.22, up: 3.5 + Math.random() * 3, x: Math.sign(i.x) * (1.5 + Math.random() * 3.5), z: -(9 + Math.random() * 9) }); } if (mode === 'play') fx.birds(w.birds.length); w.birds = []; }
    else if (w.s.b - d < 50) for (const i of w.birds) { const h = Math.max(0, Math.sin(time * 5 + i.t * 7)) * (Math.sin(time * 0.9 + i.t) > 0.55 ? 0.16 : 0); if (h || i.y > 1.861) { i.y = 1.86 + h; i.pool.put(i); } }
  }
  for (let k = view.air.length - 1; k >= 0; k--) { const b = view.air[k], i = b.i; b.t += dt; if (b.t > 0) { i.x += b.x * dt; i.y += b.up * dt; i.z += b.z * dt; } i.sy = b.s * (0.25 + Math.abs(Math.sin(b.t * 19)) * 1.1); i.pool.put(i); if (b.t > 2.4) { i.pool.remove(i); view.air.splice(k, 1); } }
}
// Digby pops along ahead of the runners, and waves from the end of his trail
function chase(d, v, dt) {
  const s = run.sections.find(q => q.dig && !q.passed && q.a < d + SEE); let m = view.mole; if (!s || run.over) { if (m) { m.it.pool.remove(m.it); view.mole = null; } return; }
  if (!m || m.s !== s) { if (m) m.it.pool.remove(m.it); const it = pools.digby.add(run.digX(s, s.dig.a), 0, -s.dig.a - 1, { s: 1.15 }); if (!it) return; m = view.mole = { s, it, d: s.dig.a + 1 }; }
  const lead = Math.max(9, v * 0.85), want = Math.min(s.dig.b + 1.5, d + lead), it = m.it, going = m.d < s.dig.b + 1; if (want > m.d) m.d = Math.min(want, m.d + v * 1.6 * dt + 0.001);
  const run1 = d + lead > s.dig.a, x = run.digX(s, Math.min(m.d, s.dig.b)); it.rz = (it.x - x) * 0.5 + (going ? 0 : Math.sin(time * 9) * 0.14); it.x = x; it.z = -m.d; it.y = run1 && going ? -0.35 + Math.abs(Math.sin(time * 8)) * 0.5 : -0.25; it.ry = run1 && going ? 0 : Math.PI; it.pool.put(it);
  if (run1 && going && mode === 'play') { if (!m.told) { m.told = true; shout('Follow Digby!', 'good', 1100); fx.item(); } if (Math.random() < dt * 34) burst(x + (Math.random() - 0.5) * 1.6, 0.25, d - m.d + 0.6, [0x6b4226, 0x82543a, 0x9c6b48], 1, 3, 4.5, 0.6); }
}
function secView(s) { let v = view.secs.find(q => q.s === s); if (!v) { v = { s }; view.secs.push(v); } return v; }
function buildFence(v) {
  const s = v.s, c = s.golden ? 0xffc83d : 0xffffff; v.pick = []; v.signs = []; v.peek = [];
  for (let k = -5; k <= 5; k++) v.pick.push(pools.picket.add(k * LANE, 0, -s.b, { color: c }));
  for (const k of [-1.5, -0.5, 0.5, 1.5]) v.pick.push(pools.post.add(k * LANE, 0, -s.b - 0.25));
  v.pick = v.pick.filter(Boolean); v.birds = [];
  for (let n = trim > 1 || Math.random() < 0.25 ? 0 : 2 + Math.random() * 4 | 0; n > 0; n--) { const x = (Math.random() < 0.5 ? -1 : 1) * (4.5 + Math.random() * 7.5), i = pools.bird.add(x, 1.86, -s.b, { s: 1.45 + Math.random() * 0.4, ry: (Math.random() - 0.5) * 1.6, color: BIRDS[Math.random() * BIRDS.length | 0] }); if (i) { i.t = Math.random() * 9; v.birds.push(i); } }
  const num = run.fences + run.sections.filter(q => !q.passed && q.choices && q.b < s.b).length + 1; // the fence that beats the record wears a banner
  if (mode === 'play' && run.bestWas > 1 && num === run.bestWas + 1) { const m = view.banner = new THREE.Mesh(bannerGeo, bannerMat); m.position.set(0, 4.95, -s.b - 0.1); m.frustumCulled = false; world.add(m); }
  else if (mode === 'play' && num % 10 === 0) { paintMile(num); if (view.mile) world.remove(view.mile); const m = view.mile = new THREE.Mesh(bannerGeo, mileMat); m.position.set(0, 4.95, -s.b - 0.1); m.frustumCulled = false; world.add(m); }
  if (s.choices) [-1, 0, 1].forEach((L, i) => { const y = s.choices[i], m = new THREE.Mesh(signGeo, signMats[y]); m.position.set(L * LANE, 3.15, -s.b + 0.1); m.frustumCulled = false; world.add(m); v.signs.push(m); if (!s.passed) v.peek.push(strip(y, s.b, 84, L)); });
}
const sideAt = d => { const s = run.sections.find(q => d >= q.a - 0.1 && d < q.b); return s; };
const treeAt = d => { const s = sideAt(d), t = s && TREES[s.yard]; return t ? t[Math.random() * t.length | 0] : Math.random() < 0.6 ? 'tree' : 'poplar'; };
const nearFence = d => run.sections.some(s => Math.abs(s.b - d) < 1.6);
const NEARALL = ['house', 'shopA', 'shopB', 'shopD', 'garage', 'pines', 'pinesTall', 'wagon'], CLEAR = ['palm', 'dome', 'crystal', 'satdish', 'tree', 'poplar', 'house', 'shopA', 'shopB', 'shopD', 'garage', 'pines', 'pinesTall', 'wagon', 'snowpine', 'bareTree', 'autumn', 'pinesS', 'lamp', 'bigbone', 'waterslide', 'fountain', 'playset', 'corn', 'tent', 'picnic'], TREES = { snow: ['snowpine'], spooky: ['autumn', 'bareTree'], camp: ['pinesS'], moon: ['crystal', 'crater', 'crystal'], pirate: ['palm'] }, HOMES = { moon: 'dome' };
function scenery() {
  view.houses = Math.max(view.houses, run.dist - 16); view.side = Math.max(view.side, run.sections[0].a + 1);
  while (view.houses < run.dist + SEE) { // the neighbours' houses, always there
    const d = view.houses; view.houses += 11;
    for (const x of [-1, 1]) { const q = Math.random(), base = HOMES[(sideAt(d) || {}).yard]; if (base) { if (q < 0.5) pools[base].add(x * 20, 0, -d, { ry: -x * 1.1, s: 0.7 + Math.random() * 0.35 }); continue; } const k = q < 0.5 ? 'house' : NEAR[q * 100 % NEAR.length | 0], home = k === 'house';
      if (q < 0.88) { pools[k].add(x * (17 + Math.random() * 3), 0, -d, { ry: -x * (Math.PI / 2 - 0.25), s: 0.9 + Math.random() * (home ? 0.35 : 0.2), color: home ? HOUSE[Math.random() * HOUSE.length | 0] : undefined }); if (home && Math.random() < 0.3 && ![0, 3, -3].some(e => nearFence(d + e))) pools.wagon.add(x * 11.2, 0, -d, { ry: x * 1.3, color: CARS[Math.random() * CARS.length | 0] }); }
      if (Math.random() < 0.8) pools[treeAt(d + 5.5)].add(x * (10.5 + Math.random() * 3), 0, -d - 5.5, { s: 0.8 + Math.random() * 0.6, ry: Math.random() * 6 }); }
  }
  let left = view.fresh || run.over ? 99 : HQ ? 8 : 4; // a new yard rolls out over a few frames: all of it at once made the TV miss some
  while (view.side < run.dist + SEE && left-- > 0) {
    const d = view.side, s = sideAt(d); if (!s) break; view.side += 4; const L = ART.YARD_LOOK[s.yard], fresh = HQ && s.born !== undefined && time - s.born < 1.2 ? Math.max(0, d - run.dist) / 130 : -1, put = (k, x, z, o) => { if ((k === 'crates' || k === 'picnic') && pools[k].list.length > (HQ ? 9 : 3)) k = 'bush'; const it = pools[k].add(x, 0, z, o); if (fresh >= 0) popIn(it, fresh); };
    if (!s.hero && d > s.a + 16) { // each yard's landmark, one on each side, with the trees and houses cleared out of its way
      s.hero = [Math.random() < 0.5 ? -1 : 1, 0]; const at = [d + 14, d + 14 + Math.min(46, (s.b - d) * 0.45)];
      at.forEach((q, i) => { const x = i ? -s.hero[0] : s.hero[0]; if (q > s.b - 9) return; for (const k of CLEAR) for (const it of [...pools[k].list]) if (it.x * x > 0 && Math.abs(it.z + q) < 7.5) pools[k].remove(it); put(ART.YARD_HERO[s.yard], x * 13.2, -q, { ry: -x * 0.75, s: 1 }); });
      const home = HOMES[s.yard]; if (home) for (const k of NEARALL) for (const it of [...pools[k].list]) if (-it.z > s.a - 2 && -it.z < s.b + 2) { const x = it.x, z = it.z, big = k !== 'wagon' && Math.random() < 0.55; pools[k].remove(it); if (big) put(home, x * 1.12, z, { ry: -Math.sign(x) * 1.1, s: 0.7 + Math.random() * 0.35 }); }
      const swap = TREES[s.yard]; if (swap) for (const k of ['tree', 'poplar']) for (const it of [...pools[k].list]) if (-it.z > s.a && -it.z < s.b) { pools[k].remove(it); put(swap[Math.random() * swap.length | 0], it.x, it.z, { s: 1.1 + Math.random() * 0.5, ry: Math.random() * 6 }); }
    }
    if (nearFence(d) || nearFence(d + 2) || nearFence(d - 2)) continue;
    for (const x of [-1, 1]) { put('rail', x * 4.5, -d, { color: L.rail }); if (Math.random() < (trim > 1 ? 0.2 : 0.42)) put(L.side2[Math.random() * 2 | 0], x * (5.7 + Math.random() * 2.6), -d - Math.random() * 3, { s: 0.8 + Math.random() * 0.5, ry: Math.random() * 6 }); else if (L.big && Math.random() < 0.16) put(L.big[Math.random() * L.big.length | 0], x * 8.3, -d, { ry: x > 0 ? -0.5 : 0.5, s: 0.9 }); }
  }
  const b = -(run.dist - 16);
  for (const k of ART.SCENERY) { const l = pools[k].list; for (let i = l.length - 1; i >= 0; i--) if (l[i] && l[i].z > b) pools[k].remove(l[i]); }
}
const sideColor = new THREE.Color(0x5fb845);

function draw(dt, show) {
  const posed = mode === 'title' || mode === 'end'; // lined up for the camera, not running
  const d = run.dist, v = run.v, R = run; ART.clock.value = time;
  if (toSend.length) renderer.initTexture(toSend.pop());
  world.position.z = d; lawnTex.offset.y = (d / 8) % 1;
  // new things come into sight
  for (const s of R.sections) if (s.a < d + SEE && s.b >= d - 12) { const w = secView(s); if (!w.track) { w.track = strip(s.yard, s.a, s.b - s.a); if (s.born !== undefined) { w.grow = 0; } } if (!w.pick && s.b < d + SEE) buildFence(w); }
  for (let i = view.secs.length - 1; i >= 0; i--) { const w = view.secs[i]; if (w.grow !== undefined && w.grow < 1) { w.grow = Math.min(1, w.grow + dt * 3.2); w.track.scale.x = 0.34 + 0.66 * (1 - (1 - w.grow) ** 3); } if (w.s.b < d - 12) { clearSec(w); view.secs.splice(i, 1); } }
  flock(d, dt); chase(d, v, dt);
  let most = view.fresh ? 99 : HQ ? 8 : 3; if (view.fresh) view.fresh--;
  let tail = 0; for (const p of R.players) if (p.act !== 'ride') tail = Math.max(tail, -p.off);
  for (const o of R.obs) { if (o.d - o.len / 2 > d + SEE) break; if (!o.m) { if (most-- <= 0) break; spawn(o); } if (o.t === 'mover' && o.m[0]) { const it = o.m[0]; it.z = -o.d; if (ROLLS[o.kind]) it.rx = o.d * -1; else { it.y = Math.abs(Math.sin(time * 9 + o.lane)) * 0.22; it.rz = Math.sin(time * 9 + o.lane) * 0.07; } it.pool.put(it); } if (o.spring > 0 && o.m[0]) { o.spring -= dt; const it = o.m[0]; it.sy = 1 + Math.sin(o.spring * 40) * o.spring * 1.4; it.pool.put(it); } if (o.hit && !o.gone && o.m[0] && o.t !== 'plat') { o.gone = 0.001; } if (o.gone && o.m[0]) { o.gone += dt; const it = o.m[0]; it.y += (7 - o.gone * 16) * dt; it.x += (o.lane || 0.6) * 5 * dt; it.rz += dt * 7; it.rx += dt * 5; it.pool.put(it); if (o.gone > 1.2) { it.pool.remove(it); o.m = []; } }
    else if (o.d - o.len / 2 < d - tail) for (const it of o.m) { const w = it.z + d - tail - (o.t === 'plat' || o.t === 'slick' ? 1.7 : 0.8), k = Math.min(1, w / 1.6); if (k > 0 && it.sunk !== 1) { it.sunk = k; it.sy = Math.max(0.03, 1 - k * k); it.pool.put(it); } } // once everyone is past it, it folds flat, so it never stands between them and the camera
    }
  for (const c of R.coins) { if (c.d > d + 74) break; if (!c.m && !c.got) c.m = pools.cap.add(c.x, c.y, -c.d) || null; if (c.got && c.m) { pools.cap.remove(c.m); c.m = null; } else if (c.m && c.d < d - 2.5) { c.m.pop = Math.max(0, 1 - (d - 2.5 - c.d) / 2.5); pools.cap.put(c.m); } } // missed ones shrink away before they fill the screen
  for (const h of R.balloons) { if (h.d > d + SEE) break; if (!h.m && !h.got && h.d > d) h.m = pools.balloon.add(h.lane * LANE, h.y, -h.d, { color: PARTY[(h.d * 7 | 0) % PARTY.length] }) || null; if (h.m) { if (h.got) { h.m.pool.remove(h.m); h.m = null; } else { h.m.y = h.y + Math.sin(time * 2.4 + h.d) * 0.12 + Math.max(0, d - h.d - 0.4) * 3.5; /* a missed one floats away */ h.m.rz = Math.sin(time * 1.9 + h.d) * 0.09; pools.balloon.put(h.m); } } }
  for (const h of R.hoops) { if (!h.m && !h.done && h.d < d + SEE) { h.m = pools.hoop.add(h.lane * LANE, h.y, -h.d) || null; if (h.m && h.d > d + 30) popIn(h.m, 0.1); } if (h.m) { const g = h.got ? (h.t = (h.t || 0) + dt) : 0; h.m.rz = time * 1.3 + h.d; h.m.sx = h.m.sy = h.m.sz = 1 + g * 5; if (g > 0.16 || h.d < d - 4) { pools.hoop.remove(h.m); h.m = null; h.done = true; } else pools.hoop.put(h.m); } }
  for (const o of R.items) { if (o.d > d + SEE) break; if (!o.m && !o.got) o.m = pools[o.kind].add(o.lane * LANE, 1.1, -o.d, { s: 1.35 }); if (o.got && o.m) { pools[o.kind].remove(o.m); o.m = null; } }
  scenery();
  for (let i = view.pops.length - 1; i >= 0; i--) { const q = view.pops[i]; q.t += dt; if (q.t < 0) continue; const k = Math.min(1, q.t / 0.38); q.it.pop = k >= 1 ? 1 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; if (!q.it.gone) q.it.pool.put(q.it); if (k >= 1 || q.it.gone) view.pops.splice(i, 1); }
  // the lawn takes the colour of the yard you're in
  const now = R.yardNow(); if (now) sideColor.lerp(tc.set(ART.YARD_LOOK[now.yard].side), Math.min(1, dt * 2.5)); lawnMat.color.copy(sideColor);
  ART.bend.value.x = Math.sin(d * 0.0045) * 0.0011;
  const wantDay = R.fences / 6; day += (wantDay - day) * Math.min(1, dt * 0.6); const mn = now && now.yard === 'moon' && !R.big ? 1 : 0; view.moon = Math.max(0, Math.min(1, view.moon + (mn ? dt : -dt) * 1.4)); if (Math.abs(day - dayShown) > 0.01 || view.moon !== view.moonShown) { dayShown = day; view.moonShown = view.moon; setDay(day, view.moon * view.moon * (3 - 2 * view.moon)); }
  // the hop mat
  const f = R.sections.find(s => s.choices && !s.passed), tau = f ? (f.b - d) / Math.max(1, v) : 9, showMat = f && !R.big && f.b < d + SEE; hopMat.visible = hopGood.visible = !!showMat;
  if (showMat) { const S = R.S, l = Math.max(1.3, 2 * S.perfect * v); hopMat.position.set(0, 0.03, -(f.b - HOP_AT * v)); hopMat.scale.z = l; hopGood.position.set(0, 0.02, hopMat.position.z); hopGood.scale.z = 2 * S.good * v; hopMat.material.color.set(f.golden ? 0xffdf6a : 0xffffff); }
  // the runners
  const byLane = [[], [], []]; for (const p of R.players) if (p.act !== 'ride') byLane[p.lane + 1].push(p);
  rings.clear(); pools.kiteHeld.clear(); let bi = 0;
  const blob = (x, y, z, s) => { if (HQ || bi >= 48) return; blobs.setMatrixAt(bi++, tm.compose(tv.set(x, y, z), tq.identity(), ts.set(s, 1, s))); };
  const riders = new Map();
  if (posed) lineup(dt);
  for (const p of R.players) {
    const c = view.crit[p.i]; if (!c || posed) continue;
    let y = p.y, x = p.x, z = -p.off;
    if (p.act !== 'ride') { const m = byLane[p.lane + 1], k = m.indexOf(p), want = m.length > 1 ? (k - (m.length - 1) / 2) * Math.min(0.85, 1.7 / m.length) : 0; view.off[p.i] += (want - view.off[p.i]) * Math.min(1, dt * 9); x += view.off[p.i]; }
    else { const n = (riders.get(p.on) || 0) + 1; riders.set(p.on, n); const q = p.on; x = q.x + (view.off[q.i] || 0); z = -q.off + 0.1; y = q.y + 0.85 + (n - 1) * 0.95; const at = c.root.position, k = Math.min(1, dt * (26 - n * 3)); if (c.rode) { x = at.x + (x - at.x) * k; y = at.y + (y - at.y) * k; } } c.rode = p.act === 'ride'; // a pile sways as it goes
    const lx = x - (c.lx ?? x); c.lx = x; const lean = Math.max(-0.5, Math.min(0.5, -lx / Math.max(dt, 0.004) * 0.035));
    let pose = 'run', o = { lean };
    if (R.over) pose = 'dizzy';
    else if (R.big) pose = 'fly';
    else if (p.act === 'ride') { pose = 'ride'; o.reach = p.lean; }
    else if (p.act === 'hop' && p.arc) { const u = p.t / (p.arc.tu + p.arc.td), h = p.hop ? p.hop.how : 'bounce'; pose = h === 'perfect' ? (u > 0.12 && u < 0.7 ? 'star' : 'air') : 'air'; if (h === 'bounce') { o.twist = 6.283 * Math.min(1, u * 1.1); if (u > 0.2 && u < 0.75) pose = 'star'; } else if (h === 'perfect') { const e = Math.min(1, Math.max(0, (u - 0.1) / 0.62)); o.flip = -6.283 * e * e * (3 - 2 * e); } else if (h === 'stumble') { o.twist = Math.sin(u * 3.1) * 3; o.lean = Math.sin(u * 12) * 0.7; } }
    else if (p.act === 'jump') { pose = 'air'; o.hang = p.kite > 0 || p.floating; } else if (p.act === 'slide') pose = p.slick ? 'belly' : 'slide'; else if (p.dizzy > 0) pose = 'dizzy';
    c.phase = (c.phase || p.i) + dt * (4.4 + v * 0.34);
    if (c.hat && c.hat.spin) c.hat.spin.rotation.y += dt * (6 + v) * c.hat.slow;
    c.pose(pose, pose === 'run' ? c.phase : time + p.i, dt, o); c.root.position.set(x, y, z);
    c.root.visible = !(p.blink > 0 && !p.dizzy && p.act !== 'hop' && !R.big && mode === 'play' && Math.sin(time * 34) > 0.45);
    if (p.bubble && !c.bub) { c.bub = new THREE.Mesh(bubGeo, bubMat); c.bub.position.y = 0.95; c.bub.frustumCulled = false; c.root.add(c.bub); } else if (!p.bubble && c.bub) { c.root.remove(c.bub); c.bub = null; }
    stepTrail(c.trail, !posed && !R.over && p.act !== 'ride' && (R.big || R.boost > 0 || R.fizz > 0 || (p.act === 'hop' && p.hop && p.hop.how === 'perfect')), x, y, d, p.off, dt, p.streak);
    if (p.act === 'ride') continue;
    if (p.slick && mode === 'play' && Math.random() < dt * 40) burst(x + (Math.random() - 0.5) * 1.6, 0.2, z + 0.5, p.slick.kind === 'slipmat' ? [0x8fd6ff, 0xffffff] : [0xffffff, 0xd6f3ff], 1, 2.5, 3.5, 0.6);
    if (p.spring > 0 && mode === 'play') rings.add(x, y + 0.06, z, { color: 0xffc83d, s: 0.42 + Math.abs(Math.sin(time * 12)) * 0.08, sy: 1.6 });
    blob(x, p.floor + 0.05, z, 1.7 / (1 + (y - p.floor) * 0.12));
    const many = R.players.length > 1, col = ART.RUNNERS[c.i].color;
    if ((p.kite > 0 || p.floating) && p.act !== 'ride' && !posed) { const k = pools.kiteHeld.add(x, y - (p.act === 'slide' ? 0.7 : 0), z - d + 0.12, { s: (many ? 0.86 : 1) * Math.max(0.55, Math.min(1, R.toFence(p) / 2.6)) }); if (k) { k.rz = Math.sin(time * 3 + c.i) * 0.09; k.rx = p.act === 'jump' ? 0 : 0.32; pools.kiteHeld.put(k); } }
    if (!posed && many && !R.big) rings.add(x, p.floor + 0.05, z, { color: col, s: 0.78, sy: 0.6 });
    if (!posed && f && !R.big && !p.hop && p.act !== 'hop') { const t2 = (f.b - d - p.off) / Math.max(1, v), e = t2 - HOP_AT; if (t2 < (many ? 0.95 : 1.25) && t2 > 0) { const s = (1 + Math.max(-0.25, e) * (many ? 1.5 : 2.7)) * (many ? 0.8 : 1); rings.add(x, p.floor + 0.09, z, { color: Math.abs(e) < R.S.perfect ? 0xffe14a : 0xffffff, s, sy: 1.4 }); if (Math.abs(e) < R.S.perfect) rings.add(x, p.floor + 0.08, z, { color: 0x1b1230, s: s * 1.28, sy: 1.4 }); /* a second ring says now without the colour */ if (!many) rings.add(x, p.floor + 0.07, z, { color: 0x1b1230, s: 1 }); } }
  }
  stepRibbons();
  if (!HQ) { for (const o of R.obs) { if (o.d > d + 46) break; if (o.d < d - 4 || o.t === 'plat' || o.t === 'slick' || o.t === 'tramp' || o.gone) continue; blob(o.lane * LANE, 0.03, d - o.d, 2.9); } blobs.count = bi; blobs.instanceMatrix.needsUpdate = true; }
  // Clipper: out of sight when you're clear of it, right on your heels when you're not
  const wantZ = R.over ? -0.3 : R.big ? 16 : 4 - Math.min(0, ...R.players.map(p => p.off)) * 0.75 + Math.max(0, R.gap - 6) * 0.1 - Math.max(0, 1 - R.gap / 26) * 0.7 * Math.max(0, Math.sin(time * 4.2)) ** 3; /* snapping at your heels, but never so close that it hides you */ if (view.intro > 0.4 || R.over) view.mz += (wantZ - view.mz) * Math.min(1, dt * (R.over ? 6 : 2.4));
  if (!posed) { mowerArt.root.visible = view.mz < 9.5; mowerArt.root.rotation.y = 0; } const lead = R.active()[0] || R.players[0]; view.mx = (view.mx || 0) + ((lead ? lead.x : 0) * 0.85 - (view.mx || 0)) * Math.min(1, dt * 2.2);
  if (!posed) { mowerArt.root.position.set(view.mx, 0, view.mz); mowerArt.update(time, v, dt); } if (mowerArt.root.visible && mode === 'play' && Math.random() < dt * 26) burst(view.mx + (Math.random() < 0.5 ? -1.5 : 1.5), 0.5, view.mz - 0.5, [0x7ed957, 0x46a83c], 1, 2, 5, 0.5);
  const ch = R.charge; warnTex.offset.y = -time * 1.2 % 1; for (let i = 0; i < 3; i++) warnLanes[i].visible = !!ch && !ch.done && ch.lanes.includes(i - 1) && (ch.go ? ch.z < 4 : true); /* lit all the time, never blinking: the arrows running along it do the warning */ if (ch) for (const w of warnLanes) w.material.opacity = 0.75 * Math.min(1, ch.t * 4);
  mowerTwin.root.visible = !!(ch && ch.go) && ch.lanes.length > 1;
  if (ch) { mowerArt.root.visible = !!ch.go; ch.lanes.forEach((L, i) => { const m = i ? mowerTwin : mowerArt; m.root.position.set(L * LANE, Math.abs(Math.sin(time * 40)) * 0.06, -ch.z); m.root.rotation.z = Math.sin(time * 17) * 0.04; if (i) m.update(time, v + 40, dt); if (ch.go && Math.random() < dt * 60) burst(L * LANE, 0.6, -ch.z + 1.4, [0x7ed957, 0x46a83c, 0xffffff], 2, 4, 6, 0.6); }); view.mz = 9; } else mowerArt.root.rotation.z = 0;
  // the camera follows the middle of the pack
  if (!posed && camera.view && camera.view.enabled) camera.clearViewOffset();
  let mx = 0, my = 0, n = 0; for (const p of R.players) if (p.act !== 'ride') { mx += p.x; my = Math.max(my, p.y); n++; } mx /= n || 1;
  view.camX += (mx * (tall ? 0.8 : 0.62) - view.camX) * Math.min(1, dt * 7); view.camY += (my - view.camY) * Math.min(1, dt * 5); view.shake = Math.max(0, view.shake - dt * 2.4); if (R.fizz > 0 && Math.random() < dt * 50) burst((lead ? lead.x : 0) + Math.random() - 0.5, 0.5 + Math.random(), 0.4, [0xffffff, 0xcff4ff], 1, 2, 3, 1); view.kick += ((R.boost > 0 || R.big || R.fizz > 0 ? 1 : 0) - view.kick) * Math.min(1, dt * 4);
  const sh = view.shake * view.shake * 0.45, up = tall ? 6.9 : 5.0, back = tall ? 9.2 : 7.6, many = [0, 0, 1.6, 2, 2.6, 3, 3.2][R.players.length] || 0, sky = R.big ? 1 : 0; view.sky = (view.sky || 0) + (sky - (view.sky || 0)) * Math.min(1, dt * 2);
  camera.position.set(view.camX + Math.sin(time * 71) * sh, up + many * 0.6 + view.camY * 0.62 + view.sky * 2.5 + Math.cos(time * 63) * sh, back + many - view.sky * 1.6); camera.lookAt(view.camX * 0.75, 1.0 - many * 0.35 + view.camY * (0.6 + view.sky * 0.28), -8.5);
  if (view.intro < 1 && !posed) { // a run opens on everyone's faces, with Clipper behind them, then swings round to its usual place before anything needs dodging
    if (mode === 'play') view.intro = Math.min(1, view.intro + dt / (R.players.some(p => p.act !== 'run' || Math.abs(p.x - p.lane * LANE) > 0.4) ? 0.5 : INTRO));
    const u = Math.max(0, view.intro - 0.22) / 0.78, e = u * u * (3 - 2 * u), a = 2.75 * (1 - e), P = camera.position, rad = (tall ? 8.4 : 5.6) + many * 0.7, r = rad + (P.z - rad) * e * e;
    P.set(view.camX * e + Math.sin(a) * r, 1.9 + many * 0.3 + (P.y - 1.9 - many * 0.3) * e, Math.cos(a) * r); camera.lookAt(view.camX * 0.75 * e, 1.0 - many * 0.35 * e, -8.5 * e * e);
  }
  if (posed) { // in front of the lineup, which stands clear of the menu
    const n = R.players.length, w = innerWidth, h = innerHeight, far = (tall ? 9.6 : 8.4) + Math.min(n - 1, 2) * (tall ? 1.5 : 1.25) + (n > 3 ? 1 : 0); camera.position.set(Math.sin(time * 0.3) * 0.5, 2.5 + (n > 3 ? 0.9 : 0), far); camera.lookAt(0, n > 3 ? 1.7 : 1.15, 0);
    const free = tall && mode === 'end' ? view.free || 0.5 : 0; if (free) camera.position.z *= Math.max(1, 0.55 / free); // on an upright screen the card is below them, and as tall as it needs to be
    camera.setViewOffset(w, h, tall ? 0 : w * 0.24, h * (free ? 0.54 - free * 0.62 : tall ? 0.05 + Math.max(0, Math.min(0.15, 0.585 - (view.free || 0.585))) : -0.12), w, h);
  }
  const fov = (posed ? tall ? 52 : 44 : baseFov) + view.kick * 7; if (Math.abs(camera.fov - fov) > 0.02 || camera.aspect !== view.asp) { camera.fov = fov; view.asp = camera.aspect; camera.updateProjectionMatrix(); }
  for (const h of hills) h.position.x = view.camX * 0.6 - ART.bend.value.x * (h.far ? 9000 : 14000) + Math.sin(d * (h.far ? 0.0007 : 0.0013)) * 40;
  for (const c of clouds) { c.it.x = c.x + view.camX * 0.4 - ART.bend.value.x * 9000 * 0.5; c.it.y = c.y; c.it.z = c.z - d; pools.cloud.put(c.it); }
  const night = day % 4; if (night > 2.35 && night < 3.75 && Math.random() < dt * 9) { const i = partAt; partAt = (partAt + 1) % PN; Object.assign(parts[i], { x: (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 7), y: 0.8 + Math.random() * 3, z: -14 - Math.random() * 22, vx: Math.random() * 2 - 1, vy: 0.4, vz: 0, g: 0, life: 2.4, r: 0, s: 0.8, drag: 1 }); partMesh.setColorAt(i, tc.setRGB(3, 2.6, 0.7)); partMesh.instanceColor.needsUpdate = true; } // fireflies
  if (now && mode === 'play' && !R.big) for (const p of R.players) if (p.act === 'slide' && p.y < 0.3 && Math.random() < dt * (R.players.length > 3 ? 16 : 34)) { const L = ART.YARD_LOOK[now.yard]; burst(p.x + (view.off[p.i] || 0) + (Math.random() < 0.5 ? -0.5 : 0.5), 0.1, -p.off + 0.2, p.slick ? [0xffffff, 0xbfeaff] : [L.side, L.b, L.a], 2, 1.6, 4.2, 0.85); } // sliding kicks up whatever this yard is made of
  if (now && now.yard === 'snow' && !R.big && Math.random() < dt * 40) { const i = partAt; partAt = (partAt + 1) % PN; Object.assign(parts[i], { x: Math.random() * 20 - 10, y: 5 + Math.random() * 3, z: -4 - Math.random() * 22, vx: Math.random() - 0.5, vy: -2.2, vz: 0, g: 0, life: 2.2, r: 0, s: 0.75, drag: 0.6 }); partMesh.setColorAt(i, tc.setRGB(2, 2, 2.2)); partMesh.instanceColor.needsUpdate = true; } // snow
  if (R.big && Math.random() < dt * 45) { const i = partAt; partAt = (partAt + 1) % PN; Object.assign(parts[i], { x: (Math.random() < 0.5 ? -1 : 1) * (2.5 + Math.random() * 7), y: 5 + Math.random() * 8, z: -34, vx: 0, vy: 0, vz: 26, g: 0, life: 1.1, r: 0, s: 0.7, drag: 1, long: 9 }); partMesh.setColorAt(i, tc.setRGB(1.6, 1.7, 1.9)); partMesh.instanceColor.needsUpdate = true; } // wind
  stepParts(dt, v);
  if (probe) probe.mark('logic'); if (show) renderer.render(scene, camera); if (probe) probe.mark('gl');
}

const SPOTS = { 1: [[0, 0]], 2: [[-0.95, 0], [0.95, 0]], 3: [[0, 0.3], [-1.75, -0.2], [1.75, -0.2]], 4: [[-0.95, 0.5], [0.95, 0.5], [-0.95, -1.8], [0.95, -1.8]], 5: [[0, 0.6], [-1.75, 0.4], [1.75, 0.4], [-0.95, -1.8], [0.95, -1.8]], 6: [[0, 0.6], [-1.75, 0.4], [1.75, 0.4], [0, -1.8], [-1.75, -1.8], [1.75, -1.8]] };
const PODIUM = { 2: [[-0.7, 0.7], [1.2, -0.5]], 4: [[0, 0.9], [-1.8, 0], [1.8, 0], [0, -1.8]], 5: SPOTS[5], 6: SPOTS[6] }; // the winner of a rivals run stands in front
function lineup(dt) { // waving on the title screen: someone new does a jump for joy, and now and then somebody else does too. After a run everyone is cheering, with the winner in front
  const cs = view.crit.filter(Boolean), won = mode === 'end', at = won && run.rivals && PODIUM[cs.length] || SPOTS[cs.length] || SPOTS[6];
  if ((cs.length > 3) !== !!view.stage) { if (view.stage) { view.stage.forEach(q => q.pool.remove(q)); view.stage = null; } else view.stage = [-1.5, 1.5].map(x => pools.deck.add(x, -0.05, -1.95, { ry: Math.PI / 2 })); } // a deck for the back row
  if (won && run.rivals) cs.sort((a, b) => points(b.p) - points(a.p));
  cs.forEach((c, i) => {
    if (c.joy === undefined) c.joy = i === 0 || c.fresh || won ? 1.3 + (won ? i * 0.2 : 0) : 0; if (c.joy <= 0 && Math.random() < dt * (won ? i ? 0.35 : 1 : 0.09)) c.joy = 1.3; c.joy -= dt; const [x, z] = at[i], up = c.joy > 0;
    if (c.hat && c.hat.spin) c.hat.spin.rotation.y += dt * (up ? 30 : 5) * c.hat.slow;
    c.pose(up ? 'cheer' : 'idle', time + i, dt, {}); c.root.position.set(x, z < -1 ? 1.45 : 0, z); c.root.rotation.y = Math.PI + Math.sin(time * 0.9 + i * 2) * 0.22 - x * 0.05; c.root.visible = !awaiting || ART.isModel(c) || performance.now() > 4000;
    if (!HQ) rings.add(x, z < -1 ? 1.48 : 0.05, z, { color: 0x3f7a2c, s: 0.5 });
  });
  mowerArt.root.visible = true; mowerArt.root.rotation.y = -0.45; mowerArt.root.position.set(cs.length > 3 ? 4.8 : 3.3, Math.abs(Math.sin(time * 30)) * 0.03, -7.5); mowerArt.update(time, 3, dt);
}

// ---------- getting everything onto the graphics chip before it's needed ----------
const keepMat = ART.curved(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false })); // the same as a runner's streamer: never thrown away, so its program stays ready
function warm() { // draw one of everything, far below, so nothing has to be uploaded or compiled in the middle of a run
  const ms = Object.values(pools).filter(p => !p.cold).map(p => p.mesh), was = ms.map(m => [m.count, m.visible]); tm.makeTranslation(0, -60, -30); for (const m of ms) if (!m.count) { m.setMatrixAt(0, tm); m.count = 1; m.visible = true; }
  const g = Object.values(trackMats).concat(Object.values(signMats), [bannerMat, mileMat, bubMat, keepMat, hopMat.material]).map(m => { const q = new THREE.Mesh(signGeo, m); q.position.set(0, -60, -30); q.frustumCulled = false; scene.add(q); return q; });
  const hid = []; scene.traverse(o => { if (o !== scene && (!o.visible || o.frustumCulled) && (o.isMesh || o.isPoints || o.isGroup)) { hid.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; } }); // the moon, the warning lanes and the like
  renderer.render(scene, camera); for (const [o, v, f] of hid) { o.visible = v; o.frustumCulled = f; }
  for (const q of g) scene.remove(q); ms.forEach((m, i) => { [m.count, m.visible] = was[i]; });
}
function warmRunners(list) { // the same for block runners: their shapes and pictures go to the graphics chip now, not when somebody first picks them
  const cs = list.map(i => { const c = ART.makeCritter(i); c.root.position.set(0, -60, -30); scene.add(c.root); return c; }); if (!cs.length) return;
  renderer.render(scene, camera); for (const c of cs) { ART.retire(c); scene.remove(c.root); }
}
let fresh = null; const cold = Object.values(pools).filter(p => p.cold); // models still to build: one per frame on the title screen, or all that are left when a run starts
function preload(all) {
  if (fresh) { fresh.preload(false); fresh = null; } if (!cold.length) return;
  if (all) { for (const p of cold) p.ready(); cold.length = 0; warm(); return; }
  while (cold.length && !fresh) { const p = cold.shift(); if (p.cold) { fresh = p; p.preload(true); } }
}
// the block runners load after the title is up: yours first, then everyone else's. ?look=code keeps the plain ones built in code; ?look=test times both kinds
const loaded = LOOK !== 'blocks' ? Promise.resolve() : (async () => {
  await null; const mine = seats.map(s => s.m).filter(i => !ART.hasModel(i)), list = [...new Set([...mine, ...save.own, ...ART.RUNNERS.keys()])].filter(i => !ART.hasModel(i)), got = coldRunners;
  const show = () => { const early = view.crit.some(c => c && !ART.isModel(c)); if (mode !== 'title' && !early) return; warmRunners(got.splice(0)); if (early) newViewCrit(); }; // somebody who started before they loaded gets them as soon as they're here
  await Promise.all(list.slice(0, mine.length).map(i => ART.loadModel(i).then(() => got.push(i)))); awaiting = false; if (gone) return; show(); titleIn();
  for (let k = mine.length; k < list.length; k += 3) await Promise.all(list.slice(k, k + 3).map(i => ART.loadModel(i).then(() => got.push(i))));
  if (!gone) show();
})().catch(e => { awaiting = false; console.warn('runner model', e); }); loaded.then(titleIn);

// what the end of a hop, a golden fence and the like change out in the yard
function saw(e) {
  if (e.k === 'fence') { const w = view.secs.find(q => q.s === e.s); if (w) { for (const m of w.peek || []) drop(m); w.peek = []; for (const m of w.signs || []) m.visible = false; } }
  else if (e.k === 'golden') { const w = view.secs.find(q => q.s === e.s); if (w) for (const i of w.pick || []) if (i.pool === pools.picket) { i.color = 0xffc83d; i.pool.mesh.setColorAt(i.i, tc.set(0xffc83d)); i.pool.mesh.instanceColor.needsUpdate = true; } }
  else if (e.k === 'drop') { if (e.o.m) for (const i of [].concat(e.o.m)) i.pool.remove(i); }
  else if (e.k === 'bounce') { if (e.o.m && e.o.m[0]) { e.o.m[0].sy = 0.45; e.o.spring = 0.35; } }
}
const spotAt = new THREE.Vector3(), spot = (x, y, z) => { spotAt.set(x, y, z).project(camera); return [spotAt.x / 2 + 0.5, 0.5 - spotAt.y / 2]; }; // where on the screen that is, 0 to 1
return {
  spot, gl: renderer.getContext(), pools, ready, loaded, resize, quality, sight, newView, critter, dropCrit, wearHat: ART.wearHat, draw, burst, warm, preload, saw,
  title: () => warmRunners(coldRunners.splice(0)), newDay: () => { day = dayShown = 0; setDay(0); }, signs: makeSigns, words: () => { makeSigns(); paintBanner(); warm(); },
  stats: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geo: renderer.info.memory.geometries, texs: renderer.info.memory.textures }),
  dispose() { gone = true; for (const c of view ? view.crit : []) if (c) dropCrit(c); renderer.dispose(); renderer.forceContextLoss(); },
};
}
