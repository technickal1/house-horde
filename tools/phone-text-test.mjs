// Phone pages show what the TV sends as plain text, whatever it holds. Takes real messages from a TV (phone-states.json),
// puts page code in place of each value in turn, and checks that none of it becomes part of the phone's page.
// Serve the repo first:  python3 -m http.server 8765   then:  node tools/phone-text-test.mjs [game ...]
// For a game elsewhere:  node tools/phone-text-test.mjs <address of its folder> <its own file of messages, { "": [...] }>
// After adding something to a game's messages, add one that has it to phone-states.json.
import { createRequire } from 'module'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'), args = process.argv.slice(2), away = /^http/.test(args[0] || '');
const all = JSON.parse(fs.readFileSync(away ? args[1] : path.join(import.meta.dirname, 'phone-states.json')));
const games = away ? [''] : args.length ? args : Object.keys(all), at = g => away ? args[0] : 'http://localhost:8765/' + (g === 'house-horde' ? '' : g + '/');
const b = await chromium.launch(); let bad = 0;
await Promise.all(games.map(async g => {
  const p = await b.newPage({ viewport: { width: 390, height: 780 } }); await p.routeWebSocket(/.*/, () => {}); await p.goto(at(g) + 'controller.html');
  const r = await p.evaluate(({ states, hh }) => {
    const CODE = `x"'><img data-planted src="data:,">`, found = new Set(); let tried = 0, shownOk = 0;
    const put = o => { if (hh) { st = o; try { show(); } catch (e) { return false; } } else try { show(o); } catch (e) { return false; } return true; };
    const leaves = (o, at = []) => o && typeof o === 'object' ? Object.entries(o).flatMap(([k, v]) => leaves(v, [...at, k])) : [at];
    for (const s of states) {
      if (put(structuredClone(s))) shownOk++;
      for (const way of leaves(s)) {
        if (way.length === 1 && way[0] === 'v') continue; // (a newer version only makes the page load again)
        const o = structuredClone(s); let q = o; for (const k of way.slice(0, -1)) q = q[k]; q[way.at(-1)] = CODE; tried++; put(o);
        if (document.querySelector('[data-planted]')) { found.add(way.map(k => /^\d+$/.test(k) ? '*' : k).join('.')); document.querySelectorAll('[data-planted]').forEach(e => e.remove()); }
      }
    }
    return { tried, shownOk, found: [...found] };
  }, { states: all[g], hh: g === 'house-horde' });
  const ok = !r.found.length && r.shownOk === all[g].length; if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${g || at(g)}: ${r.tried} values in ${r.shownOk} of ${all[g].length} messages${r.found.length ? ', became page code: ' + r.found.join(', ') : ''}`);
}));
await b.close(); if (bad) process.exit(1); console.log('all phone pages show text as text');
