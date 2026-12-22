// A runner is a paper doll: a dozen flat cards on pins. yaw 0 shows the back, half a turn shows the face.
import { RUNNERS } from '../cast.js';
// where each one's ears are pinned (sideways, up, how far they tip out), whether the tail is a big one that swings, and how high a hat sits
const KIND = {
  Biscuit: [[0.22, 0.78, 0.16], 0], Pogo: [[0.28, 0.80, 0.12], 0], Maple: [[0.33, 0.74, 0.2], 1], Nugget: [null, 0], Pockets: [[0.36, 0.72, 0.35], 1], Thistle: [[0.40, 0.70, 0.45], 0], Puddles: [null, 0], Clover: [[0.47, 0.56, 1.25], 0], Mochi: [[0.36, 0.7, 0.4], 0], Rumble: [null, 1], Twinkle: [[0.34, 0.73, 0.28], 1],
}, OF = RUNNERS.map(R => ({ k: R.name.toLowerCase() + '.', ears: KIND[R.name][0], big: KIND[R.name][1] }));
const q = new Float32Array(12), ink = {};
export function drawDoll(st, S, i, o) {
  const D = OF[i], k = D.k, back = Math.cos(o.yaw || 0) >= 0, dir = back ? 1 : -1, ph = o.phase || 0, run = o.run || 0, s = Math.sin(ph), c = Math.cos(ph), air = o.air || 0, sc = o.scale || 1;
  const sx = o.sx || 1, sy = o.sy || 1, cy = Math.cos(o.yaw || 0), syw = Math.sin(o.yaw || 0), roll = (o.roll || 0) + run * 0.09 * c, cr = Math.cos(roll), sr = Math.sin(roll), cp = Math.cos(o.pitch || 0), sp = Math.sin(o.pitch || 0), piv = o.pivot || 0, bob = run * Math.abs(c) * 0.09;
  let n = 0; ink.floor = o.floor || 0; ink.glow = 0.8; ink.mix = o.mix || 0; ink.rgb = o.rgb === undefined ? 0xffffff : o.rgb; ink.a = o.a === undefined ? 1 : o.a;
  const card = (u, px, py, rot, kx, ky, bz, tz, dark) => {
    if (!u) return; py += 0.085; const a = Math.cos(rot), b = Math.sin(rot), z0 = n * 0.016 * dir;
    for (let j = 0; j < 4; j++) {
      const X = (j === 1 || j === 2 ? u.x1 : u.x0) * kx, Y = (j < 2 ? u.y0 : u.y1) * ky; let Z = z0 + (j < 2 ? bz : tz), x = (X * a - Y * b + px) * sx, y = (X * b + Y * a + py) * sy - piv; // on its pin
      let t = x * cr - y * sr; y = x * sr + y * cr; x = t; t = y * cp - Z * sp; Z = y * sp + Z * cp; y = t + piv; // the whole doll tips
      q[j * 3] = o.x + (x * cy + Z * syw) * sc; q[j * 3 + 1] = o.y + (y + bob) * sc; q[j * 3 + 2] = o.z + (-x * syw + Z * cy) * sc;
    }
    ink.shadow = o.noShadow ? 0 : dark; st.quad('cards', o.z + 0.3 + n * 1e-3, q, u, ink); n++;
  };
  const part = (name, px, py, rot, kx, ky, bz = 0, tz = 0) => card(S[k + name], px, py, rot, kx, ky, bz, tz, name[0] === 'e' ? 0.9 : 1);
  const legs = front => { for (const d of [-1, 1]) { const w = Math.max(0, d * s) * run, up = Math.max(w, air), kick = back && up > 0.25, L = d < 0 ? 0 : 1; if (kick !== front) continue; if (kick) part('sole' + L, d * 0.17, 0.06 + w * 0.24 + air * 0.08, d * 0.12 * air, 1, 0.8 + up * 0.2, 0.16 * up); else part('leg' + L, d * (0.17 + (o.stand ? 0.02 : 0)), up * 0.2, 0, 1, 1); } };
  const arms = () => { for (const d of [-1, 1]) { const swing = run * d * s * 0.55, a = o.arms || 0; part('arm', d * 0.29, 0.77, d * (0.42 + swing * d * 0.5 + a * 2.1), d, 1 - run * 0.15 * Math.max(0, -d * s)); } };
  const cape = () => part('cape', 0, 0.86, run * 0.09 * s + (o.sway || 0), 1 + 0.05 * run * Math.sin(ph * 2), (0.70 + 0.08 * run * Math.sin(ph * 2 + 1)) * (1 - 0.45 * (o.lift || 0)), 0.10 + 0.22 * run + 0.5 * (o.lift || 0));
  const tail = () => { const big = D.big; part('tail', big ? 0.05 + 0.08 * s * run : 0, big ? 0.30 : 0.36, big ? -0.42 + 0.34 * s * (run + 0.25) : 0, big ? 0.86 : 1, big ? 0.86 : 1, 0, 0.12); };
  const head = () => {
    const hy = 0.83 + run * 0.03 * Math.abs(s), hr = -roll * 0.6 - run * 0.05 * c + (o.nod || 0), ca = Math.cos(hr), sa = Math.sin(hr), flop = run * 0.13 * Math.sin(ph * 2 - 1) + (o.flop || 0);
    if (D.ears) { const [ex, ey, er] = D.ears, e = back ? 'ear' : 'earF'; for (const d of [-1, 1]) part(e, d * ex * ca - ey * sa, hy + d * ex * sa + ey * ca, hr - d * (er + flop), d, 1 - 0.12 * Math.max(0, flop)); }
    part(back ? 'back' : 'face', 0, hy, hr, 1, 1);
    if (o.hat) { const h = 0.78; card(S['hat.' + o.hat], -h * sa, hy + h * ca, hr, 1, 1, 0, 0, 0.9); if (o.hat === 3) { const t = h + 0.33; card(S['hat.spin'], -t * sa, hy + t * ca, hr, Math.cos(o.spin || 0), 1, 0, 0, 0); } }
  };
  if (back) { arms(); legs(false); part('body', 0, 0.33, 0, 1, 1); cape(); tail(); head(); legs(true); }
  else { tail(); if (run > 0.3 || air > 0.2) cape(); legs(false); part('tum', 0, 0.33, 0, 1, 1); arms(); head(); part('bow', 0, 0.83, -roll * 0.6, 0.8, 0.8); }
}
