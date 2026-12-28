// Paper graphics for House Horde (Settings > Graphics > Paper, the default). Loaded with three.min.js.
//
// The hallway and the enemies are drawn in WebGL on a canvas behind the game's own 2D canvas, in the PaRappa-style paper
// look: flat cut-out cards with ink outlines, no lighting. Bunnies, socks, bosses and the Buddy and Leo helpers are cards
// that waddle on little paper feet (the walk runs on the GPU, so a whole crowd is one draw call). Balls, soap bubbles, gates
// and mats are the game's own pictures placed in the scene, and each player's dust blaster is a small 3D paper model.
// The blaster grows hoses, dust canisters and a gold turbo trim with the Cannon upgrade (3, 6, 10).
// Text, HP bars, balloons and sparks are still drawn by the 2D canvas on top. The 3D camera is the game's own camera, so both line up exactly.
// If WebGL can't start, hhPaper.ok stays false and the game draws Classic.
'use strict';
(() => {
  const T = window.THREE, field = document.getElementById('field'), cv = document.getElementById('cv');
  if (!T || !field || !cv) return;
  const PI = Math.PI, TAU = PI * 2, INK = '#1b1230', D_ = document;
  const cv3 = D_.createElement('canvas'); cv3.id = 'cv3'; cv3.style.pointerEvents = 'none';
  let R;
  try { R = new T.WebGLRenderer({ canvas: cv3, antialias: true, powerPreference: 'high-performance' }); } catch (e) { console.log('Paper: no WebGL: ' + e.message); return; }
  field.insertBefore(cv3, cv);
  R.outputColorSpace = T.SRGBColorSpace; R.autoClear = false;
  let sd = 7; const rnd = () => ((sd = sd * 16807 % 2147483647) - 1) / 2147483646;
  const tex = (c, rep) => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  const can = (w, h, f) => { const c = D_.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); f(x, w, h); return c; };
  const shade = (h, k) => { const n = parseInt(h.slice(1), 16), t = k > 0 ? 255 : 0, a = Math.abs(k); return '#' + [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v * (1 - a) + t * a).toString(16).padStart(2, '0')).join(''); };
  const B = (map, color) => new T.MeshBasicMaterial(Object.assign({ map, toneMapped: false }, color ? { color: new T.Color(color) } : {}));

  // ---------- the rooms: the decided paper look (floor colours, wall stripes with ink lines, cream rails) ----------
  const PROOM = [
    { floor: ['#4f6fa8', '#43609a'], pat: 'tile', wall: ['#ff8a5b', '#ffd166', '#5cc4a0', '#7b9cff', '#c38bff', '#ff6f91'], rail: '#fff4e0', props: ['🧺', '👕', '🧦', '🧴'] },
    { floor: ['#e9d2a8', '#d44c3c'], pat: 'check', wall: ['#ffb000', '#3fb984', '#ff6b4a', '#2f9bd8', '#ffd84d', '#9a6bff'], rail: '#fff4e0', props: ['🍳', '🥫', '🧀', '🍅'] },
    { floor: ['#3f9a7c', '#5cb896'], pat: 'dots', wall: ['#ff5a6e', '#4fa3ff', '#ffd166', '#7bd389', '#b77bff', '#ff9a3c'], rail: '#fff4e0', props: ['🧸', '🎲', '🚂', '⚽'] }];
  const U = 23.8; // game units per unit of the design page
  function floorTex(P) {
    return tex(can(256, 256, (x, n) => {
      x.fillStyle = P.floor[0]; x.fillRect(0, 0, n, n); x.fillStyle = P.floor[1];
      const bev = (X, Y, S, c) => { x.fillStyle = shade(c, .22); x.fillRect(X, Y, S, 3); x.fillRect(X, Y, 3, S); x.fillStyle = shade(c, -.2); x.fillRect(X, Y + S - 3, S, 3); x.fillRect(X + S - 3, Y, 3, S); };
      if (P.pat === 'check') { const h = n / 2; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { x.fillStyle = P.floor[i === j ? 1 : 0]; x.fillRect(i * h, j * h, h, h); bev(i * h, j * h, h, P.floor[i === j ? 1 : 0]); } return; }
      if (P.pat === 'dots') for (const [a, b] of [[.25, .25], [.75, .75]]) { const cx = a * n, cy = b * n, r = n * .07; x.fillStyle = shade(P.floor[0], -.08); x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); x.lineWidth = 3; x.strokeStyle = shade(P.floor[0], -.24); x.beginPath(); x.arc(cx, cy, r, PI * 1.05, PI * 1.95); x.stroke(); x.strokeStyle = shade(P.floor[0], .22); x.beginPath(); x.arc(cx, cy, r, PI * .05, PI * .95); x.stroke(); }
      bev(0, 0, n, P.floor[0]);
    }), 1);
  }
  const wallTex = P => tex(can(256, 256, (x, n) => { const k = P.wall.length, w = n / k; P.wall.forEach((c, i) => { x.fillStyle = c; x.fillRect(i * w, 0, w, n); x.fillStyle = INK; x.fillRect(i * w, 0, 3, n); }); }), 1);
  // the room's stickers (emoji with a black outline) stand along the floor by the walls
  const propTex = P => tex(can(1024, 256, x => {
    x.font = '170px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    P.props.forEach((e, i) => { const cx = 128 + i * 256, cy = 140; x.filter = 'brightness(0)'; for (let a = 0; a < 16; a++) x.fillText(e, cx + Math.cos(a / 16 * TAU) * 9, cy + Math.sin(a / 16 * TAU) * 9); x.filter = 'none'; x.fillText(e, cx, cy); });
  }));
  function mergeG(gs) {
    const P = [], UV = [], I = []; let o = 0;
    for (const g of gs) { const p = g.attributes.position, u = g.attributes.uv; for (let j = 0; j < p.count; j++) { P.push(p.getX(j), p.getY(j), p.getZ(j)); UV.push(u.getX(j), u.getY(j)); } for (const v of g.index.array) I.push(v + o); o += p.count; g.dispose(); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setIndex(I); return g;
  }
  // one room per world and width; rebuilt only when the lane width (Teamwork) or the world changes
  // ---------- furniture: paper cut-out boxes along the walls (washers, a kitchen, toy shelves) ----------
  // Every piece is a box sticking out of the wall; its hall-facing side, its top and its near side come from one
  // canvas atlas per room, so a whole room's furniture is one mesh and one draw call.
  const FUR = (() => {
    const rr = (x, X, Y, W, H, r) => { x.beginPath(); x.roundRect(X, Y, W, H, r); };
    const ink = (x, w) => { x.lineWidth = w; x.strokeStyle = INK; x.stroke(); };
    const fillInk = (x, c, w = 7) => { x.fillStyle = c; x.fill(); ink(x, w); };
    const circ = (x, X, Y, R) => { x.beginPath(); x.arc(X, Y, R, 0, TAU); };
    const emo = (x, e, X, Y, s) => { x.font = s + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.filter = 'brightness(0)'; for (let a = 0; a < 12; a++) x.fillText(e, X + Math.cos(a / 12 * TAU) * s * .05, Y + Math.sin(a / 12 * TAU) * s * .05); x.filter = 'none'; x.fillText(e, X, Y); };
    const body = (x, W, H, c) => { rr(x, 4, 4, W - 8, H - 8, 14); fillInk(x, c, 8); x.fillStyle = shade(c, .25); x.fillRect(12, 10, W - 24, 6); };
    const port = (x, X, Y, R, glass, inner) => { circ(x, X, Y, R); fillInk(x, '#c9d3e0', 7); circ(x, X, Y, R * .78); fillInk(x, glass, 5); if (inner) inner(); x.save(); circ(x, X, Y, R * .78); x.clip(); x.fillStyle = '#ffffff55'; x.beginPath(); x.ellipse(X - R * .3, Y - R * .35, R * .32, R * .16, -.6, 0, TAU); x.fill(); x.restore(); };
    const knobs = (x, W, y, cols) => { cols.forEach((c, i) => { circ(x, W * (.2 + i * .16), y, 9); fillInk(x, c, 4); }); rr(x, W * .62, y - 10, W * .28, 20, 6); fillInk(x, '#2a3350', 4); x.fillStyle = '#7be3b0'; x.fillRect(W * .65, y - 4, W * .12, 8); };
    // faces, drawn at 3 px per game unit
    const F = {
      washer: (x, W, H) => { body(x, W, H, '#eef4fb'); knobs(x, W, 30, ['#ff6f91', '#4fa3ff']); x.fillStyle = INK; x.fillRect(8, 50, W - 16, 4);
        port(x, W / 2, H * .6, W * .34, '#8fd3ff', () => { x.save(); circ(x, W / 2, H * .6, W * .26); x.clip(); for (const [dx, dy, c] of [[-20, 10, '#ff6f91'], [16, 18, '#ffd166'], [0, -14, '#7bd389'], [24, -8, '#b77bff']]) { x.fillStyle = c; x.beginPath(); x.ellipse(W / 2 + dx, H * .6 + dy, 22, 13, dx * .03, 0, TAU); x.fill(); } x.restore(); }); },
      dryer: (x, W, H) => { const h = H / 2; x.save(); x.translate(0, h); F.washer(x, W, h); x.restore(); rr(x, 4, 4, W - 8, h - 6, 14); fillInk(x, '#e1e8f4', 8); knobs(x, W, 28, ['#ffd166']);
        port(x, W / 2, h * .6, W * .3, '#3b4466', () => { x.fillStyle = '#ff9a3c'; x.beginPath(); x.ellipse(W / 2, h * .66, 26, 14, 0, 0, TAU); x.fill(); }); },
      soapshelf: (x, W, H) => { rr(x, 4, 4, W - 8, H - 8, 8); fillInk(x, '#c98a4f', 8); const n = 3, sh = (H - 20) / n;
        for (let i = 0; i < n; i++) { const y = 10 + i * sh; rr(x, 16, y + 6, W - 32, sh - 18, 4); fillInk(x, '#7a4b2a', 5); x.fillStyle = shade('#c98a4f', .2); x.fillRect(12, y + sh - 12, W - 24, 8);
          const it = [['🧴', '🧼', '🧽'], ['🧺', '🧦'], ['🧴', '👕', '🧴']][i]; it.forEach((e, j) => emo(x, e, 16 + (W - 32) * (j + .5) / it.length, y + sh * .5, Math.min(sh * .62, (W - 32) / it.length * .9))); } },
      counter: (x, W, H) => { rr(x, 4, 18, W - 8, H - 22, 8); fillInk(x, '#5cc4a0', 8); rr(x, 0, 2, W, 24, 6); fillInk(x, '#fff4e0', 7);
        rr(x, 16, 36, W - 32, 26, 6); fillInk(x, shade('#5cc4a0', .2), 5); for (const s of [0, 1]) { rr(x, 16 + s * (W - 32) / 2 + (s ? 6 : 0), 72, (W - 32) / 2 - 6, H - 92, 8); fillInk(x, shade('#5cc4a0', .15), 5); circ(x, W / 2 + (s ? 18 : -18), 72 + (H - 92) / 2, 6); fillInk(x, '#ffd166', 3); } },
      stove: (x, W, H) => { body(x, W, H, '#f2efe8'); [0, 1, 2, 3].forEach(i => { circ(x, W * (.16 + i * .22), 34, 9); fillInk(x, INK, 3); });
        rr(x, 20, 64, W - 40, H - 100, 12); fillInk(x, '#2a2240', 7); x.fillStyle = '#ff9a3c66'; x.fillRect(32, H - 70, W - 64, 24); rr(x, 26, 54, W - 52, 8, 4); fillInk(x, '#c9d3e0', 4); },
      fridge: (x, W, H) => { body(x, W, H, '#e8f0f5'); x.fillStyle = INK; x.fillRect(8, H * .36, W - 16, 6); rr(x, W - 30, 30, 10, H * .2, 5); fillInk(x, '#c9d3e0', 4); rr(x, W - 30, H * .44, 10, H * .3, 5); fillInk(x, '#c9d3e0', 4);
        for (const [a, b, c] of [[.3, .16, '#ff6f91'], [.5, .24, '#ffd166'], [.28, .55, '#4fa3ff']]) { circ(x, W * a, H * b, 9); fillInk(x, c, 3); }
        x.save(); x.translate(W * .45, H * .6); x.rotate(-.08); rr(x, -40, -30, 80, 62, 3); fillInk(x, '#fff', 4); x.lineWidth = 5; x.strokeStyle = '#ff6f91'; x.beginPath(); x.moveTo(-26, 16); x.lineTo(-6, -14); x.lineTo(14, 14); x.stroke(); circ(x, 22, -14, 9); x.fillStyle = '#ffd166'; x.fill(); x.restore(); },
      toyshelf: (x, W, H) => { rr(x, 4, 4, W - 8, H - 8, 8); fillInk(x, '#ffd166', 8); const c = 3, r = 3, cw = (W - 24) / c, ch = (H - 24) / r, toys = ['🧸', '🚂', '⚽', '🎲', '🦆', '🧩', '🎨', '🏀', '🪀'];
        for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) { const X = 12 + j * cw, Y = 12 + i * ch; rr(x, X + 4, Y + 4, cw - 8, ch - 8, 6); fillInk(x, ['#ff8fb1', '#7cc8ff', '#7be3b0'][(i + j) % 3], 5); emo(x, toys[(i * c + j) % toys.length], X + cw / 2, Y + ch / 2 + 2, Math.min(cw, ch) * .62); } },
      chest: (x, W, H) => { rr(x, 4, 4, W - 8, H - 8, 12); fillInk(x, '#ff6f91', 8); rr(x, 4, 4, W - 8, H * .34, 12); fillInk(x, shade('#ff6f91', .2), 7); rr(x, W / 2 - 16, H * .26, 32, 30, 6); fillInk(x, '#ffd166', 5);
        x.fillStyle = '#fff4e0'; for (const s of [-1, 1]) { x.save(); x.translate(W / 2 + s * W * .28, H * .68); x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - PI / 2, rad = i % 2 ? 9 : 20; x.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); } x.closePath(); fillInk(x, '#fff4e0', 4); x.restore(); } },
      block: (x, W, H, i) => { const c = ['#4fa3ff', '#7bd389', '#ff9a3c', '#b77bff'][i % 4]; rr(x, 4, 4, W - 8, H - 8, 10); fillInk(x, c, 8); rr(x, 18, 18, W - 36, H - 36, 8); fillInk(x, shade(c, .3), 5);
        x.beginPath(); const k = i % 3, m = W / 2, n = H / 2, s = W * .2; if (k === 0) x.arc(m, n, s, 0, TAU); else if (k === 1) { x.moveTo(m, n - s); x.lineTo(m + s, n + s * .8); x.lineTo(m - s, n + s * .8); x.closePath(); } else x.rect(m - s * .8, n - s * .8, s * 1.6, s * 1.6); fillInk(x, '#fff4e0', 5); },
    };
    // each room: the pieces (face, width along the wall, height, depth out of the wall, colour for top/sides)
    const SET = [
      [['washer', 62, 72, 24, '#eef4fb'], ['dryer', 62, 144, 24, '#e1e8f4'], ['washer', 62, 72, 24, '#eef4fb'], ['soapshelf', 74, 150, 16, '#c98a4f']],
      [['counter', 96, 70, 24, '#5cc4a0'], ['stove', 72, 72, 24, '#f2efe8'], ['counter', 96, 70, 24, '#5cc4a0'], ['fridge', 66, 156, 26, '#e8f0f5']],
      [['toyshelf', 84, 140, 18, '#ffd166'], ['chest', 76, 52, 24, '#ff6f91'], ['block', 44, 44, 26, '#4fa3ff'], ['toyshelf', 84, 140, 18, '#ffd166'], ['block', 44, 44, 26, '#7bd389']]];
    const atlas = new Map();
    function atlasOf(wi) {
      let a = atlas.get(wi); if (a) return a;
      const N = 1024, C = 256, cells = {}; let k = 0; const c = D_.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.lineJoin = x.lineCap = 'round';
      const put = (key, w, h, draw) => { const tw = Math.round(w * 3), th = Math.round(h * 3), t = can(tw, th + 40, (y) => { y.lineJoin = y.lineCap = 'round'; y.translate(0, 40); draw(y, tw, th); });
        const cx = (k % 4) * C, cy = (k >> 2) * C; x.drawImage(t, 0, 40, tw, th, cx + 2, cy + 2, C - 4, C - 4); cells[key] = [cx + 2, cy + 2, C - 4, C - 4]; k++; };
      const seen = new Set();
      SET[wi].forEach(([f, w, h, d, col], i) => {
        const fk = f + (f === 'block' ? i : ''); if (!seen.has(fk)) { seen.add(fk); put(fk, w, h, (y, W, H) => F[f](y, W, H, i)); }
        if (!seen.has('s' + col)) { seen.add('s' + col); put('s' + col, 30, 30, (y, W, H) => { rr(y, 3, 3, W - 6, H - 6, 6); y.fillStyle = shade(col, -.18); y.fill(); ink(y, 6); }); put('t' + col, 30, 30, (y, W, H) => { rr(y, 3, 3, W - 6, H - 6, 6); y.fillStyle = shade(col, .12); y.fill(); ink(y, 6); }); }
      });
      a = { tex: tex(c), cells, N }; a.tex.anisotropy = 4; atlas.set(wi, a); return a;
    }
    // a box with its six faces mapped to atlas cells: [+x, -x, +y, -y, +z, -z]
    function box(A, w, h, d, faces) {
      const g = new T.BoxGeometry(d, h, w), uv = g.attributes.uv;
      for (let f = 0; f < 6; f++) { const r = A.cells[faces[f]]; for (let j = 0; j < 4; j++) { const i = f * 4 + j; uv.setXY(i, (r[0] + uv.getX(i) * r[2]) / A.N, 1 - (r[1] + (1 - uv.getY(i)) * r[3]) / A.N); } }
      return g;
    }
    // lay the pieces along both walls; the hall-facing side sits just behind the rail
    const TURN = .38; // pieces are turned a little toward the blaster, so their fronts read from down the hall
    return function furnish(wi, RW, ZF) {
      const A = atlasOf(wi), L = SET[wi], gs = [], X0 = RW + 8.6;
      for (const s of [-1, 1]) {
        let z = s < 0 ? 40 : 110, i = s < 0 ? 0 : 2;
        while (z < ZF - 60) {
          const [f, w, h, d, col] = L[i % L.length], fk = f + (f === 'block' ? i % L.length : ''), side = 's' + col, top = 't' + col, D = d + 30;
          // the hall-facing side is -x on the right wall (s=1) and +x on the left; three.js x is the game's x mirrored
          const fx = s; const faces = fx > 0 ? [fk, side, top, side, side, side] : [side, fk, top, side, side, side];
          const g = box(A, w, h, D, faces); g.translate(0, h / 2, 0); g.rotateY(s * TURN); g.translate(-s * (X0 + D / 2 + 4), 0, z + w / 2); gs.push(g);
          if (f === 'block' && (i >> 1) % 2 === 0) { const g2 = box(A, w * .8, h * .8, D * .8, faces); g2.translate(0, h + h * .4, 0); g2.rotateY(s * TURN * 1.6); g2.translate(-s * (X0 + D * .4 + 4), 0, z + w / 2); gs.push(g2); }
          z += w + 26 + ((i * 37) % 3) * 22; i++;
        }
      }
      return new T.Mesh(mergeG(gs), new T.MeshBasicMaterial({ map: A.tex, toneMapped: false }));
    };
  })();
  const rooms = new Map();
  function room(wi, RW, ZF, night) {
    const key = wi + ':' + RW + ':' + night; let r = rooms.get(key); if (r) return r;
    if (rooms.size > 4) { for (const v of rooms.values()) v.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); rooms.clear(); }
    const P = PROOM[wi], g = new T.Group(), Z0 = -120, ZE = ZF + 60, L = ZE - Z0, zc = (Z0 + ZE) / 2, SW = 29, HW = RW + SW, WH = 340;
    const add = (geo, mat, x, y, z, rx, ry) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; g.add(m); return m; };
    const ft = floorTex(P); ft.repeat.set(2 * RW / 50, L / 50);
    add(new T.PlaneGeometry(2 * RW, L), B(ft), 0, 0, zc, -PI / 2);
    const wt = wallTex(P); wt.repeat.set(L / 600, 1);
    for (const s of [-1, 1]) {
      add(new T.PlaneGeometry(L, WH), B(wt), s * HW, WH / 2, zc, 0, -s * PI / 2);
      add(new T.PlaneGeometry(SW, L), B(null, '#2b2148'), s * (RW + SW / 2), -.2, zc, -PI / 2);
      add(new T.BoxGeometry(7.6, 8.6, L), B(null, P.rail), s * (RW + 3.8), 4.3, zc);
      add(new T.BoxGeometry(1.4, 8.8, L), B(null, INK), s * (RW + .2), 4.3, zc);
    }
    add(new T.PlaneGeometry(2 * HW + 2, WH), B(null, '#2b2148'), 0, WH / 2, ZE, 0, PI);
    add(new T.PlaneGeometry(62, 100), B(null, '#1a1230'), 0, 50, ZE - .5, 0, PI);
    const gs = [];
    for (let k = 0; k < 14; k++) {
      const s = k % 2 ? 1 : -1, z = 14 + k * 102, sz = (k % 3 === 0 ? 1.7 : 1.25) * U, q = new T.PlaneGeometry(sz, sz), u = q.attributes.uv, cell = (k * 3 + (k >> 1)) % 4;
      for (let j = 0; j < u.count; j++) u.setX(j, (cell + u.getX(j)) / 4);
      q.rotateY(PI); q.translate(s * (RW + SW - sz * .44), sz / 2 + 8.6, z); gs.push(q);
    }
    g.add(FUR(wi, RW, ZF));
    // night: the same room, darker
    if (night) { const nc = new T.Color('#7d84c8'); g.traverse(o => { if (o.material) o.material.color.multiply(nc); }); } // moonlit blue
    g.userData.bg = new T.Color(night ? '#120c22' : '#2b2148');
    rooms.set(key, r = g); return r;
  }

  // ---------- the characters: flat drawings with thin ink outlines, as cards ----------
  function paperDraw(t) {
    const c = D_.createElement('canvas'); c.width = 256; c.height = 320; const x = c.getContext('2d'); x.lineJoin = x.lineCap = 'round';
    const two = (path, fill, w = 14) => { x.save(); path(); x.lineWidth = w; x.strokeStyle = INK; x.stroke(); x.restore(); x.save(); path(); x.fillStyle = fill; x.fill(); x.restore(); };
    const sh = (path, fill, w = 7) => { path(); x.fillStyle = fill; x.fill(); x.lineWidth = w; x.strokeStyle = INK; x.stroke(); };
    const ell = (cx, cy, rx, ry, r = 0) => () => { x.beginPath(); x.ellipse(cx, cy, rx, ry, r, 0, TAU); };
    const lumpy = (cx, cy, r, n, b) => () => { x.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * TAU, a2 = (i + .5) / n * TAU; const p = [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; if (!i) x.moveTo(...p); else x.quadraticCurveTo(cx + Math.cos(a2 - TAU / n) * (r + b), cy + Math.sin(a2 - TAU / n) * (r + b), ...p); } x.closePath(); };
    const eyes = (l, r, y, rad, lash) => {
      for (const [ex, s] of [[l, -1], [r, 1]]) {
        sh(ell(ex, y, rad, rad * 1.1), '#ffffff', 6); x.fillStyle = INK; x.beginPath(); x.arc(ex - s * rad * .22, y + rad * .25, rad * .48, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(ex - s * rad * .22 - rad * .18, y + rad * .08, rad * .14, 0, TAU); x.fill();
        x.lineWidth = rad * .42; x.strokeStyle = INK; x.beginPath(); x.moveTo(ex + s * rad * 1.1, y - rad * 1.45); x.lineTo(ex - s * rad * .75, y - rad * 1.0); x.stroke();
        if (lash) { x.lineWidth = 4; for (let j = 0; j < 3; j++) { const a = -PI / 2 + s * (.7 + j * .35); x.beginPath(); x.moveTo(ex + Math.cos(a) * rad * 1.1, y + Math.sin(a) * rad * 1.2); x.lineTo(ex + Math.cos(a) * rad * 1.6, y + Math.sin(a) * rad * 1.7); x.stroke(); } }
      }
    };
    const teeth = (cx, cy, w, h) => { sh(ell(cx, cy, w, h), '#3a1030', 6); x.save(); ell(cx, cy, w, h)(); x.clip(); x.fillStyle = '#fff'; for (let i = 0; i < 5; i++) x.fillRect(cx - w + w * .2 + i * w * .34, cy - h, w * .26, h * .62); x.fillStyle = '#ff7d95'; x.beginPath(); x.ellipse(cx, cy + h * .75, w * .5, h * .45, 0, 0, TAU); x.fill(); x.restore(); };
    const foot = col => sh(ell(64, 288, 40, 20), col, 7);
    const sockPath = (k, ox, oy) => () => { x.beginPath(); x.moveTo(ox + 30 * k, oy + 14 * k); x.lineTo(ox + 62 * k, oy + 10 * k); x.lineTo(ox + 64 * k, oy + 50 * k); x.bezierCurveTo(ox + 66 * k, oy + 58 * k, ox + 92 * k, oy + 60 * k, ox + 90 * k, oy + 76 * k); x.bezierCurveTo(ox + 88 * k, oy + 92 * k, ox + 60 * k, oy + 92 * k, ox + 44 * k, oy + 90 * k); x.bezierCurveTo(ox + 28 * k, oy + 88 * k, ox + 26 * k, oy + 74 * k, ox + 28 * k, oy + 60 * k); x.closePath(); };
    const sockArt = (k, ox, oy, c1, c2, cuff) => {
      const p = sockPath(k, ox, oy); x.save(); p(); x.lineWidth = 14; x.strokeStyle = INK; x.stroke(); x.restore(); x.save(); p(); x.fillStyle = c1; x.fill(); x.clip();
      x.fillStyle = cuff; x.fillRect(ox + 20 * k, oy, 60 * k, oy + 22 * k); x.fillStyle = c2; x.fillRect(ox + 20 * k, oy + 24 * k, 60 * k, 4 * k); x.beginPath(); x.arc(ox + 88 * k, oy + 80 * k, 16 * k, 0, TAU); x.fill(); x.beginPath(); x.arc(ox + 28 * k, oy + 70 * k, 12 * k, 0, TAU); x.fill();
      x.strokeStyle = INK; x.lineWidth = 3; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(ox + (34 + i * 5) * k, oy + 12 * k); x.lineTo(ox + (34 + i * 5) * k, oy + 22 * k); x.stroke(); } x.restore(); p(); x.lineWidth = 7; x.strokeStyle = INK; x.stroke();
      eyes(ox + 38 * k, ox + 53 * k, oy + 36 * k, 8.5 * k);
    };
    if (t === 'bunny' || t === 'queen') {
      const q = t === 'queen', col = q ? '#c3bde0' : '#a39dc8', ear = q ? '#9d97c4' : '#8a84b3';
      for (const s of [-1, 1]) two(ell(128 + s * 42, q ? 78 : 84, q ? 22 : 20, q ? 64 : 52, s * .25), ear);
      if (q) for (const s of [-1, 1]) { x.fillStyle = '#ffb3cf'; ell(128 + s * 42, 84, 9, 42, s * .25)(); x.fill(); }
      two(lumpy(128, q ? 168 : 172, q ? 78 : 74, 13, q ? 20 : 16), col);
      eyes(102, 154, q ? 160 : 164, q ? 19 : 20, q);
      if (q) {
        teeth(128, 206, 26, 13); x.fillStyle = '#ff9ec0'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(128 + s * 58, 192, 13, 8, 0, 0, TAU); x.fill(); }
        sh(() => { x.beginPath(); x.moveTo(92, 112); x.lineTo(96, 84); x.lineTo(110, 100); x.lineTo(128, 72); x.lineTo(146, 100); x.lineTo(160, 84); x.lineTo(164, 112); x.closePath(); }, '#ffcf4a', 6); x.fillStyle = '#ff5fa2'; x.beginPath(); x.arc(128, 100, 7, 0, TAU); x.fill();
      } else { x.fillStyle = INK; x.beginPath(); x.ellipse(128, 200, 9, 4, 0, 0, TAU); x.fill(); }
      foot('#5d5874');
    } else if (t === 'sock') sockArt(2.55, 128 - 59 * 2.55, 1, '#ffb347', '#f0622d', '#fff6e8');
    else if (t === 'king') {
      const k = 2.25; sockArt(k, 128 - 59 * k, 256 - 92 * k - 4, '#ff6b7e', '#b3203a', '#ffd75e'); const oy = 256 - 92 * k - 4, cx = 128 - 59 * k + 46 * k;
      sh(() => { x.beginPath(); x.moveTo(cx - 44, oy + 30); x.lineTo(cx - 50, oy - 14); x.lineTo(cx - 24, oy + 8); x.lineTo(cx, oy - 24); x.lineTo(cx + 24, oy + 8); x.lineTo(cx + 50, oy - 14); x.lineTo(cx + 44, oy + 30); x.closePath(); }, '#ffcf4a', 6);
      for (const [gx, gc] of [[-25, '#4fa3ff'], [0, '#ff4a5a'], [25, '#4fa3ff']]) { x.fillStyle = gc; x.beginPath(); x.arc(cx + gx, oy + 16, 6, 0, TAU); x.fill(); } teeth(cx, oy + 52 * k, 22, 11);
    } else if (t === 'meat') {
      x.save(); x.lineWidth = 10; x.strokeStyle = INK; x.beginPath(); x.moveTo(214, 10); x.lineTo(168, 96); x.stroke(); x.lineWidth = 5; x.strokeStyle = '#dfe4ec'; x.beginPath(); x.moveTo(213, 12); x.lineTo(169, 94); x.stroke(); x.restore();
      two(lumpy(128, 156, 84, 11, 22), '#a0522d'); x.fillStyle = '#7a3518'; for (const [a, b, r] of [[90, 190, 9], [170, 200, 7], [80, 130, 6], [180, 150, 8], [120, 226, 6], [150, 120, 5]]) { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); }
      sh(() => { x.beginPath(); x.moveTo(58, 118); x.bezierCurveTo(70, 64, 186, 64, 198, 118); for (const [dx, l] of [[172, 14], [146, 8], [112, 16], [84, 10]]) { x.lineTo(dx + 9, 118); x.lineTo(dx + 9, 118 + l); x.arc(dx, 118 + l, 9, 0, PI); x.lineTo(dx - 9, 118); } x.lineTo(58, 118); x.closePath(); }, '#e8352a', 6);
      x.fillStyle = '#3fae4a'; for (const [a, b, r] of [[100, 92, .5], [134, 86, -.4], [160, 98, .9]]) { x.beginPath(); x.ellipse(a, b, 9, 4.5, r, 0, TAU); x.fill(); }
      eyes(102, 156, 160, 20); teeth(128, 206, 30, 14); foot('#7a3a1c');
    }
    // the helpers (from the design page): Buddy the dog and Leo the cat
  else if(t==='buddy'||t==='leo'){const dog=t==='buddy',fur=dog?'#ffffff':'#ff9b3d',dk=dog?'#dfe3ef':'#d9681a';
    // tail first, then body, head, ears
    two(()=>{x.beginPath();x.moveTo(170,214);x.bezierCurveTo(240,214,236,150,204,140);x.bezierCurveTo(224,170,210,196,170,196);x.closePath()},fur,14);
    two(dog?lumpy(128,206,58,12,12):ell(128,206,52,46),fur);
    if(!dog){x.fillStyle=dk;for(const yy of[186,206,226]){x.fillRect(84,yy,26,7);x.fillRect(146,yy,26,7)}}
    for(const s of[-1,1])two(()=>{x.beginPath();x.moveTo(128+s*30,92);x.lineTo(128+s*(dog?50:56),dog?34:40);x.lineTo(128+s*62,104);x.closePath()},fur,14);
    two(dog?lumpy(128,116,56,14,12):ell(128,118,60,52),fur);
    for(const s of[-1,1]){x.fillStyle=dog?'#ffb3cf':'#ffb3cf';x.beginPath();x.moveTo(128+s*36,90);x.lineTo(128+s*(dog?49:54),dog?52:56);x.lineTo(128+s*54,98);x.closePath();x.fill()}
    if(!dog){x.fillStyle=dk;x.fillRect(122,70,12,22);x.fillRect(104,76,8,16);x.fillRect(144,76,8,16)}
    sh(ell(128,140,dog?30:26,dog?20:17),dog?'#f6f2ea':'#fff3e6',5);
    for(const s of[-1,1]){sh(ell(128+s*24,112,13,15),dog?'#ffffff':'#c9f07a',5);x.fillStyle=INK;x.beginPath();x.ellipse(128+s*24,114,7,dog?9:10,0,0,TAU);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(128+s*24-3,109,2.6,0,TAU);x.fill()}
    x.fillStyle=INK;x.beginPath();x.ellipse(128,133,dog?9:6,dog?6:4,0,0,TAU);x.fill();x.lineWidth=3;x.strokeStyle=INK;x.beginPath();x.moveTo(128,137);x.quadraticCurveTo(120,148,112,143);x.moveTo(128,137);x.quadraticCurveTo(136,148,144,143);x.stroke();
    if(dog){sh(()=>{x.beginPath();x.ellipse(128,152,8,10,0,0,PI)},'#ff7d95',4)}else{x.lineWidth=2;for(const s of[-1,1])for(const dy of[-4,4]){x.beginPath();x.moveTo(128+s*18,138+dy);x.lineTo(128+s*44,134+dy*2);x.stroke()}}
    foot(dog?'#ffffff':'#ff9b3d')}
    // a little paper grain inside the shapes
    x.save(); x.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 900; i++) { x.fillStyle = rnd() < .5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.05)'; x.fillRect(rnd() * 256, rnd() * 320, 2, 2); } x.restore();
    return tex(c);
  }
  // w: card width in design units, base: lift, feet: separate foot cards, k: walk (step, roll, hop, toe curl), rate: steps per second, size: height in game units
  const PAPER = {
    bunny: { w: 1.15, base: .03, feet: 1, k: [.07, .16, .035, 0], rate: 1.15, size: 24 },
    sock: { w: 1.35, base: 0, k: [0, .14, .03, .42], rate: 1.05, size: 28 },
    queen: { w: 1.45, base: .03, feet: 1, k: [.07, .12, .03, 0], rate: .75, size: 140 },
    meat: { w: 1.4, base: .03, feet: 1, k: [.07, .13, .03, 0], rate: .75, size: 135 },
    king: { w: 1.8, base: 0, k: [0, .1, .03, .38], rate: .7, size: 155 },
    buddy: { w: 1.05, base: .03, feet: 1, k: [.08, .15, .035, 0], rate: 1.5, size: 46 },
    leo: { w: 1.0, base: .03, feet: 1, k: [.08, .15, .035, 0], rate: 1.5, size: 44 } };
  // the walk, on the GPU: waddle = roll, yaw and lean of the body; the feet step; a sock curls its toe at the heel
  const HEAD = `attribute vec4 aRig;attribute float aPhase;uniform float uT;uniform float uMode;uniform vec4 uK;uniform vec2 uHeel;
mat3 rX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}
mat3 rY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}
mat3 rZ(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}
void rig(inout vec3 p){if(uMode<.5)return;
 float ph=uT+aPhase,s=sin(ph),c=cos(ph),part=aRig.x,bw=aRig.y;
 if(bw>0.){float a=bw*uK.w*max(0.,s);vec3 pv=vec3(uHeel.y,uHeel.x,0.);p=rZ(a)*(p-pv)+pv;}
 float yaw=.17*s;
 if(part>.5){float sd=part<1.5?1.:-1.;float lift=max(0.,sd*c);p.z+=uK.x*2.6*sd*s;p.y+=uK.x*1.4*lift;p=rY(yaw*.5)*rX(-.6*lift)*p;}
 else{p=rY(yaw)*rZ(uK.y*c)*rX(.05+uK.w*.22*s)*p;p.y+=uK.z*abs(c);}
}`;
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function cardGeo(t) {
    const P = PAPER[t], w = P.w, parts = [];
    let heel = null; if (t === 'sock' || t === 'king') { const k = t === 'sock' ? 2.55 : 2.25, ox = 128 - 59 * k, oy = t === 'sock' ? 1 : 256 - 92 * k - 4; heel = [(1 - (oy + 66 * k) / 256) * w, ((ox + 46 * k) / 256 - .5) * w]; }
    const body = new T.PlaneGeometry(w, w, 8, 10); body.translate(0, w / 2 + P.base, 0); const uv = body.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, .2 + uv.getY(i) * .8);
    const pos = body.attributes.position; parts.push([body, 0, i => heel ? sm(heel[1], heel[1] + w * .35, pos.getX(i)) * (1 - sm(heel[0] - .02, heel[0] + .12, pos.getY(i))) : 0]);
    if (P.feet) for (const s of [-1, 1]) { const f = new T.PlaneGeometry(w * .28, w * .14), fu = f.attributes.uv; for (let i = 0; i < fu.count; i++) fu.setXY(i, (24 + fu.getX(i) * 80) / 256, 1 - (308 - fu.getY(i) * 40) / 320); f.translate(s * w * .19, w * .07, .03); parts.push([f, s > 0 ? 1 : 2, () => 0]); }
    const Pp = [], UV = [], RG = [], I = []; let o = 0;
    for (const [g, part, bend] of parts) { const p = g.attributes.position, u = g.attributes.uv; for (let j = 0; j < p.count; j++) { Pp.push(p.getX(j), p.getY(j), p.getZ(j)); UV.push(u.getX(j), u.getY(j)); RG.push(part, bend(j), 0, 0); } for (const v of g.index.array) I.push(v + o); o += p.count; g.dispose(); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(Pp, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setAttribute('aRig', new T.Float32BufferAttribute(RG, 4)); g.setIndex(I);
    return { g, heel };
  }
  function cards(t, cap) {
    const P = PAPER[t], { g, heel } = cardGeo(t), U0 = { uT: { value: 0 }, uMode: { value: 1 }, uK: { value: new T.Vector4(...P.k) }, uHeel: { value: new T.Vector2(...(heel || [0, 0])) } };
    g.setAttribute('aPhase', new T.InstancedBufferAttribute(new Float32Array(cap), 1));
    const m = new T.MeshBasicMaterial({ map: paperDraw(t), alphaTest: .5, side: T.DoubleSide, toneMapped: false });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, U0); s.vertexShader = HEAD + '\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrig(transformed);'); };
    const mesh = new T.InstancedMesh(g, m, cap); mesh.frustumCulled = false; mesh.userData = { U: U0, t, P }; mesh.count = 0; return mesh;
  }
  const blobT = tex(can(128, 128, (x, n) => { const g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); g.addColorStop(0, 'rgba(20,12,40,.5)'); g.addColorStop(.55, 'rgba(20,12,40,.28)'); g.addColorStop(1, 'rgba(20,12,40,0)'); x.fillStyle = g; x.fillRect(0, 0, n, n); }));
  const CAP = 260, crowd = { bunny: cards('bunny', CAP), sock: cards('sock', CAP) }, bosses = { queen: cards('queen', 1), meat: cards('meat', 1), king: cards('king', 1) };
  const blobs = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false, toneMapped: false }), CAP + 80); blobs.frustumCulled = false; blobs.renderOrder = -1;
  const scene = new T.Scene(), actors = new T.Group(); actors.add(crowd.bunny, crowd.sock, bosses.queen, bosses.meat, bosses.king, blobs);
  const BOSS = ['queen', 'meat', 'king'];
  // the helpers each player sends up the lane: paper Buddy and Leo (other animals stay the game's own picture)
  const pets = { buddy: cards('buddy', 8), leo: cards('leo', 8) }; actors.add(pets.buddy, pets.leo);

  // ---------- the dust blaster: a vacuum running backwards, a small 3D paper model per player (colour, pattern, face) ----------
// Four shooter designs for House Horde. Each is a small 3D paper model lying along the lane (forward is -z), unlit, with ink
// outlines made from a slightly larger back-facing copy. Two or three draw calls each. Needs three.js as T.
const Shooters=(T,face)=>{const INK='#1b1230',CREAM='#fff4e0',PI=Math.PI,TAU=PI*2,V=(x,y,z)=>new T.Vector3(x,y,z);
const rgb=h=>{const n=parseInt(h.slice(1),16);return[(n>>16)/255,(n>>8&255)/255,(n&255)/255]};
const mix=(h,k)=>{const t=k>0?1:0,a=Math.abs(k);return'#'+rgb(h).map(v=>Math.round((v*(1-a)+t*a)*255).toString(16).padStart(2,'0')).join('')};
// the colour-friendly patterns: one shape per player, so nobody depends on colour alone
const lite=c=>{const [r,g,b]=rgb(c);return .299*r+.587*g+.114*b>120/255};
function pattern(p,c){const s=64,e=document.createElement('canvas');e.width=e.height=s;const x=e.getContext('2d'),h=s/2;x.fillStyle=c;x.fillRect(0,0,s,s);x.fillStyle=x.strokeStyle=lite(c)?mix(c,-.55):mix(c,.66);
  if(p<0){}else if(p===0){x.lineWidth=13;for(let i=-s;i<=s;i+=h){x.beginPath();x.moveTo(i-4,s+4);x.lineTo(i+s+4,-4);x.stroke()}}
  else if(p===1){for(const[a,b]of[[16,16],[48,48]]){x.beginPath();x.arc(a,b,10,0,TAU);x.fill()}}
  else if(p===2){x.fillRect(0,0,h,h);x.fillRect(h,h,h,h)}
  else if(p===3){x.lineWidth=9;for(const y of[16,48]){x.beginPath();for(let i=-1;i<=5;i++)x.lineTo(i*16,y+(i&1?-8:8));x.stroke()}}
  else if(p===4){x.lineWidth=8;for(const v of[16,48]){x.beginPath();x.moveTo(v,0);x.lineTo(v,s);x.moveTo(0,v);x.lineTo(s,v);x.stroke()}}
  else{x.lineWidth=9;for(const y of[16,48]){x.beginPath();for(let i=-4;i<=s+4;i+=4)x.lineTo(i,y+Math.sin(i/s*TAU)*8);x.stroke()}}
  const t=new T.CanvasTexture(e);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t}
// builder: collects parts into a plain mesh (solid colours + ink) and a patterned mesh
function kit(){const S={p:[],c:[]},P={p:[],c:[],u:[]};const K={
  add(g,o={}){const m=new T.Matrix4().compose(V(...(o.t||[0,0,0])),new T.Quaternion().setFromEuler(new T.Euler(...(o.r||[0,0,0]))),V(...(o.s||[1,1,1])));g.applyMatrix4(m);if(o.M)g.applyMatrix4(o.M);if(g.index)g=g.toNonIndexed();
    const A=g.attributes.position,U=g.attributes.uv,n=A.count,a=V(),b=V(),c=V(),N=V(),sum=new Map(),key=i=>A.getX(i).toFixed(3)+A.getY(i).toFixed(3)+A.getZ(i).toFixed(3),col=rgb(o.c||'#ffffff'),B=o.pat?P:S,us=o.uv||[1,1];
    for(let i=0;i<n;i+=3){a.fromBufferAttribute(A,i);b.fromBufferAttribute(A,i+1);c.fromBufferAttribute(A,i+2);N.copy(b).sub(a).cross(c.clone().sub(a)).normalize();
      // paper shading: three flat tones, light from the upper left
      const l=N.y*.8-N.x*.45+N.z*.1,k=o.flat?1:l>.5?1:l>-.05?.88:.7;
      for(let j=0;j<3;j++){B.p.push(A.getX(i+j),A.getY(i+j),A.getZ(i+j));B.c.push(...(o.pat?[k,k,k]:col.map(v=>v*k)));if(o.pat)B.u.push(U.getX(i+j)*us[0],U.getY(i+j)*us[1]);const q=key(i+j),s=sum.get(q);s?s.add(N):sum.set(q,N.clone())}}
    const w=o.ink==null?.045:o.ink;if(w)for(let i=0;i<n;i+=3)for(const j of[0,2,1]){const s=sum.get(key(i+j)).clone().normalize();S.p.push(A.getX(i+j)+s.x*w,A.getY(i+j)+s.y*w,A.getZ(i+j)+s.z*w);S.c.push(...rgb(INK))}
    return K},
  mesh(tex,G=new T.Group()){const mk=(B,m)=>{if(!B.p.length)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(B.p,3));g.setAttribute('color',new T.Float32BufferAttribute(B.c,3));if(B.u)g.setAttribute('uv',new T.Float32BufferAttribute(B.u,2));G.add(new T.Mesh(g,m))};
    mk(S,new T.MeshBasicMaterial({vertexColors:true}));mk(P,new T.MeshBasicMaterial({vertexColors:true,map:tex}));return G}};
  // a round shape running up the lane: points are [radius, z] from the near end to the far end
  K.tube=(pts,o={})=>K.add(new T.LatheGeometry(pts.map(([r,z])=>new T.Vector2(r,-z)),o.n||16),Object.assign({},o,{r:[-PI/2,0,0],t:o.at||[0,0,0]}));
  K.wheel=(x,y,z,r,w,c)=>{K.add(new T.CylinderGeometry(r,r,w,16),{r:[0,0,PI/2],t:[x,y,z],c:'#3a2f57'});for(const s of[-1,1]){K.add(new T.CylinderGeometry(r*.66,r*.66,.03,14),{r:[0,0,PI/2],t:[x+s*w/2,y,z],c:CREAM,ink:0});K.add(new T.CylinderGeometry(r*.25,r*.25,.07,10),{r:[0,0,PI/2],t:[x+s*w/2,y,z],c,ink:.02})}};
  return K}
const badgeTex={};
function badge(m,r,t,tilt){const g=new T.Mesh(new T.PlaneGeometry(r*2,r*2),new T.MeshBasicMaterial({map:m.face||badgeTex.f||(badgeTex.f=face()),alphaTest:.5}));g.position.set(...t);g.rotation.x=tilt;return g}
// every design returns {group, kick (the part that recoils), muzzle [x,y,z], shadow [w,l,z]}
const D={
  // lv: the look for the Cannon upgrade (0 start: one hose; 1 from upgrade 3: two hoses; 2 from 6: three hoses and two dust
  // canisters; 3 from 10: turbo, with gold trim, jets on the canisters and fins)
  blaster:{name:'Dust blaster',note:'A vacuum running backwards. It blows the dust bunnies out of the house.',build(p){const lv=p.lv|0,tex=pattern(p.p,p.c),G=new T.Group(),a=kit(),b=kit(),GOLD='#ffc83d',trim=lv>2?GOLD:CREAM,band=lv>2?'#e9a81c':'#5d4f8f';
    for(const s of[-1,1])a.wheel(s*.62,.34,.5,.34,.18,p.c);a.add(new T.SphereGeometry(.56,18,12),{s:[1,.84,1],t:[0,.58,.5],pat:1,uv:[6,3],ink:.05});
    a.add(new T.TorusGeometry(.2,.055,6,12,PI),{t:[0,1.02,.4],r:[0,PI/2,0],c:CREAM,ink:.035});
    if(lv>1)for(const s of[-1,1]){const x=s*.96,y=.62;
      a.tube([[0,.72],[.2,.72],[.23,.66],[.23,-.42],[.18,-.54],[0,-.54]],{at:[x,y,0],c:'#a99cd6',n:14});
      a.tube([[.236,.22],[.236,-.02]],{at:[x,y,0],c:p.c,n:14,ink:.02});
      if(lv>2){a.tube([[.1,.86],[.25,.86],[.25,.64],[.1,.64]],{at:[x,y,0],c:GOLD,n:14,ink:.03});a.add(new T.CircleGeometry(.12,14),{t:[x,y,.87],c:'#1b1230',ink:0});
        const f=new T.Shape();f.moveTo(0,0);f.lineTo(.5,0);f.lineTo(.12,.34);f.lineTo(0,.34);f.closePath();
        a.add(new T.ExtrudeGeometry(f,{depth:.05,bevelEnabled:false}),{r:[0,-PI/2,0],t:[x-.025,y+.2,.62],c:GOLD,ink:.03})}}
    a.mesh(tex,G);G.add(badge(p,.28,[0,.82,1.12],-.6));
    const H=lv>1?[[-.44,.42,.66],[0,0,.66],[.44,-.42,.66]]:lv>0?[[-.3,.3,.8],[.3,-.3,.8]]:[[0,0,1]];
    // wide mouth, opening forward
    const m=new T.Shape();m.moveTo(-.2,0);m.lineTo(.2,0);m.lineTo(.66,.42);m.lineTo(.66,.74);m.lineTo(-.66,.74);m.lineTo(-.66,.42);m.closePath();
    for(const[x,yaw,w]of H){const q=new T.Quaternion().setFromEuler(new T.Euler(0,yaw,0)),M=new T.Matrix4().compose(V(x,0,0),q,V(1,1,1)),Mw=new T.Matrix4().compose(V(x,0,0),q,V(w,1,1));
      b.tube([[.27,.05],[.27,-.08],[.2,-.1],[.2,-1.1]],{c:'#a99cd6',M});for(const z of[-.24,-.42,-.6,-.78])b.tube([[.18,z+.04],[.235,z+.04],[.235,z-.04],[.18,z-.04]],{c:band,ink:.02,M});
      b.add(new T.ExtrudeGeometry(m,{depth:.26,bevelEnabled:true,bevelSize:.03,bevelThickness:.03,bevelSegments:1}),{r:[-PI/2,0,0],t:[0,-.13,-.98],c:p.c,M:Mw});b.add(new T.BoxGeometry(1.36,.34,.12),{t:[0,0,-1.74],c:trim,M:Mw})}
    const k=b.mesh(tex);k.position.y=.5;G.add(k);return{group:G,kick:k,muzzle:[0,.5,-1.9],shadow:[1.8,3.2,-.35]}}}};
return{D,pattern,kinds:Object.keys(D),build(kind,p){const r=D[kind].build(p);r.hit=0;
  r.step=(dt)=>{r.hit=Math.max(0,r.hit-dt*9);const q=r.hit;r.kick.position.z=q*.2;r.kick.scale.set(1+q*.07,1+q*.07,1-q*.1)};return r}}};
  const SHOOT = Shooters(T, () => tex(can(8, 8, () => {}))), toLin = v => v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4);
  const carCache = new Map(), cars = new T.Group(), BSC = 30, BZ = -14;
  function blaster(m, av, lv) {
    const key = m.c + '|' + m.p + '|' + m.e + '|' + lv; let r = carCache.get(key); if (r) return r;
    if (carCache.size > 30) { for (const v of carCache.values()) { cars.remove(v.group); v.group.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); } carCache.clear(); }
    r = SHOOT.build('blaster', { c: m.c, p: m.p, lv, face: av ? tex(av) : null });
    r.group.traverse(o => { if (!o.isMesh) return; const mt = o.material; mt.toneMapped = false; if (mt.map) { mt.map.colorSpace = T.SRGBColorSpace; mt.map.needsUpdate = true; }
      const c = o.geometry.attributes.color; if (c) for (let j = 0; j < c.array.length; j++) c.array[j] = toLin(c.array[j]); });
    r.group.scale.setScalar(BSC); r.group.rotation.y = PI; cars.add(r.group); carCache.set(key, r); return r;
  }
  function drive(S, p) {
    const L = p.team ? p.G : [S], on = new Set();
    for (const T_ of L) {
      if (T_.out && !p.team) continue; const m = p.mem(T_); if (!m) continue;
      const lv = p.bl(T_), r = blaster(m, p.av(m), lv), q = T_.mf > 0 ? Math.min(1, T_.mf / .07) : 0;
      r.kick.position.z = q * .2; r.kick.scale.set(1 + q * .07, 1 + q * .07, 1 - q * .1);
      r.group.position.set(-T_.lx, 0, BZ); r.group.scale.setScalar(BSC * (L.length > 3 ? .78 : L.length > 1 ? .88 : 1)); on.add(r.group); blob(T_.lx, BZ - 4, lv > 1 ? 62 : 44, 70);
    }
    for (const g of cars.children) g.visible = on.has(g);
    // helpers
    const n = { buddy: 0, leo: 0 };
    for (const T_ of L) for (const u of T_.units) {
      if (!u.champ) continue; const k = p.hk(u.m); if (!k || n[k] >= 8) continue;
      if (u.ph == null) u.ph = Math.random() * TAU;
      place(pets[k], n[k]++, u.x, u.z, PAPER[k].size, 0, u.ph); blob(u.x, u.z, 30);
    }
    for (const k in pets) { const m = pets[k]; m.count = n[k]; send(m.instanceMatrix, n[k]); send(m.geometry.attributes.aPhase, n[k]); m.userData.U.uT.value = performance.now() / 1000 * TAU * m.userData.P.rate; m.userData.U.uMode.value = p.calm ? 0 : 1; }
  }

  // ---------- the game's camera: at z = -D, h high, looking down the hall, horizon at yH ----------
  const cam = new T.PerspectiveCamera(), FLIP = new T.Matrix4().makeScale(-1, -1, 1);
  function camSet(p, rot) {
    const f = p.K * p.D, h = p.dY / p.K, n = 2;
    cam.position.set(0, h, -p.D); cam.up.set(0, 1, 0); cam.lookAt(0, h, 0); cam.updateMatrixWorld();
    // the game's x runs to the screen's right; looking down +z, three.js has -x on the right, so x is mirrored when placing things
    cam.projectionMatrix.makePerspective(-(p.VW / 2) / f * n, (p.VW / 2) / f * n, p.yH / f * n, -(p.VH - p.yH) / f * n, n, 6000);
    if (rot) cam.projectionMatrix.premultiply(FLIP);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }
  const M = new T.Matrix4(), Q = new T.Quaternion(), E3 = new T.Euler(), V = new T.Vector3(), S3 = new T.Vector3(), Y180 = PI;
  // instance matrices are written straight into the buffer (turned to face the camera, a little roll, then scaled):
  // the same numbers Matrix4.compose gives, without the quaternion work, which adds up over a thousand cards on the TV
  function put(a, i, x, y, z, sx, sy, sz, roll) {
    const c = roll ? Math.cos(roll) : 1, s = roll ? Math.sin(roll) : 0, o = i * 16;
    a[o] = -c * sx; a[o + 1] = s * sx; a[o + 2] = 0; a[o + 3] = 0; a[o + 4] = s * sy; a[o + 5] = c * sy; a[o + 6] = 0; a[o + 7] = 0;
    a[o + 8] = 0; a[o + 9] = 0; a[o + 10] = -sz; a[o + 11] = 0; a[o + 12] = -x; a[o + 13] = y; a[o + 14] = z; a[o + 15] = 1;
  }
  function place(mesh, i, x, z, size, roll, ph) {
    const s = size / mesh.userData.P.w; put(mesh.instanceMatrix.array, i, x, 0, z, s, s, s, roll || 0); mesh.geometry.attributes.aPhase.array[i] = ph;
  }
  // Send the GPU only the cards in use: the buffers have room for far more than one picture needs, and sending all of it cost 170 KB each time.
  const send = (at, n) => { at.clearUpdateRanges(); if (n > 0) { at.addUpdateRange(0, n * at.itemSize); at.needsUpdate = true; } };
  let nb = 0; const blob = (x, z, r, d) => { if (nb >= CAP + 80) return; const a = blobs.instanceMatrix.array, o = nb++ * 16; a.fill(0, o, o + 16); a[o] = r; a[o + 5] = 1; a[o + 10] = d || r; a[o + 12] = -x; a[o + 13] = .6; a[o + 14] = z; a[o + 15] = 1; };
  function lane(S, p, t) {
    const n = { bunny: 0, sock: 0 }; nb = 0;
    for (const e of S.en.act || S.en) { // act: the ones close enough to draw
      if (e.z > p.ZF) continue; const kind = e.sock ? 'sock' : 'bunny', m = crowd[kind]; if (n[kind] >= CAP) continue;
      if (e.ph == null) e.ph = Math.random() * TAU;
      const fz = 1 + Math.min(.6, e.z / 1300), size = (e.giant ? 60 : m.userData.P.size) * fz, f = e.fl > 0 ? Math.min(1, e.fl / .12) : 0, hs = e.hs || 0;
      place(m, n[kind]++, e.x + hs * size * .14 * f + Math.sin(e.w) * 2, e.z, size, -hs * .32 * f, e.ph);
      blob(e.x, e.z, size * .8);
    }
    for (const k in crowd) { crowd[k].count = n[k]; send(crowd[k].instanceMatrix, n[k]); send(crowd[k].geometry.attributes.aPhase, n[k]); crowd[k].userData.U.uT.value = t * TAU * crowd[k].userData.P.rate; crowd[k].userData.U.uMode.value = p.calm ? 0 : 1; }
    const b = S.boss, bk = BOSS[p.wi];
    for (const k of BOSS) bosses[k].count = 0;
    if (b && b.boss && b.z < p.ZF) {
      const m = bosses[bk], dy = b.dying ? performance.now() : 0, lv = b.lv || 0, sq = 1 + Math.sin(S.t * 7) * .05;
      place(m, 0, b.x + (dy ? Math.sin(dy / 18) * 5 : 0) + lv * 9, b.z, m.userData.P.size, -(Math.sin(S.t * 3.5) * .06 + lv * .11), 0);
      m.count = 1; m.instanceMatrix.needsUpdate = true; m.userData.U.uT.value = t * TAU * m.userData.P.rate; m.userData.U.uMode.value = p.calm ? 0 : 1;
      blob(b.x, b.z, 130 * sq);
    }
  }

  // ---------- balls: the game's own ball pictures (its atlas) on camera-facing cards, one draw call ----------
  const BCAP = 1400, ballGeo = new T.PlaneGeometry(1, 1).translate(0, .5, 0), aUv = new T.InstancedBufferAttribute(new Float32Array(BCAP * 4), 4);
  ballGeo.setAttribute('aUv', aUv);
  const ballMat = new T.MeshBasicMaterial({ alphaTest: .5, side: T.DoubleSide, toneMapped: false });
  ballMat.onBeforeCompile = s => { s.vertexShader = 'attribute vec4 aUv;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = uv * aUv.zw + aUv.xy;\n#endif'); };
  const balls = new T.InstancedMesh(ballGeo, ballMat, BCAP); balls.frustumCulled = false; balls.count = 0;
  let atlasC = null;
  function shoot(S, p) {
    const A = p.atlas; if (A.c !== atlasC) { ballMat.map?.dispose(); ballMat.map = tex(A.c); ballMat.needsUpdate = true; atlasC = A.c; }
    const W = A.c.width, H = A.c.height, L = p.team ? p.G : [S]; let n = 0, tot = 0;
    for (const T_ of L) tot += T_.units.length;
    // a big crowd draws every k-th ball past the front rows (as Classic does), so the per-frame work stays flat
    const k = tot > 360 ? Math.ceil(tot / 360) : 1;
    for (const T_ of L) for (const u of T_.units) {
      if (u.champ || n >= BCAP || k > 1 && u.z > 160 && (u.id | 0) % k) continue; const e = A.map[p.UK[u.k | 0][u.m]]; if (!e) continue; const r = e[0];
      const z = 16 * (u.born > 0 ? 1 + u.born * 3.5 : 1) * (u.h > 1 ? .8 : 1) * (1 + .16 * (u.tr | 0)), half = u.h ? .5 : 1;
      aUv.setXYZW(n, r[0] / W, 1 - (r[1] + r[3]) / H, r[2] / W * half, r[3] / H);
      put(balls.instanceMatrix.array, n++, u.x, -z * .14, u.z, z * half, z, 1, 0);
    }
    balls.count = n; send(balls.instanceMatrix, n); send(aUv, n);
  }
  // ---------- gates and soap bubbles: the game's own pictures on standing cards ----------
  const gTx = new Map(), gPool = [], gGroup = new T.Group();
  // new pictures cost a texture upload, which is slow on the TV: at most 3 a frame (a card keeps its old picture meanwhile),
  // and when the cache is full only the oldest quarter is dropped
  let ups = 0; const trim = (mp, cap) => { if (mp.size <= cap) return; let n = mp.size >> 2; for (const [k, v] of mp) { v.dispose(); mp.delete(k); if (--n <= 0) break; } };
  const gTex = (c, old) => { let t = gTx.get(c); if (t) { gTx.delete(c); gTx.set(c, t); return t; } if (old && ups >= 2) return old; ups++; trim(gTx, 160); t = tex(c); gTx.set(c, t); return t; };
  // standing cards are batched by picture: a row of identical soap bubbles is one draw call
  // standing cards are batched by picture: a row of identical soap bubbles is one draw call.
  // Each picture keeps the same mesh from frame to frame, so its texture is rarely swapped (a swap costs the renderer a material check).
  const SB = 24, sGeo = new T.PlaneGeometry(1, 1).translate(0, .5, 0), sPool = [], sBy = new Map(), sOwn = new Map();
  let sFrame = 0;
  const sMesh = () => { const m = new T.InstancedMesh(sGeo, new T.MeshBasicMaterial({ transparent: true, alphaTest: .08, side: T.DoubleSide, toneMapped: false }), SB); m.frustumCulled = false; m.userData.f = -1; gGroup.add(m); sPool.push(m); return m; };
  function stand(S, p) {
    const L = p.gates(S); sFrame++; sBy.clear();
    for (const q of L) {
      let b = sBy.get(q.c);
      if (!b || b.count >= SB) {
        let m = sOwn.get(q.c);
        if (!m || m.userData.f === sFrame) { m = null; for (const k of sPool) if (k.userData.f !== sFrame && !(k.userData.c && sBy.has(k.userData.c))) { m = k; break; } if (!m) m = sMesh(); }
        if (m.userData.c !== q.c) { if (sOwn.get(m.userData.c) === m) sOwn.delete(m.userData.c); m.userData.c = q.c; if (!sOwn.has(q.c)) sOwn.set(q.c, m); }
        const t = gTex(q.c, m.material.map); if (m.material.map !== t) { const was = m.material.map; m.material.map = t; if (!was) m.material.needsUpdate = true; }
        m.userData.f = sFrame; m.count = 0; m.visible = true; b = m; sBy.set(q.c, m);
      }
      put(b.instanceMatrix.array, b.count++, q.x, q.y, q.z, q.w, q.h, 1, 0); b.instanceMatrix.needsUpdate = true;
      blob(q.x, q.z, q.sh, 14);
    }
    for (const m of sPool) if (m.userData.f !== sFrame) m.visible = false;
  }
  function finish(bx) { blobs.count = bx.nbl ? 0 : nb; send(blobs.instanceMatrix, nb); if (bx.ne) { for (const k in crowd) crowd[k].count = 0; for (const k in bosses) bosses[k].count = 0; } }
  // gate pictures: meshes handed out in order each frame (the v3.55 way, still the default). stand() below keeps one mesh per picture; bench switch 'kept gate meshes' (sg) tries it
  const sP0 = [];
  function stand0(S, p) {
    const L = p.gates(S); let n = 0; sBy.clear();
    for (const q of L) {
      let b = sBy.get(q.c);
      if (!b || b.count >= SB) {
        let m = sP0[n]; if (!m) { m = sP0[n] = new T.InstancedMesh(sGeo, new T.MeshBasicMaterial({ transparent: true, alphaTest: .08, side: T.DoubleSide, toneMapped: false }), SB); m.frustumCulled = false; gGroup.add(m); }
        const t = gTex(q.c, m.material.map); if (m.material.map !== t) { const was = m.material.map; m.material.map = t; if (!was) m.material.needsUpdate = true; } // only a first picture needs the material checked again
        m.count = 0; m.visible = true; b = m; sBy.set(q.c, m); n++;
      }
      put(b.instanceMatrix.array, b.count++, q.x, q.y, q.z, q.w, q.h, 1, 0); b.instanceMatrix.needsUpdate = true;
      blob(q.x, q.z, q.sh, 14);
    }
    for (let i = n; i < sP0.length; i++) sP0[i].visible = false;
  }
  // ---------- sparks: little paper scraps with an ink edge, all in one draw call, over everything else ----------
  const PCAP = 160, pGeo = new T.PlaneGeometry(1, 1), pCol = new T.InstancedBufferAttribute(new Float32Array(PCAP * 4), 4), pRgb = new Map(); pGeo.setAttribute('aCol', pCol);
  const pMat = new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, toneMapped: false,
    vertexShader: 'attribute vec4 aCol;varying vec4 vC;varying vec2 vP;void main(){vC=aCol;vP=position.xy*2.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec4 vC;varying vec2 vP;void main(){gl_FragColor=vec4(max(abs(vP.x),abs(vP.y))>.69?vec3(.106,.071,.188):vC.rgb,vC.a);}' });
  const hexOf = h => { const d = h.length === 4 ? [1, 2, 3].map(i => h[i] + h[i]) : [1, 3, 5].map(i => h.slice(i, i + 2)); return d.map(v => parseInt(v, 16) / 255); };
  const sparks = new T.InstancedMesh(pGeo, pMat, PCAP); sparks.frustumCulled = false; sparks.count = 0; sparks.renderOrder = 50;
  function scraps(S) {
    let n = 0; const a = pCol.array;
    for (const q of S.parts) {
      if (n >= PCAP) break; const al = Math.min(1, q.life * 2.5); if (al <= 0) continue;
      let c = pRgb.get(q.c); if (!c) pRgb.set(q.c, c = hexOf(q.c));
      const z = 6.4 * (1 + Math.min(1.2, q.z / 600)) * (q.s || 1); a[n * 4] = c[0]; a[n * 4 + 1] = c[1]; a[n * 4 + 2] = c[2]; a[n * 4 + 3] = al;
      put(sparks.instanceMatrix.array, n++, q.x, q.y, q.z, z, z, 1, 0);
    }
    sparks.count = n; send(sparks.instanceMatrix, n); send(pCol, n);
  }
  // Kitchen mats lie on the 3D floor (so the enemies walk over them); the game paints each one from above
  const mats = new T.Group(), matTx = new Map(), matPool = [];
  const matTex = (c, old) => { let t = matTx.get(c); if (t) { matTx.delete(c); matTx.set(c, t); return t; } if (old && ups >= 2) return old; ups++; trim(matTx, 80); t = tex(c); matTx.set(c, t); return t; };
  function lay(S, p) {
    let n = 0;
    if (p.mat) for (const g of S.gates) {
      if (g.t === 'b' || g.rs > 0 || g.z >= 1120 || g.z < -p.MD) continue;
      let m = matPool[n]; if (!m) { m = matPool[n] = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), new T.MeshBasicMaterial({ transparent: true, toneMapped: false })); m.scale.x = -1; mats.add(m); }
      const c = p.mat(g), t = matTex(c, m.material.map); if (m.material.map !== t) { const was = m.material.map; m.material.map = t; if (!was) m.material.needsUpdate = true; }
      const pu = p.bnc ? p.bnc(g) : 1; m.position.set(-g.x, .4, g.z); m.scale.set(-g.w * pu, 1, p.MD * 2 * pu); m.material.opacity = Math.min(1, g.z / 60); m.visible = true; n++;
    }
    for (let i = n; i < matPool.length; i++) matPool[i].visible = false;
  }
  let curRoom = null;
  window.hhPaper = {
    ok: true,
    // p: { G, views, VW, VH, FW, FH, K, yH, dY, D, RW, ZF, dpr, wi, night, calm }
    frame(p) {
      ups = 0; const t = performance.now() / 1000, d = p.dpr, bx = p.bx || {}, w = Math.floor(p.FW * d), h = Math.floor(p.FH * d);
      if (cv3.width !== w || cv3.height !== h || R.getPixelRatio() !== d) { R.setPixelRatio(d); R.setSize(p.FW, p.FH, true); }
      R.setScissorTest(false); R.setClearColor('#170d29', 1); R.clear();
      const rm = room(p.wi, p.RW, p.ZF, p.night);
      if (curRoom !== rm) { if (curRoom) scene.remove(curRoom); scene.add(rm); curRoom = rm; scene.background = rm.userData.bg; }
      if (actors.parent !== scene) scene.add(actors, mats, balls, gGroup, cars, sparks);
      R.setScissorTest(true);
      p.G.forEach((S, i) => {
        const v = p.views[i]; if (!v) return;
        const y = p.FH - v.y - p.VH; R.setViewport(v.x, y, p.VW, p.VH); R.setScissor(v.x, y, p.VW, p.VH);
        camSet(p, v.rot); lane(S, p, t); if (bx.ng) { for (const m of matPool) m.visible = false; for (const m of sPool) m.visible = false; for (const m of sP0) m.visible = false; } else { lay(S, p); if (!bx.sg) { for (const m of sPool) m.visible = false; stand0(S, p); } else { for (const m of sP0) m.visible = false; stand(S, p); } } if (bx.nb) balls.count = 0; else shoot(S, p); drive(S, p); if (bx.os) sparks.count = 0; else scraps(S); finish(bx); R.clear(); R.render(scene, cam);
      });
      R.setScissorTest(false);
    },
    calls() { return R.info.render.calls; },
  };
})();
