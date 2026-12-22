// Fence Hoppers sound check: plays every effect into a file nobody hears and measures how loud it is next to the music,
// both in full and as a phone's small speaker plays it (no low notes). Serve the repo first:
//   python3 -m http.server 8765   then:  node tools/fence-sound.mjs
import { createRequire } from 'module'; const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch(), p = await b.newPage(); await p.goto('http://localhost:8765/fence-hoppers/CREDITS.txt');
const rows = await p.evaluate(async () => {
  const R = 44100, SEC = 2.6, out = [];
  // the loudest 100 ms, in dB, and the highest peak
  const loud = a => { let best = 0, peak = 0; const w = R / 10; for (let i = 0; i + w < a.length; i += w / 2) { let s = 0; for (let j = 0; j < w; j++) { const v = a[i + j]; s += v * v; if (Math.abs(v) > peak) peak = Math.abs(v); } best = Math.max(best, s / w); } return [10 * Math.log10(best + 1e-9), peak]; };
  const small = async buf => { const o = new OfflineAudioContext(1, buf.length, R), s = o.createBufferSource(), h = o.createBiquadFilter(), h2 = o.createBiquadFilter(); s.buffer = buf; h.type = h2.type = 'highpass'; h.frequency.value = h2.frequency.value = 450; s.connect(h).connect(h2).connect(o.destination); s.start(); return (await o.startRendering()).getChannelData(0); };
  const measure = async (name, play, music) => {
    const o = new OfflineAudioContext(1, R * SEC, R); Object.defineProperty(o, 'state', { value: 'running' }); o.resume = async () => {}; window.AudioContext = function () { return o; };
    const real = window.fetch; if (!music) window.fetch = async () => { throw new Error('quiet'); };
    const A = await import('/fence-hoppers/audio.js?' + name); A.wake(); if (music) { await new Promise(r => setTimeout(r, 2500)); } window.fetch = real; play(A);
    const buf = await o.startRendering(), [full, peak] = loud(buf.getChannelData(0)), [phone] = loud(await small(buf)); out.push({ name, full: +full.toFixed(1), phone: +phone.toFixed(1), peak: +peak.toFixed(2) });
  };
  await measure('music', () => {}, true); await measure('mower', A => A.mowerNear(0.7)); await measure('charge', A => A.mowerNear(1.3));
  const { fx } = await import('/fence-hoppers/audio.js'); for (const k of Object.keys(fx)) await measure(k, A => A.fx[k](1));
  return out;
});
const m = rows[0]; for (const r of rows.sort((a, b) => b.phone - a.phone)) console.log(r.name.padEnd(9), `full ${r.full} dB (${(r.full - m.full).toFixed(1)} vs music)`.padEnd(34), `phone ${r.phone} (${(r.phone - m.phone).toFixed(1)})`.padEnd(24), 'peak', r.peak);
await b.close();
