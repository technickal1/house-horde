// Fence Hoppers: plays tools/fence-band.js in a headless browser and saves fence-hoppers/music-1.mp3 to music-3.mp3 (needs ffmpeg).
// Serve the repo first:  python3 -m http.server 8765   then:  node tools/fence-music.mjs [1, 2 or 3 for just one]
import { createRequire } from 'module'; import { writeFileSync, unlinkSync } from 'fs'; import { execFileSync } from 'child_process'; import { fileURLToPath } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright'), b = await chromium.launch(), out = n => fileURLToPath(new URL(`../fence-hoppers/music-${n + 1}.mp3`, import.meta.url));
await Promise.all((process.argv[2] ? [+process.argv[2] - 1] : [0, 1, 2]).map(async n => {
  const p = await b.newPage(); await p.goto('http://localhost:8765/fence-hoppers/CREDITS.txt');
  const r = await p.evaluate(async n => {
    const { band } = await import('/tools/fence-band.js'), w = await band(n), L = w.getChannelData(0), R = w.getChannelData(1), d = new Int16Array(L.length * 2); let peak = 0; for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
    for (let i = 0; i < L.length; i++) { d[i * 2] = L[i] / peak * (n === 2 ? 25000 : 29000); d[i * 2 + 1] = R[i] / peak * (n === 2 ? 25000 : 29000); } const u = new Uint8Array(d.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return { s: btoa(s), rate: w.sampleRate, peak };
  }, n);
  const raw = `/tmp/fence-music-${n}.pcm`; writeFileSync(raw, Buffer.from(r.s, 'base64')); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', r.rate, '-ac', '2', '-i', raw, '-codec:a', 'libmp3lame', '-q:a', '5', out(n)]); unlinkSync(raw); console.log(out(n), 'peak before levelling', r.peak.toFixed(2));
}));
await b.close();
