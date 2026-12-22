// Fence Hoppers: the two tunes, played by a make-believe backyard band. tools/fence-music.mjs runs this in a browser and saves
// the mp3 files. Each tune goes round twice: once plain, once with the whole street joining in.
const hz = n => 440 * 2 ** ((n - 69) / 12);
export async function band(song = 0) {
  const BPM = song ? 126 : 138, beat = 60 / BPM, bars = 32, len = bars * 4 * beat, rate = 44100;
  const o = new OfflineAudioContext(2, Math.ceil((len + 2) * rate), rate), out = o.createGain(); out.gain.value = 0.85; out.connect(o.destination);
  const room = o.createConvolver(), wet = o.createGain(), imp = o.createBuffer(2, rate * 0.9, rate); for (const c of [0, 1]) { const d = imp.getChannelData(c); let lp = 0; for (let i = 0; i < d.length; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.35; d[i] = lp * Math.exp(-i / rate * 7); } } room.buffer = imp; wet.gain.value = 0.16; out.connect(room); room.connect(wet); wet.connect(o.destination);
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
  const C2 = [48, 55, 60, 64, 67], F = [41, 57, 60, 65, 69], Am = [45, 57, 60, 64, 69], Dm = [50, 57, 62, 65, 69];
  const chords = song ? [C2, Am, F, G, C2, Am, F, G, F, C2, Dm, Am, F, C2, G, G] : [D, D, G, A, D, Bm, G, A, Bm, Bm, Em, Fs, G, D, Em, A];
  // the whistle's tune: [beat in the bar, note, length], with a hop (an octave leap) at the end of each phrase
  // (the second tune is lazier and lower, for every other run: long calls, short answers)
  const mel2 = [[[0, 67, 1], [1.5, 72, .5], [2, 76, 1.6]], [[0, 74, .5], [.5, 72, .5], [1, 69, 1.4], [3, 72, .5]], [[0, 69, 1], [1.5, 72, .5], [2, 77, 1], [3, 76, .5]], [[0, 74, 1.4], [2, 71, .5], [2.5, 74, .5], [3, 79, .8]],
    [[0, 67, 1], [1.5, 72, .5], [2, 76, 1.6]], [[0, 79, .5], [.5, 76, .5], [1, 72, 1.4], [3, 76, .5]], [[0, 77, .5], [.5, 76, .5], [1, 72, .5], [2, 69, 1.4]], [[0, 71, .5], [1, 74, .5], [2, 67, .5], [2.5, 79, 1]],
    [[0, 81, .75], [1, 77, .5], [2, 72, 1.5]], [[0, 79, .75], [1, 76, .5], [2, 72, 1.5]], [[0, 77, .75], [1, 74, .5], [2, 69, 1]], [[0, 76, .5], [.5, 74, .5], [1, 72, 2]], [[0, 69, .5], [.5, 72, .5], [1, 77, 1], [2.5, 81, 1]], [[0, 79, .5], [1, 76, .5], [2, 72, .5], [2.5, 67, .8]], [[0, 71, .5], [.5, 74, .5], [1, 79, 1], [2.5, 77, .5], [3, 74, .5]], [[0, 74, .5], [1, 71, .5], [2, 67, .5], [2.5, 79, 1.2]]];
  const mel = song ? mel2 : [[[0, 69, .5], [.5, 74, .5], [1.5, 78, .5], [2, 76, 1]], [[0, 74, .5], [1, 71, .5], [1.5, 69, 1.2]], [[0, 71, .5], [.5, 74, .5], [1.5, 79, .5], [2.5, 78, .5], [3, 74, .8]], [[0, 76, .75], [1, 73, .5], [2, 69, .4], [2.5, 81, 1]],
    [[0, 69, .5], [.5, 74, .5], [1.5, 78, .5], [2, 81, 1]], [[0, 78, .5], [1, 74, .5], [1.5, 71, 1.2]], [[0, 79, .5], [.5, 78, .5], [1.5, 74, .5], [2, 71, .5], [3, 74, .5]], [[0, 76, .5], [1, 76, .5], [2, 69, .4], [2.5, 81, 1]],
    [[0, 71, 1.4], [2, 74, .5], [3, 78, .5]], [[0, 76, .5], [.5, 74, 1.6]], [[0, 71, 1.4], [2, 76, .5], [3, 79, .5]], [[0, 78, .5], [.5, 73, 1.6]], [[0, 74, .5], [1, 79, .5], [1.5, 78, .5], [2.5, 76, .5], [3, 74, .5]], [[0, 78, .75], [1.5, 74, .5], [2.5, 69, .8]], [[0, 71, .5], [.5, 76, .5], [1.5, 79, .5], [2, 83, 1]], [[0, 81, .5], [1, 76, .5], [2, 69, .4], [2.5, 81, 1.2]]];
  // a reed, like a clarinet, for answering the whistle the second time round
  const reed = (n, t, d, g) => { for (const [k, a] of [[1, 1], [3, 0.42], [5, 0.2], [2, 0.06]]) { const s = o.createOscillator(), v = o.createGain(), p = o.createStereoPanner(), vib = o.createOscillator(), vg = o.createGain(); s.frequency.value = hz(n) * k; vib.frequency.value = 5.2; vg.gain.value = hz(n) * k * 0.006; vib.connect(vg); vg.connect(s.frequency); p.pan.value = -0.3; v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g * a, t + 0.035); v.gain.setValueAtTime(g * a * 0.85, t + d * 0.75); v.gain.linearRampToValueAtTime(0, t + d); s.connect(v); v.connect(p); p.connect(out); s.start(t); s.stop(t + d + 0.02); vib.start(t); vib.stop(t + d + 0.02); } };
  for (let b = 0; b < bars; b++) {
    const t0 = b * 4 * beat, full = b >= 16, i16 = b % 16, c = chords[i16];
    for (let e = 0; e < 8; e++) { // rolling plucks, a banjo-like pattern across the chord
      const t = t0 + e * beat / 2 + (e % 2 ? beat * 0.05 : 0); at(pluck(c[(song ? [1, 2, 3, 2, 4, 3, 2, 3] : [1, 3, 2, 4, 1, 3, 4, 2])[e]] + 12), t, e % 2 ? 0.2 : 0.27, e % 2 ? 0.4 : -0.35);
      hit(t, e % 2 ? 0.1 : 0.055, 7000, 1.2, 0.06);
    }
    for (const q of [1, 3]) { [2, 3, 4].forEach((k, i) => at(pluck(c[k]), t0 + q * beat + i * 0.012, 0.2, 0.1)); hit(t0 + q * beat, 0.34, 1700, 0.9, 0.11); }
    kick(t0); kick(t0 + 2 * beat); if (b % 4 === 3) kick(t0 + 3.5 * beat);
    tone('triangle', c[0], t0, beat * 0.9, 0.34); tone('triangle', c[0] + (b % 2 ? 7 : 12), t0 + 2 * beat, beat * 0.8, 0.28);
    for (const [q, n, d] of mel[i16]) { tone('sine', n + 12, t0 + q * beat, d * beat * 0.95, 0.12, -1.5); at(pluck(n), t0 + q * beat, 0.3, 0); }
  }
  // the second time round: hand claps, a tambourine, the reed under the tune, and a rising run into the start
  for (let b = 16; b < bars; b++) {
    const t0 = b * 4 * beat, c = chords[b % 16];
    for (const q of [1, 3]) for (const w of [0, 0.011, 0.023]) hit(t0 + q * beat + w, 0.26, 1250, 1.6, 0.09);
    for (let e = 0; e < 16; e++) hit(t0 + e * beat / 4 + (e % 2 ? beat * 0.03 : 0), e % 4 === 2 ? 0.1 : 0.045, 9200, 2.4, 0.05);
    const own = mel[b % 16], last = own[own.length - 1], tones = [c[2], c[3], c[4]];
    reed(tones[b % 3], t0 + 0.02, beat * 1.8, 0.05); reed(tones[(b + 1) % 3], t0 + 2 * beat, beat * (last[0] > 2.6 ? 0.9 : 1.7), 0.05);
  }
  { const t0 = (bars - 1) * 4 * beat, c = chords[15]; [0, 1, 2, 3].forEach(k => at(pluck(c[1 + k % 4] + 12), t0 + (2 + k / 2) * beat, 0.3, 0.2)); for (let k = 0; k < 8; k++) hit(t0 + (2 + k / 4) * beat, 0.08 + k * 0.03, 1900, 0.9, 0.08); }
  const r = await o.startRendering(), n = Math.round(len * rate), over = Math.round(0.6 * rate), wrap = o.createBuffer(2, n + over, rate); // ring-outs at the end carry over into the start
  for (const c of [0, 1]) { const a = r.getChannelData(c), d = wrap.getChannelData(c), one = new Float32Array(n); for (let i = 0; i < a.length; i++) one[i % n] += a[i]; for (let i = 0; i < d.length; i++) d[i] = one[i % n]; }
  return wrap;
}
