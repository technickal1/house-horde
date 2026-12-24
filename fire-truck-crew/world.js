// Everything Fire Truck Crew draws, for both versions: the street, the truck, the firefighters, water, fires and neighbors.
// The models are made in Blockbench and Blender (tools/3d/fire.js). Things that come in numbers share one mesh, to keep a TV fast.
// Nothing here blinks, pulses or shakes, ever.
import * as THREE from './three.module.min.js';
import { join } from './shapes.js';

export const GAP = 3.7, COLS = 5, FLOOR = 1.65, BASE = 2.05, colX = (c) => (c - (COLS - 1) / 2) * GAP, floorY = (f) => BASE + f * FLOOR;
const INK = 0x26304a, FLAMES = [0xe69f00, 0xffe08a], WATER = 0x2f93d6, WAIT = 0xe4ddcc, PETS = [1, 4, 7, 9], FOLKS = 12, ROAD = -0.05, SHUTTERS = [0x5a7d9a, 0x5f8f78, 0x7a7494, 0x54707a, 0x6b7466];
const wave = (t) => (t > 0 && t < 3.6 ? Math.sin((Math.PI * t) / 1.2) ** 2 : 0); // three slow waves, then still
const smooth = (now, want, k) => now + (want - now) * k, turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export function makeWorld({ canvas, TV, CALM, people }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 1, 120);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = TV ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; // the houses' shadows are drawn once a street; what moves has a plain round shadow
  scene.add(new THREE.HemisphereLight(0xf2f8ff, 0x8b8a78, 1.8)); const sun = new THREE.DirectionalLight(0xfff1d9, 1.8); sun.position.set(-7, 15, 13); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0008; Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 14, bottom: -12, near: 1, far: 50 }); scene.add(sun);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), C = new THREE.Color(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), K = new THREE.Vector3(), M = new THREE.Matrix4(), E = new THREE.Euler(), A = new THREE.Vector3(), B = new THREE.Vector3();
  const kept = new Map(), shape = (key, list) => { if (!kept.has(key)) kept.set(key, join(list)); return kept.get(key); }, mesh = (geo, parent = scene) => { const m = new THREE.Mesh(geo, mat); parent.add(m); return m; };

  /** Many copies of one shape in a single draw: put() each frame, then done(). */
  function many(geo, material, most, order = 0) {
    const m = new THREE.InstancedMesh(geo, material, most); m.frustumCulled = false; m.renderOrder = order; scene.add(m); let n = 0;
    return { m, put(x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, color) { if (n >= most) return; m.setMatrixAt(n, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), K.set(sx, sy, sz))); if (color !== undefined) m.setColorAt(n, C.set(color)); n++; }, done() { m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } n = 0; } };
  }
  const plain = (color, more = {}) => new THREE.MeshLambertMaterial({ color, ...more }), flat = (color, more = {}) => new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, ...more });

  // ---- the truck: cab at the right, the hose person on the back ----
  const truck = new THREE.Group(), body = join([{ is: 'truck' }, { is: 'gunner' }]); scene.add(truck); mesh(body, truck);
  { const wheels = []; for (const x of [-1.25, 1.2]) for (const [r, d, c] of [[0.33, 1.44, 0x2a2e3a], [0.16, 1.5, 0x4b5160]]) { const g = new THREE.CylinderGeometry(r, r, d, 26).rotateX(Math.PI / 2).translate(x, 0.33, 0).toNonIndexed(), n = g.attributes.position.count, col = new Float32Array(n * 3); C.set(c); for (let i = 0; i < n; i++) C.toArray(col, i * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); wheels.push(g); }
    const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const all = wheels.map((w) => w.attributes[k].array), out = new Float32Array(all.reduce((s, a) => s + a.length, 0)); let at = 0; for (const a of all) { out.set(a, at); at += a.length; } g.setAttribute(k, new THREE.BufferAttribute(out, 3)); } mesh(g, truck); }
  const NOZ = new THREE.Vector3(-1.35, 2.28, -0.1), gun = mesh(join([{ is: 'nozzle' }]), truck), cheer = mesh(join([{ is: 'gunarm' }]), truck); gun.position.copy(NOZ); cheer.position.set(-1.12, 1.86, 0.36);

  // ---- water: every hose's stream is part of one mesh ----
  const SEG = 16, SIDE = 6, HOSES = 9, PTS = (SEG + 1) * SIDE, streams = new THREE.Mesh(new THREE.BufferGeometry(), plain(WATER, { emissive: 0x0f4f80 })); streams.frustumCulled = false; scene.add(streams);
  { const idx = []; for (let h = 0; h < HOSES; h++) for (let i = 0; i < SEG; i++) for (let k = 0; k < SIDE; k++) { const a = h * PTS + i * SIDE + k, b = h * PTS + i * SIDE + ((k + 1) % SIDE); idx.push(a, a + SIDE, b, b, a + SIDE, b + SIDE); } streams.geometry.setIndex(idx); for (const k of ['position', 'normal']) streams.geometry.setAttribute(k, new THREE.BufferAttribute(new Float32Array(HOSES * PTS * 3), 3)); }
  const ball = (r, d = 1) => new THREE.IcosahedronGeometry(r, d), beads = many(ball(0.15), plain(0x6fb8e6), HOSES * 4), splash = many(ball(0.2), plain(0x9fd4f2), HOSES * 7), steam = many(ball(0.46, 2), plain(0xffffff, { emissive: 0x999999, transparent: true, opacity: 0.75, depthWrite: false }), 24);
  let hoses = 0;
  /** One hose, from A to B, as an arc. flow 0 to 1; seen = how long it has run, for the beads that slide along it. */
  function pour(flow, seen, arc, thick) {
    if (flow <= 0.01 || hoses >= HOSES) return; const p = streams.geometry.attributes.position, n = streams.geometry.attributes.normal, base = hoses++ * PTS, ax = A.x, ay = A.y, az = A.z, dx = B.x - ax, dy = B.y - ay, dz = B.z - az;
    for (let i = 0; i <= SEG; i++) { const t = (i / SEG) * flow, r = (0.13 + t * 0.17) * thick, x = ax + dx * t, y = ay + dy * t + arc * 4 * t * (1 - t), z = az + dz * t; for (let k = 0; k < SIDE; k++) { const a = (k / SIDE) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), j = base + i * SIDE + k; p.setXYZ(j, x + c * r, y + s * r, z); n.setXYZ(j, c, s, 0.3); } }
    if (!CALM) for (let i = 0; i < 4; i++) { const t = (i / 4 + seen * 0.3) % 1; if (t < flow) beads.put(ax + dx * t, ay + dy * t + arc * 4 * t * (1 - t) + 0.05, az + dz * t + 0.16, thick * flow * Math.min(1, t * 6, (1 - t) * 6)); }
    const splat = Math.max(0, (flow - 0.7) / 0.3) * thick; if (splat) for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, r = i % 2 ? 0.42 : 0.62; splash.put(B.x + Math.cos(a) * r, B.y + Math.sin(a) * r, B.z + 0.2, splat * (i % 2 ? 1.25 : 0.85)); }
  }

  // ---- fires: three big soft tongues each, swaying slowly; no flicker ----
  const tongue = new THREE.SphereGeometry(0.5, 12, 10); { const p = tongue.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 0.5, k = 1 - Math.max(0, y - 0.35) ** 1.3 * 1.5; p.setXYZ(i, p.getX(i) * Math.max(0.05, k), y, p.getZ(i) * Math.max(0.05, k)); } tongue.computeVertexNormals(); }
  const flames = FLAMES.map((c) => many(tongue, plain(c, { emissive: c, emissiveIntensity: 0.45 }), 60)), TONGUES = [[0, 0.95, 1.7, 0], [-0.5, 0.6, 1.05, 0.06], [0.5, 0.6, 1.2, 0.06]];
  const dark = many(new THREE.BoxGeometry(1.3, 1.04, 0.02), plain(0x33405a), 16), shade = many(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1c2233, transparent: true, opacity: 0.28, depthWrite: false }), 12);
  // a drop: as many as a big fire needs hoses, filled for each hose on it. In the one-button version, one big blue drop is the ready sign.
  const drop = new THREE.Shape(); drop.moveTo(0, 0.5); drop.bezierCurveTo(0.2, 0.18, 0.34, 0.02, 0.34, -0.16); drop.absarc(0, -0.16, 0.34, 0, -Math.PI, true); drop.bezierCurveTo(-0.34, 0.02, -0.2, 0.18, 0, 0.5); const dropGeo = new THREE.ShapeGeometry(drop, 8);
  const drops = [[1.5, INK], [1.3, 0xffffff], [0.92, 0x0072b2]].map(([k, c], i) => ({ k, ...many(dropGeo, flat(c, { transparent: false }), 24, 8 + i) }));
  const ring = new THREE.Group(); for (const [a, b, c, z] of [[0.86, 1.06, INK, 0], [0.9, 1.02, 0xffffff, 0.01]]) { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 40), flat(c)); m.position.z = z; m.renderOrder = 6 + z; ring.add(m); } scene.add(ring);
  const badge = new THREE.Group(); [[1.5, INK], [1.36, 0xffffff], [1, 0x0072b2]].forEach(([k, c], i) => { const m = new THREE.Mesh(dropGeo, flat(c)); m.scale.setScalar(k); m.renderOrder = 12 + i; badge.add(m); }); scene.add(badge);

  // ---- neighbors: whole on the pavement, from the chest up at a window ----
  const armUp = (i) => (PETS.includes(i) ? [0.3, 0.42, 0.1] : [0.37, 0.92, 0.04]);
  function neighbor(i, whole) {
    const g = new THREE.Group(), cut = PETS.includes(i) ? 0.16 : 0.52, key = (whole ? 'all' : 'bust') + i;
    if (!kept.has(key)) { const geo = join([{ is: 'folk' + i }]); if (!whole) { const p = geo.attributes.position, a = geo.index.array, keep = []; for (let k = 0; k < a.length; k += 3) if ((p.getY(a[k]) + p.getY(a[k + 1]) + p.getY(a[k + 2])) / 3 > cut) keep.push(a[k], a[k + 1], a[k + 2]); geo.setIndex(keep); } kept.set(key, geo); }
    mesh(kept.get(key), g); const arm = mesh(shape('arm' + i, [{ is: 'arm' + i }]), g); arm.position.set(...armUp(i)); g.userData = { arm, cut }; return g;
  }

  // ---- firefighters on foot ----
  const boots = many(join([{ is: 'boot' }]), mat, 20), walkers = new Map(); let tagFont = 0;
  /** The mark over somebody's head: their pattern and the first letter of their name. */
  function tag(color, name) {
    const key = [color, name[0], tagFont].join(); if (kept.has(key)) return kept.get(key); const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#26304a'; g.beginPath(); g.roundRect(2, 2, 124, 124, 34); g.fill(); g.save(); g.beginPath(); g.roundRect(11, 11, 106, 106, 26); g.clip(); g.scale(1.8, 1.8); g.fillStyle = g.createPattern(people.tile(color), 'repeat'); g.fillRect(0, 0, 80, 80); g.restore();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 37, 0, 7); g.fill(); g.fillStyle = '#26304a'; g.font = '900 60px Grandstander, "Arial Rounded MT Bold", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const w = g.measureText(name[0].toUpperCase()); g.fillText(name[0].toUpperCase(), 64, 64 + (w.actualBoundingBoxAscent - w.actualBoundingBoxDescent) / 2);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.SpriteMaterial({ map: t, depthTest: false }); kept.set(key, m); return m;
  }
  const label = (parent, y) => { const s = new THREE.Sprite(); s.scale.setScalar(0.72); s.position.y = y; s.renderOrder = 20; s.visible = false; parent.add(s); return s; }, setTag = (s, who) => { s.visible = !!who; if (who) s.material = tag(who.color, who.name); };
  const truckTag = label(truck, 3.1); truckTag.position.x = -1.35;
  function walker(w, k, t) {
    let g = walkers.get(w.id); if (!g || g.userData.color !== w.color) { if (g) g.removeFromParent(); g = new THREE.Group(); mesh(shape('crew' + w.color, [{ is: 'crew', paint: w.color < 0 ? WAIT : people.colors[w.color] }]), g); g.userData = { color: w.color, off: w.off, z: w.z, turn: 0, tag: label(g, 2.22), pace: 0 }; scene.add(g); walkers.set(w.id, g); }
    const u = g.userData; u.seen = t; u.off = smooth(u.off, w.off, k(3)); u.z = smooth(u.z, w.z, k(3)); const x = colX(w.x) + u.off, dx = w.hit ? colX(w.hit.c) - x : 0, aim = w.flow > 0 || w.hold || w.ready, want = w.glad ? 0 : aim ? Math.PI - Math.atan2(dx, u.z) : w.moving ? (Math.PI / 2) * w.face : 0.3 * w.face;
    u.turn = turnTo(u.turn, want, k(12)); u.pace = smooth(u.pace, w.moving ? 1 : 0, k(8)); const beat = t * 7.5, hop = CALM ? 0 : Math.abs(Math.sin(beat)) * 0.05 * u.pace; g.position.set(x, ROAD + hop, u.z); g.rotation.y = u.turn; setTag(u.tag, w.color < 0 ? null : w); u.tag.position.y = w.high ? 2.8 : 2.22;
    const c = Math.cos(u.turn), s = Math.sin(u.turn); for (const side of [1, -1]) boots.put(x + side * 0.15 * c, ROAD + 0.5 + hop, u.z - side * 0.15 * s, 1, 1, 1, Math.sin(beat) * 0.55 * side * u.pace, u.turn, 0); shade.put(x, ROAD + 0.02, u.z, 0.42, 1, 0.34);
    u.flow = smooth(u.flow || 0, w.flow > 0 && Math.cos(u.turn - want) > 0.9 ? w.flow : 0, k(14)); if (u.flow > 0.02 && aim) { A.set(x + s * 0.86, 0.84 + ROAD, u.z + c * 0.86); if (w.hit) B.set(colX(w.hit.c) + (w.nth || 0) * 0.3, floorY(w.hit.f) - 0.12, 0.4); else B.set(colX(Math.round(w.x)), floorY(0), 0.3); pour(u.flow, t, 1.7, 0.72); }
  }

  // ---- the street ----
  let street = null, faces = new Map(), beds = new Map(), crowd = [], top = 5, blooms = 0;
  const free = (g) => { g.removeFromParent(); };
  function setStreet({ floors, sky, grass, walls }) {
    if (street) { street.geometry.dispose(); free(street); } for (const f of faces.values()) free(f); for (const b of beds.values()) free(b.m); crowd.forEach(free); for (const w of walkers.values()) free(w); faces = new Map(); beds = new Map(); crowd = []; walkers.clear(); seen.clear();
    scene.background = new THREE.Color(sky); top = 1.23 + floors * FLOOR + 1.5;
    const b = [[90, 0.3, 26, 0, -0.16, -12.6, grass], [90, 0.3, 1.9, 0, -0.1, 1.2, 0xe3dccb], [90, 0.32, 0.16, 0, -0.1, 2.2, 0xbdb39c], [90, 0.3, 4.3, 0, -0.2, 4.4, 0x747986], [90, 0.32, 0.16, 0, -0.1, 6.6, 0xbdb39c], [90, 0.3, 60, 0, -0.12, 36.6, grass]];
    for (let x = -40; x < 40; x += 2.6) b.push([1.2, 0.02, 0.12, x, -0.045, 4.5, 0x9a9fa9]);
    for (let i = 0; i < 9; i++) { const x = 11.6 + i * 2.7; b.push({ is: i % 3 === 1 ? 'tall' : 'tree', x: -x, z: -0.6 - (i % 3), turn: i, size: 1 + (i % 2) * 0.3 }, { is: i % 3 === 2 ? 'tall' : 'tree', x, z: -0.8 - ((i + 1) % 3), turn: i * 2, size: 1.2 - (i % 2) * 0.2 }); }
    for (let c = 0; c < COLS; c++) {
      const x = colX(c), paint = walls[c], shut = SHUTTERS[(c + floors) % SHUTTERS.length]; b.push({ is: 'ground', x, paint }, { is: ['roofa', 'roofb', 'roofc'][(c + floors) % 3], x, y: 1.23 + floors * FLOOR, paint }, { is: c % 2 ? 'planter' : 'bush', x: x + 0.75, y: 0.05, z: 0.5 });
      for (let f = 0; f < floors; f++) b.push({ is: 'floor', x, y: 1.23 + f * FLOOR, paint }, { is: 'window', x, y: floorY(f), paint: shut });
    }
    b.push({ is: 'lamp', x: colX(0) - GAP / 2 - 0.4, y: 0.05, z: 1.6 }, { is: 'lamp', x: colX(4) + GAP / 2 + 0.4, y: 0.05, z: 1.6 }, { is: 'hydrant', x: colX(1) + GAP / 2, y: 0.05, z: 1.7 }, { is: 'mailbox', x: colX(3) + GAP / 2, y: 0.05, z: 1.5 });
    street = mesh(join(b)); street.castShadow = street.receiveShadow = true; renderer.shadowMap.needsUpdate = true;
  }
  /** A spray with no fire under it waters the window box: flowers grow, and grow bigger next time. */
  function bloom(c, f) { const k = c + ',' + f, was = beds.get(k); if (was) { was.size = Math.min(1.25, was.size + 0.15); return; } const m = mesh(shape('planter', [{ is: 'planter' }])); m.position.set(colX(c), floorY(f) - 0.66, 0.5); m.scale.setScalar(0.01); beds.set(k, { m, size: 0.95, now: 0.01 }); }
  /** The ending: neighbors who were helped come out and stand along the pavement, clear of the truck. */
  function gather(from, x0, t) { const spots = []; for (let x = -8.4; x < 8.5; x += 1.4) if (x < x0 - 2.5 || x > x0 + 2.4) spots.push(x); crowd = spots.slice(0, FOLKS).map((x, k) => { const g = neighbor((from + k) % FOLKS, true); g.position.set(x, 0.05, 1.45); g.scale.setScalar(0.01); g.userData.t = t + 0.5 + k * 0.15; scene.add(g); return g; }); }

  // ---- one frame ----
  const seen = new Map(), puffs = []; let was = 0;
  /** v: { t, truck: { x, flow, from, to: [x, y], z, cheer, tag }, fires: [{ id, c, f, size, drops, full, who }], folk: [{ id, who, c, f, since }], walkers, ring: [x, y, 0..1], badge: [x, y, on] } */
  function draw(v) {
    const { t } = v, gone = Math.max(0, t - was), k = (r) => 1 - Math.exp(-r * gone); was = t; hoses = 0;
    // truck and its hose
    const T = v.truck; truck.position.set(T.x, ROAD + 0.05, T.z); A.copy(NOZ).add(truck.position); B.set(T.to[0], T.to[1], 0.35); const arc = 1.15; P.copy(B).sub(A); P.y += arc * 4; gun.lookAt(K.copy(A).add(P)); A.addScaledVector(P.normalize(), 0.66); pour(T.flow, T.seen, arc, 1);
    cheer.rotation.z = -2.7 + 2.5 * (T.cheer ? wave(t - T.cheer) : 0); setTag(truckTag, T.tag); shade.put(T.x + 0.02, ROAD + 0.015, T.z, 2.25, 1, 0.92);
    for (const w of v.walkers || []) walker(w, k, t); for (const [id, g] of walkers) if (g.userData.seen !== t) { free(g); walkers.delete(id); }
    // fires, their dark windows, and the drops beside big ones
    for (const f of v.fires) {
      let s = seen.get(f.id); if (!s) seen.set(f.id, (s = { size: f.size > 0 && !f.fresh ? f.size : 0 })); s.size = smooth(s.size, f.size, k(6)); const x = colX(f.c), y = floorY(f.f); dark.put(x, y, 0.158, 1);
      if (s.size > 0.02) TONGUES.forEach(([dx, w, h, dz], i) => { const lean = CALM ? 0 : Math.sin(t * 1.7 + i * 2 + f.id) * 0.09, tall = CALM ? 1 : 1 + Math.sin(t * 2.1 + i * 1.6 + f.id) * 0.06; for (const [q, c, front] of [[1, 0, 0], [0.58, 1, w * 0.32]]) flames[c].put(x + dx * s.size, y - 0.62 * Math.min(1, s.size), 0.42 + (dz + front) * s.size, w * q * s.size, h * q * tall * s.size, w * q * 0.7 * s.size, 0, 0, lean); });
      if (f.drops > 1 && f.size > 0) for (let i = 0; i < f.drops; i++) for (const [n, d] of drops.entries()) if (n < 2 || i < f.full) d.put(x + (i - (f.drops - 1) / 2) * 0.66, y - 0.4, 1.3 + n * 0.01, d.k * 0.62);
    }
    // neighbors at their windows
    for (const p of v.folk) { let g = faces.get(p.id); if (!g) { g = neighbor(p.who % FOLKS); scene.add(g); faces.set(p.id, g); } const age = t - p.since, out = p.until ? Math.max(0, Math.min(1, (p.until - t) * 2)) : 1, s = Math.max(0.01, (0.5 + 0.55 * Math.min(1, Math.max(0, age * 1.5))) * out); g.visible = age > 0 && out > 0; g.userData.seen = t; dark.put(colX(p.c), floorY(p.f), 0.158, 1); g.scale.setScalar(s); g.position.set(colX(p.c), floorY(p.f) - 0.6 - g.userData.cut * s, 0.4); g.userData.arm.rotation.z = -0.5 + 0.9 * Math.max(wave(age - 0.5), p.again ? wave(t - p.again) : 0); }
    for (const [id, g] of faces) if (g.userData.seen !== t) { free(g); faces.delete(id); }
    crowd.forEach((g) => { const age = t - g.userData.t, s = Math.min(1, Math.max(0, age * 1.5)); g.scale.setScalar(Math.max(0.01, s)); g.userData.arm.rotation.z = -0.5 + 0.9 * wave(age - 0.7); });
    for (const b of beds.values()) { b.now = smooth(b.now, b.size, k(2.4)); b.m.scale.setScalar(b.now); }
    // steam where a fire went out
    for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i], age = (t - p.t) / 1.8; if (age >= 1 || age < 0) { puffs.splice(i, 1); continue; } const s = Math.min(1, age * 5) * Math.min(1, (1 - age) * 1.6) * (0.7 + 0.6 * age), y = floorY(p.f) + 0.1 + age * 1.1; for (const [dx, dy, r] of [[-0.42, 0, 0.9], [0.4, 0.1, 1], [0, 0.42, 1.2]]) steam.put(colX(p.c) + dx * s, y + dy * s, 1.1, r * s); }
    const R = v.ring, G = v.badge; for (const [g, on, r] of [[ring, R ? R[2] : 0, 6], [badge, G ? G[2] : 0, 6]]) { const o = (g.userData.o = smooth(g.userData.o || 0, on, k(r))); g.visible = o > 0.02; for (const m of g.children) m.material.opacity = o; } if (R) ring.position.set(R[0], R[1] + 0.05, 0.95); if (G) badge.position.set(G[0] + 1.02, G[1] + 0.72, 1);
    for (const m of [beads, splash, steam, dark, shade, boots, ...flames, ...drops]) m.done(); streams.visible = hoses > 0; streams.geometry.setDrawRange(0, hoses * SEG * SIDE * 6); if (hoses) for (const a of ['position', 'normal']) streams.geometry.attributes[a].needsUpdate = true;
    renderer.render(scene, cam);
  }
  const puff = (c, f, t) => puffs.push({ c, f, t });
  /** Fit the whole street, roofs to road, into the part of the screen that the buttons and the top row leave free. low and high are in pixels. */
  function fit(low, high, front) {
    const w = innerWidth, h = innerHeight, room = Math.max(120, low - 6), sky = high / room; renderer.setPixelRatio(TV ? 1 : Math.min(2, devicePixelRatio)); renderer.setSize(w, h, false); cam.aspect = w / room; cam.clearViewOffset();
    const side = (COLS * GAP) / 2 + 0.3, pts = [[-side, 0, 0.2], [side, top - 1.4, 0], [-side - 0.6, 0, front], [side + 0.3, 0, front], [0, top, -1.2]]; let look = 2;
    for (let d = 14; d < 130; d *= 1.03) {
      let lo, hi, wide; for (let i = 0; i < 6; i++) { cam.position.set(0, look + d * 0.36, d * 0.93); cam.lookAt(0, look, 0.8); cam.updateMatrixWorld(); lo = 9; hi = -9; wide = 0; for (const q of pts) { P.set(...q).project(cam); lo = Math.min(lo, P.y); hi = Math.max(hi, P.y); wide = Math.max(wide, Math.abs(P.x)); } look += ((lo + hi) / 2 + sky) * d * 0.23; }
      if (wide < 0.98 && hi - lo < 2 - 2 * sky - 0.03) break;
    }
    cam.setViewOffset(w, room, 0, 0, w, h);
  }
  return { setStreet, bloom, hasBed: (c, f) => beds.has(c + ',' + f), gather, puff, draw, fit, sky: () => '#' + scene.background.getHexString(), info: renderer.info, fonts() { tagFont++; } };
}
