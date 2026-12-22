// Fence Hoppers: the page. Draws the run (run.js) with Three.js, plays the sounds, runs the menus and seats the phones.
import * as THREE from './three.module.min.js';
import { Run, Bot, LANE, HOP_AT, PLAT_H, YARDS, SKILLS } from './run.js';
import * as ART from './art.js';
import { wake, musicAfter, setSound, duck, tempo, mowerNear, suspend, fx, sound } from './audio.js';

const MAX = 6;
const $ = i => document.getElementById(i);
const flags = new Set(location.hash.slice(1).split(/[,&]/)), query = new URLSearchParams(location.search);
const LOOK = ['code', 'test'].find(k => k === query.get('look')) || 'blocks', SAVE = LOOK === 'test' ? 'fh-try-' : flags.has('bot') ? 'fh-bot-' : 'fh-'; // the speed test and the bots keep their own saves
const BLOCKY = query.get('scenery') !== 'round'; // the yards in the runners' block style; round shows the older pieces
const TV = query.has('tv') || flags.has('tv') || window.FH_TV === true, BOT = flags.has('bot'), STILL = flags.has('still');
const TOUCH = !TV && matchMedia('(pointer:coarse)').matches;
const store = { get(k, d) { try { const v = localStorage.getItem(SAVE + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(SAVE + k, JSON.stringify(v)); } catch (e) {} } };
const save = { caps: store.get('caps', 0), best: store.get('best', {}), own: store.get('own', [0, 1, 2, 3, 4, 5]), me: store.get('me', 0), skill: store.get('skill', 'normal'), play: store.get('play', 'team'), music: store.get('music', true), fx: store.get('fx', true), names: store.get('names', {}), hats: store.get('hats', [0]), hat: store.get('hat', {}), runs: store.get('runs', 0) };
const keep = k => store.set(k, save[k]);
setSound(save.music, save.fx);
const FORCED = flags.has('hi') ? 'hi' : flags.has('lo') ? 'lo' : null;
let HQ = (FORCED || store.get('quality', TV ? 'lo' : 'hi')) === 'hi';
ART.fineRunners(HQ);
const INTRO = 1.7, CALM = matchMedia('(prefers-reduced-motion: reduce)').matches; // seconds the opening camera move takes; skipped for people who ask for less motion

// how much a slow screen has been let off (0 to 3): fewer dots first, then a shorter view and less along the sides
let trim = [1, 2, 3].find(k => flags.has('trim' + k)) || (HQ ? 0 : store.get('trim', 0));
// A lighter screen that keeps up easily earns a sharper picture, one step per run. If a step turns out to be too much it goes back for good.
const SHARP = [1, 1.25, 1.5], sharpAsked = query.get('sharp'); let sharp = sharpAsked !== null ? Math.min(2, +sharpAsked || 0) : LOOK === 'test' ? 0 : store.get('sharp', 0), smooth = [];

// ---------- the scene ----------
const DRAW = { antialias: trim < 2, powerPreference: 'high-performance', preserveDrawingBuffer: STILL };
// #solid: a canvas the page needn't blend with what is behind it. Three always asks for a see-through one. To be timed on the TV before it is the default.
const solid = flags.has('solid') ? $('c').getContext('webgl2', { ...DRAW, alpha: false }) : null;
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), ...DRAW, ...(solid && { context: solid }) });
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
function quality(hi) { HQ = hi; renderer.shadowMap.enabled = hi; sun.castShadow = hi; blobs.visible = !hi; scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); resize(); }

// the ground: one wide lawn that slides along, with a strip for each yard's three lanes on top
const lawnTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#e6eed8'; g.fillRect(0, 0, 128, 64); for (let i = 0; i < 90; i++) { g.fillStyle = i % 2 ? '#d6e2c4' : '#ffffff'; if (BLOCKY) g.fillRect((Math.random() * 32 | 0) * 4, (Math.random() * 32 | 0) * 4, 4, 4); else g.fillRect(Math.random() * 128, Math.random() * 128, 2, 5); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(16, 20); return t; })();
const lawnMat = ART.curved(new THREE.MeshLambertMaterial({ map: lawnTex })), lawn = new THREE.Mesh(new THREE.PlaneGeometry(128, 160, 1, 50).rotateX(-Math.PI / 2), lawnMat);
lawn.position.set(0, -0.03, -64); lawn.receiveShadow = true; lawn.frustumCulled = false; scene.add(lawn);
const trackMats = {}, signMats = {};
for (const k of Object.keys(YARDS)) trackMats[k] = ART.curved(new THREE.MeshLambertMaterial({ map: ART.trackTexture(k, BLOCKY) }));
let fans = {}; // yard: the faces of today's runners who love it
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
const rings = new ART.Pool(scene, ringGeo, MAX * 3, ringMat, false);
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
let run = null, bots = [], view = null, mode = 'title', time = 0;
let awaiting = LOOK === 'blocks', coldRunners = []; // the title keeps the garden empty for the moment it takes your runner to load
const mowerArt = new ART.Mower(), mowerTwin = new ART.Mower(); scene.add(mowerArt.root, mowerTwin.root); mowerTwin.root.visible = false;
const warnTex = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#ff5a5f'; g.fillRect(0, 0, 64, 128); g.fillStyle = '#fff'; for (const y of [0, 64]) { g.beginPath(); g.moveTo(8, y + 48); g.lineTo(32, y + 16); g.lineTo(56, y + 48); g.lineTo(56, y + 60); g.lineTo(32, y + 30); g.lineTo(8, y + 60); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 9); return t; })();
const warnLanes = [-1, 0, 1].map(L => { const m = new THREE.Mesh(new THREE.PlaneGeometry(LANE - 0.15, 48, 1, 16).rotateX(-Math.PI / 2), ART.curved(new THREE.MeshBasicMaterial({ map: warnTex, transparent: true, opacity: 0.75, depthWrite: false }))); m.position.set(L * LANE, 0.045, -18); m.frustumCulled = false; m.visible = false; scene.add(m); return m; });
const clouds = []; for (let i = 0; i < 7; i++) { const it = pools.cloud.add(0, 0, 0, { s: 1 + Math.random() }); clouds.push({ it, x: -60 + i * 20 + Math.random() * 8, y: 22 + Math.random() * 12, z: -96 - Math.random() * 10 }); }
const PARTY = [0xff5a5f, 0xffc83d, 0x1fc7a9, 0x3d8bff, 0xff8fc0, 0x9a6bff];
const ROLLS = { beachball: 1, snowball: 1, barrelroll: 1 }, CARS = [0xff6b6b, 0x5aa9ff, 0xffd35a, 0x5fd6b4, 0xfff4e0], NEAR = ['shopA', 'pines', 'shopB', 'garage', 'pinesTall', 'shopD', 'pines'], HOUSE = [0xffd9a0, 0xa8dcf0, 0xffb8b0, 0xc4e8b0, 0xe0c8ff, 0xfff0c0];
let SEE = 108; const sight = () => { SEE = [108, 108, 84, 72][trim]; scene.fog.near = SEE * 0.44; scene.fog.far = SEE * 1.03; }; sight();
function newView() {
  if (view) { for (const s of view.secs) clearSec(s); for (const k in pools) if (k !== 'cloud') pools[k].clear(); for (const c of view.crit) if (c) dropCrit(c); if (view.banner) world.remove(view.banner); if (view.mile) world.remove(view.mile); rings.clear(); }
  view = { secs: [], crit: [], x: [], side: -13, houses: -16, pops: [], air: [], coinAt: 0, camX: 0, camY: 0, shake: 0, kick: 0, mz: 14, off: [], intro: 1, moon: 0, moonShown: 0, fresh: 3 };
  for (const p of run.players) addCrit(p);
}
function addCrit(p) { const s = seats.find(q => q.n === p.id), c = ART.makeCritter(mode === 'title' && s === seats[0] && title.show !== undefined ? title.show : s ? s.m : p.id % 6); view.crit[p.i] = c; c.p = p; ART.wearHat(c, mode === 'title' && s === seats[0] && title.hat !== undefined ? title.hat : save.hat[c.i] || 0); c.trail = newTrail(ART.RUNNERS[c.i].color); c.root.scale.setScalar(run.players.length > 4 ? 0.98 : 1.08); scene.add(c.root); view.off[p.i] = 0; }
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
const sideColor = new THREE.Color(0x5fb845), FACE_UP = [0xffc83d, 0xff5a5f, 0x1fc7a9, 0x3d8bff, 0xffffff];

function draw(dt, show = true) {
  const posed = mode === 'title' || mode === 'end'; // lined up for the camera, not running
  const d = run.dist, v = run.v, R = run; time += dt; ART.clock.value = time;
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
  const pt = R.yardNow(); if (pt && pt.party && view.party !== pt && mode === 'play' && R.dist > pt.a + v * 1.9) { view.party = pt; shout('Pop the balloons!', 'good', 1300); fx.item(); }
  for (const h of R.balloons) { if (h.d > d + SEE) break; if (!h.m && !h.got && h.d > d) h.m = pools.balloon.add(h.lane * LANE, h.y, -h.d, { color: PARTY[(h.d * 7 | 0) % PARTY.length] }) || null; if (h.m) { if (h.got) { h.m.pool.remove(h.m); h.m = null; } else { h.m.y = h.y + Math.sin(time * 2.4 + h.d) * 0.12 + Math.max(0, d - h.d - 0.4) * 3.5; /* a missed one floats away */ h.m.rz = Math.sin(time * 1.9 + h.d) * 0.09; pools.balloon.put(h.m); } } }
  for (const h of R.hoops) { if (!h.m && !h.done && h.d < d + SEE) { h.m = pools.hoop.add(h.lane * LANE, h.y, -h.d) || null; if (h.m && h.d > d + 30) popIn(h.m, 0.1); } if (h.m) { const g = h.got ? (h.t = (h.t || 0) + dt) : 0; h.m.rz = time * 1.3 + h.d; h.m.sx = h.m.sy = h.m.sz = 1 + g * 5; if (g > 0.16 || h.d < d - 4) { pools.hoop.remove(h.m); h.m = null; h.done = true; } else pools.hoop.put(h.m); } }
  for (const o of R.items) { if (o.d > d + SEE) break; if (!o.m && !o.got) o.m = pools[o.kind].add(o.lane * LANE, 1.1, -o.d, { s: 1.35 }); if (o.got && o.m) { pools[o.kind].remove(o.m); o.m = null; } }
  scenery();
  for (let i = view.pops.length - 1; i >= 0; i--) { const q = view.pops[i]; q.t += dt; if (q.t < 0) continue; const k = Math.min(1, q.t / 0.38); q.it.pop = k >= 1 ? 1 : 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; if (!q.it.gone) q.it.pool.put(q.it); if (k >= 1 || q.it.gone) view.pops.splice(i, 1); }
  // the lawn takes the colour of the yard you're in
  const now = R.yardNow(); if (now) sideColor.lerp(tc.set(ART.YARD_LOOK[now.yard].side), Math.min(1, dt * 2.5)); lawnMat.color.copy(sideColor);
  if (now && now !== view.loved && view.intro > 0.9 && mode === 'play' && !R.big && R.dist > now.a + v * 0.9) { // landed in somebody's favourite yard
    view.loved = now; if (now.yard === 'moon' && !R.over && mode === 'play') { if (!view.landed) shout('Moon Yard!<small>Everyone floats</small>', 'close', 1500); view.landed = true; fx.star(); }
    const p = R.players.filter(q => q.loves === now.yard); if (p.length && !R.over) { if (!p[0].shown) shout(`${esc(nameOf(p[0]))} loves this!<small>caps count ×2</small>`, 'love', 1300); p[0].shown = true; fx.star(); for (const q of p) burst(q.x, 2.4, -q.off, [0xff5a8a, 0xff8fb8, 0xffffff], 16, 4, 7); }
  }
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
    if (!posed && f && !R.big && !p.hop && p.act !== 'hop') { const t2 = (f.b - d - p.off) / Math.max(1, v), e = t2 - HOP_AT; if (t2 < (many ? 0.95 : 1.25) && t2 > 0) { const s = (1 + Math.max(-0.25, e) * (many ? 1.5 : 2.7)) * (many ? 0.8 : 1); rings.add(x, p.floor + 0.09, z, { color: Math.abs(e) < R.S.perfect ? 0xffe14a : 0xffffff, s, sy: 1.4 }); if (!many) rings.add(x, p.floor + 0.07, z, { color: 0x1b1230, s: 1 }); } }
  }
  stepRibbons();
  if (!HQ) { for (const o of R.obs) { if (o.d > d + 46) break; if (o.d < d - 4 || o.t === 'plat' || o.t === 'slick' || o.t === 'tramp' || o.gone) continue; blob(o.lane * LANE, 0.03, d - o.d, 2.9); } blobs.count = bi; blobs.instanceMatrix.needsUpdate = true; }
  // Clipper: out of sight when you're clear of it, right on your heels when you're not
  const near = 1 - R.gap / 100, wantZ = R.over ? -0.3 : R.big ? 16 : 4 - Math.min(0, ...R.players.map(p => p.off)) * 0.75 + Math.max(0, R.gap - 6) * 0.1 - Math.max(0, 1 - R.gap / 26) * 0.7 * Math.max(0, Math.sin(time * 4.2)) ** 3; /* snapping at your heels, but never so close that it hides you */ if (view.intro > 0.4 || R.over) view.mz += (wantZ - view.mz) * Math.min(1, dt * (R.over ? 6 : 2.4));
  if (!posed) { mowerArt.root.visible = view.mz < 9.5; mowerArt.root.rotation.y = 0; } const lead = R.active()[0] || R.players[0]; view.mx = (view.mx || 0) + ((lead ? lead.x : 0) * 0.85 - (view.mx || 0)) * Math.min(1, dt * 2.2);
  if (!posed) { mowerArt.root.position.set(view.mx, 0, view.mz); mowerArt.update(time, v, dt); } if (mowerArt.root.visible && mode === 'play' && Math.random() < dt * 26) burst(view.mx + (Math.random() < 0.5 ? -1.5 : 1.5), 0.5, view.mz - 0.5, [0x7ed957, 0x46a83c], 1, 2, 5, 0.5);
  const ch = R.charge; warnTex.offset.y = -time * 2.2 % 1; for (let i = 0; i < 3; i++) warnLanes[i].visible = !!ch && !ch.done && ch.lanes.includes(i - 1) && (ch.go ? ch.z < 4 : Math.sin(ch.t * 22) > -0.35);
  mowerTwin.root.visible = !!(ch && ch.go) && ch.lanes.length > 1;
  if (ch) { mowerArt.root.visible = !!ch.go; ch.lanes.forEach((L, i) => { const m = i ? mowerTwin : mowerArt; m.root.position.set(L * LANE, Math.abs(Math.sin(time * 40)) * 0.06, -ch.z); m.root.rotation.z = Math.sin(time * 17) * 0.04; if (i) m.update(time, v + 40, dt); if (ch.go && Math.random() < dt * 60) burst(L * LANE, 0.6, -ch.z + 1.4, [0x7ed957, 0x46a83c, 0xffffff], 2, 4, 6, 0.6); }); view.mz = 9; } else mowerArt.root.rotation.z = 0;
  mowerNear(ch ? (ch.go && ch.z < 20 ? 1 : 0.5) : mode === 'play' && !R.big ? Math.max(0, near - 0.35) * 1.1 : 0);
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
    camera.setViewOffset(w, h, tall ? 0 : w * 0.24, h * (free ? 0.54 - free * 0.62 : tall ? 0.05 : -0.12), w, h);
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

// ---------- what happens, seen and heard ----------
let slowmo = 0, yell = null; // yell: a team hops within a moment of each other, so it gets one shout with the count in it, not six drawn on top of each other
function shout(html, cls, ms = 1000) { const e = $('shout'); e.innerHTML = `<div class="${cls}">${html}</div>`; e.classList.toggle('low', /^(BIG HOP!|PERFECT)/.test(html) || cls === 'close' && run.toFence(run.players[0]) < 3); clearTimeout(shout.t); shout.t = setTimeout(() => { e.innerHTML = ''; }, ms); }
const nameOf = p => { const s = seats.find(q => q.n === p.id); return s ? lookOf(s).name : ART.RUNNERS[p.id % 6].name; };
const at = p => { const c = view.crit[p.i]; return c ? c.root.position : { x: p.x, y: p.y, z: -p.off }; };
// with #fps: what the page was busy with in any frame that came late, so a skip on the TV can be traced to its cause
const probe = flags.has('fps') && (() => {
  const gl = renderer.getContext(), P = { up: 0, n: 0, tex: 0, link: 0, at: {}, was: null, ev: [], fence: 0 }, size = d => d ? d.byteLength || d.length || (d.width || 0) * (d.height || 0) * 4 : 0, wrap = (k, f) => { const o = gl[k].bind(gl); gl[k] = (...a) => { f(a); return o(...a); }; };
  wrap('bufferData', a => { P.n++; P.up += typeof a[1] === 'number' ? a[1] : size(a[1]); }); wrap('bufferSubData', a => { P.n++; P.up += a[4] ? a[4] * a[2].BYTES_PER_ELEMENT : size(a[2]); }); wrap('texImage2D', a => { P.tex++; }); wrap('texSubImage2D', a => { P.tex++; }); wrap('linkProgram', () => { P.link++; });
  if (window.PerformanceObserver) try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (mode === 'play') console.log('LONG ' + Math.round(e.duration) + ' at ' + Math.round(e.startTime)); }).observe({ entryTypes: ['longtask'] }); } catch (e) {}
  P.mark = k => { P.at[k] = performance.now(); };
  P.done = (gap, now) => { // gap: how long the last frame took to come round; its parts were noted while it ran
    const w = P.was; if (w && gap > 24 && mode === 'play') console.log('SKIP ' + JSON.stringify({ gap: Math.round(gap), at: Math.round(now), fence: +((now - P.fence) / 1000).toFixed(2), ...w })); const a = P.at, d = (x, y) => +((a[y] || 0) - (a[x] || 0)).toFixed(1), i = renderer.info, m = performance.memory;
    P.next = () => { const o = P.was, was = o ? [[o.logic, o.gl, o.kb, o.tex, o.ev], ...o.was].slice(0, 2) : []; P.was = { step: d('go', 'step'), logic: d('step', 'logic'), gl: d('logic', 'gl'), page: d('gl', 'end'), kb: Math.round(P.up / 1024), bufs: P.n, tex: P.tex, link: P.link, geo: i.memory.geometries, texs: i.memory.textures, calls: i.render.calls, tris: i.render.triangles, mb: m ? +(m.usedJSHeapSize / 1048576).toFixed(1) : 0, ev: P.ev.join(' '), was }; P.up = P.n = P.tex = P.link = 0; P.ev = []; };
  }; return P;
})();
function events() {
  const live = mode === 'play';
  for (const e of run.events) {
    const p = e.p, c = p && view.crit[p.i], solo = run.players.length === 1, a = p && at(p), buzz = k => live && feel(p.id, k);
    if (e.k === 'yard') { if (time > 0.5 && run.time > 0.5) e.s.born = time; }
    else if (e.k === 'fence') { const w = view.secs.find(q => q.s === e.s); if (w) { for (const m of w.peek || []) drop(m); w.peek = []; for (const m of w.signs || []) m.visible = false; } $('fenceN').textContent = run.fences; if (live && run.bestWas > 1 && run.fences === run.bestWas + 1) { setTimeout(() => { if (mode === 'play') { shout('New record!', 'perfect', 1200); fx.record(); burst(0, 3, -4, FACE_UP, 50, 9, 9); } }, 500); } if (live && e.sky) { fx.good(); } }
    else if (e.k === 'turbo') { if (live) setTimeout(() => { if (mode === 'play') { shout('Clipper’s speeding up!', 'bad', 1500); fx.warn(); } }, 900); }
    else if (e.k === 'mile') { const n = run.fences; if (live && n !== run.bestWas + 1) setTimeout(() => { if (mode === 'play') { shout(`${n} fences!<small>+${e.n} caps</small>`, 'perfect', 1500); fx.record(); burst(0, 3, -4, FACE_UP, 50, 9, 9); } }, 500); }
    else if (e.k === 'together') { for (const q of run.players) { const w = at(q); burst(w.x, w.y + 1.6, w.z, [ART.RUNNERS[view.crit[q.i].i].color, 0xffc83d, 0xffffff], 9, 4, 6); } if (live) { fx.together(e.row); shout(`${e.all ? 'All perfect!' : 'All together!'}<small>${e.row > 1 ? e.row + ' in a row &nbsp; ' : ''}+${e.n} caps</small>`, 'perfect', 1300); } }
    else if (e.k === 'pip') { const col = PARTY[(e.h.d * 7 | 0) % PARTY.length]; if (live) { fx.pip(e.got); buzz('good'); burst(e.h.lane * LANE, e.h.y, -(e.h.d - run.dist), [col, col, 0xffffff], 12, 6, 4); } }
    else if (e.k === 'popped') { if (live) setTimeout(() => { if (mode === 'play') { shout(`${e.got} popped!<small>+${e.n} caps</small>`, 'good', 1300); fx.star(); burst(0, 3, -4, PARTY, 40, 8, 9); } }, 550); }
    else if (e.k === 'hoop') { if (live) { fx.hoop(e.row); buzz('good'); burst(a.x, a.y + 0.9, a.z - 1, [0xffc83d, 0xff5a5f, 0x1fc7a9, 0xffffff], 16, 7, 4); if (e.all) setTimeout(() => { if (mode === 'play') { shout('Every hoop!', 'good', 1100); fx.record(); } }, 200); } }
    else if (e.k === 'dug') { if (live) setTimeout(() => { if (mode === 'play') { shout(`Digby’s treasure!<small>+${e.n} caps</small>`, 'good', 1300); fx.star(); burst(0, 3, -4, [0xffc83d, 0xffe08a], 40, 8, 9); } }, 550); }
    else if (e.k === 'golden') { const w = view.secs.find(q => q.s === e.s); if (w) for (const i of w.pick || []) if (i.pool === pools.picket) { i.color = 0xffc83d; i.pool.mesh.setColorAt(i.i, tc.set(0xffc83d)); i.pool.mesh.instanceColor.needsUpdate = true; } if (live) { fx.golden(); setTimeout(() => { if (mode === 'play' && !run.big) shout(solo ? 'BIG HOP next!' : 'BIG HOP next!<small>Everyone hop together</small>', 'good', 1700); }, solo ? 0 : 1100); } /* after the shout for hopping together */ }
    else if (e.k === 'drop') { const o = e.o; if (o.m) for (const i of [].concat(o.m)) i.pool.remove(i); }
    else if (e.k === 'yardname') {}
    else if (e.k === 'warn') { if (live) { fx.warn(); shout(e.n === 1 ? 'Clipper’s charging!<small>Get out of the red lane</small>' : e.c.lanes.length > 1 ? 'Two at once!' : 'Again!', 'bad', e.n === 1 ? 1300 : 700); for (const q of run.active()) if (e.c.lanes.includes(q.lane)) feel(q.id, 'warn'); } }
    else if (e.k === 'dash') { view.shake = Math.max(view.shake, 0.4); if (live) fx.dash(); }
    else if (e.k === 'phew') { if (live) { fx.item(); burst(0, 2, -4, FACE_UP, 40, 8, 9); shout(`Shook him off!<small>+${e.n} caps</small>`, 'good', 1300); } }
    else if (e.k === 'edge') { if (c) c.squash(-1.5); }
    else if (e.k === 'slick') { c.squash(-6); if (live) { fx.slip(); buzz('good'); if (!run.slid) { run.slid = true; shout('Wheee!', 'close', 800); } } }
    else if (e.k === 'splash') { c.squash(6); burst(a.x, 0.3, a.z, e.o.kind === 'slipmat' ? [0x8fd6ff, 0xffffff, 0x36a7ff] : [0xffffff, 0xd6f3ff], 14, 4, 5); if (live) fx.splash(); }
    else if (e.k === 'bounce') { c.squash(10); if (e.o.m && e.o.m[0]) { e.o.m[0].sy = 0.45; e.o.spring = 0.35; } burst(a.x, 0.5, a.z, [0x3d8bff, 0xffc83d, 0xffffff], 12, 5, 6); if (live) { fx.bounce(); buzz('good'); } }
    else if (e.k === 'item') { burst(a.x, 1.4, a.z, [0xffffff, 0xffc83d], 14); if (live) { fx.item(); shout({ jam: 'Sticky Jam!', bubble: 'Bubble!', soda: 'FIZZ DASH!', springs: 'Spring boots!', kite: 'Kite!<small>hop to float</small>' }[e.o.kind], 'good', 800); if (e.o.kind === 'soda') fx.fizz(); buzz('good'); } }
    else if (e.k === 'boing') { c.squash(9); burst(a.x, a.y, a.z, [0xffc83d, 0xffffff], 9, 5, 5); if (live) { fx.bounce(); buzz('good'); shout('Boing!', 'good', 700); } }
    else if (e.k === 'smash') { burst(a.x, 1, a.z, [0xffffff, 0xffc83d, 0x7ed957], 12, 6, 7, 0.3); view.shake = Math.max(view.shake, 0.35); if (live) { fx.smash(); buzz('good'); } }
    else if (e.k === 'pop') { burst(a.x, 1.2, a.z, [0xaee8ff, 0xffffff], 20, 6, 6); if (live) { fx.item(); buzz('bump'); } }
    else if (e.k === 'crash') { burst(a.x, 1, a.z, [0xffffff, 0xffc83d, 0xb9793f], 16, 5, 8, 0.3); c.squash(-7); view.shake = Math.max(view.shake, solo ? 1 : 0.55); if (live) { fx.crash(); buzz('crash'); if (solo) { const el = $('flash'); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); } } }
    else if (e.k === 'ride') { if (live) { fx.ride(); buzz('ride'); shout(`${esc(nameOf(p))} hitches a ride`, 'bad', 1000); } }
    else if (e.k === 'back') { if (live) { fx.back(); buzz('back'); } }
    else if (e.k === 'bigland') { for (const q of view.crit) q.squash(-6); view.shake = 0.7; burst(0, 0.3, 0, FACE_UP, 40, 9, 9); if (live) { fx.land(); fx.crash(); } }
    else if (e.k === 'big') { slowmo = 0.3; burst(0, 2, 0, FACE_UP, 60, 9, 12); if (live) { fx.big(); shout('BIG HOP!', 'big', 1800); for (const q of run.players) feel(q.id, 'big'); } }
    else if (e.k === 'hop') {
      c.squash(e.how === 'perfect' ? 9 : 5);
      if (e.how === 'perfect') { slowmo = Math.max(slowmo, solo ? 0.13 : 0.06); burst(a.x, 0.3, a.z, [ART.RUNNERS[c.i].color, 0xffffff, 0xffc83d], solo ? 26 : 12, 6, 7); }
      if (live) { fx[e.how](e.streak); buzz(e.how); if (solo) shout(e.how === 'perfect' ? `PERFECT!${e.streak > 1 ? `<small>${e.streak} in a row</small>` : ''}` : e.how === 'good' ? 'Nice hop' : e.side === 'early' ? 'Too early!' : 'Too late!', e.how === 'stumble' ? 'bad' : e.how, 1000); else if (e.how === 'perfect') { if (!yell) yell = { run, t: run.time + 0.3 }; yell.p = p; } }
    }
    else if (live) {
      if (e.k === 'jump') { fx.jump(); c.squash(5); } else if (e.k === 'slide') { fx.slide(); c.squash(-4); } else if (e.k === 'lane') fx.lane(); else if (e.k === 'land') { c.squash(e.how === 'perfect' ? -6 : -3.5); fx.land(); const L = ART.YARD_LOOK[run.yardNow().yard] || {}, big = e.how === 'perfect' || e.how === 'good'; burst(a.x, a.y + 0.1, a.z, a.y < 0.4 && L.b ? [0xffffff, L.b, L.side] : [0xffffff], big ? 12 : 5, big ? 4.5 : 3, big ? 4 : 2.4, 0.5); }
      else if (e.k === 'cap') { fx.cap(); } else if (e.k === 'close') { fx.close(e.n); burst(a.x, 0.7, a.z, [0xffffff, ART.RUNNERS[c.i].color], 8, 5, 4); buzz('good'); if (solo) shout(`Close call!<small>+${2 * run.pay()} caps</small>`, 'close', 650); } else if (e.k === 'bump') { fx.bump(); view.shake = 0.5; buzz('bump'); c.squash(-3); } else if (e.k === 'star') { fx.star(); stars(); } else if (e.k === 'over') { fx.over(); view.shake = 1; for (const q of run.players) feel(q.id, 'over'); }
    } else if (c && (e.k === 'jump' || e.k === 'land')) c.squash(e.k === 'jump' ? 5 : -3.5);
  }
  if (probe) for (const e of run.events) { if (e.k === 'fence') probe.fence = performance.now(); if (e.k !== 'cap') probe.ev.push(e.k); }
  run.events.length = 0;
  if (yell && yell.run !== run) yell = null;
  if (yell && run.time >= yell.t) { const k = run.players.filter(q => q.hop && q.hop.how === 'perfect').length; if (live && k && k < run.active().length) shout(k > 1 ? `PERFECT ×${k}!` : `PERFECT!<small>${esc(nameOf(yell.p))}</small>`, 'perfect', 1000); yell = null; } // when it's everyone, "All perfect!" is on its way
}
function stars() { [...$('stars').children].forEach((s, i) => s.classList.toggle('on', i < run.stars)); $('stars').classList.toggle('full', run.stars >= 3); }
let hudAt = 0, crewKey = '', powKey = '', capShown = -1, payShown = null;
let readyFor = null;
function getReady() { const s = run.yardNow(); if (!s || !s.choices || s.passed || run.big || readyFor === s || (s.b - run.dist) / Math.max(1, run.v) > 1.3) return; readyFor = s; for (const p of run.active()) feel(p.id, 'ready'); } // phones light up their hop arrow
function hud(now) {
  if (now - hudAt < 90) return; hudAt = now; checkChores(); getReady();
  if (run.caps !== capShown) $('capN').textContent = capShown = run.caps;
  const pay = run.pay() > 1; if (pay !== payShown) { payShown = pay; $('pay').hidden = !pay; }
  const g = Math.round(100 - run.gap), ch = $('chase'); if (!(Math.abs(ch.g - g) < 2)) { ch.g = g; ch.children[0].style.width = g * 0.9 + '%'; ch.children[1].style.left = 4 + g * 0.86 + '%'; ch.classList.toggle('hot', g > 72); }
  const pw = [['🍓', run.magnet / 8], ['🥤', run.fizz / 2.8], ['🥾', Math.max(...run.players.map(p => p.spring)) / 9], ['🪁', Math.max(...run.players.map(p => p.kite)) / 9]].filter(e => e[1] > 0), pk = pw.map(e => e[0] + Math.ceil(e[1] * 20)).join(); if (pk !== powKey) { powKey = pk; $('power').innerHTML = pw.map(e => `<div class="pill">${e[0]}<i style="--f:${Math.ceil(e[1] * 100)}%"></i></div>`).join(''); }
  if ($('stars').n !== run.stars) { $('stars').n = run.stars; stars(); }
  if (run.players.length > 1) { // each badge is only drawn again when that player's own part changes: a whole team lands within half a second, and redrawing all six each time made the TV skip
    const list = run.players.map(p => { const s = seats.find(q => q.n === p.id), L = lookOf(s || { m: p.id % 6 }); return { p, L, who: p.id + L.name + L.m + (p.act === 'ride') + !!p.help, n: run.rivals ? points(p) : p.act === 'ride' ? '🎒' : p.streak > 1 ? '×' + p.streak : '' }; }), k = list.map(q => q.who).join(), box = $('crew');
    if (k !== crewKey) { crewKey = k; box.innerHTML = list.map(({ p, L }) => `<div class="who${p.act === 'ride' ? ' ride' : ''}">${face(L)}<span>${esc(L.name)}${p.help ? ' 🐣' : ''}</span><b></b></div>`).join(''); }
    list.forEach((q, i) => { const b = box.children[i].lastChild; if (b.n !== q.n) { b.n = q.n; b.textContent = q.n; b.hidden = q.n === ''; } });
  } else if (crewKey) { crewKey = ''; $('crew').innerHTML = ''; }
}
const points = p => p.stats.caps + p.stats.perfect * 25 + p.stats.good * 10 - p.stats.crash * 5;

// ---------- who's playing ----------
const PCSS = { Stripes: 'repeating-linear-gradient(45deg,#fffc 0 14%,transparent 0 34%)', Dots: 'radial-gradient(#fffc 28%,transparent 32%) 0 0/34% 34%', Checks: 'conic-gradient(#fffb 25%,transparent 0 50%,#fffb 0 75%,transparent 0) 0 0/50% 50%', Zigzag: 'linear-gradient(135deg,#fffb 25%,transparent 25%) 0 0/40% 40%,linear-gradient(225deg,#fffb 25%,transparent 25%) 0 0/40% 40%', Bars: 'repeating-linear-gradient(90deg,#fffc 0 14%,transparent 0 30%)', Diamonds: 'conic-gradient(from 45deg,#fffb 25%,transparent 0 50%,#fffb 0 75%,transparent 0) 0 0/36% 36%' };
const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const lookOf = s => { const R = ART.RUNNERS[s.m]; return { m: s.m, name: save.names[s.m] || R.name, kind: R.kind, icon: R.icon, color: R.color, pattern: ART.PATTERNS[R.p] }; };
const mug = m => `<b class="mug" style="--m:${m}"></b>`;
const face = L => `<i class="face" style="background:${PCSS[L.pattern]},${L.color}">${mug(L.m)}</i>`;
const seats = [{ n: 0, m: ART.RUNNERS[save.me] && save.own.includes(save.me) ? save.me : 0, phone: null }];
const freeRunner = () => save.own.find(i => !seats.some(s => s.m === i)) ?? 0;
function newSeat(o = {}) { if (seats.length >= MAX) return null; let n = 1; while (seats.some(s => s.n === n)) n++; const s = Object.assign({ n, m: freeRunner(), phone: null }, o); seats.push(s); if (mode === 'title') attract(); else if ((mode === 'play' || mode === 'pause') && run && !run.over) { addCrit(run.addPlayer(s.n)); helpers(); } return s; }
// the helper hops and slides for someone small; they turn it on from their phone
function favourites(signs) { // tell the rules who loves what, and put their faces on the signs
  const f = {}; for (const p of run.players) { const s = seats.find(q => q.n === p.id), L = s && ART.RUNNERS[s.m]; if (!L) continue; p.loves = L.loves[0]; (f[p.loves] = f[p.loves] || []).push(s.m); }
  if (signs && JSON.stringify(f) !== JSON.stringify(fans)) { fans = f; makeSigns(); }
}
function helpers() { if (run) for (const p of run.players) { const s = seats.find(q => q.n === p.id); p.help = !!(s && s.help); } }
function dropSeat(s) { const i = seats.indexOf(s); if (i <= 0) return; seats.splice(i, 1); if (mode === 'title') attract(); else if (run) { const c = view.crit[run.players.findIndex(p => p.id === s.n)], old = view.crit.slice(); run.removePlayer(s.n); if (c) dropCrit(c); view.crit = []; run.players.forEach((p) => { const k = old.find(q => q && q.p === p); p.i = run.players.indexOf(p); view.crit[p.i] = k; }); if (!run.players.length) quit(); } }
function setRunner(s, i) { if (!save.own.includes(i) || seats.some(q => q !== s && q.m === i)) return false; s.m = i; if (s.n === 0) { save.me = i; keep('me'); } if (mode === 'title') attract(); else if (run && mode !== 'play') { newViewCrit(); } return true; }
function unlock(i) { const R = ART.RUNNERS[i]; if (!R || save.own.includes(i) || mode !== 'title' || save.caps < R.cost) return false; save.caps -= R.cost; save.own.push(i); keep('caps'); keep('own'); fx.record(); return true; }
// hats: bought once for everyone, worn by whichever runners you like
function buyHat(k) { const H = ART.HATS[k]; if (!H || save.hats.includes(k) || save.caps < H.cost) return false; save.caps -= H.cost; save.hats.push(k); keep('caps'); keep('hats'); fx.record(); return true; }
function setHat(s, k) { if (!save.hats.includes(k)) return; save.hat[s.m] = k; keep('hat'); const c = view.crit.find(q => q && q.p.id === s.n); if (c) { ART.wearHat(c, k); c.joy = 1; } }
function newViewCrit() { for (const c of view.crit) if (c) dropCrit(c); view.crit = []; for (const p of run.players) addCrit(p); }

// ---------- chores: three little goals at a time, worth caps, shared by the whole team ----------
const sum = k => run.players.reduce((a, p) => a + p.stats[k], 0);
const CHORES = {
  perfect: { n: [3, 6, 10, 15], say: n => `Land ${n} perfect hops`, now: () => sum('perfect') }, streak: { n: [2, 3, 4, 6], say: n => `${n} perfect hops in a row`, now: () => Math.max(...run.players.map(p => p.stats.bestStreak)) },
  close: { n: [4, 8, 14, 22], say: n => `${n} close calls`, now: () => sum('close') }, big: { n: [1, 2, 3, 4], say: n => n > 1 ? `${n} Big Hops` : 'Do a Big Hop', now: () => Math.max(...run.players.map(p => p.stats.big)) },
  caps: { n: [80, 180, 350, 600], say: n => `Collect ${n} caps`, now: () => run.caps }, fences: { n: [5, 10, 18, 28], say: n => `Hop ${n} fences`, now: () => run.fences },
  slick: { n: [2, 4, 7, 10], say: n => `Go down ${n} slippery slides`, now: () => sum('slick') },
  bounce: { n: [2, 4, 7, 10], say: n => `Bounce on ${n} trampolines`, now: () => sum('bounce') }, risky: { n: [1, 2, 4, 6], say: n => n > 1 ? `Pick ${n} ×2 yards` : 'Pick a ×2 yard', now: () => run.players.length ? run.players[0].stats.risky : 0 },
};
const chores = store.get('chores', { on: ['perfect', 'close', 'fences'], lv: {} }); chores.on = chores.on.filter(k => CHORES[k]);
const choreN = k => CHORES[k].n[Math.min(3, chores.lv[k] || 0)], chorePay = k => 40 + 30 * Math.min(3, chores.lv[k] || 0);
const choreAt = k => CHORES[k].now() - (run.chores.from[k] || 0); // counted from when the goal was handed out
function pickChores() { // finished ones make way for others, and come back harder later
  const was = run.chores ? [...run.chores.done] : []; for (const k of was) chores.lv[k] = Math.min(3, (chores.lv[k] || 0) + 1);
  chores.on = chores.on.filter(k => !was.includes(k)); const left = Object.keys(CHORES).filter(k => !chores.on.includes(k) && !was.includes(k) && !(k === 'streak' && run.chores && !run.over && CHORES.streak.now() >= choreN(k)) /* already done this run */).sort((a, b) => (chores.lv[a] || 0) - (chores.lv[b] || 0) || Math.random() - 0.5);
  while (chores.on.length < 3 && left.length) chores.on.push(left.shift()); store.set('chores', chores);
}
function freshChores() { pickChores(); run.chores = null; }
function moreChores() { // all three done and still running: three more, starting from here
  pickChores(); const c = run.chores = { list: chores.on.slice(), done: new Set(), from: {} }; for (const k of c.list) c.from[k] = k === 'streak' ? 0 : CHORES[k].now(); // a streak can't be counted from halfway
  toast('🎯 3 new goals!');
}
function checkChores(last) { const c = run.chores; if (!c || (run.over && !last)) return; for (const k of c.list) if (!c.done.has(k) && choreAt(k) >= choreN(k)) { c.done.add(k); run.caps += chorePay(k); fx.star(); toast(`✔ ${CHORES[k].say(choreN(k))} <b>+${chorePay(k)}</b>`); } 
  if (!last && c.done.size === c.list.length) { if (!c.next) c.next = run.time + 6; else if (run.time > c.next) moreChores(); }
}
function toast(h) { const old = $('toast'), t = old.cloneNode(false); t.innerHTML = h; t.hidden = false; old.replaceWith(t); if (seats.length > 1) $('tip').hidden = true; /* a fresh one starts its animation by itself */ document.body.classList.add('note'); clearTimeout(toast.t); toast.t = setTimeout(() => { $('toast').hidden = true; document.body.classList.remove('note'); }, 2600); }
const choreList = () => run.chores ? '<ul class="chores">' + run.chores.list.map(k => { const d = run.chores.done.has(k), n = choreN(k); return `<li${d ? ' class="done"' : ''}><i>${d ? '✔' : ''}</i>${CHORES[k].say(n)} <b>${d ? '+' + chorePay(k) : Math.min(n, choreAt(k)) + '/' + n}</b></li>`; }).join('') + '</ul>' : '';

// ---------- modes and menus ----------
const HOWTO = TV ? '▲&nbsp;hop &nbsp; ▼&nbsp;slide &nbsp; ◀&nbsp;▶&nbsp;dodge' : TOUCH ? 'Swipe: ▲&nbsp;hop, ▼&nbsp;slide, ◀&nbsp;▶&nbsp;dodge' : '▲&nbsp;hop, ▼&nbsp;slide, ◀&nbsp;▶&nbsp;dodge';
function attract() { // the title: the team lined up in the garden, facing you, with the first fence behind them
  bots = []; if (view && run && run.lineup) { run.players = seats.map((s, i) => run.newPlayer(s.n, i, seats.length)); newViewCrit(); return; }
  run = new Run({ seats: seats.map(s => s.n), skill: 'easy', seed: Math.random() * 1e9 | 0 }); run.lineup = true; run.sections[0].b = 21; run.obs = []; run.coins = []; run.items = []; newView(); day = dayShown = 0; setDay(0);
}
function title() { mode = 'title'; warmRunners(coldRunners.splice(0)); title.show = title.hat = undefined; attract(); menuAt = 0; duck(0.75); showMenu(); }
function begin() {
  preload(true);
  if (run) freshChores(); const skill = save.skill; mode = 'play'; save.runs++; keep('runs'); bots = seats.filter(s => BOT || s.bot).map(s => new Bot(s.n, { slip: 0.05, wob: 0.1, seed: s.n }));
  wait = 0; run = new Run({ seats: seats.map(s => s.n), skill, seed: +query.get('seed') || (skill === 'today' ? +today() : Math.random() * 1e9 | 0), rivals: seats.length > 1 && save.play === 'rivals' }); run.chores = { list: chores.on.slice(), done: new Set(), from: {} }; const apart = mate() ? [[seats[0].n, -1], [mate().n, 1]] : LOOK === 'both' ? seats.slice(0, 3).map((s, i) => [s.n, [0, -1, 1][i]]) : []; for (const [n, l] of apart) { const p = run.players.find(p => p.id === n); p.lane = l; p.x = l * 2.4; } if (save.runs <= 2) run.grace = 3; run.key = bestKey(); run.bestWas = bestNow(); helpers(); favourites(true); newView(); if (!CALM) { view.intro = 0; view.mz = 5.4; } day = dayShown = 0; setDay(0); duck(1); acc = 0; crewKey = ''; stars();
  $('fenceN').textContent = 0; $('lead').innerHTML = seats.length > 1 ? '' : mug(seats[0].m); showMenu(); fx.click();
  const tip = $('tip'); const m2 = mate(); tip.innerHTML = m2 ? `${mug(seats[0].m)} swipe this side &nbsp; <b>|</b> &nbsp; swipe this side ${mug(m2.m)}` : run.S.help ? (TOUCH ? 'Swipe sideways to pick a lane' : '◀&nbsp;▶&nbsp;pick a lane') : HOWTO; tip.hidden = false; clearTimeout(begin.t); begin.t = setTimeout(() => { tip.hidden = true; }, seats.length > 1 ? 4400 : 5200);
}
function pause() { if (mode !== 'play' || run.over) return; mode = 'pause'; menuAt = 0; $('tip').hidden = true; mowerNear(0); duck(0.4); showMenu(); fx.click(); }
// played with phones, nobody touches the big screen, so ask it not to doze off
let lock = null; function awake() {
  const want = !document.hidden && (mode === 'play' || seats.some(s => s.phone != null)); if (!navigator.wakeLock) return;
  if (want && !lock) { lock = 'asking'; navigator.wakeLock.request('screen').then(l => { lock = l; l.addEventListener('release', () => { lock = null; }); }).catch(() => { lock = null; }); }
  else if (!want && lock && lock.release) lock.release();
}
function resume() { mode = 'play'; duck(1); showMenu(); wait = 1.8; } // three, two, one: time to find your thumbs
let wait = 0, waitN = 0;
function quit() { freshChores(); $('toast').hidden = true; fx.click(); title(); }
function sharpen() { // between runs, where a hiccup doesn't matter
  const n = smooth.length, ok = n >= 6 && smooth.filter(f => f > 56).length > n * 0.85 && Math.min(...smooth) > 51; smooth = [];
  if (ok && !trim && !HQ && sharpAsked === null && LOOK !== 'test' && sharp < store.get('sharpTop', 2) && SHARP[sharp] < (devicePixelRatio || 1)) { sharp++; store.set('sharp', sharp); resize(); }
}
function finish() {
  checkChores(true); sharpen(); mode = 'end'; menuAt = 0; mowerNear(0); $('shout').innerHTML = ''; $('tip').hidden = $('toast').hidden = true; duck(0.6); const key = run.key; run.bestWas = save.best[key] || 0; run.record = run.fences > run.bestWas;
  if (run.S.day) { run.gift = Object.keys(save.best).some(k => k.startsWith(key.slice(0, 14))) ? 0 : 50; run.caps += run.gift; for (const k in save.best) if (k.startsWith('today') && !k.startsWith(key.slice(0, 14))) delete save.best[k]; if (!run.record) { save.best[key] = run.bestWas; keep('best'); } }
  if (run.record) { save.best[key] = run.fences; keep('best'); fx.record(); } save.caps += run.caps; keep('caps'); podium(); showMenu(); if (BOT) setTimeout(begin, 4000); // #bot plays on by itself; ?players=6 for a full garden
}
function podium() { // the team lines up to celebrate right where the run ended, with the next fence behind them
  const s = run.yardNow() || run.sections.find(q => q.b > run.dist) || run.sections[0], d = run.dist = s.b - 21, moon = view.moon; s.a = Math.min(s.a, d - 30); run.sections = run.sections.slice(run.sections.indexOf(s)); run.obs = []; run.coins = []; run.items = []; run.balloons = []; run.hoops = []; run.v = 0;
  newView(); if (run.rivals && run.players.length > 1) ART.wearHat(view.crit[[...run.players].sort((a, b) => points(b) - points(a))[0].i], ART.HATS.findIndex(H => H.icon === '👑')); view.side += d; view.houses += d; view.moon = moon; if (run.fences) { fx.cheer(run.players.length); for (const x of [-2.4, 0, 2.4]) burst(x, 3, -1, FACE_UP, 22, 5, 9); }
}
function badges() { // something good to say about everyone
  const ps = run.players, out = new Map(), left = new Set(ps); const give = (f, t) => { const b = [...left].sort((a, c) => f(c) - f(a))[0]; if (b && f(b) > 0) { out.set(b, t(b)); left.delete(b); } };
  give(p => p.stats.perfect, p => `Perfect hopper (${p.stats.perfect})`); give(p => p.stats.grabs, p => `Best rider (${p.stats.grabs})`); give(p => p.stats.caps, p => `Cap collector (${p.stats.caps})`); give(p => p.stats.close, p => `Daredevil (${p.stats.close})`); give(p => p.stats.good, () => 'Steady hopper'); give(p => p.stats.crash, () => 'Bravest bonker'); for (const p of left) out.set(p, 'Good sport'); return out;
}
let menuAt = 0, rows = [];
const today = () => { const d = new Date(); return `${d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate()}`; };
const bestKey = () => (save.skill === 'today' ? 'today ' + today() : save.skill) + (seats.length > 1 ? '-team' : ''); // today's best is only for today
const bestNow = () => save.best[bestKey()] || 0;
// what the saved caps could buy: the best thing they can pay for now, or else the next one to save up for
function prize() {
  const all = [...ART.RUNNERS.map((R, i) => ({ i, of: 'show', icon: R.icon, name: save.names[i] || R.name, cost: R.cost || 0, got: save.own.includes(i) })), ...ART.HATS.map((H, i) => ({ i, of: 'hat', icon: H.icon, name: H.name, cost: H.cost || 0, got: save.hats.includes(i) }))].filter(q => !q.got && q.cost).sort((a, b) => a.cost - b.cost);
  const can = all.filter(q => q.cost <= save.caps); return can.length ? { ...can[can.length - 1], can: true } : all[0] || null;
}
function menuRows() {
  const s0 = seats[0], sound = { id: 'sound', label: 'Sound', value: save.music ? 'All on' : save.fx ? 'Effects only' : 'Off', adj: true };
  if (mode === 'title') {
    const show = title.show ?? s0.m, R = ART.RUNNERS[show], own = save.own.includes(show), r = [{ id: 'play', label: 'Hop!', go: true }];
    r.push({ id: 'runner', m: own ? show : undefined, label: own ? save.names[show] || R.name : `🔒 ${R.name}`, value: own ? 'loves ' + R.loves[1] : save.caps >= R.cost ? `buy ${R.cost}` : `${save.caps}/${R.cost}`, adj: true });
    const m2 = mate(); if (m2) r.push({ id: 'mate', m: m2.m, label: lookOf(m2).name, value: 'on the right', adj: true });
    const hk = title.hat ?? (save.hat[show] || 0), H = ART.HATS[hk], got = save.hats.includes(hk); r.push({ id: 'hat', label: got ? hk ? `${H.icon} ${H.name}` : 'Hat' : `🔒 ${H.name}`, value: got ? hk ? '' : 'none' : save.caps >= H.cost ? `buy ${H.cost}` : `${save.caps}/${H.cost}`, adj: true });
    r.push({ id: 'skill', label: 'Skill', value: SKILLS[save.skill].name, adj: true }); if (seats.length > 1) r.push({ id: 'mode', label: 'Mode', value: save.play === 'rivals' ? '🏁 Rivals' : '🤝 Teamwork', adj: true }); if (TOUCH && Math.min(innerWidth, innerHeight) >= 600) r.push({ id: 'share', label: mate() ? 'Two' : 'One', value: mate() ? 'on one screen' : 'on this screen', adj: true }); return r;
  }
  if (mode === 'pause') return [{ id: 'resume', label: 'Keep hopping', go: true }, sound, { id: 'again', label: 'Start over' }, { id: 'home', label: 'Quit to title' }];
  if (mode === 'end') return [{ id: 'again', label: 'Go again!', go: true }, (q => q ? q.can ? { id: 'prize', m: q.of === 'show' ? q.i : undefined, label: `${q.of === 'show' ? '' : q.icon + ' '}Get ${q.name}`, value: `${q.cost} caps` } : { id: 'home', label: 'Home', value: `${q.name} in ${q.cost - save.caps} caps` } : { id: 'home', label: 'Home' })(prize())];
  return [];
}
function showMenu() {
  awake();
  const m = $('menu'), open = mode !== 'play'; m.hidden = !open; $('hud').hidden = mode === 'title' || mode === 'end'; $('crew').hidden = mode !== 'play' && mode !== 'pause'; document.body.classList.toggle('many', seats.length > 1); $('logo').hidden = mode !== 'title'; document.body.classList.toggle('home', mode === 'title' || mode === 'end'); document.body.classList.toggle('won', mode === 'end'); $('bottom').style.margin = mode === 'title' ? '' : mode === 'end' ? 'auto 0 0' : 'auto 0'; tell();
  if (!open) return;
  rows = menuRows(); menuAt = Math.min(menuAt, rows.length - 1);
  $('rows').innerHTML = rows.map((r, i) => `<button class="row${r.go ? ' go' : ''}${(r.label + (r.value || '')).length > 19 ? ' long' : ''}${i === menuAt && (!TOUCH || r.go) ? ' on' : ''}" data-i="${i}">${r.adj ? '<i data-a="-1">◀</i>' : ''}<span>${r.m >= 0 ? mug(r.m) : ''}${esc(r.label)}${r.value ? ` <em>${esc(r.value)}</em>` : ''}</span>${r.adj ? '<i class="r" data-a="1">▶</i>' : ''}</button>`).join('');
  let h = '';
  if (mode === 'title') { const b = bestNow(); h = SKILLS[save.skill].help ? '<p id="best">Just pick a lane!</p>' : save.skill === 'today' && !b ? '<p id="best">New yards every day, same for all</p>' : b ? `<p id="best">${save.skill === 'today' ? 'Best today' : 'Best'}: ${b} fence${b === 1 ? '' : 's'} &nbsp; ${save.caps}&nbsp;caps</p>` : `<p id="best">${HOWTO}</p>`; }
  if (mode === 'pause') h = '<h2>Paused</h2>' + choreList();
  if (mode === 'end') {
    const n = run.fences, said = n ? `${n} fence${n === 1 ? '' : 's'} hopped` : 'Good try', top = run.rivals && run.players.length > 1 ? [...run.players].sort((a, c) => points(c) - points(a))[0] : null; h = `<h2>${top ? esc(nameOf(top)) + ' wins!' : said + '!'}</h2><p>${[top && said, run.togN && `All together: ${run.togN}`, run.record ? run.S.day ? '🎉 Best today!' : '🎉 New family record!' : `${run.S.day ? 'Best today' : 'Best'}: ${run.bestWas}`, `+${run.caps} caps${run.gift ? ' (50 daily treat)' : save.caps > run.caps ? ` (${save.caps} saved)` : ''}`].filter(Boolean).map(q => `<nobr>${q}</nobr>`).join(' &nbsp; ')}</p>`;
    if (run.players.length > 1) { const b = badges(), list = [...run.players]; if (run.rivals) list.sort((a, c) => points(c) - points(a)); h += `<div class="crew" style="--n:${Math.min(2, list.length)}">` + list.map((p, i) => { const L = lookOf(seats.find(s => s.n === p.id) || { m: 0 }); return `<div class="res">${face(L)}<span>${run.rivals && i === 0 ? '👑 ' : ''}${esc(L.name)}<small>${run.rivals ? points(p) + ' points' : b.get(p)}</small></span></div>`; }).join('') + '</div>'; }
    else { const p = run.players[0]; h += `<p>Perfect&nbsp;hops:&nbsp;${p.stats.perfect}${p.stats.bestStreak > 1 ? ` &nbsp; Best&nbsp;streak:&nbsp;${p.stats.bestStreak}` : ''}</p>`; }
  }
  if (mode === 'end') h += choreList();
  $('card').classList.toggle('mid', mode === 'end' || mode === 'title'); $('head').innerHTML = h; showJoin(); if (mode === 'end') view.free = $('card').getBoundingClientRect().top / innerHeight;
}
function act(i, dir = 0) {
  const r = rows[i]; if (!r) return; menuAt = i; wake();
  if (r.id === 'play') return begin(); if (r.id === 'again') return begin(); if (r.id === 'home') return quit(); if (r.id === 'prize') { const q = prize(); quit(); title[q.of] = q.i; attract(); menuAt = menuRows().findIndex(w => w.id === (q.of === 'hat' ? 'hat' : 'runner')); showMenu(); return; } if (r.id === 'resume') return resume();
  fx.click();
  if (r.id === 'sound') { const k = save.music ? 0 : save.fx ? 1 : 2, n = (k + (dir || 1) + 3) % 3; save.music = n === 0; save.fx = n < 2; keep('music'); keep('fx'); setSound(save.music, save.fx); }
  if (r.id === 'skill') { const k = Object.keys(SKILLS); save.skill = k[(k.indexOf(save.skill) + (dir || 1) + k.length) % k.length]; keep('skill'); }
  if (r.id === 'share') { const m = mate(); if (m) dropSeat(m); else newSeat({ side: true }); }
  if (r.id === 'mate') { const m = mate(), N = ART.RUNNERS.length; let n = m.m; do { n = (n + (dir || 1) + N) % N; } while (!save.own.includes(n) || seats.some(q => q !== m && q.m === n)); setRunner(m, n); }
  if (r.id === 'mode') { save.play = save.play === 'rivals' ? 'team' : 'rivals'; keep('play'); }
  if (r.id === 'hat') {
    const me = title.show ?? seats[0].m, cur = title.hat ?? (save.hat[me] || 0), N = ART.HATS.length;
    if (!dir && !save.hats.includes(cur)) { if (buyHat(cur)) { setHat(seats[0], cur); title.hat = undefined; burst(0, 2, 0, FACE_UP, 50, 8, 10); } else fx.bump(); }
    else { const n = (cur + (dir || 1) + N) % N; if (save.hats.includes(n) && title.show === undefined) { title.hat = undefined; setHat(seats[0], n); } else { title.hat = n; attract(); } }
  }
  if (r.id === 'runner') {
    title.hat = undefined;
    const cur = title.show ?? seats[0].m, N = ART.RUNNERS.length;
    if (!dir && !save.own.includes(cur)) { if (unlock(cur)) { title.show = undefined; setRunner(seats[0], cur); burst(0, 2, 0, FACE_UP, 50, 8, 10); } else fx.bump(); }
    else { let n = cur; do { n = (n + (dir || 1) + N) % N; } while (seats.some((s, k) => k && s.m === n)); if (save.own.includes(n)) { title.show = undefined; setRunner(seats[0], n); } else { title.show = n; attract(); } }
  }
  showMenu();
}
function menuKey(k) {
  if (k === 'ArrowUp' || k === 'ArrowDown') { menuAt = (menuAt + (k === 'ArrowUp' ? -1 : 1) + rows.length) % rows.length; fx.lane(); showMenu(); }
  else if (k === 'ArrowLeft' || k === 'ArrowRight') { if (rows[menuAt] && rows[menuAt].adj) act(menuAt, k === 'ArrowLeft' ? -1 : 1); }
  else if (k === 'Enter') act(menuAt); else if (k === 'Back') back();
}
function back() { if (mode === 'play') { pause(); return true; } if (mode === 'pause') { resume(); return true; } if (mode === 'end') { quit(); return true; } return false; }
const MOVE = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', Enter: 'u' };
function key(k, seat = 0) { wake(); if (k === 'Back') return back(); if (mode === 'play') { if (run.over || !MOVE[k]) return; move(seat, MOVE[k]); } else if (mode !== 'end' || run.overT > 0.4) menuKey(k); }

// ---------- buttons, swipes, remotes and pads ----------
const KEYS = { ' ': 'Enter', Escape: 'Back', Backspace: 'Back', p: 'Back' }, WASD = { w: 'ArrowUp', a: 'ArrowLeft', s: 'ArrowDown', d: 'ArrowRight' };
addEventListener('keydown', e => {
  const k = KEYS[e.key] || e.key; if (e.repeat && mode === 'play') return;
  const w = WASD[e.key.toLowerCase()]; if (w) { // a second person on the same keyboard
    let s = seats.find(q => q.kbd); if (!s && mode === 'title' && w === 'ArrowUp') { s = newSeat({ kbd: true }); showMenu(); return; } return key(w, s ? s.n : 0); }
  if (MOVE[k] || k === 'Back') { e.preventDefault(); key(k); }
});
// Two people can share a tablet: the left half of the screen is player one's, the right half player two's.
const touches = new Map(), mate = () => seats.find(q => q.side), half = x => { const m = mate(); return m && x > innerWidth / 2 ? m.n : 0; };
const swiped = (t, k) => { if (mode === 'play') move(t.seat, k); };
addEventListener('pointerdown', e => { wake(); if (e.target.closest('button')) return; if (!mate()) touches.clear(); touches.set(e.pointerId, { x: e.clientX, y: e.clientY, seat: half(e.clientX), done: false, fired: 0 }); });
// one swipe is one move: after it goes, the finger gets a moment before the next
function swipe(e, end) {
  const t = touches.get(e.pointerId); if (!t) return; const now = performance.now(), dx = e.clientX - t.x, dy = e.clientY - t.y, far = Math.max(18, Math.min(innerWidth, innerHeight) * 0.045);
  if (!end && now - t.fired < 130) { t.x = e.clientX; t.y = e.clientY; return; }
  if (Math.max(Math.abs(dx), Math.abs(dy)) > far && now - t.fired >= 130) { swiped(t, Math.abs(dx) > Math.abs(dy) ? dx < 0 ? 'l' : 'r' : dy < 0 ? 'u' : 'd'); t.x = e.clientX; t.y = e.clientY; t.done = true; t.fired = now; }
  else if (end && !t.done) swiped(t, 'u');
  if (end) touches.delete(e.pointerId);
}
addEventListener('pointermove', e => swipe(e, false)); addEventListener('pointerup', e => swipe(e, true)); addEventListener('pointercancel', e => touches.delete(e.pointerId)); addEventListener('contextmenu', e => e.preventDefault());
$('card').addEventListener('click', e => { const b = e.target.closest('.row'); if (!b) return; const a = e.target.closest('[data-a]'); act(+b.dataset.i, a ? +a.dataset.a : 0); });
$('pauseBtn').addEventListener('click', () => (mode === 'play' ? pause() : resume()));
addEventListener('visibilitychange', () => { if (document.hidden) { pause(); suspend(true); } else { if (sound.ctx) suspend(false); awake(); } });
renderer.domElement.addEventListener('webglcontextlost', () => pause()); // a tablet can take the graphics away while it's busy; they come back by themselves
const padWas = new Map();
function pads() {
  const g = navigator.getGamepads ? navigator.getGamepads() : []; for (const q of g) { if (!q) continue; const b = i => q.buttons[i] && q.buttons[i].pressed, ax = q.axes[0] || 0, ay = q.axes[1] || 0, now = { ArrowLeft: b(14) || ax < -0.55, ArrowRight: b(15) || ax > 0.55, ArrowUp: b(12) || ay < -0.55, ArrowDown: b(13) || ay > 0.55, Enter: b(0) || b(2), Back: b(9) || b(1) }, was = padWas.get(q.index) || {}; padWas.set(q.index, now);
    for (const k in now) if (now[k] && !was[k]) { let s = seats.find(z => z.pad === q.index); if (!s) { if (!seats.some(z => z.pad !== undefined) && seats[0].phone == null) s = seats[0], s.pad = q.index; else { s = newSeat({ pad: q.index }); showMenu(); continue; } } if (s) key(k, s.n); } }
}
// the TV app calls these: remote keys arrive as (player, name, down); fhBack says if the game used the Back press
window.onRemoteKey = (player, k, down) => { if (!down) return; const s = seats[player] || seats[0]; key(k, s.n); };
window.fhBack = () => { wake(); return back(); };

// ---------- phones as controllers (link.js), the party kit ----------
// Phone to TV:  J l|r|u|d a move   M <row> <-1|0|1> a tap on its copy of the menu   M back   F i pick a runner   L 0|1 the helper for little ones   T i wear (or buy) a hat
//               N name rename my runner   K key 0|1 a remote key   P t ping (link.js echoes)
// TV to phone:  JSON {v, mode, full, me, player, runners, menu, best} and 'H kind' to buzz
const LINK_V = 1, phones = new Map(), fakes = new Set(), sent = new Map(); let host = null, fakeHook = null, tellDue = false, tellAt = 0;
const SITE = /^https?:$/.test(location.protocol) && !/\.invalid$|appassets/.test(location.hostname) ? new URL('.', location.href).href : 'https://technickal1.github.io/house-horde/fence-hoppers/';
const roomCode = String(1000 + crypto.getRandomValues(new Uint16Array(1))[0] % 9000), secret = (() => { let s = store.get('secret', null); if (!s) { s = Array.from(crypto.getRandomValues(new Uint8Array(20)), b => b.toString(16).padStart(2, '0')).join(''); store.set('secret', s); } return s; })();
function sendTo(n, t) { if (fakes.has(n)) { if (!sent.has(n)) sent.set(n, []); sent.get(n).push(t); if (fakeHook) fakeHook(n, t); } else if (host) host.send(n, t); }
function feel(id, k) { const s = seats.find(q => q.n === id); if (s && s.phone != null) sendTo(s.phone, 'H ' + k); if (s && s.n === 0 && s.phone == null && TOUCH && navigator.vibrate) try { navigator.vibrate({ perfect: [20, 30, 45], good: 18, stumble: [30, 30, 30], crash: 90, big: [40, 30, 40, 30, 120], over: 200, bump: 30, back: 25, ready: 0, ride: 0, warn: [40, 40, 40] }[k] || 0); } catch (e) {} }
function tell() { tellDue = true; }
function stateFor(s) {
  const o = { v: LINK_V, mode, play: save.play }; if (!s) return Object.assign(o, { full: true });
  o.me = s.m; o.help = !!s.help; o.player = Object.assign({ n: s.n + 1, many: seats.length > 1 }, lookOf(s)); o.runners = ART.RUNNERS.map((R, i) => ({ m: i, name: save.names[i] || R.name, kind: R.kind, loves: R.loves[1], icon: R.icon, color: R.color, pattern: ART.PATTERNS[R.p], taken: seats.some(q => q !== s && q.m === i), locked: !save.own.includes(i), cost: R.cost || 0 })); o.caps = save.caps; o.hat = save.hat[s.m] || 0; o.hats = ART.HATS.map((H, i) => ({ name: H.name, icon: H.icon, cost: H.cost || 0, locked: !save.hats.includes(i) }));
  if (mode !== 'play') { o.menu = { at: menuAt, rows: rows.map((r, i) => ({ i, id: r.id, label: r.label, value: r.value || '', adj: !!r.adj, go: !!r.go })).filter(r => !['runner', 'hat', 'mate', 'share'].includes(r.id)), title: mode === 'end' ? run.fences ? `${run.fences} fence${run.fences === 1 ? '' : 's'} hopped!` : 'Good try!' : mode === 'pause' ? 'Paused' : 'Fence Hoppers' }; if (mode === 'end' && run.players.length > 1) { const p = run.players.find(q => q.id === s.n); if (p) o.badge = run.rivals ? points(p) + ' points' : badges().get(p); } }
  return o;
}
function flushPhones(now) { if (!tellDue || !phones.size || now - tellAt < 50) return; tellDue = false; tellAt = now; for (const [n, s] of phones) sendTo(n, JSON.stringify(stateFor(s))); }
const phoneLink = {
  open: n => { let s = seats[0].phone == null && seats[0].pad === undefined && !(mode === 'play' && !TV) ? seats[0] : newSeat(); phones.set(n, s); if (s) s.phone = n; fx.back(); if (mode !== 'play') showMenu(); tell(); },
  heard: (n, t) => {
    const s = phones.get(n); if (!s || typeof t !== 'string') return; wake(); let m;
    if (t[0] === 'J') { if (mode === 'play') move(s.n, t[2]); return; }
    if (t === 'M back') return back(); if ((m = /^M (\d) (-1|0|1)$/.exec(t))) { if (mode !== 'play' && (mode !== 'end' || run.overT > 0.4)) act(+m[1], +m[2]); return; }
    if ((m = /^F (\d+)$/.exec(t))) { unlock(+m[1]); setRunner(s, +m[1]); if (mode !== 'play') showMenu(); return tell(); }
    if ((m = /^T (\d+)$/.exec(t))) { buyHat(+m[1]); setHat(s, +m[1]); if (mode !== 'play') showMenu(); return tell(); }
    if ((m = /^L ([01])$/.exec(t))) { s.help = m[1] === '1'; helpers(); crewKey = ''; return tell(); }
    if ((m = /^N (.{1,10})$/s.exec(t))) { save.names[s.m] = m[1].trim() || undefined; keep('names'); crewKey = ''; if (mode !== 'play') showMenu(); return tell(); }
    if ((m = /^K (Arrow(?:Left|Right|Up|Down)|Enter|Back) 1$/.exec(t))) key(m[1], s.n);
  },
  gone: n => { if (!phones.has(n)) return; const s = phones.get(n); phones.delete(n); if (s) { if (s.n === 0) s.phone = null; else dropSeat(s); } if (mode !== 'play') showMenu(); tell(); },
};
function showJoin() {
  const el = $('join'); el.hidden = !(host || flags.has('join')) || mode !== 'title' || (TOUCH && Math.min(innerWidth, innerHeight) < 500); if (el.hidden) return;
  $('joinCode').textContent = roomCode; if (window.hhQr && !$('joinQr').dataset.code) { const q = hhQr(SITE + 'controller.html#' + roomCode), g = $('joinQr'); g.setAttribute('viewBox', `0 0 ${q.s} ${q.s}`); g.firstElementChild.setAttribute('d', q.d); g.dataset.code = roomCode; }
  $('joinWho').innerHTML = seats.length > 1 || seats[0].phone != null ? seats.map(s => face(lookOf(s))).join('') : '';
}
if (window.hhHost && window.RTCPeerConnection && crypto.subtle && !window.FH_SOLO && !STILL && !BOT) hhHost({ code: roomCode, secret, name: 'Fence Hoppers', address: () => { try { const a = window.hhApp; return a && a.address ? String(a.address()) : ''; } catch (e) { return ''; } }, ...phoneLink }).then(h => { host = h; showJoin(); }).catch(() => {});

// ---------- coaching: the first few times each move comes up, say what to do. The very first time, a runner on their own gets all the time they need: the yard stops and waits for the right move ----------
const learn = store.get('learn', { u: 0, d: 0, s: 0, f: 0 }), tries = { u: 0, d: 0, s: 0, f: 0 }; let coachNow = null, hold = null, waited = 0;
const DID = { u: p => p.act === 'jump', d: p => p.act === 'slide', s: (p, L) => p.lane !== L, f: p => p.hop || p.act === 'hop' || p.act === 'big' };
function coach(dt) {
  const p = run.players[0], s = run.yardNow(), v = Math.max(1, run.v), pd = p ? run.dist + p.off : 0; let k = null, slow = 0, near = 9, side = '', boxed = false;
  if (p && !run.big && !run.over && p.act !== 'ride' && !BOT && !bots.length && !p.help && !run.S.help) {
    const tau = s && s.choices && !s.passed ? (s.b - pd) / v : 9;
    if (tau < 1.7 && tau > 0 && !p.hop) { if (learn.f < 3) { k = 'f'; near = tau - HOP_AT; slow = run.players.length === 1 && tau < 0.9 && learn.f < 2 ? 0.55 : 0; } }
    else {
      const o = run.obs.find(q => q.lane === p.lane && q.d - q.len / 2 > pd && q.t !== 'tramp' && q.t !== 'slick' && !(q.t === 'plat' && q.ramp)), t = o ? (o.d - o.len / 2 - pd) / v : 9;
      if (t < 1 && p.act === 'run' && p.y < 0.5) {
        const w = o.t === 'low' || o.t === 'plat' ? 'u' : o.t === 'high' ? 'd' : 's'; if (learn[w] < 2 && tries[w] < 4) { k = w; near = t - 0.3; }
        const open = [-1, 1].filter(q => Math.abs(p.lane + q) < 2 && !run.obs.some(b => b.lane === p.lane + q && 'block mover plat'.includes(b.t) && b.d + b.len / 2 > pd - 1 && b.d - b.len / 2 < pd + v * 0.7)); boxed = k === 's' && !open.length; side = open.length === 1 ? (open[0] < 0 ? '◀' : '▶') : '◀ ▶';
      }
    }
  }
  if (k !== (coachNow && coachNow.k)) {
    if (coachNow && p) { const c = coachNow; if (p.stats.crash === c.crash && DID[c.k](p, c.lane)) { learn[c.k]++; store.set('learn', learn); if (c.held && mode === 'play') shout('That’s it!', 'good', 800); } else tries[c.k]++; }
    coachNow = k && { k, crash: p.stats.crash, lane: p.lane }; waited = 0;
    const S = TOUCH || (p && seats[0].phone != null), t = $('tip'); clearTimeout(begin.t); t.hidden = !k; t.classList.remove('now');
    if (k) t.innerHTML = k === 'f' ? `${S ? 'Swipe up' : 'Press ▲'} when the ring turns gold!` : S ? { u: 'Swipe up to jump', d: 'Swipe down to slide', s: `Swipe ${side} to dodge` }[k] : { u: '▲ to jump', d: '▼ to slide', s: `${side} to dodge` }[k];
  }
  hold = null;
  const stuck = boxed || (p && p.act === 'jump' && p.y >= 0.5); // nowhere to go, or still in the air: don't stop and wait for a move that can't be made
  if (k && !stuck && near <= 0 && !learn[k] && run.players.length === 1 && waited < 8 && !DID[k](p, coachNow.lane)) { waited += dt; hold = { u: 'u', d: 'd', s: 'lr', f: 'ulr' }[k]; slow = 0.003; if (!coachNow.held) { coachNow.held = true; $('tip').classList.add('now'); if (k === 'f') $('tip').textContent = TOUCH || seats[0].phone != null ? 'Now! Swipe up!' : 'Now! Press ▲'; } }
  return slow;
}
const move = (seat, k) => { if (!hold || hold.includes(k)) run.input(seat, k); };

// ---------- the clock ----------
let last = performance.now(), acc = 0, fT = 0, fN = 0, worst = 0, slowT = 0, drawMs = 0;
function step(dt) {
  if (mode === 'play' || mode === 'title') {
    const ease = mode === 'play' ? coach(dt) : 0; if (mode === 'play' && wait > 0) { wait -= dt; const n = Math.ceil(wait / 0.6); if (n !== waitN && n > 0) { shout(String(n), 'big', 580); fx.tick(n === 1); } waitN = n; dt *= 0.02; } else if (slowmo > 0) { slowmo -= dt; dt *= 0.3; } else if (ease) dt *= ease; acc += dt; let n = 0;
    while (acc >= 1 / 60 && n++ < 5) { acc -= 1 / 60; if (mode === 'title') continue; for (const b of bots) b.think(run); run.step(1 / 60); } if (n > 5) acc = 0;
    events(); if (mode === 'play') { tempo(1 + (run.baseSpeed() - run.S.v0) / run.S.v1 * 0.2 + (run.big ? 0.04 : 0)); if (run.over && run.overT > 1.3) finish(); }
  } else if (mode === 'end') { run.overT += dt; }
  return dt;
}
function frame(now) {
  if (mode === 'title') preload(); requestAnimationFrame(frame); const real = (now - last) / 1000, dt = Math.min(0.05, real); last = now; pads();
  if (probe) { probe.done(real * 1000, performance.now()); probe.mark('go'); } const t0 = performance.now(), d2 = step(dt); if (probe) probe.mark('step'); if (mode !== 'pause') draw(d2); if (mode === 'play') hud(now); flushPhones(now); drawMs += performance.now() - t0; if (probe) { probe.mark('end'); probe.next(); }
  fT += real; fN++; worst = Math.max(worst, real);
  if (fT >= 2) {
    const fps = fN / fT; window.__stats = { fps: Math.round(fps), worst: Math.round(1 / worst), ms: +(drawMs / fN).toFixed(1), trim, sharp, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, hq: HQ, mode, players: run.players.length };
    if (flags.has('fps')) { $('fps').hidden = false; $('fps').textContent = Object.entries(window.__stats).map(e => e.join(' ')).join('  '); } console.log('FPS ' + JSON.stringify(window.__stats));
    if (mode === 'play' && !HQ && run.time > 3 && !document.hidden) smooth.push(fps);
    if (LOOK === 'test' || sharpAsked !== null) slowT = 0; // measured as it is
    else if (mode === 'play' && !HQ && sharp && fps < 51 && run.time > 3 && !document.hidden) { if (++slowT >= 2) { sharp--; store.set('sharp', sharp); store.set('sharpTop', sharp); slowT = 0; smooth = []; resize(); } }
    else if (mode === 'play' && HQ && !FORCED && fps < 47 && !document.hidden) { if (++slowT >= 2) { store.set('quality', 'lo'); quality(false); } } 
    else if (mode === 'play' && !HQ && trim < 3 && fps < 44 && run.time > 3 && !document.hidden) { if (++slowT >= 2) { trim++; store.set('trim', trim); slowT = 0; sight(); resize(); } } else slowT = 0;
    fT = fN = worst = drawMs = 0;
  }
}
addEventListener('resize', () => { resize(); if (mode !== 'play') showMenu(); });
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
let runnersIn; musicAfter(new Promise(r => { runnersIn = r; })); quality(HQ); title(); warm(); if (TV) wake();
if (document.fonts && document.fonts.load) document.fonts.load('900 40px "HH Round"', '×2').then(() => ART.faces.decode().catch(() => {})).then(() => { makeSigns(); paintBanner(); warm(); }).catch(() => {});
// the block runners load after the title is up: yours first, then everyone else's. ?look=code keeps the plain ones built in code; ?look=test times both kinds
const looks = LOOK !== 'blocks' ? Promise.resolve() : (async () => {
  const mine = seats.map(s => s.m), list = [...new Set([...mine, ...save.own, ...ART.RUNNERS.keys()])], got = coldRunners;
  const show = () => { const early = view.crit.some(c => c && !ART.isModel(c)); if (mode !== 'title' && !early) return; warmRunners(got.splice(0)); if (early) newViewCrit(); }; // somebody who started before they loaded gets them as soon as they're here
  await Promise.all(list.slice(0, mine.length).map(i => ART.loadModel(i).then(() => got.push(i)))); awaiting = false; show(); runnersIn();
  for (let k = mine.length; k < list.length; k += 3) await Promise.all(list.slice(k, k + 3).map(i => ART.loadModel(i).then(() => got.push(i))));
  show();
})().catch(e => { awaiting = false; console.warn('runner model', e); }); looks.then(runnersIn);
try { sessionStorage.removeItem('fh-retry'); } catch (e) {}
console.log('READY ' + Math.round(performance.now())); // milliseconds from opening the page to a title screen you can use
if (BOT) { while (seats.length < Math.min(MAX, +query.get('players') || 1)) newSeat(); looks.then(begin, begin); }
if (!STILL) requestAnimationFrame(frame);
if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.FH_SOLO) navigator.serviceWorker.register('sw.js').catch(() => {});
// test hooks (tools/fence-*.mjs)
window.fhDebug = { looks, pools, get view() { return view; }, sharpen(list) { smooth = list; sharpen(); return sharp; }, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, pools: Object.fromEntries(Object.entries(pools).map(([k, p]) => [k, p.list.length]).filter(e => e[1])) }), setYard(k) { for (const s of run.sections) if (s.choices && !s.passed) s.choices = [k, k, k]; }, get run() { return run; }, get mode() { return mode; }, get waiting() { return wait > 0; }, get holding() { return !!hold; }, get seats() { return seats; }, get bots() { return bots; }, save, begin, pause, back, act, key, newSeat, dropSeat, showMenu, title, quality, setBots(o) { bots = seats.map(s => new Bot(s.n, Object.assign({ seed: s.n + 1 }, o))); },
  advance(t, drawLast = true) { const n = Math.round(t * 60); for (let i = 0; i < n; i++) { const d = step(1 / 60); if (drawLast && (i > n - 25 || i % 6 === 0)) draw(i > n - 25 ? d : 0.1, i === n - 1); } hudAt = 0; if (mode === 'play') hud(1e9); },
  until(f, max = 90) { let i = 0; for (; i < max * 60 && !f(run); i++) { step(1 / 60); if (i % 6 === 0) draw(0.1, false); } return i / 60; }, // play on, not showing it, until something happens
  phones: { open: n => { fakes.add(n); phoneLink.open(n); }, say: phoneLink.heard, gone: n => { phoneLink.gone(n); fakes.delete(n); }, sent: n => sent.get(n) || [], set hook(f) { fakeHook = f; }, flush: () => { tellDue = true; tellAt = -1e9; flushPhones(performance.now()); } } };
if (LOOK === 'test') import('./looktest.js').then(m => m.default(window.fhDebug, ART));
