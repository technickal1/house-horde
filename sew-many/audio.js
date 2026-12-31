// Sew Many's sounds: soft round tones made with Web Audio, no files. Each patch added to a line plays the next note up a
// five-note scale, so any line is a little tune that can't sound wrong; sewing it answers with a warm chime.
const SCALE = [0, 2, 4, 7, 9], hz = n => 261.63 * 2 ** ((SCALE[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12); // C D E G A from middle C
export function makeSound(tv) {
  let ctx = null, out, air, on = true;
  const open = () => {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
      ctx = new AC({ latencyHint: tv ? 'playback' : 'interactive' }); // the TV drops sound the quick way (docs/DESIGN.md)
      out = ctx.createGain(); out.gain.value = .75; const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 2600; out.connect(soft); soft.connect(ctx.destination);
      air = ctx.createDelay(1); air.delayTime.value = .19; const back = ctx.createGain(); back.gain.value = .22; air.connect(back); back.connect(air); back.connect(soft); // a small room
    }
    if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {}); return true;
  };
  /** One soft bar-chime note: a round tone, a quiet one an octave up that fades sooner, no hard edge at the start. */
  function tone(f, at = 0, vol = .3, long = .7, rise = .012) {
    const t = ctx.currentTime + at;
    for (const [m, v, l] of [[1, 1, 1], [2, .22, .45], [3.98, .05, .2]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + rise); g.gain.setTargetAtTime(0, t + rise, long * l / 3.2);
      o.connect(g); g.connect(out); if (m === 1) g.connect(air); o.start(t); o.stop(t + rise + long * l * 2); o.onended = () => g.disconnect();
    }
  }
  const step = n => n < 11 ? n : 5 + (n - 5) % 6, say = f => (...a) => { if (on && open()) f(...a); };
  return {
    open, set on(v) { on = v; if (!v && ctx) ctx.suspend().catch(() => {}); }, get state() { return ctx?.state; },
    /** The nth patch of a line, from 0. After the top of the scale it goes round the last six notes, never shrill. */
    link: say(n => tone(hz(step(n)), 0, .26, .55)),
    unlink: say(n => tone(hz(step(n)), 0, .12, .3)),
    /** The line changes into one patch: a low warm note with a chord rolled over it. Longer lines get one more note. */
    sew: say(n => { const k = [0, 2, 1][n % 3]; tone(hz(k - 5), .02, .3, 1.1, .03); [k, k + 2, k + 4, ...(n > 4 ? [k + 5] : [])].forEach((s, i) => tone(hz(s), .05 + i * .065, .19, .9, .02)); }),
    /** A number never made before. */
    best: say(() => { [0, 2, 3, 5, 7].forEach((s, i) => tone(hz(s), .3 + i * .11, .2, 1.2, .02)); tone(hz(-5), .3, .26, 1.8, .06); }),
    shake: say(() => { [4, 2, 5, 3, 6].forEach((s, i) => tone(hz(s), i * .07, .13, .35)); }),
    no: say(() => tone(hz(-4), 0, .16, .22, .02)),
    pick: say(() => tone(hz(2), 0, .12, .25)),
    end: say(() => { [5, 3, 2, 0].forEach((s, i) => tone(hz(s), i * .2, .2, 1.3, .03)); tone(hz(-5), .6, .28, 2, .06); }),
    sleep() { ctx?.suspend().catch(() => {}); },
  };
}
