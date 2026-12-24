// The page: input, menus, phones and drawing each frame. The rules are in rules.js, the pictures in art/ (rendered by tools/homerun-art).
{
const $ = id => document.getElementById(id), { Game, Team, SPEEDS, T, COLORS, BASES, STAND } = Rules, cv = $('c'), g = cv.getContext('2d'), INK = '#1f2a3a', TAU = Math.PI * 2;
const flags = new Set(location.hash.slice(1).split(',')), TV = new URLSearchParams(location.search).has('tv') || !!window.hhApp, TOUCH = !TV && matchMedia('(pointer: coarse)').matches; document.body.classList.toggle('tv', TV);
const store = (k, v) => { try { return v === undefined ? JSON.parse(localStorage.getItem('hr-' + k)) : localStorage.setItem('hr-' + k, JSON.stringify(v)); } catch (e) { return null; } };
const saved = store('save') || {}, best = Object.assign({}, store('best')), speeds = { one: SPEEDS[saved.one] ? saved.one : 0, team: SPEEDS[saved.team] ? saved.team : 1 };
let mode = 'team', real = false, joined = [true, false, false, false, false, false], me = 0, touched = false; // me: the seat of this screen's own keys, touch or remote
let seats = joined.map((_, i) => ({ on: true, human: false })), game = null, menu = null, newsT = 0, hitOnce = false, now = 0;

// ---------- the field: where a place in the ballpark is on the screen ----------
let W = 0, H = 0, F = null;
const yard = $('yard'), crewPic = new Image(); crewPic.src = 'art/crew.webp';
function size() {
  W = innerWidth; H = innerHeight; const d = TV ? Math.min(1, 1280 / W) : Math.min(2, devicePixelRatio || 1), name = W > H ? 'wide' : 'tall', c = CAMERAS[name], s = Math.max(W / c.w, H / c.h);
  cv.width = Math.round(W * d); cv.height = Math.round(H * d); F = { ...c, d, s, cos: Math.cos(c.tilt), sin: Math.sin(c.tilt), ox: (W - c.w * s) / 2, oy: 0 };
  F.oy = Math.max(H - c.h * s, Math.min(0, H * 0.72 - P(0, 0).y)); if (!yard.src.endsWith(name + '.webp')) yard.src = `art/${name}.webp`; yard.style.width = c.w * s + 'px'; yard.style.transform = `translate(${F.ox}px,${F.oy}px)`;
}
/** field units to the screen; k is how many pixels a unit is there */
function P(x, y, z = 0) { const a = y - F.y, b = z - F.z, deep = a * F.cos - b * F.sin, k = F.f * F.h / deep * F.s; return { x: F.w / 2 * F.s + x * k + F.ox, y: F.h / 2 * F.s - (a * F.sin + b * F.cos) * k + F.oy, k }; }
function blit(name, x, y, { flip, z = 0, size = 1 } = {}) {
  const s = SPOTS[name], p = P(x, y, z), k = p.k * size, w = s[6] * k, h = s[7] * k; g.save(); g.translate(p.x, p.y); if (flip) g.scale(-1, 1);
  g.drawImage(crewPic, s[0], s[1], s[2], s[3], -s[4] * k, -s[5] * k, w, h); g.restore();
}
function oval(x, y, r, fill, line, stroke) { const p = P(x, y), up = P(x, y + r), down = P(x, y - r); g.beginPath(); g.ellipse(p.x, (up.y + down.y) / 2, r * p.k, (down.y - up.y) / 2, 0, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.lineWidth = line * p.k; g.strokeStyle = stroke || INK; g.stroke(); } }
const mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k), clamp = k => Math.max(0, Math.min(1, k)), near = (a, b, l) => { const d = Math.hypot(b.x - a.x, b.y - a.y); return d <= l ? { x: b.x, y: b.y } : { x: a.x + (b.x - a.x) / d * l, y: a.y + (b.y - a.y) / d * l }; };

// the six shapes of the crew, in the kit's order
const star = (n, inner, at = -90) => Array.from({ length: inner ? n * 2 : n }, (_, i) => { const a = (at + i * 360 / (inner ? n * 2 : n)) * Math.PI / 180, r = inner && i % 2 ? inner : 1; return [Math.cos(a) * r, Math.sin(a) * r]; });
const SHAPES = [star(28), [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]], [[0, -0.95], [1, 0.8], [-1, 0.8]], star(4), star(5, 0.48), star(6, 0, 0)];
const badge = i => `<svg viewBox="-1.2 -1.2 2.4 2.4" aria-hidden="true"><path d="M${SHAPES[i].map(p => p.map(v => v.toFixed(2)).join(' ')).join('L')}Z" fill="${COLORS[i]}" stroke="${INK}" stroke-width=".18" stroke-linejoin="round"/></svg>`;
const picture = (name, h) => { const [x, y, w, t] = SPOTS[name], k = h / t; return `<span class="pic" style="width:${w * k}px;height:${h}px;background-size:${crewPic.naturalWidth * k}px auto;background-position:${-x * k}px ${-y * k}px"></span>`; };

// ---------- where everybody is. Each one walks to its place; the rules say where that is. ----------
const who = joined.map((_, i) => ({ x: STAND[i][0], y: STAND[i][1], go: 0, turn: 'front', flip: false, step: 0 })), dog = { x: 1.6, y: 3.7, go: 0, flip: true, step: 0 }, machine = { x: 0, y: 3.1 };
let swing = 9, ball = null, bits = [];
// where runner n of the line stands at each base, so nobody hides anybody
function spot(i, base) {
  const line = game.crew(), n = line.findIndex(r => r.i === i), [x, y] = BASES[base];
  return base % 4 ? { x: x + (n - (line.length - 1) / 2) * 0.95, y: y + (n % 2 ? 0.35 : -0.1) } : W > H ? { x: 1.7 + (n % 3) * 1.15, y: n > 2 ? 0.95 : -0.25 } : { x: 1.65 + (n % 2) * 1.05, y: (n >> 1) * 0.95 - 0.7 };
}
function place(i) {
  if (!game || game.over) return { x: (i - 2.5) * (W > H ? 1.5 : 1.02), y: W > H ? -1.5 : -2.4 + (i % 2) * 0.9 }; // the whole crew in a row, under the title and the end card
  if (game.half === 'field') return game.runners[i];
  if (i === game.bat) return { x: -1.25, y: 0 };
  const r = game.runners[i], b = spot(i, r.at); if (r.k >= 1) return b; const a = spot(i, r.from), k = clamp(r.k); return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k) };
}
function walk(w, to, dt, pace) { const p = near(w, to, pace * dt), dx = p.x - w.x, dy = p.y - w.y, d = Math.hypot(dx, dy); w.go = dt ? d / dt : 0; if (w.go > 0.25) { w.step += d * 0.3; w.turn = dy > Math.abs(dx) * 0.25 ? 'away' : 'front'; if (Math.abs(dx) > d * 0.08) w.flip = dx < 0; } w.x = p.x; w.y = p.y; }

function draw(dt) {
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); if (!crewPic.naturalWidth) return; g.setTransform(F.d, 0, 0, F.d, 0, 0);
  const G = game, ph = G && G.phase, field = G && G.half === 'field', list = [], shade = (x, y, r) => oval(x, y, r, 'rgba(20,40,35,.16)'), foot = k => Math.floor(((k % 1) + 1) % 1 * 6);
  swing += dt; ball = null;
  // the pitching machine sits in the middle, and rolls to home plate to throw balls out to the field
  const m = field ? { x: 0, y: 0.2 } : { x: 0, y: 3.1 }; Object.assign(machine, G ? near(machine, m, 2.6 * dt) : m); shade(machine.x, machine.y, 0.6); list.push([machine.y, () => blit('machine', machine.x, machine.y, { size: 0.8 })]);
  // rings on the grass where the balls come down, filling up like the ball at bat does
  if (field && (ph === 'lob' || ph === 'dive')) for (const b of G.balls) {
    const k = ph === 'lob' ? clamp(G.t / G.len) : 1, caller = G.runners.find(r => r.to === b && G.seats[r.i].on); if (ph === 'lob') {
      oval(b.x, b.y, 1, 'rgba(255,250,240,.28)', 0.17); oval(b.x, b.y, 1, null, 0.09, '#fffaf0'); oval(b.x, b.y, 0.92 * k, 'rgba(31,42,58,.5)'); if (caller) mark(caller.i, b);
      const up = 5.2 * 4 * k * (1 - k), x = mix(machine.x, b.x, k), y = mix(machine.y, b.y, k); list.push([99, () => blit('ball', x, y, { z: mix(1.4, 0.5, k) + up, size: 0.3 })]);
    } else if (b.by === null && !(G.t > 0.7 && G.last.dropped[0] === b)) list.push([b.y, () => blit('ball', b.x, b.y, { z: 0.2, size: 0.2 })]);
  }
  // the crew
  for (const w of who) {
    const i = who.indexOf(w); if (!seats[i].on || (menu && menu.pick)) continue; const to = place(i); if (!G && !w.set) { Object.assign(w, to); w.set = true; } walk(w, to, dt, 4.4); shade(w.x, w.y, 0.55);
    const moving = w.go > 0.25 && dt, bat = G && !field && i === G.bat && !moving, r = G && G.runners[i], got = field && ph === 'dive' && G.balls.some(b => b.by === i);
    const up = field && ph === 'lob' && G.len - G.t < 0.7 && G.balls.some(b => Math.hypot(b.x - w.x, b.y - w.y) < 1.2), scored = G && !field && (ph === 'beat' || ph === 'homer') && G.last && G.last.scored.includes(i);
    const k = swing < 0.32 ? 1 + Math.min(3, Math.floor(swing / 0.08)) : swing < 1.3 ? 4 : 0, name = bat ? `bat${k}-${i}` : moving ? `${w.turn}${foot(w.step)}-${i}` : got || scored || (G && G.over) || (!field && G && G.last && G.last.homer && ph === 'beat') ? `cheer-${i}` : up ? `reach-${i}` : field ? `ready-${i}` : `idle-${i}`;
    list.push([w.y, () => { blit(name, w.x, w.y, { flip: moving ? w.flip : !bat && !field && r && r.at === 1 }); if (got) blit('ball', w.x + 0.5, w.y, { z: 2, size: 0.2 }); }]);
  }
  // the dog and the ball it brings home
  let rest = field ? { x: 1.7, y: 0.3 } : { x: 1.7, y: 3.6 }, carry = false, dogDone = false;
  if (ph === 'run') {
    const L = G.last, to = { x: L.x, y: L.big ? 10.2 : 7 }, q = clamp(G.t / G.len), end = { x: 0.5, y: 0.5 }; dogDone = true;
    if (q < 0.2) { const k = q / 0.2; ball = { x: mix(0, to.x, k), y: mix(0, to.y, k), z: 1 + Math.sin(k * Math.PI) * (L.big ? 4.5 : 2) - k * 0.8 }; } else if (q < 0.3) ball = { ...to, z: 0.2 };
    if (q < 0.3) { if (!G.dogFrom) G.dogFrom = { x: dog.x, y: dog.y }; const k = ease(q / 0.3); walk(dog, { x: mix(G.dogFrom.x, to.x, k), y: mix(G.dogFrom.y, to.y, k) }, dt, 99); }
    else { const k = (q - 0.3) / 0.7; carry = true; walk(dog, { x: mix(to.x, end.x, k), y: mix(to.y, end.y, k) }, dt, 99); }
  } else if (G) { G.dogFrom = null; if (ph === 'homer' && G.t < 2.4) { const k = G.t / 2.4; ball = { x: G.last.x * k * 1.6, y: 21 * k, z: 1 + 7.5 * k - 3 * k * k }; } }
  if (ph === 'beat' && G.last && !G.last.homer && G.t < 0.9) { dogDone = true; carry = true; dog.go = 0; }
  if (field && ph === 'dive' && G.last.dropped.length) { rest = G.last.dropped[0]; carry = G.t > 0.7; }
  if (!dogDone) walk(dog, rest, dt, G ? 6 : 99); shade(dog.x, dog.y, 0.5); const run = dog.go > 0.25 && dt; if (!run && !carry) dog.flip = dog.x > 0;
  list.push([dog.y, () => blit(carry ? 'fetch' + foot(run ? dog.step * 1.3 : 0) : run ? 'dog' + foot(dog.step * 1.3) : 'dog', dog.x, dog.y, { flip: dog.flip, size: 0.72 })]);
  if (ball) { shade(ball.x, Math.min(13, ball.y), 0.2); const b = ball; list.push([ph === 'homer' ? 98 : b.y, () => blit('ball', b.x, b.y, { z: b.z, size: 0.22 })]); }
  list.sort((a, b) => b[0] - a[0]); for (const [y, f] of list) if (y < 90) f(); for (const [y, f] of list) if (y >= 90) f();
  // the ring at the plate, and the ball growing to fill it: the one thing to watch
  if (G && !field && !G.over && (ph === 'settle' || ph === 'pitch' || ph === 'by')) {
    const show = ph === 'settle' ? clamp(G.t / 0.6) : ph === 'by' ? 1 - clamp(G.t / 0.6) : 1, p = P(0.15, 0, 1), r = p.k * 0.95; g.globalAlpha = show; g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fillStyle = 'rgba(31,42,58,.6)'; g.fill(); g.lineWidth = r * 0.2; g.strokeStyle = INK; g.stroke(); g.lineWidth = r * 0.11; g.strokeStyle = '#fffaf0'; g.stroke();
    if (ph === 'pitch') { const s = SPOTS.ball, q = r * 0.97 * G.size(); g.drawImage(crewPic, s[0], s[1], s[2], s[3], p.x - q, p.y - q, q * 2, q * 2); } g.globalAlpha = 1;
  }
  // paper falling slowly after a home run
  for (const b of bits) { b.y += b.v * dt; b.t += dt; const a = clamp(b.t / 0.5) * clamp((6 - b.t) / 1.5); if (a <= 0) continue; g.save(); g.globalAlpha = a; g.translate((b.x + Math.sin(b.t * b.w + b.x * 40) * 0.012) * W, b.y * H); g.rotate(b.t * b.w); g.fillStyle = b.c; g.fillRect(-b.s, -b.s * 0.6, b.s * 2, b.s * 1.2); g.restore(); } bits = bits.filter(b => b.t < 6);
}
function mark(i, b) { const p = P(b.x, b.y), r = p.k * 0.42; g.beginPath(); SHAPES[i].forEach(([x, y], n) => g[n ? 'lineTo' : 'moveTo'](p.x + x * r, p.y + y * r)); g.closePath(); g.fillStyle = COLORS[i]; g.fill(); g.lineWidth = r * 0.22; g.lineJoin = 'round'; g.strokeStyle = '#fffaf0'; g.stroke(); }
const party = () => { bits = Array.from({ length: TV ? 36 : 48 }, () => ({ x: Math.random(), y: -0.05 - Math.random() * 0.35, v: 0.1 + Math.random() * 0.07, w: 0.6 + Math.random(), t: 0, s: Math.max(5, Math.min(W, H) * 0.009), c: COLORS[Math.floor(Math.random() * 6)] })); };

// ---------- words on the screen ----------
function news(html, secs) { $('news').innerHTML = html; $('news').className = 'box on' + (game && game.half === 'field' ? ' low' : ''); newsT = secs; }
const set = (id, t) => { if ($(id).textContent !== t) $(id).textContent = t; }, many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, plays = i => !!seats[i].human;
/** what the big button of player i does now, for the cards and the phones: [word, would a press do something] */
function job(i) {
  const G = game, r = G.runners[i]; if (G.half === 'field') return ['Catch', G.phase === 'lob' && !r.to && G.t < G.len - 0.3];
  if (i === G.bat) return ['Swing', G.phase === 'pitch']; return ['Run', G.phase === 'run' && !r.home && !r.more && !(r.k < 1 && r.at === 4)];
}
let cardKey = '', pipKey = -1;
const owner = i => [...phones.values()].some(p => p.seat === i), keyOf = i => owner(i) ? 'Phone' : i === me ? (TV ? 'Remote' : TOUCH ? 'You' : 'Space') : TOUCH ? 'Tap here' : `Key ${i + 1}`;
function hud() {
  const G = game, inPlay = G && !G.over && !(menu && menu.id !== 'pause'); $('left').hidden = $('right').hidden = !inPlay;
  if (inPlay) {
    set('runs', String(G.runs)); const team = mode === 'team'; set('goal', team ? (G.runs === 1 ? 'point' : 'points') : G.real ? `of ${G.goal()} runs` : G.runs === 1 ? 'run' : 'runs'); set('balls', team ? `Inning ${G.inning} of ${T.innings}` : many(G.left, 'ball') + (W > H ? ' left' : ''));
    $('meter').hidden = G.half === 'field'; if (pipKey !== G.pips) { pipKey = G.pips; const h = $('pips').clientHeight || 30; $('pips').innerHTML = Array.from({ length: T.pips }, (_, i) => `<i class="${i < G.pips ? 'on' : ''}">${picture('ball', h)}</i>`).join(''); }
  }
  const pick = menu && menu.pick, list = pick ? joined.map((on, i) => ({ i, on, b: on ? keyOf(i) : i === 0 && mode === 'one' ? 'Helper' : 'Join', s: '' })) : inPlay ? joined.map((_, i) => i).filter(plays).map(i => { const [b, go] = job(i); return { i, b, s: TV ? '' : keyOf(i), go: go && !menu }; }) : [];
  const key = JSON.stringify([pick, list.map(c => [c.i, c.on, c.b, c.s]), W, crewPic.naturalWidth]);
  if (key !== cardKey) { cardKey = key; $('cards').classList.toggle('pick', !!pick); $('cards').classList.toggle('many', list.length > 3); $('cards').innerHTML = list.map(c => `<button class="box${c.on ? ' in' : ''}" data-i="${c.i}">${pick ? picture('idle-' + c.i, Math.min(H * (H > W ? 0.085 : 0.13), 130)) : badge(c.i)}<span><b>${c.b}</b>${c.s ? `<small>${c.s}</small>` : ''}</span></button>`).join(''); }
  if (!pick) list.forEach((c, n) => $('cards').children[n].classList.toggle('go', c.go));
}

// ---------- menus: a light steps through the choices, one press takes the lit one ----------
const speedRow = m => ['Speed', SPEEDS[speeds[m]].name, () => { speeds[m] = (speeds[m] + 1) % 3; store('save', speeds); open(m, menu.at); }], back = ['Back', '', () => open('title')];
const MENUS = {
  title: () => ({ h: '<h1>Home Run Crew</h1>', name: 'Home Run Crew', rows: [['Teamwork', 'bat, run and catch together', () => { mode = 'team'; open('team'); }], ['One Button', 'one swings, everyone runs', () => { mode = 'one'; open('one'); }]], mute: true }),
  team: () => ({ h: '<h1 class="mid">Who’s playing?</h1>', name: 'Teamwork', pick: true, rows: [['Play', many(T.innings, 'inning'), begin], speedRow('team'), back] }),
  one: () => ({ h: '<h1 class="mid">Blue bats. Who runs?</h1>', name: 'One Button', pick: true, rows: [['Play Calm', 'no way to lose', () => { real = false; begin(); }], ['Play Real', 'reach the goal', () => { real = true; begin(); }], speedRow('one'), back] }),
  pause: () => ({ h: '<h1 class="mid">Time out</h1>', name: 'Time out', rows: [['Keep playing', '', close], speeds[mode] ? ['Slower', SPEEDS[speeds[mode] - 1].name, () => { speeds[mode]--; store('save', speeds); game.sp = SPEEDS[speeds[mode]]; if (game.phase === 'pitch') game.t = 0; close(); }] : null, ['Leave', '', leave]].filter(Boolean) }),
  end: () => {
    const n = game.runs, again = ['Play again', '', begin], out = ['Leave', '', leave];
    if (mode === 'team') { const size = game.order.length, old = best[size] || 0, top = n > old; if (top) { best[size] = n; store('best', best); } return { h: `<h1 class="mid">The crew made ${many(n, 'point')}!</h1><p>${top && old ? 'A new team best!' : top ? 'Your first team best' : 'Team best: ' + old}</p>`, name: many(n, 'point'), rows: [again, out] }; }
    const won = n >= game.goal(); return { h: real ? `<h1 class="mid">${won ? 'You reached the goal!' : 'So close!'}</h1><p>${many(n, 'run')}. The goal was ${game.goal()}.</p>` : `<h1 class="mid">The crew scored ${many(n, 'run')}!</h1>`, name: many(n, 'run'), rows: [again, [real ? 'Play Calm' : 'Play Real', '', () => { real = !real; begin(); }], out] };
  },
};
function open(id, at = 0) {
  menu = { id, at, was: at, t: 0, age: 0, ...MENUS[id]() }; if (menu.pick) seats = crewSeats();
  $('menu').innerHTML = `<div class="box" id="${id}">${menu.h}${menu.rows.map(([a, b], i) => `<button class="row" data-r="${i}"><span>${a}</span><small>${b}</small><i></i></button>`).join('')}${menu.mute ? `<button id="mute">Sound is ${Sound.on() ? 'on' : 'off'}</button>` : ''}</div>`;
  $('menu').className = 'on' + (menu.pick ? ' low' : menu.id === 'pause' ? '' : ' up'); document.body.classList.toggle('joining', !!menu.pick); $('news').classList.remove('on'); newsT = 0; Sound.hum(0); light(); showJoin();
}
function light() { document.querySelectorAll('.row').forEach((r, i) => r.classList.toggle('on', i === menu.at)); }
function shut() { menu = null; $('menu').className = ''; document.body.classList.remove('joining'); showJoin(); }
function close() { shut(); game.idle = 0; }
function leave() { game = null; bits = []; who.forEach(w => { w.set = false; }); seats = seats.map(() => ({ on: true, human: false })); open('title'); }
/** everybody who joined, and helpers to make it four */
function crewSeats() { const s = joined.map(on => ({ on, human: on })); if (mode === 'one') s[0].on = true; for (const q of s) if (s.filter(x => x.on).length < 4) q.on = true; return s; }
function begin() {
  if (!touched && phones.size && !owner(me)) joined[me] = false; // a remote nobody has touched steps aside once phones play
  if (!joined.some(Boolean)) joined[me] = true;
  seats = crewSeats(); hitOnce = false; bits = []; pipKey = -1; shut(); game = new (mode === 'team' ? Team : Game)({ real, speed: speeds[mode], seats, say }); if (mode === 'one') tell();
}
const tell = () => { if (!hitOnce && plays(game.bat)) news('Press when the ball fills the ring', 60); };
function say(what, r) {
  const G = game; if (!G) { if (what === 'swap') news('Inning 1: hit and run!', 3); return; }
  if (what === 'swing') { swing = 0; Sound.bat(false); }
  if (what === 'big' || what === 'good') { swing = 0; hitOnce = true; Sound.bat(what === 'big'); news(what === 'big' ? 'Big hit!' : 'Good hit!', 1.8); }
  if (what === 'homer') { swing = 0; hitOnce = true; Sound.bat(true); Sound.homer(); party(); news('Home run! Everybody jogs home', 6); buzz(null); }
  if (what === 'by') news(G.half ? G.tries < T.tries ? `Try ${G.tries + 1} of ${T.tries}` : 'Good try!' : 'Next ball', 1.3);
  if (what === 'swap') news(G.half === 'field' ? 'Field time! Catch the balls' : `Inning ${G.inning}: hit and run!`, 3);
  if (what === 'settle') { if (G.half && !G.tries) news(`${badge(G.bat)}<span>${G.bat === me && plays(me) ? 'Your turn to bat' : 'Batter up!'}</span>`, 2.4); tell(); }
  if (what === 'lob' && G.inning === 1 && G.wave === 1) news(joined.some((on, i) => on && plays(i)) ? 'Press to run to a ball' : 'Here it comes', 4);
  if (what === 'base') Sound.base(r.at); if (what === 'home') { Sound.home(); buzz(r.i); } if (what === 'catch') { Sound.catch(); buzz(r.i); }
  if (what === 'dive') { const s = G.last.scored; news(s.length ? `${s.map(badge).join('')}<span>${many(s.length, 'catch').replace('catchs', 'catches')}!</span>` : 'The dog has it', 1.6); }
  // a run always belongs to the batter and the runners together
  if (what === 'beat' && G.last.scored.length) { const s = G.last.scored; news(`${[G.bat, ...s].map(badge).join('')}<span>${many(s.length, G.half ? 'point' : 'run')}!</span>`, 2.6); }
  if (what === 'over') { Sound.end(); open('end'); }
}

// ---------- input. A press counts as it goes down; letting go and holding do nothing. ----------
let lastPress = -9;
/** the one button of this screen */
function press() {
  Sound.wake(); if (menu) return choose(); touched = true; if (!game || game.over) return; act(mine());
}
/** a press just after the light moved is for the choice before, and an extra press is dropped */
function choose() { if (now - lastPress < T.rest || menu.age < 0.8) return; lastPress = now; touched = true; pick(menu.t < 0.35 ? menu.was : menu.at); }
function pick(i) { const run = menu.rows[i][2]; Sound.pick(); run(); }
/** this screen's own seat: the first one no phone has taken */
function mine() { if (me === null || owner(me)) { const free = joined.findIndex((on, i) => !owner(i) && !(seats[i].on && seats[i].human)); me = free < 0 ? null : free; } return me; }
function act(i) {
  if (i === null || !game || menu || game.over) return; if (!seats[i].on) { if (game.join) game.join(i); else seats[i].on = true; } seats[i].human = joined[i] = true; game.press(i);
}
function steer(i, x, y) { if (i === null || !game || menu || game.half !== 'field') return; if ((x || y) && seats[i].on) seats[i].human = joined[i] = true; game.steer(i, x, y); }
/** a player's own key or card: join on the choosing screen, play in the game */
function seat(i) {
  Sound.wake(); if (menu) { if (menu.pick && !owner(i)) { if (i === me) touched = true; joined[i] = !joined[i]; seats = crewSeats(); } return; } act(i);
}
const pause = () => { if (menu && menu.id === 'pause') close(); else if (game && !menu) open('pause'); };
const nudge = d => { if (menu && menu.age > 0.2) { menu.at = menu.was = (menu.at + d + menu.rows.length) % menu.rows.length; menu.t = 0; touched = true; light(); Sound.step(); } };
const ARROW = { ArrowLeft: [0, -1, 0], ArrowRight: [0, 1, 0], ArrowUp: [0, 0, 1], ArrowDown: [0, 0, -1], KeyA: [1, -1, 0], KeyD: [1, 1, 0], KeyW: [1, 0, 1], KeyS: [1, 0, -1] }, held = new Set();
function arrows(code, down) {
  const a = ARROW[code]; if (!a) return false; if (menu) { held.clear(); if (down) { if (a[0]) return true; nudge(a[1] + -a[2]); } return true; }
  down ? held.add(code) : held.delete(code); if (!a[0]) touched = true; let x = 0, y = 0; for (const c of held) if (ARROW[c][0] === a[0]) { x += ARROW[c][1]; y += ARROW[c][2]; } steer(a[0] ? 1 : mine(), x, y); return true;
}
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key, n = /^(?:Digit|Numpad)([1-6])$/.exec(e.code), go = k === ' ' || k === 'Enter';
  if (!(n || go || k === 'Escape' || ARROW[e.code])) return; e.preventDefault(); if (e.repeat) return; Sound.wake();
  if (n) seat(n[1] - 1); else if (k === 'Escape') pause(); else if (go) press(); else arrows(e.code, true);
});
addEventListener('keyup', e => arrows(e.code, false)); addEventListener('blur', () => { held.clear(); if (game) game.half && [0, 1].forEach(i => game.steer(i, 0, 0)); });
let drag = null;
addEventListener('pointerdown', e => {
  const t = e.target.closest('button'); if (e.button) return; if (t) e.preventDefault(); Sound.wake(); if (!t) { if (!menu && game && game.half === 'field') { drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: false }; return; } return press(); }
  if (t.id === 'pause') return pause(); if (t.id === 'mute') { t.textContent = 'Sound is ' + (Sound.toggle() ? 'on' : 'off'); return; }
  if (t.dataset.r) { if (menu && menu.age > 0.4) { lastPress = now; touched = true; pick(+t.dataset.r); } return; }
  if (t.dataset.i) seat(+t.dataset.i);
});
// in the field a finger can also steer: drag to walk, tap to run to the nearest ball
addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; const x = e.clientX - drag.x, y = drag.y - e.clientY, l = Math.min(W, H) * 0.1; if (drag.far || Math.hypot(x, y) > 12) { drag.far = true; touched = true; steer(mine(), x / l, y / l); } });
const drop = e => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; if (d.far) steer(mine(), 0, 0); else if (e.type === 'pointerup') press(); }; addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden && game && !menu) open('pause'); });
// the TV app: its remote is a player beside the phones. OK is the one button, the arrows steer in the field.
window.onRemoteKey = (player, k, down) => { if (ARROW[k]) return void arrows(k, down); if (down && (k === 'Enter' || k === ' ' || k === 'OK')) press(); };
/** Back: the time-out card first, then the title. False there, so the app can close. */
window.hrBack = () => { if (menu && menu.id === 'title') return false; if (menu && menu.pick) open('title'); else if (menu) leave(); else open('pause'); return true; };

// ---------- phones as controllers (link.js, the party kit) ----------
// Phone to TV:  J 0-5 (play as this one)   G the big button   A x, Y y steering from -1 to 1   M <row> a tap on its copy of the menu   P t ping (link.js echoes)
// TV to phone:  JSON {v, seat, taken: [seats], one: the batter's phone, one button on every screen, menu, word, go, stick, say} when it changes, and 'H' to buzz. The One Button batter's phone never buzzes: it may rest on somebody's hand.
const LINK_V = 1, fakes = new Set(); let host = null, fakeHook = null, toldAt = 0; var phones = new Map();
const HOME = /\.github\.io$|^localhost$|^127\./.test(location.hostname) || !!window.hhApp, SITE = HOME && /^https?:$/.test(location.protocol) && !/\.invalid$|appassets/.test(location.hostname) ? new URL('.', location.href).href : 'https://technickal1.github.io/house-horde/home-run-crew/';
const random = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join(''), roomCode = String(1000 + (crypto.getRandomValues(new Uint16Array(1))[0] % 9000));
const secret = () => { let v = null; try { v = localStorage.getItem('hr-secret'); if (!v) localStorage.setItem('hr-secret', v = random(20)); } catch (e) {} return v || random(20); };
const sendTo = (n, t) => { if (fakes.has(n)) { if (fakeHook) fakeHook(n, t); } else if (host) host.send(n, t); };
const batting = i => mode === 'one' && i === 0, buzz = i => { for (const [n, p] of phones) if (p.seat !== null && !batting(p.seat) && (i === null || p.seat === i)) sendTo(n, 'H'); };
function sayFor(i) {
  const G = game; if (!G || G.over || !seats[i].on) return 'Get ready'; const r = G.runners[i], [word, go] = job(i);
  if (G.half === 'field') return G.phase === 'lob' ? r.to ? 'Running to the ball' : 'Steer, or press to run to a ball' : 'Get ready to catch';
  if (word === 'Swing') return go ? 'Press when the ball fills the ring' : 'You bat'; return G.phase === 'homer' ? 'Home run!' : r.home ? 'Home!' : go ? 'Press to run' : r.k < 1 ? 'Running' : 'Get ready to run';
}
function tellPhones() {
  if (!phones.size || now - toldAt < 0.1) return; toldAt = now; const rows = menu && { title: menu.name, rows: menu.rows.map(r => r[1] ? `${r[0]}: ${r[1]}` : r[0]), at: menu.at, wait: menu.age < 0.8 };
  for (const [n, p] of phones) { const i = p.seat, live = i !== null && game && !game.over, [word, go] = live ? job(i) : ['Ready', false], t = JSON.stringify({ v: LINK_V, seat: i, taken: [...phones.values()].filter(q => q !== p && q.seat !== null).map(q => q.seat), one: i !== null && batting(i), menu: rows, word, go, stick: !!live && game.half === 'field', say: i === null ? '' : sayFor(i) }); if (t !== p.told) { p.told = t; sendTo(n, t); } }
}
const phoneLink = {
  open: n => { phones.set(n, { seat: null, x: 0, y: 0 }); showJoin(); },
  gone: n => { const p = phones.get(n); if (!p) return; phones.delete(n); free(p.seat); showJoin(); },
  heard: (n, t) => {
    const p = phones.get(n); if (!p || typeof t !== 'string' || t.length > 24) return; let m;
    if ((m = /^J ([0-5])$/.exec(t))) { const i = +m[1]; p.told = ''; if (i === p.seat || owner(i)) return; if (i === me && touched && joined[i]) { me = null; } free(p.seat); p.seat = i; joined[i] = true; if (menu && menu.pick) seats = crewSeats(); else if (game && !game.over) { if (!seats[i].on) { if (game.join) game.join(i); else seats[i].on = true; } seats[i].human = true; } if (me === null) { me = joined.findIndex((on, q) => !on); if (me < 0) me = null; else if (menu && touched) { joined[me] = true; if (menu.pick) seats = crewSeats(); } } showJoin(); return; }
    if (p.seat === null) return;
    if (t === 'G') { if (!menu) act(p.seat); else if (batting(p.seat) || menu.id === 'title') { const was = touched; choose(); touched = was; } return; }
    if ((m = /^([AY]) (-?(?:0|1|0?\.\d{1,3}|1\.0{1,3}))$/.exec(t))) { p[m[1] === 'A' ? 'x' : 'y'] = +m[2]; steer(p.seat, p.x, p.y); return; }
    if ((m = /^M ([0-4])$/.exec(t)) && menu && menu.rows[+m[1]] && menu.age > 0.4) { lastPress = now; pick(+m[1]); }
  },
};
/** a phone left or changed player: a helper takes over */
function free(i) { if (i === null) return; joined[i] = false; if (menu && menu.pick) seats = crewSeats(); else if (seats[i]) seats[i].human = false; if (game && game.steer) game.steer(i, 0, 0); }
// (the website pairs phones over the internet, so with none there is nothing to join; the store apps don't need it)
addEventListener('online', () => showJoin()); addEventListener('offline', () => showJoin());
function showJoin() {
  const el = $('join'), n = [...phones.values()].filter(p => p.seat !== null).length;
  if (window.hhQr && !el.dataset.code) { const q = hhQr(SITE + 'controller.html#' + (window.hhTicket || roomCode)), s = $('joinQr'); s.setAttribute('viewBox', `0 0 ${q.s} ${q.s}`); s.firstElementChild.setAttribute('d', q.d); el.dataset.code = $('joinCode').textContent = roomCode; }
  el.hidden = !(host || flags.has('join')) || !(menu && menu.pick) || (!navigator.onLine && !window.thsApp && !phones.size);
  $('joinWho').textContent = n ? `${many(n, 'phone')} ready` : phones.size ? 'Pick a player' : 'Scan, or type the code';
}

// ---------- the loop ----------
function step(dt) {
  now += dt;
  if (menu) {
    menu.age += dt; menu.t += dt; const step = SPEEDS[speeds[mode]].step;
    if (menu.t >= step) { menu.was = menu.at; menu.at = (menu.at + 1) % menu.rows.length; menu.t = 0; light(); Sound.step(); }
    const bar = document.querySelector('.row.on i'); if (bar) bar.style.transform = `scaleX(${(menu.t / step).toFixed(3)})`;
  } else if (game) {
    game.step(dt); if (!menu && game.idle >= (mode === 'team' ? 3 : 2) && (game.phase === 'by' || game.phase === 'dive') && game.t > 1 && (mode === 'team' || plays(0))) open('pause'); // everybody has gone quiet
    if (!menu) Sound.hum(game.phase === 'pitch' ? game.size() : 0);
  }
  if (newsT > 0 && !menu && (newsT -= dt) <= 0) $('news').classList.remove('on');
}
function tick(dt) { step(dt); draw(menu && game && !game.over ? 0 : dt); hud(); tellPhones(); }
let then = 0, frames = 0, spent = 0;
const frame = t => { const dt = Math.min(0.05, (t - then) / 1000 || 0); if (flags.has('fps') && (frames++, (spent += (t - then) / 1000) > 2)) { $('fps').hidden = false; $('fps').textContent = (frames / spent).toFixed(1); frames = spent = 0; } then = t; tick(dt); requestAnimationFrame(frame); };
function boot(s) {
  if (s && Array.isArray(s.joined) && s.joined.length === 6) joined = s.joined.map(Boolean); size(); addEventListener('resize', size); open('title'); if (!flags.has('still')) requestAnimationFrame(frame); crewPic.decode().catch(() => {}).then(() => { cardKey = ''; pipKey = -1; if (flags.has('still')) tick(0); window.hrReady = true; });
}
window.hrDebug = { get game() { return game; }, get menu() { return menu; }, get seats() { return seats; }, get joined() { return joined; }, get me() { return me; }, tick, step, press, act, seat, open, pick, size, who, dog, speeds, phones: { map: phones, open: n => { fakes.add(n); phoneLink.open(n); }, say: phoneLink.heard, gone: phoneLink.gone, set hook(f) { fakeHook = f; }, tell: () => { toldAt = -9; tellPhones(); } } };
if (HOME && window.hhHost && window.RTCPeerConnection && crypto.subtle && !flags.has('still') && !TOUCH) hhHost({ code: roomCode, secret: secret(), name: 'Home Run Crew', address: () => { try { const a = window.hhApp; return a && a.address ? String(a.address()) : ''; } catch (e) { return ''; } }, ...phoneLink }).then(h => { host = h; showJoin(); }).catch(() => {});
if (HOME && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ joined }));
hot && hot.ready ? hot.ready(boot) : boot(hot && hot.data);
}
