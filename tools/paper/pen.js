// Every paper cut-out in the game, drawn in code onto one big sheet (the atlas).
// Units: 100 = 1 metre in the game. 0,0 is where the piece stands on the grass; up is negative y.
// cut() lays one piece of paper on the ones below it: a small hard shadow, a flat fill, a thin ink line.
// Each finished piece then gets the thick ink outline all the way round, like the House Horde cut-outs.
export const INK = '#1b1230', CREAM = '#fff4e0', TAU = Math.PI * 2;
export const shade = (h, k) => { const n = parseInt(h.slice(1), 16), t = k > 0 ? 255 : 0, a = Math.abs(k); return '#' + [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v * (1 - a) + t * a).toString(16).padStart(2, '0')).join(''); };

export let g; // the drawing we are working on
export const pen = c => { g = c; };
export const path = d => typeof d === 'string' ? new Path2D(d) : d;
export function cut(d, fill, w = 4.5, lift = 5) {
  const p = path(d);
  if (lift) { g.save(); g.globalCompositeOperation = 'source-atop'; g.translate(lift * 0.5, lift); g.fillStyle = 'rgba(27,18,48,.26)'; g.fill(p); g.restore(); }
  g.fillStyle = fill; g.fill(p); if (w) { g.lineWidth = w; g.strokeStyle = INK; g.stroke(p); } return p;
}
export const ell = (x, y, rx, ry = rx, r = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, r, 0, TAU); return p; };
export const box = (x, y, w, h, r = 4) => { const p = new Path2D(); p.roundRect(x, y, w, h, r); return p; };
export const line = (d, c = INK, w = 4.5) => { g.lineWidth = w; g.strokeStyle = c; g.stroke(path(d)); };
export const flat = (d, c) => { g.fillStyle = c; g.fill(path(d)); };
export const inside = (p, f) => { g.save(); g.clip(path(p)); f(); g.restore(); };
export const both = f => { f(1); g.save(); g.scale(-1, 1); f(-1); g.restore(); };
export const star = (x, y, r, q = 0.48, n = 5, a0 = -Math.PI / 2) => { const p = new Path2D(); for (let i = 0; i < n * 2; i++) { const a = a0 + i / n * Math.PI, k = i % 2 ? r * q : r; p.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } p.closePath(); return p; };
export const eyes = (dx, y, r, look = 0) => { for (const s of [-1, 1]) { cut(ell(s * dx, y, r, r * 1.12), '#fff', 4, 0); flat(ell(s * dx - s * r * 0.2 + look, y + r * 0.12, r * 0.52, r * 0.62), INK); flat(ell(s * dx - s * r * 0.2 - r * 0.2 + look, y - r * 0.18, r * 0.2), '#fff'); } };
export const scallop = (x0, x1, y, r, n) => { let d = `M${x0} ${y - 60}V${y}`; const w = (x1 - x0) / n; for (let i = 0; i < n; i++) d += `q${w / 2} ${r} ${w} 0`; return d + `V${y - 60}Z`; };
export const words = (s, x, y, size, fill, stroke = INK, w = 12) => { g.font = `900 ${size}px "HH Round",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; if (w) { g.lineWidth = w; g.strokeStyle = stroke; g.strokeText(s, x, y); } g.fillStyle = fill; g.fillText(s, x, y); };

// ---------- the sheet ----------
// name: [draw, width, height above the ground, below the ground, pixels per metre, outline]
// Each piece goes on one or more sheets: 'base' is always loaded, the others hold what only one yard needs.
export const LIST = {}; let sheet = 'base';
export const on = (s, f) => { const was = sheet; sheet = s; f(); sheet = was; };
export const add = (name, w, up, down, f, px = 110, out = 6) => { LIST[name] = { f, w, up, down, px, out, sheets: [].concat(sheet) }; };

export function makeSheet(which, W, H, scale = 1) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), S = {}, t1 = document.createElement('canvas'), t2 = document.createElement('canvas');
  const items = Object.entries(LIST).filter(e => e[1].sheets.includes(which)).map(([name, L]) => { const k = L.px * scale / 100, m = L.out + 3; return { name, L, k, m, w: Math.ceil((L.w + m * 2) * k), h: Math.ceil((L.up + L.down + m * 2) * k) }; }).sort((a, b) => b.h - a.h);
  let X = 2, Y = 2, row = 0, seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const o of items) {
    if (X + o.w + 4 > W) { X = 2; Y += row + 4; row = 0; } row = Math.max(row, o.h);
    if (Y + o.h > H) throw new Error('sheet ' + which + ' is full at ' + o.name);
    for (const t of [t1, t2]) { t.width = o.w; t.height = o.h; }
    g = t1.getContext('2d'); g.lineJoin = g.lineCap = 'round'; g.setTransform(o.k, 0, 0, o.k, (o.L.w / 2 + o.m) * o.k, (o.L.up + o.m) * o.k); o.L.f();
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; for (let i = 0, n = o.w * o.h / 90; i < n; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.10)' : 'rgba(27,18,48,.06)'; g.fillRect(rnd() * o.w, rnd() * o.h, 2, 2); }
    if (o.L.out) { const h = t2.getContext('2d'); h.drawImage(t1, 0, 0); h.globalCompositeOperation = 'source-in'; h.fillStyle = INK; h.fillRect(0, 0, o.w, o.h); const r = o.L.out * o.k; for (let a = 0; a < 20; a++) x.drawImage(t2, X + Math.cos(a / 20 * TAU) * r, Y + Math.sin(a / 20 * TAU) * r); }
    x.drawImage(t1, X, Y);
    const L = o.L; // where it sits, in metres from the ground point, and where it is on the sheet
    S[o.name] = { x0: -(L.w / 2 + o.m) / 100, x1: (L.w / 2 + o.m) / 100, y1: (L.up + o.m) / 100, y0: -(L.down + o.m) / 100, u0: X / W, u1: (X + (L.w + o.m * 2) * o.k) / W, v0: Y / H, v1: (Y + (L.up + L.down + o.m * 2) * o.k) / H, px: [X, Y, o.w, o.h], in: { u0: (X + o.m * o.k) / W, u1: (X + (L.w + o.m) * o.k) / W, v0: (Y + o.m * o.k) / H, v1: (Y + (L.up + L.down + o.m) * o.k) / H } };
    X += o.w + 4;
  }
  return { canvas: c, S, used: (Y + row) / H };
}

