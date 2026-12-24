// Every sound is made here, and every one swells in: a sudden noise can set off an unwanted movement for some players.
const Sound = (() => {
  let ctx, out, hum, on = true; try { on = localStorage.getItem('hr-sound') !== 'off'; } catch (e) {}
  const live = () => ctx && ctx.state === 'running';
  function wake() {
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = on ? 0.5 : 0; out.connect(ctx.destination);
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 165; g.gain.value = 0; o.connect(g).connect(out); o.start(); hum = { o, g };
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch (e) { ctx = null; }
  }
  function note(f, at = 0, len = 0.5, vol = 0.2, rise = 0.15, to = f) {
    if (!live() || !on) return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + rise); g.gain.linearRampToValueAtTime(0, t + rise + len);
    o.connect(g).connect(out); o.start(t); o.stop(t + rise + len + 0.05);
  }
  return {
    wake, on: () => on,
    toggle() { on = !on; try { localStorage.setItem('hr-sound', on ? 'on' : 'off'); } catch (e) {} if (out) out.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.1); return on; },
    // the hum climbs as the ball grows, so the moment to swing can be heard
    hum(size) { if (!live()) return; hum.g.gain.setTargetAtTime(size > 0 ? 0.05 + 0.13 * size : 0, ctx.currentTime, 0.12); if (size > 0) hum.o.frequency.setTargetAtTime(165 + 165 * size, ctx.currentTime, 0.05); },
    bat(big) { note(big ? 196 : 175, 0, 0.3, 0.32, 0.06, big ? 262 : 196); if (big) note(392, 0.15, 0.7, 0.14); },
    base(n) { note([392, 440, 494, 587][n] || 392, 0, 0.35, 0.13); },
    home() { [262, 330, 392, 523].forEach((f, i) => note(f, i * 0.05, 0.8, 0.11)); },
    catch() { note(294, 0, 0.25, 0.2, 0.05, 392); note(587, 0.12, 0.4, 0.1); },
    homer() { [262, 330, 392, 523, 659, 784].forEach((f, i) => note(f, 0.25 + i * 0.12, 0.9, 0.11)); },
    step() { note(330, 0, 0.12, 0.05); }, pick() { note(392, 0, 0.3, 0.16); note(523, 0.14, 0.4, 0.14); },
    end() { [262, 330, 392, 523, 659].forEach((f, i) => note(f, i * 0.2, 1, 0.12)); },
  };
})();
