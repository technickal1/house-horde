// Draws fence-hoppers/icons/faces.webp, a strip with every runner's face, from the game's own models. Serve the repo on port 8765 first.
import { createRequire } from 'module'; import { writeFileSync } from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 512, height: 512 } }); p.on('pageerror', e => { console.log(e.stack); process.exitCode = 1; });
await p.goto('http://localhost:8765/fence-hoppers/CREDITS.txt');
const url = await p.evaluate(async () => {
  const T = await import('http://localhost:8765/fence-hoppers/three.module.min.js'), A = await import('http://localhost:8765/fence-hoppers/art.js'), N = A.RUNNERS.length, S = 112;
  A.bend.value.set(0, 0); const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true }); r.setClearColor(0, 0); r.setSize(S * 4, S * 4, false);
  const out = document.createElement('canvas'); out.width = S * N; out.height = S; const g = out.getContext('2d'); g.imageSmoothingQuality = 'high';
  for (let i = 0; i < N; i++) {
    await A.loadModel(i); const s = new T.Scene(), cam = new T.PerspectiveCamera(18, 1, 0.1, 100), l = new T.DirectionalLight(0xfff4e0, 1.7); s.add(new T.HemisphereLight(0xffffff, 0xd8d0e8, 2.3)); l.position.set(3, 6, -7); s.add(l);
    const h = A.makeCritter(i); s.add(h.root); for (let k = 0; k < 40; k++) h.pose('idle', 0, 0.02, {}); h.root.rotation.y = 0.3; h.root.updateMatrixWorld(true);
    const at = new T.Vector3(); h.body.getObjectByName('head').getWorldPosition(at); const tall = { Hare: 0.42, Unicorn: 0.16, Goat: 0.14, Hen: 0.08, Fox: 0.1 }[A.RUNNERS[i].kind] || 0.04, y = at.y + 0.45 + tall * 0.55, z = 4.5 + tall * 2.6;
    cam.position.set(at.x, y + 0.25, at.z - z * 0.82); cam.lookAt(at.x, y, at.z); r.render(s, cam); g.drawImage(r.domElement, i * S, 0, S, S);
  }
  return out.toDataURL('image/webp', 0.86);
});
writeFileSync(new URL('../fence-hoppers/icons/faces.webp', import.meta.url), Buffer.from(url.split(',')[1], 'base64'));
await b.close();
