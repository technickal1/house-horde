// Everything Fire Truck Crew draws, for both versions: the street, the truck, the firefighters, water, fires and neighbors.
// The models are made in Blender (tools/fire-art), with light and shadow already in their textures, so a TV mostly just copies pixels.
// Nothing here blinks, pulses or shakes, ever.
import * as THREE from './three.module.min.js';
import { model } from './shapes.js';

export const GAP = 3.7, COLS = 5, FLOOR = 1.65, BASE = 2.05, colX = (c) => (c - (COLS - 1) / 2) * GAP, floorY = (f) => BASE + f * FLOOR;
const INK = 0x26304a, FLAMES = [0xffa01c, 0xffd548, 0xfff8dc], TIPS = [0xee7010, 0xff9a16, 0xffd65c], WAIT = 0xe4ddcc, PETS = [1, 4, 7, 9], FOLKS = 12, ROAD = -0.05, BRIGHT = 1.6, ART = { cast: './art/cast.webp', street1: './art/street1.webp', street2: './art/street2.webp', street3: './art/street3.webp' };
const wave = (t) => (t > 0 && t < 3.6 ? Math.sin((Math.PI * t) / 1.2) ** 2 : 0); // three slow waves, then still
const smooth = (now, want, k) => now + (want - now) * k, turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export function makeWorld({ canvas, TV, CALM, people }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 1, 220);
  // what stands still is lit in its texture; these two are for what turns: people, wheels, the hose. They match the light in tools/fire-art/bake.py
  scene.add(new THREE.HemisphereLight(0xcfe4ff, 0x9a958c, 2.5)); const sun = new THREE.DirectionalLight(0xfff0dc, 3.4); sun.position.set(-7, 13, 12); scene.add(sun);
  const C = new THREE.Color(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), K = new THREE.Vector3(), M = new THREE.Matrix4(), E = new THREE.Euler(), A = new THREE.Vector3(), B = new THREE.Vector3(), time = { value: 0 };
  const strong = new THREE.Color(BRIGHT, BRIGHT, BRIGHT), baked = (more = {}) => new THREE.MeshBasicMaterial({ vertexColors: true, color: strong, ...more }), lit = TV ? new THREE.MeshLambertMaterial({ vertexColors: true, color: strong }) : new THREE.MeshPhongMaterial({ vertexColors: true, color: strong, specular: 0x2a2a2a, shininess: 28 });
  const still = baked(), wall = baked({ color: new THREE.Color(1.44, 1.42, 1.4) }), casts = [lit, still];
  const kept = new Map(), shape = (name, paints, key = name) => { if (!kept.has(key)) kept.set(key, model(name, paints)); return kept.get(key); }, mesh = (geo, material = lit, parent = scene) => { const m = new THREE.Mesh(geo, material); parent.add(m); return m; };
  // textures: each is loaded once and handed over when it is ready; until the first ones are, the page shows its plain background
  const art = new Map(), load = (name) => { if (!art.has(name)) art.set(name, new Promise((done) => { const im = new Image(); im.onload = () => (im.decode ? im.decode().catch(() => 0) : Promise.resolve()).then(() => { const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = TV ? 1 : 4; if (TV) t.minFilter = THREE.LinearMipmapNearestFilter; t.needsUpdate = true; done(t); }); im.onerror = () => { art.delete(name); setTimeout(() => load(name).then(done), 1500); }; im.src = ART[name]; })); return art.get(name); };
  const wear = (m, t) => { const first = !m.map; m.map = t; if (first) m.needsUpdate = true; };
  canvas.style.visibility = 'hidden'; const castReady = load('cast').then((t) => casts.forEach((m) => wear(m, t)));
  const blur = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const spot = (stops) => blur(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [at, c] of stops) r.addColorStop(at, c); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });

  /** Many copies of one shape in a single draw: put() each frame, then done(). */
  function many(geo, material, most, order = 0) {
    const m = new THREE.InstancedMesh(geo, material, most); m.frustumCulled = false; m.renderOrder = order; scene.add(m); let n = 0;
    return { m, put(x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, color) { if (n >= most) return; m.setMatrixAt(n, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), K.set(sx, sy, sz))); if (color !== undefined) m.setColorAt(n, C.set(color)); n++; }, done() { m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } n = 0; } };
  }
  const plain = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more }), flat = (color, more = {}) => new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, ...more });

  // ---- the truck: cab at the right, the hose person on the back ----
  const truck = new THREE.Group(); scene.add(truck); mesh(shape('truck'), still, truck); const wheels = [-1.25, 1.2].map((x) => { const w = mesh(shape('wheel'), lit, truck); w.position.set(x, 0.33, 0.56); return w; });
  const NOZ = new THREE.Vector3(-1.35, 2.28, -0.1), gun = mesh(shape('nozzle'), lit, truck), cheer = mesh(shape('gunarm'), lit, truck); gun.position.copy(NOZ); cheer.position.set(-1.12, 1.92, 0.34);
  const under = mesh(new THREE.PlaneGeometry(5.6, 2.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: blur(224, 116, (g) => { g.shadowColor = 'rgba(22,28,52,.62)'; g.shadowBlur = 20; g.shadowOffsetX = 300; g.fillStyle = '#000'; g.beginPath(); g.roundRect(-300 + 30, 30, 168, 52, 14); g.fill(); }) }));

  // ---- friends on the truck: a neighbor's pet for every goal of crew stars, each one draw ----
  const SEATS = [[-0.62, 1.62, 0.25], [1.62, 1.84, 0.1], [0.02, 1.62, 0.3], [0.6, 1.66, 0.2]], riders = [];
  function rider(i) {
    const parts = [[model('folk' + PETS[i]), 0, 0, 0], [model('arm' + PETS[i]).rotateZ(-0.5), ...armUp(PETS[i])]], geo = new THREE.BufferGeometry(), all = { position: [], normal: [], uv: [], color: [] }, index = [];
    for (const [g, x, y, z] of parts) { g.translate(x, y, z); const from = all.position.length / 3; for (const v of g.index.array) index.push(v + from); for (const [name, to] of Object.entries(all)) { const a = g.attributes[name]; for (let n = 0; n < a.count; n++) for (let c = 0; c < a.itemSize; c++) to.push(a.getComponent(n, c)); } }
    for (const [name, a] of Object.entries(all)) geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(a), name === 'uv' ? 2 : 3)); geo.setIndex(index); const m = mesh(geo, lit, truck); m.position.set(...SEATS[i]); m.scale.setScalar(0.01); return m;
  }

  // ---- water: every hose's stream is part of one mesh ----
  const SEG = 16, SIDE = 8, HOSES = 9, PTS = (SEG + 1) * SIDE, streams = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: { time }, transparent: true,
    vertexShader: 'attribute float along; varying float a, e, s; void main() { a = along; e = normal.x; s = normal.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    // blue in the middle, bright at the rim, with soft pale streaks sliding along it
    fragmentShader: 'uniform float time; varying float a, e, s; void main() { float k = smoothstep(0.35, 1.0, sin(a * 13.0 - time * 5.0 + e * 5.0) * 0.5 + 0.5) * 0.42 + pow(abs(e), 3.0) * 0.45; gl_FragColor = vec4(mix(vec3(0.016, 0.25, 0.68), vec3(0.50, 0.83, 1.0), min(1.0, k + 0.12 + 0.1 * s)), 0.95); #include <colorspace_fragment>\n }'.replace('#include', '\n#include') })); streams.frustumCulled = false; scene.add(streams);
  { const idx = []; for (let h = 0; h < HOSES; h++) for (let i = 0; i < SEG; i++) for (let k = 0; k < SIDE; k++) { const a = h * PTS + i * SIDE + k, b = h * PTS + i * SIDE + ((k + 1) % SIDE); idx.push(a, a + SIDE, b, b, a + SIDE, b + SIDE); } streams.geometry.setIndex(idx); for (const k of ['position', 'normal']) streams.geometry.setAttribute(k, new THREE.BufferAttribute(new Float32Array(HOSES * PTS * 3), 3)); const along = new Float32Array(HOSES * PTS); for (let i = 0; i < along.length; i++) along[i] = Math.floor((i % PTS) / SIDE) / SEG; streams.geometry.setAttribute('along', new THREE.BufferAttribute(along, 1)); }
  const ball = (r, d = 1) => new THREE.IcosahedronGeometry(r, d), splash = many(ball(0.2, 2), plain(0xd2effc, { emissive: 0x4a7f9e, transparent: true, opacity: 0.88 }), HOSES * 7), steam = many(shape('steam'), plain(0xffffff, { emissive: 0x3c4046, transparent: true, opacity: 0.88 }), 8);
  let hoses = 0;
  /** One hose, from A to B, as an arc. flow 0 to 1; thick: 1 for the truck's. */
  function pour(flow, arc, thick) {
    if (flow <= 0.01 || hoses >= HOSES) return; const p = streams.geometry.attributes.position, n = streams.geometry.attributes.normal, base = hoses++ * PTS, ax = A.x, ay = A.y, az = A.z, dx = B.x - ax, dy = B.y - ay, dz = B.z - az;
    for (let i = 0; i <= SEG; i++) { const t = (i / SEG) * flow, r = (0.13 + t * 0.17) * thick, x = ax + dx * t, y = ay + dy * t + arc * 4 * t * (1 - t), z = az + dz * t; for (let k = 0; k < SIDE; k++) { const a = (k / SIDE) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), j = base + i * SIDE + k; p.setXYZ(j, x + c * r, y + s * r, z); n.setXYZ(j, c, s, 0.3); } }
    const splat = Math.max(0, (flow - 0.7) / 0.3) * thick; if (splat) for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, r = i % 2 ? 0.42 : 0.62; splash.put(B.x + Math.cos(a) * r, B.y + Math.sin(a) * r, B.z + 0.2, splat * (i % 2 ? 1.25 : 0.85)); }
  }

  // ---- fires: one shape of curling tongues, orange outside and pale in the middle, that bends slowly; no flicker ----
  const flameGeo = shape('flame'); { const { ink } = flameGeo.userData, p = flameGeo.attributes.position, c = flameGeo.attributes.color, b = new THREE.Color(); for (let i = 0; i < p.count; i++) { C.set(FLAMES[ink[i] - 1]).lerp(b.set(TIPS[ink[i] - 1]), Math.min(1, Math.max(0, p.getY(i) / 1.5))); c.setXYZ(i, C.r, C.g, C.b); } }
  const flameMat = new THREE.MeshBasicMaterial({ vertexColors: true }); flameMat.onBeforeCompile = (s) => { s.uniforms.time = time; s.vertexShader = 'uniform float time;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float who = instanceMatrix[3].x * 1.7 + instanceMatrix[3].y; transformed.x += sin(time * 1.5 - position.y * 1.9 + who + position.x) * 0.1 * position.y; transformed.y *= 1.0 + 0.05 * sin(time * 1.9 + who + position.x * 3.0);'); };
  const flames = many(flameGeo, flameMat, 20), glow = many(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: spot([[0, 'rgba(255,150,40,.62)'], [0.45, 'rgba(255,140,30,.3)'], [1, 'rgba(255,130,20,0)']]), transparent: true, depthWrite: false }), 20, 1);
  const dark = many(shape('room'), still, 24), shade = many(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: spot([[0, 'rgba(22,28,52,.66)'], [0.5, 'rgba(22,28,52,.42)'], [1, 'rgba(22,28,52,0)']]), transparent: true, depthWrite: false }), 12);
  // a few clouds, far off
  const clouds = many(shape('cloud'), baked(), 8); casts.push(clouds.m.material); let sky = []; // where they are, set by fit() so that some always show at the top of the screen
  // a drop: as many as a big fire needs hoses, filled for each hose on it. In the one-button version, one big blue drop is the ready sign.
  const drop = new THREE.Shape(); drop.moveTo(0, 0.5); drop.bezierCurveTo(0.2, 0.18, 0.34, 0.02, 0.34, -0.16); drop.absarc(0, -0.16, 0.34, 0, -Math.PI, true); drop.bezierCurveTo(-0.34, 0.02, -0.2, 0.18, 0, 0.5); const dropGeo = new THREE.ShapeGeometry(drop, 8);
  const drops = [[1.5, INK], [1.3, 0xffffff], [0.92, 0x0072b2]].map(([k, c], i) => ({ k, ...many(dropGeo, flat(c), 24, 8 + i) }));
  const ring = new THREE.Group(); for (const [a, b, c, z] of [[0.86, 1.06, INK, 0], [0.9, 1.02, 0xffffff, 0.01]]) { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 40), flat(c)); m.position.z = z; m.renderOrder = 6 + z; ring.add(m); } scene.add(ring);
  const badge = new THREE.Group(); [[1.5, INK], [1.36, 0xffffff], [1, 0x0072b2]].forEach(([k, c], i) => { const m = new THREE.Mesh(dropGeo, flat(c)); m.scale.setScalar(k); m.renderOrder = 12 + i; badge.add(m); }); scene.add(badge);

  // ---- neighbors: whole on the pavement, from the chest up at a window ----
  const armUp = (i) => (PETS.includes(i) ? [0.3, 0.42, 0.1] : [0.37, 0.92, 0.04]);
  function neighbor(i, whole) {
    const g = new THREE.Group(), cut = PETS.includes(i) ? 0.16 : 0.52, key = (whole ? 'all' : 'bust') + i;
    if (!kept.has(key)) { const geo = model('folk' + i); if (!whole) { const p = geo.attributes.position, a = geo.index.array, keep = []; for (let k = 0; k < a.length; k += 3) if ((p.getY(a[k]) + p.getY(a[k + 1]) + p.getY(a[k + 2])) / 3 > cut) keep.push(a[k], a[k + 1], a[k + 2]); geo.setIndex(keep); } kept.set(key, geo); }
    mesh(kept.get(key), lit, g); const arm = mesh(shape('arm' + i), lit, g); arm.position.set(...armUp(i)); g.userData = { arm, cut }; return g;
  }

  // ---- firefighters on foot ----
  const boots = many(shape('boot'), lit, 20), walkers = new Map(); let tagFont = 0;
  /** The mark over somebody's head: their pattern and the first letter of their name. */
  function tag(color, name) {
    const key = [color, name[0], tagFont].join(); if (kept.has(key)) return kept.get(key); const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#26304a'; g.beginPath(); g.roundRect(2, 2, 124, 124, 34); g.fill(); g.save(); g.beginPath(); g.roundRect(11, 11, 106, 106, 26); g.clip(); g.scale(1.8, 1.8); g.fillStyle = g.createPattern(people.tile(color), 'repeat'); g.fillRect(0, 0, 80, 80); g.restore();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 43, 0, 7); g.fill(); g.fillStyle = '#26304a'; g.font = '900 60px Grandstander, "Arial Rounded MT Bold", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const w = g.measureText(name[0].toUpperCase()); g.fillText(name[0].toUpperCase(), 64, 64 + (w.actualBoundingBoxAscent - w.actualBoundingBoxDescent) / 2);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.SpriteMaterial({ map: t, depthTest: false }); kept.set(key, m); return m;
  }
  const label = (parent, y) => { const s = new THREE.Sprite(); s.scale.setScalar(0.72); s.position.y = y; s.renderOrder = 20; s.visible = false; parent.add(s); return s; }, setTag = (s, who) => { s.visible = !!who; if (who) s.material = tag(who.color, who.name); };
  const truckTag = label(truck, 3.1); truckTag.position.x = -1.35;
  function walker(w, k, t, gone) {
    let g = walkers.get(w.id); if (!g || g.userData.color !== w.color) { if (g) g.removeFromParent(); g = new THREE.Group(); const paint = w.color < 0 ? WAIT : people.colors[w.color]; mesh(shape('crew', { paint, paint2: C.set(paint).multiplyScalar(0.6).getHex() }, 'crew' + w.color), lit, g); g.userData = { color: w.color, off: w.off, z: w.z, turn: 0, tag: label(g, 2.22), pace: 0 }; scene.add(g); walkers.set(w.id, g); }
    const u = g.userData; u.seen = t; const far = w.off - u.off, away = w.salute && Math.abs(far) > 0.05; u.off = w.salute ? u.off + Math.sign(far) * Math.min(Math.abs(far), 3.6 * gone) : smooth(u.off, w.off, k(3)); // lining up for the salute is a walk
     u.z = smooth(u.z, w.z, k(3)); const x = colX(w.x) + u.off, dx = w.hit ? colX(w.hit.c) - x : 0, aim = !away && (w.flow > 0 || w.hold || w.ready), want = away ? 1.35 * Math.sign(far) : w.glad ? 0 : w.salute ? (Math.PI / 2 - 0.25) * w.salute : aim ? Math.PI - Math.atan2(dx, u.z) : w.moving ? 1.1 * w.face : 0.3 * w.face;
    u.turn = turnTo(u.turn, want, k(12)); u.pace = smooth(u.pace, w.moving || away ? 1 : 0, k(8)); const beat = t * 7.5, hop = CALM ? 0 : Math.abs(Math.sin(beat)) * 0.05 * u.pace; g.position.set(x, ROAD + hop, u.z); g.rotation.y = u.turn; setTag(u.tag, w.color < 0 ? null : w); if (u.tag.visible) u.tag.material.opacity = 1 - 0.72 * u.pace; // dark tags passing over the pale pavement would flicker
     u.tag.position.y = w.high ? 2.8 : 2.22;
    const c = Math.cos(u.turn), s = Math.sin(u.turn); for (const side of [1, -1]) boots.put(x + side * 0.15 * c, ROAD + 0.5 + hop, u.z - side * 0.15 * s, 1, 1, 1, Math.sin(beat) * 0.55 * side * u.pace, u.turn, 0); shade.put(x + 0.14, ROAD + 0.02, u.z - 0.14, 0.66, 1, 0.52);
    u.flow = smooth(u.flow || 0, w.flow > 0 && Math.cos(u.turn - want) > 0.9 ? w.flow : 0, k(14)); if (u.flow > 0.02 && aim) { A.set(x + s * 0.86, 0.84 + ROAD, u.z + c * 0.86); if (w.salute) { B.set(w.salute * 2.7, ROAD + 0.15, u.z + 0.5); pour(u.flow, 4.3, 0.72); return; } if (w.hit) B.set(colX(w.hit.c) + (w.nth || 0) * 0.3, floorY(w.hit.f) - 0.12, 0.4); else B.set(colX(Math.round(w.x)), floorY(0), 0.3); pour(u.flow, 1.7, 0.72); }
  }

  // ---- the street ----
  let street = null, faces = new Map(), beds = new Map(), crowd = [], top = 5, asked = '', skyColor = 0xffffff;
  const free = (g) => { g.removeFromParent(); };
  function setStreet({ floors, sky, grass, walls }) {
    if (street) { street.geometry.dispose(); free(street); } for (const f of faces.values()) free(f); for (const b of beds.values()) free(b.m); crowd.forEach(free); for (const w of walkers.values()) free(w); faces = new Map(); beds = new Map(); crowd = []; walkers.clear(); seen.clear();
    skyColor = sky; top = 1.23 + floors * FLOOR + 1.5; scene.background?.dispose?.(); const day = '#' + C.set(0x5fb2ee).lerp(new THREE.Color(sky), 0.35).getHexString(), low = '#' + C.set(sky).lerp(new THREE.Color(0xffffff), 0.45).getHexString(); scene.background = blur(4, 256, (g) => { const r = g.createLinearGradient(0, 0, 0, 96); r.addColorStop(0, day); r.addColorStop(1, low); g.fillStyle = r; g.fillRect(0, 0, 4, 256); });
    const name = (asked = 'street' + floors), paints = { grass: C.set(grass).offsetHSL(0, 0, -0.08).getHex(), far: C.set(grass).lerp(new THREE.Color(0x5f93b5), 0.62).getHex() }; walls.forEach((w, i) => { paints['wall' + i] = C.set(w).offsetHSL(0, 0.1, -0.06).getHex(); });
    street = mesh(model(name, paints), wall); street.visible = false; const mine = street;
    Promise.all([load(name), castReady]).then(([t]) => { if (name !== asked || mine !== street) return; if (wall.map && wall.map !== t) wall.map.dispose(); wear(wall, t); street.visible = true; canvas.style.visibility = ''; for (const k of ['street1', 'street2', 'street3']) load(k); });
  }
  /** A spray with no fire under it waters the window box: flowers grow, and grow bigger next time. */
  function bloom(c, f) { const k = c + ',' + f, was = beds.get(k); if (was) { was.size = Math.min(1.25, was.size + 0.15); return; } const m = mesh(shape('planter'), still); m.position.set(colX(c), floorY(f) - 0.66, 0.5); m.scale.setScalar(0.01); beds.set(k, { m, size: 0.95, now: 0.01 }); }
  /** A street is clear: neighbors who were helped come out onto the pavement, nearest the truck first, clear of it and the mailbox. */
  function gather(from, x0, t, most) { const spots = []; for (let x = -8.4; x < 8.5; x += 1.4) if ((x < x0 - 2.5 || x > x0 + 2.4) && Math.abs(x - GAP * 1.5) > 0.6) spots.push(x); crowd = spots.sort((a, b) => Math.abs(a - x0) - Math.abs(b - x0)).slice(0, most).map((x, k) => { const g = neighbor((from + k) % FOLKS, true); g.position.set(x, 0.05, 1.45); g.scale.setScalar(0.01); g.userData.t = t + 0.5 + k * 0.15; scene.add(g); return g; }); }

  // ---- one frame ----
  const seen = new Map(), puffs = []; let was = 0;
  /** v: { t, truck: { x, flow, from, to: [x, y], z, cheer, tag }, fires: [{ id, c, f, size, drops, full, who }], folk: [{ id, who, c, f, since }], walkers, ring: [x, y, 0..1], badge: [x, y, on] } */
  function draw(v) {
    const { t } = v; time.value = CALM ? 0 : t % 1000; const gone = Math.max(0, t - was), k = (r) => 1 - Math.exp(-r * gone); was = t; hoses = 0;
    // truck and its hose
    const T = v.truck; for (const w of wheels) w.rotation.z = -T.x / 0.35; truck.position.set(T.x, ROAD + 0.05, T.z); under.position.set(T.x + 0.12, ROAD + 0.015, T.z - 0.12); A.copy(NOZ).add(truck.position); B.set(T.to[0], T.to[1], 0.35); const arc = 1.15; P.copy(B).sub(A); P.y += arc * 4; gun.lookAt(K.copy(A).add(P)); A.addScaledVector(P.normalize(), 0.66); pour(T.flow, arc, 1);
    while (riders.length < Math.min(SEATS.length, T.friends || 0)) riders.push(rider(riders.length)); for (const m of riders) m.scale.setScalar(smooth(m.scale.x, 0.8, k(2.5)));
    cheer.rotation.z = -2.7 + 2.5 * (T.cheer ? wave(t - T.cheer) : 0); setTag(truckTag, T.tag);
    for (const w of v.walkers || []) walker(w, k, t, gone); for (const [id, g] of walkers) if (g.userData.seen !== t) { free(g); walkers.delete(id); }
    // fires, their dark windows, and the drops beside big ones
    for (const f of v.fires) {
      let s = seen.get(f.id); if (!s) seen.set(f.id, (s = { size: f.size > 0 && !f.fresh ? f.size : 0 })); s.size = smooth(s.size, f.size, k(6)); const x = colX(f.c), y = floorY(f.f); dark.put(x, y, 0.16, 1);
      if (s.size > 0.02) { flames.put(x, y - 0.6 * Math.min(1, s.size), 0.42, s.size); glow.put(x, y + 0.35 * s.size, 0.3, 3.3 * s.size); }
      if (f.drops > 1 && f.size > 0) for (let i = 0; i < f.drops; i++) for (const [n, d] of drops.entries()) if (n < 2 || i < f.full) d.put(x + (i - (f.drops - 1) / 2) * 0.66, y - 0.4, 1.3 + n * 0.01, d.k * 0.62);
    }
    // neighbors at their windows
    for (const p of v.folk) { let g = faces.get(p.id); if (!g) { g = neighbor(p.who % FOLKS); scene.add(g); faces.set(p.id, g); } const age = t - p.since, out = p.until ? Math.max(0, Math.min(1, (p.until - t) * 2)) : 1, s = Math.max(0.01, (0.5 + 0.55 * Math.min(1, Math.max(0, age * 1.5))) * out); g.visible = age > 0 && out > 0; g.userData.seen = t; dark.put(colX(p.c), floorY(p.f), 0.16, 1); g.scale.setScalar(s); g.position.set(colX(p.c), floorY(p.f) - 0.6 - g.userData.cut * s, 0.4); g.userData.arm.rotation.z = -0.5 + 0.9 * Math.max(wave(age - 0.5), p.again ? wave(t - p.again) : 0); }
    for (const [id, g] of faces) if (g.userData.seen !== t) { free(g); faces.delete(id); }
    crowd.forEach((g) => { const age = t - g.userData.t, s = Math.min(1, Math.max(0, age * 1.5)); g.scale.setScalar(Math.max(0.01, s)); g.userData.arm.rotation.z = -0.5 + 0.9 * wave(age - 0.7); });
    for (const b of beds.values()) { b.now = smooth(b.now, b.size, k(2.4)); b.m.scale.setScalar(b.now); }
    // steam where a fire went out
    for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i], age = (t - p.t) / 1.8; if (age >= 1 || age < 0) { puffs.splice(i, 1); continue; } const s = Math.min(1, age * 5) * Math.min(1, (1 - age) * 1.6) * (0.7 + 0.6 * age), y = floorY(p.f) + 0.1 + age * 1.1; steam.put(colX(p.c), y + 0.1, 1.1, s * 1.15); }
    sky.forEach(([x, y, r], i) => clouds.put(x + (CALM ? 0 : Math.sin(t * 0.02 + i) * 0.8), y, -52, r));
    const R = v.ring, G = v.badge; for (const [g, on, r] of [[ring, R ? R[2] : 0, 6], [badge, G ? G[2] : 0, 6]]) { const o = (g.userData.o = smooth(g.userData.o || 0, on, k(r))); g.visible = o > 0.02; for (const m of g.children) m.material.opacity = o; } if (R) ring.position.set(R[0], R[1] + 0.05, 0.95); if (G) badge.position.set(G[0] + 1.02, G[1] + 0.72, 1);
    for (const m of [splash, steam, dark, shade, boots, flames, glow, clouds, ...drops]) m.done(); streams.visible = hoses > 0; streams.geometry.setDrawRange(0, hoses * SEG * SIDE * 6); if (hoses) for (const a of ['position', 'normal']) streams.geometry.attributes[a].needsUpdate = true;
    renderer.render(scene, cam);
  }
  const puff = (c, f, t) => puffs.push({ c, f, t });
  /** Fit the whole street, roofs to road, into the part of the screen that the buttons and the top row leave free. low and high are in pixels. */
  function fit(low, high, front) {
    const w = innerWidth, h = innerHeight, room = Math.max(120, low - 6), over = high / room; renderer.setPixelRatio(TV ? 1 : Math.min(2, devicePixelRatio)); renderer.setSize(w, h, false); cam.aspect = w / room; cam.clearViewOffset();
    const side = (COLS * GAP) / 2 + 0.3, pts = [[-side, 0, 0.2], [side, top - 1.4, 0], [-side - 0.6, 0, front], [side + 0.3, 0, front], [0, top, -1.2]]; let look = 2;
    for (let d = 14; d < 130; d *= 1.03) {
      let lo, hi, wide; for (let i = 0; i < 6; i++) { cam.position.set(0, look + d * 0.36, d * 0.93); cam.lookAt(0, look, 0.8); cam.updateMatrixWorld(); lo = 9; hi = -9; wide = 0; for (const q of pts) { P.set(...q).project(cam); lo = Math.min(lo, P.y); hi = Math.max(hi, P.y); wide = Math.max(wide, Math.abs(P.x)); } look += ((lo + hi) / 2 + over) * d * 0.23; }
      if (wide < 0.98 && hi - lo < 2 - 2 * over - 0.03) break;
    }
    cam.setViewOffset(w, room, 0, 0, w, h);
    cam.updateMatrixWorld(); sky = [[-0.8, 0.8, 1.1], [-0.3, 0.955, 0.8], [0.12, 0.88, 1], [0.44, 0.965, 0.7], [0.85, 0.78, 1]].map(([u, v, r]) => { P.set(u, v, 0.5).unproject(cam).sub(cam.position); const k = (-52 - cam.position.z) / P.z; return [cam.position.x + P.x * k, cam.position.y + P.y * k, r * Math.min(1.1, Math.max(0.7, cam.aspect * 0.62))]; });
  }
  return { setStreet, bloom, hasBed: (c, f) => beds.has(c + ',' + f), gather, puff, draw, fit, sky: () => '#' + C.set(skyColor).getHexString(), info: renderer.info, shown: () => !!street?.visible, fonts() { tagFont++; } };
}
