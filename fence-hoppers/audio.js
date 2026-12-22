// Fence Hoppers: all sound, made in code. The tune is our own: a bouncy backyard band (plucked strings, bass,
// whistle, shaker) drawn once into a loop, so playing it costs a TV almost nothing.
let ax = null, master, musicBus, fxBus, tune = null, src = null, mower = null, on = { music: true, fx: true }, wantRate = 1;
export const sound = { get ready() { return !!ax && ax.state === 'running'; }, get ctx() { return ax; } };
const hz = n => 440 * 2 ** ((n - 69) / 12);

export function wake() {
  if (!ax) {
    try { ax = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); } catch (e) { return; }
    master = ax.createDynamicsCompressor(); master.threshold.value = -14; master.connect(ax.destination);
    musicBus = ax.createGain(); musicBus.gain.value = on.music ? 0.42 : 0; musicBus.connect(master);
    fxBus = ax.createGain(); fxBus.gain.value = on.fx ? 0.8 : 0; fxBus.connect(master);
    band().then(b => { tune = b; startTune(); }).catch(() => {});
    // the mower's rumble: always running, louder as it gets closer
    const o = ax.createOscillator(), o2 = ax.createOscillator(), lp = ax.createBiquadFilter(); mower = ax.createGain(); mower.gain.value = 0;
    o.type = 'sawtooth'; o.frequency.value = 52; o2.type = 'square'; o2.frequency.value = 78.5; lp.frequency.value = 320; o.connect(lp); o2.connect(lp); lp.connect(mower); mower.connect(fxBus); o.start(); o2.start(); mower.osc = o;
  }
  if (ax.state !== 'running') ax.resume().catch(() => {});
}
export function setSound(music, fx) { on = { music, fx }; if (!ax) return; musicBus.gain.setTargetAtTime(music ? 0.42 : 0, ax.currentTime, 0.05); fxBus.gain.setTargetAtTime(fx ? 0.8 : 0, ax.currentTime, 0.05); }
export function duck(v) { if (ax && on.music) musicBus.gain.setTargetAtTime(0.42 * v, ax.currentTime, 0.12); }
export function tempo(r) { if (Math.abs(r - wantRate) < 0.004) return; wantRate = r; if (src) src.playbackRate.setTargetAtTime(r, ax.currentTime, 0.8); }
export function mowerNear(k) { if (mower) { mower.gain.setTargetAtTime(k * 0.5, ax.currentTime, 0.1); mower.osc.frequency.setTargetAtTime(48 + k * 26, ax.currentTime, 0.1); } }
function startTune() { if (!tune || src) return; src = ax.createBufferSource(); src.buffer = tune; src.loop = true; src.playbackRate.value = wantRate; src.connect(musicBus); src.start(); }
export function suspend(v) { if (ax) (v ? ax.suspend() : ax.resume()).catch(() => {}); }

// ---------- the band ----------
async function band() {
  const BPM = 138, beat = 60 / BPM, bars = 16, len = bars * 4 * beat, rate = 32000;
  const o = new OfflineAudioContext(2, Math.ceil(len * rate), rate), out = o.createGain(); out.gain.value = 0.9; out.connect(o.destination);
  const noise = o.createBuffer(1, rate * 0.3, rate), nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  // one plucked string per note: noise going round a short loop that softens it
  const plucks = new Map();
  const pluck = n => {
    if (plucks.has(n)) return plucks.get(n);
    const N = Math.round(rate / hz(n)), b = o.createBuffer(1, rate * 0.9, rate), d = b.getChannelData(0), ring = Float32Array.from({ length: N }, () => Math.random() * 2 - 1);
    for (let i = 0; i < N; i++) ring[i] = (ring[i] + ring[(i + 1) % N]) / 2;
    for (let i = 0, k = 0; i < d.length; i++) { const q = (k + 1) % N; d[i] = ring[k]; ring[k] = (ring[k] + ring[q]) * 0.4975; k = q; }
    plucks.set(n, b); return b;
  };
  const at = (b, t, g, pan = 0) => { const s = o.createBufferSource(), v = o.createGain(), p = o.createStereoPanner(); s.buffer = b; v.gain.value = g; p.pan.value = pan; s.connect(v); v.connect(p); p.connect(out); s.start(t); return s; };
  const tone = (type, n, t, d, g, slide = 0) => { const s = o.createOscillator(), v = o.createGain(); s.type = type; s.frequency.setValueAtTime(hz(n + slide), t); s.frequency.exponentialRampToValueAtTime(hz(n), t + 0.05); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + 0.015); v.gain.setValueAtTime(g * 0.8, t + d * 0.6); v.gain.linearRampToValueAtTime(0, t + d); s.connect(v); v.connect(out); s.start(t); s.stop(t + d + 0.02); return s; };
  const hit = (t, g, f, q, d) => { const s = o.createBufferSource(), b = o.createBiquadFilter(), v = o.createGain(); s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(b); b.connect(v); v.connect(out); s.start(t); s.stop(t + d); };
  const kick = t => { const s = o.createOscillator(), v = o.createGain(); s.frequency.setValueAtTime(130, t); s.frequency.exponentialRampToValueAtTime(44, t + 0.11); v.gain.setValueAtTime(0.55, t); v.gain.exponentialRampToValueAtTime(0.001, t + 0.2); s.connect(v); v.connect(out); s.start(t); s.stop(t + 0.22); };
  // D major, with a jump to B minor in the second half
  const D = [50, 57, 62, 66, 69], G = [43, 55, 59, 62, 67], A = [45, 57, 61, 64, 69], Bm = [47, 54, 59, 62, 66], Em = [40, 55, 59, 64, 67], Fs = [42, 54, 57, 61, 66];
  const chords = [D, D, G, A, D, Bm, G, A, Bm, Bm, Em, Fs, G, D, Em, A];
  // the whistle's tune: [beat in the bar, note, length], with a hop (an octave leap) at the end of each phrase
  const mel = [[[0, 69, .5], [.5, 74, .5], [1.5, 78, .5], [2, 76, 1]], [[0, 74, .5], [1, 71, .5], [1.5, 69, 1.2]], [[0, 71, .5], [.5, 74, .5], [1.5, 79, .5], [2.5, 78, .5], [3, 74, .8]], [[0, 76, .75], [1, 73, .5], [2, 69, .4], [2.5, 81, 1]],
    [[0, 69, .5], [.5, 74, .5], [1.5, 78, .5], [2, 81, 1]], [[0, 78, .5], [1, 74, .5], [1.5, 71, 1.2]], [[0, 79, .5], [.5, 78, .5], [1.5, 74, .5], [2, 71, .5], [3, 74, .5]], [[0, 76, .5], [1, 76, .5], [2, 69, .4], [2.5, 81, 1]],
    [[0, 71, 1.4], [2, 74, .5], [3, 78, .5]], [[0, 76, .5], [.5, 74, 1.6]], [[0, 71, 1.4], [2, 76, .5], [3, 79, .5]], [[0, 78, .5], [.5, 73, 1.6]], [[0, 74, .5], [1, 79, .5], [1.5, 78, .5], [2.5, 76, .5], [3, 74, .5]], [[0, 78, .75], [1.5, 74, .5], [2.5, 69, .8]], [[0, 71, .5], [.5, 76, .5], [1.5, 79, .5], [2, 83, 1]], [[0, 81, .5], [1, 76, .5], [2, 69, .4], [2.5, 81, 1.2]]];
  for (let b = 0; b < bars; b++) {
    const t0 = b * 4 * beat, c = chords[b];
    for (let e = 0; e < 8; e++) { // rolling plucks, a banjo-like pattern across the chord
      const t = t0 + e * beat / 2 + (e % 2 ? beat * 0.05 : 0); at(pluck(c[[1, 3, 2, 4, 1, 3, 4, 2][e]] + 12), t, e % 2 ? 0.2 : 0.27, e % 2 ? 0.4 : -0.35);
      hit(t, e % 2 ? 0.1 : 0.055, 7000, 1.2, 0.06);
    }
    for (const q of [1, 3]) { [2, 3, 4].forEach((k, i) => at(pluck(c[k]), t0 + q * beat + i * 0.012, 0.2, 0.1)); hit(t0 + q * beat, 0.34, 1700, 0.9, 0.11); }
    kick(t0); kick(t0 + 2 * beat); if (b % 4 === 3) kick(t0 + 3.5 * beat);
    tone('triangle', c[0], t0, beat * 0.9, 0.34); tone('triangle', c[0] + (b % 2 ? 7 : 12), t0 + 2 * beat, beat * 0.8, 0.28);
    for (const [q, n, d] of mel[b]) { tone('sine', n + 12, t0 + q * beat, d * beat * 0.95, 0.12, -1.5); at(pluck(n), t0 + q * beat, 0.3, 0); }
  }
  return o.startRendering();
}

// ---------- effects ----------
function beep(f0, f1, d, type = 'triangle', g = 0.3, when = 0) { if (!ax || ax.state !== 'running') return; const t = ax.currentTime + when, o = ax.createOscillator(), v = ax.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(v); v.connect(fxBus); o.start(t); o.stop(t + d + 0.02); }
let nb = null;
function hush(f0, f1, d, g = 0.3, q = 0.8, when = 0) { if (!ax || ax.state !== 'running') return; if (!nb) { nb = ax.createBuffer(1, ax.sampleRate, ax.sampleRate); const a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; } const t = ax.currentTime + when, s = ax.createBufferSource(), b = ax.createBiquadFilter(), v = ax.createGain(); s.buffer = nb; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + d); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(b); b.connect(v); v.connect(fxBus); s.start(t, Math.random() * 0.4, d + 0.05); }
let capAt = 0, capN = 0;
export const fx = {
  jump: () => beep(300, 620, 0.16, 'triangle', 0.26), slide: () => hush(1400, 500, 0.3, 0.22), lane: () => hush(900, 1500, 0.09, 0.13), land: () => hush(300, 120, 0.09, 0.3, 1),
  cap: () => { const t = performance.now(); capN = t - capAt < 500 ? Math.min(capN + 1, 14) : 0; if (t - capAt < 28) return; capAt = t; const f = hz(81 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 24, 26, 28, 28][capN]); beep(f, f * 1.01, 0.09, 'square', 0.07); beep(f * 1.5, f * 1.5, 0.12, 'sine', 0.1, 0.03); },
  perfect: n => { const r = Math.min(5, n) * 2; [0, 4, 7, 12, 16].forEach((k, i) => beep(hz(74 + r + k), hz(74 + r + k), 0.22, 'triangle', 0.24, i * 0.045)); beep(180, 760, 0.28, 'sine', 0.4); hush(700, 4200, 0.4, 0.2); },
  good: () => { beep(260, 640, 0.2, 'triangle', 0.3); beep(hz(78), hz(78), 0.14, 'triangle', 0.16, 0.07); },
  stumble: () => { [0, 0.06, 0.13].forEach((w, i) => { hush(900 - i * 180, 300, 0.1, 0.5, 2, w); beep(210 - i * 40, 120, 0.09, 'square', 0.13, w); }); },
  crash: () => { hush(600, 130, 0.3, 0.8, 0.7); beep(190, 60, 0.3, 'sawtooth', 0.24); beep(700, 240, 0.3, 'triangle', 0.16, 0.08); },
  bump: () => { hush(400, 200, 0.1, 0.5); beep(150, 90, 0.12, 'square', 0.16); },
  star: () => [0, 7, 12].forEach((k, i) => beep(hz(79 + k), hz(79 + k), 0.16, 'square', 0.09, 0.25 + i * 0.07)),
  bounce: () => { beep(140, 900, 0.34, 'sine', 0.42); beep(280, 1400, 0.3, 'triangle', 0.14, 0.04); },
  fizz: () => { hush(5200, 2400, 1.6, 0.3, 0.6); beep(200, 1200, 0.5, 'sawtooth', 0.12); }, smash: () => { hush(1800, 300, 0.16, 0.5, 0.8); beep(240, 90, 0.12, 'square', 0.14); },
  close: n => { const k = [0, 2, 4, 7, 9, 12][Math.min(5, (n - 1) % 6)]; hush(2600, 700, 0.14, 0.3, 1.4); beep(hz(76 + k), hz(83 + k), 0.12, 'triangle', 0.2, 0.03); },
  golden: () => [0, 4, 7, 12, 7, 12, 16].forEach((k, i) => beep(hz(69 + k), hz(69 + k), 0.18, 'square', 0.1, i * 0.09)),
  tick: k => beep(hz(k ? 84 : 72), hz(k ? 84 : 72), 0.09, 'square', 0.14),
  big: () => { hush(300, 5000, 1.1, 0.5); [0, 4, 7, 12, 16, 19, 24].forEach((k, i) => beep(hz(62 + k), hz(62 + k), 0.5, 'triangle', 0.22, i * 0.06)); },
  item: () => [0, 5, 9, 12].forEach((k, i) => beep(hz(76 + k), hz(76 + k), 0.12, 'triangle', 0.2, i * 0.05)),
  ride: () => { beep(300, 760, 0.12, 'sine', 0.3); beep(760, 420, 0.16, 'sine', 0.26, 0.12); }, back: () => beep(420, 1000, 0.2, 'triangle', 0.26),
  over: () => { [0, -2, -5, -9].forEach((k, i) => beep(hz(67 + k), hz(66 + k), 0.3, 'triangle', 0.26, i * 0.17)); hush(200, 90, 1.1, 0.5); },
  click: () => beep(520, 700, 0.06, 'triangle', 0.2), record: () => [0, 4, 7, 12, 16, 12, 16, 19].forEach((k, i) => beep(hz(72 + k), hz(72 + k), 0.2, 'triangle', 0.2, 0.8 + i * 0.1)),
};
