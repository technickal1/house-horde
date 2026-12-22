// ?look=test: times the same yards with six of each kind of runner, by itself, and shows the results. Add #hi or #lo to force the drawing quality,
// ?secs=8 for a quicker look. kinds=code,blocks,flat,still also times block runners without their paint and without moving, to find what costs the most. For later, faster yards: ?look=test&kinds=blocks&skill=normal&secs=120 (kinds is a list with commas). Every kind is timed twice, in the opposite order the second time, so a device warming up doesn't favour one.
// Prints LOOKTEST lines, then LOOKTEST-DONE.
const ASK = new URLSearchParams(location.search), ALL = [['code', 'Runners built in code'], ['blocks', 'Block runners'], ['flat', 'Blocks, no paint'], ['still', 'Blocks, not moving']], ASKED = (ASK.get('kinds') || 'code,blocks').split(','), KINDS = ALL.filter(([k]) => ASKED.includes(k));
const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const wait = ms => new Promise(r => setTimeout(r, ms));

export default async function test(D, ART) {
  const secs = +ASK.get('secs') || 20, el = document.createElement('div'), real = Math.random, all = [];
  el.style.cssText = 'position:fixed;z-index:99;left:5vw;bottom:6vh;background:#2a1c18;color:#fff;font:700 max(20px,3.4vh)/1.35 Grandstander,system-ui,sans-serif;padding:.5em .9em;border-radius:.6em;pointer-events:none'; document.body.append(el);
  while (D.seats.length < 6) D.newSeat();
  const load = async k => { ART.dropModels(); ART.trial.flat = k === 'flat'; ART.trial.still = k === 'still'; if (k !== 'code') await Promise.all([0, 1, 2, 3, 4, 5].map(i => ART.loadModel(i))); };
  const time = async (k, name, round) => {
    el.textContent = `${name} (${all.length + 1} of ${KINDS.length * 2})`; await load(k); Math.random = rng(11); D.save.skill = ASK.get('skill') || 'easy'; D.begin(); D.setBots({ slip: 0, wob: 0 }); await wait(4000); // the first seconds settle
    const gaps = [], end = performance.now() + secs * 1000; let last = performance.now(), calls = 0, tris = 0; const parts = []; // the slowest five seconds, and the yard they were in
    await new Promise(done => requestAnimationFrame(function f() { const now = performance.now(), i = D.info(); gaps.push(now - last); const k = (now - end + secs * 1000) / 5000 | 0, y = D.run.yardNow && D.run.yardNow(); (parts[k] = parts[k] || { n: 0, ms: 0, yard: y ? y.yard : '' }).n++; parts[k].ms += now - last; last = now; calls += i.calls; tris += i.tris; if (now < end && D.mode === 'play') requestAnimationFrame(f); else done(); }));
    const n = gaps.length, sum = gaps.reduce((a, b) => a + b, 0), order = gaps.slice().sort((a, b) => a - b), r = { kind: k, round, fps: +(n * 1000 / sum).toFixed(1), slow95: +order[n * 0.95 | 0].toFixed(1), late: +(gaps.filter(g => g > 25).length / n * 100).toFixed(1), work: window.__stats ? window.__stats.ms : 0, calls: Math.round(calls / n), tris: Math.round(tris / n), secs: +(sum / 1000).toFixed(1), fences: D.run.fences, speed: +D.run.baseSpeed().toFixed(1), players: D.run.players.length };
    const low = parts.map((q, k) => ({ fps: +(q.n * 1000 / q.ms).toFixed(1), at: k * 5, yard: q.yard, ms: q.ms })).filter(q => q.ms > 3000).sort((a, b) => a.fps - b.fps).slice(0, 3); for (const q of low) delete q.ms; r.low = low;
    console.log('LOOKTEST ' + JSON.stringify(r)); all.push(r);
  };
  await wait(1500); for (const [k, n] of KINDS) await time(k, n, 1); for (const [k, n] of KINDS.slice().reverse()) await time(k, n, 2);
  Math.random = real; D.pause(); const c = document.getElementById('c'), gl = c.getContext('webgl2') || c.getContext('webgl'), x = gl.getExtension('WEBGL_debug_renderer_info');
  const mean = (k, f) => { const q = all.filter(r => r.kind === k); return +(q.reduce((a, r) => a + r[f], 0) / q.length).toFixed(1); }, rows = KINDS.map(([k, name]) => ({ name, fps: mean(k, 'fps'), slow95: mean(k, 'slow95'), late: mean(k, 'late'), work: mean(k, 'work'), tris: Math.round(mean(k, 'tris')), calls: Math.round(mean(k, 'calls')) }));
  console.log('LOOKTEST-DONE ' + JSON.stringify({ size: [c.width, c.height], screen: [innerWidth, innerHeight, devicePixelRatio], gpu: x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : '', rows }));
  el.style.cssText += ';inset:0;padding:7vh 7vw;border-radius:0;font-size:max(17px,4.2vh)';
  el.innerHTML = `<div style="font-size:1.5em;margin-bottom:.5em">Six runners on this screen</div><table style="border-spacing:0 .35em;width:100%;text-align:right"><tr style="color:#ffd257"><td></td><td>Frames a second</td><td>Late frames</td><td>Triangles</td></tr>${rows.map(r => `<tr><td style="text-align:left">${r.name}</td><td>${r.fps}</td><td>${r.late}%</td><td>${r.tris.toLocaleString('en-US')}</td></tr>`).join('')}</table><div style="font-size:.75em;margin-top:.8em">Drawn at ${c.width} by ${c.height}. 60 frames a second is the most a TV can show.</div>`;
}
