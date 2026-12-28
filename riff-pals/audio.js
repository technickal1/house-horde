// Riff Pals sound: every sound is made in code with Web Audio (no files to download), and all timing runs on the audio
// clock. The game asks for sounds at exact audio times a little ahead, so a slow frame never makes the beat wobble.
//
// RPAudio.now() is the audio clock in seconds, worked out from performance.now() so a key press can be placed on it to
// the millisecond (the audio clock itself only moves in steps). RPAudio.at(ms) turns an event's timeStamp into audio time.
'use strict';
(function (root) {
  let ctx = null, master, music, fx, lead, noise, off = null, comp;
  const vol = { music: 0.55, fx: 0.9 };

  function init() {
    if (ctx) return ctx;
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    // Phones and tablets take the quick way, so the player's own notes sound at the press. A TV drops about 6% of the
    // sound that way and reports a delay that jumps about; the steady way drops none and is hardly later there (game.js
    // asks for it). The game's timing follows whatever delay the browser reports.
    try { ctx = new AC({ latencyHint: root.RPAudio.steady ? 'playback' : 'interactive' }); } catch (e) { ctx = new AC(); }
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 4; comp.connect(ctx.destination);
    master = ctx.createGain(); master.connect(comp);
    buses();
    const len = ctx.sampleRate; noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noise.getChannelData(0); let s = 1; for (let i = 0; i < len; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; }
    return ctx;
  }
  function buses() {
    music = ctx.createGain(); music.gain.value = vol.music; music.connect(master);
    fx = ctx.createGain(); fx.gain.value = vol.fx; fx.connect(master);
    lead = ctx.createGain(); lead.connect(fx); // the player's own notes, when the speakers are too late to play them at the press
  }
  /** Drop every sound that is playing or already put on the clock. */
  function cut() { if (!ctx) return; stopBuf(); music.disconnect(); fx.disconnect(); buses(); }
  /** How loud the player's own notes are from now on (see schedule in game.js). */
  const leadTo = v => { if (ctx) lead.gain.setTargetAtTime(v, ctx.currentTime, 0.02); };
  function resume() { const c = init(); if (c && c.state !== 'running') c.resume().catch(() => {}); return c; }
  const ready = () => !!ctx && ctx.state === 'running';

  // keep the best guess of (audio time - performance time); the audio clock moves in steps, so its upper edge is right
  function sample() {
    if (!ctx) return;
    const v = ctx.currentTime - performance.now() / 1000;
    if (off === null || Math.abs(v - off) > 0.25) off = v;
    else { off -= 0.00002; if (v > off) off = v; }
  }
  const now = () => { if (!ctx) return performance.now() / 1000; sample(); return performance.now() / 1000 + off; };
  const at = ms => { if (!ctx) return ms / 1000; sample(); return ms / 1000 + off; };
  // how late the speakers play what the game asks for, as the browser reports it (calibration measures the real thing)
  const reportedLatency = () => ctx ? (ctx.outputLatency || 0) + (ctx.baseLatency || 0) : 0;

  // ---------- instruments ----------
  const env = (g, t, a, peak, dec) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); };
  function osc(type, f, t, dur, peak, dest, a = 0.004) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); env(g, t, a, peak, dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + a + dur + 0.05);
    return o;
  }
  function burst(t, dur, peak, dest, type, freq, q) {
    const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = noise; f.type = type; f.frequency.value = freq; if (q) f.Q.value = q;
    env(g, t, 0.002, peak, dur); n.connect(f); f.connect(g); g.connect(dest);
    n.start(t, Math.random() * 0.5); n.stop(t + dur + 0.05);
  }
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const kick = (t, v = 1) => { const o = osc('sine', 150, t, 0.28, 0.9 * v, music, 0.002); o.frequency.exponentialRampToValueAtTime(42, t + 0.14); };
  const snare = (t, v = 1) => { burst(t, 0.16, 0.45 * v, music, 'bandpass', 1900, 0.8); osc('triangle', 190, t, 0.08, 0.3 * v, music); };
  const hat = (t, v = 1, open) => burst(t, open ? 0.18 : 0.035, 0.16 * v, music, 'highpass', 7500);
  const bass = (t, m, dur, v = 1) => {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = hz(m); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(220, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32 * v, t + 0.01); g.gain.setValueAtTime(0.32 * v, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f); f.connect(g); g.connect(music); o.start(t); o.stop(t + dur + 0.05);
  };
  const keys = (t, ms, dur, v = 1) => ms.forEach(m => { osc('sine', hz(m), t, dur, 0.07 * v, music, 0.01); osc('triangle', hz(m + 12), t, dur * 0.5, 0.025 * v, music, 0.01); });
  const click = (t, accent) => osc('sine', accent ? 1760 : 1175, t, 0.05, accent ? 0.5 : 0.32, fx, 0.001);

  // The three shape sounds. Each has its own kind of sound, not just its own note, so ears can tell them apart too.
  // Left: a bright bell. Up: a round wooden boop. Right: a punchy zap.
  const SHAPE_NOTE = [79, 72, 60]; // G5, C5, C4
  const bus = () => fx;
  function shape(s, t, v = 1, transpose = 0, own = false) {
    const fx = own ? lead : bus();
    const m = SHAPE_NOTE[s] + transpose;
    if (s === 0) { osc('sine', hz(m), t, 0.55, 0.32 * v, fx, 0.002); osc('sine', hz(m) * 2.76, t, 0.18, 0.12 * v, fx, 0.002); osc('triangle', hz(m + 12), t, 0.1, 0.08 * v, fx, 0.002); }
    else if (s === 1) { const o = osc('sine', hz(m) * 1.5, t, 0.22, 0.5 * v, fx, 0.002); o.frequency.exponentialRampToValueAtTime(hz(m), t + 0.05); osc('triangle', hz(m), t, 0.12, 0.18 * v, fx, 0.002); }
    else { const o = osc('sawtooth', hz(m + 12), t, 0.16, 0.22 * v, fx, 0.002); o.frequency.exponentialRampToValueAtTime(hz(m - 12), t + 0.15); burst(t, 0.06, 0.35 * v, fx, 'bandpass', 2600, 1.2); osc('square', hz(m), t, 0.06, 0.08 * v, fx, 0.002); }
  }
  const miss = t => { const o = osc('triangle', 220, t, 0.18, 0.12, fx); o.frequency.exponentialRampToValueAtTime(140, t + 0.18); };
  const sparkle = t => [0, 0.05, 0.1].forEach((d, i) => osc('sine', hz(88 + i * 4), t + d, 0.12, 0.08, fx, 0.002));
  const ui = (t, up = true) => { const o = osc('triangle', up ? 660 : 520, t, 0.07, 0.16, fx, 0.002); o.frequency.exponentialRampToValueAtTime(up ? 990 : 390, t + 0.06); };

  // ---------- the band: one bar of backing music, by style ----------
  // style: { prog: [[root, [chord notes]] x4], kit: 'funk' | 'skate' ... }. bar = bar number in the song, t = its start.
  function band(style, bar, t, spb, part) {
    const [root, chord] = style.prog[bar % style.prog.length];
    const e = spb / 2;
    if (part === 'end') { kick(t); keys(t, chord, spb * 3); bass(t, root, spb * 3); hat(t, 1, true); return; }
    if (part === 'count') { for (let i = 0; i < 4; i++) click(t + i * spb, i === 0); for (let i = 0; i < 8; i++) hat(t + i * e, 0.6); return; }
    // drums: kick on 1 and the "and" of 2 and on 3, snare on 2 and 4, hats on every eighth, unless the style says otherwise
    (style.kicks || [0, 1.5, 2]).forEach(b => kick(t + b * spb));
    (style.snares || [1, 3]).forEach(b => snare(t + b * spb, style.soft ? 0.5 : 1));
    (style.hats || [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]).forEach(b => hat(t + b * spb, (b % 1 ? 0.6 : 1) * (style.soft ? 0.6 : 1), b === 3.5 && bar % 2 === 1));
    // bass: root on 1, fifth on the "and" of 2, octave pickup. [beat, steps above the root, beats long, how loud]
    (style.bass || [[0, 0, 1.2, 1], [1.5, 7, 0.4, 1], [2, 0, 0.9, 1], [3.5, 12, 0.4, 0.8]]).forEach(([b, up, d, v]) => bass(t + b * spb, root + up, spb * d, v));
    // keys: soft chord stabs on the off-beats. [beat, beats long, how loud]
    if (part !== 'thin') (style.stabs || [[0.5, 0.4, 1], [2.5, 0.4, 0.8]]).forEach(([b, d, v]) => keys(t + b * spb, chord, spb * d, v));
  }

  // ---------- songs from files ----------
  const bufs = new Map();
  async function decode(arrayBuffer) { init(); return await new Promise((ok, no) => ctx.decodeAudioData(arrayBuffer, ok, no)); }
  async function load(url) {
    if (bufs.has(url)) return bufs.get(url);
    let data;
    if (url.startsWith('data:')) { const bin = atob(url.slice(url.indexOf(',') + 1)), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); data = u8.buffer; }
    else { const r = await fetch(url); if (!r.ok) throw new Error('Could not load ' + url); data = await r.arrayBuffer(); }
    const b = await decode(data); bufs.set(url, b); return b;
  }
  let playing = null;
  // play a buffer from audio time t (from seconds into it); returns a handle with fade(t, secs)
  function playBuf(buf, t, from = 0, loop = false) {
    stopBuf();
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf; src.loop = loop; src.connect(g); g.connect(music); src.start(t, from);
    playing = { src, g, fade(at, secs = 0.8) { g.gain.setValueAtTime(1, at); g.gain.linearRampToValueAtTime(0.0001, at + secs); try { src.stop(at + secs + 0.05); } catch (e) { /* fine */ } } };
    return playing;
  }
  function stopBuf() { if (playing) { try { playing.src.stop(); } catch (e) { /* already stopped */ } playing.src.disconnect(); playing = null; } }

  // A tempo guess for a song file: an onset envelope (rises in loudness, low and high bands) autocorrelated over
  // 70 to 180 BPM, then the phase of the strongest beat. Good on songs with a clear drum line; the player can nudge it.
  function guessTempo(buf) {
    const sr = buf.sampleRate, d = buf.getChannelData(0), hop = Math.round(sr / 200), n = Math.floor(d.length / hop);
    const env = new Float32Array(n); let prev = 0, lp = 0;
    for (let i = 0; i < n; i++) {
      let e = 0, hi = 0;
      for (let j = i * hop, k = j + hop; j < k; j++) { const v = d[j]; lp += 0.08 * (v - lp); e += lp * lp; hi += (v - lp) * (v - lp); }
      const v = Math.log(1 + 40 * e / hop) + Math.log(1 + 40 * hi / hop);
      env[i] = Math.max(0, v - prev); prev = v;
    }
    const fr = sr / hop;
    let best = 0, bpm = 100;
    for (let b = 70; b <= 180; b += 0.1) {
      const lag = 60 / b * fr; let s = 0;
      for (const m of [1, 2, 4]) { const L = lag * m, Li = Math.floor(L), f = L - Li; for (let i = 0; i + Li + 1 < n; i += 2) s += env[i] * (env[i + Li] * (1 - f) + env[i + Li + 1] * f); }
      if (s > best) { best = s; bpm = b; }
    }
    const per = 60 / bpm * fr; let bp = 0, ph = 0;
    for (let o = 0; o < per; o += 0.5) { let s = 0, c = 0; for (let x = o; x < n - 1; x += per) { s += env[Math.round(x)]; c++; } if (s / c > bp) { bp = s / c; ph = o; } }
    return { bpm: Math.round(bpm * 10) / 10, offset: Math.round(ph / fr * 1000) / 1000 };
  }

  function setVolume(which, v) { vol[which] = v; if (ctx) (which === 'music' ? music : fx).gain.setTargetAtTime(v, ctx.currentTime, 0.05); }
  // fade the backing out and back in, for menus
  function duck(v) { if (ctx) music.gain.setTargetAtTime(vol.music * v, ctx.currentTime, 0.15); }

  root.RPAudio = {
    init, resume, ready, now, at, reportedLatency, get ctx() { return ctx; },
    kick, snare, hat, bass, keys, click, shape, miss, sparkle, ui, band, hz,
    decode, load, playBuf, stopBuf, guessTempo, resync: () => { off = null; },
    setVolume, duck, cut, leadTo,
  };
})(window);
