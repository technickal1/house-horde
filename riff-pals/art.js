// Riff Pals art, all drawn in code in House Horde's paper style: flat cut-out cards with dark ink outlines, a white paper
// rim and a soft drop shadow, no lighting. Everything is drawn once into small canvases (cards) and then only copied
// each frame, which keeps the Chromecast fast.
'use strict';
(function (root) {
  const INK = '#1b1230', PAPER = '#fff7ee', TAU = Math.PI * 2;
  const can = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

  // Shape colours, each with its own pattern so colour is never the only clue (works in greyscale too).
  const SHAPE_STYLE = [
    { name: 'Left', fill: '#ffc83d', pat: 'stripes', ink2: '#e08a00' },
    { name: 'Up', fill: '#ff6f91', pat: 'dots', ink2: '#ffe3ea' },
    { name: 'Right', fill: '#4fa3ff', pat: 'waves', ink2: '#d6ecff' },
  ];

  // The crew: a pup for each player, in the party kit's first six colors (the same player is the same color in every
  // game). The mark on the cap and the name say who it is without the color. Blue, yellow and the rest also belong to
  // the arrows, so the pups stay beside the lanes and never on them.
  const PUPS = [
    { name: 'Berry', cap: '#414bc1', mark: 'disc' }, { name: 'Pepper', cap: '#a23304', mark: 'square' }, { name: 'Lemon', cap: '#fffe30', mark: 'triangle' },
    { name: 'Minty', cap: '#a1fffb', mark: 'diamond' }, { name: 'Plum', cap: '#9689ff', mark: 'star' }, { name: 'Olive', cap: '#b09928', mark: 'hexagon' },
  ];
  const ring = (n, inner, at = -90) => Array.from({ length: inner ? n * 2 : n }, (_, i) => { const a = (at + i * 360 / (inner ? n * 2 : n)) * Math.PI / 180, r = inner && i % 2 ? inner : 1; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const MARKS = { disc: ring(28), square: ring(4, 0, 45), triangle: ring(3), diamond: ring(4), star: ring(5, 0.48), hexagon: ring(6, 0, 0) };

  // ---------- paths in a unit box (centre 0,0, about -1..1) ----------
  // One chunky arrow pointing up (a wide head over a short thick stem), turned for left and right.
  const ARROW = [[0, -1], [0.98, 0.02], [0.42, 0.02], [0.42, 0.96], [-0.42, 0.96], [-0.42, 0.02], [-0.98, 0.02]];
  const arrowPath = turn => x => {
    x.save(); x.rotate(turn); x.beginPath(); ARROW.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); x.restore();
  };
  const PATHS = [arrowPath(-Math.PI / 2), arrowPath(0), arrowPath(Math.PI / 2)];
  const SHINE = [[-0.42, -0.3], [-0.34, -0.42], [-0.5, -0.22]]; // a small paper shine on each arrow's upper left

  function pattern(x, kind, color, k) {
    x.save(); x.strokeStyle = color; x.fillStyle = color;
    if (kind === 'stripes') { x.lineWidth = 0.13; for (let i = -3; i <= 3; i += 0.36) { x.beginPath(); x.moveTo(i - 1, -1.2); x.lineTo(i + 1, 1.2); x.stroke(); } }
    else if (kind === 'dots') { for (let r = -1, row = 0; r <= 1.1; r += 0.34, row++) for (let c = -1.2 + (row % 2) * 0.17; c <= 1.2; c += 0.34) { x.beginPath(); x.arc(c, r, 0.085, 0, TAU); x.fill(); } }
    else if (kind === 'waves') { x.lineWidth = 0.11; x.lineCap = 'round'; for (let r = -1.1; r <= 1.1; r += 0.33) { x.beginPath(); for (let c = -1.2; c <= 1.2; c += 0.05) x.lineTo(c, r + Math.sin(c * 7) * 0.07); x.stroke(); } }
    x.restore();
  }

  // A shape sticker, px wide. look: 'full' (coloured), 'ghost' (paper with a dashed outline: a note still to play),
  // 'dim' (a missed note, greyed). Cached by size and look.
  const shapeCache = new Map();
  function shape(s, px, look = 'full') {
    px = Math.max(8, Math.round(px));
    const key = s + ':' + px + ':' + look;
    if (shapeCache.has(key)) return shapeCache.get(key);
    const pad = px * 0.16, c = can(px + pad * 2, px + pad * 2), x = c.getContext('2d'), st = SHAPE_STYLE[s];
    const k = px / 2 * 0.92, inkW = Math.max(2, px * 0.07);
    x.translate(c.width / 2, c.height / 2); x.lineJoin = 'round'; x.lineCap = 'round';
    const path = () => { x.save(); x.scale(k, k); PATHS[s](x); x.restore(); };
    if (look !== 'ghost') { x.save(); x.translate(px * 0.03, px * 0.05); path(); x.fillStyle = 'rgba(27,18,48,.28)'; x.lineWidth = inkW * 2.6; x.strokeStyle = 'rgba(27,18,48,.28)'; x.stroke(); x.fill(); x.restore(); }
    path(); x.lineWidth = inkW * 2.6; x.strokeStyle = PAPER; x.stroke();
    if (look === 'ghost') {
      path(); x.fillStyle = 'rgba(255,247,238,.92)'; x.fill();
      x.save(); path(); x.clip(); x.scale(k, k); x.globalAlpha = 0.35; pattern(x, st.pat, st.pat === 'stripes' ? st.ink2 : st.fill, k); x.restore();
      x.setLineDash([inkW * 1.4, inkW * 1.2]); path(); x.lineWidth = inkW; x.strokeStyle = INK; x.stroke(); x.setLineDash([]);
    } else {
      path(); x.fillStyle = look === 'dim' ? '#b9b3c4' : st.fill; x.fill();
      x.save(); path(); x.clip(); x.scale(k, k); pattern(x, st.pat, look === 'dim' ? '#d9d4e0' : st.ink2, k); x.restore();
      path(); x.lineWidth = inkW; x.strokeStyle = INK; x.stroke();
      if (look === 'full') { x.save(); x.scale(k, k); x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.ellipse(SHINE[s][0], SHINE[s][1], 0.14, 0.09, -0.6, 0, TAU); x.fill(); x.restore(); }
    }
    shapeCache.set(key, c);
    return c;
  }

  // ---------- characters ----------
  // Each character is drawn on a 256 x 320 card, feet at the bottom centre (128, 306). Faces: 'idle', 'sing', 'worry'.
  const W = 256, H = 320;
  function ink(x, w) { x.lineWidth = w; x.strokeStyle = INK; x.stroke(); }
  const ell = (x, cx, cy, rx, ry, rot = 0) => { x.beginPath(); x.ellipse(cx, cy, rx, ry, rot, 0, TAU); };
  const sh = (x, path, fill, w = 7) => { path(); x.fillStyle = fill; x.fill(); ink(x, w); };
  function eye(x, cx, cy, r, look = 0) {
    sh(x, () => ell(x, cx, cy, r, r * 1.08), '#ffffff', 5);
    x.fillStyle = INK; ell(x, cx + look * r * 0.2, cy + r * 0.18, r * 0.5, r * 0.56); x.fill();
    x.fillStyle = '#fff'; ell(x, cx + look * r * 0.2 - r * 0.18, cy, r * 0.16, r * 0.16); x.fill();
  }
  function mouth(x, cx, cy, w, face, tongue = '#ff7aa0') {
    x.lineCap = 'round'; x.lineJoin = 'round';
    if (face === 'sing') {
      x.beginPath(); x.moveTo(cx - w, cy - 4); x.quadraticCurveTo(cx, cy - 10, cx + w, cy - 4); x.quadraticCurveTo(cx + w * 0.8, cy + w * 0.95, cx, cy + w * 0.95); x.quadraticCurveTo(cx - w * 0.8, cy + w * 0.95, cx - w, cy - 4); x.closePath();
      x.fillStyle = '#5a1f3a'; x.fill(); ink(x, 6);
      x.save(); x.clip(); x.fillStyle = tongue; ell(x, cx, cy + w * 0.85, w * 0.55, w * 0.38); x.fill(); x.restore();
    } else if (face === 'worry') {
      x.beginPath(); x.moveTo(cx - w * 0.7, cy + 8); for (let i = 1; i <= 6; i++) x.lineTo(cx - w * 0.7 + i * w * 1.4 / 6, cy + 8 + (i % 2 ? -7 : 0)); ink(x, 6);
    } else { x.beginPath(); x.moveTo(cx - w, cy); x.quadraticCurveTo(cx, cy + w * 0.75, cx + w, cy); ink(x, 7); }
  }
  function brows(x, pts) { x.lineCap = 'round'; pts.forEach(([a, b, c, d]) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); ink(x, 8); }); }

  function drawFrog(x, face) {
    const G = '#5fc46a', G2 = '#c9f07a';
    // feet
    sh(x, () => ell(x, 96, 298, 34, 13), G); sh(x, () => ell(x, 160, 298, 34, 13), G);
    // body + belly + apron
    sh(x, () => ell(x, 128, 232, 80, 70), G);
    sh(x, () => ell(x, 128, 246, 54, 48), G2, 5);
    sh(x, () => { x.beginPath(); x.moveTo(84, 206); x.lineTo(172, 206); x.lineTo(180, 286); x.quadraticCurveTo(128, 300, 76, 286); x.closePath(); }, '#fffdf7', 6);
    sh(x, () => { x.beginPath(); x.roundRect(106, 246, 44, 26, 6); }, '#ffd1dc', 4);
    // arms
    if (face === 'sing') {
      sh(x, () => ell(x, 56, 236, 16, 30, 0.5), G);
      // right arm up with a spatula
      x.save(); x.translate(204, 178); x.rotate(-0.5);
      sh(x, () => { x.beginPath(); x.roundRect(-5, -70, 10, 66, 4); }, '#9a6b46', 4);
      sh(x, () => { x.beginPath(); x.roundRect(-20, -112, 40, 46, 8); }, '#d9dde6', 5);
      x.restore();
      sh(x, () => ell(x, 200, 196, 16, 30, -0.6), G);
    } else {
      sh(x, () => ell(x, 54, 240, 16, 32, 0.35), G);
      sh(x, () => ell(x, 202, 240, 16, 32, -0.35), G);
    }
    // chef hat (behind the eye bumps)
    const hat = () => { x.beginPath(); x.moveTo(130, 52); x.arc(104, 52, 26, 0, TAU); x.moveTo(158, 38); x.arc(128, 38, 30, 0, TAU); x.moveTo(180, 52); x.arc(154, 52, 26, 0, TAU); x.rect(96, 52, 64, 34); };
    hat(); ink(x, 12); hat(); x.fillStyle = '#ffffff'; x.fill();
    x.beginPath(); x.moveTo(98, 70); x.lineTo(158, 70); ink(x, 4);
    // head
    sh(x, () => ell(x, 128, 140, 90, 58), G);
    // eye bumps
    sh(x, () => ell(x, 82, 98, 32, 30), G); sh(x, () => ell(x, 174, 98, 32, 30), G);
    x.fillStyle = G; x.fillRect(60, 104, 136, 18);
    eye(x, 82, 96, 21, face === 'worry' ? -1 : 0.5); eye(x, 174, 96, 21, face === 'worry' ? 1 : 0.5);
    if (face === 'worry') brows(x, [[60, 62, 96, 72], [196, 62, 160, 72]]);
    // cheeks + mouth
    x.fillStyle = 'rgba(255,111,145,.45)'; ell(x, 62, 152, 14, 9); x.fill(); ell(x, 194, 152, 14, 9); x.fill();
    mouth(x, 128, 146, 48, face);
  }

  function drawPup(x, face, { cap, mark } = PUPS[0]) {
    const F = '#f2c48d', F2 = '#fff0d6', E = '#b9774a';
    sh(x, () => ell(x, 100, 298, 28, 12), F); sh(x, () => ell(x, 156, 298, 28, 12), F);
    sh(x, () => ell(x, 128, 236, 64, 64), F);
    sh(x, () => ell(x, 128, 250, 40, 42), F2, 5);
    // tail
    sh(x, () => { x.beginPath(); x.moveTo(184, 252); x.quadraticCurveTo(222, 238, 214, 206); x.quadraticCurveTo(204, 236, 180, 236); x.closePath(); }, F, 6);
    if (face === 'sing') {
      sh(x, () => ell(x, 72, 236, 15, 28, 0.4), F);
      sh(x, () => ell(x, 192, 186, 15, 30, -0.9), F);
      sh(x, () => ell(x, 206, 162, 16, 15), F);
    } else {
      sh(x, () => ell(x, 72, 244, 15, 30, 0.3), F);
      sh(x, () => ell(x, 184, 244, 15, 30, -0.3), F);
    }
    // ears behind the head
    sh(x, () => ell(x, 64, 150, 24, 52, 0.25), E); sh(x, () => ell(x, 192, 150, 24, 52, -0.25), E);
    sh(x, () => ell(x, 128, 142, 72, 66), F);
    // cap in the player's colour, brim to the side
    sh(x, () => { x.beginPath(); x.moveTo(62, 108); x.quadraticCurveTo(66, 52, 128, 50); x.quadraticCurveTo(190, 52, 194, 108); x.closePath(); }, cap, 6);
    sh(x, () => { x.beginPath(); x.moveTo(170, 104); x.quadraticCurveTo(214, 96, 232, 110); x.quadraticCurveTo(208, 122, 168, 116); x.closePath(); }, cap, 6);
    sh(x, () => ell(x, 128, 50, 9, 7), '#ffffff', 4);
    sh(x, () => { x.beginPath(); MARKS[mark].forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](126 + a * 21, 84 + b * 21)); x.closePath(); }, '#ffffff', 5);
    // face
    eye(x, 102, 132, 15, face === 'worry' ? -1 : 0.4); eye(x, 154, 132, 15, face === 'worry' ? 1 : 0.4);
    if (face === 'worry') brows(x, [[86, 108, 112, 116], [170, 108, 144, 116]]);
    sh(x, () => ell(x, 128, 172, 36, 26), F2, 5);
    x.fillStyle = INK; ell(x, 128, 160, 12, 8); x.fill();
    if (face === 'sing') mouth(x, 128, 176, 18, 'sing');
    else if (face === 'worry') { x.beginPath(); x.arc(128, 184, 7, 0, TAU); x.fillStyle = '#5a1f3a'; x.fill(); ink(x, 5); x.fillStyle = '#8fd3ff'; sh(x, () => { x.beginPath(); x.moveTo(196, 108); x.quadraticCurveTo(208, 126, 196, 132); x.quadraticCurveTo(184, 126, 196, 108); }, '#8fd3ff', 4); }
    else { x.beginPath(); x.moveTo(128, 168); x.lineTo(128, 178); x.moveTo(112, 180); x.quadraticCurveTo(120, 188, 128, 178); x.quadraticCurveTo(136, 188, 144, 180); x.lineCap = 'round'; ink(x, 5); }
    x.fillStyle = 'rgba(255,111,145,.4)'; ell(x, 86, 160, 11, 7); x.fill(); ell(x, 170, 160, 11, 7); x.fill();
  }

  // Turn a drawing into a paper card: white rim around the outline, then a soft shadow, at height px.
  const charCache = new Map();
  function character(who, face, px, opt) {
    px = Math.max(16, Math.round(px));
    const key = who + ':' + face + ':' + px + ':' + (opt ?? '');
    if (charCache.has(key)) return charCache.get(key);
    const k = px / H, rim = Math.max(2, px * 0.022);
    const art = can(W * k + rim * 4, H * k + rim * 4), ax = art.getContext('2d');
    ax.translate(rim * 2, rim * 2); ax.scale(k, k); ax.lineJoin = 'round';
    if (who === 'frog') drawFrog(ax, face); else drawPup(ax, face, PUPS[opt]);
    // white silhouette for the rim
    const sil = can(art.width, art.height), sx = sil.getContext('2d');
    sx.drawImage(art, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = PAPER; sx.fillRect(0, 0, sil.width, sil.height);
    const shadow = can(art.width, art.height), hx = shadow.getContext('2d');
    hx.drawImage(art, 0, 0); hx.globalCompositeOperation = 'source-in'; hx.fillStyle = 'rgba(27,18,48,.3)'; hx.fillRect(0, 0, shadow.width, shadow.height);
    const out = can(art.width + rim * 2, art.height + rim * 2), ox = out.getContext('2d');
    ox.drawImage(shadow, rim * 1.6, rim * 2.4);
    for (let a = 0; a < TAU; a += TAU / 12) ox.drawImage(sil, rim + Math.cos(a) * rim, rim + Math.sin(a) * rim);
    ox.drawImage(art, rim, rim);
    out.footY = out.height - rim * 3; // where the feet touch the floor
    charCache.set(key, out);
    return out;
  }

  // a face for the strip's header: the head part of a character card
  function face(who, px, opt) {
    const key = 'face:' + who + ':' + px + ':' + (opt ?? '');
    if (charCache.has(key)) return charCache.get(key);
    const full = character(who, 'idle', px * 2.2, opt);
    const c = can(px * 1.3, px * 1.3), x = c.getContext('2d');
    const top = who === 'frog' ? 0.02 : 0.12;
    x.drawImage(full, (c.width - full.width) / 2, -full.height * top);
    charCache.set(key, c);
    return c;
  }

  // ---------- the kitchen (stage 1), drawn once per screen size ----------
  const WALL = ['#ffcf6b', '#ff9f7a', '#7fd6b5', '#8fb8ff', '#ffd98a', '#c7a6ff'];
  function kitchen(w, h, floorY) {
    const c = can(w, h), x = c.getContext('2d'), u = Math.min(w, h) / 100;
    // wall stripes with ink seams, like House Horde's rooms
    const sw = Math.max(40, w / 14);
    for (let i = 0, X = 0; X < w; i++, X += sw) { x.fillStyle = WALL[i % WALL.length]; x.fillRect(X, 0, sw + 1, h); x.fillStyle = INK; x.fillRect(X, 0, Math.max(2, u * 0.35), h); }
    x.fillStyle = 'rgba(255,247,238,.38)'; x.fillRect(0, 0, w, h);
    // counter back
    const cy = floorY - h * 0.2;
    const box = (X, Y, Wd, Hd, fill, r = u) => { x.beginPath(); x.roundRect(X, Y, Wd, Hd, r); x.fillStyle = fill; x.fill(); x.lineWidth = Math.max(2, u * 0.6); x.strokeStyle = INK; x.stroke(); };
    // a window with a sun
    const wx = w * 0.42, wy = floorY - h * 0.5, ww = w * 0.16, wh = h * 0.24;
    if (wy > h * 0.3) {
      box(wx, wy, ww, wh, '#bfe6ff', u * 1.2);
      x.fillStyle = '#ffe066'; x.beginPath(); x.arc(wx + ww * 0.7, wy + wh * 0.35, Math.min(ww, wh) * 0.16, 0, TAU); x.fill(); x.lineWidth = u * 0.4; x.strokeStyle = INK; x.stroke();
      x.fillStyle = INK; x.fillRect(wx + ww / 2 - u * 0.3, wy, u * 0.6, wh); x.fillRect(wx, wy + wh / 2 - u * 0.3, ww, u * 0.6);
      // little curtains
      x.fillStyle = '#ff6f91'; [wx - u, wx + ww - ww * 0.18 + u].forEach(X => { x.beginPath(); x.roundRect(X, wy - u, ww * 0.18, wh * 0.7, u); x.fill(); x.lineWidth = u * 0.4; x.strokeStyle = INK; x.stroke(); });
    }
    // shelf with jars on the left, hanging hooks on the right
    const shY = floorY - h * 0.42;
    if (shY > h * 0.32) {
      box(w * 0.04, shY, w * 0.26, h * 0.02, '#c98b52', u * 0.4);
      const jar = (X, col, hh) => { box(X, shY - hh, w * 0.04, hh, col, u * 0.8); box(X - u * 0.3, shY - hh - u * 1.4, w * 0.04 + u * 0.6, u * 1.6, '#fff4e0', u * 0.4); };
      jar(w * 0.06, '#ff9f7a', h * 0.07); jar(w * 0.12, '#7fd6b5', h * 0.09); jar(w * 0.18, '#ffd84d', h * 0.06); jar(w * 0.24, '#c7a6ff', h * 0.08);
      box(w * 0.7, shY - h * 0.02, w * 0.26, h * 0.015, '#9aa7b8', u * 0.4);
    }
    // counter: wooden top, cream doors with knobs
    box(-u, cy, w + u * 2, h * 0.035, '#d99a5b', u * 0.6);
    const dh = floorY - cy - h * 0.035;
    for (let X = w * 0.01, i = 0; X < w; X += w * 0.14, i++) { box(X, cy + h * 0.035, w * 0.13, dh, i % 3 === 1 ? '#ffe4b8' : '#fff4e0', u * 0.6); x.fillStyle = INK; x.beginPath(); x.arc(X + w * 0.065, cy + h * 0.035 + dh * 0.3, u * 0.7, 0, TAU); x.fill(); }
    // floor: red and cream checks with ink lines
    const t = Math.max(30, w / 18);
    for (let r = 0, Y = floorY; Y < h; r++, Y += t * 0.55) for (let i = 0, X = -t * (r % 2) * 0.5; X < w; i++, X += t) { x.fillStyle = (i + r) % 2 ? '#e9d2a8' : '#d44c3c'; x.fillRect(X, Y, t + 1, t * 0.55 + 1); }
    x.fillStyle = INK; x.fillRect(0, floorY - u * 0.3, w, Math.max(2, u * 0.6));
    return c;
  }

  // the pan and pancake on the counter (animated each frame, so it's tiny to draw)
  function pan(x, cx, cy, s, flip) {
    x.save(); x.translate(cx, cy); x.lineJoin = 'round'; x.lineWidth = Math.max(2, s * 0.06); x.strokeStyle = INK;
    // stove burner
    x.fillStyle = '#5b5470'; x.beginPath(); x.roundRect(-s * 0.9, -s * 0.05, s * 1.8, s * 0.22, s * 0.06); x.fill(); x.stroke();
    // handle + pan
    x.fillStyle = '#3a3350'; x.beginPath(); x.roundRect(s * 0.55, -s * 0.2, s * 0.75, s * 0.12, s * 0.05); x.fill(); x.stroke();
    x.beginPath(); x.ellipse(0, -s * 0.14, s * 0.62, s * 0.16, 0, 0, TAU); x.fillStyle = '#4a4363'; x.fill(); x.stroke();
    // pancake: up in the air on a flip, spinning
    const hgt = Math.sin(Math.min(1, flip) * Math.PI) * s * 1.1, spin = flip * Math.PI * 2;
    x.translate(0, -s * 0.2 - hgt); x.scale(1, Math.max(0.12, Math.abs(Math.cos(spin))) * 0.3);
    x.beginPath(); x.arc(0, 0, s * 0.45, 0, TAU); x.fillStyle = Math.cos(spin) > 0 ? '#f5c46b' : '#d98e3a'; x.fill(); x.lineWidth = Math.max(2, s * 0.06) / 0.3; x.stroke();
    x.restore();
  }

  root.RPArt = { INK, PAPER, PUPS, SHAPE_STYLE, shape, character, face, kitchen, pan, PATHS };
})(window);
