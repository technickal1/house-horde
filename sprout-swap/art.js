// Sprout Swap art, all drawn in code: the six garden pieces, the specials, blockers and soil.
// Every piece has its own color, outline shape and inner pattern, so they stay apart in grayscale and for
// every kind of colorblindness. Draw functions take a 2D context centered on the cell and the cell size s.
(function (root) {
  'use strict';
  const INK = '#3a2416';
  const COLORS = ['#c8193f', '#ff9238', '#ffee3a', '#7fe89a', '#4a94ff', '#7434c4']; // checked by tools/colorblind.mjs
  const DARK = ['#8a0f2a', '#c45a00', '#c79200', '#1f7a4a', '#1c55b8', '#4c1f86'];

  function outline(ctx, s, w) { ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = s * (w || 0.05); ctx.strokeStyle = INK; ctx.stroke(); }
  function shine(ctx, s, path, x, y, r) {
    ctx.save(); path(); ctx.clip();
    ctx.globalAlpha = 0.33; ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(x * s, y * s, r * s, r * s * 0.7, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function ell(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); }

  const pieces = [
    // 0 strawberry: rounded heart pointing down, leafy crown, seed dots
    (ctx, s) => {
      const path = () => {
        ctx.beginPath(); ctx.moveTo(0, 0.41 * s);
        ctx.bezierCurveTo(-0.3 * s, 0.3 * s, -0.43 * s, 0.03 * s, -0.37 * s, -0.15 * s);
        ctx.bezierCurveTo(-0.3 * s, -0.34 * s, 0.3 * s, -0.34 * s, 0.37 * s, -0.15 * s);
        ctx.bezierCurveTo(0.43 * s, 0.03 * s, 0.3 * s, 0.3 * s, 0, 0.41 * s); ctx.closePath();
      };
      path(); ctx.fillStyle = COLORS[0]; ctx.fill(); outline(ctx, s);
      shine(ctx, s, path, -0.16, -0.08, 0.13);
      ctx.fillStyle = '#ffe9a8';
      for (const [x, y] of [[-0.18, -0.06], [0, -0.1], [0.18, -0.06], [-0.1, 0.08], [0.1, 0.08], [-0.2, 0.12], [0.2, 0.12], [0, 0.22], [-0.08, 0.3], [0.08, 0.3]])
        { if (Math.abs(x) * 1.2 + y * 0.9 < 0.33) { ell(ctx, x * s, y * s, 0.028 * s, 0.04 * s); ctx.fill(); } }
      ctx.fillStyle = '#3fae3a';
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k - 2) * 0.55;
        ell(ctx, Math.cos(a) * 0.13 * s, -0.27 * s + Math.sin(a) * 0.07 * s, 0.11 * s, 0.05 * s, a); ctx.fill(); ctx.lineWidth = s * 0.03; ctx.strokeStyle = INK; ctx.stroke();
      }
    },
    // 1 carrot: tall cone, green fronds, ridge stripes
    (ctx, s) => {
      ctx.fillStyle = '#3fae3a'; ctx.strokeStyle = INK; ctx.lineWidth = s * 0.035;
      for (const a of [-0.45, 0, 0.45]) {
        ctx.save(); ctx.translate(0, -0.27 * s); ctx.rotate(a);
        ell(ctx, 0, -0.1 * s, 0.05 * s, 0.13 * s); ctx.fill(); ctx.stroke(); ctx.restore();
      }
      const path = () => {
        ctx.beginPath(); ctx.moveTo(-0.25 * s, -0.24 * s);
        ctx.quadraticCurveTo(0, -0.36 * s, 0.25 * s, -0.24 * s);
        ctx.quadraticCurveTo(0.22 * s, 0.05 * s, 0.05 * s, 0.4 * s);
        ctx.quadraticCurveTo(0, 0.45 * s, -0.05 * s, 0.4 * s);
        ctx.quadraticCurveTo(-0.22 * s, 0.05 * s, -0.25 * s, -0.24 * s); ctx.closePath();
      };
      path(); ctx.fillStyle = COLORS[1]; ctx.fill(); outline(ctx, s);
      shine(ctx, s, path, -0.1, -0.12, 0.1);
      ctx.strokeStyle = DARK[1]; ctx.lineWidth = s * 0.035;
      for (const [y, w] of [[-0.12, 0.13], [0.04, 0.1], [0.19, 0.07]]) { ctx.beginPath(); ctx.moveTo(-w * s, y * s); ctx.lineTo((w * 0.3) * s, (y + 0.02) * s); ctx.stroke(); }
    },
    // 2 sunflower: ring of petals around a brown seed center with a ring
    (ctx, s) => {
      ctx.fillStyle = COLORS[2]; ctx.strokeStyle = INK; ctx.lineWidth = s * 0.035;
      for (let k = 0; k < 10; k++) {
        const a = k / 10 * Math.PI * 2;
        ell(ctx, Math.cos(a) * 0.27 * s, Math.sin(a) * 0.27 * s, 0.14 * s, 0.075 * s, a); ctx.fill(); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(0, 0, 0.19 * s, 0, Math.PI * 2); ctx.fillStyle = '#7a4a1e'; ctx.fill(); outline(ctx, s, 0.04);
      ctx.beginPath(); ctx.arc(0, 0, 0.11 * s, 0, Math.PI * 2); ctx.strokeStyle = '#c98b47'; ctx.lineWidth = s * 0.035; ctx.stroke();
      ctx.fillStyle = '#c98b47'; ctx.beginPath(); ctx.arc(0, 0, 0.035 * s, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.35; ctx.fillStyle = '#fff'; ell(ctx, -0.07 * s, -0.08 * s, 0.05 * s, 0.03 * s, -0.6); ctx.fill(); ctx.globalAlpha = 1;
    },
    // 3 leaf: pointed oval (a diamond-ish leaf), veins
    (ctx, s) => {
      ctx.save(); ctx.rotate(0.35);
      const path = () => {
        ctx.beginPath(); ctx.moveTo(0, -0.43 * s);
        ctx.bezierCurveTo(0.38 * s, -0.2 * s, 0.32 * s, 0.26 * s, 0, 0.43 * s);
        ctx.bezierCurveTo(-0.32 * s, 0.26 * s, -0.38 * s, -0.2 * s, 0, -0.43 * s); ctx.closePath();
      };
      path(); ctx.fillStyle = COLORS[3]; ctx.fill(); outline(ctx, s);
      shine(ctx, s, path, -0.1, -0.15, 0.1);
      ctx.strokeStyle = DARK[3]; ctx.lineWidth = s * 0.035;
      ctx.beginPath(); ctx.moveTo(0, -0.33 * s); ctx.lineTo(0, 0.36 * s); ctx.stroke();
      for (const y of [-0.16, 0, 0.16]) for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, (y + 0.06) * s); ctx.lineTo(d * 0.17 * s, (y - 0.05) * s); ctx.stroke(); }
      ctx.restore();
    },
    // 4 raindrop: teardrop pointing up, a white shine streak
    (ctx, s) => {
      const path = () => {
        ctx.beginPath(); ctx.moveTo(0, -0.43 * s);
        ctx.bezierCurveTo(0.12 * s, -0.24 * s, 0.32 * s, -0.04 * s, 0.32 * s, 0.13 * s);
        ctx.arc(0, 0.13 * s, 0.32 * s, 0, Math.PI, false);
        ctx.bezierCurveTo(-0.32 * s, -0.04 * s, -0.12 * s, -0.24 * s, 0, -0.43 * s); ctx.closePath();
      };
      path(); ctx.fillStyle = COLORS[4]; ctx.fill(); outline(ctx, s);
      ctx.strokeStyle = '#fff'; ctx.globalAlpha = 0.85; ctx.lineWidth = s * 0.06; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0.13 * s, 0.2 * s, Math.PI * 1.05, Math.PI * 1.45); ctx.stroke();
      ctx.beginPath(); ctx.arc(-0.12 * s, 0.24 * s, 0.025 * s, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
      ctx.globalAlpha = 1;
    },
    // 5 grapes: three balls in a cluster, stem and leaf, a dimple shine on each
    (ctx, s) => {
      ctx.strokeStyle = INK; ctx.lineWidth = s * 0.04;
      ctx.beginPath(); ctx.moveTo(0, -0.22 * s); ctx.quadraticCurveTo(0.02 * s, -0.36 * s, 0.1 * s, -0.42 * s); ctx.strokeStyle = '#6b4423'; ctx.lineWidth = s * 0.05; ctx.stroke();
      ctx.fillStyle = '#3fae3a'; ell(ctx, 0.17 * s, -0.34 * s, 0.11 * s, 0.05 * s, -0.4); ctx.fill(); ctx.lineWidth = s * 0.03; ctx.strokeStyle = INK; ctx.stroke();
      for (const [x, y] of [[-0.17, -0.08], [0.17, -0.08], [0, 0.2]]) {
        ctx.beginPath(); ctx.arc(x * s, y * s, 0.19 * s, 0, Math.PI * 2); ctx.fillStyle = COLORS[5]; ctx.fill(); outline(ctx, s, 0.045);
        ctx.fillStyle = '#d9b8ff'; ell(ctx, (x - 0.07) * s, (y - 0.07) * s, 0.05 * s, 0.035 * s, -0.6); ctx.fill();
      }
    },
  ];

  function acorn(ctx, s) {
    const nut = () => { ctx.beginPath(); ctx.moveTo(-0.27 * s, -0.04 * s); ctx.quadraticCurveTo(-0.27 * s, 0.32 * s, 0, 0.42 * s); ctx.quadraticCurveTo(0.27 * s, 0.32 * s, 0.27 * s, -0.04 * s); ctx.closePath(); };
    nut(); ctx.fillStyle = '#c7843e'; ctx.fill(); outline(ctx, s);
    shine(ctx, s, nut, -0.1, 0.08, 0.09);
    ctx.beginPath(); ctx.ellipse(0, -0.08 * s, 0.33 * s, 0.17 * s, 0, Math.PI, 0); ctx.lineTo(0.33 * s, -0.02 * s); ctx.quadraticCurveTo(0, 0.04 * s, -0.33 * s, -0.02 * s); ctx.closePath();
    ctx.fillStyle = '#7a4a1e'; ctx.fill(); outline(ctx, s);
    ctx.strokeStyle = '#a36a30'; ctx.lineWidth = s * 0.025;
    for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(k * 0.1 * s - 0.04 * s, -0.2 * s); ctx.lineTo(k * 0.1 * s + 0.04 * s, -0.02 * s); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(0, -0.24 * s); ctx.lineTo(0.04 * s, -0.36 * s); ctx.strokeStyle = INK; ctx.lineWidth = s * 0.05; ctx.stroke();
  }

  function bloom(ctx, s) {
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * Math.PI * 2 - Math.PI / 2;
      ell(ctx, Math.cos(a) * 0.24 * s, Math.sin(a) * 0.24 * s, 0.17 * s, 0.12 * s, a);
      ctx.fillStyle = COLORS[k]; ctx.fill(); outline(ctx, s, 0.035);
    }
    ctx.beginPath(); ctx.arc(0, 0, 0.15 * s, 0, Math.PI * 2); ctx.fillStyle = '#fff8e6'; ctx.fill(); outline(ctx, s, 0.04);
    ctx.beginPath(); ctx.arc(0, 0, 0.07 * s, 0, Math.PI * 2); ctx.fillStyle = '#ffd23a'; ctx.fill();
    // sparkle
    ctx.fillStyle = '#fff';
    for (const [x, y, r] of [[0.34, -0.36, 0.05], [-0.38, 0.3, 0.04]]) { ctx.save(); ctx.translate(x * s, y * s); ctx.rotate(Math.PI / 4); ctx.fillRect(-r * s / 3, -r * s, r * s * 2 / 3, r * s * 2); ctx.fillRect(-r * s, -r * s / 3, r * s * 2, r * s * 2 / 3); ctx.restore(); }
  }

  function ladybug(ctx, s, x, y, r) {
    ctx.save(); ctx.translate(x * s, y * s);
    ctx.beginPath(); ctx.arc(0, -r * 0.75 * s, r * 0.5 * s, 0, Math.PI * 2); ctx.fillStyle = '#1c1410'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, r * s, 0, Math.PI * 2); ctx.fillStyle = '#e8262e'; ctx.fill(); outline(ctx, s, 0.04);
    ctx.beginPath(); ctx.moveTo(0, -r * s); ctx.lineTo(0, r * s); ctx.strokeStyle = '#1c1410'; ctx.lineWidth = s * 0.03; ctx.stroke();
    ctx.fillStyle = '#1c1410';
    for (const [dx, dy] of [[-0.45, -0.3], [0.45, -0.3], [-0.5, 0.3], [0.5, 0.3]]) { ctx.beginPath(); ctx.arc(dx * r * s, dy * r * s, r * 0.2 * s, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 0.5; ctx.fillStyle = '#fff'; ell(ctx, -r * 0.4 * s, -r * 0.45 * s, r * 0.2 * s, r * 0.12 * s, -0.6); ctx.fill(); ctx.globalAlpha = 1;
    ctx.restore();
  }

  // A special on top of a piece (sp 1 row sprinkler, 2 column sprinkler, 3 seed bomb, 4 ladybug)
  function special(ctx, s, sp, t) {
    if (sp === 1 || sp === 2) {
      ctx.save(); if (sp === 2) ctx.rotate(Math.PI / 2);
      ctx.beginPath(); ctx.roundRect(-0.46 * s, -0.09 * s, 0.92 * s, 0.18 * s, 0.09 * s);
      ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fill(); ctx.lineWidth = s * 0.035; ctx.strokeStyle = '#1c55b8'; ctx.stroke();
      ctx.fillStyle = '#3d8bff';
      for (const d of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(d * 0.5 * s, 0); ctx.lineTo(d * 0.32 * s, -0.13 * s); ctx.lineTo(d * 0.32 * s, 0.13 * s); ctx.closePath(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = s * 0.03; ctx.stroke();
        for (const k of [0.1, 0.2]) { ctx.beginPath(); ctx.arc(d * k * s, 0, 0.03 * s, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.restore();
    } else if (sp === 3) {
      ctx.fillStyle = '#8a5a2b'; ctx.strokeStyle = INK; ctx.lineWidth = s * 0.03;
      for (let k = 0; k < 8; k++) {
        const a = k / 8 * Math.PI * 2 + Math.PI / 8;
        ell(ctx, Math.cos(a) * 0.4 * s, Math.sin(a) * 0.4 * s, 0.07 * s, 0.045 * s, a); ctx.fill(); ctx.stroke();
      }
      // little sprout on top
      ctx.strokeStyle = '#2f8a2a'; ctx.lineWidth = s * 0.04; ctx.beginPath(); ctx.moveTo(0, -0.3 * s); ctx.lineTo(0, -0.46 * s); ctx.stroke();
      ctx.fillStyle = '#5ad14a'; ell(ctx, -0.07 * s, -0.47 * s, 0.07 * s, 0.035 * s, 0.5); ctx.fill(); ell(ctx, 0.07 * s, -0.47 * s, 0.07 * s, 0.035 * s, -0.5); ctx.fill();
    } else if (sp === 4) {
      ladybug(ctx, s, 0.24, 0.24, 0.17);
    }
  }

  // A piece with its special. t 0..5 piece, 6 acorn; sp 5 = Rainbow Bloom (no type).
  function drawPiece(ctx, s, t, sp) {
    if (sp === 5) { bloom(ctx, s); return; }
    if (t === 6) { acorn(ctx, s); return; }
    if (sp === 3) { ctx.save(); ctx.scale(0.8, 0.8); pieces[t](ctx, s); ctx.restore(); }
    else if (sp === 1 || sp === 2) { ctx.save(); ctx.scale(0.9, 0.9); pieces[t](ctx, s); ctx.restore(); }
    else pieces[t](ctx, s);
    if (sp) special(ctx, s, sp, t);
  }

  // Blockers and ground. kind: weed1, weed2, rock1, rock2, mud, vine
  function drawTile(ctx, s, kind) {
    const h = s / 2;
    if (kind === 'weed1' || kind === 'weed2') {
      const two = kind === 'weed2';
      ctx.fillStyle = two ? '#2f7a2c' : '#4f9e3e';
      ctx.beginPath(); ctx.roundRect(-h * 0.94, -h * 0.94, s * 0.94, s * 0.94, s * 0.14); ctx.fill();
      ctx.fillStyle = two ? '#1e5a1e' : '#2f7a2c';
      const tuft = (x, y, a) => {
        ctx.save(); ctx.translate(x * s, y * s); ctx.rotate(a);
        for (const [dx, hgt] of [[-0.07, 0.17], [0, 0.22], [0.07, 0.16]]) { ctx.beginPath(); ctx.moveTo(dx * s - 0.035 * s, 0); ctx.lineTo(dx * s + dx * 0.6 * s, -hgt * s); ctx.lineTo(dx * s + 0.035 * s, 0); ctx.closePath(); ctx.fill(); }
        ctx.restore();
      };
      for (const [x, y, a] of [[-0.36, -0.36, -0.8], [0.36, -0.36, 0.8], [-0.36, 0.36, -2.35], [0.36, 0.36, 2.35]]) tuft(x, y, a);
      if (two) for (const [x, y, a] of [[0, -0.42, 0], [0, 0.42, Math.PI], [-0.42, 0, -Math.PI / 2], [0.42, 0, Math.PI / 2]]) tuft(x, y, a);
      if (two) { // a dandelion in one corner: double weeds read at a glance
        ctx.fillStyle = '#ffe14a'; ctx.beginPath(); ctx.arc(0.34 * s, -0.34 * s, 0.08 * s, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = s * 0.025; ctx.strokeStyle = INK; ctx.stroke();
      }
    } else if (kind === 'weedIcon') { // the goal's picture: a dandelion standing in its weedy square
      drawTile(ctx, s, 'weed1');
      ctx.lineWidth = s * 0.03; ctx.strokeStyle = INK; ctx.fillStyle = '#a6e070';
      for (const [a, l] of [[-1.25, 0.36], [1.25, 0.36], [-0.6, 0.4], [0.6, 0.4]]) {
        ctx.save(); ctx.translate(0, 0.32 * s); ctx.rotate(a);
        ctx.beginPath(); ctx.moveTo(-0.03 * s, 0); ctx.quadraticCurveTo(-0.12 * s, -l * 0.6 * s, 0, -l * s); ctx.quadraticCurveTo(0.12 * s, -l * 0.6 * s, 0.03 * s, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      }
      ctx.lineCap = 'round'; ctx.lineWidth = s * 0.09; ctx.beginPath(); ctx.moveTo(0, 0.32 * s); ctx.lineTo(0, -0.1 * s); ctx.stroke();
      ctx.strokeStyle = '#a6e070'; ctx.lineWidth = s * 0.04; ctx.stroke();
      ctx.fillStyle = '#ffe14a'; ctx.strokeStyle = INK; ctx.lineWidth = s * 0.035;
      ctx.beginPath(); for (let k = 0; k <= 20; k++) { const a = k / 20 * Math.PI * 2, r = (k % 2 ? 0.17 : 0.24) * s; ctx.lineTo(Math.cos(a) * r, -0.17 * s + Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e8a800'; ctx.beginPath(); ctx.arc(0, -0.17 * s, 0.07 * s, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'rock1' || kind === 'rock2') {
      const big = kind === 'rock2';
      const path = () => {
        ctx.beginPath();
        const pts = [[-0.42, 0.3], [-0.44, -0.05], [-0.25, -0.38], [0.12, -0.42], [0.4, -0.2], [0.44, 0.18], [0.28, 0.4], [-0.2, 0.42]];
        pts.forEach(([x, y], k) => k ? ctx.lineTo(x * s, y * s) : ctx.moveTo(x * s, y * s)); ctx.closePath();
      };
      path(); ctx.fillStyle = big ? '#7d848b' : '#a5abb1'; ctx.fill(); outline(ctx, s);
      shine(ctx, s, path, -0.15, -0.18, 0.15);
      ctx.strokeStyle = INK; ctx.lineWidth = s * 0.03;
      if (big) { ctx.fillStyle = '#5aa84a'; ell(ctx, 0.12 * s, -0.32 * s, 0.16 * s, 0.06 * s, 0.2); ctx.fill(); }
      else { ctx.beginPath(); ctx.moveTo(-0.1 * s, -0.4 * s); ctx.lineTo(0, -0.12 * s); ctx.lineTo(-0.12 * s, 0.05 * s); ctx.lineTo(0.05 * s, 0.3 * s); ctx.stroke(); }
    } else if (kind === 'mud') {
      ctx.beginPath();
      for (let k = 0; k <= 12; k++) { const a = k / 12 * Math.PI * 2, r = (0.42 + (k % 2) * 0.05) * s; k ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fillStyle = '#6b4423'; ctx.fill(); outline(ctx, s, 0.04);
      ctx.fillStyle = '#8f5f35';
      for (const [x, y, r] of [[-0.14, -0.1, 0.09], [0.15, 0.05, 0.07], [-0.02, 0.2, 0.05]]) { ctx.beginPath(); ctx.arc(x * s, y * s, r * s, 0, Math.PI * 2); ctx.fill(); }
    } else if (kind === 'vine') {
      ctx.strokeStyle = '#1f6b2a'; ctx.lineWidth = s * 0.07; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-0.46 * s, -0.3 * s); ctx.bezierCurveTo(-0.1 * s, -0.1 * s, 0.1 * s, 0.1 * s, 0.46 * s, 0.3 * s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-0.46 * s, 0.3 * s); ctx.bezierCurveTo(-0.1 * s, 0.1 * s, 0.1 * s, -0.1 * s, 0.46 * s, -0.3 * s); ctx.stroke();
      ctx.fillStyle = '#4fc04a';
      for (const [x, y, a] of [[-0.25, -0.24, 0.6], [0.26, 0.24, 0.6], [-0.26, 0.24, -0.6], [0.25, -0.24, -0.6]]) { ell(ctx, x * s, y * s, 0.08 * s, 0.04 * s, a); ctx.fill(); }
    }
  }

  // The little pictures on a start card: what to do, an arrow, what you get. Each side is rows of cells: a-f a plain piece,
  // . nothing, _ bare soil, r rock, R big rock; an uppercase A-F stands on weeds. `swap` marks the two that change places.
  // `gives` is a special instead of rows: [piece, special]. The same drawing serves the TV and every phone.
  const HOW = {
    swap: { do: ['ccb', '..c'], swap: [2, 0, 2, 1], to: ['ccc'] },
    weed: { do: ['EEE'], to: ['___'] },
    row: { do: ['aaaa'], gives: [0, 1] },
    bug: { do: ['ee', 'ee'], gives: [4, 4] },
    bomb: { do: ['b..', 'b..', 'bbb'], gives: [1, 3] },
    bloom: { do: ['ddddd'], gives: [0, 5] },
    rock: { do: ['raaa'], to: ['____'] },
    rock2: { do: ['R'], to: ['r'], then: ['_'] },
  };
  const howSize = kind => {
    const h = HOW[kind]; if (!h) return null;
    const parts = [h.do, h.gives ? ['g'] : h.to].concat(h.then ? [h.then] : []);
    return { w: parts.reduce((n, p) => n + p[0].length, 0) + (parts.length - 1) * 1.1 + (h.swap ? 0.6 : 0), h: Math.max(...parts.map(p => p.length)), parts };
  };
  // draws it from the top left corner, s to a cell
  function drawHow(ctx, s, kind) {
    const z = howSize(kind), h = HOW[kind]; if (!z) return;
    let x = 0;
    z.parts.forEach((rows, n) => {
      const y0 = (z.h - rows.length) / 2;
      rows.forEach((row, r) => [...row].forEach((ch, c) => {
        if (ch === '.') return;
        const at = f => { ctx.save(); ctx.translate((x + c + 0.5) * s, (y0 + r + 0.5) * s); f(); ctx.restore(); };
        ctx.fillStyle = (r + c) % 2 ? '#7d5030' : '#8a5a35'; ctx.fillRect((x + c) * s, (y0 + r) * s, s + 0.5, s + 0.5);
        if (ch === 'g') return at(() => drawPiece(ctx, s * 0.92, h.gives[0], h.gives[1]));
        if (ch === '_') return;
        if (ch === 'r' || ch === 'R') return at(() => drawTile(ctx, s, ch === 'R' ? 'rock2' : 'rock1'));
        const t = 'abcdef'.indexOf(ch.toLowerCase());
        if (ch !== ch.toLowerCase()) at(() => drawTile(ctx, s * 1.04, 'weed1'));
        at(() => drawPiece(ctx, s * 0.92, t, 0));
      }));
      if (h.swap && n === 0) { // the two pieces that change places
        const [ax, ay, bx, by] = h.swap, X = (x + (ax + bx) / 2 + 1.3) * s, Y = (y0 + (ay + by) / 2 + 0.5) * s;
        ctx.strokeStyle = INK; ctx.lineWidth = s * 0.11; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(X, Y - s * 0.5); ctx.lineTo(X, Y + s * 0.5);
        for (const d of [-1, 1]) { ctx.moveTo(X - s * 0.18, Y + d * s * 0.3); ctx.lineTo(X, Y + d * s * 0.5); ctx.lineTo(X + s * 0.18, Y + d * s * 0.3); }
        ctx.stroke();
      }
      x += rows[0].length;
      if (n < z.parts.length - 1) {
        const wide = h.swap && n === 0 ? 0.6 : 0, ax = (x + 0.2 + wide) * s, w = 0.7 * s, y = z.h / 2 * s;
        ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(ax, y - s * 0.09); ctx.lineTo(ax + w * 0.5, y - s * 0.09); ctx.lineTo(ax + w * 0.5, y - s * 0.28); ctx.lineTo(ax + w, y); ctx.lineTo(ax + w * 0.5, y + s * 0.28); ctx.lineTo(ax + w * 0.5, y + s * 0.09); ctx.lineTo(ax, y + s * 0.09); ctx.closePath(); ctx.fill();
        x += 1.1 + wide;
      }
    });
  }

  const api = { drawHow, howSize, COLORS, DARK, INK, drawPiece, drawTile, ladybug };
  root.SSArt = api;
})(typeof self !== 'undefined' ? self : this);
