// Fence Hoppers: all sound. The effects are made here in code. The tune is "Game - Game Music" by kulishov, via Pixabay (see CREDITS.txt),
// cut and squeezed for this game.
let first = Promise.resolve(); // the tune is a big download: it can wait until this is done
export const musicAfter = p => { first = Promise.race([p, new Promise(r => setTimeout(r, 5000))]).catch(() => {}); };
let ax = null, master, musicBus, fxBus, tune = null, src = null, mower = null, on = { music: true, fx: true }, wantRate = 1;
// how long a buffer the effects ask for on the TV; ?buf=balanced or ?buf=0.2 tries another one
const BUF = new URLSearchParams(location.search).get('buf'), TV_HINT = BUF ? (+BUF || BUF) : 'playback';
let tv = null; // on the TV the tune plays through the TV's own media player (see "the TV's record player" below)
export const sound = { get ready() { return !!ax && ax.state === 'running'; }, get ctx() { return ax; } };
const hz = n => 440 * 2 ** ((n - 69) / 12);

export function wake() {
  if (!ax) {
    try { ax = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: tv ? TV_HINT : 'interactive' }); } catch (e) { return; }
    master = ax.createDynamicsCompressor(); master.threshold.value = -14; master.connect(ax.destination);
    musicBus = ax.createGain(); musicBus.gain.value = on.music ? 0.42 : 0; musicBus.connect(master);
    fxBus = ax.createGain(); fxBus.gain.value = on.fx ? 0.8 : 0; fxBus.connect(master);
    first.then(() => fetch('music.mp3')).then(r => { if (!r.ok) throw new Error('music'); return r.arrayBuffer(); }).then(b => tv ? tv.load(new Blob([b], { type: 'audio/mpeg' })) : ax.decodeAudioData(b).then(b => { tune = b; startTune(); })).catch(() => {});
    // the mower's rumble: always running, louder as it gets closer
    const o = ax.createOscillator(), o2 = ax.createOscillator(), lp = ax.createBiquadFilter(); mower = ax.createGain(); mower.gain.value = 0;
    o.type = 'sawtooth'; o.frequency.value = 52; o2.type = 'square'; o2.frequency.value = 78.5; lp.frequency.value = 520; o.connect(lp); o2.connect(lp); lp.connect(mower); mower.connect(fxBus); o.start(); o2.start(); mower.osc = o;
  }
  if (ax.state !== 'running') ax.resume().catch(() => {});
  if (tv) tv.play();
}
export function setSound(music, fx) { on = { music, fx }; if (!ax) return; if (tv) tv.play(); musicBus.gain.setTargetAtTime(music ? 0.42 : 0, ax.currentTime, 0.05); fxBus.gain.setTargetAtTime(fx ? 0.8 : 0, ax.currentTime, 0.05); }
export function duck(v) { if (tv) tv.want = v; if (ax && on.music) musicBus.gain.setTargetAtTime(0.42 * v, ax.currentTime, 0.12); }
export function tempo(r) { if (Math.abs(r - wantRate) < 0.004) return; wantRate = r; if (tv) tv.speed(r); if (src) src.playbackRate.setTargetAtTime(r, ax.currentTime, 0.8); }
export function mowerNear(k) { if (mower) { mower.gain.setTargetAtTime(k * 0.16, ax.currentTime, 0.1); mower.osc.frequency.setTargetAtTime(48 + k * 26, ax.currentTime, 0.1); } }
const LOOP_AT = 5.882, LOOP = 32 * 240 / 130; // the tune repeats itself every 32 bars at 130 beats a minute, so from here it can go round for ever without a seam
function startTune() { if (!tune || src) return; src = ax.createBufferSource(); src.buffer = tune; src.loop = true; src.loopStart = LOOP_AT; src.loopEnd = LOOP_AT + LOOP; src.playbackRate.value = wantRate; src.connect(musicBus); src.start(); }
export function suspend(v) { if (ax) (v ? ax.suspend() : ax.resume()).catch(() => {}); if (tv) { tv.away = v; tv.play(); } }

// ---------- the TV's record player ----------
// Web Audio's usual buffer (1920 frames) is smaller than one gulp of the Chromecast's mixer (2048), so about 6% of the sound went missing.
// Asking for a number of seconds didn't change that: Android still opened its low-latency kind of track. 'playback' asks for the other kind,
// the one an <audio> gets, for the effects. The tune uses a plain <audio>, which keeps plenty ready but can't go round
// without a gap. So there are two: just before the end the second one starts, silent, exactly one loop behind, gets nudged until
// it lines up, and takes over where the tune repeats itself.
const TV_VOL = 0.47, LEAD = 5, HUSH = 0.001; // the waiting one is never quite at zero: a silent <audio> is put on another clock, and slips when it's turned up
export function tvMusic() {
  if (tv) return;
  let now = null, next = null, mix = 0, vol = 1, rate = 1;
  const set = (a, r) => { if (Math.abs(a.playbackRate - r) > 0.0005) a.playbackRate = r; };
  const loud = (a, v) => { v = Math.min(1, Math.max(HUSH, v)); if (Math.abs(a.volume - v) > 0.002 || (v === HUSH && a.volume > v)) a.volume = v; };
  const go = a => { const p = a.play(); if (p) p.catch(() => {}); }; // not allowed yet: the next button press tries again
  const swap = () => { const old = now; now = next; next = old; mix = 0; set(now, rate); old.pause(); };
  tv = {
    want: 1, away: false, get decks() { return { now, next, mix }; },
    load(blob) {
      const url = URL.createObjectURL(blob); // whole and in memory, so it can jump about
      [now, next] = [0, 1].map(() => { const a = new Audio(url); a.preload = 'auto'; a.preservesPitch = a.webkitPreservesPitch = false; a.volume = HUSH; return a; });
      vol = tv.want; rate = tv.step || 1; set(now, rate); tv.play(); setInterval(tv.tick, 50);
    },
    speed(r) { r = Math.round(r * 50) / 50; tv.step = r; if (r === rate || !now) return; rate = r; set(now, r); }, // in small steps, not on every frame
    play() { if (!now) return; if (on.music && !tv.away) { if (now.paused && !now.ended) go(now); } else { now.pause(); next.pause(); } },
    tick() {
      if (!on.music || tv.away) return;
      vol += (tv.want - vol) * 0.35; const t = now.currentTime, end = LOOP_AT + LOOP;
      if (t > end - LEAD || now.ended) {
        if (next.paused) { next.currentTime = now.ended ? LOOP_AT : t - LOOP; set(next, rate); go(next); if (now.ended) swap(); }
        else if (now.ended) swap();
        else if (!next.seeking && next.readyState > 2) {
          const off = t - LOOP - next.currentTime;
          if (mix || t > end) { set(next, rate); mix += 0.34; if (mix >= 1) swap(); }
          else if (Math.abs(off) > 0.4) next.currentTime = t - LOOP;
          else set(next, Math.abs(off) > 0.003 ? rate * (1 + Math.max(-0.08, Math.min(0.08, off * 1.5))) : rate);
        }
      }
      loud(now, TV_VOL * vol * Math.sqrt(1 - mix)); loud(next, TV_VOL * vol * Math.sqrt(mix));
    },
  };
}
export const tvDecks = () => tv && tv.decks;

// ---------- effects ----------
function beep(f0, f1, d, type = 'triangle', g = 0.3, when = 0) { if (!ax || ax.state !== 'running') return; const t = ax.currentTime + when, o = ax.createOscillator(), v = ax.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(v); v.connect(fxBus); o.start(t); o.stop(t + d + 0.02); }
let nb = null;
function hush(f0, f1, d, g = 0.3, q = 0.8, when = 0) { if (!ax || ax.state !== 'running') return; if (!nb) { nb = ax.createBuffer(1, ax.sampleRate, ax.sampleRate); const a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; } const t = ax.currentTime + when, s = ax.createBufferSource(), b = ax.createBiquadFilter(), v = ax.createGain(); s.buffer = nb; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + d); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(b); b.connect(v); v.connect(fxBus); s.start(t, Math.random() * 0.4, d + 0.05); }
let capAt = 0, capN = 0;
export const fx = {
  jump: () => { beep(360, 860, 0.17, 'triangle', 0.4); hush(700, 1600, 0.12, 0.2); }, slide: () => hush(2400, 800, 0.32, 0.65), lane: () => { hush(1100, 2200, 0.12, 0.6); beep(480, 640, 0.07, 'triangle', 0.12); }, land: () => { hush(900, 300, 0.1, 0.7); beep(190, 90, 0.1, 'triangle', 0.3); },
  cap: () => { const t = performance.now(); capN = t - capAt < 500 ? Math.min(capN + 1, 14) : 0; if (t - capAt < 28) return; capAt = t; const f = hz(81 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 24, 26, 28, 28][capN]); beep(f, f * 1.01, 0.09, 'square', 0.07); beep(f * 1.5, f * 1.5, 0.12, 'sine', 0.1, 0.03); },
  perfect: n => { const r = Math.min(5, n) * 2; [0, 4, 7, 12, 16].forEach((k, i) => beep(hz(74 + r + k), hz(74 + r + k), 0.22, 'triangle', 0.24, i * 0.045)); beep(180, 760, 0.28, 'sine', 0.4); hush(700, 4200, 0.4, 0.2); },
  good: () => { beep(260, 640, 0.2, 'triangle', 0.3); beep(hz(78), hz(78), 0.14, 'triangle', 0.16, 0.07); },
  stumble: () => { [0, 0.06, 0.13].forEach((w, i) => { hush(900 - i * 180, 300, 0.1, 0.5, 2, w); beep(210 - i * 40, 120, 0.09, 'square', 0.13, w); }); },
  crash: () => { hush(600, 130, 0.3, 0.8, 0.7); beep(190, 60, 0.3, 'sawtooth', 0.24); beep(700, 240, 0.3, 'triangle', 0.16, 0.08); },
  bump: () => { hush(900, 300, 0.12, 0.8); beep(190, 100, 0.14, 'square', 0.22); },
  together: k => { const r = Math.min(4, k - 1) * 2; [0, 4, 7, 12].forEach((q, i) => { beep(hz(62 + r + q), hz(62 + r + q), 0.5, 'triangle', 0.07, 0.1); beep(hz(74 + r + q), hz(74 + r + q), 0.14, 'square', 0.045, 0.1 + i * 0.05); }); [0, 0.12, 0.2].forEach(w => hush(1900, 1200, 0.07, 0.2, 1.2, w + 0.1)); }, // a chord and a little clap
  star: () => [0, 7, 12].forEach((k, i) => beep(hz(79 + k), hz(79 + k), 0.16, 'square', 0.09, 0.25 + i * 0.07)),
  pip: n => { hush(3200, 900, 0.07, 0.7, 0.7); const f = hz(76 + [0, 2, 4, 7, 9][n % 5] + (n % 10 > 4 ? 12 : 0)); beep(f, f * 1.4, 0.1, 'triangle', 0.22, 0.02); },
  hoop: n => { const f = hz(74 + [0, 2, 4, 7, 9, 12, 14, 16, 19][Math.min(8, n - 1)]); [1, 1.5, 2].forEach((k, i) => beep(f * k, f * k, 0.3, 'triangle', 0.16, i * 0.05)); hush(1800, 5200, 0.25, 0.22); },
  bounce: () => { beep(160, 1000, 0.34, 'sine', 0.42); beep(320, 1600, 0.3, 'triangle', 0.24, 0.04); },
  fizz: () => { hush(5200, 2400, 1.6, 0.3, 0.6); beep(200, 1200, 0.5, 'sawtooth', 0.12); }, smash: () => { hush(2200, 400, 0.2, 1, 0.8); beep(260, 90, 0.14, 'square', 0.22); },
  warn: () => [0, 0.16, 0.32].forEach(w => { beep(620, 600, 0.1, 'square', 0.2, w); beep(930, 900, 0.1, 'square', 0.1, w); }), dash: () => { beep(70, 210, 0.7, 'sawtooth', 0.34); hush(300, 2600, 0.8, 0.4, 0.7); beep(210, 90, 0.5, 'sawtooth', 0.2, 0.7); },
  close: n => { const k = [0, 2, 4, 7, 9, 12][Math.min(5, (n - 1) % 6)]; hush(2600, 700, 0.14, 0.3, 1.4); beep(hz(76 + k), hz(83 + k), 0.12, 'triangle', 0.2, 0.03); },
  golden: () => [0, 4, 7, 12, 7, 12, 16].forEach((k, i) => beep(hz(69 + k), hz(69 + k), 0.18, 'square', 0.1, i * 0.09)),
  tick: k => beep(hz(k ? 84 : 72), hz(k ? 84 : 72), 0.09, 'square', 0.24),
  big: () => { hush(300, 5000, 1.1, 0.45); [0, 4, 7, 12, 16, 19, 24].forEach((k, i) => beep(hz(62 + k), hz(62 + k), 0.5, 'triangle', 0.15, i * 0.06)); },
  item: () => [0, 5, 9, 12].forEach((k, i) => beep(hz(76 + k), hz(76 + k), 0.12, 'triangle', 0.2, i * 0.05)),
  ride: () => { beep(300, 760, 0.12, 'sine', 0.3); beep(760, 420, 0.16, 'sine', 0.26, 0.12); }, back: () => beep(420, 1000, 0.2, 'triangle', 0.26),
  over: () => { [0, -2, -5, -9].forEach((k, i) => beep(hz(67 + k), hz(66 + k), 0.3, 'triangle', 0.26, i * 0.17)); hush(200, 90, 1.1, 0.5); },
  slip: () => { hush(900, 3400, 0.75, 0.32, 0.7); beep(420, 1250, 0.5, 'sine', 0.2); }, splash: () => { hush(3000, 700, 0.28, 0.45, 0.8); beep(500, 200, 0.14, 'sine', 0.2); },
  birds: n => { for (let i = 0; i < Math.min(5, n + 1); i++) { hush(1500, 2600, 0.05, 0.16, 1.2, i * 0.07); const f = 2300 + Math.random() * 900; beep(f, f * 1.35, 0.06, 'sine', 0.09, 0.03 + i * 0.09); } },
  cheer: n => { for (let i = 0; i < 6 + n * 2; i++) hush(1500 + Math.random() * 1400, 1100, 0.05, 0.42, 1.6, 0.1 + i * 0.085 + Math.random() * 0.06); for (let i = 0; i < Math.min(4, n + 1); i++) { const f = 430 + i * 95 + Math.random() * 30, w = i * 0.05; beep(f, f * 1.7, 0.2, 'triangle', 0.13, w); beep(f * 1.7, f * 1.35, 0.42, 'triangle', 0.13, w + 0.18); } }, // the team claps and shouts hooray
  click: () => beep(560, 760, 0.07, 'triangle', 0.34), record: () => [0, 4, 7, 12, 16, 12, 16, 19].forEach((k, i) => beep(hz(72 + k), hz(72 + k), 0.2, 'triangle', 0.2, 0.8 + i * 0.1)),
};
