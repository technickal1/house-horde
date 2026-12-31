// Color check: how far apart are the colors that have to be told apart, for people who see them all and for the three kinds
// of color blindness? Run: node tools/colorblind.mjs   (exit code 1 when a set fails)
// The colors are read out of the games themselves, so this can't drift away from what is on screen.
// Sight: Machado, Oliveira and Fernandes 2009, full strength. Distance: CIEDE2000 (about 1 is just visible side by side).
import { readFileSync } from 'node:fs';
const SEE = {
  'full color': [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  'no red (protan)': [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  'no green (deutan)': [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  'no blue (tritan)': [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
const lin = v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const rgb = h => [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16)));
const lab = ([r, g, b]) => {
  const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
export const seen = (h, m) => lab(SEE[m].map(w => Math.min(1, Math.max(0, w[0] * rgb(h)[0] + w[1] * rgb(h)[1] + w[2] * rgb(h)[2]))));
export function de([L1, a1, b1], [L2, a2, b2]) { // CIEDE2000
  const R = Math.PI / 180, C = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2, G = 0.5 * (1 - Math.sqrt(C ** 7 / (C ** 7 + 25 ** 7)));
  const p1 = (1 + G) * a1, p2 = (1 + G) * a2, c1 = Math.hypot(p1, b1), c2 = Math.hypot(p2, b2), hue = (b, a) => a || b ? (Math.atan2(b, a) / R + 360) % 360 : 0;
  const h1 = hue(b1, p1), h2 = hue(b2, p2), dL = L2 - L1, dC = c2 - c1; let dh = c1 * c2 ? h2 - h1 : 0; if (dh > 180) dh -= 360; if (dh < -180) dh += 360;
  const dH = 2 * Math.sqrt(c1 * c2) * Math.sin(dh / 2 * R), L = (L1 + L2) / 2, c = (c1 + c2) / 2;
  let h = h1 + h2; if (c1 * c2) h = Math.abs(h1 - h2) <= 180 ? h / 2 : h < 360 ? h / 2 + 180 : h / 2 - 180;
  const T = 1 - 0.17 * Math.cos((h - 30) * R) + 0.24 * Math.cos(2 * h * R) + 0.32 * Math.cos((3 * h + 6) * R) - 0.2 * Math.cos((4 * h - 63) * R);
  const sL = 1 + 0.015 * (L - 50) ** 2 / Math.sqrt(20 + (L - 50) ** 2), sC = 1 + 0.045 * c, sH = 1 + 0.015 * c * T;
  const rT = -Math.sin(60 * Math.exp(-(((h - 275) / 25) ** 2)) * R) * 2 * Math.sqrt(c ** 7 / (c ** 7 + 25 ** 7));
  return Math.sqrt((dL / sL) ** 2 + (dC / sC) ** 2 + (dH / sH) ** 2 + rT * (dC / sC) * (dH / sH));
}
// the closest pair of a list of colors, for each kind of sight; skip(i, j) leaves out pairs that something else already tells apart
export function closest(list, skip = () => false) {
  return Object.keys(SEE).map(m => { const L = list.map(h => seen(h, m)); let best = { m, d: 1e9 };
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { if (skip(i, j)) continue; const d = de(L[i], L[j]); if (d < best.d) best = { m, d, i, j }; } return best; });
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), all = s => s.match(/#[0-9a-f]{6}/gi), pick = (f, re) => { const m = re.exec(read(f)); if (!m) throw new Error('not found in ' + f + ': ' + re); return all(m[1]); };
  let bad = 0;
  const check = (name, list, need, skip) => { for (const c of closest(list, skip)) { const ok = c.d >= need; if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}, ${c.m}: closest ${c.d.toFixed(1)} (needs ${need}) ${list[c.i]} ${list[c.j]}`); } };
  // Players also have a pattern and a face, pieces a shape, gates a sign and a pattern, arrows a direction. Color still has to hold up by itself.
  const fam = pick('index.html', /const PAL0=\[([^\]]*)\]/), run = [...read('fence-hoppers/cast.js').matchAll(/kind: '.*?color: '(#\w{6})'.*? p: (\d)/g)];
// The limits are the party kit's (kit/README.md in clunker-dash-tv): 25 for the first four players, 20 for six, 15 for everyone.
  const crowd = (name, l) => { check(name + ', the first four', l.slice(0, 4), 25); check(name + ', the first six', l.slice(0, 6), 20); check(name + ', all', l, 15); };
  crowd('House Horde players', fam);
  if (String(pick('sprout-swap/game.js', /const PAL = \[([^\]]*)\]/)) !== String(fam)) { bad++; console.log('FAIL Sprout Swap and House Horde have different player colors'); }
  const gates = /GCOL=\{(.*?)\},PAPER/.exec(read('index.html'))[1]; check('House Horde, gates', ['bad', 'gold', 'big', 'mul', 'plus'].map(k => new RegExp(k + ":\\['(#\\w{6})").exec(gates)[1]), 16);
  crowd('Fence Hoppers runners', run.map(r => r[1])); check('Fence Hoppers, runners who share a pattern', run.map(r => r[1]), 20, (i, j) => run[i][2] !== run[j][2]);
  const cross = [...read('crosswalk-crew/art.js').matchAll(/shape: '\w+', color: '(#\w{6})'/g)].map(m => m[1]); crowd('Crosswalk Crew hoppers', cross);
  if (String(cross) !== String(fam.slice(0, 6))) { bad++; console.log('FAIL Crosswalk Crew and House Horde have different player colors'); }
  check('Sprout Swap, pieces', pick('sprout-swap/art.js', /const COLORS = \[([^\]]*)\]/), 13);
  const pups = [...read('riff-pals/art.js').matchAll(/cap: '(#\w{6})'/g)].map(m => m[1]); crowd('Riff Pals pups', pups); if (String(pups) !== String(fam.slice(0, 6))) { bad++; console.log('FAIL Riff Pals and House Horde have different player colors'); }
  check('Riff Pals, arrows', [...read('riff-pals/art.js').matchAll(/name: '(?:Left|Up|Right)', fill: '(#\w{6})'/g)].map(m => m[1]), 19);
  const paper = [...read('tools/paper/runners.js').matchAll(/key: '\w+', color: '(#\w{6})'.*? pat: (\d)/g)];
  if (String(paper.map(r => r[1] + r[2])) !== String(run.map(r => r[1] + r[2]))) { bad++; console.log('FAIL the Paper runners have different colors or patterns from cast.js'); }
  // Leap Street: only the hero is orange, and in the one-button mode no car wears the colour of a path's mark (nothing should look linked that isn't).
  const hex = t => t.match(/0x[0-9a-f]{6}/gi).map(h => '#' + h.slice(2)), leap = read('leap-street/game.js'), one = read('leap-street/one/game.js'), cars = hex(/const CAR_COLORS = \[([^\]]*)\]/.exec(leap)[1]);
  const marks = [...one.matchAll(/size: [\d.]+, color: (0x\w{6})/g)].flatMap(m => hex(m[1])), traffic = hex(/const PAINTS = \[([^\]]*)\]/.exec(one)[1]);
  check('Leap Street, the hero against the cars', ['#f07a2a', ...cars], 11.5, i => i > 0); check('Leap Street, rail light on and off', ['#ffb020', '#552222', '#4a2f22'], 30, i => i > 0);
  // Its streets change ground: the edge of the square under the hero has to stand out on each one. And Relay's six hoppers are the shared players, each with a shape too.
  const ground = [...leap.matchAll(/name: '([^']+)', grass: \[([^\]]*)\]/g)]; check('Leap Street, the square under the hero on every street', [...hex(/const spot = [^;]*/.exec(leap)[0]).slice(0, 1), ...ground.flatMap(m => hex(m[2]))], 25, i => i > 0);
  const hoppers = [...leap.matchAll(/\{ color: '(#\w{6})', shape:/g)].map(m => m[1]); if (String(hoppers) !== String(fam.slice(0, 6))) { bad++; console.log('FAIL Leap Street and House Horde have different player colors'); }
  check('Leap Street one button, the marks', marks, 13); check('Leap Street one button, cars against marks', [...marks, ...traffic], 11.5, (i, j) => (i < 3) === (j < 3)); check('Leap Street one button, marks on the grass', ['#7ec850', ...marks], 13, i => i > 0);
  // Skewer Crew: foods and sauces each have their own shape or marks as well, and "you" is the kit's first player color with its stripes.
  const sk = k => pick('skewer-crew/art.js', new RegExp(`${k} = (\\{[^}]*\\}|'#\\w{6}')`)), food = sk('FOOD_COLORS'), sauce = sk('SAUCE_COLORS'), [skYou] = sk('YOU'), skInk = pick('skewer-crew/style.css', /--ink:(#\w{6})/), skPaper = pick('skewer-crew/style.css', /--paper:(#\w{6})/);
  check('Skewer Crew, foods', food, 16); check('Skewer Crew, sauces', sauce, 20); check('Skewer Crew, a sauce on a food', [...sauce, ...food], 13, (i, j) => (i < 3) === (j < 3));
  check('Skewer Crew, you, a button, a ticket and paper', [skYou, ...sk('WOOD'), ...sk('TICKET'), ...skPaper], 20); check('Skewer Crew, words on paper', [...skInk, ...skPaper], 50);
  // The grill's meter (hatched, plain with a raised block, jagged) and burnt food, which also has its own outline and pale cracks.
  check('Skewer Crew, the parts of the grill meter', sk('METER'), 25); check('Skewer Crew, burnt food against cooked food', [/CHAR, ASH = '(#\w{6})'/.exec(read('tools/skewer-art/food.py'))[1], ...food], 16, i => i > 0);
  // The same three checks on the colours as they came out of the render, measured from the sprites by tools/skewer-art/pack.py.
  const seenFood = pick('skewer-crew/art/sprites.js', /SEEN_FOOD = (\{[^}]*\})/), seenSauce = pick('skewer-crew/art/sprites.js', /SEEN_SAUCE = (\{[^}]*\})/);
  check('Skewer Crew, foods as rendered', seenFood, 16); check('Skewer Crew, sauces as rendered', seenSauce, 20); check('Skewer Crew, a sauce on a food as rendered', [...seenSauce, ...seenFood], 13, (i, j) => (i < 3) === (j < 3));
  if (skYou !== '#414bc1' || pick('skewer-crew/style.css', /--you:(#\w{6})/)[0] !== skYou) { bad++; console.log("FAIL Skewer Crew's own player is not the kit's first player color"); }
  const looks = [...read('skewer-crew/art.js').matchAll(/\{ name: '\w+', color: '(#\w{6})', d: '/g)].map(m => m[1]); crowd('Skewer Crew players', looks); // each with a shape and its name
  if (String(looks) !== String(fam.slice(0, 6))) { bad++; console.log('FAIL Skewer Crew and House Horde have different player colors'); }
  // Fire Truck Crew: the flames have to stand out from every wall they burn on, and the truck must not look like a fire.
  const fire = read('fire-truck-crew/game.js'), walls = [...new Set([...fire.matchAll(/walls: \[([^\]]*)\]/g)].flatMap(m => hex(m[1])))], flame = hex(/FLAMES = \[(0x\w{6})/.exec(read('fire-truck-crew/world.js'))[1])[0]; check('Fire Truck Crew, flames against the walls', [flame, ...walls], 20, i => i > 0); check('Fire Truck Crew, flames against the truck', [flame, '#c23a33'], 20);
  if (String(pick('fire-truck-crew/people.js', /const colors = \[([^\]]*)\]/).slice(0, fam.length)) !== String(fam)) { bad++; console.log('FAIL Fire Truck Crew and House Horde have different player colors'); }
  // Home Run Crew: the kit's six players, each with a shape on its chest.
  const crew = pick('home-run-crew/rules.js', /COLORS = \[([^\]]*)\]/); crowd('Home Run Crew players', crew); if (String(crew) !== String(fam.slice(0, 6))) { bad++; console.log('FAIL Home Run Crew and House Horde have different player colors'); }
  // Its crowd must not be taken for a player, and the ring that says "now" turns from cream to gold.
  const quiet = pick('home-run-crew/park.js', /QUIET = \[([^\]]*)\]/), [gold] = pick('home-run-crew/park.js', /GOLD = ([^,;]*)/), [cream] = pick('home-run-crew/park.js', /CREAM = ([^,;]*)/);
  check('Home Run Crew, players against the crowd', [...crew, ...quiet], 11.5, (i, j) => (i < 6) === (j < 6)); check('Home Run Crew, the ring, waiting and now', [cream, gold], 20);
  // Tinsel Time: the kit's nine players, its two extra and coal, a pattern each; three answers, which also have a letter and a line pattern.
  const tinsel = pick('tinsel-time/look.js', /LOOKS = \[(.*?)\]\.map/), three = [...read('tinsel-time/look.css').matchAll(/--[abc]:(#\w{6})/g)].map(m => m[1]); crowd('Tinsel Time players', tinsel); check('Tinsel Time, the three answers', three, 20);
  if (String(tinsel.slice(0, fam.length)) !== String(fam)) { bad++; console.log('FAIL Tinsel Time and House Horde have different player colors'); }
  // Sew Many: twelve fabrics, each with a pattern of its own and its number on a label. Their colors sit in the art script.
  check('Sew Many, fabrics', pick('tools/sew-art/fabrics.py', /BASE = \[([^\]]*)\]/), 14);
  console.log(bad ? bad + ' problems' : 'all good'); process.exitCode = bad ? 1 : 0;
}
