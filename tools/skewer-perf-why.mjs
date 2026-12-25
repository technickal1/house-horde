// The long answer of tools/skewer-perf.mjs (its "why"): where the time went, what forced a layout, what was painted, the layers and the slowest functions.
export function why(events, layers) {
  const main = events.find(e => e.name === 'thread_name' && e.args.name === 'CrRendererMain'), X = events.filter(e => e.ph === 'X');
  const tid = X.filter(e => e.name === 'FunctionCall').reduce((m, e) => (m[e.pid + ':' + e.tid] = (m[e.pid + ':' + e.tid] || 0) + 1, m), {}), key = Object.entries(tid).sort((a, b) => b[1] - a[1])[0][0];
  const mine = X.filter(e => e.pid + ':' + e.tid === key).sort((a, b) => a.ts - b.ts || b.dur - a.dur), self = {}, tasks = [];
  const stack = [];
  for (const e of mine) { e.own = e.dur; while (stack.length && stack.at(-1).ts + stack.at(-1).dur <= e.ts) stack.pop(); if (stack.length) stack.at(-1).own -= e.dur; else tasks.push(e); e.top = stack[0] || e; stack.push(e); }
  for (const e of mine) self[e.name] = (self[e.name] || 0) + e.own / 1000;
  console.log('  main thread, own ms: ' + Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => k + ' ' + Math.round(v)).join(', '));
  // forced layouts and what asked for them
  const forced = {}; for (const e of mine) if (/^(Layout|UpdateLayoutTree)$/.test(e.name)) { const s = e.args.beginData?.stackTrace?.[0], k = e.name + ' ' + (s ? 'forced by ' + s.functionName + ':' + s.lineNumber : 'in the frame'); (forced[k] ||= [0, 0, 0]); forced[k][0]++; forced[k][1] += e.dur / 1000; forced[k][2] += e.args.elementCount || e.args.beginData?.dirtyObjects || 0; }
  for (const [k, v] of Object.entries(forced).sort((a, b) => b[1][1] - a[1][1]).slice(0, 10)) console.log(`    ${k}: ${v[0]} times, ${Math.round(v[1])} ms, ${v[2]} elements`);
  const lay = {}; for (const e of mine) if (e.name === 'Layout') { const r = e.args.endData?.layoutRoots || [], b = e.args.beginData || {}, k = r.map(x => x.nodeName || x.nodeId).slice(0, 3).join('+') + ' of ' + b.totalObjects; (lay[k] ||= [0, 0, 0]); lay[k][0]++; lay[k][1] += e.dur / 1000; lay[k][2] += b.dirtyObjects; }
  for (const [k, v] of Object.entries(lay).sort((a, b) => b[1][1] - a[1][1]).slice(0, 12)) console.log(`    layout ${k}: ${v[0]} times, ${Math.round(v[1])} ms, ${v[2]} dirty`);
  const dec = {}; for (const e of X) if (/ecode/.test(e.name)) { (dec[e.name] ||= []).push(e.dur / 1000); } for (const [k, v] of Object.entries(dec)) console.log(`    ${k}: ${v.length} times, ${Math.round(v.reduce((a, b) => a + b, 0))} ms, longest ${v.sort((a, b) => b - a).slice(0, 5).map(x => x.toFixed(1)).join(' ')}`);
  const long = tasks.filter(t => t.dur > 50000).sort((a, b) => b.dur - a.dur); console.log(`  ${long.length} tasks over 50 ms`);
  for (const t of long.slice(0, 8)) { const s = {}; for (const e of mine) if (e.top === t) s[e.name] = (s[e.name] || 0) + e.own / 1000; console.log(`    ${Math.round(t.dur / 1000)} ms at ${((t.ts - mine[0].ts) / 1e6).toFixed(1)} s: ` + Object.entries(s).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => k + ' ' + Math.round(v)).join(', ')); }
  // paints by layer/node
  const pn = {}; for (const e of mine) if (e.name === 'Paint') { const c = e.args.data.clip, w = Math.abs(c[2] - c[0]), h = Math.abs(c[5] - c[1]), k = (e.args.data.nodeName || '?') + ' ' + Math.round(w) + 'x' + Math.round(h); pn[k] = (pn[k] || 0) + 1; }
  console.log('  paints: ' + Object.entries(pn).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => v + ' x ' + k).join(', '));
  const ls = {}; for (const l of layers) { const k = Math.round(l.width) + 'x' + Math.round(l.height); (ls[k] ||= [0, 0]); ls[k][0]++; ls[k][1] = Math.max(ls[k][1], l.paintCount); } console.log('  layers: ' + Object.entries(ls).sort((a, b) => b[1][1] - a[1][1]).slice(0, 24).map(([k, v]) => `${v[0]} x ${k} (painted ${v[1]})`).join(', '));
  // the script, by function
  const nodes = new Map(), total = {}; let n = 0; for (const e of events.filter(e => e.name === 'ProfileChunk')) { const c = e.args.data.cpuProfile, dt = e.args.data.timeDeltas || []; for (const x of c?.nodes || []) nodes.set(e.pid + ':' + e.id + ':' + x.id, x); (c?.samples || []).forEach((s, i) => { const x = nodes.get(e.pid + ':' + e.id + ':' + s); if (x) { const k = x.callFrame.functionName + ':' + (x.callFrame.lineNumber + 1); total[k] = (total[k] || 0) + (dt[i] || 0) / 1000; n++; } }); }
  console.log('  own ms by function: ' + Object.entries(total).sort((a, b) => b[1] - a[1]).slice(0, 16).map(([k, v]) => k + ' ' + Math.round(v)).join(', '));
}
