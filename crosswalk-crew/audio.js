// Crosswalk Crew: every sound, made in code. Nothing starts suddenly: each note swells in, because a sharp noise can set
// off an unwanted movement for some players. No horns, no whistles.
let ctx = null, out = null, level = 0.5;
export function wake() { try { if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = level; out.connect(ctx.destination); } if (ctx.state === 'suspended') ctx.resume().catch(() => {}); } catch (e) { ctx = null; } }
export function volume(v) { level = v; if (out) out.gain.setTargetAtTime(v, ctx.currentTime, 0.05); }
function note(f, at = 0, len = 0.35, vol = 0.2, type = 'triangle', to = f) {
  if (!ctx || ctx.state !== 'running' || !level) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.05);
}
const tune = (fs, gap, len, vol) => fs.forEach((f, i) => note(f, i * gap, len, vol));
export const fx = {
  raise: () => tune([392, 587], 0.11, 0.5, 0.26), clear: () => tune([587, 740, 880], 0.09, 0.4, 0.17), low: () => tune([523, 440], 0.22, 0.45, 0.17), down: () => note(294, 0, 0.5, 0.17), ready: () => note(523, 0, 0.5, 0.15, 'sine'),
  queued: () => note(440, 0, 0.25, 0.12, 'sine'), hop: () => note(330 + Math.random() * 40, 0, 0.11, 0.055, 'sine', 470), wait: () => note(233, 0, 0.22, 0.09, 'sine'), bump: () => note(196, 0, 0.16, 0.08, 'sine'),
  find: () => tune([784, 1047], 0.08, 0.35, 0.15), over1: () => tune([659, 784], 0.1, 0.3, 0.1), here: () => note(494, 0, 0.3, 0.07, 'sine'), done: () => tune([523, 659, 784, 1047], 0.13, 0.6, 0.2), over: () => tune([523, 659, 784, 659, 784, 1047], 0.15, 0.7, 0.2),
  toot: () => tune([349, 349], 0.24, 0.22, 0.13), ambulance: () => tune([587, 494, 587, 494], 0.42, 0.42, 0.1), thanks: () => tune([494, 659], 0.12, 0.4, 0.13), at: (i) => note([392, 440, 494, 587, 659, 740, 784][i % 7], 0, 0.3, 0.1, 'sine'), pick: () => tune([523, 784], 0.09, 0.4, 0.18),
};
