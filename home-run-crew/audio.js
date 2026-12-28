// Every sound is made here. In the One Button game every one swells in slowly: a sudden noise can set off an unwanted movement for some players.
const Sound = (() => {
  let ctx, out, hum, hiss, on = true; try { on = localStorage.getItem('hr-sound') !== 'off'; } catch (e) {}
  const live = () => ctx && ctx.state === 'running', SCALE = [262, 294, 330, 392, 440, 523]; // one note for each player
  function wake() {
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)(/[?&]tv\b/.test(location.search) && !/quicksound/.test(location.href) ? { latencyHint: 'playback' } : {}); // the TV drops sound when asked the quick way (docs/DESIGN.md)
         out = ctx.createGain(); out.gain.value = on ? 0.5 : 0; out.connect(ctx.destination);
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 165; g.gain.value = 0; o.connect(g).connect(out); o.start(); hum = { o, g };
        hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch (e) { ctx = null; }
  }
  function shape(node, at, len, vol, rise) { const t = ctx.currentTime + at, g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + rise); g.gain.linearRampToValueAtTime(0, t + rise + len); node.connect(g).connect(out); node.start(t); node.stop(t + rise + len + 0.05); }
  function note(f, at = 0, len = 0.5, vol = 0.2, rise = 0.15, to = f) {
    if (!live() || !on) return; const t = ctx.currentTime + at, o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len); shape(o, at, len, vol, rise);
  }
  /** air, a bat, a crowd: noise through a filter that can slide */
  function rush(f, at, len, vol, rise, to = f, q = 1) {
    if (!live() || !on) return; const t = ctx.currentTime + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = hiss; s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.linearRampToValueAtTime(to, t + rise + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + rise); g.gain.linearRampToValueAtTime(0, t + rise + len); s.connect(b).connect(g).connect(out); s.start(t); s.stop(t + rise + len + 0.05);
  }
  return {
    wake, on: () => on,
    toggle() { on = !on; try { localStorage.setItem('hr-sound', on ? 'on' : 'off'); } catch (e) {} if (out) out.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.1); return on; },
    // the hum climbs as the ball comes, so the moment to swing can be heard
    hum(size) { if (!live()) return; hum.g.gain.setTargetAtTime(size > 0 ? 0.05 + 0.13 * size : 0, ctx.currentTime, 0.12); if (size > 0) hum.o.frequency.setTargetAtTime(165 + 165 * size, ctx.currentTime, 0.05); },
    pop() { note(196, 0, 0.12, 0.14, 0.03, 330); },
    /** 1 a little hit, 2 a good one, 3 a perfect one */
    bat(n) { note([0, 165, 175, 196][n], 0, 0.3, 0.2 + n * 0.04, 0.06, [0, 175, 196, 262][n]); rush(1500, 0, 0.09, 0.1 + n * 0.07, 0.03, 900, 1.5); if (n > 2) { note(784, 0.05, 0.9, 0.1); note(392, 0.15, 0.7, 0.14); } },
    whiff() { rush(500, 0, 0.18, 0.14, 0.08, 1300, 2); },
    cheer(much) { rush(700, 0, 1.4, 0.16 * much, 0.45, 1100, 0.8); rush(1500, 0.1, 1.1, 0.07 * much, 0.4, 1900, 1.2); },
    base(i) { note(SCALE[i] || 392, 0, 0.35, 0.13, 0.08); },
    home() { [262, 330, 392, 523].forEach((f, i) => note(f, i * 0.05, 0.8, 0.09)); },
    /** a runner gets set: their own note, short and quiet */
    set(i) { note((SCALE[i] || 392) / 2, 0, 0.14, 0.12, 0.04); },
    catch(fine) { rush(420, 0, 0.08, 0.2, 0.02, 260, 1); note(294, 0, 0.25, 0.18, 0.05, 392); note(587, 0.12, 0.4, 0.1); if (fine) note(784, 0.2, 0.6, 0.1); },
    drop() { note(130, 0, 0.2, 0.16, 0.05, 98); },
    homer() { [262, 330, 392, 523, 659, 784].forEach((f, i) => note(f, 0.25 + i * 0.12, 0.9, 0.11)); },
    jingle() { [392, 523, 440, 587].forEach((f, i) => note(f, i * 0.16, 0.35, 0.1, 0.06)); },
    step() { note(330, 0, 0.12, 0.05); }, pick() { note(392, 0, 0.3, 0.16); note(523, 0.14, 0.4, 0.14); },
    star() { [523, 659, 784, 1047].forEach((f, i) => note(f, 0.1 + i * 0.1, 0.7, 0.1, 0.06)); },
    end() { [262, 330, 392, 523, 659].forEach((f, i) => note(f, i * 0.2, 1, 0.12)); },
  };
})();
