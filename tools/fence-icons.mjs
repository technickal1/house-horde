// Draws fence-hoppers/icons from the game's own models. Serve the repo on port 8765 first.
import { createRequire } from 'module'; import { writeFileSync } from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 512, height: 512 } });
await p.goto('http://localhost:8765/fence-hoppers/CREDITS.txt');
await p.setContent('<canvas id="c" width="512" height="512"></canvas>');
for (const size of [512, 192]) {
  const url = await p.evaluate(async size => {
    const T = await import('http://localhost:8765/fence-hoppers/three.module.min.js'), A = await import('http://localhost:8765/fence-hoppers/art.js');
    A.bend.value.set(0, 0); await A.loadModel(0);
    const c = document.createElement('canvas'), r = new T.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true }), s = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 0.1, 100);
    r.setSize(size, size, false); s.background = new T.Color(0x58bdf5); s.add(new T.HemisphereLight(0xffffff, 0x9fae7a, 1.9)); const l = new T.DirectionalLight(0xfff0d0, 2.1); l.position.set(3, 6, -7); s.add(l);
    const pools = A.makePools(s); for (let k = -2; k <= 2; k++) pools.picket.add(k * 2.4, -0.9, 0.9, {});
    const g = new T.Mesh(new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: 0x6fd04a })); g.position.set(0, -0.9, 26); s.add(g);
    const h = A.makeCritter(0); s.add(h.root); for (let i = 0; i < 60; i++) h.pose('air', 0, i < 22 ? 0.02 : 0, {}); h.root.position.set(-0.05, 0.75, 0); h.root.rotation.set(0.1, 0.35, 0.12); h.root.scale.setScalar(1.5);
    pools.cap.add(-1.75, 2.9, 0.2, { s: 1.1 }); pools.cap.add(1.85, 1.75, 0.2, { s: 1.1 }); A.clock.value = 0.25;
    cam.position.set(0, 1.7, -10.6); cam.lookAt(0, 1.75, 0); r.render(s, cam); return c.toDataURL('image/png');
  }, size);
  writeFileSync(new URL(`../fence-hoppers/icons/icon-${size}.png`, import.meta.url), Buffer.from(url.split(',')[1], 'base64'));
}
await b.close();
