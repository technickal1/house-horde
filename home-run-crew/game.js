// The page: input, menus, words and phones. The rules are in rules.js, and everything in 3D is in park.js.
import { makePark } from './park.js';
const $ = id => document.getElementById(id), { Game, Team, SPEEDS, T, COLORS } = window.Rules, INK = '#1f2a3a';
const flags = new Set(location.hash.slice(1).split(',')), TV = new URLSearchParams(location.search).has('tv') || !!window.hhApp, TOUCH = !TV && matchMedia('(pointer: coarse)').matches; document.body.classList.toggle('tv', TV);
const store = (k, v) => { try { return v === undefined ? JSON.parse(localStorage.getItem('hr-' + k)) : localStorage.setItem('hr-' + k, JSON.stringify(v)); } catch (e) { return null; } };
const saved = store('save') || {}, best = Object.assign({}, store('best3')), speeds = { one: SPEEDS[saved.one] ? saved.one : 0, team: SPEEDS[saved.team] ? saved.team : 1 };
let mode = 'team', real = false, joined = [true, false, false, false, false, false], me = 0, touched = false; // me: the seat of this screen's own keys, touch or remote
let seats = joined.map((_, i) => ({ on: true, human: false })), game = null, menu = null, newsT = 0, hitOnce = false, now = 0;

// ---------- the ballpark ----------
let W = 0, H = 0, PICS = null; const park = makePark({ canvas: $('c'), TV, colors: COLORS, hq: !TV && !flags.has('lo') }), scene = { game: null, seats, calm: true, hide: false };
function size() { W = innerWidth; H = innerHeight; park.size(W, H); }
// the six shapes of the crew, in the kit's order
const star = (n, inner, at = -90) => Array.from({ length: inner ? n * 2 : n }, (_, i) => { const a = (at + i * 360 / (inner ? n * 2 : n)) * Math.PI / 180, r = inner && i % 2 ? inner : 1; return [Math.cos(a) * r, Math.sin(a) * r]; });
const SHAPES = [star(28), [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]], [[0, -0.95], [1, 0.8], [-1, 0.8]], star(4), star(5, 0.48), star(6, 0, 0)];
const badge = i => `<svg viewBox="-1.2 -1.2 2.4 2.4" aria-hidden="true"><path d="M${SHAPES[i].map(p => p.map(v => v.toFixed(2)).join(' ')).join('L')}Z" fill="${COLORS[i]}" stroke="${INK}" stroke-width=".18" stroke-linejoin="round"/></svg>`;
const picture = (n, h) => `<img class="pic" src="${PICS ? PICS[n] : ''}" style="height:${h}px" alt="">`;

// ---------- words on the screen ----------
function news(html, secs) { $('news').innerHTML = html; $('news').className = 'box on'; newsT = secs; }
const set = (id, t) => { if ($(id).textContent !== t) $(id).textContent = t; }, many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, plays = i => !!seats[i].human;
/** what the big button of player i does now, for the cards and the phones: [word, would a press do something] */
function job(i) {
  const G = game, r = G.runners[i]; if (G.half === 'field') return ['Catch', G.phase === 'lob' && r.grab === null];
  if (i === G.bat && !G.hit) return ['Swing', G.phase === 'pitch']; if (G.phase === 'homer') return ['Run', !!G.half && !r.home && r.k >= 1];
  if (G.half && !G.hit) return r.set ? ['Set!', false] : ['Get set', true]; if (G.half && G.phase === 'run' && r.home) return ['Run', G.again(r)];
  const time = G.phase === 'run' && G.can(r); return [G.phase === 'run' && !time && r.k >= 1 && !r.home ? 'Stay' : 'Run', time && !r.home && !r.more && !(r.k < 1 && r.at === 4)];
}
const NTH = ['first', 'second', 'third'], left = G => { const n = G.stars(); return n < 3 ? `${G.goals()[n] - G.runs} more for the ${NTH[n]} star` : 'All three stars!'; };
/** what one player did, for the end card on their phone */
const didIt = i => { const d = game && game.over && game.half && i !== null && game.runners[i].did; return d ? `You: ${many(d.home, 'run')}, ${d.caught === 1 ? '1 catch' : `${d.caught} catches`}${d.sweet ? `, ${d.sweet} perfect` : ''}` : undefined; };
let cardKey = '', deckKey = -1, pipKey = -1, starKey = ''; const STAR = 'M' + SHAPES[4].map(p => p.map(v => v.toFixed(2)).join(' ')).join('L') + 'Z';
const owner = i => [...phones.values()].some(p => p.seat === i), keyOf = i => owner(i) ? 'Phone' : i === me ? (TV ? 'Remote' : TOUCH ? 'You' : 'Space') : TOUCH ? 'Tap here' : `Key ${i + 1}`;
function hud() {
  const G = game, inPlay = G && !G.over && !(menu && menu.id !== 'pause'); $('left').hidden = $('right').hidden = !inPlay;
  if (inPlay) {
    const team = mode === 'team'; set('runs', String(G.runs)); set('goal', team ? '' : G.real ? `of ${G.goal()} runs` : G.runs === 1 ? 'run' : 'runs'); set('balls', team ? (G.round === T.rounds ? 'Last round: double' : `Round ${G.round} of ${T.rounds}`) : many(G.left, 'ball') + (W > H ? ' left' : ''));
    const deck = team ? G.deck : null; if (deckKey !== deck) { deckKey = deck; $('deck').hidden = deck === null; if (deck !== null) $('deckWho').innerHTML = badge(deck); }
    $('meter').hidden = G.half === 'field'; if (pipKey !== G.pips) { pipKey = G.pips; const h = $('pips').clientHeight || 30; $('pips').innerHTML = Array.from({ length: T.pips }, (_, i) => `<i class="${i < G.pips ? 'on' : ''}">${picture(6, h)}</i>`).join(''); }
    $('goals').hidden = !team; if (team) { const goals = G.goals(), k = goals.join() + G.stars(); if (k !== starKey) { starKey = k; $('stars').innerHTML = goals.map((n, i) => `<svg class="${G.runs >= n ? 'on' : ''}" style="left:${n / goals[2] * 100}%" viewBox="-1.2 -1.2 2.4 2.4"><path d="${STAR}"/></svg>`).join(''); } $('bar').style.transform = `scaleX(${Math.min(1, G.runs / goals[2]).toFixed(3)})`; }
  }
  if (menu && menu.id === 'team') { const s = document.querySelector('.row small'), t = playText(); if (s && s.textContent !== t) s.textContent = menu.rows[0][1] = t; }
  const pick = menu && menu.pick, list = pick ? joined.map((on, i) => ({ i, on, b: on ? keyOf(i) : i === 0 && mode === 'one' ? 'Helper' : 'Join', s: '' })) : inPlay ? joined.map((_, i) => i).filter(plays).map(i => { const [b, go] = job(i); return { i, b, s: TV ? '' : keyOf(i), go: go && !menu }; }) : [];
  const key = JSON.stringify([pick, list.map(c => [c.i, c.on, c.b, c.s]), W, !!PICS, inPlay && !pick && G.half ? G.bat : -1]);
  if (key !== cardKey) { cardKey = key; $('cards').classList.toggle('pick', !!pick); $('cards').classList.toggle('many', list.length > 3); $('cards').innerHTML = list.map(c => `<button class="box${c.on ? ' in' : ''}${inPlay && !pick && G.half === 'bat' && c.i === G.bat && !G.hit ? ' bat' : ''}" data-i="${c.i}">${pick ? picture(c.i, Math.min(H * (H > W ? 0.095 : 0.15), 150)) : badge(c.i)}<span><b>${c.b}</b>${c.s ? `<small>${c.s}</small>` : ''}</span></button>`).join(''); }
  if (!pick) list.forEach((c, n) => $('cards').children[n].classList.toggle('go', c.go));
}

// ---------- menus: a light steps through the choices, one press takes the lit one ----------
const speedRow = m => ['Speed', SPEEDS[speeds[m]].name, () => { speeds[m] = (speeds[m] + 1) % 3; store('save', speeds); open(m, menu.at); }], back = ['Back', '', () => open('title')];
const playText = () => { const n = best[crewSeats().filter(s => s.on).length]; return n ? `beat ${n} points` : 'about 4 minutes'; }; // the best of a crew this size
const MENUS = {
  title: () => ({ h: '<h1>Home Run Crew</h1>', name: 'Home Run Crew', rows: [['Teamwork', 'swing, run and catch together', () => { mode = 'team'; open('team'); }], ['One Button', 'one swings, everyone runs', () => { mode = 'one'; open('one'); }]], mute: true }),
  team: () => ({ h: '<h1 class="mid">Who’s playing?</h1>', name: 'Teamwork', pick: true, rows: [['Play', playText(), begin], speedRow('team'), back] }),
  one: () => ({ h: '<h1 class="mid">Blue bats. Who runs?</h1>', name: 'One Button', pick: true, rows: [['Play Calm', 'no way to lose', () => { real = false; begin(); }], ['Play Real', 'reach the goal', () => { real = true; begin(); }], speedRow('one'), back] }),
  pause: () => ({ h: '<h1 class="mid">Time out</h1>', name: 'Time out', rows: [['Keep playing', '', close], speeds[mode] ? ['Slower', SPEEDS[speeds[mode] - 1].name, () => { speeds[mode]--; store('save', speeds); game.sp = SPEEDS[speeds[mode]]; if (game.phase === 'pitch') game.t = 0; close(); }] : null, ['Leave', '', leave]].filter(Boolean) }),
  end: () => {
    const n = game.runs, again = ['Play again', '', begin], out = ['Leave', '', leave];
    if (mode === 'team') { const size = game.order.length, old = best[size] || 0, top = n > old, won = game.stars(); if (top) { best[size] = n; store('best3', best); } return { h: `<h1 class="mid">The crew made ${many(n, 'point')}!</h1><div class="won">${[0, 1, 2].map(i => `<svg class="${i < won ? 'on' : ''}" viewBox="-1.2 -1.2 2.4 2.4"><path d="${STAR}"/></svg>`).join('')}</div><p>${left(game)}</p><p>${top && old ? 'A new team best!' : top ? `${game.sweet ? many(game.sweet, 'perfect hit') + ', ' : ''}${game.caught} caught` : 'Team best: ' + old}</p>`, name: many(n, 'point'), rows: [again, out] }; }
    const won = n >= game.goal(); return { h: real ? `<h1 class="mid">${won ? 'You reached the goal!' : 'So close!'}</h1><p>${many(n, 'run')}. The goal was ${game.goal()}.</p>` : `<h1 class="mid">The crew scored ${many(n, 'run')}!</h1>`, name: many(n, 'run'), rows: [again, [real ? 'Play Calm' : 'Play Real', '', () => { real = !real; begin(); }], out] };
  },
};
function open(id, at = 0) {
  menu = { id, at, was: at, t: 0, age: 0, ...MENUS[id]() }; if (menu.pick) seats = crewSeats();
  $('menu').innerHTML = `<div class="box" id="m-${id}">${menu.h}${menu.rows.map(([a, b], i) => `<button class="row" data-r="${i}"><span>${a}</span><small>${b}</small><i></i></button>`).join('')}${menu.mute ? `<button id="mute">Sound is ${Sound.on() ? 'on' : 'off'}</button>` : ''}</div>`;
  $('menu').className = 'on' + (menu.pick ? ' low' : menu.id === 'pause' ? '' : ' up'); document.body.classList.toggle('joining', !!menu.pick); $('news').classList.remove('on'); newsT = 0; Sound.hum(0); light(); showJoin();
}
function light() { document.querySelectorAll('.row').forEach((r, i) => r.classList.toggle('on', i === menu.at)); }
function shut() { menu = null; $('menu').className = ''; document.body.classList.remove('joining'); showJoin(); }
function close() { shut(); game.idle = 0; }
function leave() { game = null; seats = seats.map(() => ({ on: true, human: false })); open('title'); }
/** everybody who joined, and helpers to make it four */
function crewSeats() { const s = joined.map(on => ({ on, human: on })); if (mode === 'one') s[0].on = true; for (const q of s) if (s.filter(x => x.on).length < 4) q.on = true; return s; }
function begin() {
  if (!touched && phones.size && !owner(me)) joined[me] = false; // a remote nobody has touched steps aside once phones play
  if (!joined.some(Boolean)) joined[me] = true;
  seats = crewSeats(); hitOnce = false; learned.clear(); pipKey = deckKey = -1; starKey = ''; starsSeen = 0; shut(); game = new (mode === 'team' ? Team : Game)({ real, speed: speeds[mode], seats, say }); if (mode === 'one') tell();
}
const tell = () => { if (!hitOnce && plays(game.bat)) news('Press when the ball fills the ring', 60); }, learned = new Set(); let stop = 0; // stop: the blink of an eye the game holds still as bat meets ball
let starsSeen = 0;
/** the crew has just reached a star: say so, once */
function starred(G) { const n = G.half ? G.stars() : 0; if (n <= starsSeen) return false; starsSeen = n; Sound.star(); news(`<svg class="star" viewBox="-1.2 -1.2 2.4 2.4"><path d="${STAR}"/></svg><span>The ${NTH[n - 1]} star!</span>`, 2.2); return true; }
/** early, late or neither: what the batter can do better next time */
const off = L => L.auto || L.kind === 3 ? '' : L.e < 0 ? 'A bit early' : 'A bit late';
const shapes = (list, words) => news(`${list.length < 5 ? list.map(badge).join('') : ''}<span>${words}</span>`, 2);
function say(what, r) {
  const G = game; if (!G) { if (what === 'swap') news('Hit it, then everybody runs!', 3); return; } const team = !!G.half, L = G.last; park.tell(what, r, G, !team);
  if (what === 'swing') Sound.whiff();
  if (what === 'big' || what === 'good') { hitOnce = true; Sound.bat(what === 'big' ? 3 : 2); news(what === 'big' ? 'Big hit!' : 'Good hit!', 1.8); }
  if (what === 'homer') { hitOnce = true; Sound.bat(3); Sound.homer(); news('Home run! Everybody jogs home', 5); buzz(null, 3); if (team) { learned.add(G.bat); stop = 0.07; } }
  if (what === 'hit') { learned.add(G.bat); stop = 0.07; Sound.bat(L.kind); if (L.kind === 3) Sound.cheer(0.6); news((L.kind === 3 ? 'Perfect hit!' : L.kind === 2 ? 'Good hit!' : 'Little hit!') + (L.away && G.round > 1 && L.kind > 1 ? ' Away from the dog!' : off(L) ? ` ${off(L)}` : ' Run!'), 1.8); buzz(G.bat, L.kind); }
  if (what === 'by') { const swung = G.time - G.swung < 0.05; news(team ? `${swung ? (G.t0 < 0 ? 'Too soon. ' : 'Too late. ') : ''}${G.tries < T.tries ? `Try ${G.tries + 1} of ${T.tries}` : 'Good try!'}` : 'Next ball', 1.3); }
  if (what === 'swap') { news(G.half === 'field' ? 'Everybody catches!' : G.round === T.rounds ? 'Last round. Runs count double!' : 'Batter up!', 2.8); Sound.jingle(); }
  if (what === 'settle') { if (team) { if (!G.tries) buzz(G.bat, 2); if (!G.tries && plays(G.bat)) news(learned.has(G.bat) ? `${badge(G.bat)}<span>${G.bat === me ? 'Your turn to bat' : 'Batter up!'}</span>` : `${badge(G.bat)}<span>Swing when the ball fills the ring</span>`, learned.has(G.bat) ? 2 : 5); } else tell(); }
  if (what === 'pitch' && team) Sound.pop();
  if (what === 'lob') { Sound.pop(); if (G.balls[0].all) news('One giant ball! Everybody together', 3); else if (G.balls[0].big) news('Big balls! Two catch together', 3); else if (G.round === 1 && G.wave === 1) news('Press as the ring closes on you', 4); }
  if (what === 'set') Sound.set(r.i); if (what === 'jump') { Sound.whiff(); news(`${badge(r.i)}<span>Too soon! Press once more</span>`, 1.2); }
  if (what === 'base') { Sound.base(r.i); buzz(r.i, 1); } if (what === 'home') { Sound.home(); buzz(r.i, 2); } if (what === 'catch' || what === 'both') { Sound.catch(r.fine); buzz(r.i, r.fine ? 3 : 2); } if (what === 'both') Sound.cheer(0.6); if (what === 'drop') Sound.drop();
  if (what === 'dive') { const s = L.scored; if (starred(G)); else if (s.length) shapes(s, (s.length === G.all().length ? 'Everybody caught it!' : s.length === 1 ? '1 catch' : `${s.length} catches`) + (L.fine ? ` ${L.fine} perfect` : '')); else news('The dog has them', 1.5); }
  // a run always belongs to the batter and the runners together
  if (what === 'beat' && L.scored.length) { const s = L.scored, n = s.length * (team && G.round === T.rounds ? 2 : 1); if (!starred(G)) shapes(team ? [...new Set(s)] : [G.bat, ...s], `${many(n, team ? 'point' : 'run')}!`); if (s.length > 1) Sound.cheer(0.4); }
  if (what === 'over') { Sound.end(); if (team) Sound.cheer(0.8); open('end'); }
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
  if (i === null || !game || menu || game.over) return; if (!seats[i].on) { if (game.join) game.join(i); else seats[i].on = true; } seats[i].human = joined[i] = true; if (!game.press(i, owner(i) ? T.lag : 0) && game.half && game.phase !== 'pitch') park.hop(i); // nothing to do just now? then they hop
}
/** a player's own key or card: join on the choosing screen, play in the game */
function seat(i) {
  Sound.wake(); if (menu) { if (menu.pick && !owner(i)) { if (i === me) touched = true; joined[i] = !joined[i]; seats = crewSeats(); } return; } act(i);
}
const pause = () => { if (menu && menu.id === 'pause') close(); else if (game && !menu) open('pause'); };
const nudge = d => { if (menu && menu.age > 0.2) { menu.at = menu.was = (menu.at + d + menu.rows.length) % menu.rows.length; menu.t = 0; touched = true; light(); Sound.step(); } };
const ARROW = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }; // the arrows only move the light in the menus
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key, n = /^(?:Digit|Numpad)([1-6])$/.exec(e.code), go = k === ' ' || k === 'Enter';
  if (!(n || go || k === 'Escape' || ARROW[e.code])) return; e.preventDefault(); if (e.repeat) return; Sound.wake();
  if (n) seat(n[1] - 1); else if (k === 'Escape') pause(); else if (go) press(); else nudge(ARROW[e.code]);
});
addEventListener('pointerdown', e => {
  const t = e.target.closest('button'); if (e.button) return; if (t) e.preventDefault(); Sound.wake(); if (!t) return press();
  if (t.id === 'pause') return pause(); if (t.id === 'mute') { t.textContent = 'Sound is ' + (Sound.toggle() ? 'on' : 'off'); return; }
  if (t.dataset.r) { if (menu && menu.age > 0.4) { lastPress = now; touched = true; pick(+t.dataset.r); } return; }
  if (t.dataset.i) seat(+t.dataset.i);
});
addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden && game && !menu) open('pause'); });
// the TV app: its remote is a player beside the phones. OK is the one button, the arrows move through the menus.
window.onRemoteKey = (player, k, down) => { if (ARROW[k]) return void (down && nudge(ARROW[k])); if (down && (k === 'Enter' || k === ' ' || k === 'OK')) press(); };
/** Back: the time-out card first, then the title. False there, so the app can close. */
window.hrBack = () => { if (menu && menu.id === 'title') return false; if (menu && menu.pick) open('title'); else if (menu) leave(); else open('pause'); return true; };

// ---------- phones as controllers (link.js, the party kit) ----------
// Phone to TV:  J 0-5 (play as this one)   G the big button (a tap, a swipe or a swing of the phone)   M <row> a tap on its copy of the menu   P t ping (link.js echoes)
// TV to phone:  JSON {v, seat, taken: [seats], one: the batter's phone, one button on every screen, menu (at the end of a Teamwork game with mine, what this player did), word, go, base: 0-3 or null, say} when it changes, and 'H1' to 'H3' to buzz, a little or a lot. The One Button batter's phone never buzzes: it may rest on somebody's hand.
const LINK_V = 2, fakes = new Set(); let host = null, fakeHook = null, toldAt = 0; var phones = new Map();
const HOME = /\.github\.io$|^localhost$|^127\./.test(location.hostname) || !!window.hhApp, SITE = HOME && /^https?:$/.test(location.protocol) && !/\.invalid$|appassets/.test(location.hostname) ? new URL('.', location.href).href : 'https://technickal1.github.io/house-horde/home-run-crew/';
const random = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join(''), roomCode = String(1000 + (crypto.getRandomValues(new Uint16Array(1))[0] % 9000));
const secret = () => { let v = null; try { v = localStorage.getItem('hr-secret'); if (!v) localStorage.setItem('hr-secret', v = random(20)); } catch (e) {} return v || random(20); };
const sendTo = (n, t) => { if (fakes.has(n)) { if (fakeHook) fakeHook(n, t); } else if (host) host.send(n, t); };
const batting = i => mode === 'one' && i === 0, buzz = (i, much) => { for (const [n, p] of phones) if (p.seat !== null && !batting(p.seat) && (i === null || p.seat === i)) sendTo(n, 'H' + much); };
function sayFor(i) {
  const G = game; if (!G || G.over || !seats[i].on) return 'Get ready'; const r = G.runners[i], [word, go] = job(i);
  if (G.half === 'field') return go ? G.time - r.jump < 1.5 ? 'Too soon! Press once more' : (G.ballOf(i) || {}).big ? 'Catch it together, as the ring closes' : 'Press as the ring closes on you' : r.grab === true ? r.fine ? 'Perfect catch!' : 'Got it!' : G.phase === 'dive' ? 'Next one!' : 'Get ready to catch';
  if (word === 'Swing') return go ? 'Press when the ball fills the ring' : 'You bat'; if (word === 'Stay') return 'The dog is nearly back';
  if (G.half && !G.hit) return (i === G.deck ? 'You bat next. ' : '') + (r.set ? 'You run faster now' : 'Press to run faster');
  if (G.half && G.phase === 'run' && i === G.bat && G.t < 2) return G.last.kind === 3 ? 'Perfect hit!' : off(G.last) || 'Off you go!'; if (r.home && go) return 'Home! Press to go round again'; return G.phase === 'homer' ? (go ? 'Home run! Press to run' : 'Home run!') : r.home && G.phase !== 'settle' ? 'Home!' : go ? 'Press to run' : r.k < 1 ? 'Running' : 'Get ready to run';
}
function tellPhones() {
  if (!phones.size || now - toldAt < 0.1) return; toldAt = now; const rows = menu && { title: menu.name, rows: menu.rows.map(r => r[1] ? `${r[0]}: ${r[1]}` : r[0]), at: menu.at, wait: menu.age < 0.8 };
  for (const [n, p] of phones) { const i = p.seat, live = i !== null && game && !game.over, [word, go] = live ? job(i) : ['Ready', false], t = JSON.stringify({ v: LINK_V, seat: i, taken: [...phones.values()].filter(q => q !== p && q.seat !== null).map(q => q.seat), one: i !== null && batting(i), menu: rows && { ...rows, mine: didIt(i) }, word, go, base: live && game.half !== 'field' && word === 'Run' ? game.runners[i].at % 4 : null, say: i === null ? '' : sayFor(i) }); if (t !== p.told) { p.told = t; sendTo(n, t); } }
}
const phoneLink = {
  open: n => { phones.set(n, { seat: null }); showJoin(); },
  gone: n => { const p = phones.get(n); if (!p) return; phones.delete(n); free(p.seat); showJoin(); },
  heard: (n, t) => {
    const p = phones.get(n); if (!p || typeof t !== 'string' || t.length > 24) return; let m;
    if ((m = /^J ([0-5])$/.exec(t))) { const i = +m[1]; p.told = ''; if (i === p.seat || owner(i)) return; if (i === me && touched && joined[i]) { me = null; } free(p.seat); p.seat = i; joined[i] = true; if (menu && menu.pick) seats = crewSeats(); else if (game && !game.over) { if (!seats[i].on) { if (game.join) game.join(i); else seats[i].on = true; } seats[i].human = true; } if (me === null) { me = joined.findIndex((on, q) => !on); if (me < 0) me = null; else if (menu && touched) { joined[me] = true; if (menu.pick) seats = crewSeats(); } } showJoin(); return; }
    if (p.seat === null) return;
    if (t === 'G') { if (!menu) act(p.seat); else if (batting(p.seat) || menu.id === 'title') { const was = touched; choose(); touched = was; } return; }
    if ((m = /^M ([0-4])$/.exec(t)) && menu && menu.rows[+m[1]] && menu.age > 0.4) { lastPress = now; pick(+m[1]); }
  },
};
/** a phone left or changed player: a helper takes over */
function free(i) { if (i === null) return; joined[i] = false; if (menu && menu.pick) seats = crewSeats(); else if (seats[i]) seats[i].human = false; }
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
  now += dt; if (stop > 0 && !menu) { stop -= dt; return; }
  if (menu) {
    menu.age += dt; menu.t += dt; const step = SPEEDS[speeds[mode]].step;
    if (menu.t >= step) { menu.was = menu.at; menu.at = (menu.at + 1) % menu.rows.length; menu.t = 0; light(); Sound.step(); }
    const bar = document.querySelector('.row.on i'); if (bar) bar.style.transform = `scaleX(${(menu.t / step).toFixed(3)})`;
  } else if (game) {
    game.step(dt); if (!menu && game.idle >= (mode === 'team' ? 3 : 2) && (game.phase === 'by' || game.phase === 'dive') && game.t > 1 && (mode === 'team' || plays(0))) open('pause'); // everybody has gone quiet
    if (!menu) Sound.hum(game.phase !== 'pitch' ? 0 : game.half ? Math.min(1, game.t / game.flight) : game.size());
  }
  if (newsT > 0 && !menu && (newsT -= dt) <= 0) $('news').classList.remove('on');
}
function tick(dt) { step(dt); Object.assign(scene, { game, seats, calm: mode === 'one', hide: !!(menu && menu.pick) }); park.draw(scene, menu && game && !game.over ? 0 : dt, !blank); hud(); tellPhones(); }
let blank = false; // tests that only look at the rules turn the picture off
let then = 0, frames = 0, spent = 0;
const frame = t => { const dt = Math.min(0.05, (t - then) / 1000 || 0); if (flags.has('fps') && (frames++, (spent += (t - then) / 1000) > 2)) { $('fps').hidden = false; $('fps').textContent = (frames / spent).toFixed(1); frames = spent = 0; } then = t; tick(dt); requestAnimationFrame(frame); };
function boot(s) {
  if (s && Array.isArray(s.joined) && s.joined.length === 6) joined = s.joined.map(Boolean); size(); addEventListener('resize', size); open('title'); if (!flags.has('still')) requestAnimationFrame(frame); PICS = park.pictures(); cardKey = ''; pipKey = -1; if (flags.has('still')) tick(0); window.hrReady = true;
}
window.hrDebug = { get game() { return game; }, get menu() { return menu; }, get seats() { return seats; }, get joined() { return joined; }, get me() { return me; }, tick, step, press, act, seat, open, pick, size, park, scene, speeds, set blank(v) { blank = v; }, phones: { map: phones, open: n => { fakes.add(n); phoneLink.open(n); }, say: phoneLink.heard, gone: phoneLink.gone, set hook(f) { fakeHook = f; }, tell: () => { toldAt = -9; tellPhones(); } } };
if (HOME && window.hhHost && window.RTCPeerConnection && crypto.subtle && !flags.has('still') && !TOUCH) hhHost({ code: roomCode, secret: secret(), name: 'Home Run Crew', address: () => { try { const a = window.hhApp; return a && a.address ? String(a.address()) : ''; } catch (e) { return ''; } }, ...phoneLink }).then(h => { host = h; showJoin(); }).catch(() => {});
if (HOME && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ joined }));
hot && hot.ready ? hot.ready(boot) : boot(hot && hot.data);
